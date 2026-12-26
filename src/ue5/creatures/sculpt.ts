/**
 * Escultor procedural: um campo de distâncias (cones, elipsoides e caixas fundidos entre si)
 * é convertido numa malha contínua por "surface nets", com cor, oclusão e pesos de esqueleto
 * calculados por vértice. Peças finas (pétalas, espinhos, dentes, cabelo) juntam-se por cima.
 */
import * as THREE from 'three';

export type V3 = [number, number, number];

export interface Prim {
  t: 'cone' | 'ell' | 'box';
  a: V3;
  /** segundo ponto (cone) ou rotação XYZ em radianos (ell, box) */
  b?: V3;
  /** raio inicial/final (cone), semieixos (ell, box) */
  r: number | V3;
  r2?: number;
  /** raio de arredondamento (box) */
  round?: number;
  /** suavidade da fusão com o que vem antes */
  k?: number;
  bone: number;
  /** cava em vez de somar */
  sub?: boolean;
  /** marca livre, lida pela pintura */
  tag?: number;
}

export interface Surf {
  r: number;
  g: number;
  b: number;
  /** 0 pele, 1 fungo, 2 tecido, 3 liso */
  mat: number;
  rough: number;
}

export interface Layer {
  prims: Prim[];
  /** deslocamento da superfície, em metros (positivo = para fora) */
  disp?: (x: number, y: number, z: number) => number;
  dispMax?: number;
  /** corte: a camada só existe onde isto é negativo */
  cut?: (x: number, y: number, z: number) => number;
  paint: (x: number, y: number, z: number, n: V3, ao: number, tag: number, out: Surf) => void;
}

// ───────── ruído ─────────
const PERM = new Uint8Array(512);
{
  let s = 1234567;
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const j = (s >>> 8) % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}
/** ruído de valor 3D, 0..1 */
export function noise(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const X = xi & 255, Y = yi & 255, Z = zi & 255;
  const h = (a: number, b: number, c: number) => PERM[(PERM[(PERM[(X + a) & 255] + Y + b) & 255] + Z + c) & 255];
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return (
    l(
      l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v),
      l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v),
      w
    ) / 255
  );
}
/** cristas finas (veias, rugas), 0..1 */
export function ridge(x: number, y: number, z: number): number {
  const n = 1 - Math.abs(noise(x, y, z) * 2 - 1);
  return n * n * n;
}
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────── campo ─────────
interface P2 extends Prim {
  inv?: Float64Array;
  len2: number;
}

function compile(p: Prim): P2 {
  const o: P2 = { ...p, len2: 0 };
  if (p.t === 'cone') {
    const b = p.b ?? p.a;
    o.b = b;
    o.r2 = p.r2 ?? (p.r as number);
    o.len2 = (b[0] - p.a[0]) ** 2 + (b[1] - p.a[1]) ** 2 + (b[2] - p.a[2]) ** 2;
  } else if (p.b && (p.b[0] || p.b[1] || p.b[2])) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...p.b)).transpose().elements;
    o.inv = Float64Array.from([m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]);
  }
  return o;
}

function dist(p: P2, x: number, y: number, z: number): number {
  let dx = x - p.a[0], dy = y - p.a[1], dz = z - p.a[2];
  if (p.t === 'cone') {
    const b = p.b as V3;
    const ex = b[0] - p.a[0], ey = b[1] - p.a[1], ez = b[2] - p.a[2];
    const t = p.len2 > 0 ? Math.min(1, Math.max(0, (dx * ex + dy * ey + dz * ez) / p.len2)) : 0;
    dx -= ex * t;
    dy -= ey * t;
    dz -= ez * t;
    const r = p.r as number;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r + ((p.r2 as number) - r) * t);
  }
  if (p.inv) {
    const m = p.inv;
    const ax = m[0] * dx + m[1] * dy + m[2] * dz;
    const ay = m[3] * dx + m[4] * dy + m[5] * dz;
    dz = m[6] * dx + m[7] * dy + m[8] * dz;
    dx = ax;
    dy = ay;
  }
  const r = p.r as V3;
  if (p.t === 'ell') {
    const k0 = Math.sqrt((dx / r[0]) ** 2 + (dy / r[1]) ** 2 + (dz / r[2]) ** 2);
    const k1 = Math.sqrt((dx / (r[0] * r[0])) ** 2 + (dy / (r[1] * r[1])) ** 2 + (dz / (r[2] * r[2])) ** 2);
    return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
  }
  const q = p.round ?? 0.01;
  const ax = Math.abs(dx) - r[0] + q, ay = Math.abs(dy) - r[1] + q, az = Math.abs(dz) - r[2] + q;
  return (
    Math.sqrt(Math.max(ax, 0) ** 2 + Math.max(ay, 0) ** 2 + Math.max(az, 0) ** 2) +
    Math.min(0, Math.max(ax, ay, az)) -
    q
  );
}

interface L2 extends Layer {
  p: P2[];
}

/** malha feita fora do jogo sobre a qual se esculpe */
export interface Base { pos: Float32Array; nor: Float32Array; uv: Float32Array; col: Float32Array; srf: Float32Array; si: Uint8Array; sw: Float32Array; idx: ArrayLike<number> }

export class Sculpture {
  private layers: L2[];
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  readonly srf: number[] = [];
  readonly si: number[] = [];
  readonly sw: number[] = [];
  readonly idx: number[] = [];

  constructor(layers: Layer[], private readonly base?: Base) {
    this.layers = layers.map((l) => ({ ...l, p: l.prims.map(compile) }));
    if (!base) return;
    for (const k of ['pos', 'nor', 'col', 'srf', 'si', 'sw', 'idx'] as const) for (let i = 0; i < base[k].length; i++) this[k].push(base[k][i]);
  }

  /** primeira superfície da malha de base entre dois pontos (ou o vértice mais próximo do fim, se falhar) */
  private stickMesh(b: Base, from: V3, to: V3): { p: V3; n: V3; bone: number } {
    const d: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], P = b.pos, I = b.idx;
    let best = 1.15, tri = -1, bu = 0, bv = 0;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, e = I[i + 1] * 3, f = I[i + 2] * 3;
      const e1x = P[e] - P[a], e1y = P[e + 1] - P[a + 1], e1z = P[e + 2] - P[a + 2], e2x = P[f] - P[a], e2y = P[f + 1] - P[a + 1], e2z = P[f + 2] - P[a + 2];
      const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const sx = from[0] - P[a], sy = from[1] - P[a + 1], sz = from[2] - P[a + 2], u = (sx * px + sy * py + sz * pz) / det;
      if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
      if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (t > 0 && t < best) { best = t; tri = i; bu = u; bv = v; }
    }
    let ids: Array<[number, number]>;
    if (tri >= 0) ids = [[I[tri], 1 - bu - bv], [I[tri + 1], bu], [I[tri + 2], bv]];
    else {
      let m = 1e9, k = 0;
      const c: V3 = [from[0] + d[0] * 0.6, from[1] + d[1] * 0.6, from[2] + d[2] * 0.6];
      for (let i = 0; i < P.length; i += 3) { const r = (P[i] - c[0]) ** 2 + (P[i + 1] - c[1]) ** 2 + (P[i + 2] - c[2]) ** 2; if (r < m) { m = r; k = i / 3; } }
      ids = [[k, 1]];
    }
    const p: V3 = [0, 0, 0], n: V3 = [0, 0, 0];
    for (const [i, w] of ids) for (let q = 0; q < 3; q++) { p[q] += P[i * 3 + q] * w; n[q] += b.nor[i * 3 + q] * w; }
    let top = 0;
    const k = ids.reduce((x, y) => (y[1] > x[1] ? y : x))[0];
    for (let q = 1; q < 4; q++) if (b.sw[k * 4 + q] > b.sw[k * 4 + top]) top = q;
    return { p, n: norm(n), bone: b.si[k * 4 + top] };
  }

  private evalLayer(l: L2, ps: P2[], x: number, y: number, z: number, detail: boolean): number {
    let d = 1e3;
    for (const p of ps) {
      const e = dist(p, x, y, z), k = p.k ?? 0.03;
      if (p.sub) {
        const h = Math.max(k - Math.abs(d + e), 0) / k;
        d = Math.max(d, -e) + h * h * k * 0.25;
      } else {
        const h = Math.max(k - Math.abs(d - e), 0) / k;
        d = Math.min(d, e) - h * h * k * 0.25;
      }
    }
    if (l.cut && d < 0.1) d = Math.max(d, l.cut(x, y, z));
    if (detail && l.disp && d < 0.08) d -= l.disp(x, y, z);
    return d;
  }

  private field(sets: P2[][], x: number, y: number, z: number): number {
    let d = 1e3;
    for (let i = 0; i < this.layers.length; i++) {
      if (sets[i].length) d = Math.min(d, this.evalLayer(this.layers[i], sets[i], x, y, z, true));
    }
    return d;
  }

  /** valor do campo com todas as peças */
  at(x: number, y: number, z: number): number {
    return this.field(this.layers.map((l) => l.p), x, y, z);
  }

  /** procura a superfície ao longo de um segmento; devolve ponto, normal e osso */
  stick(from: V3, to: V3): { p: V3; n: V3; bone: number } {
    if (this.base) return this.stickMesh(this.base, from, to);
    const all = this.layers.map((l) => l.p);
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    let t = 0;
    for (let i = 0; i < 90 && t < len; i++) {
      const d = this.field(all, from[0] + (dx / len) * t, from[1] + (dy / len) * t, from[2] + (dz / len) * t);
      if (d < 0.0015) break;
      t += Math.max(0.002, d * 0.7);
    }
    const p: V3 = [from[0] + (dx / len) * t, from[1] + (dy / len) * t, from[2] + (dz / len) * t];
    const n = this.normal(all, p[0], p[1], p[2], 0.012);
    let best = 1e3, bone = 0;
    for (const l of this.layers) for (const q of l.p) {
      if (q.sub) continue;
      const d = dist(q, p[0], p[1], p[2]);
      if (d < best) { best = d; bone = q.bone; }
    }
    return { p, n, bone };
  }

  private normal(sets: P2[][], x: number, y: number, z: number, e: number): V3 {
    const a = this.field(sets, x + e, y - e, z - e), b = this.field(sets, x - e, y - e, z + e);
    const c = this.field(sets, x - e, y + e, z - e), d = this.field(sets, x + e, y + e, z + e);
    const nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d;
    const l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  }

  /** cria a malha dentro de uma caixa, com células de lado `cell` */
  carve(min: V3, max: V3, cell: number): this {
    const B = 8;
    const nx = Math.ceil((max[0] - min[0]) / cell / B) * B + 1;
    const ny = Math.ceil((max[1] - min[1]) / cell / B) * B + 1;
    const nz = Math.ceil((max[2] - min[2]) / cell / B) * B + 1;
    const grid = new Float32Array(nx * ny * nz).fill(NaN);
    const vert = new Int32Array(nx * ny * nz).fill(-1);
    const id = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
    const R = (cell * B * Math.sqrt(3)) / 2;
    const active: Array<{ i: number; j: number; k: number; sets: P2[][] }> = [];
    const maxDisp = Math.max(0.01, ...this.layers.map((l) => l.dispMax ?? 0.012));

    for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
      const cx = min[0] + (i + B / 2) * cell, cy = min[1] + (j + B / 2) * cell, cz = min[2] + (k + B / 2) * cell;
      let near = false;
      const sets = this.layers.map((l) => {
        let dm = 1e3;
        const ds = l.p.map((p) => {
          const d = dist(p, cx, cy, cz);
          if (!p.sub) dm = Math.min(dm, d);
          return d;
        });
        if (dm > R * 1.35 + maxDisp + 0.03) return [];
        near = true;
        return l.p.filter((p, q) => ds[q] < Math.max(dm, 0) + 2.7 * R + (p.k ?? 0.03) + 0.02);
      });
      if (!near) continue;
      let lo = 1e3, hi = -1e3;
      for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) {
        const o = id(a, b, c);
        let v = grid[o];
        if (v !== v) grid[o] = v = this.field(sets, min[0] + a * cell, min[1] + b * cell, min[2] + c * cell);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      if (lo < 0 && hi > 0) active.push({ i, j, k, sets });
    }

    const out: Surf = { r: 1, g: 1, b: 1, mat: 0, rough: 0.8 };
    const corner = new Float64Array(8);
    for (const blk of active) {
      for (let k = blk.k; k < blk.k + B; k++) for (let j = blk.j; j < blk.j + B; j++) for (let i = blk.i; i < blk.i + B; i++) {
        let neg = 0;
        for (let c = 0; c < 8; c++) {
          corner[c] = grid[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
          if (corner[c] < 0) neg++;
        }
        if (neg === 0 || neg === 8) continue;
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) {
          const e = c | (1 << ax);
          if (e === c || corner[c] < 0 === corner[e] < 0) continue;
          const t = corner[c] / (corner[c] - corner[e]);
          sx += (c & 1) + (ax === 0 ? t : 0);
          sy += ((c >> 1) & 1) + (ax === 1 ? t : 0);
          sz += (c >> 2) + (ax === 2 ? t : 0);
          n++;
        }
        const x = min[0] + (i + sx / n) * cell, y = min[1] + (j + sy / n) * cell, z = min[2] + (k + sz / n) * cell;
        vert[id(i, j, k)] = this.vertex(blk.sets, x, y, z, cell, out);
      }
    }
    // faces: uma por aresta da grelha que muda de sinal
    for (const blk of active) {
      for (let k = blk.k; k < blk.k + B; k++) for (let j = blk.j; j < blk.j + B; j++) for (let i = blk.i; i < blk.i + B; i++) {
        const v0 = grid[id(i, j, k)] < 0;
        if (j > 0 && k > 0 && v0 !== grid[id(i + 1, j, k)] < 0)
          this.face(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], v0);
        if (i > 0 && k > 0 && v0 !== grid[id(i, j + 1, k)] < 0)
          this.face(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], v0);
        if (i > 0 && j > 0 && v0 !== grid[id(i, j, k + 1)] < 0)
          this.face(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], v0);
      }
    }
    return this;
  }

  private face(a: number, b: number, c: number, d: number, keep: boolean): void {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (keep) this.idx.push(a, b, c, a, c, d);
    else this.idx.push(a, c, b, a, d, c);
  }

  private vertex(sets: P2[][], x: number, y: number, z: number, cell: number, out: Surf): number {
    const n = this.normal(sets, x, y, z, cell * 0.6);
    // oclusão: quanto do espaço logo acima da superfície está vazio
    const q1 = this.field(sets, x + n[0] * 0.018, y + n[1] * 0.018, z + n[2] * 0.018) / 0.018;
    const q2 = this.field(sets, x + n[0] * 0.055, y + n[1] * 0.055, z + n[2] * 0.055) / 0.055;
    const ao = Math.min(1, Math.max(0, q1 * 0.5 + q2 * 0.5));
    let li = 0, best = 1e3;
    for (let i = 0; i < this.layers.length; i++) {
      if (!sets[i].length) continue;
      const d = this.evalLayer(this.layers[i], sets[i], x, y, z, true);
      if (d < best) { best = d; li = i; }
    }
    // pesos: ossos mais próximos, com transição curta
    const bones: number[] = [], bd: number[] = [];
    let near = 1e3, tag = 0;
    for (const p of sets[li]) {
      const d = p.sub ? Math.abs(dist(p, x, y, z)) + 0.001 : dist(p, x, y, z);
      if (d < near) { near = d; tag = p.tag ?? 0; }
      if (p.sub) continue;
      const q = bones.indexOf(p.bone);
      if (q < 0) { bones.push(p.bone); bd.push(d); } else if (d < bd[q]) bd[q] = d;
    }
    const m = Math.min(...bd);
    const w = bones.map((b, i) => [b, Math.exp(-(bd[i] - m) / 0.02)] as [number, number]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = w.reduce((s, e) => s + e[1], 0) || 1;
    this.layers[li].paint(x, y, z, n, ao, tag, out);
    const shade = 0.42 + 0.58 * ao;
    this.pos.push(x, y, z);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(out.r * shade, out.g * shade, out.b * shade);
    this.srf.push(out.mat, out.rough);
    for (let i = 0; i < 4; i++) {
      this.si.push(w[i] ? w[i][0] : 0);
      this.sw.push(w[i] ? w[i][1] / sum : 0);
    }
    return this.pos.length / 3 - 1;
  }

  // ───────── peças finas ─────────
  /** malha de grelha paramétrica (nu × nv), rígida a um osso */
  sheet(nu: number, nv: number, bone: number, f: (u: number, v: number) => { p: V3; c: V3; mat?: number; rough?: number; to?: number; w?: number }): void {
    const o = this.pos.length / 3;
    const P: V3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const s = f(i / nu, j / nv);
      P.push(s.p);
      this.pos.push(...s.p);
      this.col.push(...s.c);
      this.srf.push(s.mat ?? 3, s.rough ?? 0.6);
      this.si.push(bone, s.to ?? 0, 0, 0);
      this.sw.push(1 - (s.w ?? 0), s.w ?? 0, 0, 0);
    }
    const w = nu + 1;
    const same = (a: V3, b: V3) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-5;
    const wrap = same(P[Math.floor(nv / 2) * w], P[Math.floor(nv / 2) * w + nu]);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      // num polo a tangente degenera: usa a da fila seguinte
      const row = same(P[j * w], P[j * w + Math.floor(nu / 2)]) ? (j === 0 ? 1 : j - 1) : j;
      const a = P[row * w + (i > 0 ? i - 1 : wrap ? nu - 1 : 0)], b = P[row * w + (i < nu ? i + 1 : wrap ? 1 : nu)];
      const c = P[Math.max(0, j - 1) * w + i], d = P[Math.min(nv, j + 1) * w + i];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
      this.nor.push(x / l, y / l, z / l);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = o + j * w + i;
      this.idx.push(a, a + 1, a + w + 1, a, a + w + 1, a + w);
    }
  }

  /** pétala ou prateleira de fungo, ondulada na borda */
  petal(o: {
    at: V3; dir: V3; up: V3; len: number; spread: number; curl?: number; ruffle?: number; waves?: number; thick?: number;
    inner: V3; outer: V3; bone: number; seed?: number; fine?: number;
  }): void {
    const d = norm(o.dir), s = norm(cross(o.up, d)), u = norm(cross(d, s));
    const R = rand((o.seed ?? 1) * 977 + 13), ph = R() * 6.28, ph2 = R() * 6.28, k = o.waves ?? 5, ruf = o.ruffle ?? 0.14;
    const fine = o.fine ?? 1;
    // folha carnuda: vai até à borda por cima e volta por baixo
    const nv = Math.max(3, Math.round(8 * fine)), th = o.len * (o.thick ?? 0.13);
    this.sheet(Math.round(30 * fine), nv + 2, o.bone, (a, w) => {
      const j = Math.round(w * (nv + 2)), under = j > nv, v = under ? (j === nv + 1 ? 0.95 : 0) : (j / nv) ** 0.8;
      const t = (a - 0.5) * 2, ang = (t * o.spread) / 2;
      const lobe = Math.sin(t * k * 0.9 + ph) ** 2, edge = (0.84 + 0.2 * lobe ** 0.7 + 0.04 * Math.sin(t * k * 2.6 + ph2)) * Math.min(1, 0.55 + 2.6 * (1 - Math.abs(t))) ** 0.7;
      const r = o.len * (0.06 + 0.94 * v) * edge * (0.75 + 0.25 * Math.cos(ang));
      const h = o.len * ((o.curl ?? 0.3) * v * v + ruf * v * v * Math.sin(t * k + ph) + ruf * 0.4 * v ** 3 * Math.sin(t * k * 2.1 + ph2) + 0.035 * v * Math.sin(v * 22 + ph2 + lobe) - 0.12 * smooth(0.82, 1, v)) - (under ? th * Math.sqrt(1 - v * v * 0.92) : 0);
      const p: V3 = [0, 1, 2].map((q) => o.at[q] + d[q] * Math.cos(ang) * r + s[q] * Math.sin(ang) * r + u[q] * h) as V3;
      const e = smooth(0.1, 0.9, v), rib = 0.9 + 0.1 * Math.sin(t * 34 + Math.sin(v * 9) * 0.9), band = 0.72 + 0.28 * Math.sin(v * 21 + lobe * 1.6 + ph), sh = (0.42 + 0.62 * smooth(0, 0.7, v)) * rib * band * (0.72 + 0.5 * noise(t * 6 + ph, v * 7, ph2)) * (under ? 0.5 : 1) * (v > 0.93 && !under ? 1.3 : 1);
      return { p, c: [0, 1, 2].map((q) => (o.inner[q] * (1 - e) + o.outer[q] * e) * sh) as V3, mat: 1, rough: 0.85 };
    });
  }

  /** espinho, garra, dente ou tentáculo: tubo afilado ao longo de uma curva */
  spike(o: { at: V3; dir: V3; len: number; r: number; bend?: V3; bone: number; base: V3; tip: V3; rough?: number; mat?: number; nu?: number; nv?: number; blunt?: number; wob?: number }): void {
    const d = norm(o.dir), b = o.bend ?? [0, 0, 0];
    const s = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), u = cross(d, s);
    this.sheet(o.nu ?? 6, o.nv ?? 4, o.bone, (a, v) => {
      const g = a * Math.PI * 2, r = o.r * (Math.pow(1 - v, 0.75) * (1 - (o.blunt ?? 0)) + (o.blunt ?? 0) * Math.sqrt(1 - v * v * 0.98));
      const wob = (o.wob ?? 0) * Math.sin(v * 9 + o.at[0] * 60) * v;
      const p = [0, 1, 2].map((q) => o.at[q] + d[q] * o.len * v + b[q] * o.len * v * v + s[q] * (Math.cos(g) * r + wob) + u[q] * (Math.sin(g) * r + wob * 0.6)) as V3;
      return { p, c: [0, 1, 2].map((q) => o.base[q] * (1 - v) + o.tip[q] * v) as V3, mat: o.mat ?? 3, rough: o.rough ?? 0.45 };
    });
  }

  /** pústula translúcida */
  sac(at: V3, n: V3, r: number, bone: number, core: V3, rim: V3, detail = 1): void {
    const d = norm(n), s = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), u = cross(d, s);
    this.sheet(Math.round(12 * detail), Math.round(8 * detail), bone, (a, v) => {
      const g = a * Math.PI * 2, h = v * Math.PI * 0.82, sr = Math.sin(h) * r, c = Math.cos(h) * r + r * 0.16;
      const vein = ridge(at[0] * 40 + Math.cos(g) * Math.sin(h) * 2.4, at[1] * 40 + Math.sin(g) * Math.sin(h) * 2.4, h * 2.2);
      const m = Math.min(1, smooth(0.12, 0.62, v) * 0.9 + vein * 0.5);
      const p = [0, 1, 2].map((q) => at[q] + d[q] * c + s[q] * Math.cos(g) * sr + u[q] * Math.sin(g) * sr) as V3;
      return { p, c: [0, 1, 2].map((q) => core[q] * (1 - m) + rim[q] * m) as V3, mat: 3, rough: 0.18 };
    });
  }

  /** fita assente na superfície ao longo de uma linha (correias, ligaduras) */
  strap(path: Array<{ from: V3; to: V3 }>, width: number, thick: number, c: V3, opt: { rough?: number; mat?: number; frayed?: number } = {}): void {
    const S = path.map((q) => this.stick(q.from, q.to));
    const o = this.pos.length / 3;
    S.forEach((s, i) => {
      const a = S[Math.max(0, i - 1)].p, b = S[Math.min(S.length - 1, i + 1)].p;
      const t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), side = norm(cross(s.n, t));
      const w = width * (1 - (opt.frayed ?? 0) * noise(i * 1.7, s.p[1] * 40, 3));
      for (const [x, h] of [[-0.5, -0.004], [-0.5, thick], [0.5, thick], [0.5, -0.004]] as Array<[number, number]>) {
        this.pos.push(s.p[0] + side[0] * w * x + s.n[0] * h, s.p[1] + side[1] * w * x + s.n[1] * h, s.p[2] + side[2] * w * x + s.n[2] * h);
        const e = x * Math.SQRT1_2 * 1.2, l = Math.hypot(e, 1);
        this.nor.push((s.n[0] + side[0] * e) / l, (s.n[1] + side[1] * e) / l, (s.n[2] + side[2] * e) / l);
        const g = h < 0 ? 0.35 : 0.8 + 0.3 * noise(s.p[0] * 50, s.p[1] * 50, s.p[2] * 50);
        this.col.push(c[0] * g, c[1] * g, c[2] * g);
        this.srf.push(opt.mat ?? 2, opt.rough ?? 0.85);
        this.si.push(s.bone, 0, 0, 0);
        this.sw.push(1, 0, 0, 0);
      }
      if (i) for (let q = 0; q < 3; q++) {
        const e = o + i * 4 + q;
        this.idx.push(e - 4, e, e + 1, e - 4, e + 1, e - 3);
      }
    });
  }

  /** junta uma geometria do three.js, rígida a um osso */
  add(g: THREE.BufferGeometry, bone: number, c: V3, mat = 3, rough = 0.5): void {
    const o = this.pos.length / 3, P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      this.pos.push(P.getX(i), P.getY(i), P.getZ(i));
      this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      this.col.push(...c);
      this.srf.push(mat, rough);
      this.si.push(bone, 0, 0, 0);
      this.sw.push(1, 0, 0, 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(o + g.index.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(o + i);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const uv = new Float32Array((this.pos.length / 3) * 2);
    if (this.base) uv.set(this.base.uv);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.srf, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    return g;
  }
}

export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const rgb = (hex: string): V3 => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
