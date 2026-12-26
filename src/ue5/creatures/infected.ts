/** Os cinco infetados: corpos reais convertidos por `tools/models`, com o fungo, os esporos e os ossos esculpidos por cima. */
import * as THREE from 'three';
import type { EnemyArchetype } from '../../game/gameRules';
import { bodyFile, type BodyFile } from '../models/library';
import { B, mir, type Joints } from './biped';
import { Sculpture, lerp3, noise, norm, rand, rgb, type V3 } from './sculpt';

export interface CreatureModel {
  hi: THREE.BufferGeometry;
  lo: THREE.BufferGeometry;
  J: Joints;
  /** centro e raio da zona de tiro certeiro, no espaço de repouso */
  head: { at: V3; r: number };
  body: { w: number; h: number; d: number };
}

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

const BONE_A = rgb('#8a6a44'), BONE_B = rgb('#e6d3a6'), PETAL_IN = rgb('#8a2a26'), PETAL_OUT = rgb('#deae7c'), SHELF_IN = rgb('#a07a54'), SHELF_OUT = rgb('#e2bd86');
const AMBER = rgb('#d9983f'), FLESHRIM = rgb('#8a3626');

/** boca rasgada sobre a cara do modelo: fundo escuro, gengivas e dentes assentes na pele */
function maw(S: Sculpture, f: BodyFile, o: { y: number; w: number; h: number; long: number; n: number; seed: number; z?: number }): void {
  const { z, front } = f.meta.face, R = rand(o.seed), y0 = f.meta.face.top - o.y;
  const on = (x: number, y: number, k: number): V3 => { const q = S.stick([x, y, front + 0.12], [x * 0.5, y, z - 0.02]); return add(q.p, q.n, k); };
  const rim = (a: number, k: number): [number, number] => [Math.cos(a) * o.w * k, y0 + (Math.sin(a) * (Math.sin(a) > 0 ? 0.8 : 1) - 0.25 * Math.cos(a) ** 2) * o.h * k];
  S.sheet(22, 5, B.head, (u, v) => {
    const a = u * Math.PI * 2, k = v * 1.18, lip = Math.exp(-(((v - 0.84) / 0.12) ** 2)), [x, y] = rim(a, k);
    const c = lerp3([0.012, 0.003, 0.003], [0.24, 0.05, 0.04], Math.min(1, Math.max(0, (v - 0.55) * 2.6)));
    return { p: on(x, y, 0.0015 + lip * 0.004 - (v > 0.95 ? 0.004 : 0)), c, mat: 3, rough: 0.22 };
  });
  for (const up of [1, -1]) for (let i = 0; i < o.n; i++) {
    if (R() < 0.08) continue;
    const t = (i + 0.5) / o.n, a = up > 0 ? Math.PI * (0.06 + 0.88 * t) : -Math.PI * (0.06 + 0.88 * t), [x, y] = rim(a, 0.86), p = on(x, y, 0.001);
    const c = 0.55 + R() * 0.35, len = o.long * (0.7 + R() * 0.6) * (0.55 + 0.45 * Math.abs(Math.sin(a)));
    S.spike({ at: p, dir: [(R() - 0.5) * 0.35 - Math.cos(a) * 0.3, -up, 0.22], bend: [0, 0, -0.25], len, r: 0.0042 + o.long * 0.05, bone: up > 0 ? B.head : B.jaw, base: [0.36 * c, 0.2 * c, 0.1 * c], tip: [0.85 * c, 0.74 * c, 0.52 * c], rough: 0.25, nu: 6, nv: 3, blunt: o.long > 0.015 ? 0 : 0.5 });
  }
}
/** farrapos pendurados */
function rags(S: Sculpture, from: Array<V3 | [V3, V3]>, c: V3, seed: number, len: number, w = 0.05): void {
  const R = rand(seed);
  for (const f of from) {
    const s = f.length === 2 ? S.stick(f[0], f[1]) : S.stick(f, [f[0] * 0.2, f[1], f[2] * 0.2]), l = len * (0.5 + R()), k = 0.6 + R() * 0.5, tw = R() * 6;
    const side = norm([s.n[2], 0, -s.n[0]]);
    S.sheet(3, 6, s.bone, (u, v) => {
      const x = (u - 0.5) * w * k * (1 - 0.75 * v * (0.6 + 0.4 * Math.sin(v * 14 + tw))), o = 0.008 + 0.012 * Math.sin(v * 5 + tw + u * 2) * v;
      const g = 0.55 + 0.6 * noise(u * 5 + tw, v * 9, seed);
      return { p: [s.p[0] + side[0] * x + s.n[0] * o, s.p[1] - v * l, s.p[2] + side[2] * x + s.n[2] * o], c: [c[0] * g, c[1] * g, c[2] * g], mat: 2, rough: 0.95 };
    });
  }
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
function shelves(S: Sculpture, pts: Array<[V3, V3]>, len: number, seed: number, fine: number, o: { in?: V3; out?: V3; spread?: number; lift?: number; thick?: number } = {}): void {
  const R = rand(seed);
  pts.forEach(([f, t], i) => {
    const s = S.stick(f, t), l = len * (0.6 + R() * 0.75);
    S.petal({ at: add(s.p, s.n, -l * 0.12), dir: add(s.n, [0, o.lift ?? 0.15, 0]), up: [(R() - 0.5) * 0.3, 1, (R() - 0.5) * 0.3], len: l, spread: o.spread ?? 2.5, curl: 0.12 + R() * 0.25, ruffle: o.thick ? 0.05 : 0.1, thick: o.thick, inner: o.in ?? SHELF_IN, outer: o.out ?? SHELF_OUT, bone: s.bone, seed: seed * 31 + i, fine });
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


/** garras nas pontas dos dedos do próprio modelo */
function claws(S: Sculpture, f: BodyFile, len: number, r = 0.0062, side = 0): void {
  for (const [bone, at, dir] of f.meta.tips) {
    if (side && at[0] * side < 0) continue;
    S.spike({ at: add(at, dir, 0.004), dir, bend: [0, -0.1, 0.25], len, r, bone, base: BONE_A, tip: BONE_B, rough: 0.35, nu: 6 });
  }
}
/** pontos à volta de um membro, de `a` para `b`; `turn` é o ângulo central (0 = frente, π/2 = para fora) */
function around(a: V3, b: V3, n: number, seed: number, t0: number, t1: number, turn = 0, open = Math.PI): Array<[V3, V3]> {
  const R = rand(seed), out: Array<[V3, V3]> = [], sg = a[0] < 0 ? -1 : 1;
  for (let i = 0; i < n; i++) {
    const q = lerp3(a, b, t0 + (t1 - t0) * ((i + R()) / n)), g = turn + (R() - 0.5) * 2 * open;
    out.push([add(q, [Math.sin(g) * sg * 0.32, (R() - 0.5) * 0.04, Math.cos(g) * 0.32]), q]);
  }
  return out;
}
const sacs = (S: Sculpture, pts: Array<[V3, V3]>, r: number, seed: number, fine: number, core = AMBER, rim = FLESHRIM) => {
  const R = rand(seed);
  for (const [f, t] of pts) { const q = S.stick(f, t); S.sac(q.p, q.n, r * (0.45 + R() * 0.75), q.bone, core, rim, fine); }
};

type Grow = (S: Sculpture, f: BodyFile, J: Joints, fine: number, v: number) => void;
/** juntas para as peças da cara: base do crânio medida a partir do topo da cabeça */
function faceJoints(f: BodyFile, g = 1): Joints {
  const J = f.meta.J.map((p) => [...p] as V3), { top, z } = f.meta.face;
  J[B.head] = [0, top - 0.213 * g, z - 0.005];
  return J;
}

/** quatro feitios: coroa de fungo de um lado; crânio nu com o fungo no ombro; cara tomada; costas em cogumelo */
const lurker: Grow = (S, f, J, fine, v) => {
  const F = faceJoints(f), h = F[B.head], top = f.meta.face.top;
  maw(S, f, { y: 0.172, w: 0.036, h: 0.022, long: 0.013, n: 11, seed: 4 });
  // meia coroa de fungo do lado esquerdo da cabeça
  for (let i = 0; v === 0 && i < 9; i++) {
    const a = -0.5 + i * 0.44, q = S.stick([0.05 + Math.sin(a) * 0.2, top + 0.02 + 0.03 * Math.cos(i), h[2] + Math.cos(a) * 0.2], [0.02, top - 0.07, h[2]]);
    S.petal({ at: add(q.p, q.n, -0.006), dir: add(q.n, [0.35, 0.35, 0]), up: [0, 1, 0.1], len: 0.06 + (i % 3) * 0.016, spread: 1.9, curl: 0.05, ruffle: 0.16, inner: SHELF_IN, outer: PETAL_OUT, bone: B.head, seed: 60 + i, fine });
  }
  if (v === 0) {
    tendrils(S, scatter(12, 8, [-0.16, top - 0.02, -0.14], [0.03, top + 0.12, 0.1], () => [0, top - 0.07, h[2]]), 0.075, 3, SHELF_OUT);
    shelves(S, scatter(9, 21, [0.02, 1.26, -0.5], [0.22, 1.45, -0.4], (p) => [p[0] * 0.6, p[1], 0]), 0.085, 12, fine);
  } else if (v === 1) {
    const sh = mir(J[B.armL]);
    shelves(S, scatter(16, 25, [sh[0] - 0.12, sh[1] - 0.06, -0.24], [sh[0] + 0.12, sh[1] + 0.22, 0.2], () => sh), 0.1, 17, fine, { thick: 0.2 });
    sacs(S, scatter(9, 26, [-0.12, top - 0.1, -0.2], [-0.04, top + 0.04, 0.1], () => [0, top - 0.08, h[2]]), 0.02, 18, fine);
  } else if (v === 2) {
    shelves(S, scatter(11, 27, [-0.02, top - 0.12, 0.3], [0.1, top + 0.02, 0.34], (p) => [p[0] * 0.4, p[1], h[2]]), 0.05, 19, fine, { lift: -0.4, spread: 2 });
    tendrils(S, scatter(16, 28, [-0.05, top - 0.2, 0.25], [0.14, top - 0.05, 0.3], (p) => [p[0] * 0.4, p[1], h[2]]), 0.055, 20, rgb('#9c4a40'));
  } else {
    shelves(S, scatter(30, 29, [-0.24, 1.0, -0.5], [0.24, 1.5, -0.45], (p) => [p[0] * 0.8, p[1], 0]), 0.11, 23, fine, { thick: 0.24, lift: -0.2 });
    tendrils(S, scatter(9, 30, [-0.1, top, -0.12], [0.1, top + 0.1, 0.02], () => [0, top - 0.08, h[2]]), 0.05, 24, SHELF_OUT);
  }
  for (const m of [1, -1]) {
    if (v === 1 && m > 0 || v === 2) continue;
    const M = m > 0 ? (p: V3) => p : mir, sh = M(J[B.armL]), el = M(J[B.foreL]), wr = M(J[B.handL]);
    spikesOn(S, scatter(5, 31 + m, [sh[0] - 0.09, sh[1] + 0.15, -0.2], [sh[0] + 0.09, sh[1] + 0.25, 0.1], () => sh), 0.07, 0.011, 7 + m);
    spikesOn(S, around(el, wr, 4, 40 + m, 0.15, 0.7, 2.2, 0.4), 0.055, 0.009, 40 + m, 0.2);
  }
  claws(S, f, 0.022);
};

const screamer: Grow = (S, f, J, fine) => {
  const F = faceJoints(f), top = f.meta.face.top;
  maw(S, f, { y: 0.172, w: 0.034, h: 0.03, long: 0.02, n: 9, seed: 9 });
  bloom(S, F, 1.0, fine, 11);
  for (const m of [1, -1]) {
    const M = m > 0 ? (p: V3) => p : mir, sh = M(J[B.armL]), el = M(J[B.foreL]), wr = M(J[B.handL]);
    shelves(S, scatter(8, 50 + m, [sh[0] - 0.12, sh[1] + 0.02, -0.22], [sh[0] + 0.14, sh[1] + 0.2, 0.18], () => sh), 0.07, 13 + m, fine);
    spikesOn(S, around(el, wr, 5, 44 + m, 0.05, 0.75, 1.9, 0.5), m > 0 ? 0.095 : 0.05, 0.012, 44 + m, 0.7);
    tendrils(S, around(M(J[B.shinL]), M(J[B.footL]), 9, 73 + m, 0.1, 0.8), 0.05, 16 + m, rgb('#6d6a3c'));
  }
  tendrils(S, [...scatter(14, 71, [-0.3, 1.46, -0.3], [0.3, 1.6, -0.02], (p) => [p[0] * 0.7, 1.36, 0]), ...scatter(8, 72, [-0.12, top, -0.15], [0.12, top + 0.12, 0.05], () => [0, top - 0.09, 0.02])], 0.09, 15, rgb('#c98a62'));
  claws(S, f, 0.042, 0.007, 1); claws(S, f, 0.03, 0.007, -1);
};

const spitter: Grow = (S, f, J, fine) => {
  const F = faceJoints(f), h = F[B.head], top = f.meta.face.top, dy = J[B.armL][1] - 1.43;
  maw(S, f, { y: 0.166, w: 0.031, h: 0.026, long: 0.012, n: 9, seed: 14 });
  // cachos de esporos: grandes nas costas, pequenos nos ombros, flanco e testa
  for (const [x, y, r] of [[0.075, 1.36, 0.098], [-0.09, 1.33, 0.092], [0.02, 1.2, 0.082], [-0.13, 1.19, 0.07], [0.14, 1.23, 0.068], [0, 1.47, 0.07], [0.16, 1.44, 0.06], [-0.17, 1.44, 0.062], [-0.05, 1.08, 0.05], [0.09, 1.09, 0.048]]) { const q = S.stick([x, y + dy, -0.5], [x * 0.7, y + dy, 0]); S.sac(q.p, q.n, r, q.bone, AMBER, FLESHRIM, fine * 1.3); }
  sacs(S, scatter(30, 81, [-0.24, 1.02, -0.5], [0.24, 1.5, -0.45], (p) => [p[0] * 0.8, p[1], 0]), 0.04, 5, fine);
  sacs(S, scatter(18, 85, [-0.22, 1.08, 0.4], [-0.05, 1.24, 0.45], (p) => [p[0], p[1], 0]), 0.03, 8, fine);
  sacs(S, scatter(10, 86, [0.02, top - 0.09, 0.3], [0.09, top - 0.02, 0.33], (p) => [p[0] * 0.5, p[1] - 0.04, h[2]]), 0.02, 9, fine);
  for (const m of [1, -1]) {
    const M = m > 0 ? (p: V3) => p : mir, sh = M(J[B.armL]);
    sacs(S, scatter(16, 82 + m, [sh[0] - 0.1, sh[1] + 0.02, -0.18], [sh[0] + 0.12, sh[1] + 0.2, 0.2], () => sh), 0.034, 6 + m, fine);
    sacs(S, around(M(J[B.foreL]), M(J[B.handL]), 9, 88 + m, 0, 0.8), 0.018, 12 + m, fine);
  }
  tendrils(S, [...scatter(10, 91, [0.02, top - 0.02, 0], [0.12, top + 0.1, 0.12], () => [0.03, top - 0.1, 0.03]), ...scatter(14, 92, [-0.3, 1.5, -0.3], [0.3, 1.62, 0.1], (p) => [p[0] * 0.7, 1.38, 0])], 0.07, 21, AMBER);
  // cabelo ralo e baba
  const R = rand(77);
  for (let i = 0; i < 260 * fine; i++) {
    const a = R() * 6.28, q = S.stick([Math.sin(a) * 0.3, top - 0.08 + R() * 0.25, h[2] - 0.05 + Math.cos(a) * 0.24], [0, top - 0.09, h[2]]);
    if (q.n[2] > 0.55 || q.bone !== B.head) continue;
    S.spike({ at: q.p, dir: add([q.n[0] * 0.35, -0.9, q.n[2] * 0.35 - 0.1], q.n, 0.12), bend: [-q.n[0] * 0.25, -0.3, 0], len: 0.05 + R() * 0.035, r: 0.0035, bone: B.head, base: rgb('#1d1610'), tip: rgb('#3a2d20'), rough: 0.5, nu: 3, nv: 3 });
  }
  for (let i = 0; i < 5; i++) S.spike({ at: [(R() - 0.5) * 0.04, h[1] + 0.028, f.meta.face.front - 0.012], dir: [0, -1, 0.1], len: 0.05 + R() * 0.1, r: 0.0016, bone: B.jaw, base: [0.5, 0.42, 0.2], tip: [0.45, 0.4, 0.2], rough: 0.08, nu: 4 });
  const w = J[B.legL][1] + 0.1;
  rags(S, [[0.4, w, 0.2], [-0.4, w + 0.02, 0.2], [0.1, w, 0.5], [-0.12, w, 0.5], [0.3, w, -0.4], [-0.3, w + 0.02, -0.4], [0.02, w + 0.02, -0.5]], rgb('#4d5138'), 25, 0.15, 0.07);
  claws(S, f, 0.018);
};

const bloater: Grow = (S, f, J, fine) => {
  const F = faceJoints(f, 1.12), inn = rgb('#6b432e'), out = rgb('#c08d5c');
  maw(S, f, { y: 0.2, w: 0.048, h: 0.036, long: 0.026, n: 9, seed: 19 });
  bloom(S, F, 1.22, fine, 23, rgb('#6e3b2c'), rgb('#c98d5c'));
  const sy = J[B.armL][1], hip = J[B.hips][1];
  for (const m of [1, -1]) {
    const M = m > 0 ? (p: V3) => p : mir, sh = M(J[B.armL]), el = M(J[B.foreL]), wr = M(J[B.handL]), up = m > 0 ? B.armL : B.armR;
    for (let k = -2; k < 6; k++) for (let i = 0; i < 6; i++) { // placas em telha nos ombros
      const a = -1.5 + i * 0.6, q = S.stick([sh[0] + m * Math.cos(a) * 0.4, sy + 0.17 - k * 0.06, sh[2] + Math.sin(a) * 0.4], [sh[0], sy + 0.02 - k * 0.045, sh[2]]);
      S.petal({ at: add(q.p, q.n, -0.02), dir: add([q.n[0] * 0.55, -0.55, q.n[2] * 0.55], [0, 0, 0]), up: add(q.n, [0, 0.35, 0]), len: 0.125, spread: 2.5, curl: 0.16, ruffle: 0.045, thick: 0.3, inner: inn, outer: out, bone: up, seed: 400 + k * 9 + i, fine: fine * 0.6 });
    }
    shelves(S, scatter(26, 101 + m, [m * 0.05, sy - 0.2, 0.5], [m * 0.3, sy + 0.08, 0.55], (p) => [p[0] * 0.8, p[1], 0]), 0.085, 33 + m, fine * 0.6, { in: inn, out, thick: 0.28, lift: -1.1, spread: 2.3 });
    shelves(S, scatter(26, 105 + m, [m * 0.05, sy - 0.3, -0.6], [m * 0.3, sy + 0.1, -0.55], (p) => [p[0] * 0.8, p[1], 0]), 0.13, 35 + m, fine * 0.65, { in: inn, out, thick: 0.28, lift: -1.1, spread: 2.4 });
    shelves(S, around(M(J[B.legL]), M(J[B.shinL]), 10, 110 + m, 0.25, 0.85, 1.4, 0.8), 0.075, 37 + m, fine * 0.7, { in: inn, out, thick: 0.28, lift: -0.8 });
    spikesOn(S, around(el, wr, m > 0 ? 11 : 6, 115 + m, 0, 0.9, 1.7, 0.9), m > 0 ? 0.13 : 0.08, 0.02, 38 + m, 0.6);
    spikesOn(S, around(M(J[B.shinL]), M(J[B.footL]), 8, 117 + m, 0.05, 0.75, 1, 1.4), 0.06, 0.013, 39 + m, 0.4);
  }
  const gold = rgb('#d9b878');
  sacs(S, [...scatter(28, 121, [-0.3, hip + 0.02, 0.6], [0.3, hip + 0.2, 0.62], (p) => [p[0], p[1], 0]), ...scatter(16, 122, [-0.28, hip + 0.05, -0.6], [0.28, sy - 0.1, -0.6], (p) => [p[0], p[1], 0])], 0.026, 120, fine * 0.8, gold, rgb('#8a4a34'));
  for (let i = 0; i < 7; i++) { const y = hip + 0.05 + i * 0.065, q = S.stick([0, y, -0.6], [0, y, 0]); S.sac(q.p, q.n, 0.026, q.bone, gold, rgb('#8a3a2a'), fine); }
  S.strap(Array.from({ length: 18 }, (_, i) => { const t = i / 17, x = 0.32 - t * 0.64, y = hip + 0.05 + t * 0.33; return { from: [x, y, -0.6] as V3, to: [x * 0.7, y, 0] as V3 }; }), 0.045, 0.008, rgb('#4c4a35'));
  claws(S, f, 0.045, 0.011);
};

const chimera: Grow = (S, f, J, fine) => {
  const sy = J[B.armL][1], hip = J[B.hips][1], top = f.meta.face.top;
  maw(S, f, { y: 0.2, w: 0.085, h: 0.07, long: 0.05, n: 9, seed: 29 });
  shelves(S, scatter(10, 129, [-0.14, top - 0.02, 0.05], [0.14, top + 0.14, 0.3], (p) => [p[0] * 0.5, top - 0.14, 0]), 0.1, 41, fine, { in: rgb('#6e3b2c'), out: rgb('#cfa468'), spread: 2 });
  for (const m of [1, -1]) {
    const M = m > 0 ? (p: V3) => p : mir, el = M(J[B.foreL]), wr = M(J[B.handL]);
    // cornos e placas ósseas nas costas
    const c = S.stick([m * 0.2, top + 0.2, -0.16], [m * 0.17, sy - 0.1, -0.05]);
    S.spike({ at: add(c.p, c.n, -0.02), dir: [m * 0.5, 1, -0.25], bend: [m * -0.75, 0.25, 0.55], len: 0.26, r: 0.042, bone: B.chest, base: BONE_A, tip: BONE_B, nu: 9, nv: 8, rough: 0.55, wob: 0.006 });
    const d = S.stick([m * 0.4, top + 0.1, -0.08], [m * 0.24, sy - 0.05, -0.02]);
    S.spike({ at: add(d.p, d.n, -0.015), dir: [m, 0.6, -0.1], bend: [0, 0.5, 0], len: 0.2, r: 0.028, bone: B.chest, base: BONE_A, tip: BONE_B, nu: 7, nv: 6, rough: 0.55 });
    shelves(S, scatter(11, 130 + m, [m * 0.08, sy - 0.12, -0.6], [m * 0.32, sy + 0.12, -0.55], (p) => [p[0] * 0.8, p[1], 0]), 0.13, 43 + m, fine, { lift: -0.6, spread: 2.2, thick: 0.26 });
    shelves(S, around(M(J[B.legL]), M(J[B.shinL]), 8, 134 + m, 0.3, 0.9, 1.4, 0.8), 0.07, 45 + m, fine * 0.7);
    spikesOn(S, around(el, wr, 10, 136 + m, 0, 0.9, 1.9, 0.8), 0.14, 0.02, 47 + m, 0.7);
    spikesOn(S, around(M(J[B.shinL]), M(J[B.footL]), 8, 138 + m, 0, 0.7, 1, 1.4), 0.07, 0.014, 49 + m, 0.4);
  }
  spikesOn(S, Array.from({ length: 9 }, (_, i) => { const y = hip + 0.03 + (i * (sy - hip)) / 9; return [[0, y, -0.7], [0, y, 0]] as [V3, V3]; }), 0.09, 0.02, 51, 0.3);
  // lâmina óssea no braço direito
  const W = mir(J[B.handL]), E = mir(J[B.foreL]), ax = norm([W[0] - E[0], W[1] - E[1], W[2] - E[2]]);
  S.sheet(8, 14, B.handR, (u, v) => {
    const g = u * Math.PI * 2, wd = 0.062 * (1 - v ** 2.2) + 0.002, th = 0.02 * (1 - v), l = -0.12 + v * 0.62;
    return { p: [W[0] - 0.035 + ax[0] * l + Math.cos(g) * th + 0.12 * v * v, W[1] + ax[1] * l, W[2] + 0.01 + ax[2] * l + Math.sin(g) * wd + 0.1 * Math.sin(v * 2.4)], c: lerp3(BONE_A, BONE_B, Math.min(1, v * 1.4 * (0.75 + 0.4 * noise(u * 9, v * 14, 2)))), mat: 3, rough: 0.4 };
  });
  sacs(S, [...scatter(12, 141, [0.2, sy - 0.1, 0.35], [0.45, sy + 0.12, 0.4], () => [0.25, sy, 0]), ...scatter(8, 143, [-0.25, sy - 0.3, -0.6], [0.25, sy - 0.1, -0.6], (p) => [p[0], p[1], 0])], 0.034, 140, fine);
  tendrils(S, [...scatter(28, 144, [-0.35, top, -0.3], [0.35, top + 0.15, 0.1], (p) => [p[0] * 0.7, sy - 0.05, 0]), ...scatter(20, 145, [-0.4, hip, -0.6], [0.4, sy, -0.5], (p) => [p[0] * 0.6, p[1], 0])], 0.13, 53, rgb('#9c4a40'));
  claws(S, f, 0.075, 0.012, 1); claws(S, f, 0.05, 0.012, -1);
};

interface Spec { grow: Grow; r: number; front: number; body: CreatureModel['body'] }
const SPEC: Record<EnemyArchetype, Spec> = {
  runner: { grow: lurker, r: 0.165, front: 0, body: { w: 0.6, h: 1.4, d: 0.5 } },
  clicker: { grow: screamer, r: 0.19, front: 0.03, body: { w: 0.62, h: 1.4, d: 0.5 } },
  spitter: { grow: spitter, r: 0.165, front: 0, body: { w: 0.66, h: 1.4, d: 0.62 } },
  brute: { grow: bloater, r: 0.21, front: 0.03, body: { w: 0.92, h: 1.45, d: 0.72 } },
  chimera: { grow: chimera, r: 0.23, front: 0.08, body: { w: 1.05, h: 1.5, d: 0.8 } },
};
const cache = new Map<string, CreatureModel>();
/** quantos feitios há de cada um */
export const VARIANTS: Partial<Record<EnemyArchetype, number>> = { runner: 4 };
/** cada modelo é montado uma só vez; precisa de `loadLibrary()` feito */
export function creatureModel(a: EnemyArchetype, soft: boolean, variant = 0): CreatureModel {
  let m = cache.get(a + variant);
  if (!m) {
    const f = bodyFile(a), s = SPEC[a], J = f.meta.J, make = (part: 'hi' | 'lo', fine: number) => { const S = new Sculpture([], f.parts[part]); s.grow(S, f, J, fine, variant); return S.geometry(); };
    const lo = make('lo', 0.5), { top, z } = f.meta.face;
    m = { lo, hi: soft ? lo : make('hi', 1), J, head: { at: [0, top - 0.12, z + s.front], r: s.r }, body: s.body };
    cache.set(a + variant, m);
  }
  return m;
}
export function clearCreatureCache(): void {
  for (const m of cache.values()) { m.hi.dispose(); m.lo.dispose(); }
  cache.clear();
}
