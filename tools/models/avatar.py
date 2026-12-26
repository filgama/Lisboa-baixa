"""Avatares Microsoft Rocketbox (MIT): malha, esqueleto e texturas."""
import glob, os
import numpy as np
from PIL import Image
from lib import Mesh, Rig

BIP1 = dict(hips='Bip01 Pelvis', spine='Bip01 Spine1', chest='Bip01 Spine2', neck='Bip01 Neck', head='Bip01 Head', jaw='Bip01 MJaw', arm='Bip01 {} UpperArm', fore='Bip01 {} Forearm',
            hand='Bip01 {} Hand', leg='Bip01 {} Thigh', shin='Bip01 {} Calf', foot='Bip01 {} Foot', fingers=['Bip01 {} Finger1', 'Bip01 {} Finger4'], up=('Bip01 Head', 'Bip01 Pelvis'))


def load(root, name):
    import bpy
    d = glob.glob(f'{root}/Assets/Avatars/*/{name}')[0]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=f'{d}/Export/{name}.fbx')
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    ob = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    me = ob.data
    me.calc_loop_triangles()
    names = [b.name for b in arm.data.bones]
    idx = {n: i for i, n in enumerate(names)}
    M = np.array(arm.matrix_world)
    P = np.array([(M @ np.r_[np.array(b.head_local), 1])[:3] for b in arm.data.bones])
    rig = Rig(names, [idx[b.parent.name] if b.parent else -1 for b in arm.data.bones], P)
    Mo = np.array(ob.matrix_world)
    co = np.array([v.co for v in me.vertices])
    V = (np.c_[co, np.ones(len(co))] @ Mo.T)[:, :3]
    W = np.zeros((len(V), len(names)))
    gn = {g.index: idx.get(g.name) for g in ob.vertex_groups}
    for v in me.vertices:
        for g in v.groups:
            if gn[g.group] is not None:
                W[v.index, gn[g.group]] = g.weight
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    uv = np.zeros(len(me.loops) * 2, 'f4')
    me.uv_layers[0].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    L = np.array([t.loops for t in me.loop_triangles])
    vi = np.array([l.vertex_index for l in me.loops])
    mi = np.array([me.polygons[t.polygon_index].material_index for t in me.loop_triangles])
    lm = np.zeros(len(me.loops), int)
    lm[L.ravel()] = np.repeat(mi, 3)
    key, inv = np.unique(np.c_[vi, np.round(uv * 16384), lm].astype(np.int64), axis=0, return_inverse=True)
    inv = inv.ravel()
    U = np.zeros((len(key), 2))
    U[inv] = uv
    mesh = Mesh(V[key[:, 0]], inv[L], np.c_[U[:, 0], 1 - U[:, 1]], W[key[:, 0]], key[:, 3])
    mats = [m.name for m in me.materials]

    def tex(kind):
        f = glob.glob(f'{d}/Textures/*_{kind}.tga')
        return Image.open(f[0]).convert('RGB') if f else None
    return mesh, rig, mats, tex
