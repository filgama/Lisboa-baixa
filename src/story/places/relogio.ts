/** Sala do Relógio, dentro do Arco: a máquina à escala da sala e o mostrador visto por trás. */
import * as THREE from 'three';
import { clockHands } from '../core';
import { nightSky } from '../city';
import { Place, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';
import { storyAudio } from '../audio';
import { crate, wreck } from './props';

const MX = -3.6;
export function gear(r: number, teeth: number, t: number): THREE.BufferGeometry {
  const s = new THREE.Shape(), n = teeth * 4;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, q = i % 4 < 2 ? r : r * 0.92; if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(q, 0); }
  for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832, h = new THREE.Path(); h.absarc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.23, 0, Math.PI * 2); s.holes.push(h); }
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 9 }).translate(0, 0, -t / 2);
}
export class Relogio extends Place {
  spawn = { x: -4.2, z: 5.2, yaw: Math.PI * 0.85 };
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
    const spin: Array<[THREE.Mesh, number]> = [], G = (r: number, x: number, y: number, z: number, v: number, t = 0.1) => { const m = this.mesh(gear(r * 0.72, Math.round(r * 26), t), this.paint('#8a6b36', 0.42, 0.7), x * 0.72 + MX, y * 0.72, z); spin.push([m, v]); return m; };
    // a máquina fica à esquerda, para o mostrador se ver inteiro
    for (const x of [-1.5, 1.5]) for (const z of [-2.3, 0.1]) this.box('ferro', x + MX, 0, z, 0.14, 2.9, 0.14, 0, '#8a9484');
    for (const y of [0.4, 2.8]) for (const z of [-2.3, 0.1]) this.box('ferro', MX, y, z, 3.1, 0.12, 0.12, 0, '#8a9484');
    this.block(MX, -1.1, 3.2, 2.7);
    G(1.35, -0.7, 2.15, -0.35, 0.18); G(0.72, 1.28, 2.55, -0.35, -0.34); G(0.45, 0.62, 3.4, -0.5, 0.5); G(0.95, 0.4, 1.35, -1.5, -0.25, 0.14); G(0.5, -1.4, 3.35, -1.5, 0.45); G(0.3, 1.75, 1.6, -0.2, 0.9);
    this.bar('latao', [MX - 0.5, 1.55, -2.3], [MX - 0.5, 1.55, 0.1], 0.05); this.bar('latao', [0, 3.05, -6.5], [0, 3.05, -2.2], 0.035); this.bar('latao', [0, 3.05, -2.2], [MX + 1, 1.84, -2.2], 0.035);
    for (const x of [-1.5, 0.2, 1.6]) { this.add('madeira', new THREE.CylinderGeometry(0.24, 0.24, 0.9, 16).rotateX(Math.PI / 2).translate(x * 0.72 + MX, 0.7, -1)); const w = this.mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 14), this.paint('#3a3d3a', 0.5, 0.7), x * 2.3, 2, -3.6); this.weights.push(w); this.bar('ferro', [x * 2.3, 0, -3.6], [x * 2.3, H - 0.4, -3.6], 0.012, '#c9c2a8'); }
    const pend = new THREE.Group(); pend.position.set(0, 5.6, -1); this.world.add(pend);
    this.bar('madeira', [0, 0, 0], [0, -4.1, 0], 0.035, null, false, pend); this.add('latao', new THREE.CylinderGeometry(0.42, 0.42, 0.1, 30).rotateX(Math.PI / 2).translate(0, -4.15, 0), null, pend);
    let beat = 0;
    this.tick((dt, t) => { const k = this.going; for (const [m, v] of spin) m.rotation.z += v * dt * k; pend.rotation.z = Math.sin(t * 2.1) * 0.24 * k; this.weights.forEach((w, i) => { w.position.y += ((i < this.wound ? 4.3 : 1) - w.position.y) * dt * 0.9; }); if (k && (beat -= dt) <= 0) { beat = 1.5; storyAudio.tick(); } });
    // estante, bancada, mapa
    this.solid('madeira', 4.9, 0, 3.4, 0.7, 2.1, 2.2, 0, '#8d6a42'); this.solid('madeira', -5, 0, 2.6, 0.8, 0.85, 2, 0, '#c9a679');
    crate(this, 4.6, 0, -4.8, 0.8, 0.2); crate(this, 4.9, 0.8, -4.8, 0.5, 0.6, false);
    wreck(this, -5.72, 2.6, 2.6, Math.PI / 2, 0, 2.2);
    this.chalk('seta', 5.72, 1.7, 0.6, -Math.PI / 2, 0.7);
    // lá fora
    const flash = nightSky(this, { k: 1.8 });
    this.box(this.paint('#0a0f11', 1), 40, -26, 0, 60, 14, 160); 
    this.hemi('#6d7a72', '#2a2010', 0.22);
    this.lamp(0, 3, -8.4, '#ffe2a0', 60, 16);
    this.lamp(-4.6, 2, 2.6, '#ffae5c', 9, 9);
    this.box(this.glow('#ffae5c', 4), -4.8, 0.85, 2.6, 0.14, 0.24, 0.14);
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
