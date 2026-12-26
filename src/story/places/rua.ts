/** Rua do Ouro às 03:47: a frente do rio sobe a rua com um elétrico a boiar. */
import { ground, have, heap, lay, scooters, shelf, stand } from './objetos';
import * as THREE from 'three';
import { braziers } from './lume';
import { carve, city, nightSky, rain, type City } from '../city';
import { drawn } from '../textures';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import type { Seg } from '../../game/cityNav';
import { storyAudio } from '../audio';
import { bags, cobbles, crate, put, rubble } from './props';
import { vehicle } from '../../baixa/decay.js';
import { tramModel } from '../../baixa/environment.js';
import { papers, terrace } from './vestir';

const START = 118, END = -122;
const DOORS = [[58, 1], [12, -1], [-30, 1], [-74, -1]] as const;
export function tram(p: Place): THREE.Group {
  if (typeof document !== 'undefined') { const g = new THREE.Group(), t = tramModel() as THREE.Group; t.userData.light.emissiveIntensity = 1.1; g.add(t); return g; }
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
  private readonly shops: Array<{ x0: number; x1: number; z: number; f: number }> = [];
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
    this.town = city(this, -150, -12, 190, { landmarks: false, reach: c.soft ? 0 : 60, puddles: 1 });
    this.nodes.push(...this.open());
    const y = (x: number, z: number) => this.floor(x, z), R = seeded(6);
    this.seg(-12, START + 3, 12, START + 3);
    // restos da rua: cabos caídos, sacos, caixotes, calçada levantada
    for (const [x, z] of [[-3.3, 84], [3.5, 40], [-3.5, -14], [-3.4, -64]]) { bags(this, x, y(x, z), z, 3, 3, 0.1); }
    for (const [x, z] of [[2.6, 66], [-2.8, 18], [1.4, -36], [-2.4, -88]]) crate(this, x, y(x, z), z, 0.9, z);
    for (let i = 0; i < 5; i++) {
      // cabo arrancado da parede: pende em curva e acaba enrolado no passeio
      const z = 96 - i * 44, e = i % 2 ? 1 : -1, X = e * 6.02, g = y(X, z), q: THREE.Vector3[] = [new THREE.Vector3(X, g + 3.3, z), new THREE.Vector3(X - e * 0.05, g + 2.9, z - 0.12), new THREE.Vector3(X - e * 0.16, g + 2.1, z - 0.75), new THREE.Vector3(X - e * 0.3, g + 1.2, z - 1.25), new THREE.Vector3(X - e * 0.5, g + 0.12, z - 1.5)];
      for (let k = 0; k < 15; k++) { const a = k * 0.8, l = 0.42 + R() * 0.16; q.push(new THREE.Vector3(X - e * (0.95 + Math.cos(a) * l), g + 0.018 + k * 0.003, z - 2 - Math.sin(a) * l)); }
      this.add(this.paint('#0f1112', 0.6), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 110, 0.011, 5)); this.box('ferro', X, g + 3.3, z, 0.12, 0.34, 0.24, 0, '#5b615d');
    }
    for (const [x, z, r, n, b] of [[-5.1, 101, Math.PI / 2, 5, 1], [5.2, 71, -Math.PI / 2, 6, 1], [-5.2, 43, Math.PI / 2, 4, 0], [5.1, 1, -Math.PI / 2, 7, 1], [-5.2, -36, Math.PI / 2, 5, 1], [5.2, -70, -Math.PI / 2, 6, 1]] as const) heap(this, x, z, r, n, !!b);
    scooters(this, 4.9, 92, -Math.PI / 2, 3, true); scooters(this, -4.9, 6, Math.PI / 2, 2); scooters(this, 4.9, -20, -Math.PI / 2, 2, true);
    for (const [x, z, r] of [[-5, 88, 1.571], [5, 44, -1.571], [-5, -18, 1.571], [5, -92, -1.571]] as const) stand(this, 'bancoRua', x, z, r, 2.4, 0.6); for (const [x, z, r] of [[-5.1, 64, 1.4], [5.1, 20, -1.7], [-5.1, -60, 1.6]] as const) stand(this, 'floreira', x, z, r, 0.91, 0.41); ground(this, ['ardosia', 3.6, 0, 104, -0.6], ['ardosia', -3.9, 0.36, 47.6, 1.1, 1, 1.35], ['ardosia', 3.7, 0, -50.4, -0.9], ['carrinhoMao', -4.3, 0, 13.4, 1.4], ['botija', 4.9, 0, 27.6, 0], ['caixaAzul', 4.7, 0, -11.2, 0.5], ['lixoLata', -4.9, 0, 38.4, 1], ['lixoLata', 4.6, 0.27, -34, 0.4, 1, 1.5], ['malaA', -1.9, 0, 52, 2], ['malaB', 2.1, 0, -57, 0.5]);
    ground(this, ['bicicletaA', -3.9, 0, 68, 1.2], ['bicicletaB', 3.7, 0, 32, 0.4], ['bicicletaA', -3.8, 0, -52, 2.4], ['bicicleta', 5.55, 0, 49, Math.PI / 2], ['bicicleta', -5.55, 0, -10, Math.PI / 2]);
    // quem fugiu largou o que levava
    ground(this, ['mala', -2.6, 0.135, 94, 1, 1, 1.45], ['mala', -2.2, 0, 93.4, 0.3], ['sacoPapel', -2.9, 0.085, 93.1, 2, 1, 1.5], ['triciclo', 2.2, 0.27, 57, 0.8, 1, 1.45], ['mala', 2.8, 0, 56.4, 2.2], ['cadeiraRodas', -2.3, 0.27, 24, 0.6, 1, 0, 1.5], ['mascaras', -1.8, 0, 23.2, 1], ['mala', 2.4, 0.135, -22, 2.8, 1, 1.45], ['triangulo', 1.2, 0, 80, 0.2], ['cone', -1.4, 0, 88.6, 0], ['cone', 0.4, 0.17, 87.4, 1, 1, 1.5], ['cone', 1.9, 0, 86.2, 2]);
    for (const [x, z, r] of [[-5.3, 77, Math.PI / 2], [5.3, -8, -Math.PI / 2]] as const) { stand(this, 'palete', x, z, r, 1.2, 0.8); const h = y(x, z); lay(this, ['cartao', x, h + 0.21, z - 0.3, r + 0.1, 0.85], ['cartao', x, h + 0.21, z + 0.3, r - 0.1, 0.85], ['cartao', x, h + 0.65, z - 0.05, r + 0.3, 0.8]); }
    const stone = this.paint('#16181a', 0.6), pale = this.paint('#c6bfac', 0.7);
    for (let i = 0; i < 6; i++) { const z = 90 - i * 36; for (let n = 0; n < 40; n++) { const t = n / 40, x = (t < 0.6 ? (n % 2 ? 0.12 : -0.12) : (n % 2 ? 1 : -1) * (1 - t) * 2), q = z + 1.6 - t * 3.4; this.box(n % 7 === 6 ? pale : stone, x + (R() - 0.5) * 0.1, y(x, q) + 0.002, q, 0.12, 0.035, 0.12, R() * 3); } }
    // quem ficou acendeu lume: é a única luz quente da rua
    braziers(this, ([[-4.6, 84], [4.5, 63], [-4.6, 36], [4.4, 14], [-4.5, -20], [4.5, -52], [-4.5, -76]] as const).map(([x, z]) => [x, y(x, z), z]), 70, 24);
    // esplanadas, papéis, candeeiros e as barreiras do último dia; ao fundo ainda pisca um farolim
    for (const [i, [x, z]] of ([[4.1, 107], [-4.2, 99], [4.3, 78], [-4.3, 50], [4.2, 26], [-4.1, -4], [4.3, -48], [-4.2, -58], [4.2, -98]] as const).entries()) { terrace(this, x, y(x, z), z, i); if (i % 2) terrace(this, x * 0.97, y(x, z - 2.1), z - 2.1, i + 3); }
    for (const z of [104, 70, 34, -2, -42, -86]) { papers(this, 0, y(0, z) + 0.012, z, 8, 6, 9, Math.round(z + 200)); cobbles(this, z % 3 ? 2.8 : -3, y(2.8, z - 6), z - 6, 1.1, 16); }
    for (const [x, z, t] of [[-4.9, 92, 0], [4.9, 60, 0.05], [-4.9, 30, 0], [4.9, -18, -0.06], [-4.9, -46, 0], [4.9, -82, 0]] as const) { put(this, 'candeeiro', 'hi', x, y(x, z), z, 0, 1.1, 0, t); this.round(x, z, 0.2); }
    for (const [x, z] of [[-5.4, 74], [5.4, 8], [-5.4, -28]] as const) rubble(this, x, y(x, z), z, 1.1, 22);
    { const z = 88, X = 2.9, h = y(X, z), am = this.glow('#ff9a2e', 0), li = this.lamp(X, h + 1.3, z, '#ff9a3c', 0, 17), gl = this.glare(X, h + 1.16, z, '#ff9a3c', 3.2, 0);
      const wh = this.paint('#b9b4a4', 0.6), rd = this.paint('#8c2a1e', 0.6); for (let k = 0; k < 8; k++) this.box(k % 2 ? wh : rd, X - 0.88 + k * 0.25, h + 0.72, z, 0.25, 0.22, 0.04); for (const e of [-0.9, 0.9]) { this.bar('ferro', [X + e, h, z - 0.3], [X + e, h + 1, z], 0.025); this.bar('ferro', [X + e, h, z + 0.3], [X + e, h + 1, z], 0.025); } this.block(X, z, 1.9, 0.3);
      this.cyl('ferro', X, h + 0.94, z, 0.06, 0.05); this.cyl(am, X, h + 0.985, z, 0.09, 0.2, null, 18); this.tick((_, t) => { const k = Math.max(0, Math.sin(t * 4.4)) ** 3; am.emissiveIntensity = k * 5; li.intensity = k * 34; if (gl) gl.material.opacity = k * 0.55; }); }
    // o que ficou parado na última noite: uma carrinha da Proteção Civil, táxis, portas abertas
    for (const [kind, x, z, a, tint] of [['van', -2.7, 96, 0.22, '#d8d2c0'], ['car', 3.3, 71, -0.5, '#23272a'], ['car', -3.4, 43, 0.12, '#6d2a24'], ['van', 3.5, -8, 2.8, '#4d6470'], ['car', -3.2, -42, 0.4, '#b8b19c'], ['car', 3.2, -61, 3.5, '#2f4238']] as const) {
      const L = kind === 'van' ? 5.4 : 4.3, W = kind === 'van' ? 2.05 : 1.8, s = Math.sin(a), k = Math.cos(a), f = y(x + s * L * 0.4, z + k * L * 0.4), b = y(x - s * L * 0.4, z - k * L * 0.4);
      this.block(x, z, W, L, a);
      if (typeof document === 'undefined') continue;
      const g = vehicle(kind, tint) as THREE.Group; g.position.set(x, (f + b) / 2 - 0.02, z); g.rotation.set(-Math.atan2(f - b, L * 0.8), a, 0, 'YXZ'); this.world.add(g);
      if (z === 96) { for (const e of [-1, 1]) this.decal(drawn(512, 128, (q) => { q.fillStyle = '#c4571b'; q.fillRect(0, 74, 512, 22); q.fillStyle = '#1e3a63'; q.font = '700 52px sans-serif'; q.textAlign = 'center'; q.fillText('PROTEÇÃO CIVIL', 256, 56); }), e * 1.012, 1.02, -0.9, 2.9, 0.72, (e * Math.PI) / 2, 0, g);
        // luz de presença ainda ligada, a varrer a chuva
        const head = new THREE.SpotLight('#ffe9c4', 52, 38, 0.42, 1, 1.3); head.position.set(-0.7, 0.85, 2.7); head.target.position.set(-1.4, 0.2, 14); g.add(head, head.target); this.glare(-0.8, 0.85, 2.76, '#ffe2b0', 2, 0.6, g); }
    }
    // quatro lojas abertas: porta, balcão, prateleiras e qualquer coisa que valha o desvio
    const cuts: Array<{ min: [number, number, number]; max: [number, number, number] }> = [], lamp0 = this.lamp(0, 9, 0, '#ffc37a', 7, 8);
    for (const [name, z, s, tint] of [['LUVARIA', 58, 1, '#8a6a4a'], ['OURIVESARIA', 12, -1, '#b08a3c'], ['LIVRARIA', -30, 1, '#6d7f8a'], ['RELOJOARIA', -74, -1, '#c9b27a']] as const) {
      const w = this.side(z, s); if (w > 13) continue;
      const f = y(s * (w - 0.6), z), a = s * (w + 0.25), b = s * (w + 5.2), X = (d: number) => s * (w + d), wood = '#5a4632';
      this.shops.push({ x0: Math.min(s * (w - 0.3), b), x1: Math.max(s * (w - 0.3), b), z, f });
      cuts.push({ min: [Math.min(s * (w - 0.9), a), f - 0.6, z - 1.35], max: [Math.max(s * (w - 0.9), a), f + 2.6, z + 1.35] }, { min: [Math.min(a, b), f - 0.6, z - 2.6], max: [Math.max(a, b), f + 3.1, z + 2.6] });
      // o quarto
      const mid = X(2.72); this.box('madeira', mid, f - 0.14, z, 5, 0.14, 5.2, 0, '#8d7050'); this.box('estuque', mid, f + 3, z, 5, 0.12, 5.2, 0, '#b9ae94');
      this.box('estuque', X(5.2), f, z, 0.12, 3, 5.2, 0, '#a99b7c'); for (const q of [-1, 1]) this.box('estuque', mid, f, z + q * 2.6, 5, 3, 0.12, 0, '#a99b7c');
      for (const q of [-1, 1]) this.box('estuque', X(0.3), f, z + q * 1.98, 0.12, 3, 1.25, 0, '#a99b7c'); this.box('estuque', X(0.3), f + 2.6, z, 0.12, 0.4, 2.7, 0, '#a99b7c');
      for (const q of [-1, 1]) this.box('madeira', X(0), f - 0.1, z + q * 1.41, 0.9, 2.8, 0.14, 0, wood); this.box('madeira', X(0), f + 2.56, z, 0.9, 0.16, 2.96, 0, wood);
      this.sign(name, X(-0.5), f + 2.95, z, 2.3, 0.36, -s * Math.PI / 2, '#1d1710', '#d9bf80', 0.5);
      // soleira de pedra, da calçada até ao soalho
      this.box('lioz', X(-0.32), f - 0.8, z, 1.3, 0.815, 2.96, 0, '#c8bfa8');
      // balcão ao lado, prateleiras no fundo
      this.box('madeira', X(3), f, z - 1.5, 0.6, 0.95, 1.8, 0, wood); this.box('marmore', X(3), f + 0.95, z - 1.5, 0.7, 0.05, 1.9, 0, '#b8ae98');
      const thing = this.paint(tint, 0.6);
      for (const h of [0.5, 1.15, 1.8]) { this.box('madeira', X(4.95), f + h, z, 0.36, 0.05, 4.8, 0, wood); if (have('livroA')) shelf(this, name, X(4.95), f + h + 0.05, z, (-s * Math.PI) / 2, h * 7); else for (let i = 0; i < 16; i++) if (R() > 0.35) this.box(thing, X(4.95), f + h + 0.05, z - 2.2 + i * 0.29, 0.18, 0.12 + R() * 0.32, 0.08 + R() * 0.14, R() * 0.5); }
      this.box(this.glow('#ffc37a', 1.2), X(2.6), f + 2.78, z, 0.3, 0.1, 0.3);
      // o que ficou em cima do balcão e nas paredes de cada uma
      const top = f + 1, face = (-s * Math.PI) / 2;
      lay(this, ['banco', X(3.75), f, z - 1.6, 0.4], ['candeeiroMesa', X(3), top, z - 2.15, 0.5], ['caderno', X(2.95), top, z - 1.5, face + 0.2]);
      if (name === 'LIVRARIA') for (let i = 0; i < 26; i++) lay(this, [i % 2 ? 'livroA' : 'livroB', X(0.9 + (i % 5) * 0.62), f + Math.floor(i / 5) * 0.043, z + 2.2 - (i % 3) * 0.02, i * 1.7, 1.1]);
      if (name === 'LIVRARIA') lay(this, ['livroAberto', X(3.05), top, z - 1.05, face], ['ripas', X(1.6), f, z - 2.1, 0.2]);
      if (name === 'LUVARIA') lay(this, ['pano', X(3), top, z - 1, 0.6], ['balanca', X(3), top, z - 0.8, face], ['cartao', X(1.2), f, z + 2.1, 0.2, 0.7], ['moldura', X(1.6), f + 1.6, z + 2.51, Math.PI, 1.7]);
      if (name === 'OURIVESARIA') lay(this, ['balanca', X(3), top, z - 0.95, face], ['relogioParede', X(1.4), f + 1.5, z + 2.48, Math.PI], ['telefone', X(3.4), f + 1.4, z + 2.48, Math.PI]);
      if (name === 'RELOJOARIA') for (const i of [0, 1, 2]) lay(this, ['relogioParede', X(1.2 + i * 0.75), f + 1.35 + (i % 2) * 0.25, z - 2.48, 0]);
      if (name === 'RELOJOARIA') for (let i = 0; i < 4; i++) this.clock(X(1 + i * 1.1), f + 1.8, z + 2.52, Math.PI, 0.24);
      const wx = [X(0.25), X(5)] as const; this.seg(wx[0], z - 2.5, wx[1], z - 2.5); this.seg(wx[0], z + 2.5, wx[1], z + 2.5); this.seg(X(4.75), z - 2.5, X(4.75), z + 2.5); this.block(X(3), z - 1.5, 0.7, 1.9);
      for (const q of [-1, 1]) { this.seg(X(0.3), z + q * 2.5, X(0.3), z + q * 1.35); this.seg(X(0.3), z + q * 1.35, X(-0.3), z + q * 1.35); }
    }
    carve(this.town, cuts);
    this.tick((_, __, v) => { let d = 1e9; for (const q of this.shops) { const e = Math.abs(q.z - v.player.z); if (e < d) { d = e; lamp0.position.set((q.x0 + q.x1) / 2, q.f + 2.4, q.z); } } });
    // o rio: frente de espuma e massa de água atrás
    const m = new THREE.MeshStandardMaterial({ color: '#2a423c', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.93 }), foam = new THREE.MeshStandardMaterial({ color: '#c9d2c4', roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.PlaneGeometry(46, 260, 20, 60).rotateX(-Math.PI / 2).translate(0, 0, 131), m), crest = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 46, 9, 40).rotateZ(Math.PI / 2).scale(1, 1, 1.5), m); crest.position.set(0, -0.55, 0.7);
    this.wave.add(body, crest);
    const tufts: THREE.Mesh[] = []; for (let i = 0; i < 90; i++) { const t = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12 + R() * 0.24, 0), foam); t.position.set((R() - 0.5) * 24, 0, R() * 2.2 - 0.4); t.userData.s = R() * 9; this.wave.add(t); tufts.push(t); }
    const base = Float32Array.from(body.geometry.attributes.position.array as Float32Array);
    this.root.add(this.wave);
    const car = tram(this); this.wave.add(car); const lamp = this.lamp(0, 1.6, -1, '#ffce86', 16, 15, this.wave);
    this.tick((dt, t, v) => {
      if (this.go) { const gap = this.front - v.player.z, k = gap > 34 ? 8.6 : gap > 16 ? 4.9 : gap > 2 ? 3.7 : 2.2; this.front = Math.max(END - 8, this.front - dt * k); }
      this.wave.position.set(0, this.level(), this.front);
      const p = body.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(base[i * 3] * 0.7 + t * 3) * 0.08 + Math.sin(base[i * 3 + 2] * 0.5 - t * 4) * 0.1); p.needsUpdate = true;
      tufts.forEach((o) => { o.position.y = Math.sin(t * 6 + o.userData.s) * 0.22 + 0.1; o.rotation.x = t * 2 + o.userData.s; });
      car.position.set(Math.sin(t * 0.7) * 1.2, -0.55 + Math.sin(t * 1.7) * 0.14, 7); car.rotation.set(Math.sin(t * 1.3) * 0.07, 0.25 + Math.sin(t * 0.5) * 0.25, Math.sin(t * 1.1) * 0.12); lamp.position.set(car.position.x, 1.2, 2.4);
      this.dread = this.go ? Math.min(1, 1.2 - (this.front - v.player.z) / 50) : 0.4;
      if (this.go && this.front < v.player.z - 1.4 && (this.bite -= dt) <= 0) { this.bite = 0.8; this.host.hurt(7); this.host.shake(0.35); }
    });
    const flash = nightSky(this, { k: 1.2 });
    rain(this, 3600);
    this.hemi('#6a8b92', '#1c2422', 0.85);
    this.lightning([0.5, 0.8, 0.6], 3.4, 5.5, flash);
  }
  private bite = 0;
  private side(z: number, s: number): number { let d = 14; for (const [ax, az, bx, bz] of this.town.segs) { if (az > z === bz > z) continue; const x = (ax + ((z - az) / (bz - az)) * (bx - ax)) * s; if (x > 0.5 && x < d) d = x; } return d; }
  /** paredes da cidade com os vãos das quatro lojas abertos e o que ficaria dentro delas tirado */
  private open(): Seg[] {
    const out: Seg[] = [], rooms = DOORS.map(([z, s]) => ({ z, s, w: this.side(z, s) })).filter((r) => r.w <= 13);
    // parte tudo em troços de meio metro junto às lojas e deita fora os que caem no vão ou no quarto
    for (const g of this.town.segs) {
      const [ax, az, bx, bz] = g, near = rooms.filter((r) => Math.min(az, bz) < r.z + 2.6 && Math.max(az, bz) > r.z - 2.6 && Math.max(ax * r.s, bx * r.s) > r.w - 0.8 && Math.min(ax * r.s, bx * r.s) < r.w + 5.2);
      if (!near.length) { out.push(g); continue; }
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25); let from = -1;
      for (let i = 0; i <= n; i++) {
        const k = (i + 0.5) / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k, keep = i < n && !near.some((r) => { const d = x * r.s - r.w, q = Math.abs(z - r.z); return (d > -0.8 && d < 0.45 && q < 1.35) || (d >= 0.45 && d < 5 && q < 2.5); });
        if (keep && from < 0) from = i;
        if (!keep && from >= 0) { out.push([ax + ((bx - ax) * from) / n, az + ((bz - az) * from) / n, ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n]); from = -1; }
      }
    }
    return out;
  }
  private shop(x: number, z: number) { return this.shops?.find((q) => x > q.x0 && x < q.x1 && Math.abs(z - q.z) < 2.6); }
  indoors(x: number, z: number): boolean { return !!this.shop(x, z); }
  private level(): number { return Math.max(7.5, this.floor(0, this.front) + 1.1); }
  floor(x: number, z: number): number { return this.shop(x, z)?.f ?? (this.town ? this.town.floor(x, z) : 6); }
  /** a espuma da frente é baixa: quem é apanhado ainda pode fugir */
  waterAt(x: number, z: number): number { return z > this.front ? Math.min(this.level(), this.floor(x, z) + Math.min(1.25, 0.15 + (z - this.front) * 0.22)) : -99; }
  protected *play(): Script {
    const T = 'TOMÁS', y = this.floor(0, START);
    this.host.arm(['axe', 'shotgun'], { shotgun: [5, 6] });
    storyAudio.creak(1.2);
    yield* this.film({ from: [2.4, y + 0.7, START - 14], to: [2, y + 1.1, START - 19], look: [0, y + 2, START + 20], time: 5.6, fov: 50 });
    this.go = true; storyAudio.water(1.6); this.host.shake(0.8);
    this.say(T, 'O muro cedeu.', 1.8); this.say(T, 'Corre!', 1.4);
    this.host.turn(Math.PI);
    let n = 0; for (const z of [70, 26, -8, -52, -92]) { const s = n++ % 2 ? 1 : -1, id = z; this.offerFoe(s * 2.6, id); }
    // quem se desvia leva qualquer coisa, mas o rio não espera
    for (const [i, q] of this.shops.entries()) this.spawnPickup(`loja${i}`, i % 2 ? 'medkit' : 'ammo_shotgun', i % 2 ? 'estojo médico' : 'cartuchos', q.x0 < 0 ? q.x0 + 1.9 : q.x1 - 1.9, q.z + 0.9);
    let roar = 0; this.tick((dt) => { if ((roar -= dt) <= 0) { roar = 3.4; storyAudio.water(0.8); } });
    yield* this.reach(this.nav.snap(0, END, 0.6), 5, 'Rua acima, até ao elevador');
    this.cut('corrente');
  }
  /** infetados que aparecem à medida que se sobe */
  private offerFoe(x: number, z: number): void { let done = false; this.tick((_, __, v) => { if (!done && v.player.z < z + 26) { done = true; this.foe('runner', x, z, true); } }); }
}
