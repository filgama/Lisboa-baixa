"""Transeuntes do passeio: corpos Rocketbox (MIT) reduzidos, com um ciclo de passo guardado em posições por fotograma.
uso: gente.py <pasta Adults> <saída> [--ver ficheiro]   →  gente.bin + gente.webp (e `--ver` desenha o ciclo)"""
import glob
import json
import struct
import sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

SRC, OUT = sys.argv[1:3]
WHO = ['Female_Adult_03', 'Male_Adult_07', 'Female_Adult_01', 'Male_Adult_09', 'Female_Adult_05', 'Male_Adult_11', 'Male_Adult_02', 'Female_Adult_08', 'Male_Adult_12', 'Female_Adult_11', 'Male_Adult_16', 'Male_Adult_05']
ROWS, STILL = 6, 2  # duas poses paradas depois do ciclo: à conversa e a olhar para o telemóvel
FRAMES, CW, CH, COLS = 16, 384, 256, 4
Z2Y = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]])
FACES = int(next((a[8:] for a in sys.argv if a.startswith('--faces=')), 2000))


def bump(p, c, w):
    d = (p - c + np.pi) % (2 * np.pi) - np.pi
    return np.exp(-(d / w) ** 2)


def leg(p):
    """ângulos da coxa, joelho e pé para a fase `p` (0 = calcanhar a pousar)"""
    p %= 2 * np.pi
    th = .40 * np.cos(p) + .05 - .05 * bump(p, np.pi * .95, .7) + .10 * bump(p, np.pi * 1.65, .7)
    kn = .06 + .20 * bump(p, .75, .5) + 1.02 * bump(p, np.pi * 1.38, .78)
    ft = .26 * bump(p, 0, .34) - .62 * bump(p, np.pi * 1.10, .55) - .12 * bump(p, np.pi * 1.5, .5)
    return th, kn, ft


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=f'{SRC}/{name}/Export/{name}.fbx')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    if arm.animation_data:
        arm.animation_data.action = None
    for b in arm.pose.bones:
        b.matrix_basis = Matrix()
    body = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
    me = body.data
    print(name, len(me.polygons), [m.name for m in me.materials], flush=True)
    kind = [0 if 'body' in m.name.lower() else 1 if 'head' in m.name.lower() else 2 for m in me.materials]
    uv = me.uv_layers.active.data
    for p in me.polygons:  # atlas: corpo à esquerda, cabeça em cima, pestanas e cabelo solto em baixo
        k = kind[p.material_index]
        for l in p.loop_indices:
            u, v = uv[l].uv; u, v = min(max(u % 1 if not 0 <= u <= 1 else u, .004), .996), min(max(v % 1 if not 0 <= v <= 1 else v, .004), .996)
            uv[l].uv = [(u * 256 / CW, v), ((256 + u * 128) / CW, .5 + v / 2), ((256 + u * 128) / CW, v / 2)][k]
    m = body.modifiers.new('red', 'DECIMATE'); m.ratio = min(1, FACES / len(me.polygons)); m.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = body; body.select_set(True)
    while body.modifiers[0].name != 'red':
        bpy.ops.object.modifier_move_up(modifier='red')
    bpy.ops.object.modifier_apply(modifier='red')
    return arm, body


def pose(arm, p):
    P = arm.pose.bones
    for b in P:
        b.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    inv = arm.matrix_world.to_3x3().normalized().inverted()

    def turn(a, q):
        A = P['Bip01 ' + a]; T = Matrix.Translation(A.head); A.matrix = T @ q.to_matrix().to_4x4() @ T.inverted() @ A.matrix; bpy.context.view_layer.update()

    def aim(a, b, d):
        turn(a, (P['Bip01 ' + b].head - P['Bip01 ' + a].head).normalized().rotation_difference(inv @ Vector((d[0], -d[2], d[1])).normalized()))

    X, Z = inv @ Vector((1, 0, 0)), inv @ Vector((0, 0, 1))
    from mathutils import Quaternion as Q
    if p < 0:  # parado: peso numa perna, braços caídos ou o telemóvel à frente do peito
        tel = p < -1.5
        turn('Pelvis', Q(Z, .06)); turn('Neck', Q(X, .42 if tel else .02))
        for s, side in ((1, 'L'), (-1, 'R')):
            f = .10 if s > 0 else -.02
            aim(f'{side} Thigh', f'{side} Calf', (s * .06, -1, f)); aim(f'{side} Calf', f'{side} Foot', (s * .02, -1, -f * 1.2))
            aim(f'{side} UpperArm', f'{side} Forearm', (s * (.10 if tel else .16), -1, .22 if tel else -.06))
            up = tel and s < 0
            aim(f'{side} Forearm', f'{side} Hand', (.45 * -s, .28, .85) if up or (not tel and s > 0 and p < -.5 and False) else (s * .03, -1, .24))
        return
    tw = np.cos(p)
    turn('Pelvis', Q(Z, -.09 * tw)); turn('Spine1', Q(Z, .17 * tw)); turn('Spine2', Q(X, .03)); turn('Neck', Q(Z, -.08 * tw))
    for s, side, ph in ((1, 'L', p), (-1, 'R', p + np.pi)):
        th, kn, ft = leg(ph)
        rest = P[f'Bip01 {side} Toe0'].head - P[f'Bip01 {side} Foot'].head
        rest = arm.matrix_world.to_3x3().normalized() @ rest; r = np.array([rest.x, rest.z, -rest.y])
        aim(f'{side} Thigh', f'{side} Calf', (s * .035, -np.cos(th), np.sin(th)))
        aim(f'{side} Calf', f'{side} Foot', (-s * .01, -np.cos(th - kn), np.sin(th - kn)))
        c, d = np.cos(ft), np.sin(ft); aim(f'{side} Foot', f'{side} Toe0', (r[0], r[1] * c + r[2] * d, r[2] * c - r[1] * d))
        sw = -.36 * np.cos(ph + .12)
        aim(f'{side} UpperArm', f'{side} Forearm', (s * .17, -np.cos(sw), np.sin(sw)))
        bd = sw + .26 + .20 * max(0, np.sin(sw) / .36)
        aim(f'{side} Forearm', f'{side} Hand', (s * .05, -np.cos(bd), np.sin(bd)))


def grab(arm, body):
    e = body.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh()
    n = len(me.vertices); v = np.empty(n * 3, 'f4'); me.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3) @ np.array(body.matrix_world.to_3x3()).T + np.array(body.matrix_world.translation)
    me.calc_loop_triangles()
    return v @ Z2Y.T, me


def tint(im, seed):
    """segunda roupa: roda a cor do que não é pele"""
    a = np.asarray(im.convert('RGB'), 'f4') / 255; hsv = np.asarray(im.convert('RGB').convert('HSV'), 'f4') / 255
    g = np.random.default_rng(seed); skin = np.clip(1 - np.abs(hsv[..., 0] - .055) / .05, 0, 1) * (hsv[..., 1] > .2) * (hsv[..., 1] < .72) * (hsv[..., 2] > .3)
    L = a @ [.3, .59, .11]; to = np.array([[.62, .52, .42], [.75, .78, .82], [.34, .42, .36], [.62, .26, .22], [.86, .82, .74], [.30, .36, .52]])[seed % 6]
    c = L[..., None] * to * g.uniform(1.5, 2.1); w = np.clip(skin * 1.6, 0, 1)[..., None]
    return Image.fromarray((np.clip(a * w + c * (1 - w), 0, 1) * 255).astype('u1'))


blob, head, at, atlas, show = [], [], 0, Image.new('RGBA', (CW * COLS, CH * ROWS), (90, 80, 70, 255)), []
for i, name in enumerate(WHO):
    arm, body = load(name)
    pose(arm, 0); v0, me = grab(arm, body)
    uv = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    tl = np.array([t.loops[:] for t in me.loop_triangles]); tv = np.array([t.vertices[:] for t in me.loop_triangles])
    key = np.c_[tv.reshape(-1), np.round(uv[tl.reshape(-1)] * 4096).astype(int)]
    u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    src, UV, F = u[:, 0], uv[tl.reshape(-1)][first], inv.reshape(-1, 3)
    fr = []
    for f in range(FRAMES):
        pose(arm, f / FRAMES * 2 * np.pi); v, _ = grab(arm, body); v = v[src]; v[:, 1] -= v[:, 1].min(); fr.append(v)
    for q in range(STILL):
        pose(arm, -1. - q); v, _ = grab(arm, body); v = v[src]; v[:, 1] -= v[:, 1].min(); fr.append(v)
    V = np.array(fr); V[:, :, 0] -= V[:, :, 0].mean(); V[:, :, 2] -= V[0, :, 2].mean()
    lo, hi = V.min((0, 1)), V.max((0, 1))
    data = [np.round((V - lo) / (hi - lo) * 65535).astype('<u2'), np.round(np.clip(UV, 0, 1) * 65535).astype('<u2'), F.astype('<u2')]
    off = []
    for d in data:
        b = d.tobytes(); b += b'\0' * (-len(b) % 4); off.append(at); blob.append(b); at += len(b)
    head.append(dict(name=name, n=len(src), i=F.size, lo=lo.round(4).tolist(), s=(hi - lo).round(4).tolist(), pos=off[0], uv=off[1], idx=off[2]))
    print(name, len(src), len(F), V[0].min(0).round(2), V[0].max(0).round(2), flush=True)
    T = {k: glob.glob(f'{SRC}/{name}/Textures/*_{k}_color.tga') for k in ('body', 'head', 'opacity')}
    for w in range(2):
        cx, cy = (i * 2 + w) % COLS * CW, (i * 2 + w) // COLS * CH
        b = Image.open(T['body'][0]).convert('RGB').resize((256, 256), Image.LANCZOS)
        atlas.paste(tint(b, i) if w else b, (cx, cy)); atlas.paste(Image.open(T['head'][0]).convert('RGB').resize((128, 128), Image.LANCZOS), (cx + 256, cy))
        if T['opacity']:
            o = Image.open(T['opacity'][0]).convert('RGBA').resize((128, 128), Image.LANCZOS); atlas.paste(o, (cx + 256, cy + 128))
    show.append((V, UV, F))
h = json.dumps(dict(frames=FRAMES, still=STILL, rows=ROWS, parts=head)).encode(); h += b' ' * (-len(h) % 4)
open(f'{OUT}/gente.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blob))
atlas.save(f'{OUT}/gente.webp', quality=82, method=6)
