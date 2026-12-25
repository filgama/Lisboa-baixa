/** O sobrevivente: blusão de ganga, henley, mochila de lona com rolo de cama, coldre e ligaduras. */
import * as THREE from 'three';
import { B, joints, mir, type Joints } from './biped';
import { Sculpture, lerp3, noise, norm, rand, rgb, ridge, smooth, type Layer, type Prim, type V3 } from './sculpt';

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cone = (a: V3, b: V3, r: number, r2: number, bone: number, k = 0.03, tag = 0): Prim => ({ t: 'cone', a, b, r, r2, bone, k, tag });
const ell = (a: V3, r: V3, bone: number, k = 0.04, rot?: V3, tag = 0): Prim => ({ t: 'ell', a, r, b: rot, bone, k, tag });
const box = (a: V3, r: V3, bone: number, round = 0.02, rot?: V3, tag = 0, k = 0.012): Prim => ({ t: 'box', a, r, b: rot, round, bone, k, tag });

export const SURVIVOR_J: Joints = joints({ hipY: 0.92, hipX: 0.095, kneeY: 0.5, ankleY: 0.1, legSpread: 0.045, chestY: 1.24, neckY: 1.475, headY: 1.555, shX: 0.2, shY: 1.425, elbow: [0.31, 1.15, -0.025], wrist: [0.385, 0.895, 0.045] });
const J = SURVIVOR_J;
const dirL = norm([J[B.handL][0] - J[B.foreL][0], J[B.handL][1] - J[B.foreL][1], J[B.handL][2] - J[B.foreL][2]]);
/** centro do punho fechado, relativo ao pulso; o eixo do que se segura é z */
export const FIST_L: V3 = add([dirL[0] * 0.078, dirL[1] * 0.078, dirL[2] * 0.078], [-1, 0, 0], 0.026);
export const FIST_R: V3 = mir(FIST_L);

function fist(left: boolean): Prim[] {
  const m = left ? (p: V3) => p : mir, bone = left ? B.handL : B.handR, W = J[B.handL], d = dirL, P: Prim[] = [];
  P.push(ell(m(add(W, d, 0.045)), [0.017, 0.048, 0.04], bone, 0.02, [0, 0, (left ? 1 : -1) * Math.atan2(d[0], -d[1])], 6));
  for (let i = 0; i < 4; i++) {
    const z = 0.03 - i * 0.0195, a = add(add(W, d, 0.088), [0.004, 0, z]), b = add(add(W, d, 0.108), [-0.026, 0, z]), c = add(add(W, d, 0.084), [-0.05, 0, z]), e = add(add(W, d, 0.062), [-0.04, 0, z]);
    P.push(cone(m(a), m(b), 0.0108, 0.0102, bone, 0.01, 6), cone(m(b), m(c), 0.0102, 0.0096, bone, 0.006, 6), cone(m(c), m(e), 0.0096, 0.0085, bone, 0.005, 6));
  }
  P.push(cone(m(add(add(W, d, 0.03), [-0.012, 0, 0.032])), m(add(add(W, d, 0.062), [-0.036, 0, 0.044])), 0.0135, 0.0118, bone, 0.015, 6), cone(m(add(add(W, d, 0.062), [-0.036, 0, 0.044])), m(add(add(W, d, 0.088), [-0.052, 0, 0.032])), 0.0116, 0.0095, bone, 0.008, 6));
  return P;
}

let made: THREE.BufferGeometry | null = null;
export function survivorGeometry(soft: boolean): THREE.BufferGeometry {
  return (made ??= sculptSurvivor(soft));
}
function sculptSurvivor(soft: boolean): THREE.BufferGeometry {
  const c = soft ? 1.9 : 1, fine = soft ? 0.5 : 1;
  const h = J[B.head], hy = h[1], hz = h[2], both = (f: (m: (p: V3) => V3, L: boolean) => void) => { f((p) => p, true); f(mir, false); };
  const SK = rgb('#b98463'), RED = rgb('#96523c'), BEARD = rgb('#2f231b'), HAIR = rgb('#2c2019'), HAIR2 = rgb('#54402f');
  const at = (x: number, y: number, z: number): V3 => [x, hy + y, hz + z];

  const skin: Prim[] = [ell(at(0, 0.125, -0.008), [0.077, 0.096, 0.096], B.head), ell(at(0, 0.055, 0.032), [0.058, 0.066, 0.058], B.head, 0.035), cone([0, 1.42, -0.02], at(0, 0.01, -0.012), 0.062, 0.057, B.neck, 0.04)];
  both((m) => {
    skin.push(cone(m(at(0.06, 0.035, -0.005)), m(at(0.028, -0.018, 0.068)), 0.018, 0.018, B.head, 0.03));
    skin.push(ell(m(at(0.044, 0.07, 0.062)), [0.02, 0.015, 0.018], B.head, 0.025), cone(m(at(0.012, 0.107, 0.087)), m(at(0.052, 0.108, 0.068)), 0.0095, 0.0085, B.head, 0.016));
    skin.push({ ...ell(m(at(0.031, 0.09, 0.09)), [0.0165, 0.0075, 0.012], B.head, 0.01), sub: true });
    skin.push(ell(m(at(0.078, 0.078, -0.012)), [0.009, 0.028, 0.017], B.head, 0.008, m === mir ? [0, -0.45, 0] : [0, 0.45, 0]));
  });
  skin.push(cone(at(0, 0.1, 0.086), at(0, 0.062, 0.108), 0.0085, 0.0125, B.head, 0.014), ell(at(0, 0.059, 0.098), [0.0165, 0.008, 0.011], B.head, 0.01));
  skin.push(cone(at(-0.018, 0.03, 0.084), at(0.018, 0.03, 0.084), 0.0085, 0.0085, B.head, 0.012), ell(at(0, -0.012, 0.075), [0.022, 0.018, 0.016], B.head, 0.02), { ...cone(at(-0.022, 0.0295, 0.0955), at(0.022, 0.0295, 0.0955), 0.0025, 0.0025, B.head, 0.006), sub: true });
  skin.push(...fist(true), ...fist(false));
  both((m, L) => skin.push(cone(m(lerp3(J[B.foreL], J[B.handL], 0.8)), m(J[B.handL]), 0.028, 0.026, L ? B.foreL : B.foreR, 0.02)));

  const body: Layer = {
    prims: skin, dispMax: 0.006,
    disp: (x, y, z) => (noise(x * 60, y * 60, z * 60) - 0.5) * 0.0018 + (y > hy + 0.1 && z > hz + 0.06 ? ridge(x * 12, y * 60, 1) * 0.0012 : 0),
    paint: (x, y, z, _n, ao, tag, o) => {
      const u = y - hy, w = z - hz, ax = Math.abs(x), n = noise(x * 70, y * 70, z * 70);
      const jaw = tag === 6 ? 0 : smooth(0.062, 0.03, u + ax * -0.35 + 0.012) * smooth(-0.03, 0.02, w) * smooth(-0.075, -0.03, u) + (Math.abs(u - 0.046) < 0.01 && ax < 0.03 && w > 0.07 ? 0.85 : 0);
      const lip = Math.abs(u - 0.0295) < 0.0085 && ax < 0.02 && w > 0.07 ? 0.8 : 0;
      const red = 0.25 * smooth(0.4, 0.8, noise(x * 22, y * 22, z * 22)) + (w > 0.09 && u > 0.05 && u < 0.08 ? 0.3 : 0) + (tag === 6 ? 0.25 : 0);
      let k = lerp3(SK, RED, Math.min(1, red + lip * 0.5));
      k = lerp3(k, BEARD, Math.min(0.9, jaw * (0.62 + 0.5 * n) * (1 - lip)));
      const brow = ax > 0.01 && ax < 0.055 && Math.abs(u - 0.113 + ax * 0.06) < 0.0062 && w > 0.055 ? 0.85 : 0;
      k = lerp3(k, HAIR, brow);
      const dirt = smooth(0.55, 0.8, noise(x * 14 + 3, y * 14, z * 14)) * 0.35;
      [o.r, o.g, o.b] = lerp3(k, [0.1, 0.07, 0.05], dirt + (1 - ao) * 0.15);
      o.mat = 0; o.rough = 0.62;
    },
  };
  const DEN = rgb('#45525f'), DEN2 = rgb('#6a7178'), MUD = rgb('#5a4730'), HEN = rgb('#6b5546');
  const denim = (base: V3, seams: (x: number, y: number, z: number) => number): Layer['paint'] => (x, y, z, _n, ao, _t, o) => {
    const wear = smooth(0.5, 0.85, noise(x * 16, y * 13, z * 16) * 0.6 + noise(x * 45, y * 45, z * 45) * 0.4 + (ao - 0.8) * 0.4), mud = smooth(0.5, 0.78, noise(x * 5 + 8, y * 5, z * 5)) * 0.6;
    const s = seams(x, y, z), k = lerp3(lerp3(base, DEN2, wear * 0.55 + s * 0.5), MUD, mud);
    const g = 0.85 + 0.3 * noise(x * 90, y * 90, z * 90);
    [o.r, o.g, o.b] = [k[0] * g, k[1] * g, k[2] * g]; o.mat = 2; o.rough = 0.85;
  };
  // henley
  const henley: Layer = {
    prims: [ell([0, 1.0, 0.005], [0.145, 0.14, 0.102], B.spine, 0.05), ell([0, 1.24, 0.005], [0.168, 0.2, 0.118], B.chest, 0.07), ell([0, 1.38, -0.01], [0.15, 0.085, 0.095], B.chest, 0.05), cone([0, 1.42, -0.015], [0, 1.468, -0.012], 0.076, 0.07, B.neck, 0.03)],
    dispMax: 0.01, disp: (x, y, z) => (noise(x * 12, y * 30, z * 12) - 0.5) * 0.011,
    cut: (x, y, z) => (z > 0 ? Math.max(-1, y - 1.462 + Math.max(0, 0.035 - Math.abs(x)) * 2.2) : y - 1.475),
    paint: (x, y, z, _n, _ao, _t, o) => { const g = 0.75 + 0.5 * noise(x * 30, y * 30, z * 30) - (Math.abs(x) < 0.013 && Math.abs(Math.abs(x) - 0.012) < 0.002 ? 0.3 : 0); [o.r, o.g, o.b] = [HEN[0] * g, HEN[1] * g, HEN[2] * g]; o.mat = 2; o.rough = 0.92; },
  };
  const jk: Prim[] = [ell([0, 1.05, 0], [0.188, 0.17, 0.14], B.spine, 0.06), ell([0, 1.25, 0], [0.2, 0.2, 0.146], B.chest, 0.07), ell([0, 1.37, -0.02], [0.19, 0.1, 0.12], B.chest, 0.06), cone([0, 0.955, 0], [0, 0.985, 0], 0.001, 0.001, B.hips, 0.001)];
  jk[3] = ell([0, 0.968, 0], [0.19, 0.034, 0.145], B.hips, 0.02, undefined, 2);
  both((m, L) => {
    const a = L ? B.armL : B.armR, f = L ? B.foreL : B.foreR, S = m(J[B.armL]), E = m(J[B.foreL]), W = m(J[B.handL]);
    jk.push(cone(m([0.05, 1.462, -0.03]), S, 0.055, 0.056, B.chest, 0.05), ell(S, [0.066, 0.068, 0.07], a, 0.05), cone(S, E, 0.064, 0.053, a, 0.03), cone(E, lerp3(E, W, 0.86), 0.057, 0.046, f, 0.03), cone(lerp3(E, W, 0.8), lerp3(E, W, 0.92), 0.05, 0.049, f, 0.008, 2));
  });
  const jacket: Layer = {
    prims: jk, dispMax: 0.018,
    disp: (x, y, z) => { const ax = Math.abs(x), arm = smooth(0.2, 0.26, ax); return (noise(x * 14, y * (16 + 26 * arm), z * 14) - 0.5) * (0.013 + 0.012 * arm) + (noise(x * 40, y * 40, z * 40) - 0.5) * 0.003 - (Math.abs(ax - 0.095) < 0.0035 && z > 0 && y < 1.3 ? 0.002 : 0) + (z > 0 && ax > 0.075 && ax < 0.14 && y > 1.24 && y < 1.325 ? 0.004 : 0); },
    cut: (x, y, z) => Math.max(z > 0 ? 0.05 + 0.03 * smooth(1.3, 1.45, y) - Math.abs(x + 0.004) : -1, 0.935 - y, Math.abs(x) < 0.09 ? y - 1.472 : -1),
    paint: denim(DEN, (x, y, z) => { const ax = Math.abs(x); return (Math.abs(ax - 0.095) < 0.004 && z > 0) || (Math.abs(y - 1.327) < 0.004 && z > 0 && ax < 0.17) || Math.abs(y - 0.992) < 0.003 || (ax < 0.075 && z > 0) ? 0.7 : 0; }),
  };
  // jeans
  const jn: Prim[] = [ell([0, 0.955, -0.002], [0.163, 0.11, 0.12], B.hips, 0.04)];
  both((m, L) => { const H = m(J[B.legL]), K = m(J[B.shinL]), A = m(J[B.footL]); jn.push(cone(H, K, 0.096, 0.067, L ? B.legL : B.legR, 0.05), cone(K, A, 0.066, 0.06, L ? B.shinL : B.shinR, 0.03), ell(add(m(J[B.legL]), [0, 0.0, -0.045]), [0.085, 0.085, 0.07], B.hips, 0.04)); });
  const jeans: Layer = {
    prims: jn, dispMax: 0.016,
    disp: (x, y, z) => { const kn = Math.exp(-(((y - J[B.shinL][1]) / 0.1) ** 2)), an = smooth(0.32, 0.12, y); return (noise(x * 13, y * 36, z * 13) - 0.5) * 0.016 * (0.4 + kn + an * 1.1) + (noise(x * 8, y * 8, z * 8) - 0.5) * 0.01; },
    cut: (_x, y) => Math.max(0.1 - y, y - 1.02), paint: denim(rgb('#3a4049'), (x, _y, z) => (Math.abs(z + 0.004) < 0.004 && Math.abs(x) > 0.12 ? 0.6 : 0)),
  };
  const LEA = rgb('#5b3520'), BOOT = rgb('#5a4430'), bt: Prim[] = [];
  both((m, L) => { const f = L ? B.footL : B.footR, A = J[B.footL]; bt.push(cone(m([A[0], 0.17, A[2]]), m([A[0], 0.075, A[2] - 0.005]), 0.056, 0.052, f, 0.02), ell(m([A[0] + 0.002, 0.055, A[2] - 0.02]), [0.047, 0.05, 0.062], f, 0.03), cone(m([A[0] + 0.003, 0.075, 0.03]), m([A[0] + 0.014, 0.052, 0.145]), 0.047, 0.042, f, 0.03), box(m([A[0] + 0.007, 0.014, 0.055]), [0.05, 0.016, 0.135], f, 0.014, [0, L ? 0.07 : -0.07, 0], 3, 0.004)); });
  const boots: Layer = { prims: bt, dispMax: 0.004, disp: (x, y, z) => (y < 0.03 ? (Math.sin(z * 260) > 0 ? 0.003 : 0) : (noise(x * 40, y * 40, z * 40) - 0.5) * 0.004), cut: (_x, y) => -y, paint: (x, y, z, _n, _a, tag, o) => { const g = (tag === 3 ? 0.35 : 0.75) + 0.5 * noise(x * 24, y * 24, z * 24); [o.r, o.g, o.b] = [BOOT[0] * g, BOOT[1] * g, BOOT[2] * g]; o.mat = 2; o.rough = 0.75; } };

  // mochila
  const PK = rgb('#5d5a40'), PZ = -0.235;
  const pk: Prim[] = [box([0, 1.2, PZ], [0.158, 0.2, 0.088], B.chest, 0.06), ell([0, 1.13, PZ - 0.05], [0.15, 0.14, 0.075], B.chest, 0.04), box([0, 1.345, PZ - 0.02], [0.165, 0.062, 0.105], B.chest, 0.045, [0.18, 0, 0], 1), box([0, 1.09, PZ - 0.108], [0.098, 0.075, 0.032], B.chest, 0.022, undefined, 2), box([0, 1.15, PZ - 0.116], [0.103, 0.024, 0.035], B.chest, 0.016, [0.12, 0, 0], 1)];
  both((m) => pk.push(box(m([0.178, 1.1, PZ]), [0.036, 0.085, 0.06], B.chest, 0.022, undefined, 2), box(m([0.183, 1.17, PZ]), [0.038, 0.026, 0.064], B.chest, 0.016, undefined, 1)));
  const pack: Layer = { prims: pk, dispMax: 0.014, disp: (x, y, z) => (noise(x * 14, y * 20, z * 14) - 0.5) * 0.017 + (noise(x * 45, y * 45, z * 45) - 0.5) * 0.004, paint: (x, y, z, _n, ao, tag, o) => { const g = (tag === 1 ? 1.12 : 0.95) * (0.65 + 0.6 * noise(x * 12, y * 12, z * 12)) * (0.8 + 0.2 * ao), k = lerp3(PK, rgb('#4d3222'), smooth(0.55, 0.85, noise(x * 7 + 5, y * 7, z * 7)) * 0.7); [o.r, o.g, o.b] = [k[0] * g, k[1] * g, k[2] * g]; o.mat = 2; o.rough = 0.92; } };
  const RY = 1.475, RZ = -0.235, ROLL = rgb('#6d6a55');
  const roll: Layer = { prims: [cone([-0.185, RY, RZ], [0.185, RY, RZ], 0.062, 0.062, B.chest, 0.01)], dispMax: 0.012, disp: (x, y, z) => { const r = Math.hypot(y - RY, z - RZ), a = Math.atan2(y - RY, z - RZ); return (Math.abs(x) > 0.18 ? Math.sin(r * 330 + a) * 0.006 : 0) + (noise(x * 30, y * 14, z * 14) - 0.5) * 0.012 - Math.exp(-(((Math.abs(x) - 0.095) / 0.016) ** 2)) * 0.008; }, cut: (x) => Math.abs(x) - 0.2, paint: (x, y, z, _n, _a, _t, o) => { const g = 0.7 + 0.5 * noise(x * 20, y * 20, z * 20); [o.r, o.g, o.b] = [ROLL[0] * g, ROLL[1] * g, ROLL[2] * g]; o.mat = 2; o.rough = 0.95; } };
  // couro: cinto, bolsas, coldre
  const le: Prim[] = [box([0.165, 0.9, 0.03], [0.026, 0.045, 0.036], B.hips, 0.012), box([0.15, 0.9, -0.065], [0.024, 0.045, 0.034], B.hips, 0.012, [0, 0.5, 0]), box([-0.19, 0.79, 0.01], [0.02, 0.095, 0.042], B.legR, 0.014, [0.08, 0, -0.06]), box([-0.186, 0.845, 0.012], [0.026, 0.03, 0.047], B.legR, 0.012)];
  const leather: Layer = { prims: le, paint: (x, y, z, _n, _a, _t, o) => { const g = 0.7 + 0.6 * noise(x * 30, y * 30, z * 30); [o.r, o.g, o.b] = [LEA[0] * g, LEA[1] * g, LEA[2] * g]; o.mat = 2; o.rough = 0.6; } };

  const hair: Layer = {
    prims: [ell(at(0, 0.134, -0.016), [0.088, 0.101, 0.106], B.head, 0.03), ell(at(0, 0.05, -0.055), [0.066, 0.075, 0.055], B.head, 0.04), ell(at(0.02, 0.185, 0.055), [0.06, 0.035, 0.05], B.head, 0.04)],
    dispMax: 0.02,
    disp: (x, y, z) => { const u = y - hy, w = z - hz, a = Math.atan2(x, w + 0.02); return (Math.sin(a * 21 + noise(x * 16, y * 16, z * 16) * 9 + u * 26) * 0.5 + Math.sin(a * 47 + u * 40 + noise(x * 30, y * 20, z * 30) * 6) * 0.3) * 0.0048 + (noise(x * 24, y * 24, z * 24) - 0.4) * 0.016; },
    cut: (x, y, z) => { const u = y - hy, w = z - hz, ax = Math.abs(x), j = (noise(x * 60, y * 60, z * 60) - 0.5) * 0.022; const line = w > 0.03 ? 0.148 + (0.02 - ax) * 0.12 : w > -0.012 ? 0.118 - (ax > 0.06 ? 0.05 * smooth(0.03, 0.0, w) : 0) : w > -0.045 ? 0.1 : -0.022; return line + j - u; },
    paint: (x, y, z, _n, ao, _t, o) => { const u = y - hy, a = Math.atan2(x, z - hz + 0.02), t = 0.5 + 0.5 * Math.sin(a * 47 + u * 40 + noise(x * 30, y * 20, z * 30) * 6); [o.r, o.g, o.b] = lerp3([HAIR[0] * 0.6, HAIR[1] * 0.6, HAIR[2] * 0.6], HAIR2, t * 0.75 * ao); o.mat = 3; o.rough = 0.62; },
  };
  const S = new Sculpture([body, hair, henley, jacket, jeans, boots, pack, roll, leather]);
  S.carve([-0.5, -0.005, -0.4], [0.5, hy - 0.05, 0.24], 0.0125 * c);
  S.carve([-0.12, hy - 0.06, -0.14], [0.12, hy + 0.24, 0.15], 0.0052 * c);

  // olhos
  for (const s of [-1, 1]) { S.add(new THREE.SphereGeometry(0.0125, 14, 10).translate(s * 0.031, hy + 0.0885, hz + 0.0692), B.head, [0.4, 0.37, 0.34], 3, 0.15); S.add(new THREE.SphereGeometry(0.0058, 10, 8).scale(1, 1, 0.4).translate(s * 0.031, hy + 0.0885, hz + 0.0808), B.head, [0.05, 0.035, 0.02], 3, 0.08); for (const up of [1, -1]) S.add(new THREE.SphereGeometry(0.0141, 14, 6, 0, 6.3, 0, up > 0 ? 1.2 : 0.98).rotateX(up > 0 ? 0.35 : Math.PI - 0.35).translate(s * 0.031, hy + 0.0885, hz + 0.0692), B.head, [SK[0] * 0.62, SK[1] * 0.55, SK[2] * 0.5], 0, 0.6); }
  // cabelo em madeixas e barba curta
  const R = rand(5);
  for (let i = 0; i < 260 * fine; i++) {
    const a = R() * 6.283, e = 0.12 + R() * 1.5, dir: V3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    const q = S.stick(at(dir[0] * 0.3, 0.1 + dir[1] * 0.3, dir[2] * 0.3 - 0.01), at(0, 0.1, -0.01)), u = q.p[1] - hy, w = q.p[2] - hz;
    if (w > 0.045 && u < 0.165) continue;
    if (w > 0.0 && u < 0.115) continue;
    if (u < 0.02 || (Math.abs(q.p[0]) > 0.072 && u < 0.112 && w > -0.03)) continue;
    const back = w < 0, t = R(), k = lerp3(HAIR, HAIR2, t * t);
    S.spike({ at: add(q.p, q.n, -0.006), dir: add([q.n[0] * 0.4 + (R() - 0.3) * 0.5, back ? -0.75 : 0.1, back ? -0.3 : 0.6], q.n, 0.22), bend: [(R() - 0.5) * 0.3, -0.5, back ? 0.1 : 0.1], len: 0.028 + R() * 0.022, r: 0.0065, bone: B.head, base: [k[0] * 0.5, k[1] * 0.5, k[2] * 0.5], tip: k, mat: 3, rough: 0.55, nu: 4, nv: 3, blunt: 0.12 });
  }
  for (let i = 0; i < 420 * fine; i++) {
    const a = (R() - 0.5) * 2.9, y = -0.03 + R() * 0.078, q = S.stick(at(Math.sin(a) * 0.2, y - 0.015, Math.cos(a) * 0.2), at(0, y + 0.01, 0.01)), u = q.p[1] - hy, w = q.p[2] - hz, ax = Math.abs(q.p[0]);
    if (u > 0.022 + ax * 0.75 && !(ax < 0.03 && u > 0.04 && u < 0.053)) continue;
    if (ax < 0.022 && u > 0.018 && u < 0.041) continue;
    if (w < -0.01) continue;
    const k = lerp3(BEARD, rgb('#7a6a58'), R() * 0.45);
    S.spike({ at: q.p, dir: [q.n[0], q.n[1] - 0.9, q.n[2]], len: 0.009 + R() * 0.007, r: 0.0022, bone: B.head, base: k, tip: k, mat: 3, rough: 0.7, nu: 3, nv: 2 });
  }
  // gola
  both((m) => S.sheet(4, 12, B.chest, (u, v) => { const a = 0.35 + v * 2.75, r = 0.088 + u * 0.03, p: V3 = m([Math.sin(a) * r, 1.478 + 0.03 * (1 - u) - 0.03 * u + (a < 1 ? (a - 1) * 0.035 : 0), Math.cos(a) * (r * 0.95) - 0.016]); const g = 0.7 + 0.4 * noise(v * 9, u * 6, 2); return { p, c: [DEN[0] * g, DEN[1] * g, DEN[2] * g], mat: 2, rough: 0.88 }; }));
  // correias
  const STR = rgb('#5d4a2e'), BR = rgb('#5d3a24');
  both((m) => S.strap([[0.105, 1.6, -0.13], [0.108, 1.62, -0.08], [0.11, 1.64, -0.02], [0.112, 1.6, 0.05], [0.115, 1.5, 0.12]].map((p) => ({ from: m(p as V3), to: m([0.1, 1.4, -0.02]) })).concat([1.38, 1.33, 1.28, 1.22, 1.16, 1.1].map((y, i) => ({ from: m([0.125 + i * 0.008, y, 0.3]), to: m([0.12 + i * 0.008, y, 0]) }))), 0.042, 0.009, STR));
  S.strap(Array.from({ length: 9 }, (_, i) => { const x = -0.12 + i * 0.03; return { from: [x, 1.335, 0.3] as V3, to: [x, 1.335, 0] as V3 }; }), 0.022, 0.008, STR);
  for (const x of [-0.07, 0.07]) S.strap([1.53, 1.5, 1.46, 1.41, 1.36, 1.3, 1.24, 1.18, 1.12].map((y) => ({ from: [x, y + 0.01, -0.6] as V3, to: [x, y, -0.2] as V3 })), 0.024, 0.006, BR);
  const ringStrap = (y: number, cx: number, cz: number, w: number, col: V3, tilt = 0) => S.strap(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * 6.283; return { from: [cx + Math.sin(a) * 0.3, y + Math.sin(a) * tilt, cz + Math.cos(a) * 0.3] as V3, to: [cx, y, cz] as V3 }; }), w, 0.006, col, { rough: 0.6 });
  ringStrap(0.925, 0, 0, 0.036, LEA, 0.01); S.strap(Array.from({ length: 21 }, (_, i) => { const a = -0.3 + (i / 20) * 5.4 * -1; return { from: [J[B.legR][0] + Math.sin(a) * 0.115, 0.735, Math.cos(a) * 0.115] as V3, to: [J[B.legR][0], 0.735, 0] as V3 }; }), 0.028, 0.006, LEA);
  const M4 = (g: THREE.BufferGeometry, bone: number, col: V3, rough = 0.3) => S.add(g, bone, col, 4, rough);
  M4(new THREE.TorusGeometry(0.019, 0.0035, 6, 18).translate(0, 0.925, 0.139), B.hips, rgb('#9a927f'));
  for (const x of [-0.07, 0.07]) for (const y of [1.29, 1.15]) M4(new THREE.TorusGeometry(0.013, 0.0026, 5, 12).translate(x, y, PZ - 0.118 - (y < 1.2 ? 0.04 : 0)), B.chest, rgb('#8c8a80'));
  // cartuchos nos flancos da mochila
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const g = new THREE.CylinderGeometry(0.0085, 0.0085, 0.05, 10).rotateX(1.25).translate(s * 0.171, 1.225 + i * 0.0205, PZ + 0.01); M4(g, B.chest, rgb('#b08a43'), 0.28); }
  for (let i = 0; i < 6; i++) M4(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 10).rotateX(Math.PI / 2).translate(0.066, 1.4 - i * 0.075, 0.142 - (i > 3 ? 0.012 : 0) - (i < 1 ? 0.02 : 0)), i > 3 ? B.spine : B.chest, rgb('#a9a294'));
  // lanterna na correia direita
  S.add(new THREE.CylinderGeometry(0.0155, 0.0145, 0.085, 14).translate(-0.123, 1.315, 0.157), B.chest, [0.05, 0.05, 0.052], 4, 0.4); S.add(new THREE.CylinderGeometry(0.02, 0.0165, 0.03, 14).translate(-0.123, 1.368, 0.157), B.chest, [0.07, 0.07, 0.072], 4, 0.35);
  S.add(new THREE.CylinderGeometry(0.0165, 0.0165, 0.014, 14).rotateX(Math.PI / 2).translate(-0.123, 1.378, 0.172), B.chest, [0.7, 0.68, 0.6], 3, 0.1);
  // ligaduras
  const WR = rgb('#8d7a62');
  both((m, L) => { for (let i = 0; i < 5; i++) { const q = lerp3(J[B.foreL], J[B.handL], 0.9 + i * 0.055), t = (i % 2 ? 1 : -1) * 0.012; S.strap(Array.from({ length: 15 }, (_, k) => { const a = (k / 14) * 6.283; return { from: m([q[0] + Math.sin(a) * 0.075, q[1] + Math.sin(a) * t, q[2] + Math.cos(a) * 0.075]), to: m(q) }; }), 0.021, 0.0035, i % 2 ? WR : lerp3(WR, [0.1, 0.08, 0.06], 0.3), { frayed: 0.25 }); } void L; });
  return S.geometry();
}
