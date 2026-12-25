#!/usr/bin/env python3
"""Gera public/baixa.json a partir de dados abertos.

Fontes: OpenStreetMap (edifícios, ruas, comércio), OrtoSat2023 da DGT (cor dos
telhados) e Terrain Tiles/AWS (relevo).
Uso: pip install shapely numpy pillow && python tools/build_data.py [--cache pasta]
Eixos de saída: x = este, z = sul, em metros; origem em ORIGIN.
"""
import argparse, concurrent.futures as cf, json, math, pathlib, statistics, urllib.request
import numpy as np
from PIL import Image
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import linemerge, nearest_points, polygonize, split, unary_union

ROOT = pathlib.Path(__file__).resolve().parent.parent
ORIGIN = (38.7110, -9.1370)
W, S_, E_, N = -9.1440, 38.7050, -9.1310, 38.7170
KX, KY = 111320 * math.cos(math.radians(ORIGIN[0])), 111010
OB = (-9.1440, 38.7050, -9.1310, 38.7170)      # caixa do ortofoto
OW, OH = 1560, 1846
AX = (0.348, 0.937)                             # eixo da Rua Augusta (x, z), para sul
xz = lambda lon, lat: ((lon - ORIGIN[1]) * KX, -(lat - ORIGIN[0]) * KY)
r2 = lambda v: round(float(v), 2)

ap = argparse.ArgumentParser()
ap.add_argument('--cache', default=str(ROOT / '.cache'))
C = pathlib.Path(ap.parse_args().cache); C.mkdir(parents=True, exist_ok=True)


def get(name, url):
    f = C / name
    if not f.exists():
        q = urllib.request.Request(url, headers={'User-Agent': 'baixa3d-build', 'Accept': '*/*'})
        f.write_bytes(urllib.request.urlopen(q, timeout=60).read())
    return f


# ---------- descarregar ----------
mx, my = (W + E_) / 2, (S_ + N) / 2
quads = [(W, S_, mx, my), (mx, S_, E_, my), (W, my, mx, N), (mx, my, E_, N)]
jobs = {f'q{i}.json': 'https://api.openstreetmap.org/api/0.6/map.json?bbox=%f,%f,%f,%f' % q for i, q in enumerate(quads)}
tiles = [(x, y) for x in range(15551, 15554) for y in range(12552, 12559)]
for x, y in tiles:
    jobs[f't{x}-{y}.png'] = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/15/{x}/{y}.png'
jobs['orto.jpg'] = ('https://ortos.dgterritorio.gov.pt/wms/ortosat2023?service=WMS&version=1.1.1&request=GetMap'
                    '&layers=ortoSat2023-CorVerdadeira&styles=&srs=EPSG:4326&format=image/jpeg'
                    f'&bbox={",".join(map(str, OB))}&width={OW}&height={OH}')
with cf.ThreadPoolExecutor(6) as ex:
    F = dict(zip(jobs, ex.map(lambda kv: get(*kv), jobs.items())))

EL = {}
for i in range(4):
    for e in json.loads(F[f'q{i}.json'].read_text())['elements']:
        EL[e['type'], e['id']] = e
T = lambda e: e.get('tags', {})
nodes = {k[1]: xz(e['lon'], e['lat']) for k, e in EL.items() if k[0] == 'node'}
ways = [e for k, e in EL.items() if k[0] == 'way']
line = lambda w: [nodes[n] for n in w['nodes'] if n in nodes]


# ---------- relevo ----------
mos = np.zeros((7 * 256, 3 * 256))
for x, y in tiles:
    a = np.asarray(Image.open(F[f't{x}-{y}.png']).convert('RGB'), float)
    mos[(y - 12552) * 256:(y - 12551) * 256, (x - 15551) * 256:(x - 15550) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
k = np.exp(-np.arange(-24, 25) ** 2 / (2 * 7.0 ** 2)); k /= k.sum()
for ax in (0, 1):
    mos = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 24, 'edge'), k, 'valid'), ax, mos)


def ground(x, z):
    """O modelo global inclui telhados: desconta-se uma altura típica e, no vale, usa-se um plano suave."""
    lon, lat = x / KX + ORIGIN[1], -z / KY + ORIGIN[0]
    n = 2 ** 15
    px = ((lon + 180) / 360 * n - 15551) * 256
    py = ((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n - 12552) * 256
    e = mos[min(max(int(py), 0), 1791), min(max(int(px), 0), 767)] - 14
    s, u = x * AX[0] + z * AX[1], x * AX[1] - z * AX[0] + 84
    plane = max(3.4, 4.6 + (267 - s) * 0.0064)
    d = max(-112 - u, u - 150, 0)
    t = min(d / 70, 1); t = t * t * (3 - 2 * t)
    return plane * (1 - t) + max(plane, e) * t


GX0, GZ0, GS, GNX, GNZ = -620, -680, 10, 117, 136
grid = [[round(ground(GX0 + i * GS, GZ0 + j * GS), 2) for i in range(GNX)] for j in range(GNZ)]

# ---------- edifícios ----------
REPLACED = {41683195, 663318739, 663311597, 115238861, 1046307664, 1046307665, 1046307666, 1046307667}      # modelos próprios em src/baixa/landmarks.js
raw = []


def add(poly, e):
    if not poly.is_valid:
        poly = poly.buffer(0)
    for p in getattr(poly, 'geoms', [poly]):
        if p.geom_type == 'Polygon' and p.area > .3:
            raw.append((p, T(e), e['id']))


for w in ways:
    t = T(w)
    if ('building' in t or 'building:part' in t) and w['id'] not in REPLACED and t.get('location') != 'underground':
        l = line(w)
        if len(l) > 3 and w['nodes'][0] == w['nodes'][-1]:
            add(Polygon(l), w)
for k, e in EL.items():
    if k[0] == 'relation' and 'building' in T(e):
        rings = {'outer': [], 'inner': []}
        for m in e['members']:
            w = EL.get(('way', m['ref'])) if m['type'] == 'way' else None
            if w and len(line(w)) > 1:
                rings['inner' if m['role'] == 'inner' else 'outer'].append(LineString(line(w)))
        o = unary_union(list(polygonize(unary_union(rings['outer'])))) if rings['outer'] else None
        if o and not o.is_empty:
            inn = list(polygonize(unary_union(rings['inner']))) if rings['inner'] else []
            add(o.difference(unary_union(inn)) if inn else o, e)

pillars = [p for p, t, i in raw if p.area < 4]
raw = [r for r in raw if r[0].area >= 9]
# partes contidas noutro edifício já desenhado: ficam só as que não se sobrepõem
raw.sort(key=lambda r: ('building' not in r[1], -r[0].area))
kept, tree_src = [], []
for p, t, i in raw:
    if any(q.intersects(p) and q.intersection(p).area > .35 * p.area for q in tree_src if q.distance(p) == 0):
        continue
    kept.append((p, t, i)); tree_src.append(p)
print('edifícios', len(kept), 'pilares', len(pillars))


def num(v):
    try:
        return float(str(v).split(';')[0].replace('m', '').strip())
    except ValueError:
        return None


known = [(p.centroid, num(t.get('building:levels'))) for p, t, _ in kept if num(t.get('building:levels'))]
kt = STRtree([c for c, _ in known])
FL_BAIXA = [4.7, 3.9, 3.6, 3.3, 2.8]


def dims(p, t):
    c = p.centroid
    s, u = c.x * AX[0] + c.y * AX[1], c.x * AX[1] - c.y * AX[0] + 84
    core = -150 < u < 200 and -420 < s < 420
    lv = num(t.get('building:levels'))
    est = lv is None
    if est:
        near = [known[i][1] for i in kt.query(c.buffer(45))]
        lv = statistics.median(near) if near else (5 if core else 3)
        if p.area < 40: lv = min(lv, 2)
    lv = int(max(1, min(round(lv), 9)))
    fl = [FL_BAIXA[min(i, 4)] if core else (3.6 if i == 0 else 3.1) for i in range(lv)]
    h = num(t.get('height'))
    if h and h > 24 and not num(t.get('building:levels')): fl = [h / max(1, round(h / 4))] * max(1, round(h / 4))
    return core, est, fl


orto = Image.open(F['orto.jpg']).convert('RGB')


def roof(p):
    out = []
    a, b, c, d = p.bounds
    for x in np.linspace(a, c, 9):
        for z in np.linspace(b, d, 9):
            if p.contains(Point(x, z)):
                lon, lat = x / KX + ORIGIN[1], -z / KY + ORIGIN[0]
                px, py = (lon - OB[0]) / (OB[2] - OB[0]) * OW, (OB[3] - lat) / (OB[3] - OB[1]) * OH
                if 0 <= px < OW and 0 <= py < OH: out.append(orto.getpixel((int(px), int(py))))
    return [int(v) for v in np.median(out, 0)] if out else [165, 100, 75]


polys = [k[0] for k in kept]
D = [dims(p, t) for p, t, _ in kept]
bt = STRtree(polys)
HW = {'pedestrian', 'residential', 'primary', 'secondary', 'tertiary', 'service', 'living_street', 'footway', 'steps', 'path',
      'primary_link', 'tertiary_link'}
roads = [(LineString(line(w)), T(w)) for w in ways if T(w).get('highway') in HW and len(line(w)) > 1
         and T(w).get('tunnel') not in ('yes', 'building_passage') and T(w).get('indoor') != 'yes' and num(T(w).get('layer', 0)) in (0, 1, None)]
rt = STRtree([r[0] for r in roads])


def classify(i, px, pz, nx, nz):
    a = Point(px + nx * .45, pz + nz * .45)
    for j in bt.query(a):
        if j != i and polys[j].contains(a): return ('p', int(j))
    probe = LineString([(px + nx * .45, pz + nz * .45), (px + nx * 3.2, pz + nz * 3.2)])
    if any(polys[j].intersects(probe) for j in bt.query(probe)): return ('c', -1)
    for j in rt.query(a.buffer(26)):
        q = nearest_points(roads[j][0], a)[0]
        if q.distance(a) > 26: continue
        see = LineString([a, q])
        if not any(polys[m].intersection(see).length > .3 for m in bt.query(see)): return ('s', -1)
    return ('c', -1)


def runs(i, ring):
    """Divide cada parede em troços: s = rua, c = saguão/traseira, p = empena partilhada."""
    out = []
    for (ax_, az), (bx, bz) in zip(ring, ring[1:]):
        L = math.hypot(bx - ax_, bz - az)
        if L < .25: continue
        dx, dz = (bx - ax_) / L, (bz - az) / L
        nx, nz = dz, -dx                         # exterior, para anel anti-horário em (x, z)
        n = max(1, round(L / 1.25))
        cl = [classify(i, ax_ + dx * L * (m + .5) / n, az + dz * L * (m + .5) / n, nx, nz) for m in range(n)]
        for m in range(1, n - 1):
            if cl[m] != cl[m - 1] and cl[m - 1] == cl[m + 1]: cl[m] = cl[m - 1]
        st = 0
        for m in range(1, n + 1):
            if m == n or cl[m] != cl[st]:
                k_, j = cl[st]
                a, b = st / n * L, m / n * L
                rec = [r2(ax_ + dx * a), r2(az + dz * a), r2(ax_ + dx * b), r2(az + dz * b), 'scp'.index(k_)]
                if k_ == 'p': rec.append(j)
                out.append(rec); st = m
    return out


def slopes(p):
    """Águas do telhado em plantas com reentrâncias ou pátios: recua o contorno e sobe a parte recuada."""
    for d in (7, 6, 5, 4.2, 3.4, 2.7, 2, 1.4, .9):
        q = p.buffer(-d, join_style=2, mitre_limit=2)
        if not q.is_empty and q.area > .02 * p.area: break
    else:
        return None
    rise, edge = d * .58, p.boundary
    out = []
    for part, flat in ((p.difference(q), False), (q, True)):
        for g in getattr(part, 'geoms', [part]):
            if g.geom_type != 'Polygon' or g.area < .2: continue
            g = orient(g, 1)
            out.append([[r2(v) for x, z in list(r.coords)[:-1] for v in (x, z, rise if flat or edge.distance(Point(x, z)) > .1 else 0)]
                        for r in (g.exterior, *g.interiors)])
    return out


B, simp = [], [orient(p.simplify(.18), 1) for p in polys]
base = []
for p in simp:
    base.append(min(ground(x, z) for x, z in p.exterior.coords))
tops = [base[i] + sum(D[i][2]) for i in range(len(simp))]
for i, p in enumerate(simp):
    R = runs(i, list(p.exterior.coords))
    for h in p.interiors: R += runs(i, list(h.coords))
    walls = []
    for w in R:
        if w[4] == 2:
            top = tops[w[5]]
            if top >= tops[i] - .3: continue
            w = w[:5] + [r2(top - base[i])]
        walls.append(w)
    t = kept[i][1]
    ring = lambda q: [r2(v) for c in list(q.coords)[:-1] for v in c]
    o = dict(id=kept[i][2], p=ring(p.exterior), y=r2(base[i]), f=[round(v, 1) for v in D[i][2]], w=walls, r=roof(p))
    if p.interiors: o['h'] = [ring(q) for q in p.interiors]
    if p.interiors or p.area / p.convex_hull.area <= .9:
        s = slopes(p)
        if s: o['s'] = s
    if D[i][0]: o['core'] = 1
    if D[i][1]: o['est'] = 1
    if t.get('name'): o['n'] = t['name']
    if t.get('building') in ('church', 'cathedral', 'theatre', 'train_station') or t.get('historic') in ('church',): o['k'] = t.get('building')
    B.append(o)

# ---------- ruas, árvores, candeeiros, comércio ----------
WID = dict(primary=11, secondary=9, tertiary=7.5, residential=6, service=4, living_street=5, pedestrian=0, footway=0, steps=0, path=0,
           primary_link=7, tertiary_link=6)
RD = [dict(k=t['highway'], w=num(t.get('width')) or WID[t['highway']], n=t.get('name', ''),
           p=[r2(v) for c in l.simplify(.15).coords for v in c]) for l, t in roads]
area = lambda f: [[r2(v) for c in Polygon(line(w)).simplify(.3).exterior.coords for v in c] for w in ways
                  if f(T(w)) and len(line(w)) > 3 and w['nodes'][0] == w['nodes'][-1]]
grass = area(lambda t: t.get('landuse') == 'grass' or t.get('leisure') in ('garden', 'park') or t.get('natural') in ('scrub', 'wood'))
squares = [dict(n=T(w).get('name', ''), p=[r2(v) for c in line(w) for v in c]) for w in ways if T(w).get('place') == 'square' and len(line(w)) > 3]
coast = linemerge([LineString(line(w)) for w in ways if T(w).get('natural') == 'coastline' and len(line(w)) > 1])
land = [g for g in split(box(GX0, GZ0, GX0 + GS * (GNX - 1), GZ0 + GS * (GNZ - 1)), coast).geoms if g.contains(Point(0, 0))][0]
land = [r2(v) for c in land.exterior.simplify(.1).coords for v in c]
trams = linemerge([LineString(line(w)) for w in ways if T(w).get('railway') == 'tram' and len(line(w)) > 1])
bb = box(GX0, GZ0, GX0 + GS * (GNX - 1), GZ0 + GS * (GNZ - 1))
trams = linemerge([g for t in getattr(trams, 'geoms', [trams]) for g in getattr(t.intersection(bb), 'geoms', [t.intersection(bb)]) if g.geom_type == 'LineString' and not g.is_empty])
trams = [[r2(v) for c in g.simplify(.05).coords for v in c] for g in getattr(trams, 'geoms', [trams])]
trees, lamps, shops, tables, fountains = [], [], [], [], []
allb = unary_union(polys)
SK = ('shop', 'amenity', 'tourism', 'office')
AM = {'restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'ice_cream', 'pharmacy', 'bank', 'theatre', 'nightclub', 'post_office'}
street = [(LineString([w[:2], w[2:4]]), i, w) for i, b in enumerate(B) for w in b['w'] if w[4] == 0 and math.dist(w[:2], w[2:4]) > 2]
st_ = STRtree([s[0] for s in street])
for (ty, i), e in EL.items():
    t = T(e)
    if ty != 'node' or not t: continue
    x, z = nodes[i]
    if t.get('natural') == 'tree' and not allb.contains(Point(x, z)): trees.append([r2(x), r2(z)])
    if t.get('highway') == 'street_lamp': lamps.append([r2(x), r2(z)])
    if t.get('amenity') == 'fountain': fountains.append([r2(x), r2(z), t.get('name', '')])
    name = t.get('name')
    kind = t.get('shop') or (t.get('amenity') if t.get('amenity') in AM else None) or (t.get('tourism') if t.get('tourism') in ('hotel', 'museum', 'guest_house', 'hostel') else None)
    if name and kind and len(name) < 34:
        p = Point(x, z); s = street[int(st_.nearest(p))]
        if s[0].distance(p) < 11 and B[s[1]].get('core'):
            a = s[0].project(p); q = s[0].interpolate(a); L = s[0].length
            shops.append([s[1], B[s[1]]['w'].index(s[2]), r2(a), name, kind])
            if t.get('outdoor_seating') == 'yes':
                nx, nz = (s[2][3] - s[2][1]) / L, -(s[2][2] - s[2][0]) / L
                tables.append([r2(q.x + nx * 4), r2(q.y + nz * 4), r2(math.atan2(nx, nz))])

out = dict(meta=dict(origem=ORIGIN, osm='© Colaboradores do OpenStreetMap (ODbL)', orto='OrtoSat2023, DGT', relevo='Terrain Tiles (AWS Open Data)'),
           grid=dict(x=GX0, z=GZ0, s=GS, nx=GNX, nz=GNZ, h=[v for r in grid for v in r]),
           buildings=B, roads=RD, squares=squares, grass=grass, land=land, trams=trams, trees=trees, lamps=lamps, shops=shops,
           tables=tables, fountains=fountains, pillars=[[r2(p.centroid.x), r2(p.centroid.y)] for p in pillars])
f = ROOT / 'public/baixa.json'
f.write_text('{\n' + ',\n'.join(json.dumps(k) + ':' + ('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in v) + '\n]'
             if isinstance(v, list) else json.dumps(v, ensure_ascii=False, separators=(',', ':'))) for k, v in out.items()) + '\n}\n')
print(f, f.stat().st_size // 1024, 'KB', {k: len(v) for k, v in out.items() if isinstance(v, list)},
      'paredes', [sum(w[4] == q for b in B for w in b['w']) for q in range(3)], 'pisos estimados', sum('est' in b for b in B))
