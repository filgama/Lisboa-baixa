/** Cofres da Rua do Ouro, um banco inventado: portinholas numeradas, mármore, latão e a porta redonda. */
import { have, lay, put, stand } from './objetos';
import { desk, chair } from './moveis';
import * as THREE from 'three';
import { Place, seeded, type Foe, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { pistolProp, rubble } from './props';
import { wreck } from './painel';

const DOOR = -14;
/** cor do ferro a arrefecer: branco, laranja, vermelho, preto */
export function weldColour(k: number, out: THREE.Color): THREE.Color {
  const s: Array<[number, string]> = [[0, '#fff3d8'], [0.3, '#ffc061'], [0.6, '#ff6a1c'], [0.85, '#c01e08'], [1, '#1c0a06']];
  for (let i = 1; i < s.length; i++) if (k <= s[i][0]) return out.set(s[i - 1][1]).lerp(new THREE.Color(s[i][1]), (k - s[i - 1][0]) / (s[i][0] - s[i - 1][0]));
  return out.set('#1c0a06');
}
/** porta blindada redonda; +z é o lado de Tomás */
export function roundDoor(p: Place, z: number, side: 1 | -1): THREE.MeshStandardMaterial {
  const weld = new THREE.MeshStandardMaterial({ color: '#201008', emissive: '#fff3d8', emissiveIntensity: 1.7, roughness: 0.6 }), f = z + side * 0.32;
  // disco de aço em degraus, torneado de uma peça só
  const steel = p.paint('#6f7674', 0.42, 0.72), dark = p.paint('#2c302f', 0.5, 0.7), prof = [[0, 0.335], [0.3, 0.335], [0.32, 0.31], [0.62, 0.31], [0.64, 0.33], [0.7, 0.33], [0.72, 0.29], [0.98, 0.29], [1, 0.31], [1.24, 0.31], [1.27, 0.27], [1.38, 0.25], [1.43, 0.2], [1.45, 0.16], [1.45, -0.25], [0, -0.25]].map(([u, v]) => new THREE.Vector2(u, -v)).reverse();
  p.add(steel, new THREE.LatheGeometry(prof.map((v) => new THREE.Vector2(v.x, -v.y)), 72).rotateX((side * Math.PI) / 2).translate(0, 1.6, z), null, p.world, true);
  p.add('latao', new THREE.TorusGeometry(1.255, 0.022, 8, 72).translate(0, 1.6, z + side * 0.3));
  // trincos à volta, com casquilho, e a dobradiça de dois braços
  for (let i = 0; i < 20; i++) { const a = ((i + 0.5) / 20) * 6.283, c = Math.cos(a), s = Math.sin(a); p.add(dark, new THREE.CylinderGeometry(0.062, 0.062, 0.03, 16).rotateX(Math.PI / 2).translate(c * 1.12, 1.6 + s * 1.12, z + side * 0.32)); p.add('latao', new THREE.CylinderGeometry(0.036, 0.036, 0.06, 14).rotateX(Math.PI / 2).translate(c * 1.12, 1.6 + s * 1.12, z + side * 0.33)); }
  for (const y of [0.95, 2.25]) { p.box(dark, side * 1.35, y - 0.11, z + side * 0.35, 1.1, 0.22, 0.12); for (const x of [0.95, 1.2]) p.add(steel, new THREE.SphereGeometry(0.035, 10, 6).translate(side * x, y, z + side * 0.41)); }
  p.cyl(steel, side * 1.86, 0.7, z + side * 0.36, 0.11, 1.8, null, 20);
  p.add('latao', new THREE.TorusGeometry(0.42, 0.028, 10, 44).translate(0, 1.6, z + side * 0.56));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; p.bar('latao', [0, 1.6, z + side * 0.54], [Math.cos(a) * 0.52, 1.6 + Math.sin(a) * 0.52, z + side * 0.56], 0.019); p.add('latao', new THREE.SphereGeometry(0.036, 12, 8).translate(Math.cos(a) * 0.54, 1.6 + Math.sin(a) * 0.54, z + side * 0.56)); }
  p.add('latao', new THREE.CylinderGeometry(0.1, 0.12, 0.08, 24).rotateX(Math.PI / 2).translate(0, 1.6, z + side * 0.56));
  p.bar('ferro', [0, 1.6, z], [0, 1.6, f + side * 0.22], 0.075, '#c0c4c0');
  const R = seeded(31), bead = new THREE.TorusGeometry(1.465, 0.026, 7, 220), a = bead.attributes.position;
  for (let i = 0; i < a.count; i++) { const k = 1 + (R() - 0.5) * 0.009; a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * (0.8 + R() * 0.7)); }
  bead.computeVertexNormals();
  const m = p.mesh(bead, weld, 0, 1.6, z + side * 0.27); m.castShadow = false;
  return weld;
}
/** parede com o vão da porta redonda */
function portal(p: Place, z: number, w: number, h: number): void {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  const o = new THREE.Path(); o.absarc(0, 1.6, 1.48, 0, Math.PI * 2); s.holes.push(o);
  p.add('marmore', new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, z - 0.25), '#c9c0ac');
  p.seg(-w / 2, z + 0.4, w / 2, z + 0.4); p.seg(-w / 2, z - 0.4, w / 2, z - 0.4);
}
/** bloco de cofres com portinholas abertas */
function boxes(p: Place, x: number, z: number, w: number, d: number, seed: number): void {
  p.solid('cofre', x, 0, z, w, 2.9, d); p.box('latao', x, 2.9, z, w + 0.08, 0.06, d + 0.08); p.box('marmore', x, 0, z, w + 0.1, 0.12, d + 0.1);
  const R = seeded(seed), leaf = p.paint('#a89f86', 0.5, 0.35, 'metal'), hinge = p.paint('#6b6250', 0.45, 0.6, 'metal');
  for (let i = 0; i < d * 3; i++) {
    const s = R() < 0.5 ? 1 : -1, y = 0.25 + Math.floor(R() * 11) * 0.24, q = z + (R() - 0.5) * (d - 0.4), a = 0.6 + R() * 1.2, X = x + s * (w / 2);
    p.box(BLACK, X + s * 0.004, y, q, 0.01, 0.2, 0.28);
    // portinhola de aço com aba, fechadura dupla e dobradiça corrida; a gaveta lá dentro ficou a meio
    const M = (g: THREE.BufferGeometry) => g.rotateY(s > 0 ? -a + 0.6 : Math.PI + a - 0.6).translate(X, y + 0.1, q - 0.14);
    p.add(leaf, M(new THREE.BoxGeometry(0.27, 0.19, 0.008).translate(0.14, 0, 0))); for (const e of [-1, 1]) { p.add(leaf, M(new THREE.BoxGeometry(0.27, 0.008, 0.022).translate(0.14, e * 0.091, -0.01))); p.add(leaf, M(new THREE.BoxGeometry(0.008, 0.19, 0.022).translate(0.14 + e * 0.131, 0, -0.01))); }
    for (const k of [0.17, 0.225]) p.add('latao', M(new THREE.CylinderGeometry(0.016, 0.016, 0.026, 14).rotateX(Math.PI / 2).translate(k, 0, 0))); p.add(hinge, M(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 8).translate(0, 0, 0)));
    if (R() < 0.35) p.box(leaf, X + s * (0.05 + R() * 0.12), y + 0.02, q, 0.3, 0.12, 0.23);
  }
}
const BLACK = new THREE.MeshStandardMaterial({ color: '#060606', roughness: 1 });
BLACK.userData.keep = true;
function papers(p: Place, area: [number, number, number, number], n: number): void {
  const R = seeded(n), m = [p.paint('#d9d2b8', 0.9), p.paint('#c7bf9f', 0.9), p.paint('#c9a54a', 0.3, 0.8)];
  for (let i = 0; i < n; i++) { const g = new THREE.Group(), q = new THREE.Mesh(i % 9 === 8 ? new THREE.TorusGeometry(0.05, 0.012, 6, 14) : new THREE.PlaneGeometry(0.2, 0.28), m[i % 9 === 8 ? 2 : i % 2]); q.rotation.set(-Math.PI / 2, 0, R() * 6); g.add(q); p.float(g, area[0] + R() * (area[1] - area[0]), area[2] + R() * (area[3] - area[2]), 0.012, 0.35, 0.02); }
}
function shell(p: Place, w: number, z1: number, z2: number, h: number): void {
  p.box('marmore', 0, -0.2, (z1 + z2) / 2, w, 0.2, z2 - z1, 0, '#a8a08c'); p.box('estuque', 0, h, (z1 + z2) / 2, w, 0.2, z2 - z1, 0, '#c9bfa6');
  for (const s of [-1, 1]) { p.box('marmore', s * (w / 2 + 0.15), 0, (z1 + z2) / 2, 0.3, h, z2 - z1, 0, '#b8ae98'); p.seg(s * w / 2, z1, s * w / 2, z2); }
}

export class Cofres extends Place {
  spawn = { x: 0, z: 13, yaw: Math.PI };
  private readonly weld: THREE.MeshStandardMaterial;
  private heat = 0;
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['pistol', 'axe', 'rifle'];
    this.fog = ['#100f0b', 0.034];
    this.ambient = 0.24;
    this.view = { arm: 1.85, height: 1.6, shoulder: 0.5, fov: 60, ceiling: 3.1 };
    this.water = 0.05; this.tideLine = 0.3;
    shell(this, 18, DOOR, 15, 3.4);
    portal(this, DOOR, 18, 3.4); this.box('marmore', 0, 0, 15, 18, 3.4, 0.3, 0, '#b8ae98'); this.seg(-9, 14.8, 9, 14.8);
    this.weld = roundDoor(this, DOOR, 1);
    for (const [i, x] of [-6.2, -2.2, 2.2, 6.2].entries()) for (const [k, z] of [8.4, 1.2].entries()) boxes(this, x, z, 1.2, 4.8, i * 7 + k + 1);
    for (const s of [-1, 1]) { boxes(this, s * 8.6, 4.8, 0.7, 18, 60 + s); this.solid('marmore', s * 5.4, 0, -10, 0.9, 3.4, 0.9); this.solid('marmore', s * 5.4, 0, -5.4, 0.9, 3.4, 0.9); }
    // cubículo do notário, com candeeiro
    desk(this, -7, 0, -8, 2, 0.78, 1, Math.PI / 2, '#6a4527');
    if (have('caixaReg')) { put(this, 'armario', -8.35, 0, -5.4, Math.PI / 2, 0.92); put(this, 'relogioPe', 8.7, 0, -9.4, -Math.PI / 2); put(this, 'comoda', 8.6, 0, -7.4, -Math.PI / 2); put(this, 'poltrona', -4.3, 0, -11.6, 0.7); put(this, 'mesaPe', -3.4, 0, -12.6, 0); put(this, 'estanteMetal', 7.3, 0, 14.2, Math.PI); put(this, 'carrinho', 5, 0, 13.6, 0.4);
      lay(this, ['busto', 8.6, 0.93, -7.7, -Math.PI / 2, 0.8], ['relogioMesa', 8.6, 0.93, -7.05, -Math.PI / 2], ['candeia', -3.4, 0.82, -12.6, 0], ['caixaAzul', 5, 0.32, 13.6, 0.5, 0.8], ['malaA', -5.2, 0, -12.7, 2], ['arcaFerr', 2.7, 0, -12.9, 0.4], ['botija', 3.4, 0, -12.8, 1], ['caixaReg', -6.95, 0.78, -9, Math.PI / 2 + 0.1, 0.9], ['quadroC', -8.96, 1.75, -8, Math.PI / 2, 1.1], ['camara', 8.7, 2.95, 14.5, -2.4], ['camara', -8.7, 2.95, -13.4, 0.8]); } this.box(this.glow('#2f7a4a', 0.8), -7, 1.1, -8, 0.34, 0.12, 0.2); this.cyl('latao', -7, 0.78, -8, 0.03, 0.34);
    lay(this, ['telefone', -8.9, 1.5, -6.4, Math.PI / 2], ['caderno', -6.75, 0.78, -7.6, 1.6], ['livroA', -7.2, 0.78, -8.7, 0.2], ['livroB', -7.19, 0.82, -8.7, 0.5], ['livroAberto', -6.8, 0.78, -8.35, 1.7], ['chaves', -6.6, 0.78, -7.25, 0.4], ['quadro', 8.4, 1.4, -12.6, -Math.PI / 2, 1.6], ['relogioParede', -8.92, 1.9, -9.6, Math.PI / 2]); stand(this, 'extintor', 8.4, -11.4, -Math.PI / 2, 0.3, 0.25); chair(this, -5.95, 0, -8, -Math.PI / 2 + 0.3);
    this.lamp(-6.6, 1.35, -8, '#ffd08a', 7, 8); this.lamp(0, 3, 4.8, '#ffe0b0', 9, 12); this.lamp(6, 2.9, 11, '#ffe0b0', 5, 9);
    const hot = this.lamp(0, 1.7, DOOR + 1, '#ff9a4a', 14, 9);
    this.clock(0, 3.02, DOOR + 0.3, 0, 0.27); wreck(this, -8.98 + 0.02, 1.9, -11.4, Math.PI / 2, 3, 2);
    this.chalk(c.save.doors.cofres ?? 'traco', 2.4, 1.7, DOOR + 0.27, 0, 0.7);
    rubble(this, 7, 0, -3.4, 0.9, 14, 'marmore'); this.growth(7.8, 0, -12, 1, 30, 3);
    papers(this, [-8, 8, -12, 13], 60);
    this.sea(0, 0.5, 18, 29, { mirror: true, colour: '#0c0f0c' });
    this.hemi('#8d8872', '#1c1810', 0.34);
    // a solda arrefece enquanto se joga: é o relógio da cena
    this.tick((dt, t) => { this.heat = Math.min(0.82, this.heat + dt / 190); weldColour(this.heat, this.weld.emissive); this.weld.emissiveIntensity = 4 - this.heat * 2.6; hot.color.copy(this.weld.emissive); hot.intensity = (16 - this.heat * 13) * (0.96 + Math.sin(t * 23) * 0.04); });
  }
  protected *play(): Script {
    const T = 'TOMÁS';
    this.host.arm(['pistol', 'axe', 'rifle'], { pistol: [7, 7], rifle: [2, 0] });
    yield* this.film({ from: [0, 2.3, 12.6], to: [0, 1.8, 9.4], look: [0, 1.6, -14], time: 5, fov: 46 });
    this.say(T, 'Há luz ao fundo. Luz de maçarico.');
    this.spawnPickup('c1', 'ammo_shotgun', 'cartuchos', 4.2, 12.4); this.spawnPickup('c2', 'medkit', 'estojo médico', -4.2, -3.2); this.spawnPickup('c3', 'ammo_shotgun', 'cartuchos', -4.2, 4.6);
    yield* this.use({ x: -7, z: -6.3 }, 'Tirar a Bruiser da mesa', { r: 1.8, goal: 'Atravessar os cofres' });
    this.host.give('shotgun'); this.host.arm(['pistol', 'axe', 'rifle', 'shotgun'], { shotgun: [6, 6] });
    this.host.shake(0.4); storyAudio.shout(true);
    const b: Foe = this.foe('brute', 4.2, 12.2, true); this.foe('runner', -4.2, 12.6, true); this.foe('runner', 0, 12.8, true);
    this.say(T, 'Grande. Muito grande.');
    this.goal('Derrubar o Inchado', { x: 0, z: -3 });
    yield () => b.dead || b.state === 'ko' || b.hp <= 0;
    yield () => this.alive() === 0;
    const at = { x: 0, z: DOOR + 1.5 }, his = pistolProp(this, false), hers = pistolProp(this, true);
    his.visible = false; hers.position.set(-0.4, 0.075, DOOR + 0.72); hers.rotation.set(0, 1.2, 1.5);
    this.heat = Math.max(this.heat, 0.42);
    const floorLight = this.lamp(-0.2, 0.75, DOOR + 1.1, '#ffd2a0', 0, 5);
    yield* this.reach({ x: 0, z: -9.4 }, 1.9, 'Ver a porta redonda');
    this.say(T, 'Soldada por fora. Por dentro. Pelo lado de lá.');
    yield* this.use(at, 'Empurrar a porta', { r: 1.5, hold: 0.9, goal: 'Abrir a porta redonda' });
    // a queimadura
    storyAudio.sizzle(1.4); storyAudio.shout(true); this.host.shake(0.8); this.host.sparks(0.4, 1.5, DOOR + 0.5, 26, '#ffb060', 2);
    this.host.hurt(8);
    const rig = this.host.mine(); if (rig) rig.burn.visible = true;
    this.barehands = true; this.frozen = true;
    this.host.put(0.75, DOOR + 1.75, Math.PI + 0.25);
    his.visible = true; his.position.set(0.12, 1.2, DOOR + 0.95);
    let v = 0; this.tick((dt) => { if (his.position.y > 0.07) { v += dt * 9; his.position.y = Math.max(0.07, his.position.y - v * dt); his.rotation.set(v, v * 0.7, 1.5); if (his.position.y <= 0.07) storyAudio.clank(0.5); } });
    this.hush();
    yield* this.film({ from: [-2.5, 1.5, DOOR + 3.5], to: [-2.2, 1.2, DOOR + 3.1], look: [0.3, 1.25, DOOR + 1], lookTo: [0.2, 0.7, DOOR + 0.8], time: 3.4, fov: 46 });
    floorLight.intensity = 6; this.say(T, 'Está quente.', 2.2);
    yield* this.film({ from: [-0.35, 0.8, DOOR + 1.75], to: [-0.3, 0.62, DOOR + 1.3], look: [0, 0.06, DOOR + 0.9], lookTo: [-0.3, 0.06, DOOR + 0.72], time: 4.4, fov: 38 });
    this.cut('silencio');
  }
}

export class CofresInes extends Place {
  spawn = { x: 1.6, z: DOOR - 3.4, yaw: 0.4 };
  private want = 0.05;
  private rise = 0.12;
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['axe'];
    this.fog = ['#100c08', 0.045];
    this.ambient = 0.14;
    this.view = { arm: 1.6, height: 1.6, shoulder: 0.42, fov: 60, ceiling: 2.9 };
    this.water = 0.05; this.tideLine = 0.3;
    shell(this, 9, -46, DOOR, 3.2);
    portal(this, DOOR, 9, 3.2);
    const weld = roundDoor(this, DOOR, -1), hot = this.lamp(0, 1.7, DOOR - 1, '#ff9a4a', 9, 8);
    let k = 0.42; this.tick((dt) => { k = Math.min(1, k + dt / 110); weldColour(k, weld.emissive); weld.emissiveIntensity = 4 - k * 3; hot.color.copy(weld.emissive); hot.intensity = 11 * (1 - k) + 1; });
    this.clock(0, 2.94, DOOR - 0.3, Math.PI, 0.22); this.chalk(c.save.doors.cofres ?? 'traco', -2.4, 1.7, DOOR - 0.27, Math.PI, 0.7);
    // galeria de serviço: colunas, grades torcidas, escada no fundo
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { this.solid('marmore', s * 3.9, 0, -19 - i * 5, 0.7, 3.2, 0.7); if (i % 2 === 0) boxes(this, s * 4.1, -21.5 - i * 5, 0.7, 3.6, i * 3 + s + 5); }
    this.solid('ferro', -1.9, 0, -26, 3.4, 1.1, 0.2, 0.15, '#8d9490'); this.solid('ferro', 1.9, 0, -33, 3.6, 1.1, 0.2, -0.1, '#8d9490');
    this.stairs('marmore', 0, -40.5, 0, -45.6, 0, 2.6, 4.2, '#a8a08c'); for (const s of [-1, 1]) this.seg(s * 2.1, -40, s * 2.1, -46);
    this.seg(-4.5, -45.8, 4.5, -45.8); this.box('ferro', 0, 2.6, -45.8, 4, 0.6, 0.15, 0, '#8d9490');
    this.sign('SAÍDA', 0, 2.7, -40.2, 1.3, 0.34, 0, '#14181a', '#f0d060', 0.6);
    this.lamp(0, 2.7, -28, '#ffcf8a', 5, 9); this.lamp(0, 2.9, -42, '#9fc3cf', 9, 10);
    papers(this, [-4, 4, -40, -16], 40);
    this.sea(0, -30, 9, 32, { mirror: true, colour: '#0c0f0c' });
    this.hemi('#5d543c', '#14100a', 0.22);
    this.tick((dt) => { this.water += Math.sign(this.want - this.water) * Math.min(Math.abs(this.want - this.water), dt * this.rise); });
  }
  floor(_x: number, z: number): number { return z > -40.5 ? 0 : Math.min(2.6, ((-40.5 - z) / 5.1) * 2.6); }
  protected *play(): Script {
    const I = 'INÊS';
    this.host.arm(['axe'], {});
    const dark = pistolProp(this, false); dark.position.set(0.4, 0.09, DOOR - 0.75); dark.rotation.set(0, 0.8, 1.5); dark.visible = false; const low = this.lamp(0.3, 0.8, DOOR - 1.1, '#ffd2a0', 0, 5);
    storyAudio.shout(true);
    yield* this.film({ from: [-2, 1.5, DOOR - 3.8], to: [-1.4, 1.5, DOOR - 3], look: [0.6, 1.4, DOOR], time: 4.2, fov: 46 });
    this.say(I, 'Isto não foi um Gritador. Foi alguém.', 3.4);
    yield 2.6;
    dark.visible = true; low.intensity = 5; storyAudio.clank(0.4);
    yield* this.use({ x: 0.3, z: DOOR - 1.6 }, 'Ver o que passou por baixo da porta', { r: 1.6, hold: 0.6, goal: 'Aproximar-se da porta' });
    yield* this.film({ from: [0.1, 0.55, DOOR - 1.7], to: [0.25, 0.42, DOOR - 1.35], look: [0.4, 0.06, DOOR - 0.75], time: 4.6, fov: 34 });
    this.say(I, 'Cachas escuras.', 2.4);
    this.say(I, 'Tomás?', 2.2);
    yield 4.8;
    dark.visible = false;
    this.goal('');
    // 03:47, as barreiras cedem
    storyAudio.creak(1.3);
    this.say(I, 'As estacas. Não. Agora não.', 2.4);
    yield 4.4;
    storyAudio.hush(2);
    yield 2;
    this.minute = Math.max(this.minute, 330);
    storyAudio.water(1.4); storyAudio.blast(); this.host.shake(1);
    this.want = 1.62; this.rise = 0.05;
    this.say(I, 'Já não o tiro daqui. Vou por cima. Ele também há de ir.', 4);
    this.foe('runner', 0, -37, true);
    yield* this.reach({ x: 0, z: -44.2 }, 1.5, 'Fugir pela escada do fundo');
    this.cut('eco');
  }
}
