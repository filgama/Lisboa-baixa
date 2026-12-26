"""Superfícies digitalizadas (Poly Haven, CC0) para `src/assets/materia/`.

    python -I materia.py <pasta das texturas> <pasta dos padrões> <saída>

As texturas são `<id>/{a,n,m}.jpg` (cor, relevo OpenGL, oclusão/rugosidade/metal). Os padrões são os
desenhos de `src/story/textures.ts` (`<superfície>_{a,h}.png`), que dão a cor média de cada superfície e,
nos azulejos, cofres e papel, o próprio desenho: a digitalização entra só como desgaste.
"""
import os
import sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageFilter

TEX, PAD, OUT = sys.argv[1:4]
N = 1024
# superfície: (digitalização, repetições no quadrado, contraste, metal fixo ou None, cor de referência)
SCAN = {
    'lioz': ('sandstone_blocks_08', 1, 1.25, None, None),
    'romano': ('medieval_blocks_03', 1, 1.0, None, None),
    'tijolo': ('brick_4', 1, 0.9, None, None),
    'estuque': ('rough_plaster_broken', 1, 0.8, None, None),
    'reboco': ('damaged_plaster', 1, 0.9, None, 'estuque'),
    'azulejoBranco': ('long_white_tiles', 1, 1.0, None, None),
    'madeira': ('brown_planks_03', 1, 0.95, 0, None),
    'soalho': ('weathered_brown_planks', 1, 1.0, 0, None),
    'movel': ('wood_table_worn', 1, 1.0, 0, 'madeira'),
    'telha': ('clay_roof_tiles_02', 1, 0.85, None, None),
    'marmore': ('marble_01', 1, 1.1, None, None),
    'ferro': ('metal_plate_02', 1, 1.1, None, None),
    'betao': ('dirty_concrete', 1, 1.0, None, None),
    'cimento': ('concrete_floor_02', 1, 1.0, None, 'betao'),
    'lodo': ('brown_mud_02', 1, 1.0, None, None),
    'pano': ('rough_linen', 3, 1.0, 0, None),
    'calcada': ('cobblestone_square', 1, 0.9, None, None),
}
# desenho português com desgaste fotográfico: (digitalização, força na cor, força no relevo, rugosidade, metal)
WEAR = {
    'azulejo': ('concrete_floor_02', 0.4, 0.15, 0.2, 0),
    'cofre': ('green_metal_rust', 0.7, 0.5, 0.36, 0.75),
    'latao': ('metal_plate_02', 0.5, 0.35, 0.34, 0.9),
    'papel': ('decrepit_wallpaper', 1.0, 0.8, 0.92, 0),
    'tacto': ('concrete_floor_02', 0.6, 0.3, 0.7, 0),
}
# para tintas lisas: relevo em RG e tom em B, projetados pelos três eixos
GRAIN = {'metal': 'green_metal_rust', 'tecido': 'rough_linen', 'madeira': 'wood_table_worn', 'massa': 'concrete_floor_02', 'couro': 'brown_leather'}


def load(path, n=N, k=1):
    im = Image.open(path).convert('RGB').resize((n // k, n // k), Image.LANCZOS)
    return np.tile(np.asarray(im, np.float32) / 255, (k, k, 1))


def fit(a, n):
    """ladrilhar com repetições que não dividem o lado certo deixa um resto: volta ao tamanho pedido"""
    if a.shape[0] == n:
        return a
    return np.asarray(Image.fromarray((a.clip(0, 1) * 255).astype(np.uint8)).resize((n, n), Image.LANCZOS), np.float32) / 255


lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)
unit = lambda v: v / np.linalg.norm(v, axis=2, keepdims=True)
lum = lambda c: (c * (0.3, 0.59, 0.11)).sum(2, keepdims=True)


def save(name, a, q, n=N):
    im = Image.fromarray((a.clip(0, 1) * 255 + 0.5).astype(np.uint8))
    if n != a.shape[0]:
        im = im.resize((n, n), Image.LANCZOS)
    im.save(os.path.join(OUT, name + '.webp'), quality=q, method=6)


def tone(a):
    """tom sem manchas largas: o que se repete a olho nu fica de fora"""
    l = lum(a)[..., 0]
    pad = np.pad(l, N // 4, mode='wrap')
    low = np.asarray(Image.fromarray((pad * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(N // 12)), np.float32) / 255
    low = low[N // 4:-N // 4, N // 4:-N // 4]
    return l / np.maximum(low * 0.75 + l.mean() * 0.25, 0.02)


def relief(h, k):
    dx, dy = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    return unit(np.dstack([dx, dy, np.ones_like(h)]))


os.makedirs(OUT, exist_ok=True)


def scan(s):
    src, k, contrast, metal, ref = SCAN[s]
    d = os.path.join(TEX, src)
    a, n, m = (fit(load(f'{d}/{x}.jpg', k=k), N) for x in 'anm')
    goal = lin(load(f'{PAD}/{ref or s}_a.png')).reshape(-1, 3).mean(0)
    c = lin(a)
    l = np.maximum(lum(c), 1e-3)
    c = c * ((l / l.mean()) ** (contrast - 1))
    c = c * (goal / c.reshape(-1, 3).mean(0))
    # o que passa do branco volta a entrar pelo tom, sem queimar
    c = c / np.maximum(1, c.max(2, keepdims=True) / 0.92)
    if metal is not None:
        m[..., 2] = metal
    save(s + '_a', srgb(c), 80)
    save(s + '_n', unit(n * 2 - 1) * 0.5 + 0.5, 82)
    save(s + '_m', m, 80, 512)


def wear(s):
    src, kc, kn, rough, metal = WEAR[s]
    d = os.path.join(TEX, src)
    a, n, m = (load(f'{d}/{x}.jpg') for x in 'anm')
    p, h = load(f'{PAD}/{s}_a.png'), load(f'{PAD}/{s}_h.png')[..., 0]
    t = tone(a)[..., None]
    c = lin(p) * (np.clip(t, 0.3, 1.7) ** kc)
    b, g = relief(h, 1.6), unit(n * 2 - 1)
    q = unit(np.dstack([b[..., :2] + g[..., :2] * kn, b[..., 2:]]))
    r = m[..., 1:2]
    orm = np.dstack([m[..., :1], np.clip(rough + (r - r.mean()) * 0.9 + (1 - np.clip(h, 0.2, 0.7) / 0.7)[..., None] * 0.3, 0.06, 1), np.full_like(t, metal)])
    save(s + '_a', srgb(c), 82)
    save(s + '_n', q * 0.5 + 0.5, 84)
    save(s + '_m', orm, 80, 512)


def grain(g):
    src = GRAIN[g]
    a, n = (load(f'{TEX}/{src}/{x}.jpg') for x in 'an')
    save('grao_' + g, np.dstack([n[..., 0], n[..., 1], np.clip(tone(a) * 0.5, 0, 1)]), 86)


with Pool(4) as p:
    for f, l in ((scan, SCAN), (wear, WEAR), (grain, GRAIN)):
        p.map(f, l, 1)
