/** Rua do Ouro às 03:47: a frente do rio sobe a rua com um elétrico a boiar. */
import * as THREE from 'three';
import { city, nightSky, rain, type City } from '../city';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { bags, crate } from './props';

const START = 118, END = -122;
export function tram(p: Place): THREE.Group {
  const g = new THREE.Group(), y = p.paint('#d9a514', 0.4), w = p.paint('#e6dfc8', 0.5), k = p.paint('#0d1214', 0.12), i = p.glow('#ffb45a', 0.9);
  p.box(y, 0, 0.5, 0, 2.3, 1.15, 8.2, 0, null, g); p.box(w, 0, 2.35, 0, 2.3, 0.35, 8.2, 0, null, g); p.box(p.paint('#5c4a30', 0.7), 0, 2.7, 0, 2, 0.22, 7.6, 0, null, g); p.box(k, 0, 0.1, 0, 1.8, 0.4, 5, 0, null, g);
  for (const s of [-1, 1]) for (let n = 0; n < 7; n++) { p.box(n === 3 ? i : k, s * 1.12, 1.65, -3.3 + n * 1.1, 0.04, 0.7, 0.9, 0, null, g); p.box(y, s * 1.14, 1.6, -3.85 + n * 1.1, 0.05, 0.8, 0.14, 0, null, g); }
  for (const s of [-1, 1]) { p.box(k, 0, 1.6, s * 4.1, 1.9, 0.75, 0.05, 0, null, g); p.box(p.glow('#ffe2a8', 5), 0, 0.95, s * 4.13, 0.28, 0.28, 0.06, 0, null, g); }
  p.sign('28', 0, 2.52, -4.13, 0.6, 0.3, Math.PI, '#14130e', '#f4ecd0', 1).removeFromParent();
  p.bar('ferro', [0, 2.9, 0.4], [0, 4.2, 2.6], 0.025, null, false, g);
  return g;
}
export class Rua extends Place {
  spawn = { x: 0, z: START - 4, yaw: Math.PI };
  private readonly town: City;
  private front = START + 26;
  private go = false;
  private readonly wave = new THREE.Group();
  constructor(c: PlaceCtx) {
    super(c);
    this.cell = 1;
    this.startWeapons = ['axe', 'shotgun'];
    this.fog = ['#122022', 0.014];
    this.far = 700;
    this.ambient = 0.3;
    this.view = { arm: 2.2, height: 1.64, shoulder: 0.56, fov: 64, ceiling: 99 };
    this.pace = { walk: 3.1, sprint: 5.4, drain: 5 };
    this.town = city(this, -150, -12, 190, { landmarks: false, reach: c.soft ? 0 : 60 });
    this.nodes.push(...this.town.segs);
    const y = (x: number, z: number) => this.floor(x, z), R = seeded(6);
    this.seg(-12, START + 3, 12, START + 3);
    // restos da rua: cabos caídos, sacos, caixotes, calçada levantada
    for (const [x, z] of [[-2, 84], [2.2, 40], [-1.6, -14], [2, -64]]) { bags(this, x, y(x, z), z, 3, 3, 0.1); }
    for (const [x, z] of [[2.6, 66], [-2.8, 18], [1.4, -36], [-2.4, -88]]) crate(this, x, y(x, z), z, 0.9, z);
    for (let i = 0; i < 5; i++) { const z = 96 - i * 44, a = (R() - 0.5) * 6; this.bar('ferro', [-5, y(-5, z) + 5.6, z], [a, y(a, z - 5) + 0.05, z - 5], 0.02, '#4a4f4c'); this.bar('ferro', [a, y(a, z - 5) + 0.05, z - 5], [a + 1.4, y(a, z - 9) + 0.05, z - 9], 0.02, '#4a4f4c'); }
    const stone = this.paint('#16181a', 0.6), pale = this.paint('#c6bfac', 0.7);
    for (let i = 0; i < 6; i++) { const z = 90 - i * 36; for (let n = 0; n < 40; n++) { const t = n / 40, x = (t < 0.6 ? (n % 2 ? 0.12 : -0.12) : (n % 2 ? 1 : -1) * (1 - t) * 2), q = z + 1.6 - t * 3.4; this.box(n % 7 === 6 ? pale : stone, x + (R() - 0.5) * 0.1, y(x, q) + 0.002, q, 0.12, 0.035, 0.12, R() * 3); } }
    // montras de madeira encostadas às fachadas, com o que ficou lá dentro
    const side = (z: number, s: number): number => { let d = 14; for (const [ax, az, bx, bz] of this.town.segs) { if (az > z === bz > z) continue; const x = (ax + ((z - az) / (bz - az)) * (bx - ax)) * s; if (x > 0.5 && x < d) d = x; } return d; };
    const shops: Array<[string, number, number, string]> = [['LUVARIA', 58, 1, '#8a6a4a'], ['OURIVESARIA', 12, -1, '#b08a3c'], ['LIVRARIA', -30, 1, '#6d7f8a'], ['RELOJOARIA', -74, -1, '#c9b27a']];
    for (const [name, z, s, tint] of shops) {
      const w = Math.min(14, side(z, s)); if (w > 13) continue;
      const g = new THREE.Group(), wood = '#5a4632'; g.position.set(s * (w - 0.12), y(s * (w - 1), z), z); g.rotation.y = -s * Math.PI / 2; this.root.add(g);
      this.box('madeira', 0, 0, 0, 3.4, 0.6, 0.6, 0, wood, g); this.box('madeira', 0, 2.5, 0, 3.4, 0.5, 0.6, 0, wood, g); for (const q of [-1, 1]) this.box('madeira', q * 1.63, 0.6, 0, 0.14, 1.9, 0.6, 0, wood, g);
      this.box(this.glow('#ffc37a', 0.22), 0, 0.6, -0.24, 3.1, 1.9, 0.04, 0, null, g); this.box('madeira', 0, 1.45, -0.05, 3.1, 0.05, 0.36, 0, wood, g);
      const thing = this.paint(tint, 0.6); for (let i = 0; i < 9; i++) for (const h of [0.6, 1.5]) if (R() > 0.3) this.box(thing, -1.35 + i * 0.33, h, -0.05, 0.1 + R() * 0.12, 0.16 + R() * 0.4, 0.14, R(), null, g);
      const label = this.sign(name, 0, 2.75, 0.32, 2.4, 0.34, 0, '#1d1710', '#d9bf80', 0.4); g.add(label);
    }
    // o rio: frente de espuma e massa de água atrás
    const m = new THREE.MeshStandardMaterial({ color: '#2a423c', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.93 }), foam = new THREE.MeshStandardMaterial({ color: '#c9d2c4', roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.PlaneGeometry(46, 260, 20, 60).rotateX(-Math.PI / 2).translate(0, 0, 131), m), crest = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 46, 9, 40).rotateZ(Math.PI / 2).scale(1, 1, 1.5), m); crest.position.set(0, -0.55, 0.7);
    this.wave.add(body, crest);
    const tufts: THREE.Mesh[] = []; for (let i = 0; i < 90; i++) { const t = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12 + R() * 0.24, 0), foam); t.position.set((R() - 0.5) * 24, 0, R() * 2.2 - 0.4); t.userData.s = R() * 9; this.wave.add(t); tufts.push(t); }
    const base = Float32Array.from(body.geometry.attributes.position.array as Float32Array);
    this.root.add(this.wave);
    const car = tram(this); this.wave.add(car); const lamp = this.lamp(0, 1.6, -1, '#ffce86', 16, 15, this.wave);
    this.tick((dt, t, v) => {
      if (this.go) { const gap = this.front - v.player.z, k = gap > 34 ? 8.6 : gap > 16 ? 4.9 : 3.7; this.front = Math.max(END - 8, this.front - dt * k); }
      this.wave.position.set(0, this.level(), this.front);
      const p = body.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(base[i * 3] * 0.7 + t * 3) * 0.08 + Math.sin(base[i * 3 + 2] * 0.5 - t * 4) * 0.1); p.needsUpdate = true;
      tufts.forEach((o) => { o.position.y = Math.sin(t * 6 + o.userData.s) * 0.22 + 0.1; o.rotation.x = t * 2 + o.userData.s; });
      car.position.set(Math.sin(t * 0.7) * 1.2, -0.55 + Math.sin(t * 1.7) * 0.14, 7); car.rotation.set(Math.sin(t * 1.3) * 0.07, 0.25 + Math.sin(t * 0.5) * 0.25, Math.sin(t * 1.1) * 0.12); lamp.position.set(car.position.x, 1.2, 2.4);
      this.dread = this.go ? Math.min(1, 1.2 - (this.front - v.player.z) / 50) : 0.4;
      if (this.go && this.front < v.player.z - 1.4 && (this.bite -= dt) <= 0) { this.bite = 0.5; this.host.hurt(9); this.host.shake(0.35); }
    });
    const flash = nightSky(this, { k: 1.2 });
    rain(this, 3600);
    this.hemi('#5c7c82', '#161c1a', 0.6);
    this.lightning([0.5, 0.8, 0.6], 3.4, 5.5, flash);
  }
  private bite = 0;
  private level(): number { return Math.max(7.5, this.floor(0, this.front) + 1.1); }
  floor(x: number, z: number): number { return this.town ? this.town.floor(x, z) : 6; }
  waterAt(x: number, z: number): number { return z > this.front ? Math.min(this.level(), this.floor(x, z) + 1.25) : -99; }
  protected *play(): Script {
    const T = 'TOMÁS', y = this.floor(0, START);
    this.host.arm(['axe', 'shotgun'], { shotgun: [5, 6] });
    storyAudio.creak(1.2);
    yield* this.film({ from: [2.4, y + 0.7, START - 14], to: [2, y + 1.1, START - 19], look: [0, y + 2, START + 20], time: 5.6, fov: 50 });
    this.go = true; storyAudio.water(1.6); this.host.shake(0.8);
    this.say(T, 'O muro cedeu.', 1.8); this.say(T, 'Corre!', 1.4);
    this.host.turn(Math.PI);
    let n = 0; for (const z of [70, 26, -8, -52, -92]) { const s = n++ % 2 ? 1 : -1, id = z; this.offerFoe(s * 2.6, id); }
    let roar = 0; this.tick((dt) => { if ((roar -= dt) <= 0) { roar = 3.4; storyAudio.water(0.8); } });
    yield* this.reach(this.nav.snap(0, END, 0.6), 5, 'Rua acima, até ao elevador');
    this.cut('corrente');
  }
  /** infetados que aparecem à medida que se sobe */
  private offerFoe(x: number, z: number): void { let done = false; this.tick((_, __, v) => { if (!done && v.player.z < z + 26) { done = true; this.foe('runner', x, z, true); } }); }
}
