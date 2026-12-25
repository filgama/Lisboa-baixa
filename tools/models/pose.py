"""Leva um esqueleto qualquer à pose de repouso do jogo e passa os pesos para os nossos 22 ossos."""
import numpy as np
from lib import *


def find_ids(rig, m):
    lr = m.get('lr', ('L', 'R'))
    ids = {k: rig.find(m[k]) if m[k] else None for k in ('hips', 'spine', 'chest', 'neck', 'head', 'jaw')}
    for s, t in zip('LR', lr):
        for k in ('arm', 'fore', 'hand', 'leg', 'shin', 'foot'):
            ids[k + s] = rig.find(m[k].format(t))
    return ids, {s: [rig.find(x.format(t)) for x in m['fingers']] for s, t in zip('LR', lr)}


def upright(mesh, rig, m, ids, height):
    P = rig.P
    orient(mesh, rig, P[rig.find(m['up'][0])] - P[rig.find(m['up'][1])], P[ids['armL']] - P[ids['armR']], height)


def rest(rig, ids, f, arm, fore, leg, curl=None):
    """braços caídos e pernas direitas; `curl` fecha a mão"""
    for s, k in (('L', 1), ('R', -1)):
        a, e, w = ids['arm' + s], ids['fore' + s], ids['hand' + s]
        d1, d2 = np.array(arm) * [k, 1, 1], np.array(fore) * [k, 1, 1]
        rig.align(a, e, d1)
        rig.align(e, w, d2)
        mid = (rig.pos(f[s][0]) + rig.pos(f[s][1])) / 2
        ax = unit(d2)
        rig.apply(w, between(unit(mid - rig.pos(w)), ax))
        for part, b in ((.5, e), (1, w)):  # palmas para dentro, indicador para a frente
            x = rig.pos(f[s][0]) - rig.pos(f[s][1])
            x = unit(x - ax * (x @ ax))
            z = unit(np.array([0, 0, 1.]) - ax * ax[2])
            rig.apply(b, axis_angle(ax, np.arctan2(np.cross(x, z) @ ax, x @ z) * part))
        if curl:
            inward = np.array([-k, 0, 0.])
            hinge = unit(np.cross(ax, inward))
            for root in rig.kids[w]:
                chain = [b for b in rig.below(root)]
                thumb = np.linalg.norm(rig.pos(root) - rig.pos(w)) < .6 * np.linalg.norm(mid - rig.pos(w))
                if thumb:
                    rig.apply(chain[0], axis_angle(hinge, .55) @ axis_angle(ax, -k * .5))
                    for b in chain[1:]:
                        rig.apply(b, axis_angle(hinge, .5))
                else:
                    for b, g in zip(chain, curl):
                        rig.apply(b, axis_angle(hinge, g))
        l, h, ft = ids['leg' + s], ids['shin' + s], ids['foot' + s]
        rig.align(l, h, [k * leg * .5, -.41, .012])
        rig.align(h, ft, [k * leg * .5, -.41, -.02])
        rig.apply(ft, rig.T[ft][:3, :3].T)


def remap(mesh, rig, ids):
    to = {ids[k]: B[k] for k in ids if ids[k] is not None}
    W = np.zeros((len(mesh.V), len(BONES)))
    for i in range(len(rig.names)):
        j = i
        while j >= 0 and j not in to:
            j = rig.parent[j]
        W[:, to.get(j, 0)] += mesh.W[:, i]
    J = np.zeros((22, 3))
    for k, i in ids.items():
        if i is not None:
            J[B[k]] = rig.pos(i)
    if ids['jaw'] is None:
        J[B['jaw']] = J[B['head']] + [0, .035, .03]
    J[:6, 0] = 0
    cy = J[B['chest'], 1]
    J[B['arm2L']] = [.2, cy + .02, -.04]
    J[B['fore2L']] = [.31, cy - .22, -.02]
    J[B['arm2R']], J[B['fore2R']] = J[B['arm2L']] * [-1, 1, 1], J[B['fore2L']] * [-1, 1, 1]
    return W, J


def fingertips(V, mesh, rig, ids):
    """ponta e direção de cada dedo, medidas na própria malha"""
    out = []
    for s in 'LR':
        w = ids['hand' + s]
        for root in rig.kids[w]:
            chain = rig.below(root)
            k = mesh.W[:, chain].sum(1) > .5
            if k.sum() < 8:
                continue
            P = V[k]
            d = unit(P.mean(0) - rig.pos(root))
            t = (P - rig.pos(root)) @ d
            end = P[t > t.max() - .012].mean(0)
            back = P[(t < t.max() - .015) & (t > t.max() - .035)]
            if len(back):
                d = unit(end - back.mean(0))
            out.append([B['hand' + s], end - d * .004, d])
    return out
