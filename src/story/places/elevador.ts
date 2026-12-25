/** Elevador de Santa Justa. A cabina está parada na origem; é a torre e a cidade que descem. */
import * as THREE from 'three';
import { city, nightSky, rain } from '../city';
import { Place, type Foe, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';
import { storyAudio } from '../audio';

const TOP = 32.4, FH = 5.4, IRON = '#7c8780';
/** patamar onde a cabina encrava da segunda vez */
const LANDING = 21.6;

export function lattice(): THREE.Texture | null {
  return drawn(512, 512, (g) => {
    g.strokeStyle = '#8b958e'; g.lineWidth = 11; g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = i * 128;
      g.lineWidth = 11; g.beginPath(); g.moveTo(a + 5, 512); g.lineTo(a + 5, 200); g.quadraticCurveTo(a + 5, 90, a + 64, 24); g.quadraticCurveTo(a + 123, 90, a + 123, 200); g.lineTo(a + 123, 512); g.stroke();
      g.lineWidth = 6; g.beginPath(); g.arc(a + 64, 150, 30, 0, 7); g.stroke();
      for (let k = 0; k < 4; k++) { const b = (k * Math.PI) / 2; g.beginPath(); g.arc(a + 64 + Math.cos(b) * 14, 150 + Math.sin(b) * 14, 12, 0, 7); g.stroke(); }
      g.lineWidth = 5; for (let k = 0; k < 3; k++) { const y = 220 + k * 98; g.beginPath(); g.moveTo(a, y + 90); g.quadraticCurveTo(a + 64, y + 40, a + 128, y); g.moveTo(a + 128, y + 90); g.quadraticCurveTo(a + 64, y + 40, a, y); g.stroke(); g.beginPath(); g.arc(a + 64, y + 45, 10, 0, 7); g.stroke(); }
    }
    g.fillStyle = '#8b958e'; g.fillRect(0, 0, 512, 16); g.fillRect(0, 494, 512, 18);
  });
}

/** a torre inteira, com a base em y=0 e o centro em z=-3.6; serve também o átrio e a descida */
export function tower(p: Place, parent: THREE.Object3D, z0 = -3.6, open = -1): void {
  const lat = new THREE.MeshStandardMaterial({ map: lattice(), alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5, color: '#9aa39c' });
  const W = 8.5, D = 14.5, quad = (w: number, h: number, x: number, y: number, z: number, ry: number) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.round(w / 4.2)); if (lat.map) lat.map.wrapS = THREE.RepeatWrapping; p.add(lat, g.rotateY(ry).translate(x, y, z), null, parent, true, true); };
  for (let i = 0; i < 6; i++) {
    const m = (i + 0.5) * FH, y = (i + 1) * FH;
    quad(D, FH, W / 2, m, z0, Math.PI / 2); quad(D, FH, -W / 2, m, z0, Math.PI / 2); quad(W, FH, 0, m, z0 - D / 2, 0); if (i !== open) quad(W, FH, 0, m, z0 + D / 2, 0);
    for (const x of [-W / 2, W / 2]) p.box('ferro', x, y - 0.18, z0, 0.42, 0.36, D + 0.6, 0, IRON, parent);
    for (const z of [-D / 2, D / 2]) p.box('ferro', 0, y - 0.18, z0 + z, W + 0.6, 0.36, 0.42, 0, IRON, parent);
    // arcos em relevo, só nas faces que se veem da cabina
    for (const x of [-W / 2, W / 2]) for (const z of [-3.6, 0, 3.6]) { const c = new THREE.TorusGeometry(1.55, 0.07, 5, 14, Math.PI).scale(1, 1.35, 1).rotateY(Math.PI / 2).translate(x, m + 0.35, z0 + z); p.add('ferro', c, IRON, parent); }
  }
  for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2, 0, D / 2]) if ((x || z) && !(open >= 0 && !x && z > 0)) p.box('ferro', x, 0, z0 + z, 0.4, TOP, 0.4, 0, IRON, parent);
  // casa das máquinas e passadiço
  p.box('ferro', 0, TOP - 0.1, z0, W + 4, 0.35, D + 3, 0, IRON, parent);
  p.box('ferro', 0, TOP + 4.8, z0, W + 4, 0.35, D + 3, 0, IRON, parent);
}

/** cabina de madeira e latão, com espelhos manchados, banco corrido, manípulo e chapa */
export function cabin(p: Place, parent: THREE.Object3D, lit = true): THREE.PointLight | null {
  const wood = '#d6cfc0', W = 3.6, D = 4.4, H = 2.75;
  p.box('soalho', 0, -0.12, 0, W + 0.2, 0.12, D + 0.2, 0, '#c89a66', parent);
  p.box('madeira', 0, H, 0, W + 0.3, 0.14, D + 0.3, 0, wood, parent);
  for (const x of [-W / 2, W / 2]) {
    p.box('madeira', x, 0, 0, 0.09, 1.0, D, 0, wood, parent);
    p.box('madeira', x, 2.35, 0, 0.09, 0.4, D, 0, wood, parent);
    for (const z of [-D / 2, -0.75, 0.75, D / 2]) p.box('madeira', x, 0, z, 0.13, H, 0.13, 0, '#bfa27a', parent);
    p.box('latao', x, 1.0, 0, 0.14, 0.05, D, 0, null, parent);
    for (const z of [-1.47, 0, 1.47]) for (const k of [-0.24, 0.24]) p.box('latao', x, 1.05, z + k, 0.03, 1.3, 0.03, 0, null, parent);
  }
  p.box('madeira', 0, 0, -D / 2, W, H, 0.09, 0, wood, parent);
  const mir = new THREE.MeshStandardMaterial({ color: '#8f9a94', roughness: 0.12, metalness: 0.95 });
  for (const x of [-0.95, 0.95]) { p.box(mir, x, 1.05, -D / 2 + 0.06, 1.45, 1.35, 0.02, 0, null, parent); for (const q of [-0.74, 0.74]) p.box('latao', x + q, 1.03, -D / 2 + 0.07, 0.05, 1.4, 0.03, 0, null, parent); for (const y of [1.02, 2.4]) p.box('latao', x, y, -D / 2 + 0.07, 1.52, 0.05, 0.03, 0, null, parent); }
  // bancos corridos
  for (const x of [-1, 1]) { p.box('madeira', x * (W / 2 - 0.27), 0.42, -0.5, 0.44, 0.07, 3, 0, '#a5865c', parent); for (const z of [-1.8, -0.5, 0.8]) p.box('madeira', x * (W / 2 - 0.27), 0, z, 0.3, 0.42, 0.06, 0, '#a5865c', parent); }
  // manípulo e chapa
  p.cyl('latao', 1.42, 0, 1.75, 0.07, 1.0, null, 12, 0.07, parent);
  p.add('latao', new THREE.CylinderGeometry(0.19, 0.19, 0.07, 20).rotateX(Math.PI / 2).translate(1.42, 1.08, 1.75), null, parent);
  p.sign('ASCENSOR DE SANTA JUSTA\nLISBOA · 1902\nLOTAÇÃO 25 PESSOAS', 0, 2.52, D / 2 - 0.03, 1.2, 0.3, Math.PI, '#8c6d36', '#241a0c', 0.05).removeFromParent();
  p.add('latao', new THREE.SphereGeometry(0.11, 16, 10).translate(0, H - 0.1, 0), null, parent);
  if (!lit) return null;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffd89a', emissive: '#ffc06a', emissiveIntensity: 5 }));
  bulb.position.set(0, H - 0.28, 0); bulb.name = 'lampada'; parent.add(bulb);
  return p.lamp(0, H - 0.4, 0.2, '#ffd7a0', 10, 11, parent);
}
/** grade de fole */
export function gate(p: Place, parent: THREE.Object3D, z: number): THREE.Group {
  const g = new THREE.Group(), m = p.paint('#8c6d3a', 0.35, 0.85);
  for (let i = 0; i <= 14; i++) { const x = -1.68 + i * 0.24; const b = new THREE.Mesh(new THREE.BoxGeometry(0.025, 2.3, 0.025), m); b.position.set(x, 1.15, 0); g.add(b); if (i < 14) for (const y of [0.4, 0.95, 1.5, 2.05]) for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.36, 0.012), m); d.position.set(x + 0.12, y, 0); d.rotation.z = s * 0.73; g.add(d); } }
  g.position.z = z;
  parent.add(g);
  return g;
}

type Pass = 1 | 2 | 3;
export class Elevador extends Place {
  spawn = { x: 0.1, z: -0.4, yaw: 0 };
  private readonly cab = new THREE.Group();
  private readonly other = new THREE.Group();
  private readonly grate: THREE.Group;
  private readonly lampLight: THREE.PointLight;
  private readonly bulb: THREE.Mesh;
  lift = 0;
  private want = 0;
  private flicker = 0;
  private out = false;
  /** quem subiu antes deste instante larga a grade e cai */
  private shed = -1;
  constructor(c: PlaceCtx, readonly pass: Pass) {
    super(c);
    this.root.add(this.cab);
    this.startWeapons = ['flamethrower', 'axe', 'shotgun'];
    this.fog = ['#10181a', 0.011];
    this.far = 900;
    this.ambient = 0.3;
    this.view = { arm: pass === 2 ? 0.95 : 1.3, height: 1.66, shoulder: pass === 2 ? -0.45 : 0.5, fov: 58, ceiling: 2.5 };
    this.pace = { walk: 2.1, sprint: 3, drain: 12 };
    cabin(this, this.cab);
    this.lampLight = this.cab.children.find((o) => (o as THREE.PointLight).isPointLight) as THREE.PointLight;
    this.bulb = this.cab.getObjectByName('lampada') as THREE.Mesh;
    this.grate = gate(this, this.cab, 2.2);
    this.sign('ASCENSOR DE SANTA JUSTA\nLISBOA · 1902 · LOTAÇÃO 25', 0, 2.55, 2.13, 1.5, 0.24, Math.PI, '#8c6d36', '#241a0c', 0.08).removeFromParent();
    const plate = this.sign('SANTA JUSTA · LISBOA · 1902\nLOTAÇÃO 25 PESSOAS', 0, 2.54, -2.12, 1.5, 0.24, 0, '#8c6d36', '#241a0c', 0.08);
    this.cab.add(plate);
    tower(this, this.world, -3.6, 4);
    cabin(this, this.other, false);
    this.other.position.z = -7.2;
    this.world.add(this.other);
    this.lamp(0, 2.3, 0, '#ffb860', 6, 9, this.other);
    // patamar do encravamento e fachada a que a cabina encosta
    this.box('soalho', 0, LANDING - 0.14, 4.5, 6.4, 0.14, 4.4);
    for (const x of [-3.1, 3.1]) this.box('estuque', x, LANDING, 4.5, 0.2, 3, 4.4);
    this.box('estuque', 0, LANDING, 6.7, 6.4, 3, 0.2);
    this.box('madeira', 0.6, LANDING, 6.58, 1.1, 2.1, 0.08, 0, '#6d4a2b');
    this.box('madeira', 0, LANDING + 3, 4.5, 6.4, 0.12, 4.4);
    // cidade às escuras em volta
    const base = -0.2;
    if (c.data) { const q = new THREE.Group(); q.position.set(0, base - 7.5, -3.6); this.world.add(q); city(this, -206.3, -124, c.soft ? 80 : 130, { parent: q, follow: false, reach: c.soft ? 0 : 40 }); }
    const flash = nightSky(this);
    rain(this, 2600);
    this.hemi('#6b8088', '#26221a', 0.75);
    this.lightning([0.7, 0.6, 0.5], 3.4, 7, flash);
    // paredes da cabina e do patamar
    this.block(0, 0, 3.4, 4.3);
    this.seg(-3, 2.2, -1.7, 2.2); this.seg(1.7, 2.2, 3, 2.2); this.seg(-3, 2.2, -3, 6.5); this.seg(3, 2.2, 3, 6.5); this.seg(-3, 6.5, 3, 6.5);
    this.nodes.splice(2, 1); // o lado da grade é um portão à parte
    this.gate('grade', [[-1.7, 2.15, 1.7, 2.15]]);
    for (const x of [-1, 1]) this.block(x * 1.53, -0.5, 0.44, 3);
    this.lift = this.want = pass === 1 ? 2 : pass === 2 ? 11 : 0.2;
    this.tick((dt, t) => this.move(dt, t));
  }
  private move(dt: number, t: number): void {
    const d = this.want - this.lift;
    this.lift += Math.sign(d) * Math.min(Math.abs(d), dt * 0.62);
    const going = Math.abs(d) > 0.01, jolt = going ? Math.sin(t * 31) * 0.004 : 0;
    this.world.position.y = -this.lift + jolt;
    this.other.position.y = TOP - this.lift * 1 - 1.2;
    this.flicker = Math.max(0, this.flicker - dt);
    const on = this.out ? 0 : this.flicker > 0 && Math.sin(t * 47) + Math.sin(t * 29) > 0.1 ? 0.08 : 1;
    this.lampLight.intensity = 9 * on;
    (this.bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 5 * on;
    this.dread = 0.25 + this.lift / 60;
  }
  height(x: number, z: number): number { return this.floor(x, z); }
  shotDistance(_x: number, _z: number, _dx: number, _dz: number, max: number): number { return max; }

  /** sombra que trepa pela torre, por fora da grade */
  private climber(x: number, z: number, from: number, speed: number): Foe {
    const f = this.host.spawn(`trepa${x}${this.time}`, 'runner', x, z, true);
    let y = from, bite = 0; const born = this.time;
    f.hp = 40;
    f.script = (m: Foe & { sees?: boolean }, dt) => {
      m.sees = true;
      if (this.shed >= born) { y -= dt * 11; m.y = y; m.hp = Math.min(m.hp, 1); if (y < -45) { m.hp = 0; m.dead = true; } return 0; }
      const stop = Math.abs(x) < 1.8 ? 0 : 9;
      y = Math.min(stop, y + (speed + (Math.abs(this.want - this.lift) > 0.01 ? -0.3 : 0)) * dt);
      m.x = x; m.z = z; m.y = y; m.yaw = Math.atan2(-x * 0.2, -z);
      if (stop === 0 && y >= -0.05) {
        if ((bite += dt) > 1.7) { bite = 0; this.flicker = 0.5; storyAudio.clank(0.8); this.host.shake(0.3); if (Math.hypot(this.player.x - x, this.player.z - z) < 1.5) this.host.hurt(9); }
        return 0.4;
      }
      return 1;
    };
    return f;
  }
  private *lever(text: string, spot = { x: 1.05, z: 1.5 }): Script { yield* this.use(spot, text, { r: 1.25, hold: 1.1, goal: text }); storyAudio.clank(); storyAudio.motor(true); }
  private *jam(at: number): Script {
    this.want = at;
    yield () => Math.abs(this.lift - at) < 0.02;
    storyAudio.clank(1.4); storyAudio.motor(false);
    this.host.shake(0.55); this.flicker = 1.6;
    yield 1.2;
  }
  protected *play(): Script {
    const T = 'TOMÁS';
    if (this.pass === 2) {
      this.host.arm(['flamethrower', 'axe', 'shotgun'], { flamethrower: [34, 0], shotgun: [2, 0] });
      this.flicker = 1;
      yield* this.film({ from: [-0.95, 1.42, 0.75], to: [-0.72, 1.32, 0.5], look: [0.05, 1.05, -0.3], time: 4.2, fov: 34 });
      this.say(T, 'Encravou outra vez.');
      yield* this.use({ x: -0.4, z: 0.6 }, 'Olhar para a mão', { r: 1.6, goal: 'A mão direita não fecha' });
      this.say(T, 'A palma está queimada através da luva.');
      this.say(T, 'Já não dói. Isso é mau sinal.');
      yield* this.film({ from: [-0.62, 1.32, this.player.z + 0.85], to: [-0.5, 1.2, this.player.z + 0.7], look: [this.player.x - 0.2, 1.05, this.player.z + 0.2], time: 5, fov: 26 });
      this.climber(-1.2, 2.75, -7, 1.5); this.climber(1.3, 2.75, -10, 1.6);
      this.say(T, 'Vêm pela grade.');
      yield* this.lever('Forçar o manípulo');
      this.want = 20;
      this.climber(0.2, 2.75, -9, 1.7);
      yield 13;
      this.flicker = 2;
      this.cut('grade');
      return;
    }
    const first = this.pass === 1;
    this.host.arm(['flamethrower', 'axe', 'shotgun'], { flamethrower: [first ? 62 : 88, 0], shotgun: [3, 2] });
    if (first) {
      // plano de abertura: a cabina acesa a subir sozinha numa cidade às escuras
      this.want = 9;
      yield* this.film({ from: [15, -1, 24], to: [9, 1.5, 17], look: [0, 1.5, 0], time: 6.5, fov: 40 }, { from: [-1.35, 1.75, 1.7], to: [-1.2, 1.65, 1.5], look: [0.1, 1.35, -0.5], time: 4, fov: 46 });
      this.say(T, 'Sobe. Vá lá, sobe.');
      this.offer({ x: 0, z: 0 }, 'Ver a arma', () => { storyAudio.sizzle(0.6); this.say(T, 'O cano ainda está quente.'); }, { r: 0.9, when: () => this.host.weapon() === 'flamethrower' });
    } else {
      this.want = 9;
      yield* this.film({ from: [2.9, 0.7, 5.2], to: [1.9, 1.2, 4.4], look: [0, 1.3, 0], time: 4, fov: 44 });
      this.say(T, 'A Inês está lá em cima. Tem de estar.');
    }
    this.goal('Aguentar até ao topo');
    yield 5;
    this.climber(3.6, 0.6, -9, 1.9); this.climber(-3.6, -0.8, -12, 2.1);
    yield* this.jam(11);
    this.say(T, first ? 'Agora não!' : 'Outra vez aqui. Eu sei como isto se solta.');
    this.climber(-1.1, 2.75, -6, 1.6); this.climber(1.1, 2.75, -9, 1.5);
    yield* this.lever('Forçar o manípulo');
    this.want = LANDING;
    yield 4;
    // a segunda cabina passa a descer
    this.say(T, first ? 'A outra cabina vem a descer. Vazia.' : 'A outra cabina vem a descer, vazia, com o chão molhado. Alguém subiu nela há pouco.');
    this.climber(0, 2.75, -11, 1.8);
    yield* this.jam(LANDING);
    this.say(T, 'Patamar. A grade não aguenta.');
    this.shed = this.time;
    storyAudio.shout(true);
    yield 1;
    this.gate('grade', null);
    this.grate.scale.x = 0.12; this.grate.position.x = -1.45;
    storyAudio.clank(1.5);
    for (const [x, z] of [[-1.6, 5.6], [1.4, 5.9], [0, 5.2]]) this.foe('runner', x, z, true);
    this.goal('Segurar o patamar');
    yield () => this.alive() === 0;
    if (!first) { this.foe('clicker', 0.6, 5.8, true); this.foe('runner', -1.5, 5.8, true); yield 0.4; yield () => this.alive() === 0; }
    yield* this.lever('Fechar a grade e subir');
    this.grate.scale.x = 1; this.grate.position.x = 0;
    this.gate('grade', [[-1.7, 2.15, 1.7, 2.15]]);
    if (this.player.z > 1.9) this.host.put(0, 0.8);
    if (first) {
      this.want = 28;
      yield 3.5;
      this.say(T, 'Seis minutos. Só preciso de seis minutos.');
      yield 5;
      this.flicker = 1.4;
      yield 1.4;
      this.out = true;
      this.host.lantern(false);
      yield 1.3;
      this.strike(1);
      yield 0.12;
      this.cut('relampago');
    } else {
      this.want = TOP;
      yield 5;
      this.say(T, 'Quatro anos a ouvir a mesma gravação. E ela estava dois minutos à minha frente.');
      yield () => this.lift > TOP - 0.05;
      storyAudio.clank();
      yield 1;
      this.cut('subida');
    }
  }
}
