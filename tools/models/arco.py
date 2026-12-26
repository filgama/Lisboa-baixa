"""Estatuária do Arco da Rua Augusta (Calmels e Vítor Bastos): Glória, Valor, Génio, um rio e dois heróis de pé.
uso: arco.py <pasta Poly Haven> <Female_Adult_03.fbx> <saída> [--ver ficheiro]   (os homens vêm da mesma coleção Rocketbox)"""
import os
import re
import sys
import numpy as np
from estatua import FBX, OUT, BIP, R, ball, join, low, person, robe, sheet, shift, tube, weld, woman, smooth, clean, Z2Y  # noqa: F401
from lib import Mesh, write
from weapons_util import crease

HOM = lambda n: re.sub(r'Female_Adult_03', f'Male_Adult_{n:02d}', FBX)


def tent(V, box, step, slope, floor, seed, amp=.02, gap=.014, fold=9.0, rim=.09):
    """pano pousado: cai de cada ponto do corpo com a inclinação `slope`, e as pregas correm pela linha de maior declive"""
    x0, x1, z0, z1 = box
    xs, zs = np.arange(x0, x1 + 1e-6, step), np.arange(z0, z1 + 1e-6, step)
    X, Z = np.meshgrid(xs, zs, indexing='ij')
    B = V[(V[:, 0] > x0 - .1) & (V[:, 0] < x1 + .1) & (V[:, 2] > z0 - .1) & (V[:, 2] < z1 + .1)]
    H = np.full(X.shape, floor, float)
    for i in range(0, len(B), 4000):
        b = B[i:i + 4000]
        d = np.sqrt((X[..., None] - b[:, 0]) ** 2 + (Z[..., None] - b[:, 2]) ** 2)
        H = np.maximum(H, (b[:, 1] - np.maximum(0, d - .02) * slope).max(-1))
    for _ in range(3):
        P = np.pad(H, 1, 'edge')
        H = np.maximum(H, (P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:] + 2 * H) / 6)
    gx, gz = np.gradient(H, step)
    a = np.arctan2(gz, gx)
    g = np.random.default_rng(seed)
    w = np.sin(a * fold + 5 * np.sin(X * 3 + g.uniform(0, 6)) + 4 * np.sin(Z * 3.3)) * .6 + np.sin((X * np.cos(1.1) + Z * np.sin(1.1)) * 34 + 3 * np.sin(Z * 7)) * .4
    s = np.clip(np.hypot(gx, gz) / slope, .25, 1)
    keep = H > floor + 1e-6
    H = np.maximum(floor, H + gap + amp * w * s * np.clip((H - floor) / rim, 0, 1))
    n, m = X.shape
    i = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)).ravel()
    F = np.vstack([np.c_[i, i + 1, i + m + 1], np.c_[i, i + m + 1, i + m]])
    P = np.c_[X.ravel(), H.ravel(), Z.ravel()]
    F = F[keep.ravel()[F].any(1)]
    return P, F


def man(n, aim, hide=()):
    V, F, J, w = person(HOM(n), BIP, aim, hide or ('UpperArm', 'Forearm', 'Hand', 'Finger', 'Clavicle'))
    return V, F, J, w


def rock(c, r, seed):
    """penedo talhado"""
    V, F = ball((0, 0, 0), (1, 1, 1), 26)
    g = np.random.default_rng(seed)
    for _ in range(14):
        d = g.normal(size=3); d /= np.linalg.norm(d); k = g.uniform(.62, .92)
        V = V - np.maximum(0, V @ d - k)[:, None] * d
    return V * r + c, F


def beard(J, long=.16, seed=2):  # long=0: só cabeleira
    hd = J['head']; g = np.random.default_rng(seed); P = []
    for i in range(34 if long > .01 else 0):
        a = g.uniform(-1.25, 1.25); o = hd + np.array([np.sin(a) * .066, .035 - abs(a) * -.012, .02 + np.cos(a) * .085])
        l = long * (1 - .35 * abs(a)); P.append(tube([o, o + [np.sin(a) * .02, -l * .5, .02], o + [np.sin(a) * .01 + g.uniform(-.015, .015), -l, .005]], [.017, .015, .004], 6))
    for i in range(60):  # cabeleira
        a = g.uniform(-np.pi, np.pi); e = g.uniform(.15, 1.4)
        d = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
        if d[2] > .45 and d[1] < .75: continue
        o = hd + [0, .1, 0] + d * [.088, .115, .1]; t = np.array([-d[1] * d[0], -.8, -.15])
        P.append(tube([o, o + d * .02 + t * .03, o + d * .012 + t * .075], [.02, .018, .005], 6))
    return join(P)


def wreath(c, r=.17):
    P = [tube([c + [r * np.sin(a), .0, r * np.cos(a)] for a in np.linspace(0, 2 * np.pi, 29)], [.018] * 29, 7)]
    for i in range(44):
        a = i / 44 * 2 * np.pi; d = np.array([np.sin(a), 0, np.cos(a)]); t = np.array([np.cos(a), 0, -np.sin(a)]); o = c + d * r; s = (-1) ** i
        P.append(sheet(lambda u, v, o=o, d=d, t=t, s=s: o + np.outer(u * .085, t * .8 + d * s * .5) + np.outer((v - .5) * .045 * np.sin(np.pi * np.clip(u * .9 + .08, 0, 1)), [0, 1, 0]), 5, 3, .006))
    return join(P)


def wing(o, s, l=.95):
    """asa: três fiadas de penas sobre um braço curvo"""
    P = []
    for r, (n, L, w) in enumerate([(13, 1, .15), (11, .62, .13), (9, .36, .11)]):
        for i in range(n):
            t = i / (n - 1); b = o + np.array([s * (.05 + .30 * t), .30 * np.sin(t * 2.2) + .02, -.06 - .05 * t]); a = -1.45 + .85 * t
            d = np.array([s * np.cos(a) * .75, np.sin(a), -.25]); d /= np.linalg.norm(d); q = np.array([-d[1] * s, d[0] * s, 0]); k = l * .62 * L * (.72 + .5 * np.sin(np.pi * (.25 + .6 * t)))
            P.append(sheet(lambda u, v, b=b, d=d, q=q, k=k, r=r: b + np.outer(u * k, d) + np.outer((v - .5) * w * np.sqrt(np.clip(1.02 - u ** 3, 0, 1)), q) + np.outer(.02 * r + .012 * np.cos((v - .5) * 3), [0, 0, 1]), 8, 5, .012))
    return join(P)


def gloria():
    A = [('tL', 'cL', (.06, -1, .02)), ('cL', 'pL', (.02, -1, -.05)), ('tR', 'cR', (-.05, -1, .22)), ('cR', 'pR', (-.02, -1, -.16)),
         ('aL', 'fL', (.95, -.30, .12)), ('fL', 'hL', (.97, .06, .22)), ('aR', 'fR', (-.95, -.30, .12)), ('fR', 'hR', (-.97, .06, .22)), ('neck', 'head', (0, 1, .05))]
    P, J = woman(A, 11, .02)
    c = [wreath(J[h] + [s * .24, .02, .05]) for h, s in (('hL', 1), ('hR', -1))]
    # palma e peplo caído do braço
    fall = [sheet(lambda u, v, s=s: np.outer(1 - u, J['aL' if s > 0 else 'aR'] + [s * .02, .045, .02]) + np.outer(u, J['fL' if s > 0 else 'fR'] + [0, .03, .02]) + np.outer(v * (.42 + .10 * np.sin(u * 9)) * (1 - .55 * u), [0, -1, 0]) + np.outer(.03 * np.sin(u * 26 + 3 * v), [0, 0, 1]), 34, 14, .012) for s in (1, -1)]
    return join([P, *fall]), join(c)


def valor():
    A = [('pelvis', 'spine', (.10, 1, -.05)), ('tR', 'cR', (-.62, -.10, .75)), ('cR', 'pR', (-.45, -.88, .10)), ('tL', 'cL', (-.05, -.02, 1)), ('cL', 'pL', (-.28, -.95, -.10)),
         ('aR', 'fR', (-.62, -.75, .10)), ('fR', 'hR', (-.60, -.62, .45)), ('aL', 'fL', (.45, -.80, .30)), ('fL', 'hL', (.10, .35, .92)), ('neck', 'head', (-.10, 1, .05))]
    V, F, J, w = person(FBX, BIP, A, ('UpperArm', 'Forearm', 'Hand', 'Finger', 'Head', 'Neck'))
    p = J['pelvis'].copy(); V = V - p; J = {k: v - p for k, v in J.items()}
    B = V[(w < .3) & (V[:, 1] < .10)]
    P = [(V, F), tent(B, (-.75, .42, -.35, .85), .021, 2.6, -.62, 4, .022)]
    # couraça: panejamento cruzado no peito
    T = V[(w < .3) & (V[:, 1] > -.05) & (V[:, 1] < J['chest'][1] + .15)]
    P.append(robe(np.vstack([T]), np.ones(len(T), bool), {**J, 'pelvis': np.array([T[:, 0].mean(), 0, T[:, 2].mean()])}, J['chest'][1] + .02, -.12, 6, 15, .03, .035, belt=.12, rows=26))
    hd = J['head']
    P.append(ball(hd + [0, .11, -.01], (.112, .125, .128), 26)); P.append(tube([hd + [.112 * np.sin(a), .115, -.01 + .13 * np.cos(a)] for a in np.linspace(0, 2 * np.pi, 27)], [.014] * 27, 7))
    P.append(sheet(lambda u, v: hd + np.c_[(v - .5) * .035, .22 + .10 * np.sin(np.pi * (.12 + .8 * u)) * (1 + 0 * v), .14 - .36 * u] + np.outer(np.abs(v - .5) * 0 + .02 * np.sin(u * 40), [0, 1, 0]), 30, 5, .03))
    P.append(tube([hd + [0, .20, .13], hd + [0, .31, .10], hd + [0, .345, 0], hd + [0, .30, -.13], hd + [0, .16, -.21], hd + [0, .02, -.22]], [.02, .035, .042, .04, .03, .01], 9))
    h = J['hL']; P.append(tube([h + [0, -.60, .02], h + [0, -.05, .02], h + [0, .22, .02], h + [0, .26, .02]], [.012, .03, .028, .012], 8)); P.append(tube([h + [-.13, .03, .02], h + [0, .05, .02], h + [.13, .03, .02]], [.018, .02, .018], 8))
    # leão deitado, só a cabeça e a juba: a mão pousa-lhe em cima
    c = J['hR'] + [-.06, -.20, .04]; P.append(ball(c, (.15, .16, .19), 24)); P.append(ball(c + [-.03, -.06, .17], (.085, .075, .10), 18)); P.append(ball(c + [-.03, -.015, .24], (.035, .025, .03), 12))
    g = np.random.default_rng(5)
    for i in range(90):
        a, e = g.uniform(-np.pi, np.pi), g.uniform(-.9, 1.4); d = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
        if d[2] > .55: continue
        o = c + d * [.15, .16, .18]; P.append(tube([o, o + d * .05 + [0, -.05, 0], o + d * .04 + [0, -.13, -.02]], [.026, .024, .005], 6))
    P.append(rock((.0, -.42, -.10), (.46, .46, .42), 3)); P.append(rock((-.55, -.62, .10), (.38, .26, .40), 4))
    for x, a in ((.20, .18), (-.16, -.22)):  # bandeiras atrás
        o = np.array([x, -.1, -.30]); e = o + [a * 1.0, .95, -.1]; P.append(tube([o, e, e + [a * .06, .12, 0]], [.016, .014, .003], 7))
        P.append(sheet(lambda u, v, e=e, a=a: e - np.outer(u, [a * .62, .62, 0]) + np.outer(v * (.30 + .06 * np.sin(u * 8)), [np.sign(a), -.55, -.1]) + np.outer(.03 * np.sin(v * 16 + u * 6), [0, 0, 1]), 18, 22, .012))
    return join(P)


def genio():
    A = [('pelvis', 'spine', (-.10, 1, -.10)), ('tL', 'cL', (.78, -.06, .62)), ('cL', 'pL', (.62, -.72, .30)), ('tR', 'cR', (.12, .10, 1)), ('cR', 'pR', (-.05, -.98, -.10)),
         ('aL', 'fL', (.55, -.78, .12)), ('fL', 'hL', (.45, -.10, .88)), ('aR', 'fR', (-.42, -.90, -.10)), ('fR', 'hR', (-.18, -.95, .22)), ('neck', 'head', (.10, 1, .06))]
    V, F, J, w = man(16, A, ('UpperArm', 'Forearm', 'Hand', 'Finger', 'Head', 'Neck'))
    p = J['pelvis'].copy(); V = V - p; J = {k: v - p for k, v in J.items()}
    B = V[(w < .3) & (V[:, 1] < .12)]
    P = [(V, F), tent(B, (-.42, .80, -.35, .80), .021, 3.4, -.30, 7, .024), wing(np.array([.10, J['chest'][1] - .02, -.16]), 1), wing(np.array([-.10, J['chest'][1] - .02, -.16]), -1), beard({'head': J['head'] + [0, .0, 0]}, .0001, 9)]
    P.append(rock((.0, -.44, -.10), (.46, .46, .42), 8)); P.append(rock((.55, -.62, .08), (.40, .27, .40), 9))
    # lira
    h = J['hL']; P.append(tube([h + [.02 + .10 * np.sin(a), .10 - .18 * np.cos(a), .03] for a in np.linspace(-2.5, 2.5, 21)], [.016] * 21, 7)); P.append(tube([h + [-.10, .25, .03], h + [.14, .25, .03]], [.014, .014], 7))
    return join(P)


def rio():
    """rio deitado, encostado ao cotovelo, com o corpo para +x e o pano sobre as pernas"""
    A = [('pelvis', 'spine', (-.62, .75, .02)), ('spine', 'chest', (-.42, .88, .04)), ('tL', 'cL', (.86, .42, .30)), ('cL', 'pL', (.50, -.86, .05)), ('tR', 'cR', (.97, -.04, .26)), ('cR', 'pR', (.97, -.22, -.06)),
         ('aR', 'fR', (-.62, -.76, .14)), ('fR', 'hR', (.35, -.30, .88)), ('aL', 'fL', (.70, -.55, .42)), ('fL', 'hL', (.86, .12, .45)), ('neck', 'head', (.02, 1, .10))]
    V, F, J, w = man(11, A, ('UpperArm', 'Forearm', 'Hand', 'Finger', 'Head', 'Neck'))
    p = J['pelvis'].copy(); V = V - p; J = {k: v - p for k, v in J.items()}
    B = V[(w < .3) & (V[:, 0] > -.10)]
    P = [(V, F), tent(B, (-.30, 1.15, -.38, .52), .023, 2.8, -.26, 12, .024), beard(J, .24, 4)]
    T = V[(w < .3) & (V[:, 0] < .02) & (V[:, 1] > .05)]
    P.append(rock((-.42, -.10, -.02), (.40, .30, .34), 14)); P.append(rock((.35, -.24, .0), (.95, .16, .40), 15))
    # ânfora de onde corre a água
    c = J['hR'] + [-.10, -.14, .12]; prof = [(-.20, .02), (-.18, .085), (-.05, .14), (.06, .125), (.13, .06), (.17, .055), (.20, .085)]
    th = np.linspace(0, 2 * np.pi, 21); G = np.array([[c + [r * np.sin(a), y * .5 + r * .1, y + r * np.cos(a) * .2] for a in th] for y, r in [(q[0], q[1]) for q in prof]])
    P.append(tube([c + [0, .02, y] for y, _ in prof], [r for _, r in prof], 18))
    P.append(tube([J['hL'] + [.02, -.05, -.3], J['hL'] + [.02, .02, .04], J['hL'] + [.05, .12, .22], J['hL'] + [.06, .15, .28]], [.02, .02, .025, .06], 8))
    return join(P)


def heroi(n, seed, classic):
    s = 1 if classic else -1
    A = [('tL', 'cL', (.08, -1, .20)), ('cL', 'pL', (.05, -1, -.18)), ('tR', 'cR', (-.08, -1, .0)), ('cR', 'pR', (-.03, -1, -.05)),
         ('aL', 'fL', (.42, -.90, .05)), ('fL', 'hL', (-.25, -.35, .90) if classic else (.10, -.88, .42)), ('aR', 'fR', (-.40, -.88, -.10)), ('fR', 'hR', (-.10, -.92, .35)), ('neck', 'head', (.10 * s, 1, .06))]
    V, F, J, w = man(n, A)
    f = V[:, 1].min(); V[:, 1] -= f; J = {k: v - [0, f, 0] for k, v in J.items()}
    keep = (w < .25) & (V[:, 1] < 1.44); P = [(V, F), beard(J, .10 if classic else .05, seed)]
    if classic:
        P.append(robe(V, keep, J, 1.40, .58, seed, 17, .05, .045, belt=1.05, rows=34))
    else:
        P.append(robe(V, keep, J, 1.06, .56, seed, 15, .05, .035, belt=1.03, rows=24)); P.append(ball(J['head'] + [0, .135, .0], (.10, .085, .115), 22))
        P.append(tube([J['head'] + [.17 * np.sin(a), .13 + .02 * np.cos(2 * a), .01 + .18 * np.cos(a)] for a in np.linspace(0, 2 * np.pi, 27)], [.013] * 27, 7))
    def cloak(u, v):
        x = (v - .5) * 2; wd = .20 + .20 * u ** .7
        fo = .045 * (.35 + u) * np.sin(x * 12 + 1.5 * u + seed) + .015 * np.sin(x * 25)
        return np.c_[x * wd, J['chest'][1] + .10 - (J['chest'][1] - .10) * u - .05 * x ** 2 * (1 - u), -.13 - .10 * u + .17 * x ** 2 * (1 - .3 * u) + fo]
    P.append(sheet(cloak, 34, 60, .02))
    h = J['hR']; P.append(tube([h + [0, .12, .02], h + [0, .0, .04], h + [-.03, -h[1] + .03, .10]], [.022, .02, .012], 8)); P.append(tube([h + [-.10, .03, .03], h + [.10, .03, .03]], [.015, .015], 7))
    P.append(tube([[-.02, .0, -.34], [-.02, .35, -.30], [0, .62, -.24]], [.17, .13, .10], 9))
    return join(P)


if __name__ == '__main__':
    G, C = gloria()
    out = []
    for name, p, n in (('gloria', G, 17000), ('coroas', C, 2600), ('valor', A := valor(), 15000), ('genio', Bg := genio(), 15000), ('rio', Rr := rio(), 13000), ('valor_m', A, 2600), ('genio_m', Bg, 2600), ('rio_m', Rr, 2200), ('gloria_m', G, 2600), ('viriato', heroi(16, 21, True), 9000), ('navegador', heroi(7, 22, False), 9000)):
        V, F = low(p, n)
        m, N = crease(Mesh(V, F, np.zeros((len(V), 2)), np.ones((len(V), 1)), np.zeros(len(V), int)), 42)
        print(name, len(m.F), m.V.min(0).round(2), m.V.max(0).round(2), flush=True)
        out.append(dict(name=name, V=m.V, N=N, UV=m.UV, F=m.F))
    write(f'{OUT}/arco.bin', out, {})
    if '--ver' in sys.argv:
        import bpy
        from mathutils import Vector
        clean()
        for i, o in enumerate(out):
            me = bpy.data.meshes.new(o['name']); me.from_pydata((o['V'] @ Z2Y).tolist(), [], o['F'].tolist()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
            me.normals_split_custom_set_from_vertices((o['N'] @ Z2Y).tolist()); ob = bpy.data.objects.new(o['name'], me); ob.location = ((0, 0, 0) if i < 2 else ((i - 3.6) * 1.9, 0, -2.0 if i < 5 else -2.9)); bpy.context.scene.collection.objects.link(ob)
        s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 14; s.cycles.device = 'CPU'; s.render.resolution_x, s.render.resolution_y = 1500, 900
        wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.25, .3, .38, 1)
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 4; l.rotation_euler = (.9, .15, .8); s.collection.objects.link(l)
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 50
        t = Vector((0, 0, -.6)); cam.location = Vector((0, -13, .2)); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = sys.argv[sys.argv.index('--ver') + 1]; bpy.ops.render.render(write_still=True)
