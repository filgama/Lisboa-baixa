/** Peças que aparecem em mais do que um lugar. */
import * as THREE from 'three';
import { barkRoot } from './mare';
import type { Place, V3 } from '../place';
import { seeded } from '../place';
import { propMesh, prop, type PropId } from '../../ue5/models/library';
import { tramModel } from '../../baixa/environment.js';
import { peca } from '../../ue5/models/pecas';
import { weather } from '../../baixa/decay.js';

export function crate(p: Place, x: number, y: number, z: number, s = 0.7, ry = 0, solid = true): void {
  if (peca('caixote')) p.pecas.add('caixote', [x, y, z, ry, s]);
  else { p.box('madeira', x, y, z, s, s, s, ry, '#b08a5c'); for (const k of [0, s - 0.07]) p.box('madeira', x, y + k, z, s + 0.05, 0.08, s + 0.05, ry, '#7d5c38'); }
  if (solid) p.block(x, z, s, s, ry);
}
export function bags(p: Place, x: number, y: number, z: number, w: number, rows: number, ry = 0): void {
  const R = seeded(Math.round(x * 31 + z * 17)), n = Math.max(1, Math.round(w / 0.55)), c = Math.cos(ry), s = Math.sin(ry);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n - (r % 2); i++) {
    const o = (i - (n - 1) / 2 + (r % 2) / 2) * 0.55 + (R() - 0.5) * 0.05;
    p.add('pano', new THREE.SphereGeometry(0.3, 9, 6).scale(1.05, 0.42, 0.68).rotateY(ry + (R() - 0.5) * 0.25).translate(x + o * c, y + 0.12 + r * 0.21, z - o * s), R() < 0.5 ? '#b9a67c' : '#a4956f');
  }
  p.block(x, z, w, 0.55, ry);
}
/** maca de campanha */
export function cot(p: Place, x: number, y: number, z: number, ry = 0): void {
  p.box('pano', x, y + 0.48, z, 0.72, 0.07, 1.9, ry, '#c9cbbd');
  const c = Math.cos(ry), s = Math.sin(ry), q = (a: number, b: number, h: number): V3 => [x + a * c + b * s, y + h, z - a * s + b * c];
  for (const a of [-0.36, 0.36]) { p.bar('ferro', q(a, -0.98, 0.5), q(a, 0.98, 0.5), 0.02, '#b8bcb8'); for (const b of [-0.7, 0.7]) p.bar('ferro', q(a, b, 0), q(-a, b, 0.5), 0.017, '#b8bcb8'); }
  p.block(x, z, 0.75, 1.9, ry);
}
/** tenda de triagem */
export function tent(p: Place, x: number, y: number, z: number, w: number, d: number, ry = 0): void {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.world.add(g);
  const cloth = p.paint('#8f9183', 0.93), fold = (q: THREE.PlaneGeometry, k: number): THREE.PlaneGeometry => { const v = q.attributes.position; for (let i = 0; i < v.count; i++) { const X = v.getX(i), Y = v.getY(i); v.setZ(i, Math.sin(X * 5.1 + Y * 0.8) * k * 0.4 + Math.sin(X * 11 + 2) * k * 0.2 - Math.cos((Y / d) * 3.1) * k); } q.computeVertexNormals(); return q; };
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) p.bar('ferro', [a * w / 2, 0, b * d / 2], [a * w / 2, 2.2, b * d / 2], 0.035, '#c4c8c4', false, g);
    p.add(cloth, fold(new THREE.PlaneGeometry(w * 0.6, d + 0.3, 14, 14), 0.1).rotateX(-Math.PI / 2).rotateZ(-a * 0.55).translate(a * w * 0.25, 2.62, 0), null, g); p.bar('ferro', [0, 3.3, -d / 2], [0, 3.3, d / 2], 0.03, '#8d928c', false, g); for (const b of [-1, 1]) p.bar('ferro', [a * w / 2, 2.2, b * d / 2], [0, 3.3, b * d / 2], 0.025, '#8d928c', false, g);
  }
  p.add(cloth, fold(new THREE.PlaneGeometry(w, 2.2, 40, 4), 0.05).translate(0, 1.1, -d / 2), null, g);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const a of [-1, 1]) for (const b of [-1, 1]) p.round(x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c, 0.1);
}
/** a lancha da proteção civil, com farolim vermelho; frente em +z */
export function launch(p: Place): THREE.Group {
  const g = new THREE.Group(), hull = new THREE.Shape();
  hull.moveTo(-1, -2.6); hull.lineTo(1, -2.6); hull.lineTo(1.05, 0.8); hull.quadraticCurveTo(0.95, 2.4, 0, 3.4); hull.quadraticCurveTo(-0.95, 2.4, -1.05, 0.8); hull.closePath();
  const side = new THREE.ExtrudeGeometry(hull, { depth: 0.75, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, 0.42, 0);
  p.add(p.paint('#d6d9d2', 0.45), side, null, g);
  p.box(p.paint('#c4561d', 0.5), 0, 0.3, -0.5, 2.2, 0.16, 4.3, 0, null, g);
  p.box('soalho', 0, 0.44, -0.6, 1.7, 0.05, 3.6, 0, null, g);
  p.box(p.paint('#e2e4dc', 0.4), 0, 0.45, 0.55, 1.2, 0.85, 0.5, 0, null, g);
  p.add(new THREE.MeshStandardMaterial({ color: '#8fb0b4', roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), new THREE.PlaneGeometry(1.3, 0.6).rotateX(-0.45).translate(0, 1.55, 0.7), null, g);
  p.box(p.paint('#17191a', 0.6), 0, 0.3, -2.75, 0.5, 1.05, 0.5, 0, null, g);
  p.bar('ferro', [-0.6, 0.5, -1.9], [-0.6, 2.2, -1.9], 0.03, '#d0d4d0', false, g);
  p.box(p.glow('#ff2a1a', 4), -0.6, 2.2, -1.9, 0.14, 0.14, 0.14, 0, null, g);
  const l = p.lamp(-0.6, 2.35, -1.9, '#ff3a22', 6, 13, g); l.name = 'farolim';
  p.tick((_, t) => { l.intensity = 2.5 + 5 * Math.max(0, Math.sin(t * 2.4)); });
  return g;
}
/** a pistola do jogo, com cachas claras (Inês) ou escuras (Tomás) */
export const pistolProp = (p: Place, light: boolean, parent: THREE.Object3D = p.world): THREE.Group => {
  const g = new THREE.Group();
  const real = p.ctx.host.gun?.('pistol');
  if (real) g.add(real); else p.box(p.paint('#23262a', 0.35, 0.8), 0, 0.02, 0, 0.034, 0.035, 0.22, 0, null, g);
  const wood = p.paint(light ? '#e2cfa2' : '#24150d', 0.5);
  for (const s of [-1, 1]) p.add(wood, new THREE.BoxGeometry(0.004, 0.074, 0.038).rotateX(0.24).translate(s * 0.0168, -0.028, -0.014), null, g);
  parent.add(g);
  return g;
};
export function candle(p: Place, x: number, y: number, z: number, h = 0.16): void {
  p.cyl(p.paint('#d8caa0', 0.6), x, y, z, 0.028, h, null, 8);
  p.add(FLAME, new THREE.SphereGeometry(0.016, 6, 6).scale(1, 2.2, 1).translate(x, y + h + 0.03, z), null, p.world, false);
}
const FLAME = new THREE.MeshBasicMaterial({ color: '#ffb347' });
FLAME.userData.keep = true;
export function rubble(p: Place, x: number, y: number, z: number, r: number, n = 16, s = 'estuque' as Parameters<Place['add']>[0]): void {
  const R = seeded(Math.round(x * 71 + z * 37));
  for (let i = 0; i < n; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * r, k = 0.08 + R() * 0.24; p.add(s, sett(R, k).rotateX(R() * 3).rotateY(R() * 3).translate(x + Math.cos(a) * q, y + k * 0.25, z + Math.sin(a) * q), i % 4 ? ['#8b8271', '#776d5c', '#9a907c'][i % 3] : '#6d4534'); }
}

/** cópias de um adereço; cada uma leva posição, rotação e escala */
export type Spray = [x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number];
export function many(p: Place, id: PropId, part: string, list: Spray[], parent: THREE.Object3D = p.world): void {
  const q = prop(id, part);
  if (!q || !list.length) return;
  const m = new THREE.InstancedMesh(q.geo, q.mat, list.length), o = new THREE.Object3D();
  o.rotation.order = 'YXZ';
  list.forEach(([x, y, z, rx, ry, rz, s], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = m.receiveShadow = !p.ctx.soft; m.userData.espalhado = true;
  m.computeBoundingSphere();
  parent.add(m);
}
/** hera a cobrir um pano de parede: canto, direção na horizontal, largura e altura; mais densa em baixo */
export function hera(p: Place, x: number, y: number, z: number, ry: number, w: number, h: number, n: number, seed = 1, parent?: THREE.Object3D, hole?: (u: number, v: number) => boolean): void {
  const R = seeded(seed), a: Spray[] = [], b: Spray[] = [], c = Math.cos(ry), s = Math.sin(ry), stems = Math.max(2, Math.round(w / 1.1)), way: Array<[number, number]> = [], bark = p.paint('#6a5a45', 0.95);
  const at = (u: number, v: number, o: number): V3 => [x + u * c + o * s, y + v, z - u * s + o * c];
  // caules que sobem colados à pedra e se dividem; as folhas nascem deles
  const grow = (u0: number, v0: number, len: number, r: number, lean: number, deep: number): void => {
    const pts: THREE.Vector3[] = []; let u = u0, v = v0; const k = Math.max(4, Math.round(len / 0.35));
    for (let i = 0; i <= k; i++) { if (Math.abs(u) > w / 2 + 0.1 || v > h || (i && hole?.(u, v))) break; pts.push(new THREE.Vector3(...at(u, v, 0.03))); for (let q = 0; q < (deep ? 3 : 1 + i / 4); q++) way.push([u + (R() - 0.5) * 0.3, v + (R() - 0.5) * 0.35]); if (deep < 2 && i > 1 && R() < 0.3) grow(u, v, (len - i * 0.35) * (0.3 + R() * 0.4), r * 0.55, lean + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.5), deep + 1); u += Math.sin(lean) * 0.35 + (R() - 0.5) * 0.16; v += Math.cos(lean) * 0.35; lean = lean * 0.9 + (R() - 0.5) * 0.35; }
    if (pts.length > 2 && typeof document !== 'undefined') { const C = new THREE.CatmullRomCurve3(pts), N = pts.length * 2, g = new THREE.TubeGeometry(C, N, r, 4), q = g.attributes.position; for (let i = 0; i <= N; i++) { const o = C.getPointAt(i / N), t = 1 - 0.88 * (i / N); for (let j = 0; j < 5; j++) { const e = i * 5 + j; q.setXYZ(e, o.x + (q.getX(e) - o.x) * t, o.y + (q.getY(e) - o.y) * t, o.z + (q.getZ(e) - o.z) * t); } } p.add(bark, g, null, parent, false); }
  };
  for (let i = 0; i < stems; i++) { const u = ((i + 0.3 + R() * 0.4) / stems - 0.5) * w; let v = 0; while (v < h && hole?.(u, v)) v += 0.2; grow(u, v, h * (0.45 + R() * 0.6), 0.015, (R() - 0.5) * 0.5, 0); }
  const m = Math.min(way.length, Math.round(n * 0.95)); for (let i = 0; i < m; i++) { const [u, v] = way[Math.floor(R() * way.length)]; if (v < 0 || v > h || hole?.(u, v)) continue; const q = at(u, v, 0.03 + R() * 0.07); (R() < 0.72 ? b : a).push([...q, Math.PI / 2 + (R() - 0.5) * 0.4, ry + (R() - 0.5) * 0.4, R() * 6.28, 0.5 + R() * 0.6]); }
  many(p, 'hera', 'viva', b, parent); many(p, 'hera', 'seca', a, parent);
}
/** tufos de musgo a escorrer */
export function moss(p: Place, at: V3[], size: number, seed = 3, parent?: THREE.Object3D): void {
  const R = seeded(seed);
  // almofadas baixas e esfiapadas, baças: nada de esferas
  const tint = ['#3b4a22', '#4d5a2a', '#2e3a1f'].map((c) => p.paint(c, 0.97));
  for (const [x, y, z] of at) for (let k = 0; k < 5; k++) {
    const r = size * (0.32 + R() * 0.4), g = new THREE.IcosahedronGeometry(r, 4), a = g.attributes.position, s = R() * 40;
    for (let i = 0; i < a.count; i++) { const X = a.getX(i) / r, Y = a.getY(i) / r, Z = a.getZ(i) / r, f = 0.72 + 0.2 * Math.sin(X * 4.1 + s) * Math.cos(Z * 3.7 + s) + 0.14 * Math.sin(X * 11 + Y * 9 + s) * Math.sin(Z * 12 - s) + 0.1 * Math.sin(X * 29 + s) * Math.sin(Y * 31) * Math.sin(Z * 27 + s); a.setXYZ(i, a.getX(i) * f, a.getY(i) * f * (Y < 0 ? 0.9 : 0.42), a.getZ(i) * f * 0.8); }
    g.computeVertexNormals();
    p.add(tint[k % 3], g.translate(x + (R() - 0.5) * size * 2.6, y - k * size * 0.08, z + (R() - 0.5) * size), null, parent);
  }
  many(p, 'hera', 'viva', at.map(([x, y, z]) => [x, y - size * 0.5, z, 1.3 + R() * 0.5, R() * 6.28, R() * 6.28, size * 1.9]), parent);
}
/** raiz grossa que levanta a calçada */
export const root = (p: Place, pts: V3[], r: number, seed = 5): void => barkRoot(p, pts, r, seed);
/** pedras da calçada arrancadas */
const sett = (R: () => number, s: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), q = g.attributes.position, seen = new Map<string, number[]>(), a = 0.75 + R() * 0.5, b = 0.6 + R() * 0.4;
  for (let i = 0; i < q.count; i++) {
    const v = [q.getX(i), q.getY(i), q.getZ(i)], k = v.join(), l = Math.hypot(...v) || 1;
    // cantos gastos e faces lascadas; os vértices iguais mexem juntos
    const j = seen.get(k) ?? v.map((e) => e * (1 - 0.34 * Math.max(0, l - 0.5)) + (R() - 0.5) * 0.17); seen.set(k, j);
    q.setXYZ(i, j[0] * s * a, j[1] * s * b, j[2] * s);
  }
  g.computeVertexNormals(); return g;
};
export function cobbles(p: Place, x: number, y: number, z: number, r: number, n: number): void {
  const R = seeded(Math.round(x * 13 + z * 7));
  for (let i = 0; i < n; i++) { const a = R() * 6.283, d = R() * r, s = 0.07 + R() * 0.075; p.add('lioz', sett(R, s).rotateX(R() * 2).rotateY(R() * 3).translate(x + Math.cos(a) * d, y + s * 0.18, z + Math.sin(a) * d), R() < 0.3 ? '#5c5a55' : '#cfc7b5'); }
}
/** o 28 descarrilado: sujo, sem luz, com ferro retorcido à frente */
export function tram(p: Place, x: number, y: number, z: number, yaw: number, solid = true): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.set(0.1, yaw, 0.24, 'YXZ');
  p.world.add(g);
  if (typeof document !== 'undefined') {
    const t = tramModel() as THREE.Group;
    t.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!m?.color) return; m.color.multiplyScalar(m.color.r > 0.8 && m.color.b < 0.4 ? 0.62 : 0.5); m.roughness = Math.min(0.9, m.roughness + 0.25); m.emissiveIntensity = 0; });
    weather(t as never); g.add(t);
    hera(p, 1.18, 0.7, 0.4, Math.PI / 2, 6, 1.6, 34, 11, g); hera(p, -1.18, 0.7, -0.6, -Math.PI / 2, 5, 1.2, 20, 12, g);
    for (let i = 0; i < 5; i++) p.bar('ferro', [-0.8 + i * 0.35, 0.5, 4.1], [-1 + i * 0.5, 0.9 + (i % 3) * 0.35, 4.8 + (i % 2) * 0.4], 0.025, '#7a4a2c', false, g);
  }
  if (solid) p.block(x, z, 2.7, 8.6, yaw);
  return g;
}
/** adereço único, pousado */
export function put(p: Place, id: PropId, part: string, x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0): THREE.Mesh | null {
  const m = propMesh(id, part);
  if (m) { m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.scale.setScalar(s); p.world.add(m); }
  return m;
}
