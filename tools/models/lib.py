"""Leitura de GLB, pose, pesos, roupa, redução de malha e escrita do formato binário do jogo."""
import io, json, struct
import numpy as np
from PIL import Image

BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR',
         'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'arm2L', 'fore2L', 'arm2R', 'fore2R']
B = {n: i for i, n in enumerate(BONES)}
TYPES = {5126: '<f4', 5123: '<u2', 5121: 'u1', 5125: '<u4', 5120: 'i1', 5122: '<i2'}
COUNT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(p, seed=0):
    """ruído de valor 3D, 0..1"""
    p = np.asarray(p, float) + seed * 17.31
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    r = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1])
        q = i + o
        h = (q[..., 0] * 73856093 ^ q[..., 1] * 19349663 ^ q[..., 2] * 83492791) & 0x7fffffff
        h = (h * 1103515245 + 12345 & 0x7fffffff) >> 8
        w = np.prod(np.where(o, f, 1 - f), axis=-1)
        r = r + w * (h % 4096) / 4095
    return r


def gl_normal(img):
    """devolve o relevo com o verde para cima, seja qual for a convenção da fonte (um campo de alturas não tem rotacional)"""
    a = np.asarray(img)
    n = a[..., :2].astype(float) / 127.5 - 1
    p, q = np.gradient(n[..., 0], axis=0), np.gradient(n[..., 1], axis=1)
    if (p + q).var() > (p - q).var():
        a = a.copy()
        a[..., 1] = 255 - a[..., 1]
        return Image.fromarray(a)
    return img


class Atlas:
    """junta várias texturas numa só; cada uma ocupa um retângulo"""
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.a, self.n = np.full((h, w, 3), 60.), np.zeros((h, w, 3)) + [128, 128, 90]

    def add(self, x, y, w, h, albedo, normal):
        for dst, src in ((self.a, albedo), (self.n, normal)):
            im = Image.fromarray(np.clip(src, 0, 255).astype('u1')) if isinstance(src, np.ndarray) else src
            dst[y:y + h, x:x + w] = np.asarray(im.resize((w, h), Image.LANCZOS), float)
        return lambda uv: np.clip((uv - np.floor(uv * .99999)) * [w, h], 1.5, [w - 1.5, h - 1.5]) / [self.w, self.h] + [x / self.w, y / self.h]


class Glb:
    def __init__(self, path):
        d = open(path, 'rb').read()
        n = struct.unpack('<I', d[12:16])[0]
        self.g, self.bin = json.loads(d[20:20 + n]), d[28 + n:]
        self.world = {}
        for i in self.g['scenes'][self.g.get('scene', 0)]['nodes']:
            self._walk(i, np.eye(4))

    def _walk(self, i, parent):
        n = self.g['nodes'][i]
        if 'matrix' in n:
            m = np.array(n['matrix'], float).reshape(4, 4).T
        else:
            x, y, z, w = n.get('rotation', [0, 0, 0, 1])
            m = np.eye(4)
            m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1]))
            m[:3, 3] = n.get('translation', [0, 0, 0])
        self.world[i] = parent @ m
        for c in n.get('children', []):
            self._walk(c, self.world[i])

    def acc(self, i):
        a = self.g['accessors'][i]
        v = self.g['bufferViews'][a['bufferView']]
        t, c = np.dtype(TYPES[a['componentType']]), COUNT[a['type']]
        o, s = v.get('byteOffset', 0) + a.get('byteOffset', 0), t.itemsize * c
        st = v.get('byteStride', s)
        r = np.frombuffer(self.bin, 'u1', count=st * (a['count'] - 1) + s, offset=o)
        r = np.lib.stride_tricks.as_strided(r, (a['count'], s), (st, 1)).copy().view(t).reshape(a['count'], c)
        if a.get('normalized') and t.kind in 'ui':
            r = r / np.iinfo(t).max
        return r

    def image(self, tex):
        if tex is None:
            return None
        v = self.g['bufferViews'][self.g['images'][self.g['textures'][tex['index']]['source']]['bufferView']]
        o = v.get('byteOffset', 0)
        return Image.open(io.BytesIO(self.bin[o:o + v['byteLength']]))

    def material(self, i):
        """albedo RGB, normal RGB, (rugosidade, metal) como matrizes 0..255"""
        m = self.g['materials'][i]
        p = m.get('pbrMetallicRoughness', {})
        sg = m.get('extensions', {}).get('KHR_materials_pbrSpecularGlossiness')
        al = self.image((sg or {}).get('diffuseTexture') or p.get('baseColorTexture'))
        nr = self.image(m.get('normalTexture'))
        if sg:
            s = self.image(sg.get('specularGlossinessTexture'))
            if s is not None:
                a = np.asarray(s.convert('RGBA'), float)
                spec = a[..., :3].max(-1)
                rough, metal = 255 - a[..., 3] * sg.get('glossinessFactor', 1), 255 * smooth(60, 150, spec)
            else:
                rough = metal = None
        else:
            s = self.image(p.get('metallicRoughnessTexture'))
            if s is not None:
                a = np.asarray(s.convert('RGB'), float)
                rough, metal = a[..., 1] * p.get('roughnessFactor', 1), a[..., 2] * p.get('metallicFactor', 1)
            else:
                rough = metal = None
        nr = nr and gl_normal(nr.convert('RGB'))
        f = (sg or {}).get('diffuseFactor') or p.get('baseColorFactor') or [1, 1, 1, 1]
        return dict(name=m.get('name'), albedo=al and al.convert('RGB'), normal=nr and nr.convert('RGB'), rough=rough, metal=metal, factor=f,
                    r=p.get('roughnessFactor', 1), m=p.get('metallicFactor', 1))

    def prims(self):
        for i, n in enumerate(self.g['nodes']):
            if 'mesh' not in n or i not in self.world:
                continue
            for p in self.g['meshes'][n['mesh']]['primitives']:
                if p.get('mode', 4) == 4:
                    yield i, n, p

    def path(self, i):
        """nomes do nó e dos seus antepassados"""
        out, par = [], {c: j for j, n in enumerate(self.g['nodes']) for c in n.get('children', [])}
        while i is not None:
            out.append(self.g['nodes'][i].get('name', ''))
            i = par.get(i)
        return out


class Mesh:
    """malha com pesos densos por osso de origem"""
    def __init__(self, V, F, UV, W=None, M=None):
        self.V, self.F, self.UV, self.W = np.asarray(V, float), np.asarray(F, np.int64), np.asarray(UV, float), W
        self.M = np.zeros(len(self.V), int) if M is None else M

    def normals(self):
        _, inv = np.unique(np.round(self.V, 5), axis=0, return_inverse=True)
        inv = inv.ravel()
        a, b, c = (self.V[self.F[:, k]] for k in range(3))
        fn, N = np.cross(b - a, c - a), np.zeros((inv.max() + 1, 3))
        for k in range(3):
            np.add.at(N, inv[self.F[:, k]], fn)
        return unit(N)[inv]


class Rig:
    """esqueleto de origem, na pose em que a malha foi ligada"""
    def __init__(self, names, parent, P):
        self.names, self.parent, self.P = names, parent, np.asarray(P, float)
        self.T = np.repeat(np.eye(4)[None], len(names), 0)
        self.kids = {i: [j for j, p in enumerate(parent) if p == i] for i in range(len(names))}

    def find(self, sub):
        for i, n in enumerate(self.names):
            if sub in n:
                return i
        raise KeyError(sub)

    def pos(self, i):
        return (self.T[i] @ np.r_[self.P[i], 1])[:3]

    def below(self, i):
        out = [i]
        for k in self.kids[i]:
            out += self.below(k)
        return out

    def apply(self, i, R, scale_only=False):
        p = self.pos(i)
        M = np.eye(4)
        M[:3, :3] = R
        M[:3, 3] = p - R @ p
        for b in self.below(i):
            self.T[b] = M @ self.T[b]

    def align(self, i, j, d):
        a, d = unit(self.pos(j) - self.pos(i)), unit(d)
        self.apply(i, between(a, d))

    def skin(self, V, W):
        o = np.zeros_like(V)
        h = np.c_[V, np.ones(len(V))]
        for b in range(W.shape[1]):
            k = W[:, b] > 0
            if k.any():
                o[k] += W[k, b, None] * (h[k] @ self.T[b].T)[:, :3]
        return o


def axis_angle(ax, a):
    x, y, z = unit(ax)
    c, s = np.cos(a), np.sin(a)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K


def between(a, b):
    ax = np.cross(a, b)
    n = np.linalg.norm(ax)
    return np.eye(3) if n < 1e-8 else axis_angle(ax, np.arctan2(n, a @ b))


def load_skinned(path, keep=lambda name: True):
    g = Glb(path)
    s = g.g['skins'][0]
    I = g.acc(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
    idx = {j: k for k, j in enumerate(s['joints'])}
    par = {c: j for j, n in enumerate(g.g['nodes']) for c in n.get('children', [])}
    names = [g.g['nodes'][j].get('name', '') for j in s['joints']]
    parent = [idx.get(par.get(j), -1) for j in s['joints']]
    rig = Rig(names, parent, [np.linalg.inv(m)[:3, 3] for m in I])
    V, F, UV, W, M, o = [], [], [], [], [], 0
    for i, n, p in g.prims():
        if 'skin' not in n or not keep(n.get('name', '')):
            continue
        a = p['attributes']
        v = g.acc(a['POSITION'])
        w, j = g.acc(a['WEIGHTS_0']).astype(float), g.acc(a['JOINTS_0']).astype(int)
        d = np.zeros((len(v), len(names)))
        for k in range(4):
            np.add.at(d, (np.arange(len(v)), j[:, k]), w[:, k])
        V.append(v); W.append(d / d.sum(1, keepdims=True)); UV.append(g.acc(a['TEXCOORD_0']))
        F.append(g.acc(p['indices']).reshape(-1, 3).astype(np.int64) + o); M.append(np.full(len(v), p.get('material', 0)))
        o += len(v)
    return g, Mesh(np.vstack(V), np.vstack(F), np.vstack(UV), np.vstack(W), np.concatenate(M)), rig


def orient(mesh, rig, up, left, height, transform_joints=True):
    """roda para +y cima, +x esquerda, +z frente; assenta no chão e dá a altura pedida"""
    up = unit(up)
    left = unit(np.asarray(left) - up * np.dot(left, up))
    R = np.stack([left, up, np.cross(left, up)])
    mesh.V, rig.P = mesh.V @ R.T, rig.P @ R.T
    lo, hi = mesh.V.min(0), mesh.V.max(0)
    k = height / (hi[1] - lo[1])
    o = np.array([0, lo[1], 0])
    mesh.V, rig.P = (mesh.V - o) * k, (rig.P - o) * k


# ───────── Blender: redução e transferência de relevo ─────────
def reduce(mesh, faces):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    u, inv = np.unique(np.round(mesh.V, 5), axis=0, return_inverse=True)
    inv = inv.ravel()
    F = inv[mesh.F]
    ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
    first = np.zeros(len(u), int)
    first[inv] = np.arange(len(inv))
    me = bpy.data.meshes.new('m')
    me.from_pydata(u.tolist(), [], F[ok].tolist())
    uv = me.uv_layers.new(name='u')
    uv.data.foreach_set('uv', mesh.UV[mesh.F[ok]].reshape(-1).astype('f4'))
    for name, val in (('mat', mesh.M),):
        at = me.attributes.new(name, 'INT', 'POINT')
        at.data.foreach_set('value', val[first].astype('i4'))
    ob = bpy.data.objects.new('m', me)
    bpy.context.scene.collection.objects.link(ob)
    W = mesh.W[first]
    for b in range(W.shape[1]):
        ob.vertex_groups.new(name=str(b))
        for v in np.nonzero(W[:, b] > 1e-3)[0]:
            ob.vertex_groups[b].add([int(v)], float(W[v, b]), 'REPLACE')
    mod = ob.modifiers.new('d', 'DECIMATE')
    mod.ratio = min(1, faces / len(me.polygons))
    mod.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m2 = ev.to_mesh()
    n = len(m2.vertices)
    V, w2 = np.zeros(n * 3, 'f4'), np.zeros((n, W.shape[1]))
    m2.vertices.foreach_get('co', V)
    for v in m2.vertices:
        for g in v.groups:
            w2[v.index, g.group] = g.weight
    w2 /= np.maximum(w2.sum(1, keepdims=True), 1e-9)
    L = np.zeros(len(m2.loops), 'i4')
    m2.loops.foreach_get('vertex_index', L)
    U = np.zeros(len(L) * 2, 'f4')
    m2.uv_layers[0].data.foreach_get('uv', U)
    key, k = np.unique(np.c_[L, np.round(U.reshape(-1, 2) * 8192)].astype(np.int64), axis=0, return_inverse=True)
    vi = key[:, 0]
    U2 = np.zeros((len(key), 2))
    U2[k.ravel()] = U.reshape(-1, 2)
    mt = np.zeros(n, 'i4')
    m2.attributes['mat'].data.foreach_get('value', mt)
    return Mesh(V.reshape(-1, 3)[vi], k.reshape(-1, 3), U2, w2[vi], mt[vi])


def bake_normal(high, low, size=1024, dist=0.03):
    """relevo da malha densa para a malha leve"""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    def mk(m, name):
        u, inv = np.unique(np.round(m.V, 5), axis=0, return_inverse=True)
        F = inv.ravel()[m.F]
        ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
        me = bpy.data.meshes.new(name)
        me.from_pydata(u.tolist(), [], F[ok].tolist())
        me.uv_layers.new(name='u').data.foreach_set('uv', (m.UV[m.F[ok]] % 1.0000001).reshape(-1).astype('f4'))
        me.shade_smooth()
        o = bpy.data.objects.new(name, me)
        sc.collection.objects.link(o)
        return o
    H, L = mk(high, 'h'), mk(low, 'l')
    img = bpy.data.images.new('n', size, size, float_buffer=False)
    img.colorspace_settings.name = 'Non-Color'
    mat = bpy.data.materials.new('b')
    mat.use_nodes = True
    nd = mat.node_tree.nodes.new('ShaderNodeTexImage')
    nd.image = img
    mat.node_tree.nodes.active = nd
    L.data.materials.append(mat)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 1
    H.select_set(True)
    L.select_set(True)
    bpy.context.view_layer.objects.active = L
    bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=dist, max_ray_distance=dist * 2, margin=8)
    a = np.array(img.pixels[:], 'f4').reshape(size, size, 4)[::-1, :, :3]
    return Image.fromarray((a * 255 + .5).astype('u1'))


# ───────── vizinhança ─────────
def nearest(A, P):
    from mathutils.kdtree import KDTree
    t = KDTree(len(P))
    for i, p in enumerate(P):
        t.insert(p, i)
    t.balance()
    return np.array([t.find(a)[1] for a in A])


def weld(V):
    u, first, inv = np.unique(np.round(V, 4), axis=0, return_index=True, return_inverse=True)
    return first, inv.ravel()


def subdivide(m, W=None):
    """parte cada triângulo em quatro"""
    F, n = m.F, len(m.V)
    e = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1)
    u, inv = np.unique(e, axis=0, return_inverse=True)
    k = len(F)
    a, b, c = (inv.ravel()[i * k:(i + 1) * k] + n for i in range(3))
    F2 = np.vstack([np.c_[F[:, 0], a, c], np.c_[a, F[:, 1], b], np.c_[c, b, F[:, 2]], np.c_[a, b, c]])
    g = lambda x: np.vstack([x, x[u].mean(1)])
    return Mesh(g(m.V), F2, g(m.UV), g(m.W))


def subset(m, faces):
    F = m.F[faces]
    used = np.unique(F)
    k = np.zeros(len(m.V), int)
    k[used] = np.arange(len(used))
    return Mesh(m.V[used], k[F], m.UV[used], m.W[used], m.M[used]), used


# ───────── formato do jogo ─────────
def top4(W):
    i = np.argsort(-W, axis=1)[:, :4]
    w = np.take_along_axis(W, i, 1)
    w = w / w.sum(1, keepdims=True)
    q = np.round(w * 255)
    q[:, 0] += 255 - q.sum(1)
    return i.astype('u1'), q.astype('u1')


def write(path, parts, meta):
    """parts: lista de dict(name, V, N, UV, F, C?, S?, W?). Cabeçalho JSON + blocos alinhados a 4 bytes."""
    head, blob = dict(meta, parts=[]), bytearray()

    def put(a):
        while len(blob) % 4:
            blob.append(0)
        o = len(blob)
        blob.extend(a.tobytes())
        return o
    for p in parts:
        V, UV, n = p['V'], p['UV'], len(p['V'])
        lo, s = V.min(0), np.maximum(V.max(0) - V.min(0), 1e-6)
        ul, us = UV.min(0), np.maximum(UV.max(0) - UV.min(0), 1e-6)
        h = dict(name=p['name'], n=n, i=int(p['F'].size), lo=lo.round(6).tolist(), s=s.round(6).tolist(), ul=ul.round(6).tolist(), us=us.round(6).tolist(), **p.get('extra', {}))
        h['pos'] = put(np.c_[np.round((V - lo) / s * 65535), np.zeros(n)].astype('<u2'))
        h['nor'] = put(np.c_[np.round(p['N'] * 127), np.zeros(n)].astype('i1'))
        h['uv'] = put(np.round((UV - ul) / us * 65535).astype('<u2'))
        if 'W' in p:
            i, w = top4(p['W'])
            h['si'], h['sw'] = put(i), put(w)
        if 'C' in p:
            h['col'] = put(np.c_[np.round(np.clip(p['C'], 0, 1) ** (1 / 2.2) * 255), np.zeros(n)].astype('u1'))
            h['srf'] = put(np.c_[p['S'][:, 0] * 20, np.clip(p['S'][:, 1], 0, 1) * 255, np.zeros((n, 2))].astype('u1'))
        h['wide'] = n > 65535
        h['idx'] = put(p['F'].astype('<u4' if h['wide'] else '<u2'))
        head['parts'].append(h)
    j = json.dumps(head, separators=(',', ':')).encode()
    j += b' ' * (-(len(j) + 4) % 4)
    open(path, 'wb').write(struct.pack('<I', len(j)) + j + bytes(blob))


def pack_normal(n, rough, metal=None):
    """xy da normal; no azul, rugosidade 0..127 (não metal) ou 128..255 (metal)"""
    r = np.clip(rough, 15, 240) / 2
    return np.dstack([n[..., 0], n[..., 1], r if metal is None else np.where(metal > 110, r + 128, r)])


def save(img, path, q=86):
    if isinstance(img, np.ndarray):
        img = Image.fromarray(np.clip(img, 0, 255).astype('u1'))
    img.save(path, quality=q, method=6, use_sharp_yuv=True)
