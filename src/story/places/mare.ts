/**
 * O que a maré e a Convergência deixam: cracas, mexilhões, sargaço e raízes com casca.
 * Formas adaptadas do TreeGen (https://github.com/SamG-Coder/treegen-native), MIT, © 2026 SamG-Coder e colaboradores.
 */
import * as THREE from 'three';
import type { Place } from '../place';
import { seeded } from '../place';

type V3 = [number, number, number];
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (c: string) => new THREE.Color(c);
type Dot = [THREE.Vector3, THREE.Color];

/** junta superfícies (u, t) numa só geometria com cor por vértice */
class Shape {
  private readonly P: number[] = []; private readonly K: number[] = []; private readonly I: number[] = [];
  patch(rows: number, cols: number, f: (u: number, t: number) => Dot): void {
    const o = this.P.length / 3;
    for (let i = 0; i <= rows; i++) for (let k = 0; k <= cols; k++) { const [p, c] = f(k / cols, i / rows); this.P.push(p.x, p.y, p.z); this.K.push(c.r, c.g, c.b); }
    for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const a = o + i * (cols + 1) + k, b = a + cols + 1; this.I.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  done(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.K, 3)); g.setIndex(this.I);
    g.computeVertexNormals();
    return g;
  }
}
const cache = new Map<string, THREE.BufferGeometry>();
const once = (k: string, f: () => THREE.BufferGeometry) => { let g = cache.get(k); if (!g) { g = f(); g.userData.keep = true; cache.set(k, g); } return g; };
const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(k: 'casca' | 'concha' | 'alga'): THREE.MeshStandardMaterial {
  let m = mats.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: k === 'casca' ? 0.86 : k === 'alga' ? 0.42 : 0.82, color: k === 'concha' ? '#a59c86' : '#ffffff' }); m.userData.keep = true; mats.set(k, m); }
  return m;
}

/** seis placas sobrepostas e a boca em losango */
function barnacle(s: Shape, at: THREE.Vector3, r: number, h: number, seed: number): void {
  const base = C('#8b8878'), pale = C('#d9d4c2'), ridge = (a: number) => Math.abs(Math.sin(3 * (a + 0.16 * Math.sin(a * 2 + seed)) + seed)) ** 0.4;
  const mouth = (a: number) => 0.4 / (Math.abs(Math.cos(a - seed)) ** 1.1 + 1.45 * Math.abs(Math.sin(a - seed)) ** 1.1);
  s.patch(4, 18, (u, t) => {
    const a = (1 - u) * TAU, p = ridge(a), q = t ** 0.8, d = r * ((1 - q) * (0.96 + 0.05 * Math.sin(5 * a + seed)) + q * mouth(a)) * (0.9 + 0.1 * p);
    return [V(at.x + Math.sin(a) * d, at.y + h * (q * (0.86 + 0.14 * p) - 0.12), at.z + Math.cos(a) * d), base.clone().lerp(pale, 0.35 + 0.6 * p).multiplyScalar(0.5 + 0.45 * t)];
  });
  s.patch(1, 18, (u, t) => { const a = (1 - u) * TAU, d = r * mouth(a) * (0.94 - 0.9 * t); return [V(at.x + Math.sin(a) * d, at.y + h * (0.8 - 0.35 * t), at.z + Math.cos(a) * d), base.clone().multiplyScalar(0.18)]; });
}
/** colónia de 24 cracas, em espiral dourada */
const barnacles = (k: number) => once(`craca${k}`, () => {
  const s = new Shape(), R = seeded(40 + k);
  for (let i = 0; i < 24; i++) { const a = i * 2.39996 + k, q = Math.sqrt((i + 0.4) / 24) * (0.8 + R() * 0.4), r = 0.032 * (i % 5 === 3 ? 0.45 : 0.6 + 0.4 * R()); barnacle(s, V(Math.sin(a) * 0.15 * q, 0, Math.cos(a) * 0.15 * q), r, r * (0.72 + 0.4 * R()), i * 1.7 + k); }
  return s.done();
});
/** mexilhões cerrados: o bico na pedra, a ponta redonda para fora */
const mussels = (k: number) => once(`mex${k}`, () => {
  const s = new Shape(), R = seeded(70 + k), base = C('#1c2230'), edge = C('#6a6f86');
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996 + k, q = Math.sqrt((i + 0.3) / 26), tilt = 0.45 + 0.55 * R() + 0.3 * (1 - q), dir = a + (R() - 0.5) * 2, size = 0.062 + R() * 0.035;
    const ax = V(Math.sin(dir) * Math.cos(tilt), Math.sin(tilt), Math.cos(dir) * Math.cos(tilt)), flat = V(0, 1, 0).cross(ax).normalize(), sp = R() * Math.PI, wide = flat.clone().multiplyScalar(Math.cos(sp)).addScaledVector(ax.clone().cross(flat), Math.sin(sp)), thick = ax.clone().cross(wide), foot = V(Math.sin(a) * 0.17 * q, -0.012, Math.cos(a) * 0.17 * q);
    s.patch(8, 12, (u, v) => {
      const w = u * TAU, t = 1 - (1 - v) ** 2.2, body = t ** 0.52 * Math.sqrt(Math.max(0, 1 - t ** 5)), x = Math.cos(w), y = Math.sign(Math.sin(w)) * Math.abs(Math.sin(w)) ** 0.8, g = 0.5 + 0.5 * Math.sin(40 * t);
      return [foot.clone().addScaledVector(ax, size * t).addScaledVector(wide, size * (0.235 + (x > 0 ? 0.06 : 0)) * body * x).addScaledVector(thick, size * 0.17 * body * y), base.clone().lerp(edge, 0.06 * g + 0.45 * (1 - t) ** 3 + 0.3 * (1 - Math.abs(y)) ** 10)];
    });
  }
  return s.done();
});
/** sargaço atirado pela maré: fitas onduladas, deitadas */
const wrack = (k: number) => once(`sarg${k}`, () => {
  const s = new Shape(), R = seeded(90 + k), base = C('#2b2710'), tip = C('#6b5a22');
  for (let i = 0; i < 16; i++) {
    const at = V((R() - 0.5) * 1.1, 0.01 + R() * 0.02, (R() - 0.5) * 0.22), len = 0.3 + R() * 0.4, a = (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 1.5 + Math.PI / 2, bend = (R() - 0.5) * 2.4, ph = R() * TAU, hump = 0.02 + R() * 0.05, wide = 0.016 + R() * 0.016, tw = (R() - 0.5) * 1.4, tint = base.clone().lerp(tip, R() * 0.6);
    s.patch(16, 2, (u, t) => {
      const d = a + bend * t, x = (u - 0.5) * 2, w = wide * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.06)) ** 0.3 * (1 + 0.16 * Math.sin(30 * t + 3 * x + ph)), roll = tw * t + 0.4 * Math.sin(8 * t + ph);
      return [V(at.x + Math.sin(d) * len * t + Math.cos(d) * w * x * Math.cos(roll), Math.max(0.006, at.y + hump * Math.sin(Math.PI * t) * (1 + 0.6 * Math.sin(9 * t + ph)) + Math.abs(w * x * Math.sin(roll))), at.z + Math.cos(d) * len * t - Math.sin(d) * w * x * Math.cos(roll)), tint.clone().multiplyScalar(0.75 + 0.35 * Math.abs(x))];
    });
  }
  return s.done();
});
const KIND = { craca: [barnacles, 'concha'], mexilhao: [mussels, 'concha'], sargaco: [wrack, 'alga'] } as const;
/** [x, y, z, inclinação, rumo, escala] de cada tufo */
export function shore(p: Place, kind: keyof typeof KIND, list: Array<[number, number, number, number, number, number]>, parent: THREE.Object3D = p.world): void {
  const [make, m] = KIND[kind], o = new THREE.Object3D(); o.rotation.order = 'YXZ';
  for (let k = 0; k < 3; k++) {
    const own = list.filter((_, i) => i % 3 === k); if (!own.length) continue;
    const mesh = new THREE.InstancedMesh(make(k), mat(m), own.length);
    own.forEach(([x, y, z, rx, ry, s], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.scale.setScalar(s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.castShadow = kind !== 'craca' && !p.ctx.soft; mesh.receiveShadow = !p.ctx.soft; mesh.computeBoundingSphere(); parent.add(mesh);
  }
}

/** raiz com casca: gretas ao comprido, nós, e raízes finas que saem e entram no chão */
export function barkRoot(p: Place, pts: V3[], r: number, seed: number): void {
  const s = new Shape(), R = seeded(seed), dark = C('#1b140d'), bark = C('#5d4a36'), pale = C('#8a7658');
  const limb = (c: THREE.CatmullRomCurve3, r0: number, r1: number, ph: number, cols: number) => {
    const n = Math.max(8, Math.round(c.getLength() * (r0 > 0.12 ? 5 : 7))), F = c.computeFrenetFrames(n, false), at = c.getSpacedPoints(n);
    s.patch(n, cols, (u, t) => {
      const i = Math.round(t * n), a = u * TAU, L = t * c.getLength(), tw = a + L * 0.35;
      const groove = Math.abs(Math.sin(tw * 4.5 + 0.8 * Math.sin(L * 1.7 + ph))) ** 0.55, fine = 0.5 + 0.5 * Math.sin(tw * 17 + 2.2 * Math.sin(L * 5 + ph)), knot = Math.max(0, Math.sin(L * 1.13 + ph + Math.cos(a))) ** 6, plate = 0.5 + 0.5 * Math.sin(L * 9 + 3 * Math.sin(tw * 3 + ph));
      // achatada por baixo, mais larga onde assenta
      const k = (r0 + (r1 - r0) * t) * (0.8 + 0.22 * groove + 0.045 * fine + 0.03 * plate + 0.22 * knot) * (1 + 0.12 * Math.sin(2 * a + L * 0.6 + ph));
      const v = F.normals[i].clone().multiplyScalar(Math.cos(a) * k).addScaledVector(F.binormals[i], Math.sin(a) * k).add(at[i]);
      return [v, dark.clone().lerp(bark, groove * 0.85).lerp(pale, 0.28 * fine * groove + 0.2 * knot).multiplyScalar(0.8 + 0.3 * plate)];
    });
  };
  const main = new THREE.CatmullRomCurve3(pts.map((q) => V(...q))), len = main.getLength();
  limb(main, r, r * 0.55, seed, 26);
  for (let i = 0; i < Math.round(len * 0.55); i++) {
    const t = 0.05 + 0.9 * R(), o = main.getPointAt(t), d = main.getTangentAt(t), side = R() < 0.5 ? -1 : 1, q = V(d.z * side, 0, -d.x * side).addScaledVector(d, (R() - 0.3) * 1.2).normalize(), l = 0.7 + R() * 1.9, rr = r * (0.16 + R() * 0.24);
    const y0 = Math.min(...pts.map((v) => v[1]));
    const P = [0, 0.3, 0.6, 0.85, 1].map((k) => { const v = o.clone().addScaledVector(q, l * k + r * 0.4 * Math.min(1, k * 3)); v.y = THREE.MathUtils.lerp(o.y, y0 - 0.03, Math.min(1, k * 1.15)) + (k > 0 && k < 1 ? R() * rr * 1.2 : 0); v.x += (R() - 0.5) * 0.3 * k; v.z += (R() - 0.5) * 0.3 * k; return v; });
    P[4].y = y0 - 0.12;
    limb(new THREE.CatmullRomCurve3(P), rr, rr * 0.25, seed + i, 9);
  }
  const m = new THREE.Mesh(s.done(), mat('casca')); m.castShadow = m.receiveShadow = !p.ctx.soft; p.world.add(m);
}
