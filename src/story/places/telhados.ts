/** Telhados da Baixa: águas de telha, paredes corta-fogo e tábuas entre prédios, com a rua lá em baixo. */
import { lay } from './objetos';
import * as THREE from 'three';
import { braziers } from './lume';
import { nightSky, quarter, rain, type Box } from '../city';
import { ridge, tiles } from './telha';
import { Place, seeded, type Foe, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { crate } from './props';
import { lantern, linen, papers, pipe, sash } from './vestir';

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
    this.fog = ['#22302d', 0.012];
    this.far = 600;
    this.ambient = 0.35;
    this.view = { arm: 2.3, height: 1.68, shoulder: 0.6, fov: 60, ceiling: 9 };
    for (const [i, [x, z, w, d, y]] of ROOFS.entries()) {
      // caleira de lajes a meio, águas de telha dos dois lados
      this.box('betao', x, y - 0.7, z, w - 0.1, 0.7, d + 0.1, 0, '#8a8478');
      // duas fiadas de telha a rematar os topos, por baixo da laje
      for (const s of [-1, 1]) if (!(i === 0 && s > 0)) tiles(this, x, y - 0.17, z + s * (d / 2 - 0.35), s > 0 ? -Math.PI / 2 : Math.PI / 2, 0.24, 1.1, w + 0.3, i * 9 + s + 70, 0.02);
      this.roofKit(x, y, z, w, d, i);
      for (const s of [-1, 1]) {
        // água de telha até à cimalha, com murete e cumeeira do lado do terraço
        const top = w / 2 - 3.25; tiles(this, x + s * top, y + 1.26, z, s > 0 ? 0 : Math.PI, 0.36, 3.86, d, i * 5 + s + 9); ridge(this, x + s * top, y + 1.28, z, Math.PI / 2, d, i + 3);
        this.box('estuque', x + s * (top + 0.06), y, z, 0.16, 1.26, d, 0, '#a59a80'); this.box('lioz', x + s * (top + 0.03), y, z, 0.24, 0.12, d, 0, '#8d8776');
        this.seg(x + s * (w / 2 - 3.2), z - d / 2, x + s * (w / 2 - 3.2), z + d / 2);
      }
      // mansarda e chaminés
      const s = i % 2 ? 1 : -1, mx = x + s * (w / 2 - 1.8);
      this.box('estuque', mx, y, z + 2, 1.9, 2.1, 1.8, 0, '#b3a88e', undefined, [y, y + 2.1]); for (const q of [-1, 1]) tiles(this, mx, y + 2.72, z + 2, q > 0 ? 0 : Math.PI, 0.5, 1.4, 2.3, i * 3 + q + 20, 0); ridge(this, mx, y + 2.74, z + 2, Math.PI / 2, 2.3, i); { const e = new THREE.Shape(); e.moveTo(-0.95, 0); e.lineTo(0.95, 0); e.lineTo(0, 0.55); this.add('estuque', new THREE.ExtrudeGeometry(e, { depth: 1.8, bevelEnabled: false }).translate(mx, y + 2.1, z + 1.1), '#b3a88e'); } sash(this, mx - s * 0.955, y + 0.55, z + 2, -s * Math.PI / 2, 0.85, 1.15, { board: i === 1 ? 2 : 0 });
      for (const k of [-3.6, -4.6]) { this.box('estuque', mx, y + 0.4, z + k, 0.6, 2.3, 0.5, 0, '#a89d84', undefined, [y, y + 2.7]); this.box('lioz', mx, y + 2.62, z + k, 0.72, 0.09, 0.62, 0, '#8d8776'); this.cyl('tijolo', mx, y + 2.7, z + k, 0.13, 0.35, null, 10); }
      // antena e depósito
      this.bar('ferro', [x - s * (w / 2 - 1.6), y + 0.6, z - 3], [x - s * (w / 2 - 1.6), y + 4.2, z - 3], 0.025, '#aab0ac'); for (let k = 0; k < 6; k++) this.bar('ferro', [x - s * (w / 2 - 1.6) - 0.7 + k * 0.08, y + 4 - k * 0.12, z - 3], [x - s * (w / 2 - 1.6) + 0.7 - k * 0.08, y + 4 - k * 0.12, z - 3], 0.012, '#aab0ac');
    }
    // corta-fogos: sobem acima do telhado, com passagem
    this.firewall(-1, -10.4, 13, 0.7, [[4.85, 1.7, 9]]); this.firewall(1, -26.9, 12, 0, [[5.15, 1.7, 9]]);
    // tábuas entre prédios
    for (const [x, a, b] of PLANKS) { for (const k of [-0.36, 0, 0.36]) this.box('madeira', x + k, this.plank(x, (a + b) / 2) - 0.06, (a + b) / 2, 0.33, 0.06, Math.abs(b - a) + 1, 0, '#b08a5c'); for (const s of [-1, 1]) { this.seg(x + s * 0.62, a, x + s * 0.62, b); this.seg(x + s * 0.62, a, x + s * 5.5, a); this.seg(x + s * 0.62, b, x + s * 5.5, b); } }
    this.seg(-7, 6.4, 7, 6.4); this.seg(-7, -39.4, 7, -39.4);
    // estendal, pombal, painéis partidos
    linen(this, [-4.4, 2.35, -4.6], [2.9, 2.2, -5.2], [[0.1, 1.05, 1.35, '#8f8d80'], [0.29, 0.62, 0.8, '#566c74'], [0.45, 1.25, 1.5, '#a39d8a'], [0.68, 0.5, 0.95, '#6d3f31'], [0.86, 0.9, 1.2, '#7d7f74']]);
    for (const [x, z] of [[-4.4, -4.6], [2.9, -5.2]]) this.bar('ferro', [x, 0, z], [x, 2.5, z], 0.03, '#7c807a');
    this.gate('roupa', null);
    this.solid('madeira', 1.4, 0.7, -14.4, 1, 1.3, 0.9, 0, '#8f9a88'); for (const q of [-1, 1]) tiles(this, 1.4, 2.3, -14.4, q > 0 ? 0 : Math.PI, 0.42, 0.78, 1.2, q + 60, 0);
    for (const k of [0, 1]) { const g = new THREE.BoxGeometry(1.5, 0.05, 1).rotateX(-0.5).translate(-4.4, 1.9, -14 - k * 1.3); this.add(this.paint('#121c30', 0.12, 0.4), g); }
    // lume de quem subiu para fugir à água: abrigo de lona, caldeiro, garrafões, cadeira
    braziers(this, [[1.2, 0, -5.9], [3.3, 0.7, -19.2], [-3.4, 0, -36.6]], 40, 15);
    { const tarp = new THREE.PlaneGeometry(3, 2.6, 18, 14), q = tarp.attributes.position; for (let i = 0; i < q.count; i++) { const a = q.getX(i) / 1.5, b = q.getY(i) / 1.3; q.setZ(i, -0.22 * (1 - a * a) * (1 - b * b) + Math.sin(a * 7 + b * 3) * 0.02 + Math.sin(b * 9) * 0.015); } tarp.computeVertexNormals();
      const m = this.paint('#3c5a78', 0.55); this.add(m, tarp.rotateX(-Math.PI / 2).rotateZ(-0.32).translate(-4.9, 2.5, -19.8)); for (const [x, z] of [[-6.3, -21], [-6.3, -18.6], [-3.5, -21], [-3.5, -18.6]]) this.bar('madeira', [x, 0.7, z], [x, x < -5 ? 2.98 : 2.02, z], 0.035, '#7d6648');
      this.box('pano', -5, 0.7, -20, 1.9, 0.12, 0.8, 0.1, '#6d7466'); this.box('pano', -5.6, 0.82, -20, 0.5, 0.1, 0.6, 0.2, '#8d8a78'); for (const [x, z] of [[-3.9, -20.6], [-3.75, -20.3], [-4.05, -20.25]]) { this.cyl(this.paint('#7fa3ab', 0.15), x, 0.7, z, 0.1, 0.3, null, 18); this.cyl(this.paint('#29508a', 0.4), x, 1, z, 0.035, 0.05, null, 12); } this.block(-5, -19.8, 2.6, 2.2); }
    // vasos secos, antenas parabólicas, escada tombada
    for (const [x, y, z, r] of [[-3.1, 0, 5.4, 0.17], [-2.7, 0, 5.6, 0.12], [2.2, 0, -5.9, 0.15], [4.7, 0.7, -22.9, 0.16], [2.6, 0, -28, 0.14]]) { this.add('tijolo', new THREE.CylinderGeometry(r, r * 0.7, r * 1.7, 20).translate(x, y + r * 0.85, z), '#b5714a'); this.add('tijolo', new THREE.TorusGeometry(r, 0.018, 6, 20).rotateX(Math.PI / 2).translate(x, y + r * 1.7, z), '#b5714a'); for (let k = 0; k < 7; k++) this.bar('madeira', [x, y + r * 1.6, z], [x + Math.sin(k * 2.4) * r * 1.7, y + r * (2.6 + (k % 3) * 0.8), z + Math.cos(k * 2.4) * r * 1.7], 0.005, '#6b5a35'); }
    for (const [x, y, z, a] of [[3.6, 0.65, -4.2, 0.6], [-6.2, 1.5, -13, 2.4]]) { const d = new THREE.SphereGeometry(0.42, 28, 10, 0, 6.283, 0, 0.75).rotateX(-Math.PI / 2 - 0.5).rotateY(a); this.add(this.paint('#8b8f88', 0.6, 0.1), d.translate(x, y + 0.7, z)); { const n = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(-Math.PI / 2 - 0.5, 0, 0)).applyAxisAngle(new THREE.Vector3(0, 1, 0), a), c = new THREE.Vector3(x, y + 0.7, z).addScaledVector(n, 0.42 * Math.cos(0.75)), f = c.clone().addScaledVector(n, -0.42), rim = new THREE.TorusGeometry(0.42 * Math.sin(0.75), 0.009, 6, 36).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)).translate(c.x, c.y, c.z); this.add('ferro', rim, '#6d726c'); for (const k of [-0.7, 0, 0.7]) this.bar('ferro', [c.x + Math.cos(a) * k * 0.4, c.y - 0.26 + Math.abs(k) * 0.3, c.z - Math.sin(a) * k * 0.4], [f.x, f.y, f.z], 0.007, '#6d726c'); this.cyl('ferro', f.x, f.y - 0.05, f.z, 0.03, 0.1, '#c9c4b4'); } this.bar('ferro', [x, y, z], [x, y + 0.9, z], 0.025, '#6d726c'); }
    for (const s of [-0.17, 0.17]) this.bar('madeira', [-4 + s, 0.05, -29], [-2.6 + s, 0.05, -31.6], 0.028, '#8d7350'); for (let k = 0; k < 8; k++) this.bar('madeira', [-4.17 + k * 0.175 + 0.09, 0.06, -29.2 - k * 0.325], [-3.83 + k * 0.175 + 0.09, 0.06, -29.2 - k * 0.325], 0.016, '#8d7350');
    lay(this, ['ripas', -4.55, 0.7, -18.9, 0.3], ['vinho', -4.35, 0.7, -20.7, 0], ['caneca', -4.2, 0.7, -19.5, 1], ['panela', -4.4, 0.7, -19.35, 0.3], ['livroAberto', -5.2, 0.82, -19.8, 1.9], ['mala', -6, 0.7, -19.2, 1.2], ['banco', 0.2, 0, -6.6, 0.4], ['jerrican', 1.9, 0, -6.5, 1], ['cesto', -3.9, 0, -4.1, 0.6]);
    crate(this, -1.4, 0, 3, 0.7, 0.3); crate(this, 1.6, 0.7, -21, 0.7, 0.8);
    this.solid('estuque', 1, 0, -38, 4, 0.95, 0.35, 0, '#d8ccb0');
    this.chalk('seta', -4.2, 2, -10.18, 0, 0.7); this.chalk('circulo', 4.6, 1.6, -26.7, 0, 0.6);
    this.town();
    const flash = nightSky(this, { hor: '#33423f', k: 1.3 });
    rain(this, 4200);
    this.hemi('#7d9694', '#24302c', 1.05);
    this.lamp(1, STREET + 5, -62, '#ffb25e', 420, 46); this.lamp(0.9, 1.75, -11.4, '#ffb161', 7, 9); lantern(this, 0.9, 1.4, -11.4); this.solid('madeira', 0.9, 0.7, -11.4, 0.5, 0.7, 0.45, 0.2, '#7a5f42');
    this.lightning([0.6, 0.6, -0.6], 3, 8, flash);
    this.root.add(this.runner);
  }
  private plank(x: number, z: number): number { const p = PLANKS.find(([a]) => Math.abs(a - x) < 2) as [number, number, number], k = (z - p[1]) / (p[2] - p[1]), i = PLANKS.indexOf(p); return ROOFS[i][4] + (ROOFS[i + 1][4] - ROOFS[i][4]) * Math.min(1, Math.max(0, k)); }
  private firewall(x: number, z: number, w: number, y: number, gaps: Array<[number, number, number]>): void {
    // empena de um piso que já não existe: sobe para o meio, partida em cima, com as pontas das vigas à vista
    const Q = seeded(Math.round(w * 5 - z * 3)), T = 0.52, top = (u: number): number => 1.75 + 1.7 * (1 - Math.abs(u / w - 0.5) * 2); let at = 0;
    for (const [a, g] of [...gaps, [w, 0]]) {
      if (a - at < 0.1) { at = a + g; continue; }
      this.block(x - w / 2 + (at + a) / 2, z, a - at, 0.4);
      const q = new THREE.Shape(), n = Math.max(3, Math.round((a - at) / 0.24)); q.moveTo(at, 0); q.lineTo(a, 0); let jag = 0;
      for (let i = n; i >= 0; i--) { const u = at + ((a - at) * i) / n, broken = Math.sin(u * 1.7 + z) > 0.15; if (Q() < 0.4) jag = broken ? -Q() * 0.55 : 0; q.lineTo(u, top(u) + jag); if (broken && i) q.lineTo(u - 0.07, top(u) + jag); }
      q.closePath(); this.add('estuque', new THREE.ExtrudeGeometry(q, { depth: T, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(x - w / 2, y, z - T / 2), '#a89c84');
      // telha de remate só onde o topo aguentou, tijolo onde partiu
      for (let u = at + 0.16; u < a - 0.1; u += 0.33) { const slope = Math.atan((1.7 * 2) / w) * (u < w / 2 ? 1 : -1); if (Math.sin(u * 1.7 + z) <= 0.1) this.add('telha', new THREE.CylinderGeometry(0.15, 0.17, 0.36, 9, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).rotateX(Math.PI).scale(1, -1, 2).rotateZ(slope).translate(x - w / 2 + u, y + top(u) + 0.0, z), '#93573f'); else if (Q() < 0.8) this.box('tijolo', x - w / 2 + u, y + top(u) - 0.5 + Q() * 0.2, z + (Q() - 0.5) * 0.2, 0.22, 0.2 + Q() * 0.28, 0.24, Q() * 0.4); }
      for (let u = at + 0.35; u < a - 0.2; u += 0.62) for (const e of [-1, 1]) { const l = 0.1 + Q() * Q() * 0.75; this.box('madeira', x - w / 2 + u, y + 1.62, z + e * (T / 2 + l / 2), 0.13, 0.17, l, (Q() - 0.5) * 0.1, '#6b5138'); }
      this.box('madeira', x - w / 2 + (at + a) / 2, y + 1.84, z, a - at, 0.045, T + 0.12, 0, '#5d4631');
      at = a + g;
    }
    // onde a argamassa caiu vê-se o tijolo
    const R = seeded(Math.round(w * 9 + z));
    for (let i = 0; i < 5; i++) { const cx = x - w / 2 + 1 + R() * (w - 2); if (gaps.some(([a, g]) => cx > x - w / 2 + a - 1 && cx < x - w / 2 + a + g + 1)) continue; const s = new THREE.Shape(), r = 0.35 + R() * 0.6, cy = y + 0.6 + R() * 1.4; for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283, q = r * (0.6 + R() * 0.45); s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q * 0.75); } for (const e of [-1, 1]) this.add('tijolo', new THREE.ShapeGeometry(s).translate(cx, cy, z + e * 0.206), '#9c8a7c'); }
    for (const [a, g] of gaps) for (const e of [a - 0.09, a + g + 0.09]) this.box('lioz', x - w / 2 + e, y, z, 0.18, 1.72, 0.58, 0, '#9d9785');
  }
  /** claraboia, caleiras, tubos, cabos e o que se deixa num telhado */
  private roofKit(x: number, y: number, z: number, w: number, d: number, i: number): void {
    const s = i % 2 ? 1 : -1, e = x - s * (w / 2 - 2.6), iron = this.paint('#3c423f', 0.5, 0.6), glass = this.paint('#10191b', 0.08, 0.2);
    // claraboia pombalina de ferro e vidro
    const cz = z + 1.6; this.box('estuque', e, y, cz, 1.5, 0.5, 2.3, 0, '#9d937c', undefined, [y, y + 2]); this.block(e, cz, 1.5, 2.3);
    for (const k of [-1, 1]) { this.add(glass, new THREE.PlaneGeometry(0.96, 2.3).rotateX(-Math.PI / 2).rotateZ(-k * 0.62).translate(e + k * 0.375, y + 0.77, cz)); for (let q = 0; q <= 5; q++) this.bar(iron, [e, y + 1.05, cz - 1.15 + q * 0.46], [e + k * 0.77, y + 0.5, cz - 1.15 + q * 0.46], 0.016); this.bar(iron, [e + k * 0.77, y + 0.5, cz - 1.16], [e + k * 0.77, y + 0.5, cz + 1.16], 0.022); }
    this.bar(iron, [e, y + 1.06, cz - 1.17], [e, y + 1.06, cz + 1.17], 0.028);
    // tubos, cabos soltos, ar condicionado
    pipe(this, [[x + s * 2.4, y + 0.09, z - d / 2 + 0.6], [x + s * 2.4, y + 0.09, z + d / 2 - 1], [x + s * 2.4, y + 0.9, z + d / 2 - 1]], 0.045);
    for (const k of [0, 1]) this.add(this.paint('#0d0f0f', 0.7), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, q) => new THREE.Vector3(x - s * (1.6 + k * 0.25) + Math.sin(q * 1.7 + k * 2 + i) * 0.22, y + 0.015, z - d / 2 + (q / 8) * d))), 60, 0.012, 5));
    const ax = x - s * 2.3, az = z - 3.4; this.box(this.paint('#74766d', 0.7, 0.2), ax, y + 0.12, az, 0.42, 0.68, 0.92); for (const e of [-0.34, 0.34]) this.box('betao', ax, y, az + e, 0.5, 0.12, 0.1, 0, '#6f6b60'); for (let q = 0; q < 11; q++) this.box(iron, ax, y + 0.2 + q * 0.05, az + 0.462, 0.34, 0.012, 0.012); this.add(this.paint('#0b0d0d', 0.9), new THREE.CircleGeometry(0.255, 28).rotateY((s * Math.PI) / 2).translate(ax + s * 0.213, y + 0.46, az)); this.box('ferro', ax, y + 0.8, az, 0.46, 0.02, 0.96, 0, '#5d6059'); this.block(ax, az, 0.42, 0.92); this.add(iron, new THREE.TorusGeometry(0.25, 0.012, 6, 28).rotateY(Math.PI / 2).translate(ax + s * 0.22, y + 0.46, az)); for (let q = 0; q < 6; q++) this.add(iron, new THREE.BoxGeometry(0.008, 0.5, 0.012).rotateX((q / 6) * Math.PI).translate(ax + s * 0.222, y + 0.46, az));
    papers(this, x, y, z, 5, d - 2, 7, i + 2);
    // poças: a laje não é direita
    const R = seeded(i * 7 + 3), wet = new THREE.MeshStandardMaterial({ color: '#0a1113', roughness: 0.05, metalness: 0, envMapIntensity: 0.55, transparent: true, opacity: 0.72, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    for (let k = 0; k < 6; k++) { const q = new THREE.Shape(), r = 0.45 + R() * 0.9, a0 = R() * 6; for (let n = 0; n < 26; n++) { const a = (n / 26) * 6.283, l = r * (0.72 + 0.2 * Math.sin(a * 2 + a0) + 0.1 * Math.sin(a * 5 + a0 * 2)); q[n ? 'lineTo' : 'moveTo'](Math.cos(a) * l, Math.sin(a) * l * 0.7); } this.add(wet, new THREE.ShapeGeometry(q).rotateX(-Math.PI / 2).rotateY(R() * 3).translate(x + (R() - 0.5) * 4.4, y + 0.004, z + (R() - 0.5) * (d - 3)), null, undefined, false); }
  }
  /** rua em baixo e telhados até ao castelo e ao rio */
  private town(): void {
    const R = seeded(21), near: Box[] = [], far: Box[] = [], tint = (): [number, number, number] => { const k = 0.8 + R() * 0.35; return [165 * k, 98 * k, 72 * k]; };
    const up = (h: number): number[] => { const g = 4.2; return [g, (h - g) * 0.37, (h - g) * 0.33, (h - g) * 0.3]; };
    this.box('calcada', 0, STREET - 0.3, -50, 12.4, 0.3, 190);
    this.box('calcada', 0, STREET - 0.02, -90, 7, 0.05, 110, 0, '#4a4b49');
    for (const s of [-1, 1]) for (let i = 0; i < 118; i++) this.box('lioz', s * 3.56, STREET - 0.05, -146 + i * 0.94, 0.24, 0.13, 0.92, 0, '#98907e');
    // as três casas por onde se anda: o telhado delas é o chão do capítulo
    for (const [x, z, w, d, y] of ROOFS) near.push({ x, z, w, d, y: STREET, floors: up(y - STREET - 0.62), bare: true });
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) near.push({ x: s * 13.2, z: -46 - i * 15.4, w: 14, d: 15.4, y: STREET, floors: up(13.4 + R() * 3), roof: tint() });
    // malha pombalina: quarteirões iguais, ruas direitas; ao longe só as paredes
    this.box(this.paint('#101614', 0.6), 0, STREET - 0.4, 0, 460, 0.3, 420);
    for (let i = -8; i <= 8; i++) for (let k = -11; k <= 9; k++) {
      const x = i * 25, z = k * 17 + 8, h = 12.5 + R() * 3.4; if ((Math.abs(x) < 30 && (i === 0 || z < -36)) || z > 150) continue;
      (Math.abs(i) <= 3 && Math.abs(z + 25) < 75 ? near : far).push({ x, z, w: 17, d: 17, y: STREET, floors: up(h), roof: tint() });
    }
    quarter(this, near, far, 45);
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
