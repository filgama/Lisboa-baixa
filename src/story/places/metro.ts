/** Estação Baixa-Chiado: abóbada de azulejo branco, escadas que não acabam e saídas soldadas. */
import { have, lay, stand } from './objetos';
import * as THREE from 'three';
import type { Mark } from '../core';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';
import { storyAudio } from '../audio';
import { carriage } from './comboio';
import { rubble } from './props';
import { wreck } from './painel';
import { papers, pipe } from './vestir';

const TOP = 9;
/** sujidade e tinta de graffiti nas chapas do comboio */
const grimeMap = () => drawn(1024, 96, (g, w, h) => {
  const R = seeded(77); for (let i = 0; i < 190; i++) { const x = R() * w, l = 20 + R() * 70, q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, `rgba(30,26,16,${0.15 + R() * 0.4})`); q.addColorStop(1, 'rgba(30,26,16,0)'); g.fillStyle = q; g.fillRect(x, 0, 1 + R() * 7, l); }
  const b = g.createLinearGradient(0, h, 0, h * 0.4); b.addColorStop(0, 'rgba(34,32,20,.85)'); b.addColorStop(1, 'rgba(34,32,20,0)'); g.fillStyle = b; g.fillRect(0, 0, w, h);
});
const rounded2 = (w: number, h: number) => { const s = new THREE.Shape(), r = 0.09; s.moveTo(0, 0); s.lineTo(w - r, 0); s.quadraticCurveTo(w, 0, w, r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(0, h); s.closePath(); return s; };
/** pedaço de placa de teto falso, partido com bordos esfarelados */
const tile = (R: () => number): THREE.BufferGeometry => { const s = new THREE.Shape(), n = 22, w = 0.13 + R() * 0.17, a0 = R() * 6; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, c = Math.cos(a), q = Math.sin(a), k = Math.min(1 / Math.max(Math.abs(c), 1e-3), 1 / Math.max(Math.abs(q), 1e-3), 1.05 + 0.3 * Math.sin(a * 2 + a0)) * w * (0.93 + R() * 0.12); s[i ? 'lineTo' : 'moveTo'](c * k, q * k); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 }).rotateX(-Math.PI / 2); };
/** cartaz impresso: colinas e casario em planos, à maneira dos antigos, riscado e rasgado a um canto */
const poster = (seed: number, title: string, sub: string, a: string, b: string, W = 384, H = 576) => drawn(W, H, (g, w, h) => {
  const R = seeded(seed), q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h);
  // colinas e casario em planos, à maneira dos cartazes antigos
  for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(${20 + k * 8},${26 + k * 6},${30},${0.28 + k * 0.17})`; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 24) { const y = h * 0.43 + k * h * 0.108 - Math.sin(x * 0.012 + k * 1.7) * 44; g.lineTo(x, y); if (k > 0) { g.lineTo(x, y - 14 - R() * 26); g.lineTo(x + 12, y - 26 - R() * 22); g.lineTo(x + 24, y - 12); } } g.lineTo(w, h); g.fill(); }
  g.fillStyle = '#efe6cf'; g.font = '700 46px Georgia, serif'; g.textAlign = 'center'; title.split('|').forEach((t, i) => g.fillText(t, w / 2, 74 + i * 50)); g.font = '400 21px Georgia, serif'; g.fillText(sub, w / 2, h - 34);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(26,24,18,${R() * 0.14})`; g.fillRect(R() * w, R() * h, 2 + R() * 9, 20 + R() * 170); }
  g.fillStyle = 'rgba(196,190,172,.9)'; g.beginPath(); g.moveTo(w, h); g.lineTo(w - 70 - R() * 90, h); g.lineTo(w - 40, h - 60); g.lineTo(w, h - 130 - R() * 70); g.fill();
});
export class Metro extends Place {
  spawn = { x: -3, z: 42.5, yaw: Math.PI };
  private lights: Array<{ m: THREE.MeshStandardMaterial; z: number }> = [];
  private off = -999;
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['pistol', 'axe', 'shotgun', 'rifle'];
    this.fog = ['#0e1614', 0.026];
    this.ambient = 0.26;
    this.view = { arm: 1.9, height: 1.62, shoulder: 0.52, fov: 60, ceiling: 3.4 };
    this.water = 0.06;
    this.waterIn = (_x, z) => z < 21;
    // átrio de cima (z 38..46, y=9), escadas (z 38..21), cais (z 21..-34)
    this.box('marmore', -3, TOP - 0.2, 42.4, 9, 0.2, 9); this.wall('azulejoBranco', -7.5, 47, 1.5, 47, TOP, 3.4, 0.3);
    for (const x of [-7.5, 1.5]) { this.seg(x, 47, x, 21); this.box('azulejoBranco', x, 0, 34, 0.3, TOP + 3.4, 26); }
    this.box('azulejoBranco', -3, TOP + 3.3, 42.5, 9, 0.2, 9);
    // teto inclinado das escadas
    this.add('azulejoBranco', new THREE.BoxGeometry(9, 0.2, 20.4).rotateX(-0.4869).translate(-3, 7.95, 29.4));
    // escadas rolantes: degraus estriados com focinho amarelo, saia de inox em painéis, vidro e corrimão de borracha
    { const inox = this.paint('#9ba19c', 0.36, 0.22, 'metal'), comb = this.paint('#33383a', 0.55, 0.3, 'metal'), nose = this.paint('#c9a21c', 0.6), glass = new THREE.MeshStandardMaterial({ color: '#8fb0a8', roughness: 0.07, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }), run = 17, tilt = Math.atan2(TOP, run), L = Math.hypot(TOP, run), n = 45;
      const along = (g: THREE.BufferGeometry, X: number, up: number) => g.rotateX(-tilt).translate(X, TOP / 2 + up, 29.5);
      for (const x of [-5.3, -0.7]) {
        for (let i = 0; i < n; i++) { const y = TOP * (1 - (i + 1) / n) + 0.02, z = 21 + run * (1 - (i + 0.5) / n); this.box(comb, x, y - 0.2, z, 1.44, 0.2, run / n + 0.01); for (let k = 0; k < 18; k++) this.box(inox, x - 0.67 + k * 0.079, y, z, 0.022, 0.012, run / n - 0.02); this.box(nose, x, y + 0.001, z - run / n / 2 + 0.016, 1.42, 0.012, 0.028); }
        for (const s of [-1, 1]) { const X = x + s * 0.9;
          this.add(inox, along(new THREE.BoxGeometry(0.24, 0.62, L + 0.5), X, 0.06)); this.add(comb, along(new THREE.BoxGeometry(0.02, 0.05, L), X - s * 0.13, 0.17)); this.add(this.glow('#cfe3d6', 0.55), along(new THREE.BoxGeometry(0.006, 0.02, L), X - s * 0.124, 0.27), null, this.world, false);
          for (let i = 0; i <= 9; i++) this.add(comb, along(new THREE.BoxGeometry(0.246, 0.626, 0.008).translate(0, 0, (i / 9 - 0.5) * L), X, 0.06));
          this.add(glass, along(new THREE.PlaneGeometry(L, 0.62).rotateY(Math.PI / 2), X, 0.68), null, this.world, false); for (let i = 0; i < 9; i++) this.add(inox, along(new THREE.BoxGeometry(0.016, 0.62, 0.02).translate(0, 0, (i / 8 - 0.5) * L), X, 0.68));
          this.add(inox, along(new THREE.BoxGeometry(0.07, 0.04, L + 0.4), X, 1)); const q = new THREE.CapsuleGeometry(0.045, L + 0.5, 6, 12).rotateX(Math.PI / 2).scale(1, 0.62, 1); this.add(this.rubber, along(q, X, 1.045));
          this.block(X, 29.6, 0.26, 18.2);
        }
      } }
    this.stairs('marmore', -3, 38, -3, 21, TOP, 0, 2.4);
    // água a descer os degraus
    const fall = this.mesh(new THREE.PlaneGeometry(2.3, 19.4).rotateX(-Math.PI / 2 - 0.4869).translate(-3, TOP / 2 + 0.16, 29.5), new THREE.MeshStandardMaterial({ color: '#9fc0b8', roughness: 0.08, transparent: true, opacity: 0.32, map: drawn(128, 512, (g, w, h) => { const R = seeded(4); g.fillStyle = '#6f8f88'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(235,250,245,${R() * 0.7})`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 20 + R() * 60); } }) }));
    this.tick((dt) => { const m = (fall.material as THREE.MeshStandardMaterial).map; if (m) { m.wrapS = m.wrapT = THREE.RepeatWrapping; m.offset.y += dt * 0.9; } });
    // cais: abóbada única, linha a nascente
    this.box('marmore', -3, -0.2, -7, 9, 0.2, 56); this.box('tacto', 1.3, 0, -7, 0.5, 0.012, 56, 0, '#d8b93a');
    this.box('betao', 5, -1.5, -7, 7, 0.4, 56); this.box('betao', 1.6, -1.4, -7, 0.2, 1.4, 56);
    for (const x of [3.6, 5.1]) this.box('ferro', x, -1.1, -7, 0.08, 0.14, 56, 0, '#9a8f80');
    this.vault('azulejoBranco', 0.5, 2.1, -7, 8.1, 56, 0, null, 0.52);
    for (const x of [-7.55, 8.55]) this.box('azulejoBranco', x, -1.4, -7, 0.3, 3.7, 56);
    this.wall('azulejoBranco', -7.6, 21, 9, 21, 0, 6.5, 0.3, [[0.2, 8.7, 4.3]]);
    this.wall('azulejoBranco', -7.6, -35, 9, -35, -1.4, 8, 0.3);
    this.seg(-7.4, 21, -7.4, -35); this.seg(1.5, 21, 1.5, -8.4); this.seg(1.5, -11.6, 1.5, -35); 
    this.hall();
    this.train();
    // painéis de luz, bancos, publicidade parada
    for (let i = 0; i < 9; i++) { const z = 17 - i * 6, m = this.glow('#dcebe2', i % 4 === 2 ? 0 : 1.6); this.box(m, -3, 5.55, z, 0.3, 0.06, 2.4, 0, null); if (i % 4 !== 2) this.lights.push({ m, z }); }
    for (let i = 0; i < 6; i++) { const m = this.glow('#dcebe2', 1.6); this.box(m, -7.3, 2.1 + i * 1.5, 23 + i * 2.8, 0.05, 0.12, 1.4); this.lights.push({ m, z: 23 + i * 2.8 }); }
    // publicidade em caixa de luz, já sem corrente, com vidro e moldura de inox
    const frame = this.paint('#7f8685', 0.38, 0.3), pane = new THREE.MeshStandardMaterial({ color: '#9fb4b0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.1, depthWrite: false });
    for (const [i, [t, u, a, b]] of ([['VERÃO|EM LISBOA', 'Terraços até às duas', '#c98a4a', '#5a4a3a'], ['SARDINHA|DE LATA', 'Há coisas que duram', '#8a3a30', '#2a1c1c'], ['NOVO PASSE', 'Vá mais longe por menos', '#3a6a88', '#182630'], ['FADO|À QUINTA', 'Reserve a sua mesa', '#5a3f62', '#1c1622']] as const).entries()) {
      const z = 10 - i * 11.5; this.box(this.paint('#141819', 0.4), -7.38, 0.74, z, 0.1, 1.92, 2.72);
      for (const e of [-1, 1]) { this.box(frame, -7.31, 0.7, z + e * 1.36, 0.1, 2, 0.07); this.box(frame, -7.31, e < 0 ? 0.7 : 2.64, z, 0.1, 0.06, 2.72); }
      this.decal(poster(i + 11, t, u, a, b, 768, 540), -7.315, 1.7, z, 2.62, 1.84, Math.PI / 2, i === 2 ? 0.55 : 0); this.add(pane, new THREE.PlaneGeometry(2.62, 1.84).rotateY(Math.PI / 2).translate(-7.285, 1.7, z), null, this.world, false);
      if (i === 2) this.lamp(-6.4, 1.8, z, '#8fc0d8', 5, 5);
    }
    for (let i = 0; i < 4; i++) { const z = 4 - i * 11.5; if (have('bancoRua')) stand(this, 'bancoRua', -6.85, z, Math.PI / 2, 2.4, 0.6); else this.solid('marmore', -6.7, 0, z, 0.6, 0.45, 2.2); }
    for (const z of [-2, -13.6, -25]) lay(this, ['lixoLata', -7.05, 0, z, Math.PI / 2]); for (const [x, y, z, r] of [[-7.2, 3.1, 19, 2.2], [-7.2, 3.1, -33, 0.9], [1.1, TOP + 2.8, 46.4, -2.6]] as const) lay(this, ['camara', x, y, z, r]);
    lay(this, ['malaA', -5.9, 0, -7.4, 2.2], ['malaB', -6.3, 0, -20.4, 0.6], ['botas', -4.8, 0, 8.8, 1], ['caixaMed', -5.7, 0, -13.1, 0.3]);
    stand(this, 'maquina', -6.95, 15.2, Math.PI / 2, 0.95, 0.8); stand(this, 'maquina', -6.95, -26.2, Math.PI / 2, 0.95, 0.8);
    lay(this, ['mangueira', -7.38, 0.75, 12.9, Math.PI / 2], ['extintor', -7.25, 0, 12.2, Math.PI / 2], ['mangueira', -7.38, 0.75, -17.6, Math.PI / 2], ['quadro', -7.4, 1.3, -23.4, Math.PI / 2, 1.5], ['mala', -6.2, 0, 2.4, 1.3], ['mala', -5.8, 0.135, 1.9, 0.4, 1, 1.45], ['sacoPapel', -6.7, 0.45, 4.6, 1], ['cadeiraRodas', -5.6, 0, -11.8, 1.1], ['mascaras', -5.1, 0, -10.9, 1], ['ligadura', -5.3, 0, -12.7, 0], ['bolsa', -6.6, 0.45, -8, 0.4, 1.6], ['triciclo', -1.4, 0.27, -20, 0.7, 1, 1.45], ['mala', -6.4, 0, -19.4, 1.8]);
    lay(this, ['extintor', -7.15, TOP, 39.3, Math.PI / 2], ['mala', 0.6, TOP, 45.6, -2], ['sacoPapel', 0.2, TOP + 0.085, 45, 1, 1, 1.5], ['cone', -5.2, TOP, 38.9, 0], ['cone', -6.4, TOP + 0.17, 39.4, 1, 1, 1.5], ['mascaras', -2.4, TOP, 43.8, 1]);
    this.sign('BAIXA-CHIADO', -7.25, 2.95, 4.2, 3.4, 0.5, Math.PI / 2, '#f0efe6', '#1b2220', 0.35);
    this.sign('SAÍDA  CHIADO  ↑', -3, 3.7, -33.9, 3.6, 0.5, 0, '#14181a', '#f0d060', 0.5); this.sign('SAÍDA  BAIXA  ↑', -3, 3.9, 20.7, 3.6, 0.5, Math.PI, '#14181a', '#f0d060', 0.5);
    // saída do Chiado soldada
    const doors = this.ctx.save.doors;
    for (const s of [-1, 1]) this.box('ferro', -3 + s * 0.98, 0, -34.75, 1.92, 2.7, 0.12, 0, '#8d9490');
    this.box(this.glow('#6a2410', 0.35), -3, 0, -34.66, 0.05, 2.7, 0.03); for (const s of [-1, 1]) this.box('lioz', -3 + s * 2.15, 0, -34.72, 0.36, 3.05, 0.3); this.box('lioz', -3, 2.7, -34.72, 4.66, 0.35, 0.3);
    this.chalk(doors.chiado ?? 'traco', -3.9, 1.55, -34.6, 0, 0.8);
    // porta de serviço, com a marca que Inês lá deixou
    this.box('ferro', -7.32, 0, -22, 0.1, 2.2, 1.1, 0, '#6d7a74'); this.sign('SERVIÇO', -7.25, 2.4, -22, 0.9, 0.22, Math.PI / 2, '#14181a', '#e8e6da');
    this.chalk(doors.servico ?? 'traco', -7.24, 1.45, -22, Math.PI / 2, 0.62);
    wreck(this, -7.24, 1.75, -28.4, Math.PI / 2, 2, 2.2);
    this.chalk('seta', -7.24, 1.7, 17, Math.PI / 2, 0.7);
    rubble(this, -6, 0, -31, 0.9, 14, 'azulejoBranco'); this.growth(-7, 0, -13, 0.8, 26, 4); this.growth(0.9, 0, 12, 0.5, 14, 9);
    this.clock(-3, 4.6, 14, 0, 0.42, true); this.clock(-3, 4.6, 13.95, Math.PI, 0.42, true);
    this.sea(-3, -7, 9, 56, { mirror: true, colour: '#0f1a17' });
    this.sea(5.2, -7, 7, 56, { colour: '#13201d', opacity: 0.94 });
    const L = [this.lamp(-3, 4.8, 12, '#d8ece2', 26, 22), this.lamp(-3, 4.8, -14, '#d8ece2', 22, 22), this.lamp(-3, TOP + 1.7, 41.6, '#c8dcd4', 9, 13), this.lamp(-3, 7.2, 27.5, '#cfe3da', 20, 17)], base = L.map((l) => l.intensity);
    this.hemi('#9ab0a8', '#1a221f', 0.42);
    const hemi = this.root.children[this.root.children.length - 1] as THREE.HemisphereLight;
    // as luzes apagam-se em fila, de cima para baixo
    this.tick((dt, t) => { if (this.off > -900) this.off -= dt * 11; const o = this.off > -900 ? this.off : 999; for (const q of this.lights) q.m.emissiveIntensity = q.z > o ? 0 : 1.6 * (Math.sin(t * 13 + q.z) > -0.93 ? 1 : 0.2); L.forEach((l, i) => { l.intensity = [12, -14, 41, 28][i] > o ? 0 : base[i]; }); hemi.intensity = o < -20 ? Math.max(0.05, hemi.intensity - dt * 0.4) : 0.42; });
  }
  /** átrio de cima: canais de acesso, máquinas, sinalética e luminárias */
  private hall(): void {
    const Y = TOP, steel = this.paint('#7f8685', 0.38, 0.3), dark = this.paint('#15191a', 0.35, 0.3), red = this.paint('#7d2a22', 0.45);
    // canais: corpos de inox com portas de vidro partidas
    for (const [i, x] of [-6.6, -5.1, -3.75, -2.25, -0.9, 0.6].entries()) {
      // corpo de inox com topo inclinado, painéis laterais, leitor de cartões e folhas de vidro
      const q = new THREE.Shape(); q.moveTo(-0.74, 0.08); q.lineTo(0.74, 0.08); q.lineTo(0.74, 0.84); q.quadraticCurveTo(0.74, 0.92, 0.66, 0.94); q.lineTo(0.3, 1.02); q.lineTo(-0.3, 1.02); q.lineTo(-0.66, 0.94); q.quadraticCurveTo(-0.74, 0.92, -0.74, 0.84); q.closePath();
      this.add(steel, new THREE.ExtrudeGeometry(q, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 8 }).translate(0, 0, -0.1).rotateY(-Math.PI / 2).translate(x, Y, 40.7)); this.block(x, 40.7, 0.28, 1.5);
      this.box(dark, x, Y, 40.7, 0.22, 0.08, 1.44); this.box(dark, x, Y + 1.052, 40.7, 0.17, 0.012, 0.58);
      for (const s of [-1, 1]) { for (const z of [-0.36, 0.36]) { this.box(dark, x + s * 0.131, Y + 0.2, 40.7 + z, 0.004, 0.6, 0.62); this.box(steel, x + s * 0.134, Y + 0.21, 40.7 + z, 0.004, 0.58, 0.6); } this.box(red, x + s * 0.137, Y + 0.66, 40.7, 0.003, 0.05, 1.36);
        this.add(dark, new THREE.CylinderGeometry(0.06, 0.06, 0.01, 22).rotateX(1.35 * s).translate(x, Y + 0.985, 40.7 + s * 0.5)); this.box(red, x, Y + 0.24, 40.7 + s * 0.768, 0.15, 0.42, 0.006); this.box(this.glow(i === 2 ? '#c8371e' : '#12301f', i === 2 ? 2.2 : 0.2), x, Y + 0.74, 40.7 + s * 0.77, 0.09, 0.055, 0.006); }
      if (i !== 1 && i !== 4 && i < 5) { const gl = new THREE.MeshStandardMaterial({ color: '#7fa39a', roughness: 0.08, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }), pan = rounded2(0.36, 0.72); this.add(gl, new THREE.ExtrudeGeometry(pan, { depth: 0.012, bevelEnabled: false }).rotateY(i === 3 ? -0.9 : -1.35).translate(x + 0.15, Y + 0.32, 40.72), null, this.world, false); }
    }
    // máquinas de bilhetes, uma arrombada
    for (const [i, z] of [42.6, 43.9].entries()) { this.solid(steel, 1.12, Y, z, 0.55, 1.95, 1.05); this.box(red, 0.835, Y + 1.62, z, 0.012, 0.28, 1); this.box(i ? this.glow('#28454a', 0.5) : dark, 0.835, Y + 1.02, z - 0.12, 0.012, 0.4, 0.56); this.box(dark, 0.83, Y + 0.42, z, 0.02, 0.22, 0.42); }
    this.sign('BILHETES', 0.82, Y + 1.76, 43.25, 0.9, 0.18, Math.PI / 2 * -1, '#7d2a22', '#efe9da', 0.2);
    // painel suspenso e diagrama da linha
    this.box(dark, -3, Y + 2.42, 39.1, 5.6, 0.52, 0.12); for (const x of [-5.4, -0.6]) this.bar(steel, [x, Y + 2.94, 39.1], [x, Y + 3.3, 39.1], 0.02);
    this.decal(drawn(1024, 96, (g, w, h) => { g.fillStyle = '#12171a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f7a4c'; g.beginPath(); g.arc(60, 48, 26, 0, 7); g.fill(); g.fillStyle = '#2a5fa0'; g.beginPath(); g.arc(128, 48, 26, 0, 7); g.fill(); g.fillStyle = '#e9e6da'; g.font = '600 44px Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('BAIXA-CHIADO', 180, 51); g.font = '400 30px Arial, sans-serif'; g.fillText('Cais   Linhas Verde e Azul  ↓', 560, 51); }), -3, Y + 2.68, 39.17, 5.4, 0.48, 0, 0.28);
    // luminárias corridas, com tubos mortos
    for (const x of [-5.4, -0.6]) for (const z of [39.4, 42.4, 45.4]) { const on = !(x < -3 && z > 41); this.box(steel, x, Y + 3.19, z, 0.34, 0.08, 1.7); this.box(this.glow(on ? '#dcebe2' : '#2a2f2c', on ? 1.5 : 0), x, Y + 3.165, z, 0.2, 0.03, 1.55); }
    // paredes: cartazes em caixa de luz, um deles ainda aceso, e o diagrama da rede
    const frames: Array<[number, number, number, string, string, string, string, number]> = [[-7.31, 41, 1, 'O TEJO|É DE TODOS', 'Travessias todos os dias', '#c98a4a', '#5a4a3a', 0], [-7.31, 43, 1, 'FADO|EM ALFAMA', 'Entrada livre às quintas', '#7a2f2a', '#241a1c', 0], [1.31, 40.4, -1, 'LISBOA|À NOITE', 'Museus abertos até às duas', '#3a6a78', '#1a2c34', 0.9]];
    for (const [i, [x, z, s, t, u, a, b, on]] of frames.entries()) {
      for (const e of [-1, 1]) { this.box(steel, x + s * 0.03, Y + 0.72, z + e * 0.63, 0.08, 1.86, 0.06); this.box(steel, x + s * 0.03, Y + (e < 0 ? 0.7 : 2.54), z, 0.08, 0.05, 1.3); }
      this.decal(poster(i + 3, t, u, a, b), x + s * 0.045, Y + 1.63, z, 1.2, 1.8, (s * Math.PI) / 2, on);
      if (on) this.lamp(x + s * 0.7, Y + 1.6, z, '#9fd0dc', 5, 5);
    }
    // teto falso caído: placas no chão, cabos à mostra e um buraco escuro
    { const R = seeded(31), slab = this.paint('#5f625b', 0.95); this.box(this.paint('#0a0c0c', 1), -4.7, Y + 3.285, 41.2, 1.9, 0.02, 1.5);
      for (let i = 0; i < 16; i++) { const g = tile(R).rotateX((R() - 0.5) * 0.34).rotateY(R() * 3).translate(-4.6 + (R() - 0.5) * 2.2, Y + 0.03 + R() * 0.05, 41.8 + (R() - 0.5) * 1.6); this.add(slab, g); }
      for (let i = 0; i < 5; i++) { const x = -5.4 + i * 0.34, z = 40.8 + R() * 0.9, l = 0.5 + R() * 1; this.add(this.rubber, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[x, Y + 3.3, z], [x + (R() - 0.5) * 0.3, Y + 3.2 - l * 0.6, z + 0.1], [x + (R() - 0.5) * 0.5, Y + 3.2 - l, z + (R() - 0.5) * 0.4]].map((q) => new THREE.Vector3(...(q as [number, number, number])))), 16, 0.011, 6)); } }
    // o fungo já desceu pela escada
    this.growth(1.33, Y + 2.3, 45.4, 0.7, 30, 9, [-1, 0]); this.growth(-7.33, Y + 0.7, 39.6, 0.6, 26, 12, [1, 0]); this.growth(1.2, Y, 46.6, 0.5, 18, 3);
    // rodapé, bancada de vigilante e lixo
    for (const x of [-7.33, 1.33]) this.box('marmore', x, Y, 42.5, 0.05, 0.16, 9, 0, '#4d524e');
    this.solid(steel, -6.75, Y, 44.6, 0.8, 1.05, 1.7); this.box(this.paint('#1b2c2c', 0.08, 0.2), -6.75, Y + 1.05, 44.6, 0.76, 0.85, 1.66); this.box(steel, -6.75, Y + 1.9, 44.6, 0.86, 0.08, 1.76);
    papers(this, -3, Y, 42.5, 7, 7, 22, 5); papers(this, -4, 0, -4, 5, 40, 24, 8);
    this.tape([-7.3, Y + 1.05, 38.7], [-4.7, Y + 0.9, 38.5]);
    // saias de inox das escadas: os corrimões deixavam de ser tábuas pretas
    for (const x of [-5.3, -0.7]) for (const s of [-1, 1]) { const X = x + s * 0.98; this.box(steel, X, Y, 38.75, 0.18, 0.9, 1.1); this.add(this.rubber, new THREE.CylinderGeometry(0.47, 0.47, 0.09, 22, 1, false, 0, Math.PI).rotateZ(-Math.PI / 2).rotateX(-Math.PI / 2).translate(X, Y + 0.53, 39.28)); this.box(this.glow('#cfe3d6', 0.7), X - s * 0.095, Y + 0.12, 38.75, 0.008, 0.03, 1.06); }
    // calhas de cabos e tubagem ao longo do cais
    for (const y of [3.3, 3.42]) this.bar(this.rubber, [-7.3, y, 20.8], [-7.3, y, -34.8], 0.028); pipe(this, [[8.3, 2.5, 20.6], [8.3, 2.5, -34.6]], 0.07, '#7a2f26');
  }
  private readonly rubber = this.paint('#15181a', 0.7);
  private train(): void {
    const X = 4.45;
    for (let k = 0; k < 2; k++) {
      const z = -2.5 - k * 17;
      carriage(this, X, z, k === 0 ? [0] : [2], k ? 0.12 : 1.1, k ? 'SEM SERVIÇO' : 'CAIS DO SODRÉ');
      this.decal(grimeMap(), X - 1.42, 0.55, z, 16.2, 1.25, -Math.PI / 2);
    }
    // interior da carruagem aberta, a terceira via
    this.seg(1.5, -8.4, 3.2, -8.4); this.seg(1.5, -11.6, 3.2, -11.6); this.seg(3.2, -8.4, 3.2, -1); this.seg(3.2, -11.6, 3.2, -12); this.seg(5.4, -12, 5.4, -1); this.seg(3.2, -1, 5.4, -1); this.seg(3.2, -12, 5.4, -12);
    this.box('ferro', 2.35, -0.12, -9.6, 1.8, 0.1, 2.4, 0, '#8d9490');
    this.box('ferro', 4.5, 0.03, -2.6, 1.1, 0.05, 1.1, 0, '#3a403d'); this.box(this.glow('#d8a24a', 0.9), 4.5, 0.085, -2.6, 0.9, 0.01, 0.9);
    this.lamp(4.5, 2, -6, '#ffb861', 5, 8);
  }
  floor(_x: number, z: number): number { return z >= 38 ? TOP : z <= 21 ? 0 : (TOP * (z - 21)) / 17; }
  /** o azulejo devolve tudo: um tiro ouve-se na estação inteira */
  onShot(): void { this.host.alert(this.player.x, this.player.z, 60); }
  protected *play(): Script {
    const T = 'TOMÁS', d = this.ctx.save.doors;
    this.host.arm(['pistol', 'axe', 'shotgun', 'rifle'], { pistol: [7, 14], shotgun: [4, 4], rifle: [3, 5] });
    yield* this.film({ from: [-3, TOP + 2.2, 40.5], to: [-3, TOP + 1.7, 38.5], look: [-3, 1, 14], time: 5.5, fov: 50 });
    this.say(T, 'Por baixo chega-se ao Chiado. É o caminho mais curto para o Carmo.');
    this.spawnPickup('m1', 'ammo_shotgun', 'cartuchos', -5.6, 7.6); this.spawnPickup('m2', 'medkit', 'estojo médico', -1, -25); this.spawnPickup('m3', 'ammo_pistol', 'balas de pistola', -5.8, -17);
    this.foe('clicker', -5, 6); this.foe('clicker', -1, -8); this.foe('runner', -4, -20);
    yield* this.reach({ x: -3, z: 18.4 }, 2.2, 'Descer ao cais');
    this.say(T, 'Gritadores. São cegos. Devagar e sem barulho.');
    yield* this.use({ x: -3, z: -33.2 }, 'Forçar a saída do Chiado', { r: 1.9, hold: 1.2, goal: 'Chegar à saída do Chiado' });
    storyAudio.clank(1.2); this.host.alert(-3, -33, 14);
    this.say(T, `Soldada de alto a baixo. ${note(d.chiado)}`);
    yield* this.use({ x: -6.5, z: -22 }, 'Tentar a porta de serviço', { r: 1.6, hold: 0.8, goal: 'Procurar outra saída' });
    storyAudio.clank(0.8);
    this.say(T, `Também esta. ${note(d.servico)}`);
    this.foe('clicker', -3, 8, true); this.foe('runner', -5, 14, true); this.foe('runner', -1, 2, true);
    yield 1;
    this.off = 44;
    this.say(T, 'As luzes. Está a apagar-se tudo.');
    yield* this.use({ x: 4.45, z: -3.9 }, 'Abrir o alçapão da carruagem', { r: 1.6, hold: 1.8, goal: 'A carruagem de portas abertas. Só resta descer' });
    storyAudio.clank();
    this.host.lantern(false);
    this.cut('escuro');
  }
}
const note = (m?: Mark): string => (m ? `E um sinal a giz. ${{ traco: 'Dois traços: trancado', seta: 'Seta partida: não sigas', onda: 'A onda: vai inundar', circulo: 'O círculo: há carga' }[m]}.` : 'E dois traços a giz.');
