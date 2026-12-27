/** Membro de dois ossos com dobradiça anatómica: o ombro ou a anca rodam sobre si, e o cotovelo ou o joelho só dobram no seu eixo. */
import * as THREE from 'three';

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3(), n = new THREE.Vector3(), d0 = new THREE.Vector3(), f0 = new THREE.Vector3(), h0 = new THREE.Vector3(), t0 = new THREE.Vector3();
const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
/** dobra mínima e máxima: nunca estica de todo, nunca fecha para lá do possível */
const RETO = 0.1, FECHO = 2.55;

const alcance = (l1: number, l2: number, dobra: number) => Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(dobra));
export const maximo = (l1: number, l2: number, dobra = RETO): number => alcance(l1, l2, dobra);
/** dobra da junta do meio quando as pontas estão a `r` */
export const dobraDe = (l1: number, l2: number, r: number): number => Math.PI - Math.acos(THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - r * r) / (2 * l1 * l2), -1, 1));
/** ângulo entre o primeiro osso e a linha que une as pontas */
export const aberturaDe = (l1: number, l2: number, r: number): number => Math.acos(THREE.MathUtils.clamp((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r), -1, 1));
export { alcance };

/**
 * Leva a ponta a `target` (no espaço do osso acima de `up`). `joelho`: a canela dobra para trás; senão o antebraço dobra para a frente.
 * `giro`: parte da torção da mão que passa para o antebraço, para o pulso não se torcer sozinho.
 */
export function membro(up: THREE.Bone, mid: THREE.Bone, end: THREE.Bone, target: THREE.Vector3, pole: THREE.Vector3, endQ: THREE.Quaternion | null, joelho: boolean, giro = 0): void {
  const l1 = mid.position.length(), l2 = end.position.length();
  a.copy(target).sub(up.position);
  // o braço abranda antes de esticar de todo: o último centímetro de alcance custaria um esticão do cotovelo
  let D = Math.max(alcance(l1, l2, FECHO), a.length());
  if (joelho) D = Math.min(alcance(l1, l2, 0.02), D);
  else { const m = alcance(l1, l2, RETO), s = m * 0.93; if (D > s) D = s + (m - s) * (1 - Math.exp(-(D - s) / (m - s))); }
  a.normalize();
  const k = THREE.MathUtils.clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1);
  b.copy(pole).addScaledVector(a, -pole.dot(a)).normalize();
  c.copy(a).multiplyScalar(k).addScaledVector(b, Math.sqrt(1 - k * k)); // direção do primeiro osso
  n.crossVectors(b, a).normalize();
  d0.copy(mid.position).normalize(); f0.copy(end.position).normalize();
  h0.set(joelho ? 1 : -1, 0, 0).addScaledVector(d0, -(joelho ? d0.x : -d0.x)).normalize();
  m0.makeBasis(d0, h0, t0.crossVectors(d0, h0)); m1.makeBasis(c, n, t0.crossVectors(c, n));
  up.quaternion.setFromRotationMatrix(m1.multiply(m0.transpose()));
  e.copy(a).multiplyScalar(D).addScaledVector(c, -l1).normalize().applyQuaternion(q.copy(up.quaternion).invert());
  mid.quaternion.setFromUnitVectors(f0, e);
  if (!endQ) { end.quaternion.identity(); return; }
  end.quaternion.copy(q.copy(up.quaternion).multiply(mid.quaternion).invert()).multiply(endQ);
  if (giro > 0) {
    const r = end.quaternion, p = r.x * f0.x + r.y * f0.y + r.z * f0.z, w = 2 * Math.atan2(p, r.w), t = w > Math.PI ? w - 2 * Math.PI : w < -Math.PI ? w + 2 * Math.PI : w;
    q2.setFromAxisAngle(f0, t * giro * (1 - THREE.MathUtils.smoothstep(Math.abs(t), 2, 3)));
    mid.quaternion.multiply(q2); r.premultiply(q2.invert());
  }
}

const _aq = new THREE.Quaternion(), _aw = new THREE.Vector3(), _ad = new THREE.Vector3();
/** uma junta tem massa: a velocidade angular não muda mais do que `forca` (rad/s²). `antes` e `giro` guardam a rotação e a velocidade do último fotograma */
export function amacia(alvo: THREE.Quaternion, antes: THREE.Quaternion, giro: THREE.Vector3, dt: number, forca: number): void {
  if (dt <= 0) { antes.copy(alvo); giro.set(0, 0, 0); return; }
  const q = _aq.copy(antes).invert().premultiply(alvo); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const s = Math.hypot(q.x, q.y, q.z), a = 2 * Math.atan2(s, q.w), livre = !Number.isFinite(forca), w = _aw.set(q.x, q.y, q.z).multiplyScalar(s > 1e-9 ? (livre ? a / dt : Math.min(a / dt, Math.sqrt(1.2 * forca * a) + 0.5)) / s : 0);
  if (!livre) {
    const d = _ad.subVectors(w, giro), l = d.length(), m = forca * dt;
    if (l > m || a / dt > w.length() + 1e-6) { if (l > m) w.copy(giro).addScaledVector(d, m / l); const W = w.length(); if (W > 1e-9) alvo.copy(antes).premultiply(_aq.setFromAxisAngle(_ad.copy(w).divideScalar(W), W * dt)); }
  }
  giro.copy(w); antes.copy(alvo);
}
