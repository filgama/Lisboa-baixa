"""Normais com arestas vivas, comum às armas e aos adereços."""
import numpy as np
from lib import *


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
