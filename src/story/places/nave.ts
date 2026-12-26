/** Nave do Carmo: arcos sem teto desde 1755, com o Hospedeiro no lugar da abóbada. */
import * as THREE from 'three';
import { cap, lobe, shelf } from './fungo';
import { nightSky, rain } from '../city';
import { Place, seeded, type Foe, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { hera, moss, pistolProp, put, rubble } from './props';

const BAYS = [16, 8, 0, -8, -16], X = 5.4;
interface Fire { x: number; z: number; on: boolean }
interface Pillar { g: THREE.Group; x: number; z: number; fall: number }
export class Nave extends Place {
  spawn = { x: 0, z: 20.5, yaw: Math.PI };
  private readonly fires: Fire[] = [];
  private readonly pillars = new Map<string, Pillar>();
  private readonly hung = new THREE.Group();
  private readonly valve = new THREE.Group();
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['flamethrower', 'axe', 'shotgun'];
    this.fog = ['#15191a', 0.012];
    this.far = 600;
    this.ambient = 0.3;
    this.view = { arm: 2.6, height: 1.72, shoulder: 0.6, fov: 64, ceiling: 99 };
    this.box('lioz', 0, -0.4, -2, 30, 0.4, 62, 0, '#9a917e');
    // laje molhada: a água da chuva faz espelho entre os pilares
    this.water = 0.012; this.tideLine = 0.03;
    this.sea(0, -2, 24.6, 54, { mirror: true, colour: '#0d1112' });
    // paredes das naves laterais, com janelas ogivais
    for (const s of [-1, 1]) {
      this.seg(s * 12.4, -27, s * 12.4, 27);
      for (const z of [20, ...BAYS.map((b) => b - 4), 24]) this.box('lioz', s * 12.7, 0, z, 1, 13, 1, 0, '#a89e88');
      for (let i = 0; i < 6; i++) this.arch('lioz', s * 12.7, 3.4, 20 - i * 8, 2, 4, 9, 8, 0.6, Math.PI / 2, true);
      this.box('lioz', s * 12.7, 0, 0, 0.6, 3.4, 48);
    }
    // portal ocidental e cabeceira
    this.arch('lioz', 0, 0, 25.4, 3, 3.6, 13, 25, 1, 0, true); this.seg(-12.5, 25, 12.5, 25);
    this.box('madeira', 0, 0, 25.6, 3, 5.2, 0.2, 0, '#5a3d24');
    for (const [x, w] of [[0, 7], [-8.4, 4.4], [8.4, 4.4]]) this.arch('lioz', x, 0, -25.4, w, w > 5 ? 7.4 : 4, w > 5 ? 15 : 11, w > 5 ? 9.8 : 7.6, 0.9, 0, true);
    this.box('lioz', 0, 0, -31, 9.6, 14.4, 0.6); for (const s of [-1, 1]) this.box('lioz', s * 4.6, 0, -28.2, 0.6, 14.4, 5.6); this.box('lioz', 0, 14.4, -28.2, 9.8, 0.5, 6.2);
    for (const s of [-1, 1]) this.box('lioz', s * 8.4, 0, -26.4, 7, 9, 0.5);
    this.seg(-12.5, -25, -3.5, -25); this.seg(3.5, -25, 12.5, -25); this.seg(-3.5, -25, -3.5, -30.4); this.seg(3.5, -25, 3.5, -30.4); this.seg(-3.5, -30.4, 3.5, -30.4);
    // pilares, cada um numa peça, para poderem cair
    for (const z of BAYS) for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(s * X, 0, z); this.world.add(g); this.pillars.set(`${s}|${z}`, { g, x: s * X, z, fall: 0 });
      this.box('lioz', 0, 0, 0, 1.9, 0.6, 1.9, 0, null, g); this.cyl('lioz', 0, 0.6, 0, 0.62, 7, null, 16, 0.62, g);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; this.cyl('lioz', Math.cos(a) * 0.68, 0.6, Math.sin(a) * 0.68, 0.17, 7, null, 8, 0.17, g); }
      this.add('lioz', new THREE.LatheGeometry([[0.86, 0], [0.92, 0.04], [0.88, 0.1], [0.84, 0.16], [0.9, 0.34], [1.06, 0.52], [1.1, 0.56], [1.1, 0.66], [1.02, 0.7], [0, 0.7]].map((q) => new THREE.Vector2(q[0], q[1])), 8).rotateY(Math.PI / 8).translate(0, 7.45, 0), null, g); for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; this.add('lioz', new THREE.SphereGeometry(0.13, 7, 5).scale(1, 1.5, 0.7).rotateY(a).translate(Math.sin(a) * 0.96, 7.82 + (k % 2) * 0.12, Math.cos(a) * 0.96), null, g); } this.cyl('lioz', 0, 8.1, 0, 0.5, 3.4, null, 12, 0.42, g);
      this.gate(`p${s}|${z}`, Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.283, b = ((i + 1) / 8) * 6.283; return [s * X + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95, s * X + Math.cos(b) * 0.95, z + Math.sin(b) * 0.95]; }));
    }
    // arcos: os das arcadas e os que atravessam a nave, nus contra o céu
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) this.rib(s * X, 8, BAYS[i], s * X, 8, BAYS[i + 1], 5.4, 0.34);
    for (const z of BAYS) this.rib(-X, 11.2, z, X, 11.2, z, 7.4, 0.36);
    for (const z of BAYS) for (const s of [-1, 1]) this.rib(s * X, 7.6, z, s * 12.4, 6.4, z, 3.6, 0.26);
    // túmulos, lápides, pedra solta
    for (const [x, z, r] of [[-9.6, 12, 0], [9.8, 14, 0.1], [9.4, -6, 0], [-9.8, -3, -0.1]]) { this.solid('lioz', x, 0, z, 1.3, 0.95, 2.6, r); this.box('lioz', x, 0.95, z, 1.45, 0.16, 2.75, r); this.add('lioz', new THREE.CapsuleGeometry(0.26, 1.3, 5, 10).rotateX(Math.PI / 2).scale(1, 0.6, 1).rotateY(r).translate(x, 1.18, z)); }
    for (const [x, z] of [[11.4, 7], [-11.4, -18], [11.4, -14]]) { this.solid('lioz', x, 0, z, 0.4, 1.7, 1.1); }
    rubble(this, 2.4, 0, 12, 1.4, 22, 'lioz'); rubble(this, -2.6, 0, -4, 1.2, 18, 'lioz'); rubble(this, 9, 0, 3, 1.4, 20, 'lioz');
    this.ruin();
    this.host2(); this.trap();
    // válvula de gás na capela-mor
    this.valve.position.set(0, 0, -28.4); this.world.add(this.valve);
    for (const s of [-1, 1]) this.bar('ferro', [s * 0.55, 0, 0], [s * 0.55, 2.8, 0], 0.13, '#8a5a2c', false, this.valve); this.bar('ferro', [-3, 1.1, 0], [3, 1.1, 0], 0.17, '#8a5a2c', false, this.valve);
    const wheel = new THREE.Group(); wheel.name = 'roda'; wheel.position.set(0, 1.12, 0.36); this.valve.add(wheel); this.add(this.paint('#b8321e', 0.45, 0.4), new THREE.TorusGeometry(0.34, 0.04, 10, 28), null, wheel); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; this.bar(this.paint('#b8321e', 0.45, 0.4), [0, 0, 0], [Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0], 0.024, null, false, wheel); }
    this.cyl('latao', 1.3, 1.3, -28.3, 0.16, 0.12, null, 18); this.block(0, -28.4, 6, 0.7); this.clock(-1.3, 1.65, -28.1, 0, 0.2);
    // fogo por baixo, relâmpago por cima
    for (const [x, z] of [[-3, 6], [3.4, -2], [-3.2, -11], [8.6, -11], [-8.8, 3]]) this.fires.push({ x, z, on: true });
    const L = [this.lamp(-3, 1.4, 6, '#ff8a32', 30, 17), this.lamp(3.4, 1.4, -6, '#ff8a32', 34, 19), this.lamp(0, 3, -26.6, '#ffc67a', 16, 14)];
    let sore = 0;
    this.tick((dt, t, v) => {

      for (const f of this.fires) { if (!f.on) continue; if (Math.random() < 0.55) this.host.burn(f.x + (Math.random() - 0.5) * 1.2, 0.15, f.z + (Math.random() - 0.5) * 1.2, 0.5 + Math.random() * 0.5); if (Math.hypot(v.player.x - f.x, v.player.z - f.z) < 1 && (sore -= dt) <= 0) { sore = 0.6; this.host.hurt(6); } }
      L[0].intensity = this.fires[0].on || this.fires[4].on ? 26 + Math.sin(t * 17) * 7 : 2; L[1].intensity = this.fires[1].on || this.fires[2].on ? 30 + Math.sin(t * 14) * 8 : 2;
      for (const p of this.pillars.values()) if (p.fall > 0 && p.fall < 1) { p.fall = Math.min(1, p.fall + dt * (0.12 + p.fall * 1.6)); p.g.rotation.z = Math.sign(p.x) * -p.fall * 1.5; p.g.position.y = -p.fall * 0.2; if (p.fall >= 1) { this.host.shake(0.9); storyAudio.thunder(1); this.host.sparks(p.x * 0.4, 0.5, p.z, 60, '#b8ab90', 5); } }
      const b = 1 + Math.sin(t * 1.9) * 0.035; this.hung.scale.set(1, b, 1); this.hung.position.y = -(b - 1) * 10;
    });
    const flash = nightSky(this, { top: '#10181c', hor: '#26302f', k: 1.5 });
    rain(this, 5200);
    this.hemi('#7d949a', '#2a2118', 0.7);
    this.lightning([-0.3, 0.7, -0.9], 5, 5, flash);
  }
  /** hera, musgo, bancos caídos e o pórtico verdadeiro do convento */
  private ruin(): void {
    put(this, 'carmo', 'hi', -12.35, 0, 4, Math.PI / 2, 0.62);
    let k = 0;
    for (const z of BAYS) for (const s of [-1, 1]) {
      const g = (this.pillars.get(`${s}|${z}`) as Pillar).g; k++;
      for (const a of [0, 2.1, 4.2]) hera(this, Math.sin(a) * 0.82, 0.1, Math.cos(a) * 0.82, a, 1.3, 5 + (k % 4) * 0.9, 22, k * 5 + a, g);
      moss(this, [[0.6, 0.75, 0.6], [-0.7, 0.7, 0.5]], 0.24, k, g);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) hera(this, s * 12.3, 0.1, 20 - i * 8 + 3.4, -s * Math.PI / 2, 2.6, 8, 60, 200 + i * 2 + s);
    hera(this, 0, 0.1, 24.85, Math.PI, 20, 9, 160, 230);
    for (const z of BAYS) hera(this, 0, 13.6, z + 0.45, 0, 7, 3.4, 40, 240 + z);
    for (const [x, z, r, t] of [[-3.4, 14, 0.2, 0], [3.2, 16.4, -0.3, 1.57], [2.8, 5, 0.5, 0], [-2.9, -8, -0.4, 1.57]]) { const g = new THREE.Group(); g.position.set(x, t ? 0.22 : 0, z); g.rotation.set(t, r, 0, 'YXZ'); this.world.add(g); this.box('madeira', 0, 0.42, 0, 2.2, 0.07, 0.4, 0, '#7a5636', g); this.box('madeira', 0, 0.62, -0.2, 2.2, 0.4, 0.05, 0, '#7a5636', g); for (const e of [-0.9, 0.9]) this.box('madeira', e, 0, 0, 0.08, 0.42, 0.38, 0, '#5d4028', g); this.block(x, z, 2.2, 0.5, r); }
    for (const [x, z, i, r] of [[9.6, 10, 0, 0.6], [-8.6, 16, 1, 2.2], [9.2, -1, 2, 4], [-9.2, -13, 0, 1], [-8, 9, 1, 3], [8, -9, 2, 5]]) put(this, 'ramos', `r${i}`, x, 0.04, z, r, 0.95);
  }
  /** nervura ogival entre dois pontos */
  private rib(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, rise: number, r: number): void {
    const m = new THREE.Vector3((x1 + x2) / 2, Math.max(y1, y2) + rise * 0.72, (z1 + z2) / 2), a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
    // ogiva: duas curvas que se cortam em ponta, em aduelas soltas com um toro por baixo
    const up = new THREE.Vector3(0, 1, 0), flat = new THREE.Vector3(x2 - x1, 0, z2 - z1).normalize(), side = new THREE.Vector3().crossVectors(flat, up), M = new THREE.Matrix4();
    for (const [p, q] of [[a, m], [b, m]]) {
      const c = new THREE.Vector3(p.x + (q.x - p.x) * 0.05, p.y + (q.y - p.y) * 0.6, p.z + (q.z - p.z) * 0.05), k = new THREE.QuadraticBezierCurve3(p, c, q), n = Math.max(6, Math.round(k.getLength() / 0.55));
      for (let i = 0; i < n; i++) { const s = k.getPointAt(i / n), e = k.getPointAt((i + 1) / n), l = s.distanceTo(e), d = e.clone().sub(s).normalize(), o = new THREE.Vector3().crossVectors(d, side).normalize(); M.makeBasis(side, d, o).setPosition(s.add(e).multiplyScalar(0.5)); this.add('lioz', new THREE.BoxGeometry(r * 2.1, l * 1.06, r * 2.7).applyMatrix4(M)); this.add('lioz', new THREE.BoxGeometry(r * 1.2, l * 1.1, r * 3.5).applyMatrix4(M)); }
    }
    this.add('lioz', new THREE.BoxGeometry(r * 2.3, r * 3.4, r * 2.3).rotateY(Math.atan2(flat.x, flat.z)).translate(m.x, m.y + r * 0.3, m.z));
  }
  /** o corpo preso aos arcos: ocupa o lugar da abóbada e respira */
  private host2(): void {
    this.world.add(this.hung); const R = seeded(19);
    for (const z of [0, -8]) for (let i = 0; i < 24; i++) {
      const k = i / 23, x = -X + k * X * 2, y = 11 + Math.sin(k * Math.PI) * 5.2, out = (k - 0.5) * 2;
      this.add('fungo', lobe(R, 0.45 + R() * 0.45).scale(1, 0.8, 1.35).translate(x + (R() - 0.5) * 0.5, y - 0.35 + (R() - 0.5) * 0.4, z + (R() - 0.5) * 1.6), null, this.hung);
      for (let n = 0; n < 3; n++) { const f = R() < 0.5 ? 1 : -1; this.add('fungo', shelf(R, 0.4 + R() * 0.65).rotateX((R() - 0.5) * 0.3).rotateZ(-out * 0.5).rotateY(f > 0 ? 0 : Math.PI).translate(x + (R() - 0.5) * 0.8, y - 0.75 + R() * 0.8, z + f * (0.35 + R() * 0.5)), null, this.hung); }
      if (i % 2) for (let n = 0; n < 4; n++) this.add('fungo', cap(R, 0.12 + R() * 0.14).rotateX(Math.PI + (R() - 0.5) * 0.7).translate(x + (R() - 0.5) * 0.9, y - 0.75, z + (R() - 0.5) * 1.6), null, this.hung);
    }
    for (let i = 0; i < 16; i++) { const x = (R() - 0.5) * 9, z = 1 - R() * 10, y = 14.5 - Math.abs(x) * 0.35, l = 2 + R() * 4; this.add('fungo', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, y, z), new THREE.Vector3(x + R() - 0.5, y - l * 0.5, z + 0.3), new THREE.Vector3(x + R() - 0.5, y - l, z)]), 8, 0.05 + R() * 0.08, 5), '#8a5a34', this.hung); }
    // abóbada de membrana entre os dois arcos
    const g = new THREE.PlaneGeometry(X * 2, 9, 72, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i); p.setXYZ(i, x, 11.2 + Math.sin(((x + X) / (2 * X)) * Math.PI) * 5 - Math.cos((z / 9) * Math.PI) * 1.1 + Math.sin(x * 2 + z * 1.7) * 0.18 - 0.28 * Math.abs(Math.sin(x * 1.3 + Math.sin(z * 1.1) * 1.4)), z - 4); } g.computeVertexNormals(); this.add('fungo', g, '#8f6238', this.hung);
    const heart = this.lamp(0, 12.4, -4, '#ff8a3a', 50, 22); this.tick((_, t) => { heart.intensity = 34 + Math.sin(t * 1.9) * 22; });
  }
  /** armadilha acústica: sirenes, colunas de som, cabos presos à pedra */
  private readonly horns = [{ x: -9.4, z: 8, p: '-1|8', f: [0, 4] }, { x: 9.4, z: 0, p: '1|0', f: [1] }, { x: -9.4, z: -10, p: '-1|-8', f: [2, 3] }];
  private trap(): void {
    for (const h of this.horns) {
      this.solid(this.paint('#22282a', 0.6), h.x, 0, h.z, 1.1, 1.9, 0.9, h.x < 0 ? 0.4 : -0.4); const s = h.x < 0 ? 1 : -1;
      for (const y of [0.55, 1.35]) this.add('ferro', new THREE.CylinderGeometry(0.34, 0.12, 0.2, 20, 1, true).rotateZ(-s * Math.PI / 2).translate(h.x + s * 0.58, y, h.z), '#8d9490');
      this.box(this.glow('#ff4a2a', 3), h.x, 1.9, h.z, 0.16, 0.12, 0.16);
      this.root3cable(h.x, h.z);
    }
  }
  private root3cable(x: number, z: number): void { this.add(this.paint('#0f1112', 0.6), new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.1, z), new THREE.Vector3(x * 0.7, 0.03, z - 3), new THREE.Vector3(x * 0.55, 0.03, z - 8), new THREE.Vector3(x * 0.2, 0.03, -24), new THREE.Vector3(0.6, 0.6, -27.9)]), 30, 0.03, 5)); }
  shotDistance(x: number, z: number, dx: number, dz: number, max: number): number { return this.wallDistance(x, z, dx, dz, max); }

  protected *play(): Script {
    const T = 'TOMÁS', I = 'INÊS';
    this.pack = [];
    this.host.arm(['flamethrower', 'axe', 'shotgun'], { flamethrower: [70, 100], shotgun: [6, 12] });
    const ines = this.npc('ines', -1.9, -26.8, 0.3); ines.crouch = true;
    this.spawnPickup('n1', 'medkit', 'estojo médico', -8, 20); this.spawnPickup('n5', 'medkit', 'estojo médico', -8.2, 2); this.spawnPickup('n2', 'ammo_shotgun', 'cartuchos', 8, 19); this.spawnPickup('n3', 'ammo_fuel', 'combustível', 8, -18); this.spawnPickup('n4', 'medkit', 'estojo médico', 8.2, 6);
    yield* this.film({ from: [0, 1.4, 24], to: [0, 2.6, 19], look: [0, 9, -8], lookTo: [0, 12, -8], time: 6, fov: 62 });
    this.strike(1);
    this.say(T, 'Inês!', 1.2); this.say(I, 'Não olhes para mim. Olha para cima.', 3);
    yield 2.4;
    storyAudio.shout(true); this.host.shake(0.8);
    const boss: Foe = this.foe('chimera', 0, -9, true);
    this.say(I, 'As sirenes! Ele não aguenta as sirenes. Vão levar os pilares, mas abrem à chuva.', 5);
    const down = () => boss.dead || boss.state === 'ko' || boss.hp <= 0;
    let lit = 0;
    for (const h of this.horns) {
      const at = { x: h.x + (h.x < 0 ? 1.3 : -1.3), z: h.z };
      this.offer(at, 'Ligar a sirene', () => {
        lit++; storyAudio.shout(); this.host.shake(0.7); storyAudio.static(1.5);
        const p = this.pillars.get(h.p); if (p) { p.fall = 0.01; this.gate(`p${h.p}`, null); }
        h.f.forEach((i) => { this.fires[i].on = false; storyAudio.sizzle(1.6); });
        boss.hp = Math.max(1, boss.hp - boss.maxHp * 0.24); this.strike(1);
        const s = boss.speed; boss.speed = 0.05; let t = 5; this.tick((dt) => { if (t > 0 && (t -= dt) <= 0) boss.speed = s; });
        if (lit < 3) this.goal('Ligar as sirenes de Inês', next());
      }, { r: 1.9, hold: 1.1, when: () => !down() });
    }
    const left = () => this.horns.filter((h) => (this.pillars.get(h.p) as Pillar).fall === 0);
    const next = () => { const h = left()[0]; return h ? { x: h.x + (h.x < 0 ? 1.3 : -1.3), z: h.z } : null; };
    this.goal('Ligar as sirenes de Inês', next());
    // o segundo corpo deixa cair Espreitadores dos arcos
    let drop = 9; this.tick((dt) => { if (down() || (drop -= dt) > 0) return; drop = 13; if (this.host.foes().filter((f) => !f.dead && f.state !== 'ko').length < 4) { const x = (Math.random() - 0.5) * 6, z = -6 + Math.random() * 6; this.host.sparks(x, 6, z, 24, '#ff9c4a', 3); this.foe('runner', x, z, true); } });
    yield () => lit >= 3 || down();
    if (!down()) this.goal('Acabar com o Hospedeiro');
    yield down;
    this.host.foes().forEach((f) => { if (f !== boss) f.hp = Math.min(f.hp, 1); });
    this.goal('');
    storyAudio.shout(true);
    this.say(I, 'Este era só o que estava no chão.', 2.6);
    yield* this.reach({ x: 0, z: -25.4 }, 2.3, 'Ir ter com Inês à válvula');
    ines.crouch = false; this.frozen = false;
    yield* this.film({ from: [2.8, 1.75, -23.6], to: [2.2, 1.65, -24.2], look: [-0.9, 1.3, -27], time: 4, fov: 40 });
    this.say(T, 'Quatro anos. Ouvi-te todas as noites.', 3.2);
    this.say(I, 'Quatro anos no rádio. Hoje, vinte minutos à tua frente.', 3.8);
    this.say(T, 'As portas. Eras tu.', 2.4);
    this.say(I, 'E a porta quente também. Mostra essa mão.', 3);
    yield () => !this.talking;
    this.say(I, 'O detonador partiu-se. Alguém tem de segurar a pressão até às 04:17.', 4.4);
    this.say(I, 'Pesquei isto da água. É a tua.', 2.8);
    yield () => !this.talking;
    const gun = pistolProp(this, false); gun.position.set(-1.45, 1.12, -26.25); gun.rotation.set(0, 0.5, 0);
    this.choice = { a: 'Pousar a mão na válvula', b: 'Aceitar a pistola' };
    this.goal('A válvula ou a pistola', { x: 0.2, z: -26.4 });
    let pick: 'tomas' | 'ines' | null = null;
    this.offer({ x: 1.1, z: -27.4 }, 'Pousar a mão na válvula', () => { pick = 'tomas'; }, { r: 1.7, hold: 1.4, when: () => !pick });
    this.offer({ x: -1.5, z: -25.9 }, 'Aceitar a pistola', () => { pick = 'ines'; }, { r: 1.35, hold: 1.4, when: () => !pick });
    yield () => !!pick;
    this.choice = null; this.goal('');
    this.ctx.save.ending = pick; this.ctx.persist();
    gun.visible = false; storyAudio.clank(0.6);
    if (pick === 'tomas') { this.say(T, 'Vai tu. Esta mão já não sente nada.', 3.4); this.say(I, 'O barqueiro largou às quatro e quinze. A lancha da base da torre ainda pega. Tomás...', 3.6); this.say(T, 'Noventa segundos. Corre.', 2.4); } else { this.say(I, 'Eu sei quando ela canta. Tu não.', 3); this.say(T, 'Inês.', 1.4); this.say(I, 'O barqueiro já largou. Há uma lancha na base da torre. Noventa segundos, mano.', 4.2); }
    yield* this.film({ from: [0.9, 1.35, -26.9], to: [0.55, 1.25, -27.3], look: [0, 1.12, -28.1], time: 5, fov: 34 });
    yield () => !this.talking;
    this.cut('relampago');
  }
}
