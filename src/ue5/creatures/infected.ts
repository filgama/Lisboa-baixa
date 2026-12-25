/** Os cinco infetados das fichas de modelo: Espreitador, Gritador, Tecedor, Inchado e Quimera. */
import * as THREE from 'three';
import type { EnemyArchetype } from '../../game/gameRules';
import { B, joints, mir, type Joints } from './biped';
import { Sculpture, lerp3, noise, norm, rand, rgb, ridge, smooth, type Layer, type Prim, type Surf, type V3 } from './sculpt';

export interface CreatureModel {
  hi: THREE.BufferGeometry;
  lo: THREE.BufferGeometry;
  J: Joints;
  /** centro e raio da zona de tiro certeiro, no espaço de repouso */
  head: { at: V3; r: number };
  body: { w: number; h: number; d: number };
}

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => add(a, b, -1);
const cone = (a: V3, b: V3, r: number, r2: number, bone: number, k = 0.03, tag = 0): Prim => ({ t: 'cone', a, b, r, r2, bone, k, tag });
const ell = (a: V3, r: V3, bone: number, k = 0.04, rot?: V3, tag = 0): Prim => ({ t: 'ell', a, r, b: rot, bone, k, tag });
const cut = (p: Prim): Prim => ({ ...p, sub: true });

interface Shape {
  /** espessura dos membros, do tronco e da barriga */
  limb: number; torso: number; belly: number; gaunt: number; claw: number; handR: number; handL: number;
}
/** boca, órbitas e outras cavidades marcam-se com tag 9 */
function flesh(J: Joints, s: Shape): Prim[] {
  const P: Prim[] = [];
  const both = (f: (m: (p: V3) => V3, L: boolean) => void) => { f((p) => p, true); f(mir, false); };
  const [hx, hy] = J[B.legL], ch = J[B.chest][1], T = s.torso, sh = J[B.armL];
  P.push(ell([0, hy + 0.03, -0.005], [0.155 * T, 0.12, 0.105 * T], B.hips));
  P.push(ell([0, hy + 0.19, 0.005 + 0.05 * s.belly], [(0.115 + 0.06 * s.belly) * T, 0.15, (0.085 + 0.12 * s.belly) * T], B.spine, 0.07));
  P.push(ell([0, ch + 0.03, -0.005], [0.155 * T, 0.19, 0.115 * T], B.chest, 0.07));
  P.push(ell([0, ch + 0.13, -0.02], [0.17 * T, 0.09, 0.1 * T], B.chest, 0.06));
  P.push(cone([0, sh[1] - 0.02, -0.03], J[B.head], 0.062 * (0.6 + 0.4 * T), 0.05, B.neck, 0.06));
  both((m, L) => {
    const a = L ? B.armL : B.armR, f = L ? B.foreL : B.foreR, h = L ? B.handL : B.handR, l = L ? B.legL : B.legR, n = L ? B.shinL : B.shinR, o = L ? B.footL : B.footR;
    const q = s.limb, S = m(sh), E = m(J[B.foreL]), W = m(J[B.handL]);
    P.push(ell(m([0.075 * T, ch + 0.1, 0.07 * T]), [0.085 * T, 0.055, 0.045 * T], B.chest, 0.04)); // peitoral
    P.push(ell(m([0.085 * T, ch + 0.09, -0.085 * T]), [0.075 * T, 0.1, 0.035], B.chest, 0.04)); // omoplata
    P.push(cone(m([0.03, sh[1] + 0.05, -0.02]), S, 0.045, 0.05 * q, B.chest, 0.05)); // trapézio
    P.push(cone(m([0.02, sh[1] - 0.015, 0.075 * T]), m([sh[0] - 0.02, sh[1] + 0.015, 0.04]), 0.014, 0.014, B.chest, 0.02)); // clavícula
    P.push(ell(S, [0.066 * q, 0.072 * q, 0.066 * q], a, 0.05));
    P.push(cone(S, E, 0.05 * q, 0.036 * q, a, 0.03));
    P.push(ell(add(lerp3(S, E, 0.45), [0, 0, 0.018 * q]), [0.036 * q, 0.085, 0.034 * q], a, 0.03, m([0, 0, 0]) as V3));
    P.push(ell(E, [0.037 * q, 0.04 * q, 0.037 * q], f, 0.03));
    P.push(cone(lerp3(E, W, 0.22), lerp3(E, W, 0.3), 0.043 * q, 0.043 * q, f, 0.05));
    P.push(cone(E, W, 0.036 * q, 0.023 * q, f, 0.03));
    // coxa, joelho, barriga da perna, pé
    const H = m(J[B.legL]), K = m(J[B.shinL]), A = m(J[B.footL]);
    P.push(cone(add(H, [0, 0.01, 0]), K, 0.082 * q, 0.05 * q, l, 0.05));
    P.push(ell(add(lerp3(H, K, 0.4), [0, 0, 0.022]), [0.058 * q, 0.16, 0.05 * q], l, 0.05));
    P.push(ell(add(K, [0, 0, 0.016]), [0.045 * q, 0.052, 0.043 * q], n, 0.035));
    P.push(cone(K, A, 0.046 * q, 0.031 * q, n, 0.03));
    P.push(ell(add(lerp3(K, A, 0.3), [0, 0, -0.027 * q]), [0.043 * q, 0.1, 0.043 * q], n, 0.045));
    P.push(ell(add(A, [0, -0.045, -0.035]), [0.036, 0.038, 0.045], o, 0.03));
    P.push(cone(add(A, [0, -0.035, 0.01]), add(m([J[B.footL][0] + 0.012, 0, 0]), [0, 0.03, 0.12]), 0.04, 0.03, o, 0.035));
    for (let i = 0; i < 5; i++) {
      const x = -0.036 + i * 0.019, big = i === 0 ? 1.35 : 1 - i * 0.05;
      const r = m([J[B.footL][0] + 0.012 + x, 0.022, 0.125 - i * 0.006]);
      P.push(cone(r, add(r, [0, -0.008, 0.045 * big]), 0.0135 * big, 0.0115 * big, o, 0.012, 5));
    }
    P.push(...hand(E, W, h, L ? 1 : -1, L ? s.handL : s.handR));
  });
  return P;
}
/** direção e base dos dedos, para poder pôr garras nas pontas */
function fingers(E: V3, W: V3, side: number, k: number): Array<{ a: V3; b: V3; c: V3; r: number }> {
  const d = norm(sub(W, E)), out: V3 = [side, 0, 0], F = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4, z = thumb ? 0.034 : 0.03 - i * 0.02, l = (thumb ? 0.75 : [0.92, 1.05, 1, 0.8][i]) * k;
    const a = add(add(W, d, (thumb ? 0.03 : 0.088) * k), [thumb ? -side * 0.014 : 0, 0, z * k]);
    const dir = norm(add(add(d, [0, 0, 1], thumb ? 0.75 : (0.4 - i * 0.24) * 0.55), out, thumb ? -0.3 : 0.1));
    const b = add(a, dir, 0.046 * l), dir2 = norm(add(dir, out, -0.55));
    F.push({ a, b, c: add(b, dir2, 0.044 * l), r: (thumb ? 0.0125 : 0.0105) * (0.55 + 0.45 * k) });
  }
  return F;
}
function hand(E: V3, W: V3, bone: number, side: number, k: number): Prim[] {
  const d = norm(sub(W, E)), P = [ell(add(W, d, 0.05 * k), [0.019 * k, 0.05 * k, 0.041 * k], bone, 0.03, [0, 0, side * Math.atan2(d[0] * side, -d[1])], 6)];
  for (const f of fingers(E, W, side, k)) P.push(cone(f.a, f.b, f.r * 1.08, f.r, bone, 0.013, 6), cone(f.b, f.c, f.r * 1.05, f.r * 0.72, bone, 0.008, 6));
  return P;
}

/** crânio com boca aberta; `open` em metros */
function skull(J: Joints, o: { open: number; w?: number; big?: number; noEyes?: boolean }): Prim[] {
  const h = J[B.head], w = o.w ?? 1, g = o.big ?? 1, y = h[1], z = h[2], P: Prim[] = [];
  const at = (x: number, yy: number, zz: number): V3 => [x * w * g, y + yy * g, z + zz * g];
  P.push(ell(at(0, 0.125, -0.005), [0.078 * w * g, 0.092 * g, 0.097 * g], B.head, 0.03));
  P.push(ell(at(0, 0.065, 0.035), [0.058 * w * g, 0.05 * g, 0.055 * g], B.head, 0.03));
  for (const s of [-1, 1]) {
    P.push(cone(at(s * 0.052, 0.068, 0.062), at(s * 0.072, 0.075, 0), 0.014 * g, 0.012 * g, B.head, 0.02)); // maçã do rosto
    P.push(cone(at(s * 0.012, 0.112, 0.088), at(s * 0.055, 0.115, 0.066), 0.014 * g, 0.013 * g, B.head, 0.018)); // arcada
    P.push(cone(at(s * 0.062, 0.05, -0.005), at(s * 0.045, -0.002 - o.open, 0.025), 0.018 * g, 0.014 * g, B.jaw, 0.025));
    P.push(cone(at(s * 0.045, -0.002 - o.open, 0.025), at(0, -0.022 - o.open, 0.082), 0.014 * g, 0.016 * g, B.jaw, 0.02));
    P.push(ell(at(s * 0.078, 0.075, -0.012), [0.009 * g, 0.026 * g, 0.017 * g], B.head, 0.01, [0, s * 0.4, 0]));
    if (!o.noEyes) P.push(cut({ ...ell(at(s * 0.031, 0.088, 0.09), [0.021 * g, 0.017 * g, 0.03 * g], B.head, 0.012), tag: 9 }));
  }
  P.push(cut({ ...ell(at(0, 0.012 - o.open * 0.45, 0.075), [0.036 * w * g, (0.012 + o.open * 0.55) * g, 0.062 * g], B.head, 0.014), tag: 9 }));
  if (!o.noEyes) P.push(cut({ ...cone(at(0, 0.074, 0.1), at(0, 0.05, 0.104), 0.006 * g, 0.012 * g, B.head, 0.01), tag: 9 }));
  return P;
}
function teeth(S: Sculpture, J: Joints, o: { open: number; w?: number; big?: number; long?: number; n?: number; seed: number }): void {
  const h = J[B.head], w = o.w ?? 1, g = o.big ?? 1, n = o.n ?? 9, R = rand(o.seed), L = o.long ?? 1;
  for (const up of [true, false]) for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n - 0.5) * 2.5, x = Math.sin(a) * 0.034 * w * g, z = h[2] + (0.05 + Math.cos(a) * 0.042) * g;
    const y = h[1] + (up ? 0.03 : -0.008 - o.open) * g, l = (0.013 + R() * 0.012) * L * g, c = 0.55 + R() * 0.35;
    if (R() < 0.1) continue;
    S.spike({ at: [x, y, z], dir: [(R() - 0.5) * 0.4, up ? -1 : 1, 0.12], len: l, r: 0.0052 * g * (0.8 + L * 0.2), bone: up ? B.head : B.jaw, base: [0.36 * c, 0.2 * c, 0.1 * c], tip: [0.85 * c, 0.74 * c, 0.52 * c], rough: 0.25, nu: 5, nv: 3, blunt: L > 1.2 ? 0 : 0.6 });
  }
  // língua e fundo da garganta
  S.sheet(6, 5, B.jaw, (u, v) => ({ p: [(u - 0.5) * 0.034 * w * g, h[1] + (-0.01 - o.open * 0.8 + 0.01 * Math.sin(u * 3.14) - v * v * 0.006) * g, h[2] + (0.025 + v * 0.055) * g], c: [0.22, 0.035, 0.035], mat: 3, rough: 0.2 }));
}
function eyes(S: Sculpture, J: Joints, c: V3, g = 1, w = 1): void {
  for (const s of [-1, 1]) {
    const e = new THREE.SphereGeometry(0.0145 * g, 12, 10).translate(s * 0.031 * w * g, J[B.head][1] + 0.088 * g, J[B.head][2] + 0.07 * g);
    S.add(e, B.head, c, 3, 0.12);
  }
}

interface Tone { pale: V3; red: V3; dark: V3; amount: number }
function fleshPaint(T: Tone, J: Joints) {
  const wrist = J[B.handL][1], ankle = J[B.footL][1];
  return (x: number, y: number, z: number, n: V3, ao: number, tag: number, o: Surf) => {
    const a = noise(x * 9 + 3, y * 9, z * 9), b = noise(x * 26, y * 26 + 7, z * 26), v = ridge(x * 17, y * 11, z * 17 + 4);
    let r = smooth(0.42, 0.78, a * 0.62 + b * 0.38 + (1 - ao) * 0.5 - 0.1) * T.amount;
    if (Math.abs(x) > 0.25) r = Math.max(r, smooth(wrist + 0.2, wrist - 0.06, y) * 0.75);
    r = Math.max(r, smooth(ankle + 0.24, ankle - 0.05, y) * 0.55);
    if (tag === 9) r = 1.25;
    const c = lerp3(T.pale, T.red, Math.min(1, r));
    const d = Math.min(0.75, v * 0.42 * (1 - r * 0.5) + (tag === 9 ? 0.45 : 0) + smooth(0.62, 0.8, noise(x * 5, y * 5, z * 5 + 9)) * 0.35);
    [o.r, o.g, o.b] = lerp3(c, T.dark, d);
    if (tag === 9) { o.r *= 0.22; o.g *= 0.2; o.b *= 0.2; }
    o.mat = 0;
    o.rough = tag === 9 ? 0.25 : 0.62 - 0.26 * r;
    void n;
  };
}
/** costelas, tendões e pele enrugada */
const gauntDisp = (J: Joints, k: number, lump = 0.004) => (x: number, y: number, z: number) => {
  const ch = J[B.chest][1], t = y - ch;
  let d = (noise(x * 30, y * 30, z * 30) - 0.5) * lump * 2 + (ridge(x * 21, y * 14, z * 21) - 0.3) * 0.0045;
  if (Math.abs(x) < 0.21 && t > -0.17 && t < 0.13) {
    const rib = Math.sin((y - Math.abs(x) * (z > 0 ? 0.55 : -0.35)) * 150);
    d += rib * 0.0065 * k * smooth(0.02, 0.07, Math.abs(x)) * smooth(-0.17, -0.1, t) * (1 - smooth(0.03, 0.12, t));
  }
  if (z < 0 && Math.abs(x) < 0.035 && y < ch + 0.25) d += (0.5 + 0.5 * Math.sin(y * 165)) * 0.011 * k * smooth(0.035, 0.008, Math.abs(x)); // vértebras
  return d;
};

/** calças ou calções rasgados; `hem` é a altura média da bainha */
function trousers(J: Joints, s: Shape, hem: number, base: V3, holes: number): Layer {
  const P: Prim[] = [], q = s.limb, T = s.torso, hy = J[B.legL][1];
  P.push(ell([0, hy + 0.05, 0.012 * s.belly], [0.172 * T, 0.125, (0.122 + 0.03 * s.belly) * T], B.hips, 0.04));
  for (const m of [(p: V3) => p, mir]) {
    const L = m === mir ? [B.legR, B.shinR] : [B.legL, B.shinL], H = m(J[B.legL]), K = m(J[B.shinL]), A = m(J[B.footL]);
    P.push(cone(H, K, 0.1 * q, 0.073 * q, L[0], 0.04), cone(K, add(A, [0, 0.0, 0]), 0.071 * q, 0.066 * q, L[1], 0.03));
  }
  return {
    prims: P, dispMax: 0.02,
    disp: (x, y, z) => {
      const kn = Math.exp(-(((y - J[B.shinL][1]) / 0.12) ** 2)), wa = smooth(hy - 0.12, hy + 0.05, y);
      return (noise(x * 13, y * 34, z * 13) - 0.5) * 0.02 * (0.35 + kn + 0.4 * wa) + (noise(x * 7, y * 7, z * 7) - 0.5) * 0.012;
    },
    cut: (x, y, z) => {
      const an = Math.atan2(z, Math.abs(x) - J[B.shinL][0]) * (x > 0 ? 1 : 1.3);
      const j = noise(an * 3.2 + (x > 0 ? 9 : 0), y * 4, 2) * 0.17 + noise(an * 9, y * 6, 5) * 0.07;
      const top = y - (hy + 0.125 + 0.035 * noise(x * 24, 1, z * 24));
      const hole = noise(x * 10 + 2, y * 8, z * 10) * 0.75 + noise(x * 27, y * 24, z * 27) * 0.25 - (0.98 - holes * 0.34);
      return Math.max(hem + j - 0.12 - y, top, y < hy - 0.1 ? hole * 0.14 : -1);
    },
    paint: (x, y, z, _n, ao, _t, o) => {
      const d = noise(x * 6, y * 4, z * 6 + 20), g = noise(x * 19, y * 19, z * 19);
      const c = lerp3(base, [0.075, 0.07, 0.035], smooth(0.45, 0.8, d) * 0.7);
      const e = 0.62 + 0.55 * g + (Math.abs(Math.abs(x) - J[B.legL][0] - 0.075 * q) < 0.004 ? 0.22 : 0) - (1 - ao) * 0.2;
      const bl = smooth(0.7, 0.86, noise(x * 8 + 40, y * 8, z * 8));
      [o.r, o.g, o.b] = lerp3([c[0] * e, c[1] * e, c[2] * e], [0.09, 0.016, 0.012], bl * 0.7);
      o.mat = 2; o.rough = 0.92;
    },
  };
}
/** farrapos pendurados */
function rags(S: Sculpture, from: V3[], c: V3, seed: number, len: number, w = 0.05): void {
  const R = rand(seed);
  for (const f of from) {
    const s = S.stick(f, [f[0] * 0.2, f[1], f[2] * 0.2]), l = len * (0.5 + R()), k = 0.6 + R() * 0.5, tw = R() * 6;
    const side = norm([s.n[2], 0, -s.n[0]]);
    S.sheet(3, 6, s.bone, (u, v) => {
      const x = (u - 0.5) * w * k * (1 - 0.75 * v * (0.6 + 0.4 * Math.sin(v * 14 + tw))), o = 0.008 + 0.012 * Math.sin(v * 5 + tw + u * 2) * v;
      const g = 0.55 + 0.6 * noise(u * 5 + tw, v * 9, seed);
      return { p: [s.p[0] + side[0] * x + s.n[0] * o, s.p[1] - v * l, s.p[2] + side[2] * x + s.n[2] * o], c: [c[0] * g, c[1] * g, c[2] * g], mat: 2, rough: 0.95 };
    });
  }
}

const BONE_A = rgb('#8a6a44'), BONE_B = rgb('#e6d3a6'), PETAL_IN = rgb('#8a2a26'), PETAL_OUT = rgb('#deae7c'), SHELF_IN = rgb('#8a6644'), SHELF_OUT = rgb('#d9b176');
const AMBER = rgb('#d9983f'), FLESHRIM = rgb('#8a3626');

function claws(S: Sculpture, J: Joints, side: 1 | -1, k: number, len: number): void {
  const m = side > 0 ? (p: V3) => p : mir;
  for (const f of fingers(m(J[B.foreL]), m(J[B.handL]), side, k)) S.spike({ at: lerp3(f.b, f.c, 0.8), dir: sub(f.c, f.b), len: len * k, r: f.r * 0.75, bend: [-side * 0.25, 0, 0.1], bone: side > 0 ? B.handL : B.handR, base: BONE_A, tip: BONE_B, rough: 0.35, nu: 5 });
}
function spikesOn(S: Sculpture, pts: Array<[V3, V3]>, len: number, r: number, seed: number, up = 0.5): void {
  const R = rand(seed);
  for (const [f, t] of pts) {
    const s = S.stick(f, t), l = len * (0.55 + R() * 0.8);
    S.spike({ at: add(s.p, s.n, -0.008), dir: add(s.n, [0, up, 0]), bend: [(R() - 0.5) * 0.3, 0.35 * up, (R() - 0.5) * 0.3], len: l, r: r * (0.7 + R() * 0.6), bone: s.bone, base: BONE_A, tip: BONE_B, rough: 0.5 });
  }
}
function tendrils(S: Sculpture, pts: Array<[V3, V3]>, len: number, seed: number, c: V3): void {
  const R = rand(seed);
  for (const [f, t] of pts) {
    const s = S.stick(f, t);
    S.spike({ at: add(s.p, s.n, -0.005), dir: add(s.n, [R() - 0.5, 0.7, R() - 0.5], 0.7), bend: [(R() - 0.5) * 0.9, (R() - 0.2) * 0.6, (R() - 0.5) * 0.9], len: len * (0.5 + R()), r: 0.006 + R() * 0.004, bone: s.bone, base: [c[0] * 0.5, c[1] * 0.35, c[2] * 0.35], tip: c, rough: 0.4, nv: 7, wob: 0.008, blunt: 0.35 });
  }
}
/** pontos ao acaso numa caixa, projetados para o eixo do corpo */
function scatter(n: number, seed: number, lo: V3, hi: V3, axis: (p: V3) => V3): Array<[V3, V3]> {
  const R = rand(seed), o: Array<[V3, V3]> = [];
  for (let i = 0; i < n; i++) { const p: V3 = [lo[0] + R() * (hi[0] - lo[0]), lo[1] + R() * (hi[1] - lo[1]), lo[2] + R() * (hi[2] - lo[2])]; o.push([p, axis(p)]); }
  return o;
}
function shelves(S: Sculpture, pts: Array<[V3, V3]>, len: number, seed: number, fine: number, o: { in?: V3; out?: V3; spread?: number; lift?: number } = {}): void {
  const R = rand(seed);
  pts.forEach(([f, t], i) => {
    const s = S.stick(f, t), l = len * (0.6 + R() * 0.75);
    S.petal({ at: add(s.p, s.n, -l * 0.12), dir: add(s.n, [0, o.lift ?? 0.15, 0]), up: [(R() - 0.5) * 0.3, 1, (R() - 0.5) * 0.3], len: l, spread: o.spread ?? 2.5, curl: 0.12 + R() * 0.25, ruffle: 0.1, inner: o.in ?? SHELF_IN, outer: o.out ?? SHELF_OUT, bone: s.bone, seed: seed * 31 + i, fine });
  });
}
/** flor de cordyceps que rebenta a cara em duas metades */
function bloom(S: Sculpture, J: Joints, k: number, fine: number, seed: number, inn = PETAL_IN, out = PETAL_OUT): void {
  const h = J[B.head], c: V3 = [0, h[1] + 0.085 * Math.max(1, k), h[2] + 0.055 * Math.max(1, k * 1.1)], R = rand(seed);
  for (const s of [-1, 1]) {
    const rows: Array<[number, number, number, number, number]> = [[0.45, -0.3, 0.085, 0.022, 1.5], [0.18, 1, 0.1, 0.02, 1.2], [0.25, 0.75, 0.105, 0, 1.25], [0.95, 0.35, 0.125, -0.012, 1.35], [1.0, -0.2, 0.1, 0.006, 1.15], [0.55, 1.0, 0.13, -0.03, 1.3], [1.1, 0.1, 0.14, -0.045, 1.5], [0.8, 0.7, 0.15, -0.055, 1.4]];
    rows.forEach(([x, y, l, z, sp], i) => S.petal({ at: [c[0] + s * 0.01, c[1], c[2] + z + 0.02], dir: [s * x, y, 0.35 - i * 0.07], up: [-s * 0.25, 0.1, 1], len: l * k * (0.92 + R() * 0.16), spread: sp, curl: 0.35 - i * 0.03, ruffle: 0.13, waves: 4 + (i % 3), inner: inn, outer: out, bone: B.head, seed: seed + i * 7 + (s > 0 ? 100 : 0), fine }));
  }
  for (let i = 0; i < 9; i++) { // coroa a envolver o crânio
    const a = (i / 9) * Math.PI * 2;
    S.petal({ at: [Math.sin(a) * 0.055, h[1] + 0.14, h[2] - 0.005 + Math.cos(a) * 0.055], dir: [Math.sin(a), 0.75, Math.cos(a) * 0.8], up: [0, 1, 0], len: 0.085 * k, spread: 1.5, curl: -0.15, ruffle: 0.14, inner: [inn[0] * 1.3, inn[1] * 2, inn[2] * 1.6], outer: out, bone: B.head, seed: seed + 300 + i, fine: fine * 0.8 });
  }
}

const HUMAN = { hipY: 0.91, hipX: 0.095, kneeY: 0.5, ankleY: 0.09, legSpread: 0.05, chestY: 1.25, neckY: 1.47, headY: 1.55, shX: 0.19, shY: 1.43, elbow: [0.32, 1.16, -0.03] as V3, wrist: [0.42, 0.9, 0.04] as V3 };

function carveAll(S: Sculpture, J: Joints, c: number, w: number, d: number, hk: number[]): void {
  const y = J[B.head][1];
  S.carve([-w, -0.01, -d], [w, y - 0.045, d + 0.08], (w > 0.7 ? 0.0165 : 0.0135) * c);
  S.carve([-0.14 * hk[2], y - 0.06, -0.15 * hk[2]], [0.14 * hk[2], y + 0.28 * hk[2], 0.2 * hk[2]], 0.0068 * c);
  void hk;
}

type Maker = (c: number, fine: number) => Sculpture;
function finish(J: Joints, make: Maker, soft: boolean, head: CreatureModel['head'], body: CreatureModel['body']): CreatureModel {
  const lo = make(2.1, 0.5).geometry();
  return { hi: soft ? lo : make(1, 1).geometry(), lo, J, head, body };
}

function lurker(soft: boolean): CreatureModel {
  const J = joints(HUMAN), s: Shape = { limb: 0.86, torso: 0.93, belly: 0, gaunt: 1, claw: 1, handL: 1.12, handR: 1.12 };
  const tone: Tone = { pale: rgb('#b09a80'), red: rgb('#7c2b22'), dark: rgb('#3a2620'), amount: 0.95 };
  const make: Maker = (c, fine) => {
    const S = new Sculpture([
      { prims: [...flesh(J, s), ...skull(J, { open: 0.022 })], disp: gauntDisp(J, 1), dispMax: 0.02, paint: fleshPaint(tone, J) },
      trousers(J, s, 0.3, rgb('#46525a'), 0.62),
    ]);
    carveAll(S, J, c, 0.62, 0.24, [1, 1, 1]);
    teeth(S, J, { open: 0.022, seed: 4, n: 11 });
    eyes(S, J, [0.72, 0.72, 0.66]);
    // ligaduras cruzadas no peito
    const rag = rgb('#6d6450');
    const wrap = (y0: number, slope: number, ph: number) => S.strap(Array.from({ length: 30 }, (_, i) => { const a = (i / 29) * Math.PI * 2 + ph, y = y0 + Math.sin(a) * slope; return { from: [Math.sin(a) * 0.215, y, Math.cos(a) * 0.215] as V3, to: [0, y, 0] as V3 }; }), 0.055, 0.006, rag, { frayed: 0.45 });
    wrap(1.24, 0.1, 0.4); wrap(1.29, -0.12, 1.1); wrap(1.17, 0.05, 2.2); wrap(1.35, 0.06, 0);
    rags(S, [[0.4, 1.12, 0.1], [-0.4, 1.14, 0.15], [0.2, 1.1, 0.4], [-0.15, 1.12, 0.4], [0.25, 1.1, -0.4], [-0.3, 1.13, -0.3], [0.5, 1.0, 0], [-0.5, 1.0, 0.05]], rag, 5, 0.17);
    // meia coroa de fungo do lado esquerdo da cabeça
    const h = J[B.head];
    for (let i = 0; i < 7; i++) { const a = -0.4 + i * 0.52; S.petal({ at: [0.028 + Math.sin(a) * 0.045, h[1] + 0.165, h[2] + Math.cos(a) * 0.065], dir: [0.6 + Math.sin(a) * 0.6, 0.75, Math.cos(a) * 0.8], up: [0, 1, 0.1], len: 0.075 + (i % 3) * 0.018, spread: 1.7, curl: 0.05, ruffle: 0.16, inner: SHELF_IN, outer: PETAL_OUT, bone: B.head, seed: 60 + i, fine }); }
    tendrils(S, scatter(9, 8, [-0.15, h[1] + 0.1, -0.12], [0.02, h[1] + 0.3, 0.1], () => [0, h[1] + 0.12, 0]), 0.075, 3, SHELF_OUT);
    shelves(S, scatter(7, 21, [0.02, 1.3, -0.5], [0.22, 1.5, -0.4], (p) => [p[0] * 0.6, p[1], 0]), 0.085, 12, fine);
    spikesOn(S, [...scatter(5, 31, [0.12, 1.6, -0.3], [0.3, 1.7, 0.1], () => [0.19, 1.43, 0]), ...scatter(5, 32, [-0.3, 1.6, -0.3], [-0.12, 1.7, 0.1], () => [-0.19, 1.43, 0])], 0.075, 0.011, 7);
    for (const m of [1, -1]) spikesOn(S, [0.25, 0.45, 0.65].map((t) => { const p = lerp3(J[B.foreL], J[B.handL], t); return [[m * (p[0] + 0.2), p[1], -0.1], [m * p[0], p[1], p[2]]] as [V3, V3]; }), 0.06, 0.009, 40 + m, 0.2);
    claws(S, J, 1, 1.12, 0.026); claws(S, J, -1, 1.12, 0.026);
    return S;
  };
  return finish(J, make, soft, { at: [0, J[B.head][1] + 0.09, 0.03], r: 0.165 }, { w: 0.6, h: 1.4, d: 0.5 });
}

function screamer(soft: boolean): CreatureModel {
  const J = joints({ ...HUMAN, elbow: [0.34, 1.17, -0.03], wrist: [0.46, 0.9, 0.05], legSpread: 0.09 });
  const s: Shape = { limb: 0.95, torso: 0.98, belly: 0, gaunt: 1, claw: 1.4, handL: 1.3, handR: 1.15 };
  const tone: Tone = { pale: rgb('#b8a48c'), red: rgb('#84362c'), dark: rgb('#46302a'), amount: 0.8 };
  const make: Maker = (c, fine) => {
    const S = new Sculpture([
      { prims: [...flesh(J, s), ...skull(J, { open: 0.05, noEyes: true })], disp: gauntDisp(J, 0.9, 0.005), dispMax: 0.02, paint: fleshPaint(tone, J) },
      trousers(J, s, 0.56, rgb('#3c4038'), 0.35),
    ]);
    carveAll(S, J, c, 0.66, 0.24, [1, 1, 1]);
    teeth(S, J, { open: 0.05, seed: 9, long: 1.5, n: 10 });
    bloom(S, J, 1.02, fine, 11);
    for (const m of [1, -1]) {
      shelves(S, scatter(8, 50 + m, [m * 0.14, 1.42, -0.22], [m * 0.36, 1.62, 0.22], () => [m * 0.19, 1.42, 0]), 0.07, 13 + m, fine);
      spikesOn(S, [0.1, 0.3, 0.5, 0.7].map((t) => { const p = lerp3(J[B.foreL], J[B.handL], t); return [[m * (p[0] + 0.2), p[1], 0.02], [m * p[0], p[1], p[2]]] as [V3, V3]; }), m > 0 ? 0.095 : 0.05, 0.012, 44 + m, 0.7);
    }
    tendrils(S, [...scatter(14, 71, [-0.3, 1.5, -0.3], [0.3, 1.66, -0.02], (p) => [p[0] * 0.7, 1.4, 0]), ...scatter(8, 72, [-0.12, 1.8, -0.15], [0.12, 1.95, 0.05], () => [0, 1.67, 0])], 0.09, 15, rgb('#c98a62'));
    tendrils(S, scatter(16, 73, [-0.3, 0.12, -0.2], [0.3, 0.42, 0.2], (p) => [Math.sign(p[0]) * 0.17, p[1], 0]), 0.05, 16, rgb('#6d6a3c'));
    claws(S, J, 1, 1.3, 0.042); claws(S, J, -1, 1.15, 0.032);
    return S;
  };
  return finish(J, make, soft, { at: [0, J[B.head][1] + 0.1, 0.05], r: 0.19 }, { w: 0.62, h: 1.4, d: 0.5 });
}

function spitter(soft: boolean): CreatureModel {
  const J = joints(HUMAN), s: Shape = { limb: 0.88, torso: 0.95, belly: 0.05, gaunt: 1, claw: 1, handL: 1.12, handR: 1.12 };
  const tone: Tone = { pale: rgb('#ac9678'), red: rgb('#83392a'), dark: rgb('#40291f'), amount: 0.9 };
  const make: Maker = (c, fine) => {
    const S = new Sculpture([
      { prims: [...flesh(J, s), ...skull(J, { open: 0.045 })], disp: gauntDisp(J, 0.9), dispMax: 0.02, paint: fleshPaint(tone, J) },
      trousers(J, s, 0.32, rgb('#3e483f'), 0.6),
    ]);
    carveAll(S, J, c, 0.62, 0.24, [1, 1, 1]);
    teeth(S, J, { open: 0.045, seed: 14, n: 10 });
    eyes(S, J, [0.68, 0.62, 0.5]);
    // cachos de esporos: grandes nas costas, pequenos nos ombros, flanco e testa
    const sacs = (pts: Array<[V3, V3]>, r: number, seed: number) => { const R = rand(seed); for (const [f, t] of pts) { const q = S.stick(f, t); S.sac(q.p, q.n, r * (0.45 + R() * 0.75), q.bone, AMBER, FLESHRIM, fine); } };
    for (const [x, y, r] of [[0.075, 1.36, 0.098], [-0.09, 1.33, 0.092], [0.02, 1.2, 0.082], [-0.13, 1.19, 0.07], [0.14, 1.23, 0.068], [0, 1.47, 0.07], [0.16, 1.44, 0.06], [-0.17, 1.44, 0.062], [-0.05, 1.08, 0.05], [0.09, 1.09, 0.048]]) { const q = S.stick([x, y, -0.5], [x * 0.7, y, 0]); S.sac(q.p, q.n, r, q.bone, AMBER, FLESHRIM, fine * 1.2); }
    sacs(scatter(30, 81, [-0.24, 1.02, -0.5], [0.24, 1.52, -0.45], (p) => [p[0] * 0.8, p[1], 0]), 0.04, 5);
    for (const m of [1, -1]) sacs(scatter(16, 82 + m, [m * 0.12, 1.42, -0.2], [m * 0.36, 1.62, 0.24], () => [m * 0.2, 1.42, 0]), 0.034, 6 + m);
    sacs(scatter(18, 85, [-0.22, 1.05, 0.4], [-0.05, 1.2, 0.45], (p) => [p[0], p[1], 0]), 0.03, 8);
    sacs(scatter(9, 86, [0.02, J[B.head][1] + 0.12, 0.2], [0.08, J[B.head][1] + 0.19, 0.25], () => [0.03, J[B.head][1] + 0.13, 0]), 0.02, 9);
    for (const m of [1, -1]) sacs(scatter(9, 88 + m, [m * 0.5, 0.95, -0.1], [m * 0.6, 1.2, 0.12], (p) => [m * (0.42 - (p[1] - 0.9) * 0.38), p[1], 0]), 0.018, 12 + m);
    tendrils(S, [...scatter(10, 91, [0.02, 1.76, 0], [0.12, 1.86, 0.12], () => [0.03, 1.66, 0.03]), ...scatter(14, 92, [-0.3, 1.5, -0.3], [0.3, 1.66, 0.1], (p) => [p[0] * 0.7, 1.4, 0])], 0.07, 21, AMBER);
    // cabelo ralo e baba
    const R = rand(77), h = J[B.head];
    for (let i = 0; i < 90 * fine; i++) { const a = R() * 6.28, q = S.stick([Math.sin(a) * 0.3, h[1] + 0.13 + R() * 0.25, h[2] - 0.05 + Math.cos(a) * 0.24], [0, h[1] + 0.12, h[2]]); if (q.n[2] > 0.55) continue; S.spike({ at: q.p, dir: add([q.n[0] * 0.35, -0.75, q.n[2] * 0.35 - 0.2], q.n, 0.2), bend: [0, -0.3, 0], len: 0.07 + R() * 0.05, r: 0.0045, bone: B.head, base: [0.06, 0.05, 0.04], tip: [0.1, 0.085, 0.065], nu: 3, nv: 3, rough: 0.7 }); }
    for (let i = 0; i < 5; i++) S.spike({ at: [(R() - 0.5) * 0.05, h[1] - 0.035, h[2] + 0.09], dir: [0, -1, 0.1], len: 0.08 + R() * 0.14, r: 0.0035, bone: B.jaw, base: [0.5, 0.42, 0.2], tip: [0.45, 0.4, 0.2], rough: 0.08, nu: 4 });
    rags(S, [[0.4, 0.98, 0.2], [-0.4, 1, 0.2], [0.1, 0.99, 0.5], [-0.12, 0.98, 0.5], [0.3, 0.98, -0.4], [-0.3, 1, -0.4], [0.02, 1, -0.5]], rgb('#4d5138'), 25, 0.15, 0.07);
    claws(S, J, 1, 1.12, 0.018); claws(S, J, -1, 1.12, 0.018);
    return S;
  };
  return finish(J, make, soft, { at: [0, J[B.head][1] + 0.09, 0.03], r: 0.165 }, { w: 0.66, h: 1.4, d: 0.62 });
}

const HEAVY = { hipY: 0.88, hipX: 0.135, kneeY: 0.47, ankleY: 0.09, legSpread: 0.08, chestY: 1.24, neckY: 1.47, headY: 1.52, shX: 0.29, shY: 1.43, elbow: [0.45, 1.14, -0.02] as V3, wrist: [0.53, 0.84, 0.06] as V3 };

function bloater(soft: boolean): CreatureModel {
  const J = joints(HEAVY), s: Shape = { limb: 1.62, torso: 1.62, belly: 0.75, gaunt: 0, claw: 1.4, handL: 1.6, handR: 1.35 };
  const tone: Tone = { pale: rgb('#ad917a'), red: rgb('#85402f'), dark: rgb('#46302a'), amount: 0.85 };
  const make: Maker = (c, fine) => {
    const S = new Sculpture([
      { prims: [...flesh(J, s), ...skull(J, { open: 0.03, w: 1.15, big: 1.2, noEyes: true })], disp: gauntDisp(J, 0.12, 0.009), dispMax: 0.024, paint: fleshPaint(tone, J) },
      trousers(J, s, 0.52, rgb('#3a3d33'), 0.3),
    ]);
    carveAll(S, J, c, 0.82, 0.36, [1, 1, 1.25]);
    teeth(S, J, { open: 0.03, seed: 19, long: 1.7, w: 1.15, big: 1.2 });
    bloom(S, J, 1.2, fine, 23, rgb('#6e3b2c'), rgb('#c98d5c'));
    const inn = rgb('#80624a'), out = rgb('#cda674');
    for (const m of [1, -1]) {
      for (let k = 0; k < 6; k++) for (let i = 0; i < 5; i++) { // placas em telha nos ombros
        const a = -1.2 + i * 0.6, y = 1.55 - k * 0.055, r = 0.3 + 0.1;
        const q = S.stick([m * (0.27 + Math.cos(a) * r), y, Math.sin(a) * r], [m * 0.3, y - 0.04, 0]);
        S.petal({ at: add(q.p, q.n, -0.02), dir: add(q.n, [0, 0.15, 0]), up: [0, 1, 0], len: 0.105, spread: 2.2, curl: -0.15, ruffle: 0.09, inner: inn, outer: out, bone: m > 0 ? B.armL : B.armR, seed: 400 + k * 9 + i, fine: fine * 0.8 });
      }
      shelves(S, scatter(26, 101 + m, [m * 0.05, 1.18, 0.5], [m * 0.3, 1.42, 0.55], (p) => [p[0] * 0.8, p[1], 0]), 0.085, 33 + m, fine * 0.7, { in: inn, out, lift: -0.35 });
      shelves(S, scatter(16, 105 + m, [m * 0.05, 1.18, -0.6], [m * 0.3, 1.5, -0.55], (p) => [p[0] * 0.8, p[1], 0]), 0.13, 35 + m, fine * 0.8, { in: inn, out, lift: 0.5 });
      shelves(S, scatter(9, 110 + m, [m * 0.45, 0.55, -0.1], [m * 0.5, 0.82, 0.2], (p) => [m * 0.17, p[1], 0]), 0.075, 37 + m, fine * 0.7, { in: inn, out });
      spikesOn(S, scatter(m > 0 ? 9 : 5, 115 + m, [m * 0.72, 0.82, -0.1], [m * 0.75, 1.1, 0.1], (p) => [m * (0.53 - (p[1] - 0.84) * 0.27), p[1], 0]), m > 0 ? 0.13 : 0.08, 0.02, 38 + m, 0.6);
      spikesOn(S, scatter(7, 117 + m, [m * 0.4, 0.15, -0.15], [m * 0.42, 0.42, 0.2], (p) => [m * 0.19, p[1], 0]), 0.06, 0.013, 39 + m, 0.4);
    }
    const R = rand(120);
    for (const [f, t] of [...scatter(26, 121, [-0.3, 0.98, 0.6], [0.3, 1.18, 0.62], (p) => [p[0], p[1], 0]), ...scatter(14, 122, [-0.28, 1.05, -0.6], [0.28, 1.3, -0.6], (p) => [p[0], p[1], 0])]) { const q = S.stick(f, t); S.sac(q.p, q.n, 0.01 + R() * 0.018, q.bone, rgb('#d9b878'), rgb('#8a4a34'), fine * 0.8); }
    for (let i = 0; i < 7; i++) { const q = S.stick([0, 1.06 + i * 0.07, -0.6], [0, 1.06 + i * 0.07, 0]); S.sac(q.p, q.n, 0.026, q.bone, rgb('#d9b878'), rgb('#8a3a2a'), fine); }
    S.strap(Array.from({ length: 18 }, (_, i) => { const t = i / 17; return { from: [0.36 - t * 0.72, 1.06 + t * 0.36, -0.6] as V3, to: [(0.36 - t * 0.72) * 0.7, 1.06 + t * 0.36, 0] as V3 }; }), 0.045, 0.008, rgb('#4c4a35'));
    claws(S, J, 1, 1.6, 0.05); claws(S, J, -1, 1.35, 0.035);
    return S;
  };
  return finish(J, make, soft, { at: [0, J[B.head][1] + 0.12, 0.06], r: 0.21 }, { w: 0.92, h: 1.45, d: 0.72 });
}

function chimera(soft: boolean): CreatureModel {
  const J = joints({ ...HEAVY, shX: 0.3, elbow: [0.5, 1.12, -0.04], wrist: [0.6, 0.78, 0.08], headY: 1.44, neckY: 1.42 });
  for (const b of [B.head, B.jaw, B.neck]) J[b] = [0, J[b][1], J[b][2] + 0.09];
  const s: Shape = { limb: 1.5, torso: 1.5, belly: 0.35, gaunt: 1, claw: 2, handL: 1.7, handR: 1.5 };
  const tone: Tone = { pale: rgb('#a88672'), red: rgb('#8a2f2c'), dark: rgb('#42201f'), amount: 1.15 };
  const make: Maker = (c, fine) => {
    const extra: Prim[] = [];
    for (const m of [(p: V3) => p, mir]) { // segundo par de braços
      const L = m !== mir, S1 = m(J[B.arm2L]), E1 = m(J[B.fore2L]), W1 = m([J[B.fore2L][0] + 0.02, J[B.fore2L][1] - 0.24, 0.05]), a = L ? B.arm2L : B.arm2R, f = L ? B.fore2L : B.fore2R;
      extra.push(ell(S1, [0.055, 0.06, 0.055], a, 0.05), cone(S1, E1, 0.043, 0.032, a), cone(E1, W1, 0.035, 0.022, f), ...hand(E1, W1, f, L ? 1 : -1, 1));
    }
    // duas cabeças absorvidas nos ombros
    const lost = (x: number, y: number, z: number, g: number): Prim[] => {
      const q = (a: number, b: number, d: number): V3 => [x + a * g, y + b * g, z + d * g];
      return [ell(q(0, 0.06, 0), [0.075 * g, 0.088 * g, 0.085 * g], B.chest, 0.03), ell(q(0, -0.01, 0.035), [0.05 * g, 0.05 * g, 0.045 * g], B.chest, 0.03), cone(q(-0.03, -0.075, 0.05), q(0.03, -0.075, 0.05), 0.018 * g, 0.018 * g, B.chest, 0.025), cone(q(0, -0.05, 0), q(0, -0.16, -0.05), 0.05 * g, 0.07 * g, B.chest, 0.05),
        ...[-1, 1].map((e) => cut({ ...ell(q(e * 0.03, 0.035, 0.078), [0.02 * g, 0.018 * g, 0.028 * g], B.chest, 0.01), tag: 9 })), cut({ ...ell(q(0, -0.035, 0.078), [0.025 * g, 0.028 * g, 0.035 * g], B.chest, 0.01), tag: 9 }), cut({ ...cone(q(0, 0.015, 0.088), q(0, 0.002, 0.09), 0.006 * g, 0.009 * g, B.chest, 0.008), tag: 9 })];
    };
    const heads = [...lost(0.2, 1.55, 0.09, 1.02), ...lost(-0.21, 1.6, 0.05, 1.05)];
    const S = new Sculpture([
      { prims: [...flesh(J, s), ...extra, ...skull(J, { open: 0.11, w: 1.35, big: 1.5, noEyes: true }), ...heads], disp: gauntDisp(J, 1.5, 0.009), dispMax: 0.03, paint: fleshPaint(tone, J) },
      trousers(J, s, 0.58, rgb('#363630'), 0.3),
    ]);
    S.carve([-0.95, -0.01, -0.36], [0.95, 1.4, 0.46], 0.0175 * c);
    S.carve([-0.42, 1.36, -0.3], [0.42, 1.86, 0.46], 0.0095 * c);
    teeth(S, J, { open: 0.11, seed: 29, long: 2.6, w: 1.35, big: 1.5, n: 11 });
    bloom(S, J, 1.25, fine, 41, rgb('#6e3b2c'), rgb('#cfa468'));
    for (const m of [1, -1]) {
      // cornos e placas ósseas nas costas
      S.spike({ at: [m * 0.23, 1.5, -0.12], dir: [m * 0.5, 1, -0.25], bend: [m * -0.75, 0.25, 0.55], len: 0.24, r: 0.042, bone: B.chest, base: BONE_A, tip: BONE_B, nu: 9, nv: 8, rough: 0.55, wob: 0.006 });
      S.spike({ at: [m * 0.3, 1.46, -0.05], dir: [m * 1, 0.6, -0.1], bend: [0, 0.5, 0], len: 0.2, r: 0.028, bone: B.chest, base: BONE_A, tip: BONE_B, nu: 7, nv: 6, rough: 0.55 });
      shelves(S, scatter(9, 130 + m, [m * 0.08, 1.28, -0.6], [m * 0.32, 1.52, -0.55], (p) => [p[0] * 0.8, p[1], 0]), 0.16, 43 + m, fine, { lift: 0.55, spread: 2 });
      for (let i = 0; i < 5; i++) { // costelas à mostra
        const y = 1.27 - i * 0.048, q = S.stick([m * 0.16, y, 0.6], [m * 0.14, y, 0]);
        S.spike({ at: q.p, dir: [m * 0.7, 0.35, 0.35], bend: [m * 0.1, 0.25, -0.7], len: 0.17 - i * 0.012, r: 0.015, bone: B.chest, base: BONE_B, tip: BONE_A, rough: 0.45, nu: 7, nv: 6 });
      }
      shelves(S, scatter(8, 134 + m, [m * 0.45, 0.5, -0.1], [m * 0.5, 0.85, 0.2], (p) => [m * 0.17, p[1], 0]), 0.07, 45 + m, fine * 0.7);
      spikesOn(S, scatter(8, 136 + m, [m * 0.78, 0.85, -0.12], [m * 0.8, 1.15, 0.12], (p) => [m * (0.58 - (p[1] - 0.8) * 0.27), p[1], 0.02]), 0.13, 0.02, 47 + m, 0.7);
      spikesOn(S, scatter(8, 138 + m, [m * 0.4, 0.15, -0.15], [m * 0.42, 0.45, 0.2], (p) => [m * 0.19, p[1], 0]), 0.07, 0.014, 49 + m, 0.4);
    }
    spikesOn(S, Array.from({ length: 9 }, (_, i) => [[0, 1.0 + i * 0.055, -0.7], [0, 1.0 + i * 0.055, 0]] as [V3, V3]), 0.09, 0.02, 51, 0.3);
    // lâmina óssea no braço direito
    const W = mir(J[B.handL]);
    S.sheet(8, 14, B.handR, (u, v) => {
      const g = u * Math.PI * 2, wd = 0.062 * (1 - v ** 2.2) + 0.002, th = 0.02 * (1 - v);
      return { p: [W[0] - 0.02 + Math.cos(g) * th + 0.16 * v * v, W[1] + 0.1 - v * 0.62, W[2] + 0.02 + Math.sin(g) * wd + 0.16 * Math.sin(v * 2.4)], c: lerp3(BONE_A, BONE_B, Math.min(1, v * 1.4 * (0.75 + 0.4 * noise(u * 9, v * 14, 2)))), mat: 3, rough: 0.4 };
    });
    const R = rand(140);
    for (const [f, t] of [...scatter(12, 141, [0.2, 1.3, 0.35], [0.5, 1.6, 0.4], () => [0.28, 1.4, 0]), ...scatter(7, 142, [-0.12, 1.0, 0.6], [0.15, 1.12, 0.62], (p) => [p[0], p[1], 0]), ...scatter(8, 143, [-0.25, 1.1, -0.6], [0.25, 1.3, -0.6], (p) => [p[0], p[1], 0])]) { const q = S.stick(f, t); S.sac(q.p, q.n, 0.02 + R() * 0.035, q.bone, rgb('#dca86a'), rgb('#8a3a2a'), fine); }
    tendrils(S, [...scatter(26, 144, [-0.35, 1.7, -0.3], [0.35, 1.9, 0.1], (p) => [p[0] * 0.7, 1.45, 0]), ...scatter(20, 145, [-0.4, 0.95, -0.6], [0.4, 1.4, -0.5], (p) => [p[0] * 0.6, p[1], 0])], 0.13, 53, rgb('#9c4a40'));
    claws(S, J, 1, 1.7, 0.075); claws(S, J, -1, 1.5, 0.05);
    return S;
  };
  return finish(J, make, soft, { at: [0, J[B.head][1] + 0.1, 0.17], r: 0.23 }, { w: 1.05, h: 1.5, d: 0.8 });
}

const MAKERS: Record<EnemyArchetype, (soft: boolean) => CreatureModel> = { runner: lurker, clicker: screamer, spitter, brute: bloater, chimera };
const cache = new Map<EnemyArchetype, CreatureModel>();
/** cada modelo é esculpido uma só vez */
export function creatureModel(a: EnemyArchetype, soft: boolean): CreatureModel {
  let m = cache.get(a);
  if (!m) { m = MAKERS[a](soft); cache.set(a, m); }
  return m;
}
export function clearCreatureCache(): void {
  for (const m of cache.values()) { m.hi.dispose(); m.lo.dispose(); }
  cache.clear();
}
