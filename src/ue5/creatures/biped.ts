/** Esqueleto humanoide comum. Pose de repouso: de pé, braços caídos e abertos. +z frente, +x esquerda. */
import * as THREE from 'three';
import type { V3 } from './sculpt';

export const B = {
  hips: 0, spine: 1, chest: 2, neck: 3, head: 4, jaw: 5,
  armL: 6, foreL: 7, handL: 8, armR: 9, foreR: 10, handR: 11,
  legL: 12, shinL: 13, footL: 14, legR: 15, shinR: 16, footR: 17,
  arm2L: 18, fore2L: 19, arm2R: 20, fore2R: 21,
  toeL: 22, toeR: 23,
} as const;
const PARENT = [-1, 0, 1, 2, 3, 4, 2, 6, 7, 2, 9, 10, 0, 12, 13, 0, 15, 16, 2, 18, 2, 20, 14, 17];
/** da projeção do tornozelo na sola até à dobra dos dedos e ao calcanhar */
export const SOLA = { bola: 0.14, calcanhar: -0.05 } as const;

export type Joints = V3[];
export const mir = (p: V3): V3 => [-p[0], p[1], p[2]];

export interface Build {
  hipY: number; hipX: number; kneeY: number; ankleY: number; legSpread: number;
  chestY: number; neckY: number; headY: number;
  shX: number; shY: number; elbow: V3; wrist: V3;
}
export function joints(b: Build): Joints {
  const J: V3[] = [];
  J[B.hips] = [0, b.hipY + 0.06, 0];
  J[B.spine] = [0, b.hipY + 0.17, 0];
  J[B.chest] = [0, b.chestY, 0];
  J[B.neck] = [0, b.neckY, -0.005];
  J[B.head] = [0, b.headY, 0.01];
  J[B.jaw] = [0, b.headY + 0.035, 0.03];
  J[B.armL] = [b.shX, b.shY, 0];
  J[B.foreL] = b.elbow;
  J[B.handL] = b.wrist;
  J[B.legL] = [b.hipX, b.hipY, 0];
  J[B.shinL] = [b.hipX + b.legSpread * 0.5, b.kneeY, 0.012];
  J[B.footL] = [b.hipX + b.legSpread, b.ankleY, -0.012];
  for (const [l, r] of [[B.armL, B.armR], [B.foreL, B.foreR], [B.handL, B.handR], [B.legL, B.legR], [B.shinL, B.shinR], [B.footL, B.footR]]) J[r] = mir(J[l]);
  J[B.arm2L] = [b.shX * 0.72, b.chestY + 0.02, -0.04];
  J[B.fore2L] = [b.shX * 0.72 + 0.11, b.chestY - 0.22, -0.02];
  J[B.arm2R] = mir(J[B.arm2L]);
  J[B.fore2R] = mir(J[B.fore2L]);
  return J;
}

export interface Skeleton {
  bones: THREE.Bone[];
  skeleton: THREE.Skeleton;
}
export function makeSkeleton(rest: Joints): Skeleton {
  // os dedos dos pés não vêm no modelo: saem do tornozelo
  const J: Joints = [...rest.slice(0, B.toeL), ...[B.footL, B.footR].map((i): V3 => [rest[i][0], 0.018, rest[i][2] + SOLA.bola])];
  const bones = J.map(() => new THREE.Bone());
  J.forEach((p, i) => {
    const q = PARENT[i];
    if (q < 0) bones[i].position.set(...p);
    else {
      bones[i].position.set(p[0] - J[q][0], p[1] - J[q][1], p[2] - J[q][2]);
      bones[q].add(bones[i]);
    }
  });
  bones[0].updateMatrixWorld(true);
  return { bones, skeleton: new THREE.Skeleton(bones) };
}

/** passa o que está à frente da dobra para o osso dos dedos, para a sola dobrar em vez de se enterrar */
export function bendToes(g: THREE.BufferGeometry, J: Joints): THREE.BufferGeometry {
  const P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight;
  if (!I || g.userData.dedos) return g;
  g.userData.dedos = true;
  for (let i = 0; i < P.count; i++) for (const [foot, toe] of [[B.footL, B.toeL], [B.footR, B.toeR]]) {
    let at = -1, free = 0;
    for (let c = 0; c < 4; c++) { if (W.getComponent(i, c) > 0 && I.getComponent(i, c) === foot) at = c; if (W.getComponent(i, c) < W.getComponent(i, free)) free = c; }
    if (at < 0) continue;
    const k = THREE.MathUtils.smoothstep(P.getZ(i) - J[foot][2], SOLA.bola - 0.035, SOLA.bola + 0.03), w = W.getComponent(i, at);
    if (k <= 0) continue;
    if (k >= 1 || free === at) { I.setComponent(i, at, toe); continue; }
    const lost = W.getComponent(i, free);
    I.setComponent(i, free, toe); W.setComponent(i, free, w * k + lost); W.setComponent(i, at, w * (1 - k));
  }
  return g;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

/** infetado agarrado a uma grade: `z` é a distância da grade à frente do corpo; `reach` 0..1 mete um braço para dentro */
export interface Hold { z: number; reach: number; side: number }
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _t = new THREE.Vector3(), _p = new THREE.Vector3(), _r = new THREE.Quaternion(), _s = new THREE.Quaternion(), _u = new THREE.Euler();
/** as mãos e os pés ficam presos a um ponto da rede enquanto o corpo sobe, e trocam à vez */
export function cling(b: THREE.Bone[], J: Joints, o: Hold, y: number, T: number, hurt: number): void {
  const STEP = 0.56, yank = Math.max(0, Math.sin(T * 1.3)) ** 6 * Math.sin(T * 31) * o.reach, inv = (bone: THREE.Bone) => { _m.copy(bone.matrix); return _m; };
  // o peso pende todo para um lado, e muda devagar: nunca fica de frente e direito
  const lop = o.side * (0.75 + 0.25 * Math.sin(T * 0.7));
  b[B.hips].position.set(Math.sin((y / STEP) * Math.PI * 2) * 0.05 - lop * 0.09, J[B.hips][1] - 0.13, o.z - 0.25 - hurt * 0.12 + yank * 0.02);
  b[B.hips].rotation.set(0.1 - hurt * 0.2, lop * 0.28, Math.sin((y / STEP) * Math.PI * 2) * 0.1 + lop * 0.24);
  b[B.spine].rotation.set(0.12 - hurt * 0.25, o.reach * o.side * 0.2 - lop * 0.1, -lop * 0.1);
  b[B.chest].rotation.set(0.2 - hurt * 0.3 + yank * 0.04 + Math.sin(T * 3.1) * 0.025, o.reach * o.side * 0.3, -o.reach * o.side * 0.12);
  b[B.neck].rotation.x = 0.05 - hurt * 0.35; b[B.head].rotation.set(-0.34 - hurt * 0.5 + yank * 0.1, Math.sin(T * 0.9) * 0.22 - lop * 0.3, lop * 0.3 + Math.sin(T * 0.6) * 0.14);
  for (const i of [B.hips, B.spine, B.chest]) b[i].updateMatrix();
  // referencial da bacia e do peito
  _n.copy(inv(b[B.hips])).invert(); _r.setFromRotationMatrix(_n);
  for (const i of [0, 1]) {
    const s = i ? -1 : 1, p = (((y / STEP + i * 0.5 + 0.25) % 1) + 1) % 1, u = p < 0.7 ? 0 : (p - 0.7) / 0.3, k = p < 0.7 ? -p * STEP : (-0.7 + 0.7 * u * u * (3 - 2 * u)) * STEP;
    const tuck = s === o.side ? 1 : 0;
    _t.set(s * (0.13 + tuck * 0.17) - lop * 0.05, J[B.footL][1] + 0.2 + tuck * 0.42 + k, o.z - 0.09 - Math.sin(Math.PI * u) * 0.12).applyMatrix4(_n);
    _p.set(s * (0.45 + tuck * 0.55), 0.1, 0.6).applyQuaternion(_r);
    solveArm(b[i ? B.legR : B.legL], b[i ? B.shinR : B.shinL], b[i ? B.footR : B.footL], _t, _p, _s.setFromEuler(_u.set(-0.25, s * 0.35, 0, 'YXZ')).premultiply(_r));
  }
  _n.copy(b[B.hips].matrix).multiply(b[B.spine].matrix).multiply(b[B.chest].matrix).invert(); _r.setFromRotationMatrix(_n);
  const top = J[B.armL][1] + 0.4;
  for (const i of [0, 1]) {
    const s = i ? -1 : 1, p = (((y / STEP + i * 0.5) % 1) + 1) % 1, u = p < 0.7 ? 0 : (p - 0.7) / 0.3, k = p < 0.7 ? -p * STEP : (-0.7 + 0.7 * u * u * (3 - 2 * u)) * STEP, free = s === o.side ? o.reach : 0;
    _t.set(s * 0.27 - lop * 0.06, top + (s === o.side ? -0.16 : 0.1) + k, o.z + 0.015 - Math.sin(Math.PI * u) * 0.1);
    // o braço que entra varre o ar à procura
    _p.set(s * 0.12 + Math.sin(T * 1.9) * 0.2, J[B.armL][1] - 0.12 + Math.sin(T * 2.7) * 0.16, o.z + 0.3 + Math.sin(T * 1.4) * 0.1);
    _t.lerp(_p, free).applyMatrix4(_n);
    _p.set(s, -0.55, -0.35).applyQuaternion(_r);
    solveArm(b[i ? B.armR : B.armL], b[i ? B.foreR : B.foreL], b[i ? B.handR : B.handL], _t, _p, null);
    b[i ? B.handR : B.handL].rotation.set(free > 0.5 ? -0.25 + Math.sin(T * 5) * 0.3 : -0.75, 0, 0);
  }
}

/** investida: 0..1 lança o tronco para a frente, abre a boca e atira as duas mãos à cara do jogador */
export function pounce(b: THREE.Bone[], J: Joints, k: number, side: number, T: number): void {
  const q = k * k * (3 - 2 * k), mix = (bone: number, x: number, y: number, z: number) => b[bone].quaternion.slerp(_q.setFromEuler(_u.set(x, y, z, 'XYZ')), q);
  mix(B.hips, 0.42, side * 0.12, side * 0.08); mix(B.spine, 0.3, 0, -side * 0.08); mix(B.chest, 0.2, -side * 0.2, side * 0.06);
  mix(B.neck, -0.3, 0, 0); mix(B.head, -0.5, side * 0.1, side * 0.32 + Math.sin(T * 37) * 0.03); b[B.jaw].rotation.x += 0.5 * q;
  // pernas: uma puxada ao peito, a outra ainda a empurrar
  for (const s of [1, -1]) { const lead = s === side; mix(s > 0 ? B.legL : B.legR, lead ? -1.5 : 0.35, 0, s * 0.12); mix(s > 0 ? B.shinL : B.shinR, lead ? 1.7 : 0.55, 0, 0); }
  for (const i of [B.hips, B.spine, B.chest]) b[i].updateMatrix();
  _n.copy(b[B.hips].matrix).multiply(b[B.spine].matrix).multiply(b[B.chest].matrix).invert(); _r.setFromRotationMatrix(_n);
  for (const i of [0, 1]) {
    const s = i ? -1 : 1, hand = b[i ? B.handR : B.handL], up = b[i ? B.armR : B.armL], fore = b[i ? B.foreR : B.foreL], u0 = up.quaternion.clone(), f0 = fore.quaternion.clone(), high = s === side;
    _t.set(s * (high ? 0.2 : 0.3), J[B.armL][1] + (high ? 0.08 : -0.16), high ? 0.86 : 0.72).applyMatrix4(_n);
    solveArm(up, fore, hand, _t, _p.set(s * 0.8, -0.7, 0.1).applyQuaternion(_r), null);
    up.quaternion.copy(u0.slerp(up.quaternion, q)); fore.quaternion.copy(f0.slerp(fore.quaternion, q)); hand.rotation.set(-0.75 * q, 0, s * 0.15);
  }
}

/** Braço com dois ossos: leva o pulso a `target` (no espaço do peito) e orienta a mão. */
export function solveArm(up: THREE.Bone, fore: THREE.Bone, hand: THREE.Bone, target: THREE.Vector3, pole: THREE.Vector3, handQ: THREE.Quaternion | null): void {
  const l1 = fore.position.length(), l2 = hand.position.length();
  _a.copy(target).sub(up.position);
  const D = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, _a.length()));
  _a.normalize();
  const c = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D);
  _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize();
  _c.copy(_a).multiplyScalar(c * l1).addScaledVector(_b, Math.sqrt(Math.max(0, 1 - c * c)) * l1);
  up.quaternion.setFromUnitVectors(_d.copy(fore.position).normalize(), _e.copy(_c).normalize());
  _e.copy(_a).multiplyScalar(D).sub(_c).normalize().applyQuaternion(_q.copy(up.quaternion).invert());
  fore.quaternion.setFromUnitVectors(_d.copy(hand.position).normalize(), _e);
  if (handQ) hand.quaternion.copy(_q2.copy(up.quaternion).multiply(fore.quaternion).invert().multiply(handQ));
  else hand.quaternion.identity();
}
