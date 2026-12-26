/** Telhados da Baixa: águas de telha, paredes corta-fogo e tábuas entre prédios, com a rua lá em baixo. */
import * as THREE from 'three';
import { nightSky, rain } from '../city';
import { Place, seeded, type Foe, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { crate } from './props';

const STREET = -16, ROOF = '#b3aaa0';
/** plataformas: x, z, largura, fundo, altura; percorrem-se de sul para norte */
const ROOFS: Array<[number, number, number, number, number]> = [[0, 0, 12, 13, 0], [-1, -16.5, 13, 13, 0.7], [1, -33, 12, 13, 0]];
const PLANKS: Array<[number, number, number]> = [[-1.8, -6.5, -10], [1, -23, -26.5]];
export class Telhados extends Place {
  spawn = { x: 0, z: 4.5, yaw: Math.PI };
  private readonly runner = new THREE.Object3D();
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['pistol', 'axe', 'shotgun'];
    this.fog = ['#1a2523', 0.013];
    this.far = 600;
    this.ambient = 0.35;
    this.view = { arm: 2.3, height: 1.68, shoulder: 0.6, fov: 60, ceiling: 9 };
    for (const [i, [x, z, w, d, y]] of ROOFS.entries()) {
      // caleira de lajes a meio, águas de telha dos dois lados
      this.box('fachada', x, STREET, z, w, y - STREET - 0.25, d, 0, ['#c9b27a', '#b8c0a8', '#c8a084'][i]);
      this.box('lioz', x, y - 0.25, z, w + 0.5, 0.25, d + 0.4);
      for (const s of [-1, 1]) {
        const g = new THREE.PlaneGeometry(3.7, d, 1, 1).rotateX(-Math.PI / 2).rotateZ(-s * 0.36).translate(x + s * (w / 2 - 1.55), y + 0.64, z); this.add('telha', g, ROOF);
        this.seg(x + s * (w / 2 - 3.2), z - d / 2, x + s * (w / 2 - 3.2), z + d / 2);
      }
      // mansarda e chaminés
      const s = i % 2 ? 1 : -1, mx = x + s * (w / 2 - 1.8);
      this.box('estuque', mx, y, z + 2, 1.9, 2.1, 1.8, 0, '#d8ccb0'); this.box('telha', mx, y + 2.1, z + 2, 2.3, 0.14, 2.2, 0, ROOF); this.box(this.paint('#0d1416', 0.15), mx - s * 0.96, y + 0.75, z + 2, 0.03, 1, 0.9);
      for (const k of [-3.6, -4.6]) { this.box('estuque', mx, y + 0.4, z + k, 0.6, 2.3, 0.5, 0, '#c9bda0'); this.cyl('tijolo', mx, y + 2.7, z + k, 0.13, 0.35, null, 10); }
      // antena e depósito
      this.bar('ferro', [x - s * (w / 2 - 1.6), y + 0.6, z - 3], [x - s * (w / 2 - 1.6), y + 4.2, z - 3], 0.025, '#aab0ac'); for (let k = 0; k < 6; k++) this.bar('ferro', [x - s * (w / 2 - 1.6) - 0.7 + k * 0.08, y + 4 - k * 0.12, z - 3], [x - s * (w / 2 - 1.6) + 0.7 - k * 0.08, y + 4 - k * 0.12, z - 3], 0.012, '#aab0ac');
    }
    // corta-fogos: sobem acima do telhado, com passagem
    this.firewall(-1, -10.4, 13, 0.7, [[4.85, 1.7, 9]]); this.firewall(1, -26.9, 12, 0, [[5.15, 1.7, 9]]);
    // tábuas entre prédios
    for (const [x, a, b] of PLANKS) { for (const k of [-0.36, 0, 0.36]) this.box('madeira', x + k, this.plank(x, (a + b) / 2) - 0.06, (a + b) / 2, 0.33, 0.06, Math.abs(b - a) + 1, 0, '#b08a5c'); for (const s of [-1, 1]) { this.seg(x + s * 0.62, a, x + s * 0.62, b); this.seg(x + s * 0.62, a, x + s * 5.5, a); this.seg(x + s * 0.62, b, x + s * 5.5, b); } }
    this.seg(-7, 6.4, 7, 6.4); this.seg(-7, -39.4, 7, -39.4);
    // estendal, pombal, painéis partidos
    this.bar('ferro', [-1.8, 2.1, -1], [1.8, 2.1, -1], 0.008, '#d8d4c4');
    for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.85), new THREE.MeshStandardMaterial({ color: ['#c9c4b0', '#7f9298', '#a87a5c', '#d8d2be'][i], side: THREE.DoubleSide, roughness: 0.95 })); o.position.set(-1.25 + i * 0.82, 1.65, -1); this.world.add(o); this.tick((_, t) => { o.rotation.x = Math.sin(t * 2.3 + i) * 0.3; }); }
    this.gate('roupa', null);
    this.solid('madeira', 1.4, 0.7, -14.4, 1, 1.3, 0.9, 0, '#8f9a88'); this.box('telha', 1.4, 2, -14.4, 1.3, 0.1, 1.2);
    for (const k of [0, 1]) { const g = new THREE.BoxGeometry(1.5, 0.05, 1).rotateX(-0.5).translate(-4.4, 1.9, -14 - k * 1.3); this.add(this.paint('#121c30', 0.12, 0.4), g); }
    crate(this, -1.4, 0, 3, 0.7, 0.3); crate(this, 1.6, 0.7, -21, 0.7, 0.8);
    this.solid('estuque', 1, 0, -38, 4, 0.95, 0.35, 0, '#d8ccb0');
    this.chalk('seta', -4.2, 2, -10.18, 0, 0.7); this.chalk('circulo', 4.6, 1.6, -26.7, 0, 0.6);
    this.town();
    const flash = nightSky(this, { hor: '#33423f', k: 1.3 });
    rain(this, 4200);
    this.hemi('#7d9694', '#24302c', 0.75);
    this.lamp(1, STREET + 5, -62, '#ffb25e', 420, 46); this.lamp(-1.2, 2.2, -10, '#ffc277', 5, 9);
    this.lightning([0.6, 0.6, -0.6], 3, 8, flash);
    this.root.add(this.runner);
  }
  private plank(x: number, z: number): number { const p = PLANKS.find(([a]) => Math.abs(a - x) < 2) as [number, number, number], k = (z - p[1]) / (p[2] - p[1]), i = PLANKS.indexOf(p); return ROOFS[i][4] + (ROOFS[i + 1][4] - ROOFS[i][4]) * Math.min(1, Math.max(0, k)); }
  private firewall(x: number, z: number, w: number, y: number, gaps: Array<[number, number, number]>): void { this.wall('tijolo', x - w / 2, z, x + w / 2, z, y, 2.9, 0.4, gaps); }
  /** rua em baixo e telhados até ao castelo e ao rio */
  private town(): void {
    const R = seeded(21), tint = ['#c9b27a', '#b8c0a8', '#c8a084', '#bfb8a0', '#a8b4b8'];
    this.box('calcada', 0, STREET - 0.3, -50, 12, 0.3, 190);
    this.box(this.paint('#1b1f1e', 0.35), 0, STREET - 0.02, -90, 7, 0.05, 110);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      const z = -46 - i * 15.4, h = 13.4 + R() * 3.4, x = s * (6.2 + 7);
      this.box('fachada', x, STREET, z, 14, h, 15, 0, tint[Math.floor(R() * 5)]);
      for (const q of [-1, 1]) this.add('telha', new THREE.PlaneGeometry(7.8, 15.2).rotateX(-Math.PI / 2).rotateZ(-q * 0.42).translate(x + q * 3.6, STREET + h + 1.5, z), ROOF);
    }
    // malha pombalina: quarteirões iguais, ruas direitas, mais escuros ao longe
    this.box(this.paint('#101614', 0.6), 0, STREET - 0.4, 0, 460, 0.3, 420);
    for (let i = -8; i <= 8; i++) for (let k = -11; k <= 9; k++) {
      const x = i * 25, z = k * 17 + 8, h = 12.5 + R() * 3.4; if (Math.abs(x) < 30 && (i === 0 || z < -36)) continue; if (z > 150) continue;
      this.box('fachada', x, STREET, z, 17, h, 16.4, 0, tint[Math.floor(R() * 5)]);
      for (const q of [-1, 1]) this.add('telha', new THREE.PlaneGeometry(9.6, 16.6).rotateX(-Math.PI / 2).rotateZ(-q * 0.42).translate(x + q * 4.3, STREET + h + 1.7, z), ROOF);
      for (const q of [-1, 1]) this.box('estuque', x, STREET + h - 0.4, z + q * 8, 9, 2.6, 0.3, 0, '#8d8570');
    }
    // castelo, a nascente; o Tejo, a sul, acima da rua
    const hill = this.paint('#141c18', 1);
    this.add(hill, new THREE.SphereGeometry(95, 24, 12, 0, 6.3, 0, 1.2).scale(1, 0.5, 1).translate(230, STREET - 6, -60));
    for (let i = 0; i < 9; i++) this.box('lioz', 180 + (i % 3) * 18, 18, -100 + i * 11, 9, 13 + (i % 2) * 6, 9, 0, '#5a5c50');
    const w = new THREE.Mesh(new THREE.PlaneGeometry(700, 320), new THREE.MeshStandardMaterial({ color: '#20332f', roughness: 0.12, metalness: 0.4 })); w.rotation.x = -Math.PI / 2; w.position.set(0, STREET + 3.4, 320); this.world.add(w);
    this.box('ferro', 0, STREET, 160, 300, 5, 1.2, 0, '#6d7370');
  }
  floor(x: number, z: number): number {
    for (const [i, [px, a, b]] of PLANKS.entries()) if (z < a && z > b && Math.abs(x - px) < 1.2) return ROOFS[i][4] + (ROOFS[i + 1][4] - ROOFS[i][4]) * ((a - z) / (a - b));
    return z > -8.2 ? ROOFS[0][4] : z > -24.7 ? ROOFS[1][4] : ROOFS[2][4];
  }
  /** só as peças acima do telhado param balas: para a rua dispara-se por cima do murete */
  shotDistance(x: number, z: number, dx: number, dz: number, max: number, dy: number): number { return z < -30 && dy < 0.05 ? max : this.wallDistance(x, z, dx, dz, max); }
  protected *play(): Script {
    const T = 'TOMÁS';
    this.host.arm(['pistol', 'axe', 'shotgun'], { pistol: [7, 21], shotgun: [4, 8] });
    yield* this.film({ from: [-3, 4.6, 9], to: [-1.6, 3.4, 7], look: [4, 0, 60], lookTo: [1, 1, -30], time: 6.5, fov: 56 });
    this.say(T, 'O rio está mais alto do que a rua. Só o muro o segura.');
    this.foe('runner', -1.4, -17, false); this.foe('runner', 0.6, -13.6, false);
    yield* this.reach({ x: -1.8, z: -11.8 }, 1.8, 'Passar a tábua para o telhado seguinte');
    this.foe('runner', -1, -21, true);
    yield* this.reach({ x: 1, z: -27.8 }, 1.8, 'Seguir pelos telhados');
    yield* this.use({ x: 1.6, z: -30.4 }, 'Apanhar a Hunter-06', { r: 1.9, goal: 'Alguém deixou aqui um posto de tiro' });
    this.host.give('rifle');
    this.host.arm(['pistol', 'axe', 'shotgun', 'rifle'], { rifle: [5, 10] });
    this.say(T, 'Um posto de tiro montado. Cinco cápsulas alinhadas no murete.');
    yield* this.use({ x: 1, z: -37 }, 'Apoiar a espingarda no murete', { r: 1.7 });
    this.host.put(1, -37, Math.PI);
    yield 0.6;
    this.say(T, 'Há alguém na rua. Vai a correr.');
    // vulto e perseguidores; de costas, no nevoeiro
    const who = this.npc('ines', -1, -58, Math.PI); who.y = STREET; who.speed = 1.9; who.bare = true; who.torch = true; who.target = { x: 1, z: -150 };
    const pack: Foe[] = [];
    for (let i = 0; i < 3; i++) {
      const f = this.host.spawn(`rua${i}`, 'runner', -1.6 + i * 1.6, -50 + i * 2.4, true);
      f.hp = 30; let z = -50 + i * 2.4;
      f.script = (m: Foe, dt) => { z -= dt * (2.2 + i * 0.1); m.x = -1.6 + i * 1.6 + Math.sin(this.time + i) * 0.5; m.z = Math.max(z, who.z + 1.7); m.y = STREET; m.yaw = Math.PI; return 1; };
      pack.push(f);
    }
    this.goal('Parar os que o perseguem', { x: 0, z: -56 });
    const down = () => pack.filter((f) => f.dead || f.state === 'ko' || f.hp <= 0).length;
    const t0 = this.time;
    // ficar sem balas não pode ser um beco sem saída
    let spent = this.host.shot() + 14; this.tick(() => { if (!this.done && this.host.shot() >= spent && down() < 3) { spent += 10; this.host.arm(['pistol', 'axe', 'shotgun', 'rifle'], { rifle: [5, 5] }); storyAudio.clank(0.3); this.say(T, 'Ainda há cartuchos no murete.', 2); } });
    yield () => down() === 3 || this.time - t0 > 60;
    if (down() < 3) { this.say(T, 'Não os apanhei a todos.'); this.host.hurt(1000); yield 5; return; }
    this.goal('');
    yield 0.8;
    this.say(T, 'Desceu pela grelha. Nem olhou para cima.');
    yield 3.4;
    this.say(T, 'Quem quer que seja, deve-me uma.');
    who.target = null; if (who.rig) who.rig.root.visible = false; who.y = -200;
    yield () => !this.talking;
    storyAudio.creak(0.8);
    this.cut('eco');
  }
}
