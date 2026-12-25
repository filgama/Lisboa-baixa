/** Esqueleto humanoide comum. Pose de repouso: de pé, braços caídos e abertos. +z frente, +x esquerda. */
import * as THREE from 'three';
import type { V3 } from './sculpt';

export const B = {
  hips: 0, spine: 1, chest: 2, neck: 3, head: 4, jaw: 5,
  armL: 6, foreL: 7, handL: 8, armR: 9, foreR: 10, handR: 11,
  legL: 12, shinL: 13, footL: 14, legR: 15, shinR: 16, footR: 17,
  arm2L: 18, fore2L: 19, arm2R: 20, fore2R: 21,
} as const;
const PARENT = [-1, 0, 1, 2, 3, 4, 2, 6, 7, 2, 9, 10, 0, 12, 13, 0, 15, 16, 2, 18, 2, 20];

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
export function makeSkeleton(J: Joints): Skeleton {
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

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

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
