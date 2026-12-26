/** O que se apanha pelo caminho, com forma de coisa verdadeira: lata de primeiros socorros, caixas de cartuchos e balas, jerricã. */
import * as THREE from 'three';
import { pecaMesh } from '../models/pecas';
import type { WorldPickupKind } from './pickups';

type G = CanvasRenderingContext2D;
const mats = new Map<string, THREE.MeshStandardMaterial>();
const mat = (key: string, o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => { let m = mats.get(key); if (!m) { m = new THREE.MeshStandardMaterial(o); m.userData.keep = true; mats.set(key, m); } return m; };
function draw(w: number, h: number, f: (g: G) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d') as G); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.keep = true; return t;
}
const rnd = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
/** riscos, lascas e ferrugem por cima de uma chapa pintada */
function wear(g: G, w: number, h: number, seed: number, rust: string, n = 60): void {
  const R = rnd(seed); for (let i = 0; i < n; i++) { const e = R() < 0.6, x = e ? (R() < 0.5 ? R() * 14 : w - R() * 14) : R() * w, y = e ? R() * h : R() < 0.5 ? R() * 12 : h - R() * 12, r = 1 + R() * 6; g.fillStyle = rust; g.globalAlpha = 0.35 + R() * 0.6; g.beginPath(); for (let k = 0; k < 7; k++) g.lineTo(x + Math.cos(k * 0.9) * r * (0.5 + R()), y + Math.sin(k * 0.9) * r * (0.5 + R())); g.fill(); }
  g.globalAlpha = 0.3; g.strokeStyle = '#2a2018'; for (let i = 0; i < n * 0.6; i++) { const x = R() * w, y = R() * h, a = R() * 6, l = 6 + R() * 50; g.lineWidth = 0.5 + R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.globalAlpha = 1;
}
const round = (w: number, h: number, d: number, r: number) => { const s = new THREE.Shape(), x = w / 2 - r, z = d / 2 - r; s.absarc(x, z, r, 0, Math.PI / 2, false); s.absarc(-x, z, r, Math.PI / 2, Math.PI, false); s.absarc(-x, -z, r, Math.PI, Math.PI * 1.5, false); s.absarc(x, -z, r, Math.PI * 1.5, Math.PI * 2, false); const b = Math.min(0.006, h * 0.3); return new THREE.ExtrudeGeometry(s, { depth: h - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 5 }).rotateX(-Math.PI / 2).translate(0, b, 0); };
const cast = (m: THREE.Mesh) => { m.castShadow = m.receiveShadow = true; return m; };

function medkit(): THREE.Object3D {
  const o = new THREE.Group(), paint = mat('lata', { color: '#c9c8bb', roughness: 0.42, metalness: 0.15 }), steel = mat('fecho', { color: '#8b8d88', roughness: 0.35, metalness: 0.3 });
  o.add(cast(new THREE.Mesh(round(0.31, 0.075, 0.22, 0.025), paint))); const lid = cast(new THREE.Mesh(round(0.316, 0.04, 0.226, 0.027), paint)); lid.position.y = 0.079; o.add(lid);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.2).rotateX(-Math.PI / 2), mat('cruz', { roughness: 0.45, metalness: 0.1, map: draw(512, 352, (g) => { g.fillStyle = '#d2d1c4'; g.fillRect(0, 0, 512, 352); g.fillStyle = '#9e241c'; g.fillRect(216, 48, 80, 212); g.fillRect(150, 114, 212, 80); g.font = '600 27px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('PRIMEIROS SOCORROS', 256, 316); wear(g, 512, 352, 41, '#6a3f22'); const q = g.createRadialGradient(256, 176, 90, 256, 176, 310); q.addColorStop(0, 'rgba(60,50,30,0)'); q.addColorStop(1, 'rgba(60,50,30,.5)'); g.fillStyle = q; g.fillRect(0, 0, 512, 352); }) })); top.position.y = 0.1195; top.receiveShadow = true; o.add(top);
  for (const x of [-0.09, 0.09]) { const f = cast(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.042, 0.008), steel)); f.position.set(x, 0.077, 0.116); o.add(f); }
  const h = cast(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.05, 0, 0], [-0.045, 0, 0.03], [0.045, 0, 0.03], [0.05, 0, 0]].map((v) => new THREE.Vector3(...(v as [number, number, number])))), 20, 0.005, 8), steel)); h.position.set(0, 0.05, 0.112); o.add(h);
  return o;
}
const brass = () => mat('latao', { color: '#a87d38', roughness: 0.3, metalness: 0.3 }), lead = () => mat('cobre', { color: '#8a4a2c', roughness: 0.38, metalness: 0.3 });
/** um cartucho ou uma bala, de pé; r e h em metros */
function round1(kind: 'shell' | 'pistol' | 'rifle'): THREE.Group {
  const o = new THREE.Group(), L = (p: Array<[number, number]>, m: THREE.Material) => o.add(cast(new THREE.Mesh(new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 14), m)));
  if (kind === 'shell') { L([[0, 0], [0.0112, 0], [0.0112, 0.002], [0.0102, 0.003], [0.0102, 0.016]], brass()); L([[0.01, 0.016], [0.01, 0.062], [0.0085, 0.065], [0.003, 0.062], [0, 0.062]], mat('plastico', { color: '#8e1f18', roughness: 0.45 })); }
  else if (kind === 'pistol') { L([[0, 0], [0.006, 0], [0.006, 0.0014], [0.0052, 0.002], [0.0058, 0.0032], [0.0058, 0.0225]], brass()); L([[0.0056, 0.0225], [0.0054, 0.026], [0.0036, 0.0305], [0, 0.0325]], lead()); }
  else { L([[0, 0], [0.006, 0], [0.006, 0.0016], [0.005, 0.0024], [0.0059, 0.004], [0.0056, 0.042], [0.0041, 0.047], [0.0041, 0.054]], brass()); L([[0.0039, 0.054], [0.0038, 0.062], [0.0018, 0.074], [0, 0.077]], lead()); }
  return o;
}
function ammo(kind: 'shell' | 'pistol' | 'rifle'): THREE.Object3D {
  const o = new THREE.Group(), R = rnd(kind.length * 991), W = kind === 'shell' ? 0.14 : 0.13, D = kind === 'shell' ? 0.115 : 0.085, H = kind === 'shell' ? 0.058 : kind === 'rifle' ? 0.062 : 0.03, col = { shell: '#7c2a20', pistol: '#5b5a3c', rifle: '#50422f' }[kind], txt = { shell: ['CAÇA 12', '25 CARTUCHOS'], pistol: ['.45 ACP', '50 MUNIÇÕES'], rifle: ['7,62', '20 MUNIÇÕES'] }[kind];
  const card = mat(`cartao-${kind}`, { color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide, map: draw(512, 200, (g) => { g.fillStyle = col; g.fillRect(0, 0, 512, 200); g.fillStyle = '#d9c99c'; g.fillRect(0, 26, 512, 9); g.fillRect(0, 165, 512, 9); g.font = '700 72px Georgia, serif'; g.textAlign = 'center'; g.fillText(txt[0], 256, 112); g.font = '600 27px Arial, sans-serif'; g.fillText(txt[1], 256, 150); wear(g, 512, 200, 17 + kind.length, '#b39a6d', 90); }) });
  const wall = (w: number, x: number, z: number, ry: number) => { const m = cast(new THREE.Mesh(new THREE.BoxGeometry(w, H, 0.0025), card)); m.position.set(x, H / 2, z); m.rotation.y = ry; o.add(m); };
  wall(W, 0, D / 2, 0); wall(W, 0, -D / 2, Math.PI); wall(D, W / 2, 0, Math.PI / 2); wall(D, -W / 2, 0, -Math.PI / 2);
  const flap = cast(new THREE.Mesh(new THREE.BoxGeometry(W, 0.002, D).translate(0, 0, -D / 2), card)); flap.position.set(0, H, -D / 2); flap.rotation.x = 0.55; o.add(flap);
  const nx = kind === 'shell' ? 5 : 8, nz = kind === 'shell' ? 4 : 5, one = round1(kind), parts = one.children as THREE.Mesh[];
  // as da caixa vão em cópias; as soltas ficam deitadas ao lado
  const at: THREE.Matrix4[] = []; for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (R() > 0.2) at.push(new THREE.Matrix4().makeTranslation(((i + 0.5) / nx - 0.5) * (W - 0.008), kind === 'shell' ? 0.003 : 0.001, ((k + 0.5) / nz - 0.5) * (D - 0.008)));
  for (let i = 0; i < 6; i++) { const a = R() * 6.28, d = 0.1 + R() * 0.1; at.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, R() * 6.28, 'YXZ')).premultiply(new THREE.Matrix4().makeRotationY(R() * 6.28)).setPosition(Math.cos(a) * d, kind === 'shell' ? 0.0112 : 0.006, Math.sin(a) * d)); }
  for (const p of parts) { const m = new THREE.InstancedMesh(p.geometry, p.material, at.length); at.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = true; o.add(m); }
  o.scale.setScalar(1.35); return o;
}
function jerrycan(): THREE.Object3D {
  const o = new THREE.Group(), m = mat('jerrica', { color: '#5f2a1f', roughness: 0.5, metalness: 0.2 }), W = 0.3, H = 0.4, D = 0.13, s = new THREE.Shape();
  s.moveTo(-W / 2 + 0.03, 0); s.lineTo(W / 2 - 0.03, 0); s.quadraticCurveTo(W / 2, 0, W / 2, 0.03); s.lineTo(W / 2, H - 0.09); s.lineTo(W / 2 - 0.07, H - 0.01); s.lineTo(-W / 2 + 0.03, H - 0.01); s.quadraticCurveTo(-W / 2, H - 0.01, -W / 2, H - 0.04); s.lineTo(-W / 2, 0.03); s.quadraticCurveTo(-W / 2, 0, -W / 2 + 0.03, 0);
  o.add(cast(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: D - 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 4 }).translate(0, 0.012, -D / 2 + 0.02), m)));
  const bar = (pts: number[][], r: number) => o.add(cast(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(v[0], v[1], v[2])), false, 'catmullrom', 0.1), 12, r, 8), m)));
  for (const z of [-0.035, 0, 0.035]) bar([[-0.1, H, z], [-0.09, H + 0.035, z], [0.03, H + 0.035, z], [0.04, H, z]], 0.008);
  for (const z of [-D / 2 - 0.001, D / 2 + 0.001]) { bar([[-0.09, 0.07, z], [0.09, 0.31, z]], 0.009); bar([[0.09, 0.07, z], [-0.09, 0.31, z]], 0.009); }
  const cap = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.04, 18), mat('tampa', { color: '#77746a', roughness: 0.4, metalness: 0.3 }))); cap.position.set(W / 2 - 0.045, H - 0.02, 0); cap.rotation.z = -0.85; o.add(cap);
  return o;
}
/** estojo aberto com as ampolas e as seringas que a missão pede; nulo sem modelos */
export function insulinModel(): THREE.Object3D | null {
  const box = pecaMesh('bolsa', 1.7);
  if (!box) return null;
  const o = new THREE.Group(); o.add(box);
  for (const [id, x, y, z, ry, s, rz] of [['frasco', 0.2, 0, 0.06, 0.3, 0.75, 0], ['frasco', 0.255, 0, -0.01, 1, 0.75, 0], ['seringa', -0.01, 0.002, 0.2, 0.25, 1.35, 0], ['seringa', 0.04, 0.002, 0.25, -0.1, 1.35, 0]] as const) { const m = pecaMesh(id, s); if (m) { m.position.set(x, y, z); m.rotation.set(0, ry, rz); o.add(m); } }
  return o;
}
/** o mesmo objeto nos níveis com anel no chão, à escala com que se veem de longe */
export const looseModel = (kind: WorldPickupKind): THREE.Object3D | null => (kind === 'insulin' ? insulinModel() : kind === 'medkit' ? pecaMesh('socorros', 1.1) : kind === 'ammo_fuel' ? pecaMesh('jerrican', 1.25) : null);
/** null quando a forma antiga já serve */
export function findModel(kind: WorldPickupKind): THREE.Object3D | null {
  return kind === 'medkit' ? medkit() : kind === 'ammo_shotgun' ? ammo('shell') : kind === 'ammo_pistol' ? ammo('pistol') : kind === 'ammo_rifle' ? ammo('rifle') : kind === 'ammo_fuel' ? pecaMesh('jerrican', 1.25) ?? jerrycan() : kind === 'insulin' ? insulinModel() : null;
}
let spark: THREE.SpriteMaterial | null = null;
/** brilho breve que chama o olhar sem denunciar o jogo */
export function glint(): THREE.Sprite {
  spark ??= new THREE.SpriteMaterial({ color: '#fff1cf', transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, map: draw(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 40); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.15, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'lighter'; for (const [w, h] of [[60, 2.2], [2.2, 60]]) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(64, 64, w, h, 0, 0, 7); g.fill(); } }) });
  spark.userData.keep = true; const s = new THREE.Sprite(spark.clone()); s.scale.setScalar(0); return s;
}
