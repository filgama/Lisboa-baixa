"""Converte os cinco infetados e o sobrevivente. Uso: python bodies.py <GLB> <rocketbox> <saída> [nomes]"""
import sys
import numpy as np
from PIL import Image, ImageFilter
import avatar
from lib import *
from pose import *

SRC, BOX, OUT = sys.argv[1:4]
ONLY = sys.argv[4:]

BUM = dict(hips='hips', spine='spine', chest='chest', neck='neck', head='head', jaw='jaw', arm='{}_arm', fore='{}_elbow', hand='{}_wrist',
           leg='{}_leg', shin='{}_knee', foot='{}_ankle', fingers=['{}_point', '{}_pink'], up=('head', 'hips'))
MIX = dict(hips='Hips', spine='Spine1', chest='Spine2', neck='Neck', head='Head_', jaw=None, arm='{}Arm', fore='{}ForeArm', hand='{}Hand_',
           leg='{}UpLeg', shin='{}Leg', foot='{}Foot', fingers=['{}HandIndex1', '{}HandPinky1'], up=('Head_', 'Hips'), lr=('Left', 'Right'))
BIP = dict(hips='Bip001 Pelvis', spine='Bip001 Spine1', chest='Bip001 Spine2', neck='Bip001 Neck', head='Bip001 Head_', jaw=None, arm='Bip001 {} UpperArm', fore='Bip001 {} Forearm',
           hand='Bip001 {} Hand', leg='Bip001 {} Thigh', shin='Bip001 {} Calf', foot='Bip001 {} Foot', fingers=['Bip001 {} Finger1', 'Bip001 {} Finger2_'], up=('Bip001 Spine2', 'Bip001 Pelvis'))

CFG = {
    'runner': dict(src='E6', rig=BUM, h=1.76, arm=(.13, -.27, -.03), fore=(.1, -.26, .07), leg=.05, ramp=('#2e211c', '#85695a', '#c4b09b'), keep=.1, red=.85, veins=.3,
                   pants=dict(hem=.33, dye=(.62, .64, .6), holes=.62), shirt=dict(dye=(1.6, 1.5, 1.2), holes=.72), jaw=.1),
    'clicker': dict(src='E16', rig=BUM, h=1.78, arm=(.15, -.26, -.03), fore=(.12, -.27, .08), leg=.09, ramp=('#382621', '#8f7566', '#ccb8a3'), keep=.08, red=.95, veins=.3,
                    pants=dict(hem=.6, dye=(.55, .56, .46), holes=.4), jaw=.12),
    'spitter': dict(src='E28', rig=MIX, h=1.77, arm=(.13, -.27, -.03), fore=(.1, -.26, .07), leg=.05, ramp=('#5e382e', '#8f6c5b', '#b8a08a'), keep=.08, blood=.6, red=.6, faces=9000,
                    pants=dict(hem=.36, dye=(.55, .58, .48), holes=.6)),
    'brute': dict(src='G27', rig=MIX, h=1.8, arm=(.2, -.29, -.02), fore=(.12, -.3, .08), leg=.08, ramp=('#33231e', '#7c6152', '#b89f88'), keep=.1, red=.7, veins=.25, faces=9000,
                  fat=True, pants=dict(hem=.56, dye=(.54, .53, .42), holes=.35)),
    'chimera': dict(src='Q39', rig=BIP, h=1.72, arm=(.24, -.3, -.04), fore=(.13, -.34, .1), leg=.08, ramp=('#2b1814', '#86604d', '#c2a48a'), keep=.05, red=.5, blood=.35, veins=.8, dull=60, wide=1.12, skulls=True,
                    pants=dict(hem=.58, dye=(.5, .48, .4), holes=.45)),
}


def hexc(s):
    return np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def grade(img, ramp, keep, blood=1, veins=0):
    """passa a pele de cada fonte para a mesma paleta, sem perder o detalhe"""
    a = np.asarray(img, float) / 255
    L = a @ [.3, .59, .11]
    lo, hi = np.percentile(L, 4), np.percentile(L, 97)
    t = np.clip((L - lo) / max(hi - lo, .05), 0, 1)[..., None]
    c0, c1, c2 = map(hexc, ramp)
    r = np.where(t < .5, c0 + (c1 - c0) * t * 2, c1 + (c2 - c1) * (t * 2 - 1))
    red = np.clip((a[..., 0] - a[..., 1:].max(-1)) * 2.5, 0, 1)[..., None] * blood  # sangue e carne da textura original
    r = r * (1 - red * np.array([.12, .42, .42])) + (a - L[..., None]) * keep
    if veins:
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]] / a.shape[0]
        w = np.dstack([xx * 9 + noise(np.dstack([xx * 14, yy * 14, xx * 0]), 31) * .9, yy * 9 + noise(np.dstack([xx * 14, yy * 14, xx * 0]), 32) * .9, xx * 0])
        v = np.maximum(smooth(.05, .012, np.abs(noise(w, 33) - .5)), smooth(.045, .01, np.abs(noise(w * 2.3, 34) - .5)) * .7)[..., None]
        blot = smooth(.5, .72, noise(np.dstack([xx * 26, yy * 26, xx * 0]), 35))[..., None]
        pale = smooth(.55, .75, noise(np.dstack([xx * 11, yy * 11, xx * 0]), 36))[..., None]
        r = r * (1 + pale * [.3, .28, .2]) * (1 - blot * veins * [.1, .3, .28]) * (1 - v * veins * [.3, .72, .7])
    return np.clip(r, 0, 1) * 255


def material(mat, normal=None, dull=0):
    n = np.asarray(normal or mat['normal'], float)
    r = mat['rough']
    if r is None:
        r = 215 - np.asarray(mat['albedo'].convert('L'), float) * .35
    if r.shape != n.shape[:2]:
        r = np.asarray(Image.fromarray(r.astype('u1')).resize(n.shape[1::-1]), float)
    return pack_normal(n, np.clip(r + dull, 0, 250))


def cloth_material(tex, kind='body', gloss=.5):
    s = np.asarray(tex(kind + '_specular').convert('L'), float)
    return pack_normal(np.asarray(gl_normal(tex(kind + '_normal')), float), 235 - s * gloss)


def drab(img, k=.72):
    """ganga desbotada e suja, sem o azul vivo do avatar"""
    a = np.asarray(img, float)
    return a * (1 - k) + (a @ [.3, .59, .11])[..., None] * [1.02, 1., .86] * k


_g = {}


def garment(arm, fore, leg):
    """T-shirt e jeans de um avatar, na mesma pose do infetado"""
    if 'src' not in _g:
        m, rig, mats, tex = avatar.load(BOX, 'Male_Adult_11')
        ids, f = find_ids(rig, avatar.BIP1)
        upright(m, rig, avatar.BIP1, ids, 1.8)
        m, _ = subset(m, m.M[m.F[:, 0]] == 0)
        _g['src'] = (m, rig, ids, f, tex)
    m, rig, ids, f, tex = _g['src']
    rig = Rig(rig.names, rig.parent, rig.P)
    rest(rig, ids, f, arm, fore, leg)
    W, J = remap(m, rig, ids)
    return Mesh(rig.skin(m.V, m.W), m.F, m.UV, W), J, tex


def dress(g, Jg, body, Wb, Jb, faces, o, cut, fat):
    """ajusta uma peça ao corpo: acompanha as juntas, afasta-se da pele e herda os pesos dela"""
    m, _ = subset(g, faces)
    m = subdivide(m)
    link = {'hips': 'chest', 'spine': 'chest', 'chest': 'neck', 'armL': 'foreL', 'armR': 'foreR', 'legL': 'shinL', 'legR': 'shinR', 'shinL': 'footL', 'shinR': 'footR'}
    V, w = np.zeros_like(m.V), np.zeros(len(m.V))
    for k, q in link.items():
        b, c = B[k], B[q]
        a0, a1 = unit(Jg[c] - Jg[b]), np.linalg.norm(Jb[c] - Jb[b]) / max(np.linalg.norm(Jg[c] - Jg[b]), 1e-6)
        d = m.V - Jg[b]
        al = (d @ a0)[:, None] * a0
        r = 1.25 if fat else 1.03
        if k in ('hips', 'spine', 'chest'):
            r = np.array([1.2 if fat else 1, 1, 1.45 if fat else 1.03])
        R = between(a0, unit(Jb[c] - Jb[b]))
        V += m.W[:, b, None] * (Jb[b] + (al * a1 + (d - al) * r) @ R.T)
        w += m.W[:, b]
    m.V = V / np.maximum(w, 1e-6)[:, None]
    first, inv = weld(m.V)
    P, F = m.V[first], inv[m.F]
    E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    E = np.unique(np.vstack([E, E[:, ::-1]]), axis=0)
    deg = np.bincount(E[:, 0], minlength=len(P)).clip(1)[:, None]
    N = body.normals()
    gap = .014 if fat else .011
    for it in range(5):
        k = nearest(P, body.V)
        n = N[k]
        d = ((P - body.V[k]) * n).sum(1)
        D = n * np.maximum(0, gap - d)[:, None]
        if it < 4:
            for _ in range(2):
                A = np.zeros_like(D)
                np.add.at(A, E[:, 0], D[E[:, 1]])
                D = np.maximum(np.linalg.norm(D, axis=1), 0)[:, None] * 0 + D * .5 + A / deg * .5
        P = P + D
    m.V = P[inv]
    k = nearest(P, body.V)
    m.W = Wb[k][inv]
    m.N = m.normals()
    c = np.clip(cut(m.V), -.12, .12)
    keep = (c[m.F] < .035).any(1)
    # só fica o tecido que ainda se vê
    s, used = subset(m, keep)
    c, V = c[used], s.V
    d = noise(V * [6, 4, 6], 20)
    mud = smooth(.45, .8, d)[:, None] * .75
    col = np.array(o['dye'])[None] * (.75 + .5 * noise(V * 15, 21))[:, None]
    col = col * (1 - mud) + col * np.array([.85, .55, .3]) * mud
    bl = smooth(.68, .84, noise(V * 8 + 40))[:, None] * .75
    col = col * (1 - bl * np.array([.45, .85, .85]))
    return dict(V=V, N=m.N[used], UV=s.UV, F=s.F, W=s.W, C=np.clip(col, 0, 1), S=np.c_[np.full(len(V), 7), .5 + c * 4])


def pants(J, o, fat):
    hy, an = J[B['legL'], 1], J[B['footL'], 1]

    def cut(P):
        side = np.where(P[:, 0] > 0, 9., 0)
        a = np.arctan2(P[:, 2], np.abs(P[:, 0]) - J[B['shinL'], 0])
        j = noise(np.c_[a * 2.2 + side, a * 0, a * 0 + 2]) * .2 + noise(np.c_[a * 6 + side, a * 0, a * 0 + 5]) * .08
        hole = (noise(P * [10, 8, 10] + 2) - (.93 - o['holes'] * .3)) * .35
        return np.maximum(o['hem'] + j - .14 - P[:, 1], np.where(P[:, 1] < hy - .1, hole, -1))
    return cut


def shirt(J, o):
    cy = J[B['chest'], 1]

    def cut(P):
        hole = (noise(P * [7, 6, 7] + 5) - (.86 - o['holes'] * .36)) * .3
        hem = cy - .13 + noise(np.c_[np.arctan2(P[:, 2], P[:, 0]) * 3, P[:, 1] * 0, P[:, 1] * 0]) * .2 - P[:, 1]
        return np.maximum(hole, hem)
    return cut


def fatten(V, W, J, tips):
    """engorda o corpo: cada osso cresce à volta do seu eixo, com as juntas a acompanhar"""
    J0, J = J.copy(), J.copy()
    hy = J0[B['hips'], 1]
    T = np.array([1.5, 1, 1.6])

    def torso(p):
        q = p.copy()
        k = smooth(hy - .2, hy + .05, p[:, 1])[:, None]
        n = 1 - smooth(J0[B['neck'], 1] - .03, J0[B['neck'], 1] + .06, p[:, 1])[:, None]
        q[:, [0, 2]] = p[:, [0, 2]] * (1 + (T[[0, 2]] - 1) * (.35 + .65 * k) * n)
        belly = np.exp(-((p[:, 1] - hy - .1) / .15) ** 2) * np.exp(-(p[:, 0] / .16) ** 2)
        q[:, 2] += np.where(p[:, 2] > 0, belly * .16, belly * -.02)
        q[:, 0] += np.sign(p[:, 0]) * np.exp(-((p[:, 1] - hy - .08) / .13) ** 2) * smooth(0, .12, np.abs(p[:, 0])) * .05
        return q
    out, ws = np.zeros_like(V), np.zeros(len(V))
    w = W[:, [B[k] for k in ('hips', 'spine', 'chest')]].sum(1)
    out += w[:, None] * torso(V)
    ws += w
    hs, hj = 1.18, J0[B['neck']]
    w = W[:, [B['neck'], B['head'], B['jaw']]].sum(1)
    out += w[:, None] * (hj + (V - hj) * [hs * 1.05, hs * .97, hs])
    ws += w
    for k in ('neck', 'head', 'jaw'):
        J[B[k]] = hj + (J0[B[k]] - hj) * hs
    newt = []
    for s in 'LR':
        for chain, grow in ((('arm', 'fore', 'hand'), (1.75, 1.8, 1.4)), (('leg', 'shin', 'foot'), (1.6, 1.65, 1.3))):
            q = torso(J0[[B[chain[0] + s]]])[0]
            q[2] = J0[B[chain[0] + s], 2]
            for n, (k, gr) in enumerate(zip(chain, grow)):
                b = B[k + s]
                p = J0[b]
                nx = J0[B[chain[n + 1] + s]] if n < 2 else None
                ax = unit(nx - p) if nx is not None else None

                def f(x, p=p, q=q, ax=ax, gr=gr):
                    d = x - p
                    if ax is None:
                        return q + d * [gr, 1.05 if k == 'foot' else gr, gr]
                    al = (d @ ax)[:, None] * ax
                    return q + al + (d - al) * gr
                out += W[:, b, None] * f(V)
                ws += W[:, b]
                J[b] = q
                if k == 'hand':
                    newt += [[t[0], f(t[1][None])[0], t[2]] for t in tips if t[0] == b]
                if nx is not None:
                    q = q + (nx - p)
    return out / np.maximum(ws, 1e-6)[:, None], J, newt


def join(ps):
    o, F = 0, []
    for p in ps:
        F.append(p['F'] + o)
        o += len(p['V'])
    d = {k: np.concatenate([p[k] for p in ps]) for k in ('V', 'N', 'UV', 'W', 'C', 'S')}
    d['F'] = np.concatenate(F)
    return d


def as_part(m, W, tint, uvmap):
    return dict(V=m.V, N=m.normals(), UV=uvmap(m.UV), F=m.F, W=W, C=tint, S=np.c_[np.full(len(m.V), 6), np.full(len(m.V), .5)])


def lighter(p, faces, uvback=None):
    """versão de longe da mesma peça"""
    m = reduce(Mesh(p['V'], p['F'], p['UV'], p['W']), faces)
    k = nearest(m.V, p['V'])
    return dict(V=m.V, N=m.normals(), UV=m.UV, F=m.F, W=m.W, C=p['C'][k], S=p['S'][k])


def skulls(atlas, J, y):
    """crânios do cadáver encaixados nos ombros da Quimera"""
    g = Glb(f'{SRC}/E13.glb')
    n, _, p = next(g.prims())
    M = g.world[n]
    V = g.acc(p['attributes']['POSITION'])
    V = (np.c_[V, np.ones(len(V))] @ M.T)[:, :3]
    m = Mesh(V, g.acc(p['indices']).reshape(-1, 3), g.acc(p['attributes']['TEXCOORD_0']), np.ones((len(V), 1)))
    up = int(np.argmax(np.ptp(V, axis=0)))
    if up != 1:
        m.V = m.V[:, [0, up, 3 - up]] * [1, 1, -1]
    H = np.ptp(m.V[:, 1])
    m.V = (m.V - [np.median(m.V[:, 0]), m.V[:, 1].min(), np.median(m.V[:, 2])]) * 1.75 / H
    head = m.V[:, 1] > 1.75 * .858
    m, _ = subset(m, head[m.F].all(1))
    m.V -= (m.V.min(0) + m.V.max(0)) / 2
    m = reduce(m, 1500)
    mat = g.material(0)
    uv = atlas.add(1024, 1024, 512, 512, grade(mat['albedo'], ('#241611', '#94795a', '#d9c49a'), .05), material(mat))
    out = []
    for at, yaw, pitch, k in (([.255, y + .13, .13], .3, .2, 1.15), ([-.27, y + .12, .1], -.45, .1, 1.2), ([.15, y - .06, -.24], 2.75, -.2, 1.05)):
        R = axis_angle([0, 1, 0], yaw) @ axis_angle([1, 0, 0], pitch)
        q = Mesh(m.V @ R.T * k + at, m.F, m.UV, None)
        W = np.zeros((len(q.V), 22))
        W[:, B['chest']] = 1
        t = np.clip(1 - noise(q.V * 18, 4)[:, None] * [.25, .5, .5], 0, 1)
        out.append(as_part(q, W, t, uv))
    return join(out)


def infected(name, c):
    m = c['rig']
    g, mesh, rig = load_skinned(f"{SRC}/{c['src']}.glb")
    ids, f = find_ids(rig, m)
    upright(mesh, rig, m, ids, c['h'])
    normal = None
    if c.get('faces'):
        dense = mesh
        mesh = reduce(mesh, c['faces'])
        normal = bake_normal(dense, mesh)
    mat = g.material(mesh.M[0])
    rest(rig, ids, f, c['arm'], c['fore'], c['leg'])
    if ids['jaw'] is not None and c.get('jaw'):
        rig.apply(ids['jaw'], axis_angle([1, 0, 0], c['jaw']))
    W, J = remap(mesh, rig, ids)
    V = rig.skin(mesh.V, mesh.W)
    tips = fingertips(V, mesh, rig, ids)
    if c.get('fat'):
        V, J, tips = fatten(V, W, J, tips)
    if c.get('wide'):
        k = np.array([c['wide'], 1, c['wide']])
        V, J, tips = V * k, J * k, [[b, p * k, d] for b, p, d in tips]
    o = np.array([0, V[:, 1].min(), J[B['hips'], 2] - .01])
    V, J, tips = V - o, J - o, [[b, p - o, d] for b, p, d in tips]
    J[:6, 0] = 0
    hw = W[:, B['head']] + W[:, B['jaw']]
    hd = V[hw > .8 * hw.max()]
    face = dict(top=V[:, 1].max(), z=(np.percentile(hd[:, 2], 3) + np.percentile(hd[:, 2], 97)) / 2, front=hd[:, 2].max(), w=np.ptp(hd[:, 0]))
    body = Mesh(V, mesh.F, mesh.UV, W)

    wr, an = J[B['handL'], 1], J[B['footL'], 1]
    r = smooth(.45, .8, noise(V * 9, 3) * .6 + noise(V * 26, 7) * .4) * .7
    arm = W[:, [B['foreL'], B['foreR'], B['handL'], B['handR']]].sum(1)
    r = np.maximum(r, arm * smooth(wr + .22, wr - .04, V[:, 1]) * .95)
    r = np.maximum(r, smooth(an + .26, an - .02, V[:, 1]) * .7) * c['red']
    tint = np.clip(1 + (np.array([.72, .38, .34]) - 1) * r[:, None], 0, 1)

    atlas = Atlas(2048, 1536 if c.get('skulls') else 1024)
    ub = atlas.add(0, 0, 1024, 1024, grade(mat['albedo'], c['ramp'], c['keep'], c.get('blood', 1), c.get('veins', 0)), material(mat, normal, c.get('dull', 0)))
    G, Jg, tex = garment(c['arm'], c['fore'], c['leg'])
    ug = atlas.add(1024, 0, 1024, 1024, drab(tex('body_color')), cloth_material(tex))
    parts = [as_part(body, W, tint, ub)]
    lw = G.W[:, [B[k] for k in ('hips', 'legL', 'legR', 'shinL', 'shinR')]].sum(1)
    u, v = G.UV.T
    is_leg = (v < .44) & ((u < .3) | (u > .7)) & (G.V[:, 1] > .1)
    p = dress(G, Jg, body, W, J, is_leg[G.F].all(1), c['pants'], pants(J, c['pants'], c.get('fat')), c.get('fat'))
    p['UV'] = ug(p['UV'])
    cloth = [p]
    if 'shirt' in c:
        is_top = ((u > .3) & (u < .7) & (v < .86)) | ((v > .42) & (v < .585) & ((u < .3) | (u > .7)))
        p = dress(G, Jg, body, W, J, is_top[G.F].all(1), c['shirt'], shirt(J, c['shirt']), False)
        p['UV'] = ug(p['UV'])
        cloth.append(p)
    extra = [skulls(atlas, J, J[B['armL'], 1])] if c.get('skulls') else []
    hi = join(parts + cloth + extra)
    lo = join([lighter(parts[0], 2200)] + [lighter(p, 450) for p in cloth] + [lighter(p, 500) for p in extra])
    finish(name, hi, lo, atlas, J, face, tips)


def finish(name, hi, lo, atlas, J, face, tips, **more):
    hi['name'], lo['name'] = 'hi', 'lo'
    r = lambda a: np.round(np.asarray(a, float), 4).tolist()
    write(f'{OUT}/{name}.bin', [hi, lo], dict(J=r(J), face={k: r(v) for k, v in face.items()}, tips=[[b, r(p), r(d)] for b, p, d in tips], **{k: r(v) for k, v in more.items()}))
    save(atlas.a, f'{OUT}/{name}_a.webp', 84)
    save(atlas.n, f'{OUT}/{name}_n.webp', 88)
    print(name, 'vértices', len(hi['V']), len(lo['V']), 'triângulos', len(hi['F']), len(lo['F']), 'cabeça', {k: round(float(v), 3) for k, v in face.items()}, 'dedos', len(tips))


def static(path):
    """malha sem esqueleto, em metros e com +y para cima"""
    g = Glb(path)
    V, F, U, o, mt = [], [], [], 0, None
    for i, n, p in g.prims():
        v = g.acc(p['attributes']['POSITION'])
        V.append((np.c_[v, np.ones(len(v))] @ g.world[i].T)[:, :3])
        F.append(g.acc(p['indices']).reshape(-1, 3).astype(int) + o)
        U.append(g.acc(p['attributes']['TEXCOORD_0']))
        o += len(v)
        mt = p['material']
    V = np.vstack(V)
    return Mesh(V, np.vstack(F), np.vstack(U), np.ones((len(V), 1))), g.material(mt)


def survivor():
    """blusão e jeans de um avatar, cara de outro, barba, mãos e botas de um terceiro; mochila de lona"""
    a = avatar.load(BOX, 'Male_Adult_12')
    h = avatar.load(BOX, 'Male_Adult_07')
    d = avatar.load(BOX, 'Delivery_Male_01')
    atlas = Atlas(3072, 2048)
    # textura do corpo: mãos claras do terceiro avatar, já que a cabeça vem de outro
    ca, na = np.asarray(a[3]('body_color'), float).copy(), cloth_material(a[3])
    cd, nd = np.asarray(d[3]('body_color'), float), cloth_material(d[3])
    n = ca.shape[0]
    y0 = int(n * .845)
    for x0, x1 in ((0, int(n * .3)), (int(n * .7), n)):
        block = ca[y0:, x0:x1]
        skin = (block[..., 0] > block[..., 2] * 1.25)
        skin = np.asarray(Image.fromarray((skin * 255).astype('u1')).filter(ImageFilter.GaussianBlur(3)), float)[..., None] / 255
        ca[y0:, x0:x1] = block * (1 - skin) + cd[y0:, x0:x1] * [.74, .72, .72] * skin
        na[y0:, x0:x1] = na[y0:, x0:x1] * (1 - skin) + nd[y0:, x0:x1] * skin
    uv_a = atlas.add(0, 0, 2048, 2048, ca, na)
    # cara com a barba do terceiro avatar
    ch, cb = np.asarray(h[3]('head_color'), float), np.asarray(d[3]('head_color'), float)
    nh, nb = cloth_material(h[3], 'head', .55), cloth_material(d[3], 'head', .55)
    m = ch.shape[0]
    yy, xx = np.mgrid[0:m, 0:m] / m
    lum = cb @ [.3, .59, .11]
    dark = 1 - smooth(45, 105, np.asarray(Image.fromarray(lum.astype('u1')).filter(ImageFilter.GaussianBlur(5)), float))
    reg = smooth(.31, .37, yy) * (1 - smooth(.56, .6, yy)) * smooth(.25, .29, xx) * (1 - smooth(.71, .75, xx))
    ear = 1 - (smooth(.42, .36, yy) * smooth(.16, .2, np.abs(xx - .5)))
    k = (dark * reg * ear)[..., None]
    face = ch * [.82, .8, .8]
    face = face * (1 - k) + (cb * [1.25, 1.1, .95] + [10, 6, 3]) * k
    grime = noise(np.dstack([xx * 14, yy * 14, xx * 0]), 3) * .6 + noise(np.dstack([xx * 45, yy * 45, xx * 0]), 5) * .4
    face *= (1 - smooth(.5, .8, grime) * .38)[..., None]
    uv_h = atlas.add(2048, 0, 1024, 1024, face, nh * (1 - k) + nb * k)
    uv_b = atlas.add(2048, 1024, 512, 1024, *(Image.fromarray(np.clip(np.concatenate([q[int(n * .7):, int(n * .2):int(n * .8)]]), 0, 255).astype('u1')) for q in (cd, nd)))
    pk, pm = static(f'{SRC}/B1.glb')
    uv_p = atlas.add(2560, 1024, 512, 1024, pm['albedo'], material(pm))

    out, J, meta = [], None, {}
    curl = (1.25, 1.45, .75)
    for src, what in ((a, 'body'), (h, 'head'), (d, 'boots')):
        mesh, rig, mats, tex = src
        ids, f = find_ids(rig, avatar.BIP1)
        if J is None:
            hgt = 1.79 / np.ptp(h[0].V[:, 2])
        upright(mesh, rig, avatar.BIP1, ids, hgt * np.ptp(mesh.V[:, 2]))
        rest(rig, ids, f, (.11, -.275, -.025), (.075, -.255, .07), .045, curl)
        W, Jm = remap(mesh, rig, ids)
        V = rig.skin(mesh.V, mesh.W)
        if J is None:
            J = Jm
            o = np.array([0, 0, J[B['hips'], 2] - .005])
            for s in 'LR':  # centro do punho fechado
                w = ids['hand' + s]
                fs = [b for r_ in rig.kids[w] for b in rig.below(r_)[:3] if 'Finger0' not in rig.names[b]]
                P = np.array([rig.pos(b) for b in fs])
                meta['fist' + s] = P.mean(0) - rig.pos(w)
        V = V - o
        mm = Mesh(V, mesh.F, mesh.UV, W, mesh.M)
        mat = mm.M[mm.F[:, 0]]
        ft = W[:, [B['footL'], B['footR']]].sum(1)
        u, v = mm.UV.T
        if what == 'body':
            shoe = (v > .6) & (((u > .2) & (u < .45)) | ((u > .56) & (u < .8))) & (V[:, 1] < .2)
            m2, us = subset(mm, (mat == 0) & ~shoe[mm.F].all(1))
            V2, (u2, v2) = m2.V, m2.UV.T
            C = np.full((len(V2), 3), 1.)
            jeans = (v2 < .43) & ((u2 < .3) | (u2 > .7))
            tee = (v2 < .1) & (u2 > .29) & (u2 < .69)
            jacket = ~jeans & ~tee & (v2 < .84)
            C[jeans] = [.56, .52, .47]
            C[jacket] = [.74, .7, .64]
            C[tee] = [.42, .33, .25]
            mud = smooth(.48, .8, noise(V2 * 5, 8) * .6 + noise(V2 * 17, 9) * .4 + smooth(.5, .1, V2[:, 1]) * .3)[:, None]
            C = C * (1 - mud * .7 * np.array([.35, .5, .68]))
            out.append(dict(V=V2, N=m2.normals(), UV=uv_a(m2.UV), F=m2.F, W=m2.W, C=C, S=np.c_[np.full(len(V2), 6), np.full(len(V2), .5)]))
        elif what == 'head':
            m2, _ = subset(mm, mat == 1)
            out.append(as_part(m2, m2.W, np.ones((len(m2.V), 3)), uv_h))
            hv = V[W[:, B['head']] > .8]
            fc = dict(top=hv[:, 1].max(), z=(hv[:, 2].min() + hv[:, 2].max()) / 2, front=hv[:, 2].max(), w=np.ptp(hv[:, 0]))
        else:
            boot = (ft > .3) & (V[:, 1] < .24) & (v > .62) & (u > .2) & (u < .8)
            m2, _ = subset(mm, (mat == 0) & boot[mm.F].all(1))
            print('botas', len(m2.F), m2.UV.min(0), m2.UV.max(0), m2.V.min(0), m2.V.max(0))
            uv = m2.UV.copy()
            meta['bootuv'] = [uv[:, 0].min(), uv[:, 0].max(), uv[:, 1].min(), uv[:, 1].max()]
            uv = np.c_[(uv[:, 0] - .2) / .6, (uv[:, 1] - .7) / .3]
            out.append(as_part(m2, m2.W, np.tile([[1., .74, .52]], (len(m2.V), 1)), lambda _: uv_b(np.clip(uv, 0, .9999))))
    J = J - o
    J[:6, 0] = 0
    del meta['bootuv']
    # mochila
    P = pk.V
    print('mochila', P.min(0).round(3), P.max(0).round(3), len(pk.F))
    out.append(pack_part(pk, J, uv_p))
    hi = join(out)
    lo = join([lighter(p, n_) for p, n_ in zip(out, (1700, 700, 250, 500))])
    finish('survivor', hi, lo, atlas, J, fc, [], **meta)


def heroine():
    """Inês: fato e colete da proteção civil de um avatar, cabeça de cabelo preso de outra"""
    a = avatar.load(BOX, 'Construction_Female_01')
    h = avatar.load(BOX, 'Security_Female_01')
    atlas = Atlas(3072, 2048)
    ca, na = np.asarray(a[3]('body_color'), float).copy(), cloth_material(a[3])
    r, g, b = ca[..., 0], ca[..., 1], ca[..., 2]
    vest = (smooth(1.6, 2.4, r / (b + 20)) * smooth(120, 170, r) * smooth(1.35, 1.05, r / (g + 1)))[..., None]
    lum = (ca @ [.3, .59, .11])[..., None]
    ca = ca * (1 - vest) + lum * [1.22, .47, .1] * vest
    blue = (smooth(1.25, 1.9, b / (r + 12)) * smooth(40, 70, b))[..., None]
    ca = ca * (1 - blue) + lum * [.62, .74, 1.02] * blue
    n = ca.shape[0]
    yy, xx = np.mgrid[0:n, 0:n] / n
    dirt = smooth(.45, .75, noise(np.dstack([xx * 12, yy * 12, xx * 0]), 3) * .6 + noise(np.dstack([xx * 50, yy * 50, xx * 0]), 5) * .4)[..., None]
    ca *= 1 - dirt * [.4, .5, .6]
    uv_a = atlas.add(0, 0, 2048, 2048, ca, na)
    ch = np.asarray(h[3]('head_color'), float)
    m = ch.shape[0]
    yy, xx = np.mgrid[0:m, 0:m] / m
    # cabelo castanho-escuro, como o do irmão
    face = smooth(.2, .17, np.abs(xx - .5) - smooth(.3, .5, yy) * .3) * smooth(.17, .2, yy)
    hair = np.clip(1 - face, 0, 1) * smooth(.46, .38, yy) + (yy > .66) * (xx > .47)
    L = (ch @ [.3, .59, .11])[..., None]
    hair = np.clip(hair, 0, 1)[..., None]
    ch = ch * [.9, .86, .84] * (1 - hair) + L * [.42, .29, .2] * hair
    grime = noise(np.dstack([xx * 14, yy * 14, xx * 0]), 3) * .6 + noise(np.dstack([xx * 45, yy * 45, xx * 0]), 5) * .4
    ch *= (1 - smooth(.5, .8, grime) * .4)[..., None]
    uv_h = atlas.add(2048, 0, 1024, 1024, ch, cloth_material(h[3], 'head', .55))
    out, J, meta = [], None, {}
    for src, what in ((a, 'body'), (h, 'head')):
        mesh, rig, mats, tex = src
        print(what, mats, [int((mesh.M == i).sum()) for i in range(len(mats))])
        ids, f = find_ids(rig, avatar.BIP1)
        if J is None:
            hgt = 1.7 / np.ptp(h[0].V[:, 2])
        upright(mesh, rig, avatar.BIP1, ids, hgt * np.ptp(mesh.V[mesh.M != 2][:, 2]) if False else hgt * np.ptp(mesh.V[:, 2]))
        rest(rig, ids, f, (.105, -.275, -.025), (.07, -.255, .07), .04, (1.25, 1.45, .75))
        W, Jm = remap(mesh, rig, ids)
        V = rig.skin(mesh.V, mesh.W)
        if J is None:
            J = Jm
            o = np.array([0, 0, J[B['hips'], 2] - .005])
            for s in 'LR':
                w = ids['hand' + s]
                fs = [q for r_ in rig.kids[w] for q in rig.below(r_)[:3] if 'Finger0' not in rig.names[q]]
                meta['fist' + s] = np.array([rig.pos(q) for q in fs]).mean(0) - rig.pos(w)
            dy = 0
        else:  # as duas cabeças assentam no mesmo pescoço
            dy = J[B['head']] - Jm[B['head']]
        V = V - o + dy
        mm = Mesh(V, mesh.F, mesh.UV, W, mesh.M)
        mat = mm.M[mm.F[:, 0]]
        name = lambda k: next(i for i, q in enumerate(mats) if k in q.lower())
        m2, _ = subset(mm, mat == name(what))
        out.append(as_part(m2, m2.W, np.ones((len(m2.V), 3)), uv_a if what == 'body' else uv_h))
        if what == 'head':
            hv = V[W[:, B['head']] > .8]
            fc = dict(top=hv[:, 1].max(), z=(hv[:, 2].min() + hv[:, 2].max()) / 2, front=hv[:, 2].max(), w=np.ptp(hv[:, 0]))
    J = J - o
    J[:6, 0] = 0
    finish('ines', join(out), join([lighter(p, k) for p, k in zip(out, (2200, 900))]), atlas, J, fc, [], **meta)


def pack_part(m, J, uv):
    V = m.V * [-1, 1, -1]
    V = V - (V.min(0) + V.max(0)) / 2
    V = V * .47 / np.ptp(V[:, 1])
    first, inv = weld(V)  # as alças são ilhas soltas à frente do painel
    lab = np.arange(len(first))
    E = np.vstack([inv[m.F][:, [0, 1]], inv[m.F][:, [1, 2]]])
    while True:
        n = lab.copy()
        np.minimum.at(n, E[:, 0], lab[E[:, 1]])
        np.minimum.at(n, E[:, 1], lab[E[:, 0]])
        n = n[n]
        if (n == lab).all():
            break
        lab = n
    lab = lab[inv]
    keep = np.zeros(len(V), bool)
    big = V[lab == np.bincount(lab).argmax()]
    front = np.percentile(big[:, 2], 99)
    for l in np.unique(lab):
        k = lab == l
        keep |= k & (V[k][:, 2].max() < front + .035)
    m, _ = subset(Mesh(V, m.F, m.UV, m.W), keep[m.F].all(1))
    m = reduce(m, 4500)
    V = m.V + [0, J[B['chest'], 1] - .015, -.132 - front]
    W = np.zeros((len(V), 22))
    W[:, B['chest']] = 1
    m = Mesh(V, m.F, m.UV, W)
    return as_part(m, W, np.full((len(V), 3), .9), uv)


for n, c in CFG.items():
    if not ONLY or n in ONLY:
        infected(n, c)
if not ONLY or 'survivor' in ONLY:
    survivor()
if not ONLY or 'ines' in ONLY:
    heroine()
