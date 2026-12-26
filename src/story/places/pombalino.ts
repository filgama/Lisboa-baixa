/** Dois prédios pombalinos atravessados por dentro: a gaiola de madeira vê-se onde o estuque caiu. */
import { have, lay, put } from './objetos';
import { cabinet, chair, table } from './moveis';
import * as THREE from 'three';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';
import { storyAudio } from '../audio';
import { rubble } from './props';
import { wreck } from './painel';
import { casing, lantern, linen, papers, pipe, sash, mouldings } from './vestir';

const UP = 3.2;
/** casaco pendurado: ombros caídos e pregas que abrem para a bainha */
const coat = (n: number): THREE.BufferGeometry => { const g = new THREE.LatheGeometry([[0.015, 1.76], [0.05, 1.73], [0.07, 1.68], [0.17, 1.6], [0.185, 1.48], [0.15, 1.2], [0.17, 0.95], [0.2, 0.72 + n * 0.05]].reverse().map((q) => new THREE.Vector2(q[0], q[1])), 40), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), f = Math.max(0, 1.6 - y), k = 1 + Math.sin(Math.atan2(z, x) * 9 + n) * 0.13 * f; q.setXYZ(i, x * k * 0.5, y, z * k); } g.computeVertexNormals(); return g; };
export class Pombalino extends Place {
  spawn = { x: 0, z: 13, yaw: Math.PI };
  private readonly walls: THREE.Group[] = [];
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['pistol', 'axe', 'shotgun'];
    this.fog = ['#12140f', 0.05];
    this.ambient = 0.24;
    this.view = { arm: 1.75, height: 1.58, shoulder: 0.5, fov: 60, ceiling: 2.75 };
    // A: entrada (0,13) → saguão → sala → parede de estuque 1 → caixa de escada → B, um piso acima
    this.box('soalho', 0, -0.2, 5.5, 10, 0.2, 17); this.box('madeira', 0, 3, 5.5, 10, 0.2, 17, 0, '#cdbfa2');
    this.box('soalho', 0, UP - 0.2, -17, 10, 0.2, 17); this.box('madeira', 0, UP + 3, -13, 10, 0.2, 25, 0, '#cdbfa2');
    const pat: ['azulejo', number] = ['azulejo', 1.15];
    this.wall('estuque', -5, 14, -5, -3, 0, 3, 0.24, [], '#c9c39f', pat); this.wall('papel', 5, 14, 5, -3, 0, 3, 0.24);
    this.wall('estuque', -5, 14, 5, 14, 0, 3, 0.24, [], '#c9c39f', pat);
    this.wall('estuque', -5, 8.6, 5, 8.6, 0, 3, 0.2, [[4.4, 1.2, 2.3]], '#c9c39f', pat);
    this.wall('papel', -5, 3, 5, 3, 0, 3, 0.24, [[1.6, 1.7, 3]]); // vão da gaiola 1
    this.frame(-2.55, 3, 0, 1.9, 3);
    this.wall('estuque', -5, -3, 5, -3, 0, UP + 3, 0.24, [[6.6, 1.6, 2.5]], null, pat);
    // escada de caixa, estreita
    for (const x of [0.9, 4]) { this.wall('estuque', x, -3, x, -8.6, 0, UP + 3, 0.2, [], '#c9c39f'); this.bar('madeira', [x + (x < 2 ? 0.16 : -0.16), 0.95, -3], [x + (x < 2 ? 0.16 : -0.16), UP + 0.95, -8.4], 0.035, '#6d4a2b'); }
    this.stairs('madeira', 2.45, -3.1, 2.45, -8.4, 0, UP, 3, '#a87b4e');
    this.wall('estuque', -5, -8.6, 5, -8.6, UP, 3, 0.2, [[6, 3, 3]], null, pat);
    this.wall('papel', -5, -8.6, -5, -25.5, UP, 3, 0.24, [], '#b8c2a8'); this.wall('estuque', 5, -8.6, 5, -25.5, UP, 3, 0.24);
    this.wall('papel', -5, -14.4, 5, -14.4, UP, 3, 0.24, [[1.4, 1.7, 3], [7.6, 1.1, 2.3]], '#b8c2a8');
    this.frame(-2.75, -14.4, UP, 1.9, 3);
    this.wall('estuque', -5, -20, 5, -20, UP, 3, 0.2, [[5.9, 1.2, 2.3]]);
    this.wall('estuque', -5, -25.5, 5, -25.5, UP, 3, 0.24);
    // portas trancadas do outro lado, com o traço duplo
    for (const [x, y, z, r] of [[4.84, 0, 11.4, -1], [4.84, 0, 0.2, -1], [2.85, UP, -14.24, 0]]) this.shut(x, y, z, r ? -Math.PI / 2 : 0);
    this.gate('p3', [[2.6, -14.2, 3.7, -14.2]]);
    // gaiola à vista com fungo pelas diagonais
    for (const [x, z, y, ry] of [[-4.84, 5.6, 0, 1], [-4.84, -11.6, UP, 1], [4.84, -17.4, UP, 1]]) this.bare(x, y, z, ry);
    // tetos de masseira
    for (const [y, z, d] of [[2.6, 5.8, 5.2], [UP + 2.6, -11.5, 5.4], [UP + 2.6, -17.2, 5.2]]) for (const s of [-1, 1]) { this.box('madeira', s * 4.6, y, z, 0.9, 0.08, d, 0, '#cdbfa2'); this.box('madeira', 0, y, z + s * (d / 2 - 0.35), 9, 0.08, 0.7, 0, '#cdbfa2'); }
    for (const [x, y, z, w, h] of [[0, 0, 8.6, 1.2, 2.3], [2.4, 0, -3, 1.6, 2.5], [3.15, UP, -14.4, 1.1, 2.3], [1.5, UP, -20, 1.2, 2.3]]) casing(this, x, y, z, 0, w, h);
    for (const [x, y, z] of [[4.86, 0, 11.4], [4.86, 0, 0.2]]) casing(this, x, y, z, Math.PI / 2, 1.09, 2.27, 0.1);
    papers(this, 0, 0, 5, 8, 14, 16, 3); papers(this, 0, UP, -17, 8, 14, 16, 4); lantern(this, 2.1, 0.78, 5.75, 0.9);
    pipe(this, [[-4.82, 2.75, 13.8], [-4.82, 2.75, 9], [-4.82, 0.2, 9]], 0.022, '#7b7468');
    for (const [x, y, z, n] of [[-4.2, 0, 7.6, 20], [4.1, 0, 4, 16], [-1.2, UP, -13.6, 18], [4.2, UP, -19.2, 16]]) rubble(this, x, y, z, 0.7, n);
    // focinho gasto em cada degrau e uma luz fraca no patamar: a escada lê-se de baixo
    { const n = Math.round(UP / 0.18), l = 5.3 / n, paint = this.paint('#a59b82', 0.7); for (let i = 0; i < n; i++) { const Y = UP * ((i + 1) / n), z = -3.1 - 5.3 * (i / n); this.box(paint, 2.45, Y - UP / n, z + 0.008, 3, UP / n - 0.03, 0.012); this.box('madeira', 2.45, Y - 0.03, z + 0.012, 3.02, 0.034, 0.05, 0, '#7d5a38'); } this.lamp(2.4, UP + 1.6, -6.2, '#a9c0cc', 5, 6.5); }
    // rodapés, frisos e sancas: é o que faz de uma caixa uma sala
    mouldings(this, -4.88, 4.88, 8.7, 13.88, 0, 3, [[0, -0.75, 0.75]]); mouldings(this, -4.88, 4.88, 3.12, 8.5, 0, 3, [[2, -0.75, 0.75], [0, -3.6, -1.5]]); mouldings(this, -4.88, 4.88, -2.88, 2.88, 0, 3, [[2, -3.6, -1.5], [0, 1.45, 3.35]]);
    mouldings(this, -4.88, 4.88, -14.28, -8.7, UP, 3, [[2, 0.9, 4.1], [0, -3.8, -1.7], [0, 2.45, 3.85]]); mouldings(this, -4.88, 4.88, -19.9, -14.52, UP, 3, [[2, -3.8, -1.7], [2, 2.45, 3.85], [0, 0.75, 2.25]], '#8f8770', 0.95); mouldings(this, -4.88, 4.88, -25.38, -20.1, UP, 3, [[2, 0.75, 2.25]]);
    // janelas de sacada para a rua: a noite entra por elas
    for (const [y, z] of [[0, 2], [0, 5.6], [UP, -9.75], [UP, -22.2]]) { sash(this, 4.86, y + 0.55, z, -Math.PI / 2, 1.05, 1.95, { board: z === 5.6 ? 3 : 0 }); this.lamp(4.3, y + 1.7, z, '#86a9c4', 1.6, 4.2); }
    this.life();
    this.lamp(1.4, 2.2, 6, '#ffb45e', 7, 9); this.lamp(-3.6, UP + 1.1, -12.4, '#9fc3ff', 5, 7); this.lamp(0.6, UP + 3.4, -23, '#9db8c4', 14, 11); this.lamp(-1, 2.3, -0.4, '#d8a25a', 4, 7);
    this.hemi('#7d8468', '#241c12', 0.35);
    this.lightning([0.4, 0.8, -0.5], 1.4, 10);
  }
  /** o que uma família deixou para trás ao sair à pressa; tudo encostado às paredes, fora do caminho */
  private lived(): void {
    const rug = (x: number, z: number, y: number, w: number, d: number, ry: number, c: string[], seed: number): void => { this.decal(drawn(256, 384, (g, W, H) => { const R = seeded(seed); g.fillStyle = c[0]; g.fillRect(0, 0, W, H); for (const [m, k] of [[14, 1], [24, 2], [34, 0], [46, 1]] as const) { g.fillStyle = c[k]; g.fillRect(m, m, W - 2 * m, H - 2 * m); } g.fillStyle = c[2]; for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) { const X = 68 + i * 40, Y = 72 + j * 40; g.beginPath(); g.moveTo(X, Y - 15); g.lineTo(X + 13, Y); g.lineTo(X, Y + 15); g.lineTo(X - 13, Y); g.fill(); g.fillStyle = (i + j) % 2 ? c[2] : c[0]; } for (let i = 0; i < 5200; i++) { g.fillStyle = R() < 0.6 ? `rgba(20,14,8,${R() * 0.3})` : `rgba(230,210,170,${R() * 0.14})`; g.fillRect(R() * W, R() * H, 1, 3); } for (let i = 0; i < 9; i++) { const X = R() * W, Y = R() * H, r = 20 + R() * 50, q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, 'rgba(22,16,10,.5)'); q.addColorStop(1, 'rgba(22,16,10,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); } }), x, y + 0.012, z, w, d, ry, 0, this.world, -Math.PI / 2); };
    rug(0.7, 6.2, 0, 2.6, 3.6, 0.08, ['#4d1f1a', '#83623a', '#223038'], 5); rug(-2.6, -0.4, 0, 1.7, 2.5, -0.12, ['#27343a', '#8a7350', '#5a241d'], 6); rug(0.4, -11.4, UP, 2, 2.9, 0.2, ['#4a2a1c', '#92784c', '#2c3a30'], 7);
    const china = this.paint('#ded9c9', 0.3), brass = this.paint('#7a6234', 0.4, 0.7);
    // louceiro da família e um prato que caiu
    const W = Math.PI / 2; put(this, 'louceiro', -4.52, 0, 6, W);
    { const R = seeded(8); for (let i = 0; i < 9; i++) this.add(china, new THREE.CircleGeometry(0.03 + R() * 0.05, 3, R() * 6).rotateX(-Math.PI / 2 + (R() - 0.5) * 0.5).translate(-4 + R() * 0.5, 0.02 + R() * 0.01, 6 + (R() - 0.5) * 0.7)); }
    // malas da fuga que não chegou a sair, casacos no cabide
    lay(this, ['mala', 3.75, 0, 11.5, -1.2], ['mala', 4.3, 0.62, 11.35, -1.7, 1, 0.1], ['cesto', 4.5, 0, 9.35, 0.4], ['moldura', -4.86, 1.55, 11.2, Math.PI / 2, 1.5], ['moldura', -4.86, 1.7, 12.1, Math.PI / 2, 1.15], ['relogioParede', -4.8, 1.75, -1.7, Math.PI / 2], ['telefone', 4.8, 1.35, 12.9, -Math.PI / 2]);
    lay(this, ['livroAberto', -4.45, 0.95, 10.95, 1.4], ['candeia', -4.6, 0.95, 10.1, 0.4], ['caderno', -4.4, 0.95, 10.5, 1.8], ['espelho', -4.84, 1.35, 10.5, W, 1.2], ['banco', -3.4, 0, 10.5, 0.5]);
    lay(this, ['guitarra', -4.62, 0.05, -2.45, Math.PI / 2, 1, -0.2], ['castical', 4.2, UP + 0, -13.7, 0], ['ripas', 4.35, UP, -12.4, 0.2], ['garrafeira', 4.3, UP, -13.1, 0.5], ['livroA', -4.3, UP + 0.6, -12.95, 0.4], ['livroB', -4.3, UP + 0.65, -12.95, 1], ['caneca', -4.05, UP + 0.6, -11.9, 2], ['pano', -2.6, UP, -11.1, 0.5], ['panela', -4.5, UP, -15.2, 0.3], ['candeeiroMesa', -4.6, UP, -16.2, 0], ['livroAberto', -2.9, UP + 0.51, -17.6, 2], ['moldura', -4.86, UP + 1.5, -21.4, Math.PI / 2, 1.4], ['cesto', 4.4, UP, -21.4, 1]);
    lay(this, ['malaA', 4.4, 0, 11.65, -W + 0.1], ['malaB', 4.2, 0, 11.1, -W - 0.25], ['malaB', 4.05, 0.12, 10.35, 0.5, 0.9, -W]); this.block(4.35, 11.35, 0.5, 0.9);
    this.box('madeira', 4.84, 1.68, 10.2, 0.03, 0.1, 1.1, 0, '#5a3e27'); for (let i = 0; i < 4; i++) { const z = 9.8 + i * 0.27; this.bar(brass, [4.82, 1.72, z], [4.72, 1.76, z], 0.01); if (i !== 2) this.add(this.paint(['#4b555a', '#7a5f43', '', '#5c684c'][i], 0.95, 0, 'tecido'), coat(i).translate(4.73, 0, z)); }
    // sala de passagem: canapé, mesinha com rádio, livros
    put(this, 'sofa', -4.4, 0, -0.72, W, 0.82); lay(this, ['almofada', -4.42, 0.4, -1.45, W + 0.3, 0.85, -0.25], ['almofada', -4.4, 0.4, 0.05, W - 0.5, 0.85, -0.3]);
    table(this, -4.45, 0, 1.0, 0.5, 0.55, 0.5, 0, '#6b4a2e'); if (have('telefonia')) lay(this, ['telefonia', -4.45, 0.55, 1, Math.PI / 2 + 0.1]); else { this.box(this.paint('#4d2f1a', 0.45), -4.45, 0.55, 1, 0.26, 0.22, 0.38, 0.1); this.cyl(brass, -4.31, 0.62, 1.1, 0.03, 0.02); }
    { const R = seeded(15); for (const [x, z, n] of [[-4.6, 1.75, 7], [4.55, 1.2, 9], [-4.55, 8.3, 6]]) for (let i = 0; i < n; i++) lay(this, [i % 2 ? 'livroA' : 'livroB', x + (R() - 0.5) * 0.05, i * 0.04, z + (R() - 0.5) * 0.05, (R() - 0.5) * 0.7]); }
    put(this, 'comoda', -4.55, 0, 3.75, W, 0.8); lay(this, ['relogioMesa', -4.6, 0.97, 3.75, W], ['jarro', -4.55, 0.97, 4.1, 1], ['quadroC', -4.86, 1.55, 3.75, W, 1.5]); put(this, 'relogioPe', 4.6, 0, 3.7, -W);
  }
  /** gaiola: prumos, travessas e cruz de Santo André, coberta por estuque que se parte */
  private frame(x: number, z: number, y: number, w: number, h: number): void {
    for (const s of [-1, 1]) this.box('madeira', x + s * (w / 2 + 0.02), y, z, 0.13, h, 0.2, 0, '#8a6238');
    for (const k of [0.02, h - 0.14]) this.box('madeira', x, y + k, z, w, 0.12, 0.2, 0, '#8a6238');
    const g = new THREE.Group(); this.world.add(g); this.walls.push(g);
    this.box('papel', x, y, z, w - 0.1, h, 0.2, 0, null, g);
    this.bar('madeira', [x - w / 2, y + 0.1, z + 0.12], [x + w / 2, y + h - 0.1, z + 0.12], 0.055, '#8a6238', true, g); this.bar('madeira', [x + w / 2, y + 0.1, z + 0.12], [x - w / 2, y + h - 0.1, z + 0.12], 0.055, '#8a6238', true, g);
    this.gate(`g${this.walls.length}`, [[x - w / 2, z + 0.14, x + w / 2, z + 0.14], [x - w / 2, z - 0.14, x + w / 2, z - 0.14]]);
  }
  private bare(x: number, y: number, z: number, _r: number): void {
    const s = x < 0 ? 1 : -1, X = x + s * 0.03, w = '#8a6238';
    this.box('tijolo', X - s * 0.01, y + 0.2, z, 0.05, 2.5, 2.9);
    for (const k of [-1.4, 0, 1.4]) this.box('madeira', X + s * 0.03, y, z + k, 0.12, 3, 0.13, 0, w);
    for (const k of [0.1, 1.45, 2.8]) this.box('madeira', X + s * 0.03, y + k, z, 0.12, 0.12, 2.9, 0, w);
    for (const k of [-1.4, 0]) for (const q of [0.2, 1.55]) { this.bar('madeira', [X + s * 0.05, y + q, z + k], [X + s * 0.05, y + q + 1.25, z + k + 1.4], 0.045, w, true); this.bar('madeira', [X + s * 0.05, y + q + 1.25, z + k], [X + s * 0.05, y + q, z + k + 1.4], 0.045, w, true); }
    this.root3([[X + s * 0.1, y, z - 1.3], [X + s * 0.13, y + 0.8, z - 0.6], [X + s * 0.12, y + 1.5, z], [X + s * 0.13, y + 2.2, z + 0.7], [X + s * 0.1, y + 2.9, z + 1.4]], 0.05);
    this.root3([[X + s * 0.1, y, z + 1.3], [X + s * 0.13, y + 0.7, z + 0.7], [X + s * 0.12, y + 1.4, z], [X + s * 0.12, y + 2, z - 0.6]], 0.035);
    this.growth(X + s * 0.05, y + 1.45, z, 0.42, 16, z);
  }
  private shut(x: number, y: number, z: number, ry: number): void {
    const s = Math.sin(ry), k = Math.cos(ry);
    this.box('madeira', x, y, z, 1.05, 2.25, 0.09, ry, '#5d6b4c');
    for (const h of [0.35, 1.3]) for (const a of [-0.24, 0.24]) this.box('madeira', x + a * k + s * 0.05, y + h, z - a * s + k * 0.05, 0.36, 0.7, 0.02, ry, '#6d7c5a');
    this.chalk('traco', x + s * 0.09, y + 1.6, z + k * 0.09, ry, 0.5);
    this.offer({ x: x + s * 0.9, z: z + k * 0.9 }, 'Experimentar a porta', () => { storyAudio.clank(0.5); this.say('TOMÁS', this.tried++ ? 'Outra. O mesmo sinal, a mesma mão.' : 'Trancada por dentro. Dois traços a giz.'); }, { r: 1.2 });
  }
  private tried = 0;
  private life(): void {
    // mesa posta
    table(this, 1.4, 0, 6, 1.7, 0.76, 1.1, 0.05, '#7d5836');
    this.box('pano', 1.4, 0.76, 6, 1.5, 0.015, 1, 0.05, '#d8d3c0');
    const china = this.paint('#e4e0d4', 0.25);
    if (have('prato')) {
      // jantar interrompido: a mesa ficou como estava
      for (const [a, b, r] of [[-0.5, -0.3, 0], [0.5, -0.3, 0.2], [-0.5, 0.3, 3], [0.5, 0.3, 3.3]]) lay(this, ['prato', 1.4 + a, 0.776, 6 + b, r, 1.35], ['chavena', 1.4 + a * 0.62, 0.776, 6 + b * 0.75, r + a * 4]);
      lay(this, ['jarro', 1.2, 0.776, 5.98, 0.6], ['pao', 1.52, 0.776, 6.13, 0.7], ['vinho', 1.05, 0.776, 6.16], ['castical', 1.78, 0.776, 6, 1], ['laranjas', 1.42, 0, 7.75, 0.2], ['palmier', 1.86, 0.79, 6.32, 0.4], ['chaves', 0.76, 0.776, 6.3, 0.8]);
    } else for (const [a, b] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) { this.cyl(china, 1.4 + a, 0.78, 6 + b, 0.13, 0.015, null, 18, 0.15); this.cyl(china, 1.4 + a * 0.55, 0.78, 6 + b * 0.6, 0.035, 0.12, null, 10); }
    if (!have('prato')) this.cyl('latao', 1.4, 0.78, 6, 0.09, 0.16, null, 14);
    chair(this, 0.2, 0, 6, Math.PI / 2 - 0.1); chair(this, 2.62, 0, 6.2, -Math.PI / 2 + 0.2); chair(this, 1.1, 0, 7.15, Math.PI + 0.25); chair(this, 1.9, 0, 4.5, 0.6, '#6d4a2e', true);
    this.lived();
    // televisão sem emissão
    cabinet(this, -4.45, UP, -12.4, 1.3, 0.6, 0.6, Math.PI / 2, '#5d4028'); lay(this, ['televisao', -4.45, UP + 0.6, -12.4, Math.PI / 2, 1.1]);
    const tv = this.decal(drawn(128, 96, (g, w, h) => { const im = g.createImageData(w, h), R = seeded(3); for (let i = 0; i < w * h; i++) { const v = 60 + R() * 180; im.data.set([v, v, v * 1.05, 255], i * 4); } g.putImageData(im, 0, 0); }), -3.94, UP + 0.87, -12.4, 0.54, 0.4, Math.PI / 2, 1.3);
    this.tick((_, t) => { const m = (tv.material as THREE.MeshStandardMaterial).map; if (m) { m.wrapS = m.wrapT = THREE.RepeatWrapping; m.offset.set(Math.sin(t * 91) * 0.5, Math.cos(t * 77) * 0.5); } });
    put(this, 'poltrona', -1.7, UP, -12, -Math.PI / 2 + 0.15); put(this, 'mesaPe', -1.75, UP, -11.1, 0); lay(this, ['candeeiroMesa', -1.75, UP + 0.76, -11.1, 0.4]); put(this, 'relogioPe', -4.6, UP, -9.3, Math.PI / 2);
    // alcova com cama, estendal
    put(this, 'camaTalha', -3.95, UP, -18.6, 0); put(this, 'painel', -2.3, UP, -19.3, 0.5); put(this, 'bau', -3.95, UP, -17.1, Math.PI / 2, 0.9); lay(this, ['quadroC', -3.95, UP + 1.75, -19.86, 0, 1.4]);
    linen(this, [-4.8, UP + 2.35, -22.6], [4.8, UP + 2.35, -22.9], [[0.09, 0.9, 1.2, '#c9c4b0'], [0.2, 0.7, 0.9, '#8fa0a4'], [0.31, 0.8, 1.3, '#a87a5c'], [0.72, 1.1, 1.4, '#d8d2be'], [0.84, 0.6, 0.9, '#5f7468'], [0.94, 0.7, 1.1, '#c9c4b0']]);
    put(this, 'camaFerro', -4.35, UP, -24.2, Math.PI / 2 + 0.05, 0.95); lay(this, ['balde', 0.2, UP, -24.6, 0.4], ['malaA', -3, UP, -21, 0.7]);
    put(this, 'armario', 4.38, 0, -1.95, -Math.PI / 2, 0.82); put(this, 'consola', -4.55, 0, 10.5, Math.PI / 2);
    put(this, 'estante', 4.55, UP, -11.3, -Math.PI / 2); for (const [h, z] of [[0.1, -11.1], [0.78, -11.5], [1.42, -11.2]]) lay(this, ['enciclopedia', 4.55, UP + h, z, -Math.PI / 2]);
    // claraboia por onde sai o feixe
    // vidro martelado com anos de fuligem nos cantos, em caixilho de ferro e aro de madeira
    const pane = this.glow('#a8c4d0', 0.8), dirt = drawn(512, 512, (g, w) => { const R = seeded(77); g.fillStyle = '#e8f2f4'; g.fillRect(0, 0, w, w); for (let q = 0; q < 9; q++) { const x = (q % 3) * w / 3, y = Math.floor(q / 3) * w / 3, k = 0.72 + R() * 0.28; g.fillStyle = `rgba(20,30,30,${1 - k})`; g.fillRect(x, y, w / 3, w / 3); for (let n = 0; n < 60; n++) { const t = R() * w / 3, d = R() ** 2 * 40, s = Math.floor(R() * 4), px = x + [t, w / 3 - d, t, d][s], py = y + [d, t, w / 3 - d, t][s]; g.fillStyle = `rgba(38,44,30,${0.06 + R() * 0.16})`; g.beginPath(); g.arc(px, py, 5 + R() * 15, 0, 7); g.fill(); } } g.strokeStyle = 'rgba(15,20,20,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.36, w * 0.4); g.lineTo(w * 0.5, w * 0.52); g.lineTo(w * 0.47, w * 0.64); g.moveTo(w * 0.5, w * 0.52); g.lineTo(w * 0.65, w * 0.49); g.stroke(); });
    if (dirt) { pane.map = dirt; pane.emissiveMap = dirt; }
    this.add(pane, new THREE.PlaneGeometry(1.6, 1.6).rotateX(Math.PI / 2).translate(0.6, UP + 2.985, -23.2), null, undefined, false);
    const lead = this.paint('#2c312f', 0.55, 0.5); for (const q of [-0.27, 0.27]) { this.box(lead, 0.6 + q, UP + 2.95, -23.2, 0.035, 0.05, 1.6); this.box(lead, 0.6, UP + 2.95, -23.2 + q, 1.6, 0.05, 0.035); }
    for (const e of [-1, 1]) { this.box('madeira', 0.6 + e * 0.85, UP + 2.9, -23.2, 0.12, 0.1, 1.82, 0, '#6d5a42'); this.box('madeira', 0.6, UP + 2.9, -23.2 + e * 0.85, 1.58, 0.1, 0.12, 0, '#6d5a42'); }
    this.stairs('madeira', 0.6, -25.2, 0.6, -24.1, UP + 0.2, UP + 1.2, 0.9);
    for (const s of [-0.35, 0.35]) this.bar('madeira', [0.6 + s, UP, -22.2], [0.6 + s, UP + 3, -23.6], 0.04, '#9a7448'); for (let i = 0; i < 8; i++) this.bar('madeira', [0.25, UP + 0.3 + i * 0.36, -22.34 - i * 0.168], [0.95, UP + 0.3 + i * 0.36, -22.34 - i * 0.168], 0.025, '#9a7448');
    wreck(this, 0, 1.95, 13.86, Math.PI, 1, 2.2);
    this.chalk('seta', 4.86, 1.6, 6.8, -Math.PI / 2, 0.55); this.chalk('traco', -2.6, 1.6, 3.16, 0, 0.5);
    rubble(this, -3.6, 0, 5.2, 0.9, 20); rubble(this, 4, UP, -17, 0.8, 18); rubble(this, 3, 0, -1, 0.9, 12);
    // entrada: aparador, retratos, bengaleiro e as marcas do que já lá não está
    put(this, 'comoda', 2.9, 0, 9.02, 0); lay(this, ['busto', 3.25, 1.21, 9, -0.2, 0.9], ['chaves', 2.6, 1.22, 9.1, 0.5], ['moldura', 2.5, 1.6, 8.72, 0, 1.6], ['moldura', 3.45, 1.95, 8.72, 0, 1.3, 0, -0.1], ['quadroC', -3.7, 1.6, 8.72, 0, 1.3, 0, 0.05]);
    for (const s of [0, 0.22, 0.44, 0.66]) this.add('latao', new THREE.TorusGeometry(0.035, 0.007, 6, 12, 4).rotateY(Math.PI / 2).translate(-1.9 + s, 1.62, 8.78)); this.box('madeira', -1.57, 1.62, 8.74, 0.9, 0.1, 0.03, 0, '#4d3521');
    this.add(this.paint('#59604f', 0.95, 0, 'tecido'), coat(1).rotateY(Math.PI / 2).translate(-1.9, -0.12, 8.84)); this.add(this.paint('#74503e', 0.95, 0, 'tecido'), coat(3).rotateY(Math.PI / 2).translate(-1.46, -0.12, 8.84));
    this.clock(-2.7, 2.2, 8.72, 0, 0.2); this.clock(1.9, UP + 2.1, -14.26, 0, 0.2);
  }
  floor(_x: number, z: number): number { return z > -3 ? 0 : z < -8.4 ? UP : (UP * (-3 - z)) / 5.4; }
  private *breach(i: number, x: number, z: number, text: string): Script {
    for (let k = 0; k < 3; k++) {
      yield* this.use({ x, z: z + 1 }, k ? 'Outra machadada' : text, { r: 1.7, hold: 0.55, goal: text });
      storyAudio.axe(); this.host.shake(0.25); this.host.sparks(x, this.floor(x, z + 1) + 1.4, z + 0.2, 18, '#d8d0b8', 2.4);
      this.walls[i].scale.y = 1; this.walls[i].children.forEach((m) => { m.position.z = k * -0.01; });
    }
    this.walls[i].visible = false;
    this.gate(`g${i + 1}`, null);
    this.host.alert(x, z, 12);
  }
  protected *play(): Script {
    const T = 'TOMÁS';
    this.host.arm(['pistol', 'axe', 'shotgun'], { pistol: [7, 21], shotgun: [4, 6] });
    // subida por fora de quatro pisos, com a frente aberta
    yield* this.film({ from: [3.6, 1.5, 12.8], to: [2.2, 1.5, 11], look: [-1.5, 1.4, 8.6], time: 5, fov: 58 });
    this.say(T, 'Pelas ruas não passo. Passo pelas casas.');
    this.spawnPickup('p1', 'ammo_shotgun', 'cartuchos', -4.35, 10.75, 0.96); this.spawnPickup('p2', 'medkit', 'estojo médico', 3.4, -9.8); this.spawnPickup('p3', 'ammo_pistol', 'balas de pistola', -1, -21.4);
    this.foe('runner', 3, 4.4); this.foe('runner', 0.6, -0.6);
    yield* this.reach({ x: 0, z: 7.4 }, 1.6, 'Atravessar o prédio');
    this.say(T, 'Mesa posta para quatro. Ninguém se sentou.');
    yield* this.breach(0, -2.55, 3, 'Abrir o estuque com o machado');
    this.say(T, 'Madeira em cruz, dentro da parede. Foi feita para abanar e não cair.');
    yield* this.reach({ x: 2.4, z: -10 }, 1.8, 'Subir ao andar de cima');
    this.foe('runner', -3, -10, true); this.foe('spitter', 0, -17); this.foe('runner', 3, -18);
    yield* this.breach(1, -2.75, -14.4, 'Abrir a segunda parede');
    yield* this.reach({ x: 0.6, z: -21.4 }, 1.7, 'Chegar à claraboia');
    this.foe('runner', -3, -16, true); this.foe('runner', 3, -16, true);
    yield () => this.alive() === 0;
    this.say(T, 'Quem tranca portas deste lado conhece as casas melhor do que eu.');
    yield* this.use({ x: 0.6, z: -21.8 }, 'Subir pela claraboia', { r: 1.6, hold: 1.2 });
    this.cut('feixe');
  }
}
