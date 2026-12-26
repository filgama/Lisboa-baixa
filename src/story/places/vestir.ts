/** Peças que vestem os lugares: lampiões, roupa estendida, janelas com relevo, capeamentos, tubos e papéis. */
import * as THREE from 'three';
import { peca } from '../../ue5/models/pecas';
import { seeded, type Place } from '../place';
import { drawn } from '../textures';

type V3 = [number, number, number];
const FIRE = new THREE.MeshBasicMaterial({ color: '#ffc46a' }); FIRE.userData.keep = true;

/** lampião de petróleo; `y` é o tampo onde assenta */
export function lantern(p: Place, x: number, y: number, z: number, s = 1, ry = 0.4): void {
  const at = (g: THREE.BufferGeometry) => g.scale(s, s, s).rotateY(ry).translate(x, y, z), tin = p.paint('#4c4236', 0.45, 0.75), rust = p.paint('#5d3521', 0.7, 0.5);
  const lathe = (pts: Array<[number, number]>, n = 28) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n);
  p.add(rust, at(lathe([[0, 0], [0.078, 0], [0.083, 0.008], [0.083, 0.045], [0.07, 0.062], [0.035, 0.07], [0.032, 0.09], [0, 0.09]])));
  p.add(tin, at(lathe([[0.05, 0.215], [0.052, 0.225], [0.03, 0.245], [0.032, 0.27], [0.044, 0.275], [0.03, 0.295], [0, 0.3]])));
  for (const k of [-1, 1]) p.add(tin, at(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.07, 0.04], [0.088, 0.09], [0.084, 0.2], [0.04, 0.262]].map(([a, b]) => new THREE.Vector3(a * k, b, 0))), 14, 0.0065, 7)));
  for (const h of [0.115, 0.185]) p.add(tin, at(new THREE.TorusGeometry(0.056, 0.0025, 5, 24).rotateX(Math.PI / 2).translate(0, h, 0)));
  p.add(tin, at(new THREE.TorusGeometry(0.086, 0.003, 5, 26, Math.PI).rotateX(-0.9).translate(0, 0.2, 0)));
  const glass = new THREE.MeshStandardMaterial({ color: '#ffe0a8', roughness: 0.08, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, emissive: '#ff9a3c', emissiveIntensity: 0.5 });
  p.add(glass, at(lathe([[0.032, 0.09], [0.05, 0.115], [0.056, 0.15], [0.05, 0.19], [0.036, 0.216]])), null, p.world, false);
  p.add(FIRE, at(new THREE.SphereGeometry(0.011, 10, 10).scale(1.2, 2.6, 0.6).translate(0, 0.128, 0)), null, p.world, false);
  p.glare(x, y + 0.13 * s, z, '#ffa648', 0.75 * s, 0.5);
}

/** lençóis numa corda: caem com pregas e mexem-se com o vento */
export function linen(p: Place, a: V3, b: V3, sheets: Array<[at: number, w: number, h: number, colour: string]>): THREE.Group {
  const g = new THREE.Group(), L = Math.hypot(b[0] - a[0], b[2] - a[2]), ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), sag = (k: number) => -Math.sin(k * Math.PI) * L * 0.03;
  g.position.set(...a); g.rotation.y = ry; p.world.add(g);
  const rope = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3((i / 8) * L, sag(i / 8) + ((b[1] - a[1]) * i) / 8, 0)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(rope, 24, 0.006, 5), p.paint('#8d8877', 0.9)));
  const wave: Array<{ g: THREE.BufferGeometry; base: Float32Array; h: number; s: number }> = [];
  sheets.forEach(([k, w, h, c], n) => {
    const q = new THREE.PlaneGeometry(w, h, 26, 16).translate(0, -h / 2, 0), v = q.attributes.position, R = seeded(n * 13 + 5), f = 9 + R() * 7, o = R() * 6;
    for (let i = 0; i < v.count; i++) { const x = v.getX(i), d = -v.getY(i) / h; v.setZ(i, (Math.sin(x * f + o + d * 0.9) * 0.032 + Math.sin(x * f * 2.3 + o) * 0.012) * (0.35 + d)); v.setX(i, x * (1 - d * 0.05 * Math.cos(x * 3))); v.setY(i, v.getY(i) + (1 - d) * -Math.abs(Math.sin(((x / w) + 0.5) * Math.PI * 2)) * 0.035); }
    q.computeVertexNormals();
    const m = p.mesh(q, new THREE.MeshStandardMaterial({ map: cloth(), color: c, roughness: 0.85, side: THREE.DoubleSide }), k * L, sag(k) + (b[1] - a[1]) * k, 0, g);
    m.frustumCulled = false;
    for (const e of [-1, 0, 1]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.07, 0.022).translate(k * L + e * w * 0.46, sag(k) + 0.008, 0), p.paint('#a5814f', 0.8)));
    wave.push({ g: q, base: (v.array as Float32Array).slice(), h, s: o });
  });
  p.tick((_, t) => { for (const w of wave) { const v = w.g.attributes.position; for (let i = 0; i < v.count; i++) { const d = -w.base[i * 3 + 1] / w.h, x = w.base[i * 3]; v.setZ(i, w.base[i * 3 + 2] + (Math.sin(t * 1.9 + w.s + d * 1.6 + x) * 0.5 + 0.5 + Math.sin(t * 5.1 + x * 4 + d * 3) * 0.12) * d * d * 0.24); } v.needsUpdate = true; } });
  return g;
}
let clothMap: THREE.Texture | null | undefined;
function cloth(): THREE.Texture | null {
  return clothMap !== undefined ? clothMap : (clothMap = drawn(256, 256, (g, n) => {
    const R = seeded(3); g.fillStyle = '#e4e0d4'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < n; i += 2) { g.fillStyle = `rgba(60,56,44,${R() * 0.09})`; g.fillRect(i, 0, 1, n); g.fillRect(0, i, n, 1); }
    for (let i = 0; i < 16; i++) { const x = R() * n, y = R() * n, r = 10 + R() * 46, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(80,66,40,${0.05 + R() * 0.16})`); q.addColorStop(1, 'rgba(80,66,40,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); }
    const e = g.createLinearGradient(0, n * 0.7, 0, n); e.addColorStop(0, 'rgba(40,44,30,0)'); e.addColorStop(1, 'rgba(40,44,30,.45)'); g.fillStyle = e; g.fillRect(0, 0, n, n);
  }));
}
/** capeamento de pedra em cima de um muro */
export function coping(p: Place, x: number, y: number, z: number, w: number, t = 0.52, ry = 0): void {
  const n = Math.max(1, Math.round(w / 0.9)), R = seeded(Math.round(x * 31 + z * 7 + y));
  for (let i = 0; i < n; i++) {
    const q = new THREE.Shape(); q.moveTo(-t / 2, 0); q.lineTo(t / 2, 0); q.lineTo(t / 2, 0.055); q.lineTo(0.03, 0.12); q.lineTo(-0.03, 0.12); q.lineTo(-t / 2, 0.055); q.closePath();
    p.add('lioz', new THREE.ExtrudeGeometry(q, { depth: w / n - 0.012, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1 }).rotateY(Math.PI / 2).rotateZ((R() - 0.5) * 0.012).translate(-w / 2 + (i * w) / n, (R() - 0.5) * 0.012, 0).rotateY(ry).translate(x, y, z), '#a8a392');
  }
}
/** janela ou porta com cantaria, caixilho recuado e vidro; `y` é o peitoril e a normal é +z antes de rodar */
export function sash(p: Place, x: number, y: number, z: number, ry: number, w = 1.05, h = 1.9, o: { balcony?: boolean; board?: number; lit?: string; door?: boolean } = {}): void {
  const at = (g: THREE.BufferGeometry) => g.rotateY(ry).translate(x, y, z), B = (s: Parameters<Place['add']>[0], cx: number, cy: number, cz: number, bw: number, bh: number, bd: number, tint: string | null = null) => p.add(s, at(new THREE.BoxGeometry(bw, bh, bd).translate(cx, cy + bh / 2, cz)), tint);
  const st = '#b9b09a', R = seeded(Math.round(x * 17 + y * 5 + z * 23));
  for (const e of [-1, 1]) B('lioz', e * (w / 2 + 0.09), -0.02, 0.05, 0.18, h + 0.06, 0.16, st);
  B('lioz', 0, h, 0.055, w + 0.36, 0.2, 0.18, st); B('lioz', 0, h + 0.2, 0.09, w + 0.5, 0.07, 0.27, st);
  if (!o.door) B('lioz', 0, -0.14, 0.09, w + 0.44, 0.13, 0.26, st);
  B(o.lit ? p.glow(o.lit, 0.5) : p.paint('#0a1012', 0.12, 0.2), 0, 0, 0.005, w, h, 0.02);
  const wood = ['#3c4a3e', '#51402f', '#5b5a50'][Math.floor(R() * 3)];
  for (const e of [-0.5, 0, 0.5]) B('madeira', e * (w - 0.05), 0, 0.035, 0.055, h, 0.05, wood);
  for (let k = 0; k <= 4; k++) B('madeira', 0, (k / 4) * (h - 0.05), 0.032, w, k % 4 ? 0.03 : 0.055, 0.04, wood);
  if (o.door) B('madeira', 0, 0, 0.034, w, h * 0.42, 0.045, wood);
  for (let k = 0; k < (o.board ?? 0); k++) p.add('madeira', at(new THREE.BoxGeometry(w + 0.34, 0.17, 0.03).rotateZ((R() - 0.5) * 0.3).translate((R() - 0.5) * 0.1, h * ((k + 0.6) / ((o.board ?? 1) + 0.2)), 0.155)), '#a88a62');
  if (o.balcony) {
    B('lioz', 0, -0.2, 0.32, w + 0.9, 0.11, 0.66, st);
    for (const e of [-1, 1]) B('lioz', e * (w / 2 + 0.1), -0.42, 0.18, 0.14, 0.22, 0.34, st);
    const W = w + 0.78, iron = p.paint('#1d2322', 0.5, 0.6), n = Math.round(W / 0.12);
    for (let i = 0; i <= n; i++) p.add(iron, at(new THREE.CylinderGeometry(0.008, 0.008, 0.92, 6).translate(-W / 2 + (i / n) * W, 0.37, 0.6)));
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) p.add(iron, at(new THREE.CylinderGeometry(0.008, 0.008, 0.92, 6).translate((e * W) / 2, 0.37, 0.12 + i * 0.12)));
    for (const v of [-0.05, 0.83]) { B(iron, 0, v, 0.6, W, 0.03, 0.03); for (const e of [-1, 1]) B(iron, (e * W) / 2, v, 0.33, 0.03, 0.03, 0.56); }
    for (let i = 0; i < Math.round(W / 0.36); i++) p.add(iron, at(new THREE.TorusGeometry(0.075, 0.007, 5, 16).translate(-W / 2 + 0.2 + i * 0.36, 0.64, 0.6)));
  }
}
/** tubo de queda com abraçadeiras */
export function pipe(p: Place, pts: V3[], r = 0.05, tint = '#6d6a5e'): void {
  p.add('ferro', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), false, 'catmullrom', 0.05), pts.length * 8, r, 10), tint);
  for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], up = Math.abs(b[1] - a[1]) > Math.hypot(b[0] - a[0], b[2] - a[2]); for (const k of [0.25, 0.75]) p.add('ferro', new THREE.CylinderGeometry(r * 1.3, r * 1.3, 0.05, 12).applyQuaternion(up ? new THREE.Quaternion() : new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize())).translate(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k), tint); }
}
/** papéis molhados no chão */
export function papers(p: Place, x: number, y: number, z: number, w: number, d: number, n: number, seed = 1): void {
  const R = seeded(seed * 97 + 3), tex = drawn(128, 180, (g, a, b) => { g.fillStyle = '#c9c3ae'; g.fillRect(0, 0, a, b); g.fillStyle = 'rgba(30,30,28,.6)'; g.fillRect(12, 12, 74, 9); for (let i = 0; i < 17; i++) g.fillRect(12, 32 + i * 8, 60 + R() * 44, 2.4); const q = g.createRadialGradient(90, 130, 4, 90, 130, 80); q.addColorStop(0, 'rgba(70,56,30,.5)'); q.addColorStop(1, 'rgba(70,56,30,0)'); g.fillStyle = q; g.fillRect(0, 0, a, b); });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(0.21, 0.297, 4, 4), v = g.attributes.position, a = R() * 5; for (let k = 0; k < v.count; k++) v.setZ(k, Math.max(0, Math.sin(v.getX(k) * 14 + a) * 0.012 + Math.sin(v.getY(k) * 9 + a) * 0.012)); g.computeVertexNormals(); p.add(m, g.rotateX(-Math.PI / 2).rotateY(R() * 6.3).translate(x + (R() - 0.5) * w, y + 0.006 + i * 0.0004, z + (R() - 0.5) * d), null, p.world, false, true); }
}
/** guarnição de madeira de um vão; `ry` 0 para vãos em paredes ao longo de x */
export function casing(p: Place, x: number, y: number, z: number, ry: number, w: number, h: number, t = 0.3, tint = '#5f4b34'): void {
  const B = (cx: number, cy: number, bw: number, bh: number, bd: number) => p.add('madeira', new THREE.BoxGeometry(bw, bh, bd).translate(cx, cy + bh / 2, 0).rotateY(ry).translate(x, y, z), tint);
  for (const e of [-1, 1]) { B(e * (w / 2 + 0.05), 0, 0.14, h + 0.06, t); B(e * (w / 2 + 0.055), 0, 0.17, 0.24, t + 0.03); }
  B(0, h, w + 0.28, 0.14, t); B(0, h + 0.14, w + 0.38, 0.045, t + 0.07);
}
/** esplanada abandonada: mesa redonda, cadeiras tombadas e chapéu fechado */
export function terrace(p: Place, x: number, y: number, z: number, seed = 1): void {
  const R = seeded(seed * 31 + 7), iron = p.paint('#59605c', 0.4, 0.5), seat = p.paint(['#7a2f26', '#2f4a43', '#8a7a4c'][seed % 3], 0.6);
  if (peca('mesaEsplanada')) {
    const tip = seed % 2 > 0;
    p.pecas.add('mesaEsplanada', tip ? [x, y + 0.34, z, R() * 6, 1, 0, 1.45] : [x, y, z, R() * 6]);
    if (!tip) p.pecas.add(seed % 3 ? 'chavena' : 'vinho', [x + 0.1, y + 0.735, z - 0.08, R() * 6]);
    for (let c = 0; c < 3; c++) { const a = c * 2.1 + R() * 1.2, d = 0.72 + R() * 0.55, down = R() < 0.5; p.pecas.add('cadeiraEsplanada', [x + Math.cos(a) * d, y + (down ? 0.2 : 0), z + Math.sin(a) * d, down ? R() * 6 : -a - Math.PI / 2 + (R() - 0.5) * 0.9, 1, down ? -1.5 : 0]); }
    p.block(x, z, 0.7, 0.7);
    return;
  }
  const M = new THREE.Matrix4(), put = (g: THREE.BufferGeometry, m: THREE.Matrix4, k: THREE.Material) => p.add(k, g.applyMatrix4(m));
  const tip = seed % 2 ? 1.45 : 0, table = new THREE.Matrix4().compose(new THREE.Vector3(x, y + (tip ? 0.36 : 0), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6, tip)), new THREE.Vector3(1, 1, 1));
  put(new THREE.CylinderGeometry(0.36, 0.36, 0.022, 32).translate(0, 0.72, 0), table, iron); put(new THREE.CylinderGeometry(0.022, 0.022, 0.7, 12).translate(0, 0.36, 0), table, iron); put(new THREE.CylinderGeometry(0.06, 0.22, 0.035, 24).translate(0, 0.018, 0), table, iron);
  for (let c = 0; c < 3; c++) {
    const a = R() * 6.28, d = 0.75 + R() * 0.6, down = R() < 0.6;
    M.compose(new THREE.Vector3(x + Math.cos(a) * d, y + (down ? 0.22 : 0), z + Math.sin(a) * d), new THREE.Quaternion().setFromEuler(new THREE.Euler(down ? -1.57 : 0, R() * 6, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
    const m = M.clone(), tube = (pts: V3[]) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), false, 'catmullrom', 0.2), 26, 0.011, 7), m, iron);
    for (const e of [-1, 1]) { tube([[e * 0.2, 0, 0.2], [e * 0.19, 0.44, 0.17], [e * 0.19, 0.45, -0.17], [e * 0.2, 0, -0.22]]); }
    tube([[-0.19, 0.44, -0.17], [-0.19, 0.78, -0.24], [0, 0.88, -0.26], [0.19, 0.78, -0.24], [0.19, 0.44, -0.17]]);
    for (let k = 0; k < 6; k++) put(new THREE.BoxGeometry(0.37, 0.01, 0.05).translate(0, 0.455, -0.16 + k * 0.064), m, seat);
    for (let k = 0; k < 3; k++) put(new THREE.BoxGeometry(0.36, 0.045, 0.01).rotateX(-0.2).translate(0, 0.6 + k * 0.08, -0.205 - k * 0.016), m, seat);
  }
  p.block(x, z, 0.7, 0.7);
}
/** rodapé, friso e sanca moldados à volta de uma sala; `gaps` são os vãos: [lado, de, até], lado 0 = z menor, 1 = x maior, 2 = z maior, 3 = x menor */
export function mouldings(p: Place, x0: number, x1: number, z0: number, z1: number, y: number, h: number, gaps: Array<[number, number, number]> = [], tint = '#8f8770', rail = 0): void {
  const strip = (side: number, a: number, b: number, y0: number, hh: number, t: number): void => {
    const m = (a + b) / 2, l = b - a; if (l < 0.05) return;
    if (side % 2) p.box('estuque', side === 1 ? x1 - t / 2 : x0 + t / 2, y0, m, t, hh, l, 0, tint); else p.box('estuque', m, y0, side ? z1 - t / 2 : z0 + t / 2, l, hh, t, 0, tint);
  };
  for (let side = 0; side < 4; side++) {
    const [lo, hi] = side % 2 ? [z0, z1] : [x0, x1], cut = gaps.filter((g) => g[0] === side).sort((a, b) => a[1] - b[1]); let at = lo;
    for (const [, a, b] of [...cut, [side, hi, hi] as [number, number, number]]) { for (const [q, hh, t] of [[0, 0.17, 0.03], [0.17, 0.025, 0.042], [0.195, 0.02, 0.022]]) strip(side, at, a, y + q, hh, t); if (rail) { strip(side, at, a, y + rail, 0.05, 0.034); strip(side, at, a, y + rail + 0.05, 0.02, 0.05); } at = b; }
    for (const [q, hh, t] of [[-0.2, 0.03, 0.035], [-0.17, 0.05, 0.06], [-0.12, 0.05, 0.1], [-0.07, 0.07, 0.15]]) strip(side, lo, hi, y + h + q, hh, t);
  }
}
