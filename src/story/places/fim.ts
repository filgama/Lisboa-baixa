/** 04:17, vista de dentro de água. Depois, um relógio parado. */
import * as THREE from 'three';
import { clockHands, minutes } from '../core';
import { DIAL, watchDial } from '../dial';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';
import { storyAudio } from '../audio';

export class Fim extends Place {
  spawn = { x: 0, z: 60, yaw: 0 };
  private blast = 0;
  private late = false;
  private readonly watch = new THREE.Group();
  constructor(c: PlaceCtx) {
    super(c);
    this.hero = c.save.ending === 'tomas' ? 'ines' : 'tomas';
    this.startWeapons = ['axe'];
    this.fog = ['#0d2622', 0.03];
    this.background = '#0b201d';
    this.ambient = 0.3; this.far = 260; this.frozen = true; this.barehands = true;
    const R = seeded(44);
    // superfície vista de baixo, com os arcos em contraluz
    const top = new THREE.Mesh(new THREE.PlaneGeometry(150, 150, 60, 60).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2f5a50', side: THREE.DoubleSide, transparent: true, opacity: 0.62 })), pos = top.geometry.attributes.position, base = Float32Array.from(pos.array as Float32Array);
    top.position.y = 9; this.world.add(top);
    this.tick((_, t) => { for (let i = 0; i < pos.count; i++) pos.setY(i, Math.sin(base[i * 3] * 0.35 + t * 1.2) * 0.35 + Math.sin(base[i * 3 + 2] * 0.5 - t * 1.6) * 0.28); pos.needsUpdate = true; });
    const ink = this.paint('#07110f', 1), far = new THREE.Group(); far.position.set(0, 12, -46); this.world.add(far);
    for (let i = 0; i < 6; i++) { const x = -24 + i * 9.6; this.bar(ink, [x, -16, 0], [x, 14, 0], 0.7, null, false, far); if (i < 5) this.add(ink, new THREE.TorusGeometry(4.8, 0.55, 6, 24, Math.PI).scale(1, 1.4, 1).translate(x + 4.8, 14, 0), null, far); }
    const sun = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: '#ffb45a', transparent: true, opacity: 0.95, fog: false })); sun.position.set(0, 20, -56); this.world.add(sun);
    const light = this.lamp(0, 14, -30, '#ff9a42', 0, 130);
    // bolhas e papéis
    const n = 420, b = new Float32Array(n * 3); for (let i = 0; i < n; i++) b.set([(R() - 0.5) * 30, R() * 16 - 7, (R() - 0.5) * 34 - 4], i * 3);
    const bub = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(b, 3)), new THREE.PointsMaterial({ color: '#bfe0d4', size: 0.09, transparent: true, opacity: 0.6, depthWrite: false })); this.world.add(bub);
    this.tick((dt, t) => { const p = bub.geometry.attributes.position; for (let i = 0; i < n; i++) { let y = p.getY(i) + dt * (0.5 + (i % 7) * 0.12 + this.blast * 1.6); if (y > 8.6) y = -7; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t + i) * dt * 0.1); } p.needsUpdate = true; if (this.late) return; this.blast = this.blast > 0 ? Math.min(1, this.blast + dt * 0.28) : 0; const k = this.blast, soft = this.ctx.save.softFlash ? 0.4 : 1; sun.scale.setScalar(0.01 + 34 * Math.sqrt(k)); (sun.material as THREE.MeshBasicMaterial).opacity = k ? 0.95 * (1 - k * 0.75) : 0; light.intensity = k ? 2600 * soft * (1 - k) * Math.min(1, k * 9) : 0; });
    this.hemi('#6fa598', '#07130f', 0.8);
    this.face();
  }
  /** o relógio: inteiro se se salvou Tomás, de vidro partido se se salvou Inês */
  private face(): void {
    const g = this.watch; g.position.set(0, -60, 0); this.world.add(g);
    this.add(this.paint('#6d7072', 0.3, 0.9), new THREE.CylinderGeometry(1.16, 1.16, 0.3, 48).rotateX(Math.PI / 2).translate(0, 0, -0.16), null, g); this.add(this.paint('#b9bcbc', 0.22, 0.95), new THREE.TorusGeometry(1.09, 0.09, 12, 60), null, g);
    for (const s of [-1, 1]) this.add('pano', new THREE.BoxGeometry(1.1, 3, 0.12).rotateX(s * 0.24).translate(0, s * 2.4, -0.4), '#4a3626', g);
    const f = new THREE.Mesh(new THREE.CircleGeometry(1.04, 48), new THREE.MeshStandardMaterial({ map: watchDial(), roughness: 0.6 })); f.position.z = 0.01; g.add(f);
    const h = clockHands(minutes('04:17')), m = this.paint('#15120c', 0.4), hand = (l: number, w: number, a: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.02).translate(0, l * 0.42, 0), m); o.position.z = z; o.rotation.z = -a; g.add(o); return o; };
    hand(0.58, 0.07, h.hour, 0.04); hand(0.86, 0.045, h.minute, 0.06); this.second = hand(0.9, 0.02, 0.6, 0.08); (this.second as THREE.Mesh).material = this.paint(DIAL.second, 0.4);
    if (this.hero === 'ines') this.decal(drawn(512, 512, (c) => { const R = seeded(7); c.strokeStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 13; i++) { let a = R() * 6.28, x = 300, y = 200; c.lineWidth = 1 + R() * 2.4; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) { a += (R() - 0.5) * 0.6; x += Math.cos(a) * 44; y += Math.sin(a) * 44; c.lineTo(x, y); } c.stroke(); } }), 0, 0, 0.12, 2, 2, 0, 0.5, g);
    // cinza a cair
    const R = seeded(2), n = 160, b = new Float32Array(n * 3); for (let i = 0; i < n; i++) b.set([(R() - 0.5) * 7, (R() - 0.5) * 6, R() * 2.4], i * 3); const ash = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(b, 3)), new THREE.PointsMaterial({ color: '#a9aaa4', size: 0.035, transparent: true, opacity: 0.85 })); g.add(ash);
    this.tick((dt, t) => { const p = ash.geometry.attributes.position; for (let i = 0; i < n; i++) { let y = p.getY(i) - dt * (0.12 + (i % 5) * 0.03); if (y < -3) y = 3; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * 0.7 + i) * dt * 0.06); } p.needsUpdate = true; });
    const l = this.lamp(1.8, 2, 3.4, '#ffd9a8', 14, 9, g); l.name = 'luz';
  }
  private second!: THREE.Object3D;
  floor(): number { return -80; }
  protected *play(): Script {
    this.minute = minutes('04:17');
    yield* this.film({ from: [0, -1.5, 9], to: [0, -1.2, 8], look: [0, 6, -30], time: 2.4, fov: 60 });
    this.blast = 0.001; storyAudio.blast(); this.host.shake(1); this.strike(1);
    yield* this.film({ from: [0, -1.2, 8], to: [0, -4, 13], look: [0, 6, -30], time: 5.6, fov: 60 });
    this.late = true; this.fog = ['#040606', 0.02]; this.background = '#040606';
    yield* this.film({ from: [0.6, -59.6, 5.2], to: [0.12, -59.95, 3.4], look: [0, -60, 0], time: 6.4, fov: 40 });
    storyAudio.tick(); this.second.rotation.z -= 0.105;
    yield* this.film({ from: [0.12, -59.95, 3.4], to: [0.12, -59.95, 3.38], look: [0, -60, 0], time: 1.6, fov: 40 });
    this.cut('escuro');
  }
}
