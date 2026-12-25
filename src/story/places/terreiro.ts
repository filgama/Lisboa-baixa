/** Terreiro do Paço, com a triagem abandonada; a porta do Arco fecha a praça a norte. */
import * as THREE from 'three';
import { city, nightSky, rain, type City } from '../city';
import { Place, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { bags, cot, crate, tent } from './props';

export class Terreiro extends Place {
  spawn = { x: 0, z: 44, yaw: Math.PI };
  private readonly town: City;
  private readonly key: THREE.Group;
  /** a porta do Arco, em coordenadas do lugar */
  private readonly door: [number, number];
  constructor(c: PlaceCtx) {
    super(c);
    this.cell = 1;
    this.startWeapons = ['pistol', 'axe'];
    this.fog = ['#0f1b1d', 0.013];
    this.far = 800;
    this.ambient = 0.3;
    this.view.fov = 60;
    const nav = c.renderer || typeof document !== 'undefined';
    this.town = city(this, 43, 372, 210, { landmarks: true, reach: nav && !c.soft ? 60 : 0 });
    this.nodes.push(...this.town.segs);
    this.door = this.town.local(15.8, 284.2);
    const [dx, dz] = this.door, y = (x: number, z: number) => this.floor(x, z);
    // barreira na frente de rio
    for (let i = -20; i <= 20; i++) { const x = i * 3.4, z = 52; this.box('ferro', x, y(x, z) - 0.2, z, 3.3, 5.6, 0.22, 0, i % 2 ? '#8c9490' : '#7d8682'); this.bar('ferro', [x, y(x, z) + 4, z - 0.1], [x, y(x, z), z - 3.4], 0.1, '#6d7370'); }
    this.seg(-70, 51.6, 70, 51.6);
    for (const x of [-20, -8, 9, 22]) bags(this, x, y(x, 50), 50, 7, 4);
    this.sign('PORTA 3', 0, y(0, 52) + 2.2, 51.82, 1.4, 0.4, Math.PI, '#d9b21c', '#14130e');
    // triagem: tendas, macas, cadeiras em fila
    for (const [x, z, r] of [[-27, 20, 0.1], [-27, 11, 0], [-26, 2, -0.1], [22, 14, Math.PI], [23, 4, Math.PI]]) tent(this, x, y(x, z), z, 5, 5, r);
    for (const [x, z, r] of [[-28, 20.5, 0.1], [-26, 20, 0], [-28, 10.5, 0], [-26.2, 11.4, 0.25], [21.4, 14, 0], [23.6, 3.6, 0.1]]) cot(this, x, y(x, z), z, r);
    for (let i = 0; i < 7; i++) for (let k = 0; k < 2; k++) { const x = -17 - k * 1.4, z = 22 - i * 1.5, h = y(x, z), t = i === 4; this.box(this.chair, x, h + (t ? 0.1 : 0.42), z, 0.42, 0.05, 0.42); if (!t) this.box(this.chair, x - 0.2, h + 0.45, z, 0.04, 0.45, 0.42); for (const a of [-0.18, 0.18]) for (const b of [-0.18, 0.18]) this.box('ferro', x + a, h, z + b, 0.03, 0.42, 0.03); }
    this.block(-17.7, 17.5, 2, 9.6);
    this.solid('madeira', -26, y(-26, 2), 2, 1.8, 0.8, 0.8, 0, '#a98b62');
    this.sign('TRIAGEM', -26, y(-26, 4) + 2.35, 4.6, 2.6, 0.5, 0, '#1d5b3a');
    this.sign('AGUARDE A SUA VEZ', -18, y(-18, 24) + 1.5, 24, 1.8, 0.4, 0, '#ece7d6', '#28241c');
    for (const [a, b] of [[[-12, 30], [12, 32]], [[-14, 6], [-14, 25]], [[12, 2], [14, 24]], [[dx - 7, dz + 9], [dx + 7, dz + 9]]]) { this.tape([a[0], y(a[0], a[1]) + 1.05, a[1]], [b[0], y(b[0], b[1]) + 1.05, b[1]]); for (const q of [a, b]) this.cyl('ferro', q[0], y(q[0], q[1]), q[1], 0.05, 1.2, '#c9a21c'); }
    crate(this, -10, y(-10, 36), 36, 0.9, 0.2); crate(this, 13, y(13, 28), 28, 0.8, 0.6); crate(this, 8, y(8, -14), -14, 0.9, 1);
    // projetores caídos a varrer a praça
    for (const [x, z, s] of [[10, 36, 1], [-9, 2, -1]]) {
      this.bar('ferro', [x, y(x, z) + 0.1, z], [x + s * 2.4, y(x, z) + 0.35, z - 0.6], 0.05, '#c9a21c');
      this.box(this.glow('#fff0cc', 5), x + s * 2.5, y(x, z) + 0.2, z - 0.6, 0.5, 0.4, 0.3, 0.3);
      const l = new THREE.SpotLight('#ffe6b4', 260, 60, 0.42, 0.6, 1.6); l.position.set(x + s * 2.5, y(x, z) + 0.6, z - 0.6); this.world.add(l, l.target);
      this.tick((_, t) => l.target.position.set(l.position.x + Math.sin(t * 0.3 * s + z) * 16 - s * 12, 4.6, l.position.z - 18));
    }
    this.lamp(-26, y(-26, 3) + 2.1, 3, '#ffcf8a', 12, 12);
    this.door3(dx, dz);
    this.key = new THREE.Group();
    this.box('latao', 0, 0, 0, 0.05, 0.02, 0.2, 0, null, this.key); this.add('latao', new THREE.TorusGeometry(0.06, 0.014, 6, 14).rotateX(Math.PI / 2).translate(0, 0.01, -0.14), null, this.key);
    this.key.position.set(-26, y(-26, 2) + 0.83, 2);
    this.world.add(this.key);
    const flash = nightSky(this, { k: 1.2 });
    rain(this);
    this.hemi('#6b8c94', '#2a322e', 0.8);
    // o relâmpago vem do rio: a sombra do cavalo cai na fachada norte
    this.lightning([-0.12, 0.32, 1], 4.2, 6, flash);
  }
  private readonly chair = this.paint('#2f5f8a', 0.6);
  private door3(x: number, z: number): void {
    const y = this.floor(x, z + 3);
    this.box('madeira', x, y, z + 1, 1.5, 2.6, 0.14, 0, '#4d6a50');
    this.arch('lioz', x, y - 0.05, z + 1, 1.5, 2, 3.2, 2.3, 0.35);
    this.sign('SALA DO RELÓGIO', x, y + 2.95, z + 1.2, 1.5, 0.28, 0, '#e7dfc9', '#28241c');
  }
  floor(x: number, z: number): number { return this.town ? this.town.floor(x, z) : 4; }
  protected *play(): Script {
    const T = 'TOMÁS', [dx, dz] = this.door, h = this.floor(0, 0), at = this.nav.snap(dx, dz + 2.4, 0.5);
    this.host.arm(['pistol', 'axe'], { pistol: [7, 21] });
    yield* this.film({ from: [-20, h + 1.2, 46], to: [-14, h + 1.6, 40], look: [6, h + 9, -40], time: 6, fov: 48 });
    this.say(T, 'Aqui fizeram a triagem. As cadeiras ainda estão em fila.');
    this.offer({ x: -17.7, z: 24 }, 'Ler a senha no chão', () => this.say(T, 'Senha 318. O mostrador parou na 317.'), { r: 2 });
    this.spawnPickup('t1', 'ammo_pistol', 'balas de pistola', -9, 34); this.spawnPickup('t2', 'medkit', 'estojo médico', 22, 6); this.spawnPickup('t3', 'ammo_pistol', 'balas de pistola', 9, -12);
    for (const [x, z] of [[-20, 6], [18, 18], [-6, 12], [6, -20]]) this.foe('runner', x, z);
    const goal = this.nav.snap(-24.4, 3.4, 0.5);
    yield* this.use(goal, 'Tirar a chave do gancho', { r: 2.2, goal: 'Procurar a chave do Arco no posto de triagem' });
    this.key.visible = false; storyAudio.clank(0.4);
    this.say(T, 'Chave do relógio. Se há vista para tudo, é dali.');
    this.strike(1);
    yield 1.6;
    for (const [x, z] of [[-14, -14], [12, -22], [0, 26], [-4, -16]]) this.foe('runner', x, z, true);
    this.foe('spitter', 9, -8, true);
    yield* this.use(at, 'Abrir a porta do Arco', { r: 2.4, hold: 1.4, goal: 'Atravessar a praça até à porta do Arco' });
    storyAudio.clank(1.2);
    this.cut('tranca');
  }
}
