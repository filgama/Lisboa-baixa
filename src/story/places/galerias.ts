/** Galerias Romanas: abóbadas baixas de silhar com água pela cintura e uma única luz, a de Inês. */
import { lay } from './objetos';
import * as THREE from 'three';
import { cap, lobe, shelf } from './fungo';
import { dot } from './fim';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { candle } from './props';

const HALL = [-7, 0, 7], LOW = 1.25;
export class Galerias extends Place {
  spawn = { x: -7, z: 15, yaw: Math.PI };
  private readonly nest = new THREE.Group();
  private readonly charge = new THREE.Group();
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['pistol', 'axe'];
    this.fog = ['#171108', 0.046];
    this.ambient = 0.2;
    this.view = { arm: 1.6, height: 1.6, shoulder: 0.42, fov: 60, ceiling: 2.5 };
    this.water = 0.86;
    this.tideLine = 1.35;
    this.box('lodo', 0, -0.4, 0, 22, 0.4, 36);
    // três corredores ao longo de z, ligados por arcos baixos
    for (const x of HALL) {
      this.vault('romano', x, LOW, 0, 1.75, 34, 0, null, 0.98);
      for (let z = -15; z <= 15; z += 6) this.arch('romano', x, 0, z, 3, LOW, 3.2, 3.6, 0.55);
    }
    const doors = [-11, 1, 10];
    for (const m of [-3.5, 3.5]) {
      // maciço entre corredores, atravessado por passagens
      let at = -17;
      for (const z of [...doors, 17.8]) { const b = z - 0.8, len = b - at; this.solid('romano', m, 0, at + len / 2, 3.5, 3.1, len); at = z + 0.8; }
      for (const z of doors) { this.vault('romano', m, 1.15, z, 0.8, 3.5, Math.PI / 2); this.box('romano', m, 1.92, z, 3.5, 1.2, 1.6); }
    }
    for (const s of [-1, 1]) {
      // celas laterais
      const X = s * 8.75, cells = [-8, 5];
      let at = -17;
      for (const z of [...cells, 18.2]) { const b = z - 1.2, len = b - at; this.solid('romano', X + s * 0.5, 0, at + len / 2, 1, 3.1, len); at = z + 1.2; }
      for (const z of cells) { this.box('romano', X + s * 0.5, 1.9, z, 1, 1.2, 2.4); this.vault('romano', X + s * 1.6, 1, z, 1.2, 3.2, Math.PI / 2, null, 0.75); this.box('romano', X + s * 3.2, 0, z, 0.3, 2.6, 2.6); for (const q of [-1.3, 1.3]) this.box('romano', X + s * 1.8, 0, z + q, 2.8, 2, 0.2); this.seg(X + s * 1, z - 1.2, X + s * 3, z - 1.2); this.seg(X + s * 1, z + 1.2, X + s * 3, z + 1.2); this.seg(X + s * 3, z - 1.2, X + s * 3, z + 1.2); }
    }
    for (const x of HALL) for (const z of [-17, 17]) { this.box('romano', x, 0, z + Math.sign(z) * 0.3, 3.6, 3.1, 0.6); this.seg(x - 2, z, x + 2, z); }
    // alçapão da Rua da Conceição
    for (let i = 0; i < 9; i++) this.bar('ferro', [-7.35, 0.4 + i * 0.32, 16.8], [-6.65, 0.4 + i * 0.32, 16.8], 0.022, '#8d6a48');
    this.box(this.glow('#54707a', 0.7), -7, 2.93, 16, 0.9, 0.02, 0.9);
    // ex-votos e velas
    for (const [x, z] of [[-8.62, -3], [8.62, -2], [8.62, 13], [1.62, 6]]) {
      const s = x > 0 ? -1 : 1;
      this.box('romano', x, 1.1, z, 0.28, 0.12, 1.8);
      for (let i = 0; i < 8; i++) candle(this, x + s * 0.02, 1.22, z - 0.75 + i * 0.21, 0.06 + ((i * 7) % 5) * 0.03);
      lay(this, ['castical', x + s * 0.04, 1.22, z + 0.82, 0.4], ['vela', x + s * 0.03, 1.22, z - 0.84, 0]);
      for (let i = 0; i < 5; i++) this.box('latao', x - s * 0.12, 1.55 + (i % 2) * 0.16, z - 0.6 + i * 0.3, 0.02, 0.15, 0.1);
    }
    this.lamp(-8.2, 1.7, -3, '#ff9c3c', 4, 7); this.lamp(8.2, 1.7, -1.6, '#ff9c3c', 4, 7);
    // ninho preso aos arcos como um lustre
    this.nest.position.set(0, 1.95, -9); this.world.add(this.nest);
    const R = seeded(5);
    for (let i = 0; i < 13; i++) { const a = R() * 6.28, r = R() * 0.62, y = -R() * 0.5 * (1 - r * 0.5); this.add('fungo', lobe(R, 0.24 + R() * 0.2).translate(Math.cos(a) * r, y + 0.35, Math.sin(a) * r), null, this.nest); }
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, h = R(); this.add('fungo', shelf(R, 0.2 + R() * 0.24).rotateX((R() - 0.5) * 0.3).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * (0.72 - h * 0.35), 0.5 - h * 0.7, Math.sin(a) * (0.72 - h * 0.35)), null, this.nest); }
    for (let i = 0; i < 22; i++) { const a = R() * 6.28, r = R() * 0.55; this.add('fungo', cap(R, 0.05 + R() * 0.06).rotateX(Math.PI + (R() - 0.5) * 0.6).translate(Math.cos(a) * r, -0.28 + r * 0.4, Math.sin(a) * r), null, this.nest); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28; const c = Math.cos(a), q = Math.sin(a), w = () => (R() - 0.5) * 0.3; this.add('fungo', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[c * 0.4, 0.3, q * 0.4], [c * 0.8 + w(), 0.5 + w(), q * 1.1 + w()], [c * 1.25 + w(), 0.62 - Math.abs(c) * 0.3 + w(), q * 1.9 + w()], [c * 1.62, 0.92 - Math.abs(c) * 0.7, q * 2.8]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 18, 0.022 + R() * 0.03, 6), '#a8764a', this.nest); }
    const heart = this.lamp(0, -0.1, 0, '#ff8a2c', 7, 9, this.nest);
    this.tick((_, t) => { const k = 1 + Math.sin(t * 1.6) * 0.045; this.nest.scale.set(k, 1, k); heart.intensity = 5 + Math.sin(t * 1.6) * 3; });
    // esporos: no reflexo caem para cima
    const n = 240, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) pos.set([(R() - 0.5) * 3.2, 0.9 + R() * 1.8, -9 + (R() - 0.5) * 9], i * 3);
    const sp = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ map: dot(false), color: '#ffb868', size: 0.03, transparent: true, opacity: 0.75, depthWrite: false })); this.world.add(sp);
    this.tick((dt) => { const p = sp.geometry.attributes.position; for (let i = 0; i < n; i++) { let y = p.getY(i) - dt * 0.12; if (y < this.water) y = 2.7; p.setY(i, y); } p.needsUpdate = true; });
    // carga: três cilindros e um temporizador
    for (const a of [-0.1, 0, 0.1]) this.cyl(this.paint('#b83a22', 0.5), a, 0, 0, 0.05, 0.36, null, 12, 0.05, this.charge);
    this.box(this.paint('#1d2022', 0.5), 0, 0.12, 0.07, 0.2, 0.11, 0.06, 0, null, this.charge); this.box(this.glow('#ff3a20', 3), 0.05, 0.16, 0.105, 0.06, 0.03, 0.01, 0, null, this.charge);
    this.charge.visible = false; this.charge.position.set(0, 1.55, -8.1); this.world.add(this.charge);
    // saco de ferramentas, preso num gancho
    this.box('pano', 9.6, 0.95, 5, 0.34, 0.36, 0.7, 0, '#8a5a28'); this.solid('romano', 10.4, 0, 5, 1.1, 0.95, 1.6);
    for (const [x, z] of [[-6.4, 6], [0.8, -2], [7.4, -13], [-7.4, -13]]) { const g = new THREE.Group(); this.box('madeira', 0, -0.14, 0, 0.6, 0.12, 0.4, 0.4, '#a5835a', g); this.float(g, x, z, 0.02, 0.3); }
    this.sea(0, 0, 26, 36, { mirror: true, colour: '#0a0a06' });
    this.hemi('#957a48', '#2a2214', 0.42);
  }
  onShot(): void { this.host.alert(this.player.x, this.player.z, 40); }
  protected *play(): Script {
    const I = 'INÊS';
    this.mask = false;
    this.host.arm(['pistol', 'axe'], { pistol: [7, 14] });
    yield* this.film({ from: [0, 1.32, 8], to: [0, 1.22, 3], look: [0, 1.5, -9], time: 6, fov: 52 });
    this.say(I, 'Água pela cintura. Às três e meia já cá não dá para estar.');
    this.spawnPickup('g1', 'ammo_pistol', 'balas de pistola', -9.8, -8, 1);
    yield* this.use({ x: 8.3, z: 5 }, 'Tirar o saco das ferramentas', { r: 1.7, hold: 0.8, goal: 'Buscar o saco das ferramentas à cela' });
    this.say(I, 'Maçarico, cargas, giz. Chega para três portas.');
    this.foe('spitter', 0, -13); this.foe('runner', -7, -13); this.foe('runner', 7, -14, true);
    yield* this.reach({ x: 0, z: -3 }, 2.2, 'Encontrar o ninho');
    this.mask = true;
    this.say(I, 'Máscara. Os Tecedores andam por aqui.');
    yield* this.use({ x: 0, z: -7.2 }, 'Prender a carga ao ninho', { r: 1.9, hold: 2.2, goal: 'Montar a primeira carga debaixo do ninho' });
    this.charge.visible = true; storyAudio.clank(0.6);
    this.foe('spitter', 7, -11, true); this.foe('runner', -7, -11, true);
    yield* this.use({ x: 1.1, z: -11 }, 'Marcar a parede com um círculo', { r: 1.7, hold: 0.9, goal: 'Avisar quem vier atrás' });
    this.chalk('circulo', 1.7, 1.5, -11.9, -Math.PI / 2, 0.55);
    this.say(I, 'Círculo é carga. Quem perceber, percebe.');
    yield () => this.alive() === 0;
    yield* this.use({ x: 7, z: -15.6 }, 'Descer para a estacaria', { r: 1.8, hold: 1, goal: 'Sair pela galeria do fundo' });
    yield* this.film({ from: [6.4, 1.05, -13.2], to: [6.4, 0.95, -13.6], look: [7, 1.4, -17], time: 2.6, fov: 34 });
    this.cut('gota');
  }
}
