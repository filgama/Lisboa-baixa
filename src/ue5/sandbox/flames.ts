/** Labaredas do lança-chamas e dos infetados a arder. */
import * as THREE from 'three';

const N = 170;
export class Flames {
  private readonly mesh: THREE.InstancedMesh;
  private readonly p = new Float32Array(N * 8);
  private next = 0;
  private live = 0;
  private readonly o = new THREE.Object3D();
  private readonly c = new THREE.Color();
  readonly light = new THREE.PointLight('#ff8a2e', 0, 13, 1.6);

  constructor(scene: THREE.Scene) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d') as CanvasRenderingContext2D, r = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,.55)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), N);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, this.c.set('#fff'));
    this.mesh.count = 0;
    scene.add(this.mesh, this.light);
  }
  /** x, y, z, velocidade e duração */
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number): void {
    this.p.set([x, y, z, vx, vy, vz, life, size + Math.floor(life * 1000) * 10], (this.next = (this.next + 1) % N) * 8);
    this.live = 2;
  }
  jet(from: THREE.Vector3, dir: THREE.Vector3): void {
    for (let i = 0; i < 3; i++) { const s = 11 + Math.random() * 4, j = () => (Math.random() - 0.5) * 2.4; this.emit(from.x + dir.x * i * 0.12, from.y + dir.y * i * 0.12, from.z + dir.z * i * 0.12, dir.x * s + j(), dir.y * s + j() + 0.5, dir.z * s + j(), 0.4 + Math.random() * 0.2, 0.62); }
    this.light.position.copy(from).addScaledVector(dir, 2.6);
    this.light.intensity = 26;
  }
  update(dt: number, camera: THREE.Camera): void {
    this.light.intensity *= Math.exp(-9 * dt);
    if (this.live <= 0) { this.mesh.count = 0; return; }
    this.live -= dt;
    let n = 0;
    for (let i = 0; i < N; i++) {
      const k = i * 8, p = this.p;
      if (p[k + 6] <= 0) continue;
      p[k + 6] -= dt;
      const full = Math.floor(p[k + 7] / 10) / 1000, size = p[k + 7] % 10, a = Math.max(0, p[k + 6] / full), d = Math.exp(-2.2 * dt);
      p[k + 3] *= d; p[k + 5] *= d; p[k + 4] = p[k + 4] * d + 2.4 * dt;
      p[k] += p[k + 3] * dt; p[k + 1] += p[k + 4] * dt; p[k + 2] += p[k + 5] * dt;
      this.o.position.set(p[k], p[k + 1], p[k + 2]);
      this.o.quaternion.copy(camera.quaternion);
      this.o.rotateZ(i * 1.7 + a * 3);
      this.o.scale.setScalar(size * (0.22 + (1 - a) * 1.05));
      this.o.updateMatrix();
      this.mesh.setMatrixAt(n, this.o.matrix);
      this.mesh.setColorAt(n++, this.c.setRGB(0.95 * a, 0.36 * a * a, 0.08 * a * a * a));
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
