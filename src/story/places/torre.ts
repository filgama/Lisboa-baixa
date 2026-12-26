/** A descida: noventa segundos pela escada de caracol da torre, com a água a subir. */
import * as THREE from 'three';
import { city, nightSky, rain } from '../city';
import { Place, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { cabin, tower } from './elevador';
import { launch } from './props';

const TOP = 32.4, LOW = 1.8, TURNS = 3, R0 = 8.9, R1 = 11.1, PER = (TOP - LOW) / TURNS;
export class Torre extends Place {
  spawn = { x: 0, z: 10, yaw: Math.PI / 2 };
  private at = TOP;
  constructor(c: PlaceCtx) {
    super(c);
    this.hero = c.save.ending === 'tomas' ? 'ines' : 'tomas';
    this.startWeapons = ['axe'];
    this.fog = ['#1b272a', 0.011];
    this.far = 700;
    this.ambient = 0.32;
    this.view = { arm: 2.2, height: 1.7, shoulder: 0.5, fov: 64, ceiling: 7 };
    this.pace = { walk: 3.3, sprint: 5.5, drain: 5 };
    this.water = 0.2;
    tower(this, this.world, 0); const cab = new THREE.Group(); cab.position.set(0, TOP - 3, 3.6); this.world.add(cab); cabin(this, cab);
    this.terrace();
    // escada: degraus de ferro, corrimão, tirantes à torre
    const N = 80 * TURNS, P = (k: number, r: number): [number, number, number] => { const a = (k / 80) * Math.PI * 2; return [Math.sin(a) * r, TOP - (k / 80) * PER, Math.cos(a) * r]; };
    for (let k = -4; k < N + 5; k++) { const [x, , z] = P(k + 0.5, 10), y = TOP - (Math.min(N, Math.max(0, k + 0.5)) / 80) * PER, a = ((k + 0.5) / 80) * Math.PI * 2; this.box('tacto', x, y - 0.1, z, 0.86, 0.08, R1 - R0 + 0.1, a, '#a5aca6'); }
    for (let k = 0; k < N; k += 2) for (const r of [R0, R1]) { const a = P(k, r), b = P(k + 2, r); for (const h of [0.5, 1.02]) this.bar('ferro', [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], h > 1 ? 0.03 : 0.015, '#8d9690'); this.bar('ferro', [a[0], a[1] - 0.1, a[2]], [a[0], a[1] + 1.02, a[2]], 0.02, '#8d9690'); }
    for (let k = 0; k < N; k += 10) { const a = P(k, R1), b = P(k, 6); this.bar('ferro', [a[0], a[1] - 0.16, a[2]], [b[0] * 0.8, a[1] - 0.16, b[2]], 0.07, '#7c8780'); this.bar('ferro', [a[0], a[1] - 0.16, a[2]], [b[0] * 0.8, a[1] - 1.8, b[2]], 0.045, '#7c8780'); }
    const ring = (r: number) => { for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.2832, b = ((i + 1) / 72) * 6.2832; this.seg(Math.sin(a) * r, Math.cos(a) * r, Math.sin(b) * r, Math.cos(b) * r); } };
    ring(R0 + 0.1); ring(R1 - 0.1);
    this.jam(0, 1.05); this.jam(1, 2.2);
    if (c.data) { const q = new THREE.Group(); q.position.y = -7.6; this.world.add(q); city(this, -206.3, -124, c.soft ? 80 : 230, { skyline: true, parent: q, follow: false, reach: 0 }); }
    this.sea(0, 0, 1500, 1500, { colour: '#2f4a47', opacity: 0.95 });
    const boat = new THREE.Group(); boat.add(launch(this)); boat.rotation.y = Math.PI / 2; this.float(boat, 0.6, 13.2, 0.1, 0.25);
    this.lamp(2, TOP + 3.6, 5, '#ffc27a', 9, 13);
    const flash = nightSky(this, { hor: '#2c3a3a', k: 1.4 });
    rain(this, 4200);
    this.hemi('#748e94', '#251e14', 0.75);
    this.lightning([0.7, 0.6, 0.5], 3.6, 4.5, flash);
    const l = this.lamp(0, 20, 0, '#ffb45e', 26, 24); this.tick((dt, t, v) => { this.at = v.player.y; l.position.y = v.player.y + 2.4; l.intensity = 22 + Math.sin(t * 19) * 4; this.water = Math.min(1.5, this.water + dt * 0.014); if (this.timer !== null && this.timer > 0) this.timer = Math.max(0, this.timer - dt); });
  }
  /** varandim do terraço: colunas de ferro com capitel, guarda rendilhada e chão de chapa */
  private terrace(): void {
    const X = 6.1, Z = 8.6, y = TOP + 0.25, IRON = '#7f8a82', run = (ax: number, az: number, bx: number, bz: number) => {
      const l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 0.55), at = (k: number): [number, number] => [ax + (bx - ax) * k, az + (bz - az) * k];
      for (const [h, r] of [[0.12, 0.022], [0.78, 0.018], [1.08, 0.036]]) this.bar('ferro', [ax, y + h, az], [bx, y + h, bz], r, IRON);
      for (let i = 0; i < n; i++) { const [x1, z1] = at(i / n), [x2, z2] = at((i + 1) / n), xm = (x1 + x2) / 2, zm = (z1 + z2) / 2; this.bar('ferro', [x1, y, z1], [x1, y + 1.08, z1], 0.014, IRON); this.bar('ferro', [x1, y + 0.12, z1], [xm, y + 0.78, zm], 0.011, IRON); this.bar('ferro', [x2, y + 0.12, z2], [xm, y + 0.78, zm], 0.011, IRON); this.add('ferro', new THREE.TorusGeometry(0.11, 0.012, 5, 14).rotateY(Math.abs(bx - ax) > Math.abs(bz - az) ? 0 : Math.PI / 2).translate(xm, y + 0.93, zm), IRON); }
      const c = Math.round(l / 3); for (let i = 0; i <= c; i++) { const [x, z] = at(i / c); this.cyl('ferro', x, y, z, 0.075, 4.4, IRON, 10); this.cyl('ferro', x, y, z, 0.14, 0.3, IRON, 10); this.cyl('ferro', x, y + 3.6, z, 0.12, 0.12, IRON, 10); for (const s of [-1, 1]) { const k = s * 0.9 / l, [px, pz] = at(i / c + k); if (i / c + k > -0.01 && i / c + k < 1.01) this.add('ferro', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y + 3.7, z), new THREE.Vector3(x, y + 4.4, z), new THREE.Vector3(px, y + 4.45, pz)), 8, 0.03, 5), IRON); } }
    };
    run(-X, -Z, X, -Z); run(-X, -Z, -X, Z); run(X, -Z, X, Z); run(1.6, Z, X, Z); run(-X, Z, -1.6, Z);
    for (let i = 0; i < 9; i++) for (let k = 0; k < 12; k++) this.box('tacto', -5.55 + i * 1.39, y, -8 + k * 1.455, 1.36, 0.025, 1.425, 0, (i * 5 + k * 3) % 7 ? '#7d857f' : '#6b665c');
  }
  private ahead: (() => number) | null = null;
  private readonly debris: THREE.Group[] = [];
  /** viga caída a `turn` voltas do topo */
  private jam(i: number, turn: number): void {
    const a = turn * Math.PI * 2, y = TOP - turn * PER, g = new THREE.Group(); g.position.set(Math.sin(a) * 10, y, Math.cos(a) * 10); g.rotation.y = a; this.world.add(g); this.debris[i] = g;
    this.box('madeira', 0, 0.1, 0, 0.3, 0.3, 2.6, 0.5, '#7d5c38', g); this.box('madeira', 0.1, 0.5, 0, 0.26, 0.26, 2.5, -0.4, '#7d5c38', g); this.bar('ferro', [-0.4, 0, -0.8], [0.4, 1.7, 0.7], 0.06, '#7c8780', false, g);
  }
  floor(x: number, z: number): number {
    const f = (((Math.atan2(x, z) / (Math.PI * 2)) % 1) + 1) % 1; let best = TOP, d = 1e9;
    for (let k = -1; k <= TURNS; k++) {
      if ((k < 0 && f < 0.9) || (k === TURNS && f > 0.1)) continue;
      const y = Math.min(TOP, Math.max(LOW, TOP - (k + f) * PER)), q = Math.abs(y - this.at); if (q < d) { d = q; best = y; } }
    return best;
  }
  /** os dois topos da escada não têm continuação */
  slide(x: number, z: number, dx: number, dz: number, r: number) {
    const s = super.slide(x, z, dx, dz, r), f = (((Math.atan2(s.x, s.z) / (Math.PI * 2)) % 1) + 1) % 1;
    return (this.at > TOP - 0.3 && f > 0.5 && f < 0.97) || (this.at < LOW + 0.05 && f > 0.03 && f < 0.5) ? { ...s, x, z } : s;
  }
  /** voltas já descidas */
  private done01(): number { return (TOP - this.player.y) / PER; }
  protected *play(): Script {
    const me = this.hero === 'tomas' ? 'TOMÁS' : 'INÊS', other = this.hero === 'tomas' ? 'INÊS, NO RÁDIO' : 'TOMÁS, NO RÁDIO';
    this.host.arm(['axe'], {});
    yield* this.film({ from: [26, 9, 26], to: [23, 13, 23], look: [0, 18, 0], time: 3.6, fov: 58 });
    this.timer = 90;
    this.tick(() => { if (this.timer === 0) { this.timer = null; storyAudio.blast(); this.host.hurt(1000); } });
    this.say(other, 'A pressão está a subir. Eu seguro.', 3);
    this.tick(() => { if (this.ahead) this.goalSpot = spot(this.ahead()); });
    const spot = (turn: number) => { const a = turn * Math.PI * 2; return { x: Math.sin(a) * 10, z: Math.cos(a) * 10 }; };
    for (const [i, turn] of [1.05, 2.2].entries()) {
      const a = turn * Math.PI * 2, w: [number, number, number, number] = [Math.sin(a) * R0, Math.cos(a) * R0, Math.sin(a) * R1, Math.cos(a) * R1];
      // só fecha a passagem quando já se está nesta volta
      this.goal('Descer até à lancha', spot(0.1)); const lead = turn; this.ahead = () => Math.min(lead - 0.05, this.done01() + 0.1);
      yield () => this.done01() > turn - 0.35;
      this.gate(`v${i}`, [w]);
      yield () => this.done01() > turn - 0.13;
      this.ahead = null;
      yield* this.use(spot(turn - 0.045), 'Cortar a viga', { r: 2.1, hold: 1.1 });
      storyAudio.axe(); this.gate(`v${i}`, null); this.debris[i].visible = false; this.host.shake(0.4);
      if (i === 0) { this.say(other, 'Lembras-te do pai a dar corda ao relógio?', 3.2); this.say(me, 'Todas as noites.', 2); } else { this.say(other, 'Dá corda ao teu.', 2.6); storyAudio.creak(1.2); this.strike(1); }
    }
    this.goal('Saltar para a lancha', { x: 0, z: 10 }); this.ahead = () => Math.min(3, this.done01() + 0.1);
    yield () => this.done01() > 2.9;
    this.ahead = null;
    yield* this.use({ x: 0, z: 10 }, 'Saltar para a lancha', { r: 2.4, hold: 0.5 });
    this.timer = null; storyAudio.motor(true);
    yield* this.film({ from: [6, 3.4, 22], to: [10, 4.4, 30], look: [0, 6, 6], lookTo: [0, 26, 0], time: 3.6, fov: 54 });
    this.cut('silencio');
  }
}
