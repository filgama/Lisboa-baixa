"""Converte os adereços do cenário. Uso: python props.py <pasta com GLB e glTF> <saída> [nomes]
Saída: `.bin` no formato do jogo, `_a.webp` (cor, com transparência se houver) e `_n.webp` (relevo).
Referencial: +y para cima, metros; a origem de cada um está em CFG."""
import os, sys
import numpy as np
from lib import *
from weapons_util import crease

SRC, OUT = sys.argv[1:3]
ONLY = sys.argv[3:]


class Gltf(Glb):
    """glTF em ficheiros soltos (Poly Haven)"""
    def __init__(self, path):
        self.dir = os.path.dirname(path)
        self.g, self.world = json.load(open(path)), {}
        self.bin = open(f"{self.dir}/{self.g['buffers'][0]['uri']}", 'rb').read()
        for i in self.g['scenes'][0]['nodes']:
            self._walk(i, np.eye(4))

    def image(self, tex):
        return None if tex is None else Image.open(f"{self.dir}/{self.g['images'][self.g['textures'][tex['index']]['source']]['uri']}")


def load(name):
    p = f'{SRC}/{name}.glb'
    return Glb(p) if os.path.exists(p) else Gltf(f'{SRC}/{name}/{name}.gltf')


def mesh(g, keep):
    V, F, U, M, o = [], [], [], [], 0
    for i, n, p in g.prims():
        if not keep(g.g['meshes'][n['mesh']].get('name', ''), p.get('material', 0)):
            continue
        v = g.acc(p['attributes']['POSITION'])
        V.append((np.c_[v, np.ones(len(v))] @ g.world[i].T)[:, :3])
        F.append(g.acc(p['indices']).reshape(-1, 3).astype(int) + o)
        U.append(g.acc(p['attributes']['TEXCOORD_0']))
        M.append(np.full(len(v), p.get('material', 0)))
        o += len(v)
    V = np.vstack(V)
    return Mesh(V, np.vstack(F), np.vstack(U), np.ones((len(V), 1)), np.concatenate(M))


def centre(m, y='base'):
    lo, hi = m.V.min(0), m.V.max(0)
    m.V -= [(lo[0] + hi[0]) / 2, lo[1] if y == 'base' else (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]
    return m


def size(m, axis, to):
    e = m.V.max(0) - m.V.min(0)
    m.V *= to / (e.max() if axis is None else e[axis])
    return m


OUTNAME = {'industrial_wall_lamp': 'lampada', 'street_lamp_01': 'candeeiro', 'dry_branches_medium_01': 'ramos', 'lifebuoy': 'boia'}
# peças: lista de (nome da peça, filtro da malha)
ALL = [('hi', lambda n, k: True)]
CFG = {
    'carmo': dict(tex=1024, faces=16000),
    'hera': dict(tex=512, parts=[('seca', lambda n, k: k == 0), ('viva', lambda n, k: k == 1)], pick=(0, 1)),
    'radio': dict(tex=512, faces=2600),
    'relogio': dict(tex=512, parts=[('caixa', lambda n, k: n.startswith(('body', 'crown', 'holder'))), ('hora', lambda n, k: n.startswith('hour')), ('minuto', lambda n, k: n.startswith('minute'))]),
    'cogumelo': dict(tex=512, faces=900),
    'industrial_wall_lamp': dict(tex=512, faces=3000, parts=[('hi', lambda n, k: k == 0), ('vidro', lambda n, k: k == 1)]),
    'street_lamp_01': dict(tex=512, faces=3600, parts=[('hi', lambda n, k: k == 0), ('vidro', lambda n, k: k == 1)]),
    'dry_branches_medium_01': dict(tex=512, faces=700, parts=[(f'r{i}', (lambda i: lambda n, k: n.endswith(f'{i + 1:03d}'))(i)) for i in range(3)]),
    'lifebuoy': dict(tex=512, faces=1500),
}


def convert(name, c):
    g, parts, T = load(name), [], c['tex']
    for pn, keep in c.get('parts', ALL):
        m = mesh(g, keep)
        if '--ver' in sys.argv:
            print(name, pn, len(m.F), m.V.min(0).round(3), m.V.max(0).round(3), 'uv', m.UV.min(0).round(2), m.UV.max(0).round(2))
            continue
        if name == 'carmo':
            m = crop(m, g)
        if c.get('faces') and len(m.F) > c['faces']:
            m = reduce(m, c['faces'])
        if pn == 'caixa':  # a correia é a do braço
            m = subset(m, np.abs(m.V[m.F].mean(1)[:, 2]) < .115)[0]
        parts.append((pn, m))
    if '--ver' in sys.argv:
        return
    fix(name, dict(parts))
    ids = c.get('pick', (0,))
    A, N = Image.new('RGBA', (T * len(ids), T)), Image.new('RGB', (T * len(ids), T), (128, 128, 255))
    for j, k in enumerate(ids):
        mat = g.g['materials'][k]
        im = g.image(mat['pbrMetallicRoughness'].get('baseColorTexture'))
        A.paste(im.convert('RGBA' if name == 'hera' else 'RGB').resize((T, T), Image.LANCZOS), (T * j, 0))
        if 'normalTexture' in mat:
            N.paste(gl_normal(g.image(mat['normalTexture']).convert('RGB')).resize((T, T), Image.LANCZOS), (T * j, 0))
    out, file = [], OUTNAME.get(name, name)
    for j, (pn, m) in enumerate(parts):
        m, nrm = crease(m, 50)
        if len(ids) > 1:
            m.UV = (m.UV % 1.00001 + [j, 0]) / [len(ids), 1]
        n = len(m.V)
        out.append(dict(name=pn, V=m.V, N=nrm, UV=m.UV, F=m.F))
        print(name, pn, 'triângulos', len(m.F), m.V.min(0).round(3), m.V.max(0).round(3))
    write(f'{OUT}/{file}.bin', out, {})
    (A if name == 'hera' else A.convert('RGB')).save(f'{OUT}/{file}_a.webp', quality=84, method=6)
    if 'normalTexture' in g.g['materials'][ids[0]]:
        N.save(f'{OUT}/{file}_n.webp', quality=84, method=6)


def crop(m, g):
    """só o pano de parede do portal; sem os restos de céu que a digitalização apanhou"""
    q = Mesh(m.V.copy(), m.F, m.UV)
    carmo(q, 0, 0, 0)
    im = np.asarray(g.image(g.g['materials'][0]['pbrMetallicRoughness']['baseColorTexture']).convert('RGB').resize((1024, 1024)), float)
    c, uv = q.V[m.F].mean(1), m.UV[m.F].mean(1) % 1
    rgb = im[(uv[:, 1] * 1023).astype(int), (uv[:, 0] * 1023).astype(int)]
    ok = (np.abs(c[:, 0] + .1) < 5.3) & (c[:, 1] > -.2) & (c[:, 1] < 19.5) & (c[:, 2] > -2.2) & (c[:, 2] < 3) & (rgb[:, 2] < rgb[:, 0] + 14)
    return subset(m, ok)[0]


def fix(name, P):
    """origem, eixos e escala de cada um"""
    if name == 'relogio':
        for k, m in P.items():
            (watch if k == 'caixa' else hand)(m, 0, 0, 0)
        return
    if name.startswith('dry') or name == 'hera':  # cada peça no seu próprio centro
        for m in P.values():
            a, b = m.V.min(0), m.V.max(0)
            simple(1.3 if name != 'hera' else 1 / 2.5, name != 'hera')(m, a, b, (a + b) / 2)
        return
    everything = np.vstack([m.V for m in P.values()])
    lo, hi = everything.min(0), everything.max(0)
    mid = (lo + hi) / 2
    for m in P.values():
        FIX[name](m, lo, hi, mid)


def carmo(m, lo, hi, mid):
    t = np.radians(55)  # vira a parede para +z; o centro da porta fica na origem
    m.V = m.V @ np.array([[np.sin(t), 0, -np.cos(t)], [0, 1, 0], [np.cos(t), 0, np.sin(t)]]).T - [8.3, -1.3, -7.6]


def watch(m, lo, hi, mid):
    m.V = m.V @ np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]]) * .235  # mostrador para +z


def hand(m, lo, hi, mid):
    watch(m, lo, hi, mid)
    c = m.V[np.argmax(np.hypot(m.V[:, 0], m.V[:, 1]))]
    a = np.arctan2(c[0], c[1])  # ponta para +y
    m.V = m.V @ np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]).T


def simple(k, base):
    def f(m, lo, hi, mid):
        m.V = (m.V - [mid[0], lo[1] if base else mid[1], mid[2]]) * k
    return f


FIX = {
    'carmo': carmo, 'radio': simple(.00045, False), 'cogumelo': simple(.0003, False), 'lifebuoy': simple(1, False),
    'industrial_wall_lamp': lambda m, lo, hi, mid: None, 'street_lamp_01': lambda m, lo, hi, mid: None,
}
if __name__ == '__main__':
    for name, c in CFG.items():
        if not [a for a in ONLY if a[0] != '-'] or name in ONLY:
            convert(name, c)
