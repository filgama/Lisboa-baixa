/** Fungo a sério em vez de bolas: políporos em leque com anéis de crescimento, cogumelos em tufo e corpos lobados. */
import { LEVE } from '../../ue5/render/leve';
import * as THREE from 'three';

type Rnd = () => number;
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
function paint(g: THREE.BufferGeometry, f: (i: number, x: number, y: number, z: number) => number[]): THREE.BufferGeometry {
  const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(i, p.getX(i), p.getY(i), p.getZ(i)), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
/** prateleira: cresce de uma parede na direção +z, com `s` de largura */
export function shelf(R: Rnd, s: number): THREE.BufferGeometry {
  const nu = LEVE ? 11 : 22, nv = LEVE ? 7 : 12, pos: number[] = [], col: number[] = [], idx: number[] = [], a0 = R() * 6, lobes = 3 + Math.floor(R() * 4), droop = 0.1 + R() * 0.22, dark = R() * 0.4;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    // v 0→.6 por cima, até ao bordo; .6→1 por baixo, de volta à parede
    const a = (i / nu) * Math.PI, v = j / nv, up = v < 0.6, r = up ? v / 0.6 : 1 - (v - 0.6) / 0.4, edge = 1 + 0.09 * Math.sin(a * lobes + a0) + 0.05 * Math.sin(a * lobes * 2.7 + a0 * 2), q = r * edge * s, ring = Math.sin(r * 19 + Math.sin(a * 5 + a0) * 0.8);
    const y = up ? s * (0.2 * (1 - r * r) - droop * r * r + 0.012 * ring + 0.05 * r * Math.sin(a * lobes + a0)) : s * (-0.05 - droop * r * r - 0.16 * (1 - r) + 0.05 * r * Math.sin(a * lobes + a0));
    pos.push(Math.cos(a) * q, y, Math.sin(a) * q * 0.82);
    const top = mix(mix([0.2, 0.1, 0.055], [0.72, 0.36, 0.13], r * 1.1 - dark), [1.25, 0.95, 0.6], (r - 0.86) * 9); col.push(...(up ? top.map((k) => k * (0.86 + 0.2 * ring)) : mix([0.36, 0.25, 0.16], [0.95, 0.76, 0.5], r)));
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** cogumelo: pé torto e chapéu com bordo recolhido */
export function cap(R: Rnd, s: number): THREE.BufferGeometry {
  const h = s * (1.4 + R() * 1.4), w = s * (0.6 + R() * 0.5), k = 0.25 + R() * 0.4, pts = [[0.1, 0], [0.13, h * 0.1], [0.08, h * 0.45], [0.09, h * 0.86], [0.45, h * 0.9], [0.92, h * 0.86], [1, h * 0.9], [0.93, h * (0.95 + k * 0.08)], [0.7, h * (1 + k * 0.17)], [0.38, h * (1 + k * 0.25)], [0, h * (1 + k * 0.28)]].map(([r, y]) => new THREE.Vector2(r < 0.2 ? r * s * 1.3 : r * w, y));
  const g = new THREE.LatheGeometry(pts, LEVE ? 8 : Math.min(30, 13 + Math.round(s * 90))), p = g.attributes.position, lx = (R() - 0.5) * 0.7, lz = (R() - 0.5) * 0.7, a0 = R() * 6;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = (y / h) ** 2, a = Math.atan2(p.getZ(i), p.getX(i)), e = 1 + 0.07 * Math.sin(a * 3 + a0); p.setXYZ(i, p.getX(i) * e + lx * t * h, y + 0.05 * w * Math.sin(a * 2 + a0) * (y > h * 0.8 ? 1 : 0), p.getZ(i) * e + lz * t * h); }
  g.computeVertexNormals();
  return paint(g, (_, _x, y) => (y < h * 0.88 ? mix([0.42, 0.3, 0.2], [0.95, 0.78, 0.55], y / h) : mix([1.1, 0.72, 0.38], [0.62, 0.22, 0.07], (y / h - 0.9) * 5)));
}
/** massa lobada, enrugada como cérebro */
export function lobe(R: Rnd, s: number, d = 4): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(s, LEVE ? d - 1 : d), p = g.attributes.position, o = [R() * 9, R() * 9, R() * 9], f = 3.2 / s, H = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) * f, y = p.getY(i) * f, z = p.getZ(i) * f, w = Math.sin(x * 1.1 + o[0] + 1.6 * Math.sin(y * 0.9 + o[1])) + Math.sin(y * 1.3 + o[1] + 1.5 * Math.sin(z + o[2])) + Math.sin(z * 1.2 + o[2] + 1.4 * Math.sin(x * 0.8)), h = 1 - Math.min(1, Math.abs(w) * 1.15); H[i] = h; const k = 1 + 0.13 * Math.sin(x * 0.6 + o[0]) - 0.17 * h * h; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.86, p.getZ(i) * k); }
  // o icosaedro não partilha vértices: soma as normais por posição, para não facetar
  g.computeVertexNormals(); const n = g.attributes.normal, m = new Map<string, number[]>(), key = (i: number) => `${Math.round((p.getX(i) / s) * 900)},${Math.round((p.getY(i) / s) * 900)},${Math.round((p.getZ(i) / s) * 900)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) ?? [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); }
  for (let i = 0; i < p.count; i++) { const v = m.get(key(i))!, l = Math.hypot(v[0], v[1], v[2]) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
  const hue = R(); return paint(g, (i) => mix(mix([0.82, 0.46, 0.2], [0.95, 0.7, 0.42], hue), [0.2, 0.07, 0.04], H[i] * 1.1));
}
/** fio de micélio que se ramifica rente a uma superfície; `lift` dá o ponto no espaço */
export function veins(R: Rnd, n: number, len: number, r: number, lift: (u: number, v: number) => THREE.Vector3): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const grow = (u: number, v: number, a: number, l: number, w: number, d: number) => { const pts: THREE.Vector3[] = [], k = 7; for (let i = 0; i <= k; i++) { pts.push(lift(u, v)); a += (R() - 0.5) * 0.9; u += (Math.cos(a) * l) / k; v += (Math.sin(a) * l) / k; if (d > 0 && i > 1 && R() < 0.4) grow(u, v, a + (R() < 0.5 ? -0.8 : 0.8), l * 0.5, w * 0.6, d - 1); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, w, 5), p = g.attributes.position; for (let i = 0; i <= 16; i++) for (let j = 0; j <= 5; j++) { const q = i * 6 + j, c = new THREE.CatmullRomCurve3(pts).getPointAt(i / 16), t = 1 - (i / 16) * 0.85; p.setXYZ(q, c.x + (p.getX(q) - c.x) * t, c.y + (p.getY(q) - c.y) * t, c.z + (p.getZ(q) - c.z) * t); } out.push(g); };
  for (let i = 0; i < n; i++) grow(0, 0, (i / n) * 6.283 + R() * 0.6, len * (0.6 + R() * 0.6), r, 2);
  return out;
}
