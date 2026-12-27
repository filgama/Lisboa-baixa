/**
 * Ritmo da animação: corre sempre perto dos 60 passos por segundo, seja qual for o ecrã.
 * Num ecrã mais rápido mostra poses intermédias, juntas no mundo (o pé apoiado não sai do sítio) com menos de um passo de atraso;
 * num aparelho mais lento divide o fotograma em vários passos.
 */
import * as THREE from 'three';

const RAPIDO = 1 / 75, LENTO = 1 / 45, _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _p0 = new THREE.Vector3();
interface Pose { q: THREE.Quaternion[]; p: THREE.Vector3; r: THREE.Quaternion }

export class Ritmo {
  private readonly a: Pose; private readonly c: Pose; private readonly hip = new THREE.Vector3();
  private readonly onde = new THREE.Vector3(); private virado = 0;
  private media = 1 / 60; private junto = 0; private passo = 0; private conta = 0; private entre = false; private novo = true;
  constructor(private readonly root: THREE.Object3D, private readonly bones: THREE.Bone[]) {
    const pose = (): Pose => ({ q: bones.map(() => new THREE.Quaternion()), p: new THREE.Vector3(), r: new THREE.Quaternion() }); this.a = pose(); this.c = pose();
  }
  /** `inteiro`: não dividir este fotograma (o corpo acabou de descolar ou de aterrar) */
  avanca(dt: number, sim: (dt: number) => void, inteiro = false): void {
    const { root } = this, salta = this.novo || root.position.distanceTo(this.onde) > 9 * dt + 0.05; this.novo = false;
    if (dt > 0 && dt < 0.1) this.media += (dt - this.media) * 0.1;
    if (dt <= 0 || salta) { this.entre = false; this.junto = 0; sim(dt); }
    else if (this.media < RAPIDO && dt < RAPIDO * 1.3) this.rapido(dt, sim);
    else if (dt > LENTO && dt <= 0.1 && !inteiro) {
      this.entre = false; const n = Math.round(dt * 60); _p0.copy(root.position); const y1 = root.rotation.y, dy = Math.atan2(Math.sin(y1 - this.virado), Math.cos(y1 - this.virado));
      for (let i = 1; i <= n; i++) {
        root.position.lerpVectors(this.onde, _p0, i / n); root.rotation.y = i === n ? y1 : y1 - dy * (1 - i / n);
        sim(dt / n);
      }
    } else { this.entre = false; sim(dt); }
    this.onde.copy(root.position); this.virado = root.rotation.y;
  }
  private guarda(o: Pose): void {
    const { root, bones } = this; for (let i = 0; i < bones.length; i++) o.q[i].copy(bones[i].quaternion);
    this.hip.copy(bones[0].position); o.p.copy(this.hip).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position); o.r.copy(root.quaternion).multiply(bones[0].quaternion);
  }
  private rapido(dt: number, sim: (dt: number) => void): void {
    const { root, bones, a, c } = this;
    if (!this.entre) { this.entre = true; this.guarda(c); this.junto = 0; this.passo = 1 / 60; this.conta = 0; for (let i = 0; i < bones.length; i++) a.q[i].copy(c.q[i]); a.p.copy(c.p); a.r.copy(c.r); }
    this.junto += dt;
    if (this.junto >= RAPIDO) {
      // retoma a pose do último passo: a que está nos ossos é a intermédia
      for (let i = 0; i < bones.length; i++) { a.q[i].copy(c.q[i]); bones[i].quaternion.copy(c.q[i]); } a.p.copy(c.p); a.r.copy(c.r); bones[0].position.copy(this.hip);
      sim(this.junto); this.guarda(c); this.passo = this.junto; this.junto = 0; this.conta = 0;
    }
    this.conta += dt; const t = Math.min(1, this.conta / this.passo);
    for (let i = 1; i < bones.length; i++) bones[i].quaternion.slerpQuaternions(a.q[i], c.q[i], t);
    _q.copy(root.quaternion).invert(); bones[0].quaternion.slerpQuaternions(a.r, c.r, t).premultiply(_q);
    bones[0].position.copy(_p.lerpVectors(a.p, c.p, t).sub(root.position).applyQuaternion(_q).divide(root.scale));
  }
}
