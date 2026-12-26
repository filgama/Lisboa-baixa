"""O Tomás. Uso: python hero.py <pasta com hiker(.glb,-rigged.glb), man(.glb,-rigged.glb) e B1.glb> <saída>
Cara, mãos e botas de um modelo; cabelo, blusão e calças de outro; mochila à parte. Tudo é reduzido e cozido num só atlas."""
import sys
import bpy
import numpy as np
import scipy.sparse as sp
import scipy.sparse.csgraph as cg
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from lib import *
from pose import remap, rest

SRC, OUT = sys.argv[1:3]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 4096
ARM, FORE, LEG, CURL = (.11, -.275, -.025), (.075, -.255, .07), .045, (1.25, 1.45, .75)


class Source:
    """malha densa com texturas próprias e os pesos da versão animada"""
    def __init__(self, name):
        g = Glb(f'{SRC}/{name}.glb')
        i, _, p = next(iter(g.prims()))
        a = p['attributes']
        V = g.acc(a['POSITION'])
        self.V = (np.c_[V, np.ones(len(V))] @ g.world[i].T)[:, :3]
        self.UV, self.F = g.acc(a['TEXCOORD_0']).astype(float), g.acc(p['indices']).reshape(-1, 3).astype(int)
        self.mat = g.material(p['material'])
        A = np.asarray(self.mat['albedo'])
        u = np.clip(self.UV, 0, .9999)
        self.C = A[(u[:, 1] * A.shape[0]).astype(int), (u[:, 0] * A.shape[1]).astype(int)].astype(float)
        self.first, self.inv = weld(self.V)
        self.n = len(self.first)
        E = np.vstack([self.inv[self.F[:, :2]], self.inv[self.F[:, 1:]]])
        self.E = E[E[:, 0] != E[:, 1]]

    def parts(self, ok):
        """ilhas dos vértices escolhidos"""
        o = np.zeros(self.n, bool)
        o[self.inv[ok]] = True
        E = self.E[o[self.E].all(1)]
        _, l = cg.connected_components(sp.coo_matrix((np.ones(len(E)), E.T), shape=(self.n,) * 2), False)
        return np.where(o, l, -1)[self.inv]

    def flood(self, ok, seed):
        l = self.parts(ok)
        return (l == l[seed]) & (l >= 0)

    def spread(self, mask, k):
        """alarga (k > 0) ou encolhe a escolha k anéis"""
        m = np.zeros(self.n, bool)
        m[self.inv[mask]] = True
        if k < 0:
            m = ~m
        for _ in range(abs(k)):
            q = m.copy()
            np.logical_or.at(q, self.E[:, 0], m[self.E[:, 1]])
            np.logical_or.at(q, self.E[:, 1], m[self.E[:, 0]])
            m = q
        return (m if k > 0 else ~m)[self.inv]

    def rig(self, name):
        _, m, r = load_skinned(f'{SRC}/{name}-rigged.glb')
        # a versão animada tem a mesma pose; o esqueleto vem em centímetros ou metros
        k = np.ptp(self.V[:, 1]) / np.ptp(m.V[:, 1])
        d, i = cKDTree(m.V * k).query(self.V, k=4)
        w = 1 / (d + 1e-4)
        self.W = (m.W[i] * w[..., None]).sum(1) / w.sum(1)[:, None]
        r.P = r.P * k
        if np.abs(r.P).max() > 3:
            r.P /= 100
        ids = {}
        n = r.names.index
        for a, b in dict(hips='Hips', spine='Spine01', chest='Spine', neck='neck', head='Head').items():
            ids[a] = n(b)
        ids['jaw'] = None
        for s, t in (('L', 'Left'), ('R', 'Right')):
            for a, b in dict(arm='Arm', fore='ForeArm', hand='Hand', leg='UpLeg', shin='Leg', foot='Foot').items():
                ids[a + s] = n(t + b)
        self.r, self.ids = r, ids


def add_bone(src, parent, p):
    r = src.r
    r.names.append(f'dedo{len(r.names)}')
    r.parent.append(parent)
    r.P = np.vstack([r.P, p])
    r.T = np.repeat(np.eye(4)[None], len(r.names), 0)
    r.kids = {i: [j for j, q in enumerate(r.parent) if q == i] for i in range(len(r.names))}
    src.W = np.c_[src.W, np.zeros(len(src.W))]
    return len(r.names) - 1


def fingers(src, hand, s):
    """encontra os dedos pela forma e dá-lhes três ossos a cada um"""
    k, w = (1 if s == 'L' else -1), src.ids['hand' + s]
    H = src.V[hand]
    top, low = H[H[:, 1] > H[:, 1].max() - .02].mean(0), H[H[:, 1] < H[:, 1].min() + .03].mean(0)
    ax = unit(low - top)
    t = (src.V - top) @ ax
    L = t[hand].max()

    def split(q, count):
        l = src.parts(hand & (t > q * L))
        u, c = np.unique(l[l >= 0], return_counts=True)
        return [l == i for i in u[np.argsort(-c)][:count]]
    thumb = min(split(.45, 2), key=lambda m: m.sum())
    four = sorted(split(.62, 5), key=lambda m: -m.sum())[:5]
    four = sorted([m for m in four if not (m & thumb).any()][:4], key=lambda m: -src.V[m][:, 2].mean())
    P, chains = src.V, []
    for m in four + [thumb]:
        Q = P[m]
        c = Q.mean(0)
        d = np.linalg.svd(Q - c, full_matrices=False)[2][0]
        d = d if d @ ax > 0 else -d
        z = (Q - c) @ d
        tip, base = c + d * z.max(), c + d * z.min()
        back = .034 if m is thumb else .03
        a = base - d * back
        if m is thumb:
            a = a * .72 + (src.r.P[w] + ax * .015) * .28
        d = unit(tip - a)
        n = np.linalg.norm(tip - a)
        chains.append((m, a, d, n))
    f, near, frac = [], [], []
    for m, a, d, n in chains:
        q = P - a
        z = q @ d
        dist = np.linalg.norm(q - np.clip(z, 0, n)[:, None] * d, axis=1)
        near.append(np.where(m, 0, dist))
    near = np.array(near)
    own = np.array([c[0] for c in chains])
    soft = np.exp(-(near / .009) ** 2) + 1e-9
    soft = np.where(own.any(0), own, soft / soft.sum(0))
    W = src.W
    W[hand] = 0
    W[hand, w] = 1
    for i, (m, a, d, n) in enumerate(chains):
        z = (P - a) @ d
        th = i == 4
        cut = (0, .42 * n, .72 * n) if th else (0, .46 * n, .74 * n)
        b, par = [], w
        for c in cut:
            par = add_bone(src, par, a + d * c)
            b.append(par)
        W = src.W
        g = [smooth(c - (.02 if j == 0 else .007), c + (.016 if j == 0 else .007), z) for j, c in enumerate(cut)]
        g = [g[0], g[0] * g[1], g[0] * g[1] * g[2]]
        for j in range(3):
            q = soft[i] * (g[j] - (g[j + 1] if j < 2 else 0)) * hand
            W[:, b[j]] += q
            W[:, w] -= q
        f.append(b[0])
    src.W = np.clip(src.W, 0, None)
    src.W /= src.W.sum(1, keepdims=True)
    return [f[0], f[3]], f


def grip(rig, w, roots, k):
    """fecha a mão à volta de um punho: quatro dedos dobrados e o polegar por cima"""
    ax, inward = unit(np.array(FORE) * [k, 1, 1]), np.array([-k, 0, 0.])
    fwd = np.array([0, 0, 1.]) - ax * ax[2]
    hinge = unit(np.cross(ax, inward))
    mid = []
    for i, root in enumerate(roots[:4]):
        chain = rig.below(root)
        for b, g in zip(chain, CURL):
            rig.apply(b, axis_angle(hinge, g * (.93 + i * .035)))
        mid += [rig.pos(b) for b in chain]
    t = rig.below(roots[4])
    rig.align(t[0], t[1], ax * .42 + inward * .7 + fwd * .12)
    rig.align(t[1], t[2], ax * .5 + inward * .3 - fwd * .62)
    rig.apply(t[2], axis_angle(unit(np.cross(ax, -fwd)), .3))
    return np.array([-.010 * k, -.083, .022])  # centro do túnel do punho, medido na malha


def ears(V, y, x):
    q = V[(np.abs(V[:, 0]) > x) & (V[:, 1] > y) & (V[:, 1] < y + .1)]
    return np.array([0, (q[:, 1].min() + q[:, 1].max()) / 2, np.median(q[:, 2])])


def H_normals(src, V):
    return Mesh(V, src.F, src.UV).normals()


def part(name, src, keep, V, W):
    m, u = subset(Mesh(V, src.F, src.UV, W), keep[src.F].all(1))
    m.C = src.C[u]
    return dict(name=name, m=m, mat=src.mat)


def assemble():
    H, M, hp, mp, VH, VM, WH, WM, JH, J, fist = build()
    out = []
    # cabeça: orelhas com orelhas
    e0, e1 = ears(H.V[hp['head']], 1.6, .093), ears(M.V[~mp['body'] & (M.C[:, 0] > 125) & (M.C[:, 0] - M.C[:, 2] > 38)], 1.6, .079)
    print('orelhas', e0, e1)
    d = e1 - e0
    P = H.V + d
    r, g, b = H.C.T
    c = np.array([0, e1[1] + .035, e1[2] + .005])
    hair = hp['head'] & (r - b > 60) & (g > b * 1.35) & ((P[:, 1] > e1[1] + .055) | ((P[:, 2] < e1[2] - .012) & (P[:, 1] > e1[1] - .06)))
    # o cabelo antigo recolhe-se para servir de forro ao novo
    q = P - c
    n = np.linalg.norm(q, axis=1)
    u = q / n[:, None]
    lim = 1 / np.sqrt((u[:, 0] / .079) ** 2 + (u[:, 1] / .098) ** 2 + (u[:, 2] / .098) ** 2)
    ge = P[:, 1] - (1.556 - .66 * P[:, 2])
    P = P - np.where((ge > 0) & (ge < .004), ge, 0)[:, None] * [0, .7, .46]
    P = np.where(hair[:, None], c + u * np.minimum(n, lim)[:, None], P)
    # o pescoço acaba num plano e assenta no do outro corpo
    gap = P[:, 1] - (1.556 - .66 * P[:, 2])
    keep = hp['head'] & (gap > 0) & ~((r > 90) & (g < r * .36) & (P[:, 2] < .02) & (P[:, 1] < 1.6)) & ~((H.C.max(1) < 62) & (P[:, 1] < 1.57))
    l = H.parts(keep)
    keep = l == np.bincount(l[l >= 0]).argmax()
    N = Mesh(VM, M.F, M.UV).normals()
    ne = mp['body'] & (VM[:, 1] > 1.47) & (np.hypot(VM[:, 0], VM[:, 2]) < .085)
    _, i = cKDTree(VM[ne]).query(P)
    near = VM[ne][i] + N[ne][i] * .0012
    t = smooth(.032, .004, gap)[:, None] * (np.linalg.norm(near - P, axis=1) < .035)[:, None]
    P = P + (near - P) * t
    W = np.zeros((len(P), 22))
    t = smooth(J0[B['neck'], 1] + .03, J0[B['head'], 1] - .01, P[:, 1])
    W[:, B['head']], W[:, B['neck']] = t, 1 - t
    out.append(part('cara', H, keep, P, W))
    W = np.zeros((len(M.V), 22))
    t = smooth(J0[B['neck'], 1] + .03, J0[B['head'], 1] - .01, M.V[:, 1])
    W[:, B['head']], W[:, B['neck']] = t, 1 - t
    out.append(part('cabelo', M, mp['hair'], c + (M.V - c) * 1.01, W))
    # bainhas direitas, com folga para as botas
    Q, body = VM.copy(), mp['body'].copy()
    for t in 'LR':
        f, k = J[B['foot' + t]], (1 if t == 'L' else -1)
        z = body & (Q[:, 1] < .3) & (Q[:, 0] * k > 0)
        g = (1 + .2 * smooth(.26, .1, Q[:, 1]))[:, None]
        c = np.array([f[0], 0, f[2] - .004])
        Q = np.where(z[:, None], c + (Q - c) * [1, 1, 1] * np.c_[g, np.ones_like(g), g], Q)
        body &= ~(z & (Q[:, 1] < .088))
        Q[z, 1] = np.maximum(Q[z, 1], .094)
    out.append(part('roupa', M, body, Q, WM))
    for t in 'LR':
        j = B['hand' + t]
        d = unit(J[j] - J[B['fore' + t]])
        R = (VH - JH[j]) * .96
        a = R @ d
        R = a[:, None] * d + (R - a[:, None] * d) * (.74 + .26 * smooth(-.008, .034, a))[:, None]
        if t == 'L':
            R = R + H_normals(H, VH) * .0016
        out.append(part('mao' + t, H, hp['hands'][t], R + J[j] - d * .034, WH))
        j, k = B['foot' + t], (1 if t == 'L' else -1)
        l = H.parts(hp['boots'] & (H.V[:, 0] * k > 0))
        out.append(part('bota' + t, H, l == np.bincount(l[l >= 0]).argmax(), VH + (J[j] - JH[j]) * [1, 0, 1] + [0, .018, 0], WH))
    out.append(pack(H, J))
    return out, J, fist


def build():
    H, M = Source('hiker'), Source('man')
    H.rig('hiker'), M.rig('man')
    print('rig', H.r.P[0], M.r.P[0])

    # ── caminheiro: cabeça, mãos, botas
    V, (r, g, b) = H.V, H.C.T
    mx = H.C.max(1)
    red, dark = (r > 90) & (g < r * .36) & (np.abs(g - b) < 22) & (V[:, 1] < 1.56), (mx < 62) & (r - b < 14)
    ball = np.hypot(V[:, 0], V[:, 2] - .07) < .2
    head = H.flood((V[:, 1] > 1.46) & ball & ~red & ~(dark & (V[:, 1] < 1.56)), np.argmax(V[:, 1]))
    fing, hands, digits = {}, {}, {}
    for s, k in (('L', 1), ('R', -1)):
        tip = np.argmin(np.where(V[:, 0] * k > .45, V[:, 1], 9))
        hands[s] = H.flood((V[:, 0] * k > .42) & (V[:, 1] < 1.1) & ~((r > 90) & (g < r * .36)) & (mx > 70), tip)
        fing[s], digits[s] = fingers(H, hands[s], s)
    grey = (mx > 50) & (np.abs(r - b) < 14) & (V[:, 1] > .06)
    boots = np.zeros(len(V), bool)
    for k in (1, -1):
        boots |= H.flood((V[:, 1] < .2) & ~grey & (V[:, 0] * k > 0), np.argmin(np.where(V[:, 0] * k > .1, V[:, 1], 9)))

    l = H.parts((V[:, 1] < .2) & ~boots)  # falhas dentro da bota
    for i in np.unique(l[l >= 0]):
        if V[l == i][:, 1].max() < .1:
            boots |= l == i
    boots &= V[:, 1] < .128

    # ── homem: cabelo, blusão, calças
    V, (r, g, b) = M.V, M.C.T
    mx = M.C.max(1)
    skin = (r > 125) & (r - b > 38) & (r > g + 14)
    hair = M.flood((V[:, 1] > 1.535) & (mx < 175) & (r - b > 8) & ((V[:, 2] < -.02) | (V[:, 1] > 1.672)), np.argmax(V[:, 1]))
    mh = np.zeros(len(V), bool)
    for k in (1, -1):
        mh |= M.flood((V[:, 0] * k > .4) & (V[:, 1] < 1.12) & skin, np.argmax(V[:, 0] * k))
    shoe = (V[:, 1] < .19) & ~((b > r + 3) & (mx < 150))
    shoes = np.zeros(len(V), bool)
    for k in (1, -1):
        shoes |= M.flood(shoe & (V[:, 0] * k > 0), np.argmin(np.where(V[:, 0] * k > .05, V[:, 1], 9)))
    body = ~M.spread(shoes, 1) & ~M.spread(mh, 1) & ((V[:, 1] < 1.555) | ((V[:, 1] < 1.61) & (V[:, 2] < .01) & ~hair))
    l = M.parts(body)
    body = l == np.bincount(l[l >= 0]).argmax()

    # ── a mesma pose para os dois
    fm = {s: [] for s in 'LR'}
    for s, t in (('L', 'Left'), ('R', 'Right')):  # o homem não tem dedos: bastam dois pontos da palma
        w = M.ids['hand' + s]
        q = M.V[mh & (M.V[:, 0] * (1 if s == 'L' else -1) > 0)]
        ax = unit(q.mean(0) - M.r.P[w])
        x = unit(np.cross(ax, [1 if s == 'L' else -1, 0, 0]))
        x = np.array([1. if s == 'L' else -1., 0, 0]) if abs(x[2]) < .5 else x
        for e in (1, -1):
            fm[s].append(add_bone(M, w, M.r.P[w] + ax * .08 + x * .03 * e))
    rest(M.r, M.ids, fm, ARM, FORE, LEG)
    rest(H.r, H.ids, fing, ARM, FORE, LEG)
    fist = {s: grip(H.r, H.ids['hand' + s], digits[s], 1 if s == 'L' else -1) for s in 'LR'}
    WM, JM = remap(M, M.r, M.ids)
    WH, JH = remap(H, H.r, H.ids)
    global J0
    J0 = np.array([M.r.P[M.ids[k]] if k in M.ids and M.ids[k] is not None else [0, 0, 0] for k in ('hips', 'spine', 'chest', 'neck', 'head')])
    VM, VH = M.r.skin(M.V, M.W), H.r.skin(H.V, H.W)
    return H, M, dict(head=head, hands=hands, boots=boots), dict(hair=hair, body=body), VH, VM, WH, WM, JH, JM, fist


def pack(H, J):
    """mochila com rolo de cama, tirada do caminheiro; `relief` diz o que são correias"""
    V, c = H.V, H.C
    mx = c.max(1)
    k = H.flood((mx < 88) & (c[:, 0] - c[:, 2] < 20) & (V[:, 1] > .8) & (V[:, 1] < 1.62) & (V[:, 2] < .17), np.argmin(V[:, 2]))
    l = H.parts(~k & (V[:, 2] < -.12) & (V[:, 1] > 1) & (V[:, 1] < 1.62))  # falhas de cor dentro da lona
    for i in np.unique(l[l >= 0]):
        if (l == i).sum() < 1500:
            k |= l == i
    k &= (V[:, 2] < -.035) & ~((V[:, 2] > -.082) & (V[:, 1] < 1.22))
    l = H.parts(k)
    k = l == np.bincount(l[l >= 0]).argmax()
    P = V[H.first]
    q = np.zeros(H.n, bool)
    q[H.inv[k]] = True
    E = H.E[q[H.E].all(1)]
    G = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(H.n,) * 2).tocsr()
    G = sp.diags(1 / np.maximum(np.asarray(G.sum(1)).ravel(), 1)) @ G
    Q = P.copy()
    for _ in range(90):
        Q = np.where(q[:, None], G @ Q, Q)
    N = Mesh(V, H.F, H.UV).normals()[H.first]
    r = ((P - Q) * N).sum(1)
    m = r.copy()
    for _ in range(260):  # tira a curvatura grande: sobra só o que está pousado em cima
        m = np.where(q, G @ m, m)
    r = (r - m)[H.inv]
    W = np.zeros((len(V), 22))
    W[:, B['chest']] = 1
    p = part('mochila', H, k, V + [0, -.045, -.068], W)
    p['relief'] = r[np.unique(H.F[k[H.F].all(1)])]
    print('relevo', np.percentile(p['relief'], [5, 25, 50, 75, 90, 97]).round(4))
    return p


# ───────── Blender: redução, novo mapa de texturas e cozedura ─────────
FACES = dict(cara=17000, cabelo=13000, roupa=21000, maoL=10000, maoR=10000, botaL=2600, botaR=2600, mochila=13000)
ROOM = dict(cara=2.6, cabelo=1.3, roupa=1, maoL=1.7, maoR=1.7, botaL=1.1, botaR=1.1, mochila=1.05)


def to_mesh(name, m, uv=True):
    u, inv = np.unique(np.round(m.V, 5), axis=0, return_inverse=True)
    F = inv.ravel()[m.F]
    ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
    F = F[ok]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(u))
    me.vertices.foreach_set('co', u.reshape(-1).astype('f4'))
    me.loops.add(F.size)
    me.loops.foreach_set('vertex_index', F.reshape(-1).astype('i4'))
    me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype='i4'))
    me.update()
    if uv:
        U = m.UV[m.F[ok]].reshape(-1, 2) * [1, -1] + [0, 1]
        me.uv_layers.new(name='u').data.foreach_set('uv', U.reshape(-1).astype('f4'))
    me.validate()
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def image(im, colour):
    a = np.asarray(im.convert('RGB') if isinstance(im, Image.Image) else Image.fromarray(np.clip(im, 0, 255).astype('u1')).convert('RGB'))
    h, w = a.shape[:2]
    q = bpy.data.images.new('i', w, h)
    q.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    q.pixels.foreach_set(np.dstack([a[::-1] / 255., np.ones((h, w))]).reshape(-1).astype('f4'))
    q.update()
    return q


def dense_material(mat):
    m = bpy.data.materials.new('d')
    m.use_nodes = True
    t = m.node_tree
    n, l = t.nodes, t.links
    n.clear()
    tx = {}
    for k, im, c in (('albedo', mat['albedo'], False), ('normal', mat['normal'], False), ('rough', mat['rough'] if mat['rough'] is not None else np.full((8, 8), 200.), False)):
        tx[k] = n.new('ShaderNodeTexImage')
        tx[k].image = image(im, c)
    e, b, nm, out = n.new('ShaderNodeEmission'), n.new('ShaderNodeBsdfDiffuse'), n.new('ShaderNodeNormalMap'), n.new('ShaderNodeOutputMaterial')
    l.new(tx['normal'].outputs[0], nm.inputs['Color'])
    l.new(nm.outputs[0], b.inputs['Normal'])
    m['e'] = 1

    def mode(k):
        if k == 'normal':
            l.new(b.outputs[0], out.inputs[0])
        else:
            l.new(tx[k].outputs[0], e.inputs[0])
            l.new(e.outputs[0], out.inputs[0])
    return m, mode


def bake(parts):
    """devolve as peças leves com o novo mapa e as imagens cozidas"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 1
    lows = []
    for p in parts:
        o = to_mesh('l_' + p['name'], p['m'], False)
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = min(1, FACES[p['name']] / len(o.data.polygons))
        d.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.modifier_apply(modifier='d')
        o.select_set(False)
        print(p['name'], len(p['m'].F), '→', len(o.data.polygons), flush=True)
        lows.append(o)
    for o in lows:
        o.select_set(True)
    bpy.context.view_layer.objects.active = lows[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.13, island_margin=0, area_weight=.4, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    for o, p in zip(lows, parts):
        q = o.data.uv_layers.active.data
        U = np.zeros(len(q) * 2, 'f4')
        q.foreach_get('uv', U)
        q.foreach_set('uv', U * ROOM[p['name']])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.0022, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    print('mapa feito', flush=True)
    imgs = {}
    for k in ('albedo', 'rough', 'normal', 'pos', 'id'):
        imgs[k] = bpy.data.images.new(k, SIZE, SIZE, float_buffer=k == 'pos')
        imgs[k].colorspace_settings.name = 'Non-Color'
    lm = bpy.data.materials.new('l')
    lm.use_nodes = True
    t = lm.node_tree
    t.nodes.clear()
    slot, geo, em, out, rgb = (t.nodes.new(x) for x in ('ShaderNodeTexImage', 'ShaderNodeNewGeometry', 'ShaderNodeEmission', 'ShaderNodeOutputMaterial', 'ShaderNodeRGB'))
    t.links.new(em.outputs[0], out.inputs[0])
    t.nodes.active = slot
    for o in lows:
        o.data.materials.clear()
        o.data.materials.append(lm)
    sel = lambda *os: ([x.select_set(False) for x in sc.objects], [x.select_set(True) for x in os])
    mg = max(2, SIZE // 700)
    for i, (o, p) in enumerate(zip(lows, parts)):
        hi = to_mesh('h', p['m'])
        m, mode = dense_material(p['mat'])
        hi.data.materials.append(m)
        for x in lows:
            x.hide_render = x is not o
        d = .012 if p['name'] in ('roupa', 'mochila') else .006
        for k in ('albedo', 'rough', 'normal'):
            mode(k)
            slot.image = imgs[k]
            sel(hi, o)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.bake(type='NORMAL' if k == 'normal' else 'EMIT', use_selected_to_active=True, cage_extrusion=d, max_ray_distance=d * 2.5, margin=mg, margin_type='EXTEND', use_clear=False)
        bpy.data.objects.remove(hi)
        sel(o)
        for k in ('pos', 'id'):
            slot.image = imgs[k]
            if k == 'pos':
                t.links.new(geo.outputs['Position'], em.inputs[0])
            else:
                rgb.outputs[0].default_value = ((i + 1) * .1, 0, 0, 1)
                t.links.new(rgb.outputs[0], em.inputs[0])
            bpy.ops.object.bake(type='EMIT', margin=mg, margin_type='EXTEND', use_clear=False)
        print('cozido', p['name'], flush=True)
    res = {}
    for k, im in imgs.items():
        a = np.empty(SIZE * SIZE * 4, 'f4')
        im.pixels.foreach_get(a)
        res[k] = a.reshape(SIZE, SIZE, 4)[::-1, :, :3].copy()
    low = []
    for o, p in zip(lows, parts):
        me = o.data
        V, L, U = np.zeros(len(me.vertices) * 3, 'f4'), np.zeros(len(me.loops), 'i4'), np.zeros(len(me.loops) * 2, 'f4')
        me.vertices.foreach_get('co', V)
        me.loops.foreach_get('vertex_index', L)
        me.uv_layers.active.data.foreach_get('uv', U)
        V, U = V.reshape(-1, 3).astype(float), U.reshape(-1, 2) * [1, -1] + [0, 1]
        key, k = np.unique(np.c_[L, np.round(U * 32768)].astype(np.int64), axis=0, return_inverse=True)
        U2 = np.zeros((len(key), 2))
        U2[k.ravel()] = U
        d, i = cKDTree(p['m'].V).query(V[key[:, 0]], k=3)
        w = 1 / (d + 1e-4)
        W = (p['m'].W[i] * w[..., None]).sum(1) / w.sum(1)[:, None]
        low.append(dict(name=p['name'], m=Mesh(V[key[:, 0]], k.reshape(-1, 3), U2, W)))
    return low, res


# ───────── cabelo: cartões de madeixas ─────────
ROWS, COLS, STRIP = 4, 8, 512  # faixa extra no fundo do atlas, só para as madeixas


def strands(w):
    """textura das madeixas: cor, normal, rugosidade e recorte; o comprimento corre em x"""
    rng = np.random.default_rng(11)
    H, W = STRIP, w
    ch, cw = H // ROWS, W // COLS
    col, nor, alp = np.zeros((H, W, 3), 'f4'), np.zeros((H, W, 3), 'f4') + [0, 0, 1], np.zeros((H, W), 'f4')
    top = np.zeros((H, W), 'f4') - 1
    t = np.linspace(0, 1, cw)
    for r in range(ROWS):
        for c in range(COLS):
            fine = r == ROWS - 1
            n = 6 + c % 4 if fine else 40 + 9 * r
            for i in range(n):
                a = rng.beta(1.5, 1.5) * .76 + .12
                mid = .5 + rng.normal(0, .12)
                conv = (a - mid) * (1 - .62 * t ** 1.6) + mid
                y = (conv + rng.normal(0, .035) * np.sin(t * rng.uniform(2, 5) + rng.uniform(0, 6)) * t) * ch
                end = rng.uniform(.5, 1)
                st = rng.uniform(0, .3)
                wd = rng.uniform(.75, 1.5) * (w / 4096) * 2 * np.clip((end - t) / .4, 0, 1) ** .7 * smooth(st, st + .1, t) ** .7
                depth, tone = rng.uniform(), np.exp(rng.normal(0, .17))
                warm = rng.normal(0, .06)
                for x in np.nonzero(wd > .25)[0]:
                    y0, y1 = int(max(1, np.floor(y[x] - wd[x]))), int(min(ch - 2, np.ceil(y[x] + wd[x])))
                    if y1 < y0:
                        continue
                    yy = np.arange(y0, y1 + 1)
                    q = (yy - y[x]) / max(wd[x], .5)
                    ok = (np.abs(q) <= 1.15) & (depth >= top[r * ch + yy, c * cw + x])
                    Y = r * ch + yy[ok]
                    X = c * cw + x
                    top[Y, X] = depth
                    alp[Y, X] = 1
                    k = tone * (.55 + .55 * depth) * (.5 + .5 * smooth(0, .22, t[x])) * (.8 + .35 * t[x])
                    col[Y, X] = np.array([1 + warm, 1, 1 - warm]) * k
                    nor[Y, X, 1] = -np.clip(q[ok], -1, 1) * .6
    nor /= np.linalg.norm(nor, axis=2, keepdims=True)
    # sangra a cor para fora do recorte: sem auréolas nas miniaturas
    m = alp[..., None]
    b, k = blur(col * m, 6), blur(alp, 6)[..., None]
    col = np.where(m > 0, col, b / np.maximum(k, 1e-3))
    return col, nor, blur(alp, .5)


def flow(m, ref, k=26, passes=5):
    """direção das madeixas: a da menor curvatura da superfície, alisada e orientada"""
    f, _ = weld(m.V)
    P, N = m.V[f], m.normals()[f]
    tree = cKDTree(P)
    _, I = tree.query(P, k=k)
    e1 = np.cross(N, np.where(np.abs(N[:, :1]) > .8, [[0, 1., 0]], [[1., 0, 0]]))
    e1 = unit(e1)
    e2 = np.cross(N, e1)
    dp, dn = P[I[:, 1:]] - P[:, None], N[I[:, 1:]] - N[:, None]
    pr = lambda d, e: (d * e[:, None]).sum(2)
    A = np.stack([pr(dp, e1), pr(dp, e2)], 2)
    Bn = np.stack([pr(dn, e1), pr(dn, e2)], 2)
    AtA = np.einsum('nki,nkj->nij', A, A) + np.eye(2) * 1e-9
    M = np.linalg.solve(AtA, np.einsum('nki,nkj->nij', A, Bn))
    M = (M + M.transpose(0, 2, 1)) / 2
    w, v = np.linalg.eigh(M @ M)
    d = v[:, 0, :1] * e1 + v[:, 1, :1] * e2
    conf = np.sqrt(np.maximum(w[:, 1], 0)) - np.sqrt(np.maximum(w[:, 0], 0))
    conf = np.clip(conf / np.percentile(conf, 90), 0, 1)
    r = ref(P)
    r = unit(r - (r * N).sum(1)[:, None] * N)
    T = np.einsum('n,ni,nj->nij', conf, d, d) + .25 * np.einsum('ni,nj->nij', r, r)
    for _ in range(passes):
        T = T[I[:, ::2]].mean(1)
    w, v = np.linalg.eigh(T)
    d = v[:, :, 2]
    d = d * np.sign((d * r).sum(1))[:, None]
    for _ in range(3):
        d = unit(d[I[:, ::3]].mean(1))
    return P, N, d, tree


def groom(OUT):
    import pickle
    heads = pickle.load(open(f'{OUT}/cabeca.pkl', 'rb'))
    rng = np.random.default_rng(7)
    c = np.array([0, 1.70, -.028])
    crown = np.array([.012, 1.79, -.075])

    def ref(P):
        q = P - crown
        front = smooth(-.03, .03, P[:, 2]) * smooth(1.70, 1.74, P[:, 1])
        down = unit(q * [1, .2, 1]) + [0, -.75, -.1]
        fwd = np.stack([np.sign(P[:, 0]) * .25, np.full(len(P), .15), np.ones(len(P))], 1)
        return unit(down * (1 - front)[:, None] + fwd * front[:, None])
    cards = []

    def lay(P, N, D, tree, seeds, length, width, lift, rows, steps=8, roll=.35, sag=0., stiff=.45):
        for s0, L in zip(seeds, length):
            p, d = P[s0].copy(), D[s0].copy()
            n = N[s0]
            h = L / steps
            pts, ns = [], []
            up = lift * rng.uniform(.5, 1.5)
            for i in range(steps + 1):
                t = i / steps
                dist, j = tree.query(p, k=6)
                w = 1 / (dist + 1e-4)
                nn = unit((N[j] * w[:, None]).sum(0))
                base = (P[j] * w[:, None]).sum(0) / w.sum()
                off = p - base
                if dist[0] < .012 or off @ nn < 0:
                    n = unit(n * .5 + nn)
                    p = p - nn * (off @ nn)
                    dd = unit((D[j] * w[:, None]).sum(0))
                    d = unit(d * (1 - stiff) + dd * stiff)
                d = unit(d + np.array([0, -sag * t, 0]))
                pts.append(p + n * up * np.sin(np.pi * min(1, .15 + t * .8)) + n * .0008)
                ns.append(n)
                p = p + unit(d - n * (d @ n) * .7) * h
            pts, ns = np.array(pts), np.array(ns)
            tg = unit(np.gradient(pts, axis=0))
            a = rng.normal(0, roll)
            side = unit(np.cross(ns, tg))
            nr = unit(np.cross(tg, side))
            side = side * np.cos(a) + nr * np.sin(a)
            nr = unit(np.cross(tg, side))
            t = np.linspace(0, 1, steps + 1)
            w = width * rng.uniform(.75, 1.25) * (1 - .35 * t ** 2)
            cards.append((pts, side, nr, w, t, int(rng.choice(rows)), int(rng.integers(COLS)), rng.uniform(.78, 1.22), ns))

    area = lambda m: np.linalg.norm(np.cross(m.V[m.F[:, 1]] - m.V[m.F[:, 0]], m.V[m.F[:, 2]] - m.V[m.F[:, 0]]), axis=1)

    def pick(m, P, tree, ok, n):
        a = area(m)
        q = m.V[m.F].mean(1)[rng.choice(len(a), n * 6, p=a / a.sum())]
        j = tree.query(q)[1]
        return j[ok(P[j], j)][:n]
    # volume principal
    hm = heads['cabelo']
    P, N, D, tree = flow(hm, ref)
    outer = lambda q, j: ((unit(q - c) * N[j]).sum(1) > .15)
    j = pick(hm, P, tree, outer, 2300)
    front = P[j][:, 2] > .0
    lay(P, N, D, tree, j, np.where(front, rng.uniform(.035, .075, len(j)), rng.uniform(.025, .05, len(j))), .0095, .0022, [0, 1, 2])
    j = pick(hm, P, tree, outer, 420)  # fios soltos
    lay(P, N, D, tree, j, rng.uniform(.03, .07, len(j)), .008, .0065, [ROWS - 1], roll=.8, stiff=.2)
    # lados e nuca, sobre a cabeça
    fm = heads['cara']
    r, g, b = fm.C.T
    mask = (r - b > 50) & (g > b * 1.25)
    f, _ = weld(fm.V)
    P, N, D, tree = flow(fm, lambda q: unit(np.stack([q[:, 0] * 0, np.full(len(q), -.8), np.where(q[:, 2] < .045, -.45, .1)], 1)), passes=3)
    mk = mask[f]
    _, nb = tree.query(P, k=40)
    core = mk[nb].mean(1) > .93
    lips = (np.abs(P[:, 0]) < .034) & (np.abs(P[:, 1] - 1.594) < .0105) & (P[:, 2] > .06)
    sides = lambda q, j: core[j] & (q[:, 1] > 1.655) & (q[:, 2] < .046) & ((unit(q - c) * N[j]).sum(1) > .3)
    j = pick(fm, P, tree, sides, 1100)
    lay(P, N, D, tree, j, rng.uniform(.012, .024, len(j)), .0065, .001, [1, 2], steps=4, roll=.25)
    # linha da testa: raízes finas que sobem para o topete
    P2, N2, D2 = P, N, np.tile([0, .8, -.35], (len(P), 1)) + np.c_[P[:, 0] * 3, P[:, 0] * 0, P[:, 0] * 0]
    line = lambda q, j: mk[j] & (q[:, 1] > 1.728) & (q[:, 2] > .035)
    j = pick(fm, P, tree, line, 420)
    lay(P2, N2, unit(D2), tree, j, rng.uniform(.018, .034, len(j)), .006, .003, [2, ROWS - 1], steps=5, roll=.3, stiff=.3)
    # barba: fios curtos que quebram o contorno
    beard = lambda q, j: core[j] & ~lips[j] & (q[:, 1] < 1.622) & (q[:, 2] > -.02)
    j = pick(fm, P, tree, beard, 1500)
    DB = unit(np.stack([P[:, 0] * 2, np.full(len(P), -1.), np.full(len(P), .25)], 1) + N * .35)
    lay(P, N, DB, tree, j, rng.uniform(.006, .012, len(j)), .0036, .0007, [1, 2, ROWS - 1], steps=3, roll=.5, sag=.1, stiff=.1)
    n0 = len(cards) - len(j)
    V, Nn, UV, F, C = [], [], [], [], []
    o = 0
    for i, (p, sd, nr, w, t, row, k, tone, ns) in enumerate(cards):
        n = len(p)
        for e in (-1, 1):
            V.append(p + sd * w[:, None] * .5 * e)
            Nn.append(unit(ns * .75 + nr * np.sign((nr * ns).sum(1))[:, None] * .25 + sd * e * .35))
            UV.append(np.c_[(k + .01 + t * .98) / COLS, np.full(n, (row + .5 + .47 * e) / ROWS)])
        a = np.arange(n - 1) + o
        F.append(np.vstack([np.c_[a, a + 1, a + n], np.c_[a + 1, a + n + 1, a + n]]))
        shade = tone * (.8 if i >= n0 else 1)
        C.append(np.full((2 * n, 3), shade) * ([1.05, 1, .97] if i % 3 else [.92, .94, 1]))
        o += 2 * n
    V, Nn, UV, F, C = map(np.vstack, (V, Nn, UV, F, C))
    print('cartões', len(cards), 'triângulos', len(F))
    return V, Nn, UV, F, C


# ───────── correias, cinto, coldre, cartuchos ─────────
GEAR = 512  # segunda faixa extra: couro cosido, lona, latão
TILE = dict(strap=(0, 0, 2048, 160), belt=(0, 176, 2048, 160), web=(0, 352, 2048, 160), panel=(2048, 0, 512, 512), plain=(2560, 0, 1024, 512), brass=(3584, 0, 256, 512), steel=(3840, 0, 256, 512))


def gear_maps(w):
    """couro com costura, desgaste nas arestas e grão; devolve cor, normal, rugosidade e metal"""
    H, k = GEAR, w / 4096
    yy, xx = np.mgrid[0:H, 0:4096].astype('f4')
    q = np.dstack([xx, yy, xx * 0])
    n1, n2, n3 = (noise(q * f, i).astype('f4') for f, i in ((.012, 1), (.05, 2), (.21, 3)))
    rng = np.random.default_rng(21)
    fine = gaussian_filter(rng.standard_normal((H, 4096)).astype('f4'), 1.1)
    cells = np.abs(gaussian_filter(rng.standard_normal((H, 4096)).astype('f4'), 2.4)) * 6
    h = -cells * .5 + fine * .3
    base = np.array([58, 38, 25], 'f4') * (.72 + .5 * n1 + .18 * n3)[..., None]
    rough = 118 + 60 * n2
    metal = np.zeros((H, 4096), 'f4')

    def edge(c, d, t):  # d: distância à aresta em píxeis
        wear = smooth(16, 0, d + (n2 - .5) * 16)
        c = c * (1 - .45 * smooth(9, 2, d))[..., None]
        return c + (np.array([112, 86, 60], 'f4') - c) * (wear * smooth(.35, .7, n3) * t)[..., None]

    def stitch(c, h, line, run, on):
        """pesponto: `line` distância à linha, `run` avanço ao longo dela"""
        p = (run % 17) / 17
        th = on * smooth(2.6, 1.2, np.abs(line)) * smooth(.06, .16, p) * smooth(.94, .8, p)
        gr = on * smooth(5.5, 2.5, np.abs(line))
        c = c * (1 - .5 * gr * (1 - th))[..., None]
        c = c + (np.array([128, 112, 84], 'f4') * (.7 + .4 * n3)[..., None] - c) * th[..., None]
        return c, h - gr * 1.6 + th * 2.4
    col = base.copy()
    for name in ('strap', 'belt'):
        x, y, a, b = TILE[name]
        m = (xx >= x) & (xx < x + a) & (yy >= y - 8) & (yy < y + b + 8)
        v = yy - y
        d = np.minimum(v, b - v)
        c = edge(col, np.clip(d, 0, 99), .9)
        g = h - smooth(14, 0, d) * 3
        c, g = stitch(c, g, d - (20 if name == 'strap' else 15), xx, 1.)
        if name == 'belt':
            c = c * .72
            hole = np.hypot((xx % 96) - 48, v - b / 2)
            c = c * (1 - .85 * smooth(7, 5, hole))[..., None]
            g = g - smooth(9, 6, hole) * 5
        col, h = np.where(m[..., None], c, col), np.where(m, g, h)
    x, y, a, b = TILE['web']
    m = (yy >= y - 8) & (xx < a)
    weave = np.sin(xx * .9) * np.sin((yy - y) * .9)
    col = np.where(m[..., None], np.array([70, 66, 48], 'f4') * (.8 + .25 * n1 + .16 * weave)[..., None], col)
    h, rough = np.where(m, weave * 1.2, h), np.where(m, 225, rough)
    x, y, a, b = TILE['panel']
    m = (xx >= x) & (xx < x + a)
    u, v = xx - x, yy
    d = np.minimum(np.minimum(u, a - u), np.minimum(v, b - v))
    c = edge(col, d, 1.)
    c, g = stitch(c, h - smooth(18, 0, d) * 3, d - 26, np.where(np.minimum(u, a - u) < np.minimum(v, b - v), v, u), 1.)
    col, h = np.where(m[..., None], c, col), np.where(m, g, h)
    for name, c in (('brass', (150, 108, 52)), ('steel', (92, 90, 86))):
        x, y, a, b = TILE[name]
        m = (xx >= x) & (xx < x + a)
        tar = smooth(.45, .75, n2 * .6 + n3 * .4)
        col = np.where(m[..., None], np.array(c, 'f4') * (1 - .55 * tar + .2 * n3)[..., None], col)
        rough = np.where(m, 62 + 95 * tar, rough)
        metal = np.where(m, 255, metal)
        h = np.where(m, fine * .15, h)
    gy, gx = np.gradient(gaussian_filter(h, .7))
    n = np.dstack([-gx * .5, gy * .5, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    f = lambda a: a if k == 1 else np.asarray([np.asarray(Image.fromarray(a[..., i]).resize((w, H))) for i in range(a.shape[2])]).transpose(1, 2, 0)
    return f(col), f(n.astype('f4')), f(rough.astype('f4')[..., None])[..., 0], f(metal.astype('f4')[..., None])[..., 0]


class Kit:
    """peças de couro e metal pousadas no corpo por raios"""
    def __init__(self, body, pack):
        from mathutils.bvhtree import BVHTree
        arm = body.W[:, [B[k + s] for k in ('arm', 'fore', 'hand') for s in 'LR']].sum(1)
        F = body.F[(arm[body.F] < .35).all(1)]
        self.t = BVHTree.FromPolygons(body.V.tolist(), F.tolist())
        self.p = BVHTree.FromPolygons(pack.V.tolist(), pack.F.tolist())
        used = np.unique(F)
        self.kd, self.W = cKDTree(body.V[used]), body.W[used]
        self.out = []

    def hit(self, a, b, tree=None):
        a, b = np.asarray(a, float), np.asarray(b, float)
        q = (tree or self.t).ray_cast(a.tolist(), unit(b - a).tolist(), float(np.linalg.norm(b - a)))
        if q[0] is None:
            return b, unit(a - b)
        n = np.array(q[1])
        return np.array(q[0]), n if n @ (a - b) > 0 else -n

    def uv(self, tile, u, v):
        x, y, a, b = TILE[tile]
        return np.c_[(x + 2 + np.clip(u, 0, 1) * (a - 4)) / 4096, (y + 2 + np.clip(v, 0, 1) * (b - 4)) / GEAR]

    def add(self, V, F, UV, W=None, bone=None):
        V = np.asarray(V, float)
        if W is None:
            if bone is not None:
                W = np.zeros((len(V), 22))
                W[:, B[bone]] = 1
            else:
                d, i = self.kd.query(V, k=8)
                w = 1 / (d + .004)
                W = (self.W[i] * w[..., None]).sum(1) / w.sum(1)[:, None]
        m = Mesh(V, F, UV, W)
        self.out.append(dict(V=m.V, F=m.F, UV=m.UV, W=W, N=hard(m), C=np.ones((len(V), 3))))

    def strap(self, pts, nrm, width, thick, tile='strap', closed=False, bone=None, scale=.3):
        P, N = np.array(pts), np.array(nrm)
        for _ in range(3):  # sem degraus
            Q = P.copy()
            P[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
            if closed:
                P[0] = P[-1] = (Q[1] + 2 * Q[0] + Q[-2]) / 4
            M = N.copy()
            N[1:-1] = unit(M[:-2] + M[1:-1] + M[2:])
        T = np.gradient(P, axis=0)
        if closed:
            T[0] = T[-1] = P[1] - P[-2]
        T = unit(T)
        S = unit(np.cross(N, T))
        N = unit(np.cross(T, S))
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        prof = [(-1, -.6, .035), (-1, .55, .045), (-.9, 1, .07), (0, 1.12, .5), (.9, 1, .93), (1, .55, .955), (1, -.6, .965)]
        n, k = len(P), len(prof)
        V, UV = [], []
        for s, h, v in prof:
            V.append(P + S * s * width / 2 + N * (h * thick))
            r = L / (width / (156 / 2044) * 1.0)
            UV.append(self.uv(tile, 1 - np.abs((r % 2) - 1), np.full(n, v)))
        V, UV = np.concatenate(V), np.concatenate(UV)
        a = np.arange(n - 1)
        F = np.concatenate([np.vstack([np.c_[a + i * n, a + (i + 1) * n, a + 1 + i * n], np.c_[a + 1 + i * n, a + (i + 1) * n, a + 1 + (i + 1) * n]]) for i in range(k - 1)])
        self.add(V, F, UV, bone=bone)
        return P, N, S, T

    def box(self, at, x, y, z, size, tile='panel', taper=1., power=7., bone=None, res=9, puff=.12, uvs=1.):
        """caixa de cantos moles; `taper` estreita a base; frente cosida, lados de couro liso"""
        g = np.linspace(-1, 1, res)
        a, b = np.meshgrid(g, g, indexing='ij')
        a, b = a.ravel(), b.ravel()
        i = np.arange(res - 1)
        i, j = np.meshgrid(i, i, indexing='ij')
        q = (i * res + j).ravel()
        f = np.vstack([np.c_[q, q + res, q + 1], np.c_[q + 1, q + res, q + res + 1]])
        for ax, sg in ((2, 1), (0, 1), (0, -1), (1, 1), (1, -1), (2, -1)):
            p = np.zeros((len(a), 3))
            o = [k for k in range(3) if k != ax]
            p[:, ax], p[:, o[0]], p[:, o[1]] = sg, a, b
            l = (np.abs(p) ** power).sum(1) ** (1 / power)
            front = ax == 2 and sg == 1
            u = self.uv(tile if front else ('plain' if tile == 'panel' else tile), (p[:, o[0]] * uvs + 1) / 2, (1 - p[:, o[1]] * uvs) / 2)
            p = p / l[:, None]
            w = 1 - (1 - taper) * (1 - p[:, 1]) / 2
            bulge = 1 + puff * (1 - p[:, 0] ** 2) * (1 - p[:, 1] ** 2)
            V = np.asarray(at) + (p[:, :1] * w[:, None]) * x * size[0] / 2 + p[:, 1:2] * y * size[1] / 2 + (p[:, 2] * bulge)[:, None] * z * size[2] / 2
            fl = f if (np.cross(np.eye(3)[o[0]], np.eye(3)[o[1]])[ax] * sg > 0) else f[:, ::-1]
            if np.linalg.det(np.stack([x, y, z])) < 0:
                fl = fl[:, ::-1]
            self.add(V, fl, u, bone=bone)

    def tube(self, a, b, r0, r1, tile, bone=None, n=14, caps=True):
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = unit(b - a)
        e = unit(np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]))
        g = np.cross(d, e)
        t = np.linspace(0, 2 * np.pi, n + 1)
        ring = lambda c, r: c + r * (np.cos(t)[:, None] * e + np.sin(t)[:, None] * g)
        rows = [ring(a, 1e-4), ring(a, r0 * .93), ring(a + d * r0 * .1, r0), ring(b - d * r1 * .1, r1), ring(b, r1 * .93), ring(b, 1e-4)]
        V = np.concatenate(rows)
        k = n + 1
        i = np.arange(n)
        F = np.concatenate([np.vstack([np.c_[i + j * k, i + 1 + j * k, i + (j + 1) * k], np.c_[i + 1 + j * k, i + 1 + (j + 1) * k, i + (j + 1) * k]]) for j in range(5)])
        UV = self.uv(tile, np.tile(t / 6.3, 6), np.repeat([0, .1, .15, .85, .9, 1], k))
        self.add(V, F, UV, bone=bone)

    def buckle(self, at, x, y, z, w, h, bar=.0034, bone=None):
        c = [np.asarray(at) + x * a * w / 2 + y * b * h / 2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for i in range(4):
            self.tube(c[i], c[(i + 1) % 4], bar, bar, 'steel', bone, 8)
        self.tube(np.asarray(at) - x * w / 2, np.asarray(at) + x * w * .5 + z * .002, bar * .7, bar * .7, 'steel', bone, 8)


def hard(m, deg=50):
    """normais com arestas onde o ângulo é grande"""
    a, b, c = (m.V[m.F[:, k]] for k in range(3))
    fn = np.cross(b - a, c - a)
    f1 = unit(fn)
    key = np.unique(np.round(m.V, 5), axis=0, return_inverse=True)[1].ravel()
    N = np.zeros_like(m.V)
    ref = np.zeros_like(m.V)
    for k in range(3):
        np.add.at(ref, m.F[:, k], fn)
    ref = unit(ref)
    by = {}
    for i, f in enumerate(m.F):
        for v in f:
            by.setdefault(key[v], []).append(i)
    cs = np.cos(np.radians(deg))
    for v in range(len(m.V)):
        q = by.get(key[v])
        if q:
            ok = f1[q] @ ref[v] > cs
            N[v] = fn[np.array(q)[ok]].sum(0) if ok.any() else ref[v]
    return unit(N)


def gear(body, pack, J):
    K = Kit(body, pack)
    Y = np.array([0, 1., 0])
    for k in (1, -1):  # alças: do alto da mochila, por cima do ombro, até ao fundo
        P, N = [], []
        c = np.array([.1 * k, 1.3, -.03])
        for a in np.radians(np.linspace(126, 28, 22)):  # por cima do ombro
            d = np.array([0, np.sin(a), np.cos(a)])
            e = np.array([k * (.098 + .012 * smooth(1.2, .5, a)), c[1], c[2]])
            p, n = K.hit(e + d * .5, e)
            P.append(p)
            N.append(n)
        for t in np.linspace(.05, 1, 12):  # peito
            x, y = k * (.111 + .02 * t), 1.375 - .235 * t
            p, n = K.hit([x * 1.15, y, .4], [x * .8, y, -.03])
            P.append(p)
            N.append(n)
        for t in np.linspace(.06, 1, 18):  # à volta das costelas
            a, y = np.radians(38 + 92 * t), 1.14 - .075 * t
            p, n = K.hit([k * np.sin(a) * .45, y, -.03 + np.cos(a) * .45], [k * .03, y, -.04])
            P.append(p)
            N.append(n)
        P, N, S, T = K.strap(P, N, .05, .0065)
        i = 30
        K.buckle(P[i] + N[i] * .0085, S[i], T[i], N[i], .058, .03, .0028)
        K.box(P[i + 2] + N[i + 2] * .0088, S[i + 2], T[i + 2], N[i + 2], (.056, .012, .006), 'plain', res=5)
        if k > 0:
            anchor = P, N
    # peitilho
    y0 = 1.315
    P, N = zip(*[K.hit([x, y0, .4], [x, y0, 0]) for x in np.linspace(-.118, .118, 21)])
    P, N, S, T = K.strap(P, N, .024, .0032, 'web')
    K.box(P[10] + N[10] * .005, T[10], S[10], N[10], (.036, .03, .01), 'steel', res=5)
    # cinto descaído, sobre as calças
    hy = .9
    ring = lambda y, c, far, n, tilt=0.: [K.hit([c[0] + np.sin(a) * far, y + tilt * np.sin(a), c[1] + np.cos(a) * far], [c[0], y + tilt * np.sin(a), c[1]]) for a in np.linspace(0, 2 * np.pi, n)]
    P, N = zip(*ring(hy, (0, -.04), .4, 57, -.012))
    P = np.array(P)
    c = np.array([0, 0, -.04])
    d = (P - c) * [1, 0, 1]
    r = np.linalg.norm(d, axis=1)
    r = np.max([np.roll(r[:-1], i) for i in range(-3, 4)], axis=0)
    r = np.mean([np.roll(r, i) for i in range(-3, 4)], axis=0)
    r = np.r_[r, r[0]]
    P = c + unit(d) * r[:, None] + P * [0, 1, 0]
    N = unit(d) * .7 + np.array(N) * [1, 0, 1] * .3
    P, N, S, T = K.strap(P, unit(N), .042, .0052, 'belt', closed=True)
    K.buckle(P[0] + N[0] * .009, unit(T[0]), Y, N[0], .05, .054, .0036)
    f = lambda a: (lambda i: (P[i], N[i]))(int(round((a % (2 * np.pi)) / (2 * np.pi) * 56)))
    for a, w, h in ((.95, .078, .094), (1.95, .07, .085), (2.75, .085, .08), (-2.6, .08, .085)):
        p, n = f(a)
        z = unit(n * [1, 0, 1])
        x = np.cross(Y, z)
        q = p + z * .021 - Y * .022
        K.box(q, x, Y, z, (w, h, .036), taper=.94)
        K.box(q + Y * h * .27 + z * .005, x, Y, z, (w * 1.07, h * .56, .036), taper=.97, puff=.18)
        K.tube(q + z * .026 + Y * h * .08, q + z * .0305 + Y * h * .08, .0058, .005, 'brass', n=12)
    # coldre na coxa direita
    L = J[B['legR']]
    p, n = K.hit([-.42, .8, L[2] + .015], [L[0], .8, L[2]])
    z = unit(n * [1, 0, .5])
    x = np.cross(Y, z)
    y = unit(Y + z * -.02)
    q = p + z * .024
    K.box(q, x, y, z, (.088, .205, .036), taper=.66, puff=.22, bone='legR')
    K.box(q + y * .098 - z * .004, x, y, z, (.07, .15, .012), 'panel', taper=1.05, bone='legR')
    K.box(q + y * .05 + z * .021, y, x, z, (.105, .026, .007), 'plain', bone='legR', res=5)
    K.tube(q + y * .012 + z * .024, q + y * .012 + z * .029, .0062, .0054, 'brass', 'legR', 12)
    K.box(q + y * .112 + z * .004 + x * .004, x, y, z, (.03, .05, .022), 'steel', bone='legR', res=5)  # carregador de reserva
    for yy in (.845, .765):
        P2, N2 = zip(*[K.hit([L[0] - .012 + np.sin(a) * .13, yy + .01 * np.sin(a), L[2] + np.cos(a) * .13], [L[0] - .012, yy, L[2]]) for a in np.linspace(0, 2 * np.pi, 33)])
        P2, N2, S2, T2 = K.strap(P2, N2, .026, .004, 'belt', closed=True)
        K.buckle(P2[4] + N2[4] * .007, T2[4], S2[4], N2[4], .026, .032, .0022)
    # cartuchos no flanco direito da mochila
    band = []
    for i in range(6):
        yy = 1.232 - i * .0235
        p, n = K.hit([-.5, yy, -.245], [0, yy, -.245], K.p)
        band.append((p, n))
    for i in range(6):
        yy = 1.232 - i * .0235
        p = np.array([np.polyval(np.polyfit(range(6), [b[0][0] for b in band], 1), i) - .001, yy, -.245])
        n = unit(np.mean([b[1] for b in band], 0) * [1, .3, 1])
        d = unit(np.array([0, .28, -1.]))
        c = p + n * .006
        K.tube(c - d * .024, c + d * .03, .0092, .0092, 'brass', 'chest', 16)
        K.tube(c - d * .029, c - d * .024, .0104, .0104, 'brass', 'chest', 16)
        K.box(c + n * .001 + d * .004, d, unit(np.cross(n, d)), n, (.02, .0235, .0215), 'plain', bone='chest', res=5)
    # pulseira do relógio por cima da manga
    E, W_ = J[B['foreL']], J[B['handL']]
    c, ax = E + (W_ - E) * .8, unit(W_ - E)
    from mathutils.bvhtree import BVHTree
    full = BVHTree.FromPolygons(body.V.tolist(), body.F.tolist())
    e = unit(np.cross(ax, [0, 0, 1.]))
    g = np.cross(ax, e)
    P, N = zip(*[K.hit(c + .1 * (np.cos(a) * e + np.sin(a) * g), c, full) for a in np.linspace(0, 2 * np.pi, 33)])
    # punhos de malha: rematam a passagem da manga para a mão
    for t in 'LR':
        E, W_ = J[B['fore' + t]], J[B['hand' + t]]
        ax = unit(W_ - E)
        c = W_ - ax * (.012 if t == 'L' else -.002)
        e = unit(np.cross(ax, [0, 0, 1.]))
        g = np.cross(ax, e)
        A = np.linspace(0, 2 * np.pi, 41)
        r = np.zeros(41)
        for h in (-.022, -.008, .006, .02):
            q = c + ax * h
            r = np.maximum(r, [np.linalg.norm(K.hit(q + .08 * (np.cos(a) * e + np.sin(a) * g), q, full)[0] - q) for a in A])
        r[r > .046] = np.median(r)
        r = np.mean([np.roll(r[:-1], i) for i in range(-4, 5)], 0)
        r = np.r_[r, r[0]] + .001
        d = np.cos(A)[:, None] * e + np.sin(A)[:, None] * g
        K.strap(c + d * r[:, None], d, .056, .0035, 'web', closed=True, bone='fore' + t)
        K.out[-1]['C'] = K.out[-1]['C'] * [.42, .42, .5]
        if t == 'L':  # correia do relógio, por cima do punho
            K.strap(c - ax * .018 + d * (r[:, None] + .0055), d, .02, .0026, 'belt', closed=True, bone='foreL')
            print('raio do pulso', r.max(), r.min())
    o, F = 0, []
    for q in K.out:
        F.append(q['F'] + o)
        o += len(q['V'])
    r = {k: np.concatenate([q[k] for q in K.out]) for k in ('V', 'N', 'UV', 'W', 'C')}
    r['F'] = np.concatenate(F)
    # torso e correias escorregam juntos: nunca pesos dos braços
    print('correias', len(r['F']))
    return r


# ───────── pintura ─────────
def blur(a, r):
    return gaussian_filter(a, r if a.ndim == 2 else (r, r, 0), truncate=3)


def paint(low, res, J, fist):
    names = [p['name'] for p in low]
    A, R, N, P = (res[k].astype('f4') for k in ('albedo', 'rough', 'normal', 'pos'))
    ID = np.round(res['id'][..., 0] / 25.5).astype(int) - 1
    on = lambda *n: np.isin(ID, [names.index(x) for x in n])
    R = R[..., 0]
    S = A.shape[0] / 4096
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    n1, n2, n3 = (noise(P * k, q).astype('f4') for k, q in ((9, 3), (34, 5), (130, 7)))
    grime = n1 * .5 + n2 * .32 + n3 * .18
    r, g, b = A[..., 0], A[..., 1], A[..., 2]
    lum = A @ np.array([.3, .59, .11], 'f4')
    col = lambda c, k=1: np.array(c, 'f4') * np.asarray(k)[..., None]
    mix = lambda a, c, t: a + (c - a) * t[..., None]
    out, rough = A.copy(), R.copy()
    some = (ID >= 0).astype('f4')
    soft = lambda a, k: blur(a * some, k) / np.maximum(blur(some, k), .05)
    med = lambda M: float(np.median(lum[M][::11]))
    bump = np.zeros_like(R)

    # pele: menos vermelho, mais sol e sujidade
    def skin(M, tone=(1., .93, .84)):
        nonlocal out, rough
        q = r - g
        k = np.clip((q - r * .34) / np.maximum(q, 1), 0, 1)
        c = mix(A, col([1.3, .93, .72], lum * .93), np.clip(k * 2.2, 0, .85))
        c = mix(c, col([1.04, 1, .95], lum), np.full_like(lum, .24)) * np.array(tone, 'f4')
        c = c * (1 - smooth(.5, .78, grime) * .42)[..., None] * (.95 + .1 * n3)[..., None]
        out = np.where(M[..., None], c, out)
        rough = np.where(M, 128 + 70 * smooth(.42, .7, grime) - 14 * n3, rough)
    face, neck = on('cara'), on('roupa') & (y > 1.44) & (r > 125) & (r - b > 38) & (r > g + 14)
    neck = (soft(neck.astype('f4'), 9 * S) > .62) & on('roupa') & (y > 1.44)
    skin(face)
    # olhos castanhos e brilhantes
    e = J[B['head']]
    eye = face & (z > .035) & (np.abs(np.abs(x) - .034) < .02) & (y > 1.645) & (y < 1.685)
    iris = blur((eye & (b > r + 4) & (lum < 175)).astype('f4'), 1.2 * S)
    out = mix(out, col([.72, .5, .32], lum), np.clip(iris * 1.3, 0, 1))
    wet = eye & ((np.abs(r - b) < 26) | (b > r))
    rough = np.where(wet, 40, rough)
    # barba, sobrancelhas e forro do cabelo
    t = np.clip((r - b - 48) / 26, 0, 1) * np.clip((g / np.maximum(b, 1) - 1.22) / .2, 0, 1) * face
    t = t * ~((np.abs(x) > .086) & (y > 1.625) & (y < 1.695) & (z > -.055) & (z < .0) & (r - b < 92))  # orelhas
    t = soft(t, 1.5 * S)
    top = smooth(1.66, 1.69, y - np.clip(z, 0, 1) * .12) * smooth(.085, .03, z)
    t = np.maximum(t, top * ((r - b) > 44) * smooth(1.715, 1.735, y) * face)
    H = (lum / 118) ** 1.25
    out = mix(out, col([72, 48, 32], np.clip(H, .2, 2.2)), t)
    rough = np.where(t > .5, 185, rough)
    h = on('cabelo')
    out = np.where(h[..., None], col([66, 44, 30], np.clip((lum / 58) ** 1.2, .12, 2.6)), out)
    rough = np.where(h, 172, rough)

    # pescoço igual à cara
    ref = np.median(out[face & (y < 1.575) & (t < .1) & (lum > 60)][::7], axis=0)
    mine = np.median(A[neck][::7], axis=0)
    c = A / mine * ref * (1 - smooth(.5, .78, grime) * .35)[..., None]
    out = np.where(neck[..., None], c, out)
    rough = np.where(neck, 140, rough)

    g_ = y - (1.556 - .66 * z)
    k = face * smooth(.05, .004, g_) * (t < .4)
    out = mix(out, col(ref, lum / med(face & (t < .1)) * .5 + .5) * (1 - smooth(.5, .78, grime) * .35)[..., None], k * .85)

    # roupa
    cl = on('roupa') & ~neck
    jeans = cl & (y < 1.02) & ((b > r - 3) | (y < .86))
    knit = cl & ~jeans & (np.abs(x) < .16) & (z > -.2) & ((lum > 128) | ((lum > 92) & (r > g) & (r - b > 6) & (r - b < 40)))
    knit = (soft((knit | (cl & (lum > 90) & (y > 1.42) & (np.abs(x) < .085) & (z > -.06))).astype('f4'), 5 * S) > .5) & cl & ~jeans
    jk = soft(jeans.astype('f4'), 1.5 * S)
    kn = soft(knit.astype('f4'), 1.8 * S)
    kn = np.clip(kn * 1.4 - .15, 0, 1) * (1 - jk) * cl
    tag = soft((cl & (y > .84) & (y < .98) & (z < -.05) & (lum > 120)).astype('f4'), 5 * S)
    L = np.clip(lum / med(cl & ~jeans & ~knit), .3, 2.2)
    rib = np.clip(soft((cl & (lum < 60)).astype('f4'), 3 * S) * 1.6 - .5, 0, 1) * cl
    crease = (L - 1) * 40
    scuff = smooth(.56, .8, n2 * .45 + n3 * .3 + n1 * .25 + np.clip(crease / 60, -.1, .22))
    leather = col([33, 34, 38], L ** 1.35 * (.82 + .36 * n1))
    leather = mix(leather, col([88, 78, 68], .6 + .6 * n3), scuff * .4)
    leather = mix(leather, col([22, 22, 24], L ** 1.2), rib * .9)
    wool = col([84, 78, 66], np.clip(lum / 205, .2, 1.3) ** 1.6) * (1 - smooth(.45, .75, grime) * .5)[..., None]
    den = mix(A * np.array([.6, .58, .52], 'f4'), col([1, .97, .9], lum * .5), np.full_like(lum, .3))
    den = np.where((lum > 135)[..., None], col([70, 74, 82], np.ones_like(lum)), den)
    mud = np.clip(smooth(.42, .72, grime + smooth(.55, .1, y) * .3), 0, 1)
    den = mix(den, col([58, 46, 32], .6 + .6 * n2), mud * .75)
    den = mix(den, col([62, 40, 24], .7 + .5 * n2), np.clip(tag * 1.5, 0, 1))
    body = mix(mix(leather, wool, kn), den, jk)
    out = np.where(cl[..., None], body, out)
    rl = np.where(rib > .5, 205, 108 + 46 * n2 + 60 * scuff + 26 * (1 - L.clip(0, 1)))
    rough = np.where(cl, rl * (1 - kn) * (1 - jk) + 225 * kn * (1 - jk) + (212 + 24 * mud) * jk, rough)

    # mãos: a direita nua; na esquerda, luva de couro
    skin(on('maoR'), (.97, .89, .79))
    gl = on('maoL')
    Lg = np.clip(lum / med(gl), .4, 1.6)
    c = col([44, 32, 25], Lg ** 2.2 * (.7 + .6 * n2))
    c = mix(c, col([86, 70, 56], .7 + .5 * n3), smooth(.6, .85, n2 * .5 + n3 * .5) * .5)
    out = np.where(gl[..., None], c, out)
    rough = np.where(gl, 118 + 60 * n2, rough)

    # botas
    bt = on('botaL', 'botaR')
    q = np.clip(grime + smooth(.09, .0, y) * .35, 0, 1)
    c = mix(A * np.array([.8, .72, .62], 'f4'), col([66, 53, 38], .6 + .6 * n2), smooth(.45, .8, q) * .8)
    out = np.where(bt[..., None], c, out)
    rough = np.where(bt, 170 + 50 * smooth(.45, .8, q), rough)

    # mochila de lona azeitona, com couro gasto
    pk = on('mochila')
    dirt = smooth(.48, .78, grime)
    rl = np.load(f'{OUT}/relevo.npz')
    idx = np.nonzero(pk)
    d, i = cKDTree(rl['V']).query(P[idx], k=3)
    h = np.zeros_like(lum)
    h[idx] = rl['r'][i].mean(1)
    u, sq = np.abs(x), lambda a, b, v, e=.0015: smooth(a - e, a + e, v) * (1 - smooth(b - e, b + e, v))
    back = z < -.16
    strap = np.zeros_like(lum)
    for x0, x1, y0, y1 in ((.094, .13, 1.385, 1.6), (.053, .09, 1.118, 1.392), (.092, .118, .97, 1.136), (.024, .049, .96, 1.05)):
        strap = np.maximum(strap, sq(x0, x1, u) * sq(y0, y1, y) * (back | (y0 > 1.38)))
    strap = np.maximum(strap, sq(.076, .172, u) * sq(1.468, 1.508, y) * (z < -.262))
    along = np.clip((-.1 - z) / .149, 0, 1)
    strap = np.maximum(strap, (u > .125) * sq(-.021, .021, y - (1.137 - .085 * along)) * (z < -.09) * (z > -.26))
    strap = soft(strap * smooth(-.0016, 0, h), 1.2 * S) * pk
    lp = np.clip(lum / med(pk), .35, 1.9)
    roll = smooth(1.375, 1.385, y)
    fade = smooth(.5, .8, n2 * .4 + n3 * .35 + n1 * .25)
    canvas = mix(col([70, 66, 50], lp ** 1.2 * (.8 + .4 * n1)), col([92, 88, 70], lp ** 1.1 * (.8 + .4 * n1)), roll)
    canvas = mix(canvas, col([126, 118, 90], .8 + .3 * n3), fade * .4)
    canvas = canvas * (1 - dirt * .5 - smooth(0, -.002, h) * .35)[..., None]
    lth = mix(col([58, 39, 27], lp ** 1.3 * (.7 + .6 * n2)), col([102, 78, 56], .7 + .5 * n3), smooth(.6, .85, n2 * .5 + n3 * .5) * .5)
    out = np.where(pk[..., None], mix(canvas, lth, strap), out)
    rough = np.where(pk, 222 * (1 - strap) + (120 + 50 * n2) * strap, rough)

    # grão do couro e trama da lã, no próprio mapa de normais
    rng = np.random.default_rng(4)
    w = rng.standard_normal(R.shape).astype('f4')
    grain = blur(w, 1.5 * S) * 1.5 - np.abs(blur(rng.standard_normal(R.shape).astype('f4'), 3.2 * S)) * 7
    bump = grain * ((cl * (1 - kn) * (1 - jk) * (1 - rib)) * .3 + gl * .35 + pk * strap * .35) + blur(w, .8 * S) * ((cl * (kn + jk * .7)) * .5 + pk * (1 - strap) * .6)
    gy, gx = np.gradient(bump)
    Nn = N / 127.5 - 1
    k = smooth(.55, .3, Nn[..., 2])[..., None]  # raios que apanharam a face de trás
    Nn = Nn * (1 - k) + np.array([0, 0, 1], 'f4') * k
    Nn[..., 0] -= gx * .34
    Nn[..., 1] += gy * .34
    Nn /= np.maximum(np.linalg.norm(Nn, axis=2, keepdims=True), 1e-6)
    N = (Nn + 1) * 127.5
    # faixa das madeixas
    used = blur((ID >= 0).astype('f4'), 1) > 0
    out[~used], N[~used], rough[~used] = 40, (128, 128, 255), 160
    h = on('cabelo')
    out = np.where(h[..., None], out * .5, out)  # o volume antigo fica como sombra por baixo dos fios
    sc, sn, sa = strands(A.shape[0])
    gc, gn, gr, gm = gear_maps(A.shape[0])
    out = np.vstack([out, gc, np.clip(sc * np.array([74, 52, 37]), 0, 255)])
    nn = np.vstack([pack_normal(N, rough), pack_normal((gn + 1) * 127.5, gr, gm), pack_normal((sn + 1) * 127.5, np.full(sa.shape, 150.))])
    al = np.vstack([np.full(A.shape[:2], 255.), np.full(gr.shape, 255.), sa * 255])
    Image.fromarray(np.clip(np.dstack([out, al]), 0, 255).astype('u1'), 'RGBA').save(f'{DEST}/survivor_a.webp', quality=88, alpha_quality=90, method=6, exact=True)
    save(nn, f'{DEST}/survivor_n.webp', 88)
    tall = A.shape[0] + GEAR + STRIP
    full, hair_at = A.shape[0] / tall, (A.shape[0] + GEAR) / tall

    o = np.array([0, 0, J[B['hips'], 2] - .005])
    ps = []
    for p in low:
        m = p['m']
        i = np.clip(m.UV * A.shape[0], 0, A.shape[0] - 1).astype(int)
        flesh = p['name'] in ('cara', 'maoR') if p['name'] != 'roupa' else soft(neck.astype('f4'), 2)[i[:, 1], i[:, 0]] > .5
        ps.append(dict(V=m.V - o, N=m.normals(), UV=np.clip(m.UV, 0, 1) * [1, full], F=m.F, W=m.W, C=np.ones((len(m.V), 3)), S=np.c_[np.full(len(m.V), 6), np.zeros(len(m.V)) + np.where(flesh, .5, 0)]))
    J = J - o
    J[:6, 0] = 0
    V, Nn, UV, F, C = groom(OUT)
    W = np.zeros((len(V), 22))
    k = smooth(J[B['neck'], 1] + .03, J[B['head'], 1] - .01, V[:, 1])
    W[:, B['head']], W[:, B['neck']] = k, 1 - k
    wisps = dict(V=V - o, N=Nn, UV=UV * [1, STRIP / tall] + [0, hair_at], F=F, W=W, C=C, S=np.c_[np.full(len(V), 8), np.full(len(V), 0)])
    join = lambda q: {**{k: np.concatenate([a[k] for a in q]) for k in ('V', 'N', 'UV', 'W', 'C', 'S')}, 'F': np.concatenate([a['F'] + off for a, off in zip(q, np.cumsum([0] + [len(a['V']) for a in q[:-1]]))])}
    kit = gear(low[2]['m'], low[-1]['m'], J + o)
    kit['V'] = kit['V'] - o
    kit['UV'] = kit['UV'] * [1, GEAR / tall] + [0, full]
    kit['S'] = np.c_[np.full(len(kit['V']), 6), np.zeros(len(kit['V']))]
    hi = join(ps + [wisps, kit])
    few = []
    for p, k in zip(ps, (3600, 2600, 5000, 900, 500, 900, 500, 2600)):
        m = reduce(Mesh(p['V'], p['F'], p['UV'], p['W']), k)
        i = cKDTree(p['V']).query(m.V)[1]
        few.append(dict(V=m.V, N=m.normals(), UV=m.UV, F=m.F, W=m.W, C=np.ones((len(m.V), 3)), S=p['S'][i]))
    lab = cg.connected_components(sp.coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(len(V),) * 2), False)[1]
    keep = np.random.default_rng(3).random(lab.max() + 1) < .3
    u = np.nonzero(keep[lab])[0]
    q = np.zeros(len(V), int)
    q[u] = np.arange(len(u))
    light = {**{k: wisps[k][u] for k in ('V', 'N', 'UV', 'W', 'C', 'S')}, 'F': q[F[keep[lab[F[:, 0]]]]]}
    lo = join(few + [light, kit])
    hv = ps[1]['V']
    fv = ps[0]['V']
    rd = lambda a: np.round(np.asarray(a, float), 4).tolist()
    hi['name'], lo['name'] = 'hi', 'lo'
    head = dict(top=hv[:, 1].max(), z=(hv[:, 2].min() + fv[:, 2].max()) / 2, front=fv[:, 2].max(), w=np.ptp(fv[:, 0]))
    write(f'{DEST}/survivor.bin', [hi, lo], dict(J=rd(J), face={k: rd(v) for k, v in head.items()}, tips=[], fistL=rd(fist['L']), fistR=rd(fist['R'])))
    print('vértices', len(hi['V']), len(lo['V']), 'triângulos', len(hi['F']), len(lo['F']), 'cara', head)


if __name__ == '__main__':
    import pickle
    DEST = sys.argv[4] if len(sys.argv) > 4 else OUT
    if 'pintar' not in sys.argv:  # em dois passos: juntos pedem memória a mais
        parts, J, fist = assemble()
        low, res = bake(parts)
        pickle.dump((low, J, fist), open(f'{OUT}/hero.pkl', 'wb'))
        r = next(p for p in parts if p['name'] == 'mochila')
        pickle.dump({p['name']: p['m'] for p in parts if p['name'] in ('cara', 'cabelo')}, open(f'{OUT}/cabeca.pkl', 'wb'))
        np.savez(f'{OUT}/relevo.npz', V=r['m'].V, r=r['relief'])
        np.savez(f'{OUT}/hero.npz', **{k: (v if k == 'pos' else np.round(np.clip(v, 0, 1) * 255).astype('u1')) for k, v in res.items()})
        sys.exit()
    low, J, fist = pickle.load(open(f'{OUT}/hero.pkl', 'rb'))
    fist = {'L': np.array([-.010, -.083, .022]), 'R': np.array([.010, -.083, .022])}
    paint(low, dict(np.load(f'{OUT}/hero.npz')), J, fist)
