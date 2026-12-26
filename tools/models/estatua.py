"""Monumento a D. José I (Machado de Castro, 1775): o rei a cavalo em bronze e, em pedra, os grupos do Triunfo (cavalo) e da Fama (elefante).
uso: estatua.py <pasta Poly Haven> <Female_Adult_03.fbx> <saída> [--ver pasta]"""
import sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
from lib import Mesh, reduce, write
from weapons_util import crease

PH, FBX, OUT = sys.argv[1:4]
R = np.random.default_rng(1775)
Z2Y = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]])  # Blender (z para cima, frente −y) → jogo (y para cima, frente +z)


def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def grab(objs):
    """malha avaliada, em metros e no referencial do jogo"""
    V, F, W, o = [], [], [], 0
    dg = bpy.context.evaluated_depsgraph_get()
    for ob in objs:
        e = ob.evaluated_get(dg)
        me = e.to_mesh()
        me.calc_loop_triangles()
        v = np.array([ob.matrix_world @ x.co for x in me.vertices])
        V.append(v @ Z2Y.T)
        F.append(np.array([t.vertices[:] for t in me.loop_triangles]) + o)
        o += len(v)
    return np.vstack(V), np.vstack(F)


def model(name):
    clean()
    bpy.ops.import_scene.gltf(filepath=f'{PH}/{name}/{name}.gltf')
    V, F = grab([o for o in bpy.data.objects if o.type == 'MESH'])
    return weld(V, F)


def weld(V, F, q=1e-5):
    q *= np.ptp(V, 0).max()
    _, i, inv = np.unique(np.round(V / q).astype(int), axis=0, return_index=True, return_inverse=True)
    V, F = V[i], inv.reshape(-1)[F]
    return V, F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]


def ry(V, a):
    c, s = np.cos(a), np.sin(a)
    return V @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]).T


def rx(V, a, at):
    c, s = np.cos(a), np.sin(a)
    return (V - at) @ np.array([[1, 0, 0], [0, c, -s], [0, s, c]]).T + at


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---- corpos em pose ----
def person(path, names, aim, hide=()):
    clean()
    (bpy.ops.import_scene.fbx if path.endswith('fbx') else bpy.ops.import_scene.gltf)(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    if arm.animation_data:
        arm.animation_data.action = None
    for b in arm.pose.bones:
        b.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    P = arm.pose.bones
    if '--ossos' in sys.argv:
        print([(b.name, [round(x, 2) for x in arm.matrix_world @ b.head]) for b in P])
    for a, b, d in aim:  # leva o osso a→b a apontar para d (referencial do jogo)
        A, Bn = P[names[a]], P[names[b]]
        M = arm.matrix_world.to_3x3().normalized()
        d = M.inverted() @ Vector((d[0], -d[2], d[1])).normalized()
        q = (Bn.head - A.head).normalized().rotation_difference(d).to_matrix().to_4x4()
        T = Matrix.Translation(A.head)
        A.matrix = T @ q @ T.inverted() @ A.matrix
        bpy.context.view_layer.update()
    J = {k: np.array(arm.matrix_world @ P[n].head) @ Z2Y.T for k, n in names.items()}
    obs = [o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.polygons) > 300]
    arms = []
    for o in obs:
        g = {x.index: x.name for x in o.vertex_groups}
        for v in o.data.vertices:
            w = sum(x.weight for x in v.groups if any(t in g[x.group] for t in hide))
            arms.append(w)
    V, F = grab(obs)
    return V, F, J, np.array(arms)


BIP = {k: f'Bip01 {v}' for k, v in dict(pelvis='Pelvis', spine='Spine', chest='Spine2', neck='Neck', head='Head', aL='L UpperArm', fL='L Forearm', hL='L Hand', aR='R UpperArm', fR='R Forearm', hR='R Hand',
       tL='L Thigh', cL='L Calf', pL='L Foot', tR='R Thigh', cR='R Calf', pR='R Foot').items()}


def ridges(th, seed, n):
    """pregas: cristas redondas e vales fundos, com espaçamento irregular"""
    g = np.random.default_rng(seed)
    e = np.sort((np.arange(n) + g.uniform(-.32, .32, n)) / n) * 2 * np.pi
    h = g.uniform(.55, 1, n)
    x = (th[:, None] - e + np.pi) % (2 * np.pi) - np.pi
    i = np.argmin(np.abs(x), 1)
    w = 2 * np.pi / n * .62
    return h[i] * np.sqrt(np.clip(1 - (x[np.arange(len(th)), i] / w) ** 2, 0, 1))


def robe(V, keep, J, y0, y1, seed, n, flare, amp, belt=None, wind=0, seg=168, rows=44, gap=.012):
    """panejamento: segue o corpo por fora (contorno convexo de cada fatia), pendura-se a partir daí e abre em pregas"""
    th = np.arange(seg) / seg * 2 * np.pi
    D = np.c_[np.sin(th), np.cos(th)]
    B = V[keep]
    ys = np.linspace(y0, y1, rows)
    c0 = np.array([J['pelvis'][0], J['pelvis'][2]])
    S = np.zeros((rows, seg))
    for i, y in enumerate(ys):
        s = B[np.abs(B[:, 1] - y) < .035][:, [0, 2]] - c0
        S[i] = (s @ D.T).max(0) if len(s) > 5 else S[i - 1]
    for i in range(1, rows):  # o tecido não volta para dentro depressa
        k = .012 if belt is None or ys[i] < belt - .02 else .2
        S[i] = np.maximum(S[i], S[i - 1] - k)
    # função de suporte → raio
    cos = np.cos(th[:, None] - th[None])
    with np.errstate(divide='ignore'):
        Rr = np.array([np.where(cos > .05, s[None] / np.maximum(cos, .05), 9).min(1) for s in S])
    for _ in range(3):
        Rr = (np.roll(Rr, 1, 1) + 2 * Rr + np.roll(Rr, -1, 1)) / 4
        Rr[1:-1] = (Rr[:-2] + 2 * Rr[1:-1] + Rr[2:]) / 4
    P = []
    for i, y in enumerate(ys):
        t = (y0 - y) / (y0 - y1)
        hang = t if belt is None else max(0, (belt - y) / (belt - y1))
        w = th + .10 * np.sin(3 * y * 2 + seed) + .06 * np.sin(y * 11 + seed * 2)
        a = amp * (.35 + .65 * hang) * (1 if belt is None else 1 - .75 * np.exp(-((y - belt) / .03) ** 2))
        f = ridges(w, seed, n) * .7 + ridges(w * 1 + .4 * hang, seed + 9, int(n * 1.7)) * .3
        r = Rr[i] + gap + a * f + flare * hang ** 1.5
        # fio de pano caído à frente e bainha ondulada
        yy = y + (.03 * ridges(w, seed + 3, n) if i == rows - 1 else 0)
        P.append(np.c_[c0[0] + r * D[:, 0] + wind * hang ** 2 * .3, np.full(seg, 1.) * yy, c0[1] + r * D[:, 1] - wind * hang ** 2])
    G = np.vstack(P)
    q = np.arange(rows - 1)[:, None] * seg + np.arange(seg)
    e = np.arange(rows - 1)[:, None] * seg + (np.arange(seg) + 1) % seg
    a, b, c, d = q.ravel(), e.ravel(), (e + seg).ravel(), (q + seg).ravel()
    F = np.vstack([np.c_[a, d, c], np.c_[a, c, b]])
    # tampa em cima e em baixo
    m = len(G)
    G = np.vstack([G, G[:seg].mean(0), G[-seg:].mean(0)])
    k = np.arange(seg)
    F = np.vstack([F, np.c_[k, (k + 1) % seg, np.full(seg, m)], np.c_[(rows - 1) * seg + (k + 1) % seg, (rows - 1) * seg + k, np.full(seg, m + 1)]])
    return G, F


def sheet(fn, nu, nv, thick=.02):
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij')
    P = fn(u.ravel(), v.ravel())
    i = (np.arange(nu - 1)[:, None] * nv + np.arange(nv - 1)).ravel()
    F = np.vstack([np.c_[i, i + nv, i + nv + 1], np.c_[i, i + nv + 1, i + 1]])
    n = np.zeros_like(P)
    fn_ = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for k in range(3):
        np.add.at(n, F[:, k], fn_)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    m = len(P)
    return np.vstack([P, P - n * thick]), np.vstack([F, F[:, ::-1] + m])


def tube(pts, rad, seg=10):
    pts = np.array(pts, float)
    P = []
    for i, p in enumerate(pts):
        t = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
        t /= np.linalg.norm(t)
        a = np.cross(t, [.31, .2, .93])
        a /= np.linalg.norm(a)
        b = np.cross(t, a)
        w = np.arange(seg) / seg * 2 * np.pi
        P.append(p + rad[i] * (np.cos(w)[:, None] * a + np.sin(w)[:, None] * b))
    n, k = len(pts), np.arange(seg)
    F = []
    for i in range(n - 1):
        a, b = i * seg + k, i * seg + (k + 1) % seg
        F += [np.c_[a, b, b + seg], np.c_[a, b + seg, a + seg]]
    P = np.vstack(P + [pts[:1], pts[-1:]])
    F += [np.c_[(k + 1) % seg, k, np.full(seg, n * seg)], np.c_[(n - 1) * seg + k, (n - 1) * seg + (k + 1) % seg, np.full(seg, n * seg + 1)]]
    return P, np.vstack(F)


def ball(c, r, n=28):
    th, ph = np.meshgrid(np.linspace(0, 2 * np.pi, n), np.linspace(.001, np.pi - .001, n // 2), indexing='ij')
    P = np.c_[np.ravel(np.sin(ph) * np.sin(th)) * r[0], np.ravel(np.cos(ph)) * r[1], np.ravel(np.sin(ph) * np.cos(th)) * r[2]] + c
    m = n // 2
    i = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)).ravel()
    return weld(P, np.vstack([np.c_[i, i + 1, i + m + 1], np.c_[i, i + m + 1, i + m]]))


def join(ps):
    V, F, o = [], [], 0
    for v, f in ps:
        V.append(v); F.append(f + o); o += len(v)
    return np.vstack(V), np.vstack(F)


def low(p, n):
    V, F = p
    if len(F) <= n:
        return p
    m = reduce(Mesh(V, F, np.zeros((len(V), 2)), np.ones((len(V), 1)), np.zeros(len(V), int)), n)
    return m.V, m.F


def shift(p, k=1, a=0, at=(0, 0, 0)):
    return ry(p[0] * k, a) + at, p[1]


# ---- animais ----
def horse():
    V, F = model('horse_statue_01')
    k = 1 / np.ptp(V[:, 1])
    V = V * k
    long = 2 if np.ptp(V[:, 2]) > np.ptp(V[:, 0]) else 0
    if long == 0:
        V = ry(V, -np.pi / 2)
    if V[V[:, 1] > .7][:, 2].mean() < V[(V[:, 1] > .2) & (V[:, 1] < .5)][:, 2].mean():
        V = ry(V, np.pi)
    # fora com a peanha: fica só o que está acima do disco
    y = .098
    F = F[(V[F][:, :, 1] > y).all(1)]
    u = np.unique(F)
    m = np.zeros(len(V), int); m[u] = np.arange(len(u))
    V, F = V[u], m[F]
    # só a peça maior: os cacos que sobram do disco saem
    L = np.arange(len(V))
    while True:
        n = L.copy()
        np.minimum.at(n, F[:, 0], L[F].min(1)); np.minimum.at(n, F[:, 1], L[F].min(1)); np.minimum.at(n, F[:, 2], L[F].min(1))
        if (n == L).all():
            break
        L = n
    F = F[L[F[:, 0]] == np.bincount(L[F[:, 0]]).argmax()]
    u = np.unique(F); m = np.zeros(len(V), int); m[u] = np.arange(len(u)); V, F = V[u], m[F]
    V[:, 1] -= y
    V[:, 0] -= np.median(V[:, 0]); V[:, 2] -= (V[:, 2].min() + V[:, 2].max()) / 2
    return V, F


def stride(V, F):
    """o mesmo cavalo a passo: esqueleto no plano do perfil, pesos difundidos pela malha e a mão direita levantada"""
    deg = lambda z, y: np.arctan2(y, z)
    B = {}  # nome: (pai, início (x, z, y), fim, raio, ângulo final; None = segue o pai com um acréscimo)
    B['corpo'] = (None, (-.05, -.21, .35), (-.05, .03, .49), .105, np.radians(-37))
    B['pesc'] = ('corpo', (-.05, .02, .57), (-.01, .08, .76), .075, np.radians(-14))
    B['cab'] = ('pesc', (-.01, .09, .77), (.02, .22, .70), .055, np.radians(-32))
    for n, x, P, A in (('td', -1, [(-.09, -.22, .33), (-.11, -.112, .262), (-.085, -.135, .118), (-.105, -.03, .06), (-.12, .002, .01)], [(.30, -.95), (-.62, -.80), (-.10, -1), (.42, -.9)]),
                       ('te', 1, [(.0, -.21, .34), (.045, -.095, .245), (.035, -.178, .118), (.037, -.09, .045), (.037, -.062, .01)], [(.66, -.75), (-.20, -.98), (.06, -1), (.5, -.86)]),
                       ('fd', -1, [(-.10, .055, .50), (-.105, .14, .478), (-.095, .235, .582), (-.09, .335, .53), (-.085, .352, .463)], [None, (.92, -.05), (-.22, -.97), (-.62, -.78)]),
                       ('fe', 1, [(.02, .055, .49), (.04, .135, .468), (.045, .238, .528), (.045, .303, .433), (.045, .283, .355)], [None, (.05, -1), (-.03, -1), (.80, -.60)])):
        for i in range(4):
            d = A[i]
            B[n + str(i)] = ('corpo' if i == 0 else n + str(i - 1), P[i], P[i + 1], [.075, .042, .028, .026][i] if n[0] == 't' else [.05, .034, .024, .024][i],
                             np.radians(-37 - (24 if n == 'fe' else 4)) if d is None else deg(*d) - deg(P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2]))
    T = [(.0, -.285, .345), (.01, -.35, .2), (.03, -.31, .1), (.06, -.22, .06), (.12, -.08, .02)]
    for i, d in enumerate([(-.42, -.9), (-.05, -1), (.05, -1), (-.25, -.95)]):
        B['c' + str(i)] = ('corpo' if i == 0 else 'c' + str(i - 1), T[i], T[i + 1], [.02, .035, .05, .05][i], deg(*d) - deg(T[i + 1][1] - T[i][1], T[i + 1][2] - T[i][2]))
    N = list(B)
    Q = V[:, [0, 2, 1]]
    D = np.empty((len(V), len(N)))
    for j, n in enumerate(N):
        _, a, b, r, _ = B[n]
        a, b = np.array(a), np.array(b)
        t = np.clip((Q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        d = np.linalg.norm((Q - a - t[:, None] * (b - a)) * [.8, 1, 1], axis=1) / r
        x = Q[:, 0]
        if n[0] in 'tf':
            low = n[-1] in '123'
            d = np.where((x > -.055 if n[1] == 'd' else x < (.0 if n[0] == 't' else -.062)) & low, 99, d)
            if n[0] == 't':
                d = np.where((Q[:, 1] > .06) | (n[1] == 'e') & low & ((np.abs(x - .037) > .034) | (d > 1.05)), 99, d)
            elif low:
                d = np.where(Q[:, 1] < .13, 99, d)
        if n[0] == 'c' and n != 'corpo' and n != 'cab':
            d = np.where((Q[:, 1] > -.27) & (Q[:, 2] > .17) | ((np.abs(x - .037) < .03) & (np.abs((Q[:, 2] - .118) * .77 + (Q[:, 1] + .178) * .64) < .021) & (Q[:, 1] > -.2)), 99, d)
        D[:, j] = d
    W = np.eye(len(N))[D.argmin(1)]
    e = np.unique(np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
    w = 1 / (np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1) + .004)
    s = np.zeros(len(V)); np.add.at(s, e[:, 0], w); np.add.at(s, e[:, 1], w)
    for _ in range(26):
        X = np.zeros_like(W)
        np.add.at(X, e[:, 0], W[e[:, 1]] * w[:, None]); np.add.at(X, e[:, 1], W[e[:, 0]] * w[:, None])
        W = .45 * W + .55 * X / s[:, None]
    M = {}  # movimento rígido de cada osso no plano (z + iy): p → r·p + t
    for n in N:
        p, a, _, _, ang = B[n]
        r, a = np.exp(1j * ang), complex(a[1], a[2])
        at = M[p][0] * a + M[p][1] if p else complex(-.05, .425)
        M[n] = (r, at - r * a, ang)
    q = np.array([np.exp(.5j * M[n][2]) for n in N])
    t = np.array([M[n][1] for n in N])
    qb, tb = W @ q, W @ (t * np.conj(q))
    k = np.abs(qb)
    p = (V[:, 2] + 1j * V[:, 1]) * (qb / k) ** 2 + tb / k * (qb / k)
    U = np.c_[V[:, 0] + .05, p.imag, p.real]
    # assenta os três cascos que ficam no chão
    U[:, 1] -= np.percentile(U[W[:, [N.index(x) for x in ('td3', 'te3', 'fe3')]].max(1) > .6, 1], 2)
    U[:, 1] = np.maximum(U[:, 1], -.012)
    return U, F


def woman(aim, seed, wind):
    V, F, J, aw = person(FBX, BIP, aim, ('UpperArm', 'Forearm', 'Hand', 'Finger', 'Clavicle'))
    foot = V[:, 1].min()
    V[:, 1] -= foot
    for k in J:
        J[k] = J[k] - [0, foot, 0]
    keep = (aw < .25) & (V[:, 1] < 1.42)
    skirt = robe(V, keep, J, 1.24, .015, seed, 13, .11, .085, belt=1.12, wind=wind)
    over = robe(V, keep, J, 1.36, .80, seed + 5, 15, .045, .05, belt=1.10, wind=wind * .15, rows=30, gap=.022)
    # manto do ombro esquerdo à anca direita, a voar para trás
    s, h = J['aL'], J['pelvis']
    def cloak(u, v):
        base = np.outer(1 - u, s + [.0, .09, -.02]) + np.outer(u, h + [-.34, -.55, -.42])
        side = np.outer(v - .5, [.34, -.05, -.12]) * (.6 + 1.1 * u)[:, None]
        w = .045 * (.3 + u) * np.sin(v * 21 + 3 * u) + .10 * np.sin(u * 3.1)
        return base + side + np.outer(w, [0, .1, -1])
    # cabelo apanhado
    hd = J['head']
    bun = ball(hd + [0, .10, -.13], (.075, .065, .075), 20)
    crown = tube([hd + [.080 * np.sin(a), .165 + .012 * np.cos(a), .022 + .098 * np.cos(a)] for a in np.linspace(0, 2 * np.pi, 25)], [.010 + .006 * (i % 2) for i in range(25)], 8)
    return join([(V, F), skirt, over, sheet(cloak, 26, 40), bun, crown]), J


def palm(a, b):
    """ramo de palma"""
    a, b = np.array(a), np.array(b)
    P = [tube([a, (a + b) / 2 + [0, 0, .03], b], [.014, .011, .005], 8)]
    d = b - a
    for i in range(18):
        t = .3 + .7 * i / 18
        o = a + d * t
        for s in (-1, 1):
            e = o + d * .26 * (1.15 - t) + np.array([s * .16 * (1.25 - t), .0, -.02])
            P.append(sheet(lambda u, v, o=o, e=e: np.outer(1 - u, o) + np.outer(u, e) + np.outer((v - .5) * .035 * np.sin(np.pi * np.clip(u * .9 + .1, 0, 1)), d / np.linalg.norm(d)), 5, 3, .008))
    return join(P)


def king():
    V, F, J, _ = person(FBX, BIP, [('tL', 'cL', (.62, -.62, .62)), ('cL', 'pL', (-.06, -1, -.12)), ('tR', 'cR', (-.62, -.62, .62)), ('cR', 'pR', (.06, -1, -.12)),
        ('aL', 'fL', (.35, -.85, .35)), ('fL', 'hL', (-.3, -.05, 1)), ('aR', 'fR', (-.55, -.5, .6)), ('fR', 'hR', (-.2, .45, 1))])
    p = J['pelvis'].copy()
    V = (V - p) * [1.14, 1, 1.12]
    for k in J:
        J[k] = (J[k] - p) * [1.14, 1, 1.12]
    ch, hd, hr = J['chest'], J['head'], J['hR']
    P = [(V, F)]
    # couraça, saiote de tiras, manto, elmo com penacho, cetro
    def torso(u, v):  # couraça com cintura, peito e ombros
        a, y = v * 2 * np.pi, u * (ch[1] + .21) - .02
        w = .165 + .055 * smooth(u, .25, .75) - .125 * smooth(u, .84, 1)
        d = .125 + .045 * np.sin(np.pi * np.clip(u * 1.25 - .15, 0, 1)) - .07 * smooth(u, .84, 1)
        m = .012 * np.exp(-((np.abs(np.sin(a)) - .42) / .22) ** 2) * (np.cos(a) > 0) * smooth(u, .45, .7)
        return np.c_[np.sin(a) * w, y, np.cos(a) * (d + m) + .015]
    P.append(sheet(torso, 30, 49, .012))
    for k in ('aL', 'aR'):  # ombreiras
        P.append(ball(J[k] + [0, .0, 0], (.085, .075, .085), 18))
    P.append(tube([[.172 * np.sin(a), .02, .015 + .14 * np.cos(a)] for a in np.linspace(0, 2 * np.pi, 33)], [.02] * 33, 8))
    for i in range(22):
        a = i / 22 * 2 * np.pi
        d = np.array([np.sin(a), 0, np.cos(a)])
        P.append(sheet(lambda u, v, d=d: np.outer(np.ones_like(u), [0, .10, 0]) + np.outer(.165 + .15 * u ** .8 + .012 * np.sin(np.pi * v), d) + np.outer((v - .5) * .062, np.cross([0, 1, 0], d)) + np.outer(-u * .26, [0, 1, 0]), 6, 5, .012))
    def cape(u, v):
        x = (v - .5) * 2
        w = .19 + .40 * u ** .8
        f = .075 * (.25 + u) * np.sin(x * 11 + 2.4 * u + .6 * np.sin(7 * u)) + .025 * u * np.sin(x * 23)
        return np.c_[x * w * (1 - .15 * u), ch[1] + .20 - .06 * x ** 2 - .62 * u ** 1.2 - .30 * smooth(np.abs(x), .3, 1) * u + f * .5, -.10 - .06 * (1 - x ** 2) - .78 * u + .22 * x ** 2 * u + f * .7]
    P.append(sheet(cape, 40, 72, .018))
    P.append(ball(hd + [0, .10, .01], (.122, .145, .142), 30))
    P.append(tube([hd + [.118 * np.sin(a), .10 + .015 * np.cos(a), .010 + .142 * np.cos(a)] for a in np.linspace(0, 2 * np.pi, 33)], [.013 + .012 * max(0, np.cos(a)) for a in np.linspace(0, 2 * np.pi, 33)], 8))
    for i in range(26):  # penas
        s, a = R.uniform(-1, 1), i / 26
        o = hd + [s * .02, .235, .10 - .14 * a]
        e = o + np.array([s * .07, .15 - .30 * a, -.10 - .30 * a])
        P.append(tube([o, (o + e) / 2 + [0, .09, 0], e + [0, -.02, -.02], e + [0, -.07, .01]], [.022, .04, .032, .008], 7))
    P.append(tube([hr + [0, -.18, -.08], hr + [0, .03, .06], hr + [.01, .36, .26]], [.015, .016, .015], 10))
    P.append(ball(hr + [.01, .39, .28], (.035, .05, .035), 14))
    return join(P)


if __name__ == '__main__':
    H = horse()
    print('cavalo', H[0].min(0).round(2), H[0].max(0).round(2), len(H[1]))
    E = model('carved_wooden_elephant')
    E = (E[0] / np.ptp(E[0][:, 1]), E[1])
    if np.ptp(E[0][:, 0]) > np.ptp(E[0][:, 2]):
        E = (ry(E[0], -np.pi / 2), E[1])
    E[0][:] -= (E[0].min(0) + E[0].max(0)) / 2 * [1, 0, 1] + [0, E[0][:, 1].min(), 0]
    print('elefante', E[0].min(0).round(2), E[0].max(0).round(2))
    E = (ry(E[0], np.pi), E[1])
    # Triunfo: palma na direita erguida, a esquerda na rédea do cavalo. Fama: trombeta erguida
    legs = [('tL', 'cL', (.10, -1, .10)), ('cL', 'pL', (.02, -1, -.05)), ('tR', 'cR', (-.08, -1, .28)), ('cR', 'pR', (-.02, -1, -.18))]
    T, JT = woman(legs + [('aL', 'fL', (.85, .1, .3)), ('fL', 'hL', (.55, .55, .3)), ('aR', 'fR', (-.7, .15, .5)), ('fR', 'hR', (-.1, .9, .35)), ('neck', 'head', (.12, 1, .12))], 3, .05)
    T = join([T, palm(JT['hR'] + [0, -.18, .05], JT['hR'] + [-.12, .85, -.12])])
    G, JG = woman(legs + [('aL', 'fL', (.8, -.45, .3)), ('fL', 'hL', (.35, -.6, .6)), ('aR', 'fR', (-.75, .55, .35)), ('fR', 'hR', (.25, .55, .8)), ('neck', 'head', (-.12, 1, .2))], 8, .06)
    h = JG['hR']
    m = JG['head'] + [0, .03, .15]
    d = (h - m) / np.linalg.norm(h - m)
    G = join([G, tube([m, h, m + d * .95, m + d * 1.10, m + d * 1.18], [.012, .017, .024, .055, .105], 16)])
    K = king()
    # montagem, em metros reais, em relação ao eixo do pedestal e ao chão dos grupos (y=0) e do bronze (y=0)
    P = stride(*H)
    hk = P[0] * 5.6
    hk[:, 2] -= .35
    seat = np.array([0, 0, -.1])
    col = hk[(np.abs(hk[:, 0]) < .2) & (np.abs(hk[:, 2] - seat[2]) < .2)]
    seat[1] = col[:, 1].max()
    print('sela', seat, 'cavalo do rei', hk.min(0).round(2), hk.max(0).round(2))
    K = (rx(K[0] * 1.85, 0, np.zeros(3)) + seat + [0, .14, -.02], K[1])
    # serpentes debaixo dos cascos, como na obra de Machado de Castro
    cobra = [tube([[x0 + .16 * np.sin(u * 9 + f), .07 + .05 * max(0, np.sin(u * 13 + f)), z0 + u * l] for u in np.linspace(0, 1, 40)], [.075 * (1 - .8 * abs(2 * u - .9) ** 3) for u in np.linspace(0, 1, 40)], 9) for x0, z0, l, f in ((.12, -1.7, 2.2, 0), (-.25, -.3, 1.9, 2))]
    rei = [low((hk, H[1]), 11000), *cobra, low(K, 17000)]
    s = 1.72
    tri = [low(shift(H, 3.9, .12, (1.45, 0, -.5)), 8000)]
    dama = [low(shift(T, s, .1, (-.15, 0, 1.15)), 13000)]
    fama = [low(shift(E, 2.75, -.12, (-1.5, 0, -.6)), 2700), low(shift(G, s, -.1, (.1, 0, 1.2)), 15000)]
    out = []
    for name, ps in (('rei', rei), ('triunfo', tri), ('dama', dama), ('fama', fama)):
        V, F = join(ps)
        m, n = crease(Mesh(V, F, np.zeros((len(V), 2)), np.ones((len(V), 1)), np.zeros(len(V), int)), 42)
        print(name, len(m.F), m.V.min(0).round(2), m.V.max(0).round(2))
        out.append(dict(name=name, V=m.V, N=n, UV=m.UV, F=m.F))
    write(f'{OUT}/estatua.bin', out, {})
    if '--ver' in sys.argv:
        clean()
        for i, o in enumerate(out):
            me = bpy.data.meshes.new(o['name'])
            me.from_pydata((o['V'] @ Z2Y).tolist(), [], o['F'].tolist())
            me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
            me.normals_split_custom_set_from_vertices((o['N'] @ Z2Y).tolist())
            ob = bpy.data.objects.new(o['name'], me)
            ob.location = [(0, 0, 0), (-6, 0, 0), (-6, 0, 0), (6, 0, 0)][i]
            bpy.context.scene.collection.objects.link(ob)
        s = bpy.context.scene
        s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.device = 'CPU'
        s.render.resolution_x, s.render.resolution_y = 1500, 700
        wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True
        wd.node_tree.nodes['Background'].inputs[0].default_value = (.25, .3, .38, 1)
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 4; l.rotation_euler = (.9, .15, .8); s.collection.objects.link(l)
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 50
        for i, x in enumerate((-.4, 1.35)):
            t = Vector((0, 0, 2.7))
            cam.location = Vector((np.sin(x) * 24, -np.cos(x) * 24, 3.5)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
            s.render.filepath = f"{sys.argv[sys.argv.index('--ver') + 1]}{i}.png"
            bpy.ops.render.render(write_still=True)
