/** Sala do Relógio, dentro do Arco: a máquina à escala da sala e o mostrador visto por trás. */
import { have, lay, put } from './objetos';
import { desk } from './moveis';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clockHands } from '../core';
import { nightSky } from '../city';
import { seeded, Place, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';
import { storyAudio } from '../audio';
import { crate, rubble } from './props';
import { wreck } from './painel';
import { lantern, papers, pipe } from './vestir';

const MX = -3.6;
export function gear(r: number, teeth: number, t: number): THREE.BufferGeometry {
  const s = new THREE.Shape(), n = teeth * 4;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, q = i % 4 < 2 ? r : r * 0.92; if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(q, 0); }
  for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832, h = new THREE.Path(); h.absarc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.23, 0, Math.PI * 2); s.holes.push(h); }
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: Math.min(0.012, r * 0.03), bevelThickness: 0.012, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -t / 2);
}
/** roda com aro, cubo e veio: a chapa lisa parecia recortada em cartão */
function wheel(r: number, teeth: number, t: number): THREE.BufferGeometry {
  return mergeGeometries([gear(r, teeth, t), new THREE.TorusGeometry(r * 0.83, t * 0.24, 8, 48).translate(0, 0, t / 2), new THREE.CylinderGeometry(r * 0.2, r * 0.23, t * 2.2, 24).rotateX(Math.PI / 2), new THREE.CylinderGeometry(r * 0.07, r * 0.07, t * 4.5, 14).rotateX(Math.PI / 2)].map((g) => (g.index ? g.toNonIndexed() : g)));
}
export class Relogio extends Place {
  spawn = { x: -4.2, z: 3.5, yaw: Math.PI * 0.88 };
  private going = 0;
  private wound = 0;
  private readonly weights: THREE.Mesh[] = [];
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['pistol', 'axe'];
    this.fog = ['#14130f', 0.02];
    this.ambient = 0.28;
    this.view = { arm: 2.2, height: 1.62, shoulder: 0.55, fov: 58, ceiling: 4 };
    this.far = 500;
    const W = 12, D = 13, H = 6.4;
    this.box('soalho', 0, -0.2, 0, W, 0.2, D);
    this.wall('lioz', -W / 2, -D / 2, -W / 2, D / 2, 0, H, 0.5); this.wall('lioz', W / 2, -D / 2, W / 2, D / 2, 0, H, 0.5, [[4.6, 1.4, 2.6, 1.1]]);
    this.wall('lioz', -W / 2, D / 2, W / 2, D / 2, 0, 8, 0.5, [[1.1, 1.2, 2.3]]);
    this.seg(-5, 6.9, -3.6, 6.9);
    // patamar da escada de caracol por trás do vão: pedra, degraus que somem no escuro e a porta caída para dentro
    this.wall('lioz', -5.15, 6.7, -5.15, 9.6, -2, 4.6, 0.3); this.wall('lioz', -3.45, 6.7, -3.45, 9.6, -2, 4.6, 0.3); this.box('lioz', -4.3, -2, 9.6, 2, 4.6, 0.3); this.box('lioz', -4.3, 2.35, 8.2, 2, 0.3, 3); for (let i = 0; i < 9; i++) this.box('lioz', -4.3, -0.2 - i * 0.19 - 0.5, 6.85 + i * 0.29, 1.5, 0.5, 0.31, 0, '#8f8772');
    for (const e of [-1, 1]) this.box('lioz', -4.3 + e * 0.68, 0, 6.22, 0.16, 2.42, 0.12, 0, '#a39a84'); this.box('lioz', -4.3, 2.3, 6.22, 1.66, 0.22, 0.14, 0, '#a39a84');
    { const leaf = new THREE.Group(); leaf.position.set(-4.86, 0.02, 6.42); leaf.rotation.y = 1.12; this.world.add(leaf); this.box('movel', 0.56, 0, 0, 1.1, 2.26, 0.055, 0, '#5a4129', leaf); for (const y of [0.25, 1.1, 1.95]) this.box('movel', 0.56, y, -0.045, 1.06, 0.14, 0.04, 0, '#4d3722', leaf); for (const y of [0.32, 2.02]) this.box('ferro', 0.3, y, -0.07, 0.6, 0.05, 0.012, 0, '#4a4d49', leaf); this.add('latao', new THREE.SphereGeometry(0.035, 12, 8).translate(1.0, 1.05, -0.07), null, leaf); }
    this.vault('estuque', 0, H - 0.6, 0, W / 2, D, 0, '#b8b09a', 0.32);
    for (const z of [-4, 0, 4]) this.box('madeira', 0, H - 0.5, z, W, 0.34, 0.3);
    // parede do mostrador, com o vão redondo
    const face = new THREE.Shape(); face.moveTo(-W / 2, 0); face.lineTo(W / 2, 0); face.lineTo(W / 2, 8); face.lineTo(-W / 2, 8); face.closePath();
    const hole = new THREE.Path(); hole.absarc(0, 3.05, 2.35, 0, Math.PI * 2); face.holes.push(hole);
    this.add('lioz', new THREE.ExtrudeGeometry(face, { depth: 0.6, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -D / 2 - 0.6));
    this.seg(-W / 2, -D / 2 + 0.05, W / 2, -D / 2 + 0.05);
    this.add('latao', new THREE.TorusGeometry(2.36, 0.09, 8, 60).translate(0, 3.05, -D / 2 + 0.02));
    const glass = this.decal(drawn(1024, 1024, (g, w) => {
      const q = g.createRadialGradient(w / 2, w / 2, 60, w / 2, w / 2, w / 2); q.addColorStop(0, '#e9dfb8'); q.addColorStop(1, '#a99c72'); g.fillStyle = q; g.fillRect(0, 0, w, w);
      g.translate(w / 2, w / 2); g.scale(-1, 1); g.fillStyle = '#1a160e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '92px Marcellus, serif';
      ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.rotate((i * Math.PI) / 6); g.translate(0, -400); g.fillText(t, 0, 0); g.restore(); });
      g.strokeStyle = 'rgba(30,24,12,.55)'; g.lineWidth = 7; for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -512); g.stroke(); g.restore(); }
    }), 0, 3.05, -D / 2 - 0.12, 4.75, 4.75, 0, 0.62);
    (glass.material as THREE.Material).side = THREE.DoubleSide;
    // ponteiros vistos de trás: rodam ao contrário
    const hands = [1.25, 1.95].map((l, i) => { const m = this.mesh(new THREE.BoxGeometry(i ? 0.1 : 0.16, l, 0.03).translate(0, l * 0.42, 0), this.paint('#0c0b08', 0.5), 0, 3.05, -D / 2 - 0.02 + i * 0.05); return m; });
    this.tick(() => { const h = clockHands(this.minute); hands[0].rotation.z = h.hour; hands[1].rotation.z = h.minute; });
    // máquina
    const brass = this.paint('#6f5630', 0.38, 0.85);
    const spin: Array<[THREE.Mesh, number]> = [], G = (r: number, x: number, y: number, z: number, v: number, t = 0.1) => { const m = this.mesh(wheel(r * 0.72, Math.round(r * 26), t), brass, x * 0.72 + MX, y * 0.72, z); spin.push([m, v]); return m; };
    // a máquina fica à esquerda, para o mostrador se ver inteiro
    for (const x of [-1.5, 1.5]) for (const z of [-2.3, 0.1]) this.box('ferro', x + MX, 0, z, 0.14, 2.9, 0.14, 0, '#8a9484');
    for (const y of [0.4, 2.8]) for (const z of [-2.3, 0.1]) this.box('ferro', MX, y, z, 3.1, 0.12, 0.12, 0, '#8a9484');
    this.block(MX, -1.1, 3.2, 2.7);
    G(1.35, -0.7, 2.15, -0.35, 0.18); G(0.72, 1.28, 2.55, -0.35, -0.34); G(0.45, 0.62, 3.4, -0.5, 0.5); G(0.95, 0.4, 1.35, -1.5, -0.25, 0.14); G(0.5, -1.4, 3.35, -1.5, 0.45); G(0.3, 1.75, 1.6, -0.2, 0.9);
    this.bar('latao', [MX - 0.5, 1.55, -2.3], [MX - 0.5, 1.55, 0.1], 0.05); this.bar('latao', [0, 3.05, -6.5], [0, 3.05, -2.2], 0.035); this.bar('latao', [0, 3.05, -2.2], [MX + 1, 1.84, -2.2], 0.035);
    for (const x of [-1.5, 0.2, 1.6]) { this.add('madeira', new THREE.CylinderGeometry(0.24, 0.24, 0.9, 16).rotateX(Math.PI / 2).translate(x * 0.72 + MX, 0.7, -1)); const w = this.mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 14), this.paint('#3a3d3a', 0.5, 0.7), x * 2.3, 2, -3.6); this.weights.push(w); this.bar('ferro', [x * 2.3, 0, -3.6], [x * 2.3, H - 0.4, -3.6], 0.012, '#c9c2a8'); }
    const pend = new THREE.Group(); pend.position.set(0, 5.6, -1); this.world.add(pend);
    this.bar('madeira', [0, 0, 0], [0, -4.1, 0], 0.035, null, false, pend); this.add(brass, new THREE.LatheGeometry([[0, 0.075], [0.16, 0.068], [0.3, 0.045], [0.38, 0.022], [0.4, 0.03], [0.425, 0.02], [0.43, 0], [0.425, -0.02], [0.4, -0.03], [0.38, -0.022], [0.3, -0.045], [0.16, -0.068], [0, -0.075]].map((q) => new THREE.Vector2(q[0], q[1])), 72).rotateX(Math.PI / 2).translate(0, -4.15, 0), null, pend); this.add(this.paint('#3a3d3a', 0.45, 0.6, 'metal'), new THREE.BoxGeometry(0.12, 0.5, 0.045).translate(0, -3.62, 0), null, pend); this.cyl(brass, 0, -4.68, 0, 0.022, 0.16, null, 12, 0.022, pend);
    let beat = 0;
    this.tick((dt, t) => { const k = this.going; for (const [m, v] of spin) m.rotation.z += v * dt * k; pend.rotation.z = Math.sin(t * 2.1) * 0.24 * k; this.weights.forEach((w, i) => { w.position.y += ((i < this.wound ? 4.3 : 1) - w.position.y) * dt * 0.9; }); if (k && (beat -= dt) <= 0) { beat = 1.5; storyAudio.tick(); } });
    // janela: caixilho de madeira, vidros sujos (um em falta) e parapeito de pedra
    { const X = 6, z0 = -1.2, y0 = 1.1, w = 1.4, h = 2.6, tk = '#4a3a29', pane = new THREE.MeshStandardMaterial({ color: '#33464c', roughness: 0.2, transparent: true, opacity: 0.5 });
      for (const e of [-1, 0, 1]) this.box('madeira', X, y0, z0 + e * (w / 2 - 0.03), 0.07, h, e ? 0.08 : 0.055, 0, tk);
      for (let k = 0; k <= 5; k++) this.box('madeira', X, y0 + (k / 5) * (h - 0.05), z0, 0.06, k % 5 ? 0.035 : 0.075, w, 0, tk);
      for (let a = 0; a < 2; a++) for (let k = 0; k < 5; k++) if (a !== 1 || k !== 2) this.add(pane, new THREE.PlaneGeometry(w / 2 - 0.05, h / 5 - 0.03).rotateY(-Math.PI / 2).translate(X, y0 + (k + 0.5) * (h / 5), z0 + (a - 0.5) * (w / 2)), null, this.world, false);
      const sh = new THREE.Shape([[0, 0], [0.3, 0.06], [0.18, 0.24], [0.04, 0.4]].map(([a, b]) => new THREE.Vector2(a, b))); this.add(pane, new THREE.ShapeGeometry(sh).rotateY(-Math.PI / 2).translate(X, y0 + (h * 2) / 5 + 0.02, z0 + 0.05), null, this.world, false);
      this.box('lioz', X - 0.22, y0 - 0.12, z0, 0.36, 0.12, w + 0.36, 0, '#b3aa94'); this.box('lioz', X - 0.24, y0 + h, z0, 0.12, 0.26, w + 0.5, 0, '#b3aa94'); for (const e of [-1, 1]) this.box('lioz', X - 0.24, y0, z0 + e * (w / 2 + 0.12), 0.1, h, 0.24, 0, '#b3aa94'); }
    // asnas: linhas, escoras e ferragens
    for (const z of [-4, 0, 4]) for (const s of [-1, 1]) { this.bar('madeira', [s * 5.8, 4.1, z], [s * 4.2, 5.95, z], 0.11, '#6d5238'); this.box('lioz', s * 5.6, 3.86, z, 0.34, 0.3, 0.42, 0, '#a39a84'); this.box('ferro', s * 4.3, 5.8, z, 0.5, 0.46, 0.34, 0, '#3b3f3c'); }
    // estante com ferramentas, frascos e rodas de reserva
    { const X = 5.55, z0 = 3.4, w = '#8d6a42', R = seeded(12); for (const e of [-1.08, 1.08]) this.box('madeira', X, 0, z0 + e, 0.5, 2.1, 0.05, 0, w); for (let k = 0; k < 5; k++) this.box('madeira', X, 0.08 + k * 0.49, z0, 0.48, 0.035, 2.16, 0, w); this.box('madeira', X + 0.24, 0, z0, 0.02, 2.1, 2.16, 0, '#5d4630');
      for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) { const z = z0 - 0.95 + i * 0.27 + R() * 0.05, y = 0.116 + k * 0.49, q = R(); if (q < 0.2) continue;
        if (q < 0.42) this.cyl(this.paint(['#3d4a3c', '#5b4a2e', '#2f3c44'][i % 3], 0.18, 0.1), X - 0.04, y, z, 0.05, 0.17 + R() * 0.12, null, 14);
        else if (q < 0.6) this.box('madeira', X, y, z, 0.32, 0.16 + R() * 0.14, 0.2, (R() - 0.5) * 0.4, ['#6b563c', '#7d6a4a'][i % 2]);
        else if (q < 0.8) { const r = 0.08 + R() * 0.07; this.add('latao', wheel(r, Math.round(r * 150), 0.02).rotateY(Math.PI / 2 - 0.25).translate(X - 0.05, y + r, z), '#8a744c'); }
        else for (let b = 0; b < 4; b++) this.box(this.paint(['#5b2f26', '#2f3f36', '#6a5a3c', '#33343c'][b], 0.8), X - 0.02 + R() * 0.03, y, z - 0.08 + b * 0.05, 0.2, 0.24 + R() * 0.08, 0.042); } }
    this.block(5.55, 3.4, 0.6, 2.25);
    // cordas enroladas e ferramentas penduradas na parede
    for (const [z, r] of [[-4.6, 0.2], [-3.9, 0.15]]) for (let k = 0; k < 4; k++) this.add('pano', new THREE.TorusGeometry(r + (k % 2) * 0.02, 0.018, 6, 26).scale(1, 1.25, 1).rotateY(Math.PI / 2).translate(5.68 - k * 0.018, 1.75 - k * 0.012, z), '#8a7550');
    this.box('madeira', 5.7, 1.98, -4.25, 0.05, 0.09, 1.5, 0, '#5d4630'); desk(this, -5, 0, 2.6, 2, 0.85, 0.8, Math.PI / 2, '#7a5636');
    if (have('relogioPe')) {
      put(this, 'relogioPe', -5.4, 0, 0.75, Math.PI / 2); put(this, 'relogioPe', 1.1, 0, 6.05, Math.PI + 0.05); put(this, 'estante', 2.7, 0, 5.95, Math.PI); put(this, 'bau', 4.95, 0, -3.5, 0.15); put(this, 'arcaFerr', 5.35, 0, 1.75, -Math.PI / 2); put(this, 'baloico', 3.9, 0, 4.7, -2.5); put(this, 'escadote', -5.2, 0, -5.6, 0.5); put(this, 'caixaMilitar', -5.3, 0, -0.35, Math.PI / 2);
      lay(this, ['enciclopedia', 2.55, 0.98, 5.95, Math.PI], ['relogioMesa', 2.3, 1.42, 5.95, Math.PI], ['candeia', 4.95, 0.5, -3.5, 0.4], ['berbequim', -5.3, 0.38, -0.35, Math.PI / 2], ['balde', 3.2, 0, -5.6, 1], ['malaA', 3.4, 0, 5.75, 2.7], ['candIndustrial', -4.6, 4.4, 2.6, 0], ['candIndustrial', 2.6, 4.4, 2.4, 1]);
      for (const [x, y, r] of [[4.4, 1.7, 0.95], [5.1, 1.55, 0.8], [4.75, 2.35, 0.75], [5.35, 2.3, 0.6]] as const) lay(this, ['relogioParede', x, y, 6.14, Math.PI, r]);
    }
    crate(this, 4.6, 0, -4.8, 0.8, 0.2); crate(this, 4.9, 0.8, -4.8, 0.5, 0.6, false);
    lay(this, ['banco', -4.1, 0, 2.7, 0.3], ['caneca', -5.25, 0.85, 1.85, 1], ['caderno', -4.75, 0.85, 2.45, 1.5], ['livroA', -5.2, 0.85, 3.5, 0.3], ['livroB', -5.19, 0.89, 3.5, 0.7], ['pano', -4.4, 0, 3.6, 0.8], ['vinho', 4.75, 0.8, -4.45, 0]);
    wreck(this, -5.72, 2.6, 2.6, Math.PI / 2, 0, 2.2);
    this.chalk('seta', 5.72, 1.7, 0.6, -Math.PI / 2, 0.7);
    // lá fora
    const flash = nightSky(this, { k: 1.8 });
    this.box(this.paint('#0a0f11', 1), 40, -26, 0, 60, 14, 160); 
    this.hemi('#6d7a72', '#2a2010', 0.22);
    this.lamp(0, 3, -8.4, '#ffe2a0', 60, 16);
    const flame = this.lamp(-4.6, 1.35, 2.7, '#ffa650', 9, 9);
    lantern(this, -4.85, 0.85, 2.9, 1.15);
    this.tick((_, t) => { flame.intensity = 9 * (0.88 + 0.08 * Math.sin(t * 9.1) + 0.06 * Math.sin(t * 23.7)); });
    // bancada de relojoeiro: rodas, óleo, trapo, papéis; o resto está pelo chão há meses
    for (const [x, z, r] of [[-5.1, 2.2, 0.11], [-4.8, 2.05, 0.07], [-5.15, 3.3, 0.06]]) this.add('latao', gear(r, 14, 0.012).rotateX(-Math.PI / 2).translate(x, 0.87, z));
    this.cyl(this.paint('#2c3a34', 0.3, 0.6), -4.75, 0.85, 1.9, 0.045, 0.15, null, 16); this.bar('ferro', [-4.75, 1, 1.9], [-4.62, 1.16, 1.9], 0.006);
    for (const y of [0.55, 1.05, 1.55]) this.box('madeira', 4.9, y, 3.4, 0.74, 0.03, 2.14, 0, '#6b4e30');
    papers(this, -5, 0.86, 3.2, 0.5, 0.5, 4, 4); papers(this, 0.5, 0, 1.5, 7, 7, 14, 6); rubble(this, 5, 0, -2, 0.9, 16); rubble(this, -5.2, 0, -5, 0.8, 14);
    pipe(this, [[5.68, 0, -3.4], [5.68, 5.6, -3.4]], 0.045); for (const z of [-5.2, 5.2]) for (const x of [-5.9, 5.9]) this.box('lioz', x, 0, z, 0.5, 5.6, 0.7, 0, '#a49b84', undefined, [0, 5.8]);
    this.box('lioz', 0, 0, 6.42, 11.9, 0.3, 0.12, 0, '#8a8370'); for (const x of [-5.93, 5.93]) this.box('lioz', x, 0, 0, 0.14, 0.3, 12.6, 0, '#8a8370');
    this.lightning([0.9, 0.5, -0.4], 1.6, 9, flash);
  }
  protected *play(): Script {
    const T = 'TOMÁS';
    this.host.arm(['pistol', 'axe'], { pistol: [7, 21] });
    this.spawnPickup('r1', 'ammo_pistol', 'balas de pistola', 3.4, 5.2);
    yield* this.film({ from: [4.6, 1.2, 4.8], to: [3.6, 1.5, 4.2], look: [-1, 2.6, -6], time: 5, fov: 50 });
    this.say(T, 'Parado. Alguém o deixou parado de propósito?');
    this.goal('Pôr o relógio a andar', { x: -3.45, z: -2.6 });
    const spots = [{ x: -3.45, z: -4.4 }, { x: 0.5, z: -2.7 }, { x: 3.5, z: -2.8 }];
    for (let i = 0; i < 3; i++) {
      yield* this.use(spots[i], `Dar corda ao peso ${i + 1} de 3`, { r: 1.5, hold: 1.7, goal: 'Levantar os três pesos' });
      this.wound = i + 1; storyAudio.chain();
      if (i === 0) this.foe('runner', -4.2, 6, true);
      if (i === 1) { this.foe('runner', -4.2, 6, true); yield 0.8; this.foe('runner', -4.3, 5.9, true); }
    }
    yield () => this.alive() === 0;
    yield* this.use({ x: 0.4, z: 0.2 }, 'Largar o pêndulo', { r: 1.7, hold: 0.7 });
    this.going = 1;
    this.say(T, 'Anda. E está certo pelo meu.');
    yield* this.use({ x: 5.2, z: -0.9 }, 'Olhar a cidade pela janela', { r: 1.9, goal: 'Ver a Baixa da janela' });
    this.say(T, 'O rio já está à altura da praça. E a rua, escura até ao Rossio.');
    this.say(T, 'Há uma luz a andar. Debaixo do chão, pelas grelhas.');
    yield () => !this.talking;
    // silhueta contra o mostrador e o pêndulo a passar para a lanterna
    yield* this.film({ from: [0, 1.9, 5.6], to: [0, 1.7, 3], look: [0, 2.9, -6], lookTo: [0, 1.6, 0.7], time: 5.5, fov: 44 });
    this.cut('pendulo');
  }
}
