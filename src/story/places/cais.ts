/** Cais das Colunas em baixa-mar: degraus de lioz com limos, os dois pilares e a barreira da quarentena. */
import { ground, have, heap, stand } from './objetos';
import { pecaMesh } from '../../ue5/models/pecas';
import * as THREE from 'three';
import { drawn } from '../textures';
import { city, nightSky, rain } from '../city';
import { shore } from './mare';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { bags, cobbles, crate, fallen, hera, launch, put, root, taipal, tram } from './props';

const LAND = 3.4;
export class Cais extends Place {
  spawn = { x: 0.6, z: 17.9, yaw: Math.PI };
  protected readonly boat = new THREE.Group();
  private loose = 0;
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['pistol', 'axe'];
    this.clean = true;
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
    this.seg(-8.4, 21, 8.4, 21);
    // cracas e algas até à linha da preia-mar
    const R = seeded(8);
{ const list: Record<'craca' | 'mexilhao' | 'sargaco', Array<[number, number, number, number, number, number]>> = { craca: [], mexilhao: [], sargaco: [] };
      for (let i = 0, cx = 0, cz = 0; i < 300; i++) {
        // em colónias, no espelho e na quina dos degraus, e cada uma à sua altura da maré
        if (i % 9 === 0) { cx = (R() < 0.5 ? -1 : 1) * (8 - R() * R() * 8); cz = 8 + R() * 11; }
        const z = Math.max(5.6, cz + (R() - 0.5) * 1.5), x = Math.max(-8.2, Math.min(8.2, cx + (R() - 0.5) * 1.7)), edge = R() < 0.62, k = Math.floor((z - 5) / 0.7), zz = edge ? 5 + (k + 1) * 0.7 - 0.02 : z, y = this.floor(x, edge ? zz - 0.05 : z); if (y > 1.05) continue;
        const kind = y > 0.7 ? 'craca' : R() < 0.22 ? 'mexilhao' : R() < 0.85 ? 'craca' : 'sargaco';
        list[kind].push([x, edge ? y - R() * 0.14 : y, zz + (edge ? 0.02 : 0), edge ? Math.PI / 2 : 0, edge ? 0 : R() * 6.28, (kind === 'sargaco' ? 0.3 : 0.5) + R() * (kind === 'sargaco' ? 0.35 : 0.7)]);
      }
      for (let i = 0; i < 9; i++) list.sargaco.push([(R() - 0.5) * 16, this.floor(0, 11.6 + R() * 0.6) + 0.02, 11.4 + R() * 0.9, 0, R() * 6.28, 0.35 + R() * 0.5]); // o que a última vaga deixou
      for (const s of [-1, 1]) for (let i = 0; i < 30; i++) { const a = R() * 6.28, h = R() * R() * 1.4; list[h > 0.9 ? 'craca' : 'mexilhao'].push([s * 6.2 + Math.sin(a) * 0.55, this.floor(6.2, 13.6) + 0.75 + h, 13.6 + Math.cos(a) * 0.55, Math.PI / 2, a, 0.45 + R() * 0.4]); }
      for (const k of ['craca', 'mexilhao', 'sargaco'] as const) shore(this, k, list[k]);
    }
    // argolas
    for (const s of [-1, 1]) { this.add('ferro', new THREE.TorusGeometry(0.2, 0.035, 8, 20).rotateY(Math.PI / 2).translate(s * 8.36, 2.7, 9.6), '#8a6a4a'); this.add('ferro', new THREE.SphereGeometry(0.07, 8, 6).translate(s * 8.38, 2.9, 9.6), '#8a6a4a'); }
    // barreira da quarentena: o rio já levou o meio, e pela brecha vê-se a praça
    for (let i = -11; i <= 11; i++) {
      const x = i * 3.4, c = i % 2 ? '#8c9490' : '#7d8682';
      if (Math.abs(i) <= 2) { fallen(this, x * 1.25, LAND + 0.1, -14.5 - Math.abs(i) * 0.8, i * 0.31, c); continue; }
      taipal(this, x, LAND, -13, 3.34, 5.4, 0, c); this.bar('ferro', [x, LAND + 4.2, -13.1], [x, LAND, -16.5], 0.1, '#6d7370'); this.box('ferro', x + 1.7, LAND, -12.86, 0.22, 5.6, 0.3, 0, '#5b625f');
    }
    this.sign('ZONA DE QUARENTENA\nNÃO ATRAVESSAR', 11.9, LAND + 3.6, -12.83, 2.8, 0.9, 0, '#d9b21c', '#14130e');
    this.seg(-45, -12.7, -8.6, -12.7); this.seg(8.6, -12.7, 45, -12.7); this.seg(-8.6, -12.7, -8.6, -29); this.seg(8.6, -12.7, 8.6, -29); this.seg(-8.6, -29, 8.6, -29);
    for (const [x, w] of [[-13, 7], [13.4, 7], [-22, 8], [23, 8]]) bags(this, x, LAND, -11.6, w, 4);
    root(this, [[-8, LAND - 0.1, -19], [-4, LAND + 0.25, -14], [1, LAND + 0.05, -10], [6, LAND + 0.3, -7], [13, LAND - 0.1, -6]], 0.3); root(this, [[4, LAND - 0.2, -22], [2, LAND + 0.22, -17], [-3, LAND + 0.1, -11], [-10, LAND - 0.1, -8]], 0.22, 8);
    cobbles(this, 0, LAND, -10.5, 4.5, 90);
    for (const s of [-1, 1]) hera(this, s * 6.2, this.floor(6.2, 13.6) + 0.7, 13.6, s > 0 ? -1.2 : 1.2, 1.1, 5, 26, 40 + s);
    put(this, 'boia', 'hi', 8.2, 3.1, 9.6, -Math.PI / 2, 0.9);
    for (const x of [-9.4, 9.4]) put(this, 'candeeiro', 'hi', x, LAND, 1.4, 0, 1.05);
    put(this, 'ramos', 'r1', -4.6, LAND, -3.2, 0.7, 1.4); put(this, 'ramos', 'r2', 5.4, LAND, -1.4, 2.4, 1.3);
    // o elétrico no lugar onde vai estar na praça
    tram(this, 17.2, LAND + 0.5, -128, 0.7 + Math.PI, false);
    crate(this, -7.6, LAND, -3.4, 0.8, 0.5); ground(this, ['pneu', -7.3, 0.127, -2.3, 0.4, 1, Math.PI / 2], ['pneu', 7.1, 0, -6.2, 1.2, 1, -0.25], ['jerrican', -6.7, 0, -3.3, 1], ['cone', 3.2, 0, -8.4, 0], ['cone', -3.6, 0.17, -7.6, 1, 1, 1.5], ['mala', 5.2, 0.135, -4.4, 2, 1, 1.45], ['sacoPapel', 4.7, 0.085, -3.6, 1, 1, 1.5], ['triciclo', -4.2, 0.27, -9.6, 1, 1, 1.45]); stand(this, 'barreira', -10.6, -8.2, 0.4, 1.85, 0.5); stand(this, 'barreira', 10.4, -8.6, -0.3, 1.85, 0.5); heap(this, 12.6, -8.6, 0.1, 6, false);
    if (have('bancoRua')) stand(this, 'bancoRua', 11, -4, 1.2, 2.4, 0.6); else this.solid('madeira', 11, LAND, -4, 2.2, 0.45, 0.5, 1.2, '#8d6a42');
    ground(this, ['colete', -5.4, 0.06, -4.8, 0.8, 1, -1.5], ['colete', 3.4, 0.06, 2.6, 2.4, 1, -1.5], ['boia', 6.3, 0.05, 1.8, 0.3, 1, -1.5], ['botas', -6.4, 0, -4.6, 2.2], ['caixaMed', 5.8, 0, -3.1, 0.7]); for (const [x, z, r] of [[-11.6, -9.6, 0.3], [9.6, -10.4, -0.5]] as const) stand(this, 'projetor', x, z, r, 0.7, 0.4);
    this.tape([-7, LAND + 1, 3.8], [7, LAND + 1.1, 3.8]); this.tape([-8.6, LAND + 1, 4], [-12, LAND + 1.2, -8]);
    for (const x of [-7, 7]) this.cyl('ferro', x, LAND, 3.8, 0.05, 1.2, '#c9a21c');
    // boias da quarentena e cacilheiro encalhado
    for (const [x, z] of [[-13, 26], [12, 31], [-3, 40]]) { const g = new THREE.Group(); const m = pecaMesh('boiaMar'); if (m) { m.position.y = -0.55; g.add(m); } else this.add(this.paint('#c94f1c', 0.5), new THREE.SphereGeometry(0.75, 16, 10), null, g); this.float(g, x, z, 0.05, 0.4); }
    this.ferry();
    this.sea(0, 90, 420, 172, { mirror: true, colour: '#0c1714' });
    // lancha
    this.boat.add(launch(this));
    this.boat.rotation.y = Math.PI;
    this.boat.position.set(0.4, 0.1, 22.4); this.world.add(this.boat);
    if (c.data) { const q = new THREE.Group(); q.position.y = LAND - 4.05; this.world.add(q); city(this, 76.6, 458, 230, { skyline: true, parent: q, ground: false, landmarks: true, pier: false, follow: false, reach: 0 }); }
    const flash = nightSky(this, { k: 1.25 });
    rain(this, 3600);
    this.hemi('#6f8a94', '#1a211f', 0.85);
    this.lamp(-9.4, LAND + 3.4, 1.4, '#ffb05a', 46, 24); this.glare(-9.4, LAND + 3.3, 1.2, '#ffb05a', 3.4, 0.6);
    // a claridade fria da praça, por trás de tudo
    this.glare(5, LAND + 1, -58, '#8fb4c4', 34, 0.34); this.shaft([5, LAND, -58], [-12, 58, -86], 1.5, 11, '#a8c8d8', 0.15);
    this.lightning([-0.7, 0.75, 0.9], 3.6, 7, flash);
    this.tick((dt, t) => {
      if (this.loose > 0) { this.loose += dt; const v = Math.min(5.5, this.loose * 1.3); this.boat.position.z += dt * v; this.boat.position.x -= dt * v * 0.12; this.boat.rotation.y = Math.min(this.boat.rotation.y + dt * 0.9, Math.PI * 2 - 0.12); this.boat.visible = this.boat.position.z < 95; }
      this.boat.position.y = 0.1 + Math.sin(t * 1.4) * 0.07; this.boat.rotation.z = Math.sin(t * 1.1) * 0.05;
      this.water = this.swell + Math.sin(t * 0.72) * 0.07;
    });
  }
  private swell = 0;
  /** a vazante puxa pelos tornozelos, de volta ao rio */
  current(x: number, z: number): [number, number] { const far = Math.max(0, Math.min(1, (18.4 - z) / 0.7)); return z > 12 && !this.talking ? [Math.sin(this.time * 0.5 + x) * 0.05, (0.26 + Math.sin(this.time * 0.72) * 0.2) * far] : [0, 0]; }
  /** atrás do jogador só há rio: a câmara pode recuar sobre a água */
  cameraRoom(x: number, z: number, tx: number, tz: number): number { return tz > 14 && z > 12 && Math.abs(tx) < 7.6 ? 1 : super.cameraRoom(x, z, tx, tz); }
  private ferry(): void {
    // cacilheiro de duas proas: casco laranja com faixa branca, dois conveses envidraçados, ponte ao meio
    const g = new THREE.Group(), white = this.paint('#c9ccc0', 0.6), or = this.paint('#a8481c', 0.6), dark = this.paint('#10171a', 0.14, 0.2), lit = this.glow('#ff5a2a', 1.5), steel = this.paint('#3a3f3d', 0.6, 0.4);
    const plan = (x: number, half: number, wide: number) => wide * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / half), 3.4)), 0.62);
    const loft = (rows: Array<[number, number, number]>, n = 56): THREE.BufferGeometry => {
      const P: number[] = [], I: number[] = [], uv: number[] = [], m = n * 2;
      for (const [y, half, wide] of rows) for (let q = 0; q <= m; q++) { const a = (q / m) * Math.PI * 2, x = Math.cos(a) * half; P.push(x, y, Math.sign(Math.sin(a) || 1) * plan(x, half, wide)); uv.push(x * 0.3, y * 0.3); }
      for (let r = 0; r < rows.length - 1; r++) for (let q = 0; q < m; q++) { const a = r * (m + 1) + q, b = a + m + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
      const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); k.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); k.setIndex(I); k.computeVertexNormals(); return k;
    };
    const lid = (y: number, half: number, wide: number): THREE.BufferGeometry => { const q = new THREE.Shape(); for (let i = 0; i <= 80; i++) { const a = (i / 80) * Math.PI * 2, x = Math.cos(a) * half; q[i ? 'lineTo' : 'moveTo'](x, Math.sign(Math.sin(a) || 1) * plan(x, half, wide)); } return new THREE.ShapeGeometry(q).rotateX(-Math.PI / 2).translate(0, y, 0); };
    this.add(this.paint('#5d2416', 0.9), loft([[-1.4, 11.6, 2.4], [-0.4, 13, 3], [0.5, 13.9, 3.3]]), null, g);
    this.add(or, loft([[0.5, 13.9, 3.3], [1.4, 14.7, 3.45], [2.5, 15.4, 3.6]]), null, g);
    this.add(white, loft([[2.5, 15.42, 3.62], [3.9, 15.9, 3.72]]), null, g);
    for (const y of [0.55, 2.5]) this.add(steel, loft([[y - 0.09, 15.42, 3.66], [y - 0.05, 15.52, 3.78], [y + 0.05, 15.52, 3.78], [y + 0.09, 15.42, 3.66]].map(([q, a, b]) => [q, y < 1 ? a - 1.5 : a, y < 1 ? b - 0.3 : b] as [number, number, number])), null, g);
    this.add(steel, lid(3.15, 15.3, 3.5), null, g);
    const deck = (y0: number, y1: number, half: number, wide: number, n: number, step: number): void => {
      this.add(white, loft([[y0, half, wide], [y0 + 0.75, half, wide]]), null, g); this.add(dark, loft([[y0 + 0.75, half - 0.07, wide - 0.07], [y1 - 0.42, half - 0.07, wide - 0.07]]), null, g); this.add(white, loft([[y1 - 0.42, half, wide], [y1, half, wide]]), null, g);
      this.add(white, loft([[y1, half + 0.35, wide + 0.3], [y1 + 0.12, half + 0.35, wide + 0.3]]), null, g); this.add(white, lid(y1 + 0.12, half + 0.35, wide + 0.3), null, g); this.add(white, lid(y1, half + 0.35, wide + 0.3).scale(1, -1, 1).translate(0, y1 * 2, 0), null, g);
      for (let i = -n; i <= n; i++) for (const e of [-1, 1]) { const x = i * step, z = plan(x, half, wide); if (z < 0.3) continue; this.box(white, x, y0 + 0.7, e * (z - 0.05), 0.16, y1 - y0 - 1, 0.12, 0, null, g); if ((i + n) % 5 === 2 && i < n) this.box(lit, x + step / 2, y0 + 0.8, e * (plan(x + step / 2, half, wide) - 0.045), step - 0.2, y1 - y0 - 1.26, 0.03, 0, null, g); }
    };
    deck(3.15, 5.6, 13.2, 3.25, 8, 1.55); deck(5.72, 7.9, 10.6, 2.75, 6, 1.55);
    const rail = (y: number, half: number, wide: number): void => { const N = 44; for (const h of [0.35, 0.68, 1]) { const pts = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2, x = Math.cos(a) * half; return new THREE.Vector3(x, y + h, Math.sign(Math.sin(a) || 1) * plan(x, half, wide)); }); this.add(white, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 110, h === 1 ? 0.03 : 0.016, 5, true), null, g); if (h === 1) for (const q of pts) this.bar(white, [q.x, y, q.z], [q.x, y + 1, q.z], 0.02, null, false, g); } };
    rail(3.9, 15.7, 3.6); rail(5.72, 13.3, 3.4); rail(8.02, 10.7, 2.9);
    // ponte, com vidros inclinados, chaminé de duas cores e mastro
    this.box(white, -4, 8.02, 0, 3.6, 0.95, 3.4, 0, null, g); this.box(dark, -4, 8.97, 0, 3.5, 0.75, 3.3, 0, null, g); this.box(white, -4, 9.72, 0, 4.1, 0.14, 3.9, 0, null, g);
    for (const x of [-5.75, -4.6, -3.4, -2.25]) for (const z of [-1.66, 1.66]) this.box(white, x, 8.95, z, 0.1, 0.8, 0.08, 0, null, g); for (const x of [-5.76, -2.24]) for (const z of [-0.8, 0, 0.8]) this.box(white, x, 8.95, z, 0.08, 0.8, 0.09, 0, null, g);
    this.cyl(or, 3.6, 8.02, 0, 0.85, 2, null, 32, 0.92, g); this.cyl(steel, 3.6, 10.02, 0, 0.82, 0.55, null, 32, 0.97, g); this.cyl(white, 3.6, 9.2, 0, 0.865, 0.3, null, 32, 1, g);
    this.bar(white, [-1.4, 8, 0], [-1.4, 13.2, 0], 0.07, null, false, g); this.bar(white, [-1.4, 11.4, -1.1], [-1.4, 11.4, 1.1], 0.035, null, false, g); for (const z of [-1.1, 1.1]) this.bar(steel, [-1.4, 13.1, 0], [z > 0 ? 9.5 : -9.5, 8.1, 0], 0.012, null, false, g); this.box(white, -1.4, 12, 0, 0.16, 0.12, 1.5, 0.3, null, g);
    // jangadas, boias de salvação e pneus de defensa
    for (const x of [6.4, 7.9]) for (const z of [-1.7, 1.7]) this.add(white, new THREE.CapsuleGeometry(0.32, 0.8, 8, 18).rotateZ(Math.PI / 2).translate(x, 8.45, z), null, g);
    for (const x of [-8.5, 0, 8.5]) for (const e of [-1, 1]) { this.add(or, new THREE.TorusGeometry(0.33, 0.075, 10, 28).translate(x, 6.3, e * (plan(x, 13.3, 3.4) + 0.05)), null, g); this.add(steel, new THREE.TorusGeometry(0.42, 0.16, 10, 24).translate(x + 2, 1.7, e * (plan(x + 2, 14.8, 3.48) + 0.14)), null, g); }
    const name = drawn(512, 96, (q, w, h) => { q.clearRect(0, 0, w, h); q.fillStyle = '#1b2326'; q.font = '700 62px "Arial Narrow", Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('M A D R A G O A', w / 2, h / 2 + 4); });
    if (name) for (const e of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.86), new THREE.MeshStandardMaterial({ map: name, transparent: true, roughness: 0.6 })); m.position.set(0, 3.25, e * 3.76); if (e < 0) m.rotation.y = Math.PI; g.add(m); }
    g.position.set(-34, -0.8, 46); g.rotation.set(0.05, 0.5, 0.27);
    this.world.add(g);
    this.lamp(-30, 6, 42, '#ff5a2a', 26, 34);
  }
  floor(x: number, z: number): number { return z < 5 || Math.abs(x) > 8.5 ? LAND : z > 19 ? -0.6 : Math.max(-0.6, LAND - 0.2 * Math.ceil((z - 5) / 0.7)); }
  protected *play(): Script {
    const B = 'BARQUEIRO, NO RÁDIO';
    this.veil = 'cut'; this.frozen = true;
    this.host.arm(['pistol', 'axe'], { pistol: [7, 21] });
    this.host.lantern(false);
    this.plate = 'A ÁGUA — 22:17';
    this.hurry = false;
    yield* this.pause(2);
    this.plate = null; this.veil = 'none';
    this.loose = 0.01;
    this.strike(1);
    storyAudio.outboard(9);
    // rente à água: a coluna inteira, os degraus a sair do rio e, lá em cima, a claridade da praça
    yield* this.film({ from: [6.9, 0.75, 23.4], to: [5.5, 1.05, 21.9], look: [-3.4, 4.3, 6], lookTo: [-3.9, 4.6, 6], time: 5, fov: 50 }, { from: [5.5, 1.05, 21.9], to: this.host.eye?.().from ?? [0, 2, 20], look: [-3.9, 4.6, 6], lookTo: this.host.eye?.().look ?? [0, 2, 0], time: 1.6, fov: 50, fovTo: this.host.eye?.().fov ?? 60 });
    this.frozen = false;
    let surf = 0.35; this.tick((dt) => { if ((surf -= dt) < 0) { surf = 2.6 + Math.random() * 2; storyAudio.wave(this.player.z > 6 ? 1 : 0.4); } });
    // a primeira vez que a lanterna sobe, vê-se a hora
    let up = false; const T0 = this.time;
    yield 2.6;
    storyAudio.static(0.5);
    this.say(B, 'Às quatro e dezassete a preia-mar fecha a barra, Tomás.', 4);
    this.say(B, 'Se não estiveres nestes degraus às quatro e quinze, eu largo sem ti.', 4.4);
    let told = false;
    yield () => { if (!told && this.time - T0 > 11.4) { told = true; storyAudio.static(1.3); } up = this.host.lantern() || this.host.aiming() || this.player.z < 11 || this.time - T0 > 40; if (told && !this.talking && !this.goalSpot) this.goalSpot = { x: 0, z: -20 }; return up && told && !this.talking; };
    this.host.lantern(true);
    yield 0.5;
    yield* this.hours(2);
    yield* this.reach({ x: 0, z: -20 }, 5);
    this.cut('passo');
  }
}
