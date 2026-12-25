/** Cais das Colunas em baixa-mar: degraus de lioz com limos, os dois pilares e a barreira da quarentena. */
import * as THREE from 'three';
import { city, nightSky, rain } from '../city';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { bags, crate, launch } from './props';

const LAND = 3.4;
export class Cais extends Place {
  spawn = { x: 0.6, z: 15.8, yaw: Math.PI };
  private readonly boat = new THREE.Group();
  private readonly ropes: THREE.Line;
  private loose = 0;
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['pistol'];
    this.fog = ['#0e191b', 0.016];
    this.far = 700;
    this.ambient = 0.3;
    this.view.fov = 60;
    this.water = 0;
    this.tideLine = 3.05;
    // degraus de lioz a entrar no rio
    for (let i = 0; i < 20; i++) this.box('lioz', 0, LAND - 0.2 * (i + 1) - 1.4, 5.35 + i * 0.7, 17, 1.4, 0.74);
    this.box('lodo', 0, -1.7, 24, 90, 1.05, 11);
    this.box('calcada', 0, LAND - 0.5, -12, 90, 0.5, 34);
    this.box('lioz', 0, LAND - 0.02, 4.5, 17, 0.06, 1);
    for (const s of [-1, 1]) {
      this.box('lioz', s * 26.7, -2, 5.2, 36.4, 5.4, 1.2);
      this.box('lioz', s * 26.7, LAND, 5.2, 36.6, 0.24, 1.4);
      this.solid('lioz', s * 9.1, -1.6, 12.2, 1.4, 5.1, 14.6);
      // pilares: base, fuste em tambores, capitel e remate
      const x = s * 6.2, z = 13.6, y = this.floor(x, z);
      this.box('lioz', x, y - 0.8, z, 1.7, 1.5, 1.7);
      for (let k = 0; k < 6; k++) this.cyl('lioz', x, y + 0.7 + k * 0.92, z, 0.55 - k * 0.012, 0.9, null, 22, 0.545 - k * 0.012);
      this.cyl('lioz', x, y + 6.2, z, 0.5, 0.32, null, 22, 0.72);
      this.box('lioz', x, y + 6.5, z, 1.45, 0.2, 1.45);
      this.add('lioz', new THREE.SphereGeometry(0.42, 18, 12).translate(x, y + 7, z));
      this.block(x, z, 1.7, 1.7);
      this.seg(s * 8.4, 5, s * 45, 5);
      this.seg(s * 45, 5, s * 45, -20);
    }
    this.seg(-8.4, 19.6, 8.4, 19.6);
    // cracas e algas até à linha da preia-mar
    const R = seeded(8);
    for (let i = 0; i < 260; i++) { const z = 7 + R() * 12, x = (R() - 0.5) * 16.4, y = this.floor(x, z); if (y > 2.6) continue; if (R() < 0.55) this.add('lodo', new THREE.SphereGeometry(0.03 + R() * 0.05, 5, 4).scale(1, 0.6, 1).translate(x, y + 0.01, z), '#c9c4ae'); else { const h = 0.1 + R() * 0.3; this.add('lodo', new THREE.PlaneGeometry(0.05, h, 1, 3).rotateX(-1.2 + R() * 0.5).rotateY(R() * 6).translate(x, y + 0.04, z), '#7fa04a'); } }
    // argolas
    for (const s of [-1, 1]) { this.add('ferro', new THREE.TorusGeometry(0.2, 0.035, 8, 20).rotateY(Math.PI / 2).translate(s * 8.36, 2.7, 9.6), '#8a6a4a'); this.add('ferro', new THREE.SphereGeometry(0.07, 8, 6).translate(s * 8.38, 2.9, 9.6), '#8a6a4a'); }
    // barreira: chapa de aço, escoras, sacos, porta
    for (let i = -11; i <= 11; i++) { if (i === 0) continue; const x = i * 3.4; this.box('ferro', x, LAND, -13, 3.3, 5.4, 0.22, 0, i % 2 ? '#8c9490' : '#7d8682'); this.bar('ferro', [x, LAND + 4.2, -13.1], [x, LAND, -16.5], 0.1, '#6d7370'); this.box('ferro', x + 1.7, LAND, -12.86, 0.22, 5.6, 0.3, 0, '#5b625f'); }
    this.box('ferro', 0, LAND + 2.6, -13, 3.4, 2.8, 0.22, 0, '#8c9490');
    this.box('ferro', 0, LAND, -12.95, 1.9, 2.55, 0.16, 0, '#a08a3a');
    this.sign('ZONA DE QUARENTENA\nNÃO ATRAVESSAR', 0, LAND + 3.6, -12.83, 2.8, 0.9, 0, '#d9b21c', '#14130e');
    this.sign('PORTA 3', 0, LAND + 2.05, -12.84, 0.9, 0.28, 0, '#d9b21c', '#14130e');
    this.seg(-45, -12.7, 45, -12.7);
    for (const [x, w] of [[-6, 7], [6.4, 7], [-16, 8], [17, 8]]) bags(this, x, LAND, -11.6, w, 4);
    crate(this, 4.4, LAND, -8.6, 0.9, 0.3); crate(this, 5.2, LAND, -7.9, 0.7, 0.8); crate(this, -7.6, LAND, -3.4, 0.8, 0.5);
    this.solid('madeira', -3.2, LAND, 1.6, 1.8, 0.45, 0.45, 0.1, '#8d6a42');
    this.solid('madeira', 11, LAND, -4, 2.2, 0.45, 0.5, 1.2, '#8d6a42');
    this.tape([-7, LAND + 1, 3.8], [7, LAND + 1.1, 3.8]); this.tape([-8.6, LAND + 1, 4], [-12, LAND + 1.2, -8]);
    for (const x of [-7, 7]) this.cyl('ferro', x, LAND, 3.8, 0.05, 1.2, '#c9a21c');
    // boias da quarentena e cacilheiro encalhado
    for (const [x, z] of [[-13, 26], [12, 31], [-3, 40]]) { const g = new THREE.Group(); this.add(this.paint('#c94f1c', 0.5), new THREE.SphereGeometry(0.75, 16, 10), null, g); this.cyl(this.paint('#e4ddc4', 0.5), 0, 0.5, 0, 0.16, 1.4, null, 10, 0.1, g); this.float(g, x, z, 0.05, 0.4); }
    this.ferry();
    this.sea(0, 90, 420, 172, { mirror: true, colour: '#0c1714' });
    // lancha
    this.boat.add(launch(this));
    this.boat.rotation.y = Math.PI;
    this.float(this.boat, 0.4, 21.6, 0.1, 0.12);
    const rope = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(13 * 3), 3));
    this.ropes = new THREE.Line(rope, new THREE.LineBasicMaterial({ color: '#b9a57a' }));
    this.ropes.visible = false; this.ropes.frustumCulled = false;
    this.world.add(this.ropes);
    if (c.data) { const q = new THREE.Group(); q.position.y = LAND - 4.05; this.world.add(q); city(this, 76.6, 458, 230, { parent: q, ground: false, landmarks: true, follow: false, reach: 0 }); }
    const flash = nightSky(this, { k: 1.25 });
    rain(this, 3600);
    this.hemi('#53727a', '#121a17', 0.55);
    this.lamp(3.6, LAND + 3.4, -11.6, '#ffb05a', 16, 17);
    this.box(this.glow('#ffb05a', 4), 3.6, LAND + 3.4, -12.7, 0.5, 0.2, 0.2);
    this.lightning([-0.7, 0.75, 0.9], 3.6, 7, flash);
    this.gate('barco', [[-1.4, 17.9, 2.2, 17.9]]);
    this.tick((dt) => {
      if (this.loose > 0) { this.loose += dt; this.boat.position.x -= this.loose * 0.9; this.boat.position.z += this.loose * 1.5; this.boat.rotation.y += this.loose * 0.06; }
      if (this.ropes.visible) { const p = this.ropes.geometry.attributes.position, a = [8.3, 2.55, 9.6], b = [this.boat.position.x + 0.3, this.boat.position.y + 0.8, this.boat.position.z - 3]; for (let i = 0; i < 13; i++) { const k = i / 12; p.setXYZ(i, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * 0.9, a[2] + (b[2] - a[2]) * k); } p.needsUpdate = true; }
    });
  }
  private ferry(): void {
    const g = new THREE.Group(), white = this.paint('#c9ccc0', 0.6), or = this.paint('#a8481c', 0.6), h = new THREE.Shape();
    h.moveTo(-13, 0); h.quadraticCurveTo(-15.5, 1.5, -15.5, 3.2); h.lineTo(15.5, 3.2); h.quadraticCurveTo(15.5, 1.5, 13, 0); h.closePath();
    this.add(or, new THREE.ExtrudeGeometry(h, { depth: 7, bevelEnabled: false }).translate(0, 0, -3.5), null, g);
    this.box(white, 0, 3.2, 0, 27, 2.5, 6.4, 0, null, g);
    this.box(white, 0, 5.7, 0, 20, 2.3, 5.4, 0, null, g);
    this.box(white, -7, 8, 0, 4, 1.9, 4, 0, null, g);
    this.cyl(or, 4, 8, 0, 0.9, 3, null, 14, 0.8, g);
    const lit = this.glow('#ff5a2a', 1.5), dark = this.paint('#141a1c', 0.2);
    for (let i = 0; i < 13; i++) for (const y of [3.9, 6.3]) for (const s of [-1, 1]) this.box(i % 5 === 2 ? lit : dark, -11.4 + i * 1.9, y, s * (y > 5 ? 2.72 : 3.22), 1.2, 1, 0.05, 0, null, g);
    g.position.set(-34, -0.8, 46); g.rotation.set(0.05, 0.5, 0.27);
    this.world.add(g);
    this.lamp(-30, 6, 42, '#ff5a2a', 26, 34);
  }
  floor(x: number, z: number): number { return z < 5 || Math.abs(x) > 8.5 ? LAND : z > 19 ? -0.6 : Math.max(-0.6, LAND - 0.2 * Math.ceil((z - 5) / 0.7)); }
  protected *play(): Script {
    const T = 'TOMÁS', I = 'INÊS, NO RÁDIO', argola = { x: 7.5, z: 9.6 };
    yield* this.film({ from: [0.5, 2.1, 37], to: [0.5, 2.6, 27], look: [0, 4.4, 5], time: 6, fov: 40 });
    this.host.arm(['pistol'], { pistol: [7, 14] });
    this.say(T, 'Baixa-mar. O cais está a descoberto até à última pedra.');
    yield* this.use(argola, 'Amarrar a lancha à argola', { r: 1.5, hold: 1.4 });
    this.ropes.visible = true;
    storyAudio.chain();
    this.say(T, 'Aguenta aí. Volto antes da maré.');
    yield* this.use({ x: -3.2, z: 1.6 }, 'Tirar o machado da caixa', { r: 1.7, goal: 'Procurar material nos caixotes' });
    this.host.give('axe');
    yield* this.use({ x: 4.4, z: -8.6 }, 'Ligar o rádio da quarentena', { r: 1.9, hold: 0.8 });
    storyAudio.static(1.6);
    this.say(I, 'Se alguém ouvir isto: não venham pela rua. Venham por cima.', 4.6);
    this.say(I, 'Às quatro e dezassete isto acaba. Mano, se fores tu, traz a tua.', 5);
    this.say(T, 'É a voz dela. É a gravação de sempre.', 3.4);
    yield 3;
    this.foe('runner', -13, -6, true); this.foe('runner', 14, -7, true);
    yield 5;
    this.foe('runner', -4, 6.5, true);
    this.goal('Afastar os Espreitadores');
    yield () => this.alive() === 0;
    this.say(T, 'Pela porta três. Depois, a praça.');
    yield* this.use({ x: 0, z: -12 }, 'Destrancar a porta da barreira', { r: 1.8, hold: 1.8 });
    storyAudio.clank(1.3); storyAudio.creak();
    this.loose = 0.01; this.ropes.visible = false;
    yield* this.film({ from: [6.6, 3.2, 11.5], to: [6.2, 2.7, 13], look: [1, 0.8, 21], lookTo: [-3, 0.6, 26], time: 4.4, fov: 38 });
    this.cut('corrente');
  }
}
