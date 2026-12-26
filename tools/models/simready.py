"""Coze peças do NVIDIA SimReady (USD, CC BY 4.0) para o jogo: malha leve + atlas partilhado.
Uso: python simready.py <pasta com as peças descarregadas> <saída> <conjunto> [--ver]
Precisa de: usd-core, xatlas, meshoptimizer, scipy, numba, pillow.

Cada original (até centenas de milhares de triângulos, várias texturas 4K) passa por:
  1. leitura de todas as malhas, com o material de cada triângulo;
  2. nuvem densa de pontos na superfície original, cada um com cor, normal já com o relevo, oclusão, rugosidade e metal;
  3. redução da malha (as peças opacas; o vidro fica à parte, sem textura);
  4. desdobragem nova, todas as peças do conjunto no mesmo atlas;
  5. cada texel vai buscar à nuvem os pontos mais próximos: é assim que o detalhe do original chega à malha leve.
Saída: <conjunto>.bin, _a.webp (cor), _n.webp (relevo, no referencial das UV do próprio atlas) e _m.webp (oclusão, rugosidade, metal).
Referencial: +y para cima, metros; origem ao centro da base."""
import glob, os, sys
import numpy as np
import numba as nb
from PIL import Image
from scipy.spatial import cKDTree
from pxr import Usd, UsdGeom, UsdShade
import meshoptimizer, xatlas
from lib import Mesh, unit, write
from weapons_util import crease

Image.MAX_IMAGE_PIXELS = None
R = np.random.default_rng(417)
from simready_sets import SETS


# ─── leitura ───
def imagem(path, modo):
    im = Image.open(path)
    if im.mode.startswith('I'):
        im = Image.fromarray((np.asarray(im).astype(float) / 257).astype('u1'))
    im = im.convert(modo)
    if max(im.size) > 2048:
        im = im.resize((2048, 2048 * im.size[1] // im.size[0]), Image.BOX)
    return np.asarray(im)


class Material:
    cache = {}

    def __init__(self, m):
        nos = {p.GetName(): UsdShade.Shader(p) for p in Usd.PrimRange(m.GetPrim(), Usd.TraverseInstanceProxies()) if p.IsA(UsdShade.Shader)}
        self.nome = m.GetPrim().GetName()
        self.vidro = self.nome.startswith('m_trans') or 'OmniGlass_Shader' in nos
        ler = lambda n, i, d=None: (nos[n].GetInput(i).Get() if n in nos and nos[n].GetInput(i) else None) or d
        self.escala = np.array(ler('Mapping', 'scale', (1, 1)), float)
        self.desvio = np.array(ler('Mapping', 'translation', (0, 0)), float)
        self.mapas = {}
        for k, no in (('a', 'Albedo'), ('m', 'ORM'), ('n', 'Normal')):
            f = ler(no, 'file')
            if not f:
                continue
            # mosaicos UDIM: um ficheiro por quadrado do plano das UV
            for q in self.ficheiros(f, m):
                if q[1] not in Material.cache:
                    Material.cache[q[1]] = imagem(q[1], 'RGB')
                self.mapas.setdefault(k, {})[q[0]] = Material.cache[q[1]]
        self.tom = np.array(ler('OmniPBR_Shader', 'diffuse_tint', (1, 1, 1)), float)
        cor = ler('Principled_BSDF', 'diffuseColor', (.8, .8, .8))
        self.cor = np.array(cor, float) ** (1 / 2.2) * 255
        self.orm = np.array([1, ler('Principled_BSDF', 'roughness', .5), ler('Principled_BSDF', 'metallic', 0.)]) * 255

    def ficheiros(self, f, m):
        if '<UDIM>' not in f.path:
            return [(None, f.resolvedPath)] if f.resolvedPath else []
        a, b = os.path.basename(f.path).split('<UDIM>')
        raiz = m.GetPrim().GetStage().GetRootLayer().realPath
        return [(int(os.path.basename(q)[len(a):len(a) + 4]), q) for q in glob.glob(f'{os.path.dirname(raiz)}/Textures/{a}[0-9][0-9][0-9][0-9]{b}')]

    def tirar(self, k, uv, falta):
        t = self.mapas.get(k)
        uv = uv * self.escala + self.desvio
        if not t:
            out = np.repeat(np.asarray(falta, float)[None], len(uv), 0)
        elif None in t:
            out = self.amostra(t[None], uv)
        else:
            q, out = 1001 + np.floor(uv[:, 0]).astype(int) + 10 * np.floor(uv[:, 1]).astype(int), np.zeros((len(uv), 3)) + falta
            for i, im in t.items():
                j = q == i
                out[j] = self.amostra(im, uv[j])
        return out * self.tom ** (1 / 2.2) if k == 'a' else out

    @staticmethod
    def amostra(im, uv):
        h, w = im.shape[:2]
        x, y = np.floor(uv[:, 0] % 1 * w).astype(int) % w, np.floor((1 - uv[:, 1] % 1) * h).astype(int) % h
        return im[y, x].astype(float)


def ler(pasta, nome):
    """P (t,3,3), N (t,3,3), UV (t,3,2), índice de material por triângulo, materiais"""
    s = Usd.Stage.Open(glob.glob(f'{pasta}/{nome}/simready_usd/sm_*.usd*')[0])
    u, cache = UsdGeom.GetStageMetersPerUnit(s), UsdGeom.XformCache()
    P, N, U, M, mats, ids = [], [], [], [], [], {}

    def mat(m):
        k = str(m.GetPath()) if m else ''
        if k not in ids:
            ids[k] = len(mats)
            mats.append(Material(m))
        return ids[k]
    for p in s.Traverse(Usd.TraverseInstanceProxies()):
        if not p.IsA(UsdGeom.Mesh):
            continue
        g = UsdGeom.Mesh(p)
        if g.ComputePurpose() in ('guide', 'proxy') or g.ComputeVisibility() == 'invisible':
            continue
        V, C, I = (np.array(a.Get()) for a in (g.GetPointsAttr(), g.GetFaceVertexCountsAttr(), g.GetFaceVertexIndicesAttr()))
        if not len(C):
            continue
        X = np.array(cache.GetLocalToWorldTransform(p))
        ini = np.r_[0, np.cumsum(C)[:-1]]
        # leque de triângulos, em índices de canto
        f = np.repeat(np.arange(len(C)), C - 2)
        k = np.arange(len(f)) - np.repeat(np.r_[0, np.cumsum(C - 2)[:-1]], C - 2)
        T = np.c_[ini[f], ini[f] + k + 1, ini[f] + k + 2]
        if g.GetOrientationAttr().Get() == 'leftHanded':
            T = T[:, ::-1]
        W = (np.c_[V, np.ones(len(V))] @ X)[:, :3] * u
        if np.linalg.det(X[:3, :3]) < 0:
            T = T[:, ::-1]
        q = W[I[T]]
        api = UsdGeom.PrimvarsAPI(p)
        st = next((api.GetPrimvar(n) for n in ('st', 'UVMap', 'st0') if api.GetPrimvar(n).HasValue()), None)
        if st:
            uv = np.array(st.ComputeFlattened(), float)
            uv = uv[T] if st.GetInterpolation() == 'faceVarying' else uv[I[T]]
        else:
            uv = np.zeros((len(T), 3, 2))
        nv, ni = g.GetNormalsAttr().Get(), g.GetNormalsInterpolation()
        pv = api.GetPrimvar('normals')
        if pv.HasValue():
            nv, ni = pv.ComputeFlattened(), pv.GetInterpolation()
        fn = unit(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]))
        if nv is not None and len(nv):
            nv = np.array(nv, float)
            n = nv[T] if ni == 'faceVarying' else nv[I[T]] if ni in ('vertex', 'varying') else nv[f][:, None].repeat(3, 1)
            n = unit(n @ np.linalg.inv(X[:3, :3]).T)
        else:
            n = fn[:, None].repeat(3, 1)
        base = UsdShade.MaterialBindingAPI(p).ComputeBoundMaterial()[0]
        por = np.full(len(C), mat(base) if base else 0)
        for sub in UsdGeom.Subset.GetAllGeomSubsets(g):
            b = UsdShade.MaterialBindingAPI(sub.GetPrim()).ComputeBoundMaterial()[0]
            if b:
                por[np.array(sub.GetIndicesAttr().Get(), int)] = mat(b)
        P.append(q); N.append(n); U.append(uv); M.append(por[f])
    P, N, U, M = (np.concatenate(a) for a in (P, N, U, M))
    if UsdGeom.GetStageUpAxis(s) == 'Z':
        P, N = (np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1) for a in (P, N))
    return P, N, U, M, mats


# ─── nuvem de pontos com tudo o que a superfície original mostra ───
def nuvem(P, N, U, M, mats, n):
    e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]
    c = np.cross(e1, e2)
    area = np.linalg.norm(c, axis=1) / 2
    t = np.sort(R.choice(len(P), n, p=area / area.sum()))
    r, q = np.sqrt(R.random(n)), R.random(n)
    b = np.c_[1 - r, r * (1 - q), r * q]
    pos, nor, uv = ((a[t] * b[..., None]).sum(1) for a in (P, N, U))
    nor = unit(nor)
    d1, d2 = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]
    det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]
    s = np.where(np.abs(det) < 1e-14, 0, 1 / np.where(np.abs(det) < 1e-14, 1, det))[:, None]
    tg, bt = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) * s, (e2 * d1[:, :1] - e1 * d2[:, :1]) * s
    cor, orm, tn = np.zeros((n, 3)), np.zeros((n, 3)), np.zeros((n, 3))
    m = M[t]
    for i, mt in enumerate(mats):
        k = m == i
        if k.any():
            cor[k], orm[k], tn[k] = mt.tirar('a', uv[k], mt.cor), mt.tirar('m', uv[k], mt.orm), mt.tirar('n', uv[k], (127.5, 127.5, 255))
    tn = tn / 127.5 - 1
    T = unit(tg[t] - nor * (tg[t] * nor).sum(1, keepdims=True))
    B = unit(bt[t] - nor * (bt[t] * nor).sum(1, keepdims=True))
    det_n = unit(T * tn[:, :1] + B * tn[:, 1:2] + nor * np.maximum(tn[:, 2:], .05))
    return *(a.astype('f4') for a in (pos, nor, cor, orm, det_n)), area.sum()


# ─── malha leve ───
def soldar(P):
    V = P.reshape(-1, 3)
    e = max(np.ptp(V, 0).max() * 2e-5, 1e-7)
    _, i, inv = np.unique(np.round(V / e).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    F = inv.reshape(-1, 3)
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    return V[i], F


@nb.njit(cache=True)
def zbuffer(X, L, z):
    for f in range(len(X)):
        x0, y0, z0, x1, y1, z1, x2, y2, z2 = X[f].ravel()
        d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-12:
            continue
        for y in range(max(0, int(np.ceil(min(y0, y1, y2) - .5))), min(L - 1, int(np.floor(max(y0, y1, y2) - .5))) + 1):
            for x in range(max(0, int(np.ceil(min(x0, x1, x2) - .5))), min(L - 1, int(np.floor(max(x0, x1, x2) - .5))) + 1):
                w1 = ((x + .5 - x0) * (y2 - y0) - (x2 - x0) * (y + .5 - y0)) / d
                w2 = ((x1 - x0) * (y + .5 - y0) - (x + .5 - x0) * (y1 - y0)) / d
                if w1 < 0 or w2 < 0 or w1 + w2 > 1:
                    continue
                q = z0 + (z1 - z0) * w1 + (z2 - z0) * w2
                if q > z[y, x]:
                    z[y, x] = q


def visiveis(P, vistas=80, L=900):
    """triângulos que se veem de fora de alguma direção: motores, avessos e forros saem daqui"""
    c, r = P.reshape(-1, 3).mean(0), np.linalg.norm(np.ptp(P.reshape(-1, 3), 0)) / 2 * 1.02
    c = (P.reshape(-1, 3).min(0) + P.reshape(-1, 3).max(0)) / 2
    ver = np.zeros(len(P), bool)
    prova = np.concatenate([P.mean(1)[:, None], (P * .8 + P.mean(1)[:, None] * .2)], 1)
    for i in range(vistas):
        y = 1 - 2 * (i + .5) / vistas
        a = i * 2.399963
        d = np.array([np.cos(a) * np.sqrt(1 - y * y), y, np.sin(a) * np.sqrt(1 - y * y)])
        u = unit(np.cross(d, [0, 1, 0] if abs(y) < .9 else [1, 0, 0]))
        G = np.stack([u, np.cross(d, u), d])
        X = (P - c) @ G.T
        X[..., :2] = (X[..., :2] / r * .5 + .5) * L
        z = np.full((L, L), -1e9)
        zbuffer(X, L, z)
        Q = (prova - c) @ G.T
        q = np.clip(((Q[..., :2] / r * .5 + .5) * L).astype(int), 0, L - 1)
        ver |= (Q[..., 2] > z[q[..., 1], q[..., 0]] - 1.2 * r / L).any(1)
    return ver


def reduzir(P, alvo):
    V, F = soldar(P)
    V = V.astype('f4')
    if len(F) > alvo:
        for op in (['prune'], ['prune', 'sloppy']):
            out = np.zeros(F.size, 'u4')
            if 'sloppy' in op:
                k = meshoptimizer.simplify_sloppy(out, F.astype('u4').ravel(), V, target_index_count=int(alvo * 3), target_error=.05)
            else:
                k = meshoptimizer.simplify(out, F.astype('u4').ravel(), V, target_index_count=int(alvo * 3), target_error=.12, options=meshoptimizer.SIMPLIFY_PRUNE)
            F = out[:k].reshape(-1, 3).astype(int)
            if len(F) < alvo * 1.35:
                break
    V = V.astype(float)
    a = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1)
    F = F[a > a.max() * 1e-9]
    u, inv = np.unique(F, return_inverse=True)
    return V[u], inv.reshape(-1, 3)


def arestas(V, F, graus):
    m, n = crease(Mesh(V, F, np.zeros((len(V), 2)), np.ones((len(V), 1))), graus)
    return m.V, m.F, n


# ─── atlas ───
def arrumar(pecas, lado):
    """desdobra e arruma; baixa a densidade até caber tudo num quadrado"""
    tpu = None
    dens = 1.0
    area = sum(p['area'] * p['dens'] ** 2 for p in pecas)
    base = np.sqrt(lado * lado * .62 / area)
    while True:
        at = xatlas.Atlas()
        for p in pecas:
            at.add_mesh((p['V'] * p['dens'] * 10).astype('f4'), p['F'].astype('u4'), p['N'].astype('f4'))
        c, q = xatlas.ChartOptions(), xatlas.PackOptions()
        c.max_iterations = 2
        q.padding, q.bilinear, q.texels_per_unit = 3, True, base * dens / 10
        q.max_chart_size = lado - 8
        at.generate(c, q)
        w, h = at.width, at.height
        print(f'  atlas {w}×{h}, densidade {dens:.2f}, ocupação {at.utilization:.0%}', flush=True)
        if max(w, h) <= lado and at.atlas_count == 1:
            break
        dens *= min(.97, max(.8, (lado / max(w, h)) ** 1.8 if at.atlas_count == 1 else .85))
    for i, p in enumerate(pecas):
        vm, F, uv = at[i]
        p['V'], p['N'], p['F'], p['UV'] = p['V'][vm], p['N'][vm], F.astype(int), uv * [w, h] / lado


@nb.njit(cache=True)
def pintar(UV, F, V, N, T, B, L, tri, pos, nor, tg, bt):
    """um texel por ponto: posição e referencial interpolados (como a placa gráfica fará)"""
    for f in range(len(F)):
        a, b, c = F[f]
        x0, y0, x1, y1, x2, y2 = UV[a, 0] * L, UV[a, 1] * L, UV[b, 0] * L, UV[b, 1] * L, UV[c, 0] * L, UV[c, 1] * L
        d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9:
            continue
        for y in range(max(0, int(min(y0, y1, y2) - 1.5)), min(L, int(max(y0, y1, y2) + 2.5))):
            for x in range(max(0, int(min(x0, x1, x2) - 1.5)), min(L, int(max(x0, x1, x2) + 2.5))):
                px, py = x + .5, y + .5
                w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / d
                w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / d
                w0 = 1 - w1 - w2
                fora = min(w0, w1, w2)
                dentro = fora >= -1e-6
                if not dentro:
                    # margem de texel e meio à volta, só onde não houver triângulo
                    if tri[y, x] >= 0:
                        continue
                    w0, w1, w2 = max(w0, 0.), max(w1, 0.), max(w2, 0.)
                    s = w0 + w1 + w2
                    w0, w1, w2 = w0 / s, w1 / s, w2 / s
                    ex, ey = x0 * w0 + x1 * w1 + x2 * w2 - px, y0 * w0 + y1 * w1 + y2 * w2 - py
                    if ex * ex + ey * ey > 2.2:
                        continue
                tri[y, x] = f if dentro else -2
                for k in range(3):
                    pos[y, x, k] = V[a, k] * w0 + V[b, k] * w1 + V[c, k] * w2
                    nor[y, x, k] = N[a, k] * w0 + N[b, k] * w1 + N[c, k] * w2
                    tg[y, x, k], bt[y, x, k] = T[f, k], B[f, k]


def cozer(pecas, L):
    A, Nn, M = np.zeros((L, L, 3)), np.zeros((L, L, 3)) + [127.5, 127.5, 255], np.zeros((L, L, 3)) + [255, 200, 0]
    feito = np.zeros((L, L), bool)
    for p in pecas:
        tri = np.full((L, L), -1, np.int64)
        pos, nor, tg, bt = (np.zeros((L, L, 3)) for _ in range(4))
        V, F, UV = p['V'], p['F'], p['UV']
        e1, e2, d1, d2 = V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]], UV[F[:, 1]] - UV[F[:, 0]], UV[F[:, 2]] - UV[F[:, 0]]
        s = np.sign(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0])[:, None]
        T, B = unit((e1 * d2[:, 1:] - e2 * d1[:, 1:]) * s), unit((e2 * d1[:, :1] - e1 * d2[:, :1]) * s)
        pintar(UV, F, V, p['N'], T, B, L, tri, pos, nor, tg, bt)
        k = (tri != -1) & ~(feito & (tri == -2))
        q, n = pos[k], unit(nor[k])
        sp, sn, sc, so, sd = p['nuvem']
        w = np.linalg.norm(np.ptp(V, 0)) * p.get('lado', .012)
        arv = cKDTree(np.c_[sp, sn * w])
        dist, j = arv.query(np.c_[q, n * w], k=8, workers=-1)
        g = 1 / (dist + dist[:, :1] * .5 + 1e-9)
        # rótulos e faixas colados por cima ganham à superfície que tapam
        fora = ((sp[j] - q[:, None]) * n[:, None]).sum(-1)
        g *= np.exp((fora - fora.max(1, keepdims=True)) / (np.linalg.norm(np.ptp(V, 0)) * 3e-4))
        g = (g / g.sum(1, keepdims=True))[..., None]
        A[k], M[k] = (sc[j] ** 2.2 * g).sum(1) ** (1 / 2.2), (so[j] * g).sum(1)
        d = unit((sd[j] * g).sum(1))
        # referencial como o do three.js: tangentes das derivadas, normal interpolada
        t = unit(tg[k] - n * (tg[k] * n).sum(1, keepdims=True))
        b = unit(bt[k] - n * (bt[k] * n).sum(1, keepdims=True))
        # as UV deste atlas têm v a crescer com a linha da imagem, como o jogo as lê (flipY desligado)
        Nn[k] = (np.c_[(d * t).sum(1), (d * b).sum(1), np.maximum((d * n).sum(1), .08)] * .5 + .5) * 255
        feito |= k
    # espalha as margens para os níveis mais pequenos da textura não apanharem fundo
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(~feito, return_distances=False, return_indices=True)
    return [x[i[0], i[1]] for x in (A, Nn, M)]


def main():
    pasta, saida, nome = sys.argv[1:4]
    conj = SETS[nome]
    pecas, partes = [], []
    for pid, c in conj['pecas'].items():
        P, N, U, M, mats = ler(pasta, c['de'])
        c_ = (P.reshape(-1, 3).min(0) + P.reshape(-1, 3).max(0)) / 2
        c_[1] = P[..., 1].min()
        P = (P - c_) * c.get('esc', 1)
        if c.get('ry'):
            a = np.radians(c['ry'])
            G = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
            P, N = P @ G.T, N @ G.T
        v = np.array([m.vidro for m in mats])[M]
        tam = np.ptp(P.reshape(-1, 3), 0)
        print(f"{pid:14s} {c['de']:44s} {len(P):7d} tri  {tam.round(3)} m  materiais {len(mats)} vidro {v.mean():.0%}", flush=True)
        if '--ver' in sys.argv:
            continue
        # o vidro não tapa o que está por trás
        o = ~v
        o[o] = visiveis(P[o])
        print(f"{'':14s} à vista {o.sum()}", flush=True)
        V, F = reduzir(P[o], c['tri'])
        V, F, n = arestas(V, F, c.get('graus', 48))
        dens = c.get('dens', 1) / tam.max() ** .55
        *nv, area = nuvem(P[o], N[o], U[o], M[o], mats, c.get('pontos', 900_000))
        pecas.append(dict(nome=pid, V=V, F=F, N=n, dens=dens, area=area, nuvem=nv, lado=c.get('lado', .012)))
        if v.any() and c.get('vidro', 0):
            V, F = reduzir(P[v], c['vidro'])
            V, F, n = arestas(V, F, 60)
            partes.append(dict(name=pid + '.vidro', V=V, N=n, UV=np.zeros((len(V), 2)), F=F))
        Material.cache.clear()
    if '--ver' in sys.argv:
        return
    L = conj.get('lado', 2048)
    arrumar(pecas, L)
    A, Nn, M = cozer(pecas, L)
    for p in pecas:
        partes.append(dict(name=p['nome'], V=p['V'], N=p['N'], UV=p['UV'], F=p['F'], extra=dict(tam=np.ptp(p['V'], 0).round(3).tolist())))
        print(f"  {p['nome']:14s} {len(p['F'])} tri  {len(p['V'])} vért.")
    write(f'{saida}/{nome}.bin', partes, {})
    im = lambda a: Image.fromarray(np.clip(np.round(a), 0, 255).astype('u1'))
    im(A).save(f'{saida}/{nome}_a.webp', quality=86, method=6)
    im(Nn).save(f'{saida}/{nome}_n.webp', quality=88, method=6)
    im(M).resize((L // 2, L // 2), Image.BOX).save(f'{saida}/{nome}_m.webp', quality=84, method=6)
    print({f: os.path.getsize(f'{saida}/{nome}{f}') // 1024 for f in ('.bin', '_a.webp', '_n.webp', '_m.webp')}, 'KB')


if __name__ == '__main__':
    main()
