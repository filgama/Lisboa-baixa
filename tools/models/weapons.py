"""Converte as cinco armas. Uso: python weapons.py <GLB> <saída> [nomes]
Referencial do jogo: origem na mão que dispara, +z para a boca do cano, +y para cima, +x para a esquerda."""
import sys
import numpy as np
from lib import *

SRC, OUT = sys.argv[1:3]
ONLY = sys.argv[3:]
I3 = np.eye(3)
CFG = {
    'pistol': dict(src='P20', R=[[-1, 0, 0], [0, 1, 0], [0, 0, -1]], hand=[0, -10, 235], s=.00029, faces=9500, dark=.95),
    'shotgun': dict(src='S11', R=[[0, 0, -1], [0, 1, 0], [1, 0, 0]], hand=[-.47, -.07, 0], s=.45, skip=('12ge',), dark=.9),
    'rifle': dict(src='R6', R=I3, hand=[0, -1, -33], s=.0093, dark=.95),
    'axe': dict(src='A13', R=None, hand=[0, .42, -.01], s=.72, dark=1.35),
    'flamethrower': dict(src='F3', R=I3, hand=[0, -.09, -.365], s=1.15, faces=17000, dark=.95),
}


def crease(m, deg=38):
    """normais com arestas vivas: só se misturam faces que façam um ângulo pequeno entre si"""
    _, inv = weld(m.V)
    P = m.V[m.F]
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    area = np.linalg.norm(fn, axis=1)
    ok = area > 1e-14
    F, fn, area = m.F[ok], fn[ok], area[ok]
    n = fn / area[:, None]
    corner = inv[F].ravel()
    face = np.repeat(np.arange(len(F)), 3)
    order = np.argsort(corner, kind='stable')
    start = np.r_[0, np.nonzero(np.diff(corner[order]))[0] + 1, len(order)]
    N, lim = np.zeros((len(corner), 3)), np.cos(np.radians(deg))
    for a, b in zip(start[:-1], start[1:]):
        c = order[a:b]
        f = face[c]
        N[c] = ((n[f] @ n[f].T) > lim).astype(float) @ (n[f] * area[f][:, None])
    N = unit(N)
    key, first, k = np.unique(np.c_[F.ravel(), np.round(N * 40)].astype(int), axis=0, return_index=True, return_inverse=True)
    v = key[:, 0]
    return Mesh(m.V[v], k.reshape(-1, 3), m.UV[v], m.W[v], m.M[v]), N[first]


def read(c):
    path = f"{SRC}/{c['src']}.glb"
    if c['src'] == 'P20':
        g, m, _ = load_skinned(path)
        m.W = np.ones((len(m.V), 1))
        return g, m
    g = Glb(path)
    V, F, U, M, o = [], [], [], [], 0
    for i, n, p in g.prims():
        if any(k in n.get('name', '') for k in c.get('skip', ())):
            continue
        v = g.acc(p['attributes']['POSITION'])
        V.append((np.c_[v, np.ones(len(v))] @ g.world[i].T)[:, :3])
        F.append(g.acc(p['indices']).reshape(-1, 3).astype(int) + o)
        U.append(g.acc(p['attributes']['TEXCOORD_0']))
        M.append(np.full(len(v), p['material']))
        o += len(v)
    V = np.vstack(V)
    return g, Mesh(V, np.vstack(F), np.vstack(U), np.ones((len(V), 1)), np.concatenate(M))


def textures(name, mat, dark, mesh=None):
    a = np.asarray(mat['albedo'], float)
    n = np.asarray(mat['normal'].resize(mat['albedo'].size), float) if mat['normal'] else np.full_like(a, 128)
    h, w = a.shape[:2]
    fit = lambda x, d: np.full((h, w), d) if x is None else np.asarray(Image.fromarray(np.clip(x, 0, 255).astype('u1')).resize((w, h)), float)
    r, m = fit(mat['rough'], mat['r'] * 255), fit(mat['metal'], mat['m'] * 255)
    yy, xx = np.mgrid[0:h, 0:w] / w
    if name == 'axe':  # a fita azul passa a preta, como na ficha
        blue = smooth(.02, .16, (a[..., 2] - a[..., 0]) / 255)[..., None]
        a = a * (1 - blue) + (a @ [.3, .59, .11])[..., None] * [.34, .33, .32] * blue
        m = m * (1 - blue[..., 0])
        from PIL import ImageDraw, ImageFilter
        mask = Image.new('L', (w, h))
        d = ImageDraw.Draw(mask)
        for f in mesh.F[(mesh.V[mesh.F][..., 1] < .515).all(1)]:  # cabo pintado de vermelho passa a madeira
            d.polygon([(u * w, v * h) for u, v in mesh.UV[f] % 1], fill=255)
        q = np.asarray(mask.filter(ImageFilter.MaxFilter(5)), float)[..., None] / 255 * (1 - blue)
        a = a * (1 - q) + (a @ [.45, .4, .15])[..., None] * [1.55, 1.05, .66] * (.75 + .5 * noise(np.dstack([xx * 160, yy * 9, xx * 0]), 8))[..., None] * q
        m = m * (1 - q[..., 0])
        r = r * (1 - blue[..., 0]) + 190 * blue[..., 0]
    wear = noise(np.dstack([xx * 22, yy * 22, xx * 0]), 3) * .6 + noise(np.dstack([xx * 70, yy * 70, xx * 0]), 4) * .4
    k = smooth(110, 160, m)[..., None]
    steel = (a * .35 + (a @ [.3, .59, .11])[..., None] * [.63, .65, .68]) * dark * (.72 + .5 * wear[..., None])
    rust = smooth(.56, .74, wear)[..., None] * .4
    steel = steel * (1 - rust) + np.array([88, 60, 42]) * rust
    a = steel * k + a * (.62 + .45 * wear[..., None]) * (1 - k)
    r = np.clip(r * (.8 + .4 * wear) + 60 * rust[..., 0] * k[..., 0] + 18, 70, 240)
    return a, pack_normal(n, r, m)


def convert(name, c):
    g, m = read(c)
    R = c['R']
    if R is None:  # machado: endireita pelo eixo do cabo
        ctr = m.V.mean(0)
        _, _, A = np.linalg.svd(m.V - ctr, full_matrices=False)
        m.V = ((m.V - ctr) @ A.T)[:, [2, 0, 1]]
        R = np.diag([1., -1, 1])
        if np.linalg.det(A) > 0:
            R[0, 0] = -1
    m.V = (m.V - c['hand']) * c['s'] @ np.asarray(R, float).T
    if c.get('faces') and len(m.F) > c['faces']:
        W = np.zeros((len(m.V), 2))
        W[np.arange(len(m.V)), m.M - m.M.min()] = 1
        parts = []
        for k in np.unique(m.M):
            s, _ = subset(m, (m.M[m.F[:, 0]] == k))
            r = reduce(s, int(c['faces'] * len(s.F) / len(m.F)))
            r.M[:] = k
            parts.append(r)
        o = np.cumsum([0] + [len(p.V) for p in parts])
        m = Mesh(np.vstack([p.V for p in parts]), np.vstack([p.F + q for p, q in zip(parts, o)]), np.vstack([p.UV for p in parts]), np.vstack([p.W for p in parts]), np.concatenate([p.M for p in parts]))
    ids = list(np.unique(m.M))
    atlas = Atlas(1024 + sum(512 if name == 'rifle' else 1024 for _ in ids[1:]), 1024)
    m, N = crease(m)
    UV, x = np.zeros_like(m.UV), 0
    for j, i in enumerate(ids):
        size = 512 if name == 'rifle' and j else 1024
        uv = atlas.add(x, 0, size, size, *textures(name, g.material(i), c['dark'], m))
        k = m.M == i
        UV[k] = uv(m.UV[k])
        x += size
    n = len(m.V)
    part = dict(name='hi', V=m.V, N=N, UV=UV, F=m.F, C=np.ones((n, 3)), S=np.c_[np.full(n, 6), np.full(n, .5)])
    write(f'{OUT}/{name}.bin', [part], {})
    save(atlas.a, f'{OUT}/{name}_a.webp', 85)
    save(atlas.n, f'{OUT}/{name}_n.webp', 88)
    print(name, 'vértices', n, 'triângulos', len(m.F), m.V.min(0).round(3), m.V.max(0).round(3))


for name, c in CFG.items():
    if not ONLY or name in ONLY:
        convert(name, c)
