/** 04:17, vista de dentro de água. Depois, um relógio parado. */
import * as THREE from 'three';
import { clockHands, minutes } from '../core';
import { DIAL, watchDial } from '../dial';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';
import { storyAudio } from '../audio';

/** bolha (aro e brilho) ou floco de cinza */
const dot = (ring: boolean) => drawn(64, 64, (g) => {
  const q = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  for (const [o, a] of ring ? [[0, 0.1], [0.62, 0.16], [0.85, 0.85], [1, 0]] : [[0, 0.95], [0.4, 0.6], [1, 0]]) q.addColorStop(o, `rgba(255,255,255,${a})`);
  g.fillStyle = q; g.fillRect(0, 0, 64, 64); if (ring) { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(23, 22, 4.5, 0, 7); g.fill(); }
});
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
    // os arcos quebrados do Carmo, sem telhado, em contraluz
    const wall = new THREE.Shape([[-60, -40], [60, -40], [60, 10], [34, 13], [30, 15.5], [23, 14], [17, 17], [9, 15.2], [2, 18.5], [-6, 15.5], [-13, 17.5], [-21, 14], [-27, 16.5], [-34, 12], [-60, 9]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (let i = 0; i < 6; i++) { const x = -26 + i * 10.4, w = 3.5, h = new THREE.Path(); h.moveTo(x - w, -39); h.lineTo(x - w, 4); h.quadraticCurveTo(x - w, 9.5, x, 12.6); h.quadraticCurveTo(x + w, 9.5, x + w, 4); h.lineTo(x + w, -39); wall.holes.push(h); }
    this.add(ink, new THREE.ExtrudeGeometry(wall, { depth: 2.2, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.35, bevelSegments: 2, curveSegments: 14 }), null, far);
    // a explosão vista de baixo de água: clarão sem contorno, partido pela ondulação, e feixes que descem
    const fire = [['#ff7a26', 150], ['#ffa04a', 84], ['#ffe2ae', 40], ['#fff4dc', 16]].map(([c, z], i) => ({ s: this.glare(0, 17 + i, -54 + i, c as string, z as number, 0), z: z as number }));
    const light = this.lamp(0, 14, -30, '#ff9a42', 0, 130);
    // bolhas e papéis
    const n = 420, b = new Float32Array(n * 3); for (let i = 0; i < n; i++) b.set([(R() - 0.5) * 30, R() * 16 - 7, (R() - 0.5) * 34 - 4], i * 3);
    const bub = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(b, 3)), new THREE.PointsMaterial({ map: dot(true), color: '#bfe0d4', size: 0.13, transparent: true, opacity: 0.7, depthWrite: false })); this.world.add(bub);
    this.tick((dt, t) => { const p = bub.geometry.attributes.position; for (let i = 0; i < n; i++) { let y = p.getY(i) + dt * (0.5 + (i % 7) * 0.12 + this.blast * 1.6); if (y > 8.6) y = -7; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t + i) * dt * 0.1); } p.needsUpdate = true; if (this.late) return; this.blast = this.blast > 0 ? Math.min(1, this.blast + dt * 0.28) : 0; const k = this.blast, soft = this.ctx.save.softFlash ? 0.4 : 1; const wob = 1 + Math.sin(t * 7.3) * 0.03 + Math.sin(t * 12.1) * 0.02;
      fire.forEach(({ s, z }, i) => { if (!s) return; s.scale.set(z * (0.25 + 1.1 * Math.sqrt(k)) * wob, z * (0.2 + 0.85 * Math.sqrt(k)) * (2 - wob), 1); s.material.opacity = k ? soft * Math.max(0, 1 - k * (0.55 + i * 0.35)) * (0.55 + i * 0.2) : 0; });
});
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
    const R = seeded(2), n = 160, b = new Float32Array(n * 3); for (let i = 0; i < n; i++) b.set([(R() - 0.5) * 7, (R() - 0.5) * 6, R() * 2.4], i * 3); const ash = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(b, 3)), new THREE.PointsMaterial({ map: dot(false), color: '#a9aaa4', size: 0.045, transparent: true, opacity: 0.85, depthWrite: false })); g.add(ash);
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
