/** Material da quarentena: sacos de areia, tendas de triagem, taipais de chapa e a lancha semirrígida. */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pecaMesh } from '../../ue5/models/pecas';
import { seeded, type Place, type V3 } from '../place';
import { drawn } from '../textures';

/** saco cheio e atado: secção achatada, pontas cosidas em orelha, barriga que cede sobre o de baixo */
function sack(R: () => number): THREE.BufferGeometry {
  const b = new THREE.BoxGeometry(2, 2, 2, 12, 4, 6);
  b.deleteAttribute('uv'); b.deleteAttribute('normal');
  const g = mergeVertices(b, 1e-4), q = g.attributes.position, s = R() * 50, sag = 0.012 + R() * 0.022, twist = (R() - 0.5) * 0.12;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.abs(x), full = Math.sqrt(Math.max(0, 1 - a ** 5)), ear = a > 0.99 ? 0.014 : 0;
    const Y = y * Math.sqrt(1 - z * z * 0.47), Z = z * Math.sqrt(1 - y * y * 0.36);
    const lump = 1 + 0.07 * Math.sin(x * 5.3 + s) * Math.cos(z * 3.1 + s * 1.7) + 0.05 * Math.sin(x * 11 + z * 7 + s), fold = a > 0.7 ? Math.sin(z * 9 + s) * 0.012 * (a - 0.7) * 3 : 0;
    const X = x * 0.315 + Math.sign(x) * ear, H = 0.014 + 0.112 * full * lump, W = (0.13 + 0.065 * full) * (0.97 + 0.06 * Math.sin(x * 4 + s * 2));
    q.setXYZ(i, X, Y * H + fold - sag * Math.cos(x * 2.6) * (y < 0 ? 0.6 : 1) + twist * x * Z * 0.2, Z * W);
  }
  g.computeVertexNormals();
  return g;
}
export function bags(p: Place, x: number, y: number, z: number, w: number, rows: number, ry = 0): void {
  const R = seeded(Math.round(x * 31 + z * 17)), n = Math.max(1, Math.round(w / 0.55)), c = Math.cos(ry), s = Math.sin(ry), tones = ['#c2b189', '#a99a72', '#b5a47e', '#8f8463'];
  for (let r = 0; r < rows; r++) for (let i = 0; i < n - (r % 2); i++) {
    // os de cima, nas pontas, já escorregaram
    if (r === rows - 1 && r > 1 && R() < 0.22) continue;
    const o = (i - (n - 1) / 2 + (r % 2) / 2) * 0.55 + (R() - 0.5) * 0.07, d = (R() - 0.5) * 0.06;
    p.add('pano', sack(R).rotateZ((R() - 0.5) * 0.09).rotateX((R() - 0.5) * 0.12).rotateY(ry + (R() - 0.5) * 0.2).translate(x + o * c + d * s, y + 0.115 + r * 0.2, z - o * s + d * c), tones[Math.floor(R() * 4)]);
  }
  if (rows > 2) for (const e of [-1, 1]) { const o = e * (w / 2 + 0.05 - R() * 0.4), d = 0.42 + R() * 0.2; p.add('pano', sack(R).rotateY(ry + R() * 3).rotateX((R() - 0.5) * 0.1).translate(x + o * c + d * s, y + 0.1, z - o * s + d * c), tones[1]); }
  p.block(x, z, w, 0.55, ry);
}

/** taipal de chapa quinada, com calha em cima e em baixo; `x`, `z` ao centro */
export function taipal(p: Place, x: number, y: number, z: number, w: number, h: number, ry = 0, tint = '#8c9490'): void {
  const key = `taipal${tint}`, m = (p.root.userData[key] ??= p.paint(tint, 0.58, 0.32, 'metal')) as THREE.Material, rail = (p.root.userData.taipalCalha ??= p.paint('#4f5653', 0.6, 0.4, 'metal')) as THREE.Material;
  const n = Math.max(2, Math.round(w / 0.24)), g = new THREE.BufferGeometry(), P: number[] = [], I: number[] = [], prof: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) { const a = -w / 2 + (i / n) * w, k = w / n; prof.push([a, 0], [a + k * 0.34, 0], [a + k * 0.44, 0.04], [a + k * 0.9, 0.04]); }
  prof.push([w / 2, 0]);
  for (let i = 0; i < prof.length - 1; i++) { const [a, d] = prof[i], [b, e] = prof[i + 1], v = P.length / 3; P.push(a, 0, d, b, 0, e, b, h, e, a, h, d); I.push(v, v + 1, v + 2, v, v + 2, v + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  p.add(m, g.rotateY(ry).translate(x, y, z));
  const at = (u: number, v: number, d: number): V3 => [x + u * Math.cos(ry) + d * Math.sin(ry), y + v, z - u * Math.sin(ry) + d * Math.cos(ry)];
  for (const v of [0.02, h - 0.1]) { const [a, b, c] = at(0, v, 0.02); p.box(rail, a, b, c, w + 0.01, 0.1, 0.09, ry); }
  for (const u of [-w / 2 + 0.03, w / 2 - 0.03]) { const [a, b, c] = at(u, 0, 0.03); p.box(rail, a, b, c, 0.07, h, 0.1, ry); }
}

/** o mesmo taipal, derrubado pela água: deitado, torto e com um canto levantado */
export function fallen(p: Place, x: number, y: number, z: number, ry: number, tint = '#8c9490'): void {
  const m = p.paint(tint, 0.62, 0.3, 'metal'), W = 3.2, D = 5.2, g = new THREE.PlaneGeometry(W, D, 52, 10), q = g.attributes.position, s = Math.sin(x * 3.1) * 0.5 + 0.5;
  for (let i = 0; i < q.count; i++) { const u = q.getX(i), v = q.getY(i), f = (((u / 0.24) % 1) + 1) % 1, up = Math.max(0, (u / W + 0.5) * (v / D + 0.5) - 0.45); q.setZ(i, (f > 0.4 && f < 0.92 ? 0.04 : 0) + up * up * (1.1 + s) + Math.sin(v * 1.4 + s * 5) * 0.035); }
  g.computeVertexNormals();
  p.add(m, g.rotateX(-Math.PI / 2 + 0.03).rotateY(ry).translate(x, y, z));
}

/** tenda de triagem: lona com panos cosidos, aba, laterais enroladas, espias e estacas */
export function tent(p: Place, x: number, y: number, z: number, w: number, d: number, ry = 0): void {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.world.add(g);
  const R = seeded(Math.round(x * 7 + z * 13)), cloth = p.paint('#8b8d7d', 0.9, 0, 'tecido'), seam = p.paint('#65685b', 0.92, 0, 'tecido'), pole = p.paint('#a9aea8', 0.42, 0.55, 'metal'), rope = p.paint('#c9bf9f', 0.95, 0, 'tecido');
  const E = 2.2, T = 3.3, over = 0.22, W = w / 2 + over, L = d / 2 + 0.15, drop = (T - E) / (w / 2);
  // o pano cede entre os tubos e enruga junto às costuras
  const roof = (u: number, v: number, a: number): V3 => { const k = Math.abs(u), z0 = v * L, bay = Math.sin(((v + 1) / 2) * Math.PI * 3), hang = Math.sin(Math.min(1, k * 1.06) * Math.PI) * 0.09 * (0.55 + 0.45 * Math.abs(bay)); return [a * k * W, T + 0.03 - k * W * drop - hang + 0.012 * Math.sin(z0 * 9 + k * 5) * Math.sin(k * 14), z0]; };
  for (const a of [-1, 1]) {
    const q = new THREE.PlaneGeometry(1, 2, 18, 36), v = q.attributes.position; for (let i = 0; i < v.count; i++) v.setXYZ(i, ...roof(v.getX(i) + 0.5, v.getY(i), a)); q.computeVertexNormals(); p.add(cloth, q, null, g);
    for (const s of [-1 / 3, 1 / 3]) { const e = new THREE.PlaneGeometry(1, 0.05, 18, 1), t = e.attributes.position; for (let i = 0; i < t.count; i++) { const [X, Y, Z] = roof(t.getX(i) + 0.5, s + t.getY(i) / L, a); t.setXYZ(i, X, Y + 0.008, Z); } e.computeVertexNormals(); p.add(seam, e, null, g, false); }
    // aba recortada, com debrum, e a lateral enrolada e atada por baixo
    const h = new THREE.PlaneGeometry(2 * L, 0.26, 60, 3), t = h.attributes.position, eave = T + 0.03 - W * drop;
    for (let i = 0; i < t.count; i++) { const Z = t.getX(i), k = (0.13 - t.getY(i)) / 0.26; t.setXYZ(i, a * (W + Math.sin(Z * 6 + a) * 0.02 * k), eave - k * (0.2 + 0.06 * Math.abs(Math.sin(Z * 3.2))), Z); } h.computeVertexNormals(); p.add(cloth, h, null, g);
    const roll: THREE.Vector3[] = []; for (let i = 0; i <= 24; i++) roll.push(new THREE.Vector3(a * (w / 2 + 0.05), E - 0.13 - 0.035 * Math.abs(Math.sin(i * 0.785)), -d / 2 + (i / 24) * d)); p.add(cloth, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(roll), 40, 0.085, 9), null, g);
    for (let i = 0; i < 4; i++) p.add(seam, new THREE.TorusGeometry(0.092, 0.012, 5, 14).translate(a * (w / 2 + 0.05), E - 0.14, -d / 2 + ((i + 0.5) / 4) * d), null, g, false);
    for (const b of [-1, 0, 1]) { p.bar(pole, [a * w / 2, 0, b * d / 2], [a * w / 2, E, b * d / 2], 0.027, null, false, g); p.bar(pole, [a * w / 2, E, b * d / 2], [0, T, b * d / 2], 0.022, null, false, g); p.cyl(pole, a * w / 2, 0, b * d / 2, 0.085, 0.014, null, 12, 0.085, g); }
    p.bar(pole, [a * w / 2, E, -d / 2], [a * w / 2, E, d / 2], 0.022, null, false, g);
    for (const b of [-1, 1]) { const X = a * (w / 2 + 1.05), Z = b * (d / 2 + 0.3); p.bar(rope, [a * w / 2, E, b * d / 2], [X, 0.06, Z], 0.007, null, false, g); p.bar(pole, [X - a * 0.02, 0.12, Z], [X + a * 0.05, -0.1, Z], 0.011, null, false, g); }
  }
  p.bar(pole, [0, T, -d / 2], [0, T, d / 2], 0.022, null, false, g);
  // pano do fundo: pende da travessa, arrasta e está rasgado a um canto
  const back = new THREE.PlaneGeometry(w, 1, 56, 14), v = back.attributes.position, off = R() * 9;
  for (let i = 0; i < v.count; i++) { const X = v.getX(i), k = 0.5 - v.getY(i), top = T - Math.abs(X) * drop; v.setXYZ(i, X * (1 - 0.02 * k), top - k * (top - 0.02 - 0.05 * Math.abs(Math.sin(X * 2 + off))), -d / 2 + (Math.sin(X * 6.3 + off) * 0.055 + Math.sin(X * 14 + off * 2) * 0.02) * (0.25 + k)); }
  back.computeVertexNormals(); p.add(cloth, back, null, g);
  p.decal(drawn(256, 256, (c) => { c.fillStyle = '#d8d4c4'; c.beginPath(); c.arc(128, 128, 118, 0, 7); c.fill(); c.fillStyle = '#9c2a20'; c.fillRect(100, 44, 56, 168); c.fillRect(44, 100, 168, 56); const q = seeded(4); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${q() * 0.35})`; c.fillRect(q() * 256, q() * 256, 1 + q() * 12, 1 + q() * 3); } }), 0, 1.75, -d / 2 + 0.09, 0.8, 0.8, 0, 0, g);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const a of [-1, 1]) for (const b of [-1, 1]) p.round(x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c, 0.1);
}

const box = (w: number, h: number, d: number, b: number): THREE.BufferGeometry => { const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b, r = Math.min(x, y) * 0.35; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 6 }).translate(0, 0, -d / 2 + b); };
/** a lancha da proteção civil: semirrígida, com consola, motor fora de borda e farolim vermelho; frente em +z */
export function launch(p: Place): THREE.Group {
  const g = new THREE.Group(), put = (m: Parameters<Place['add']>[0], q: THREE.BufferGeometry) => p.add(m, q, null, g);
  const rubber = p.paint('#b8501c', 0.62, 0, 'couro'), grey = p.paint('#3a3f41', 0.72, 0, 'couro'), white = p.paint('#cfd2ca', 0.42, 0.05, 'metal'), steel = p.paint('#b9beba', 0.3, 0.8, 'metal'), black = p.paint('#15181a', 0.5, 0.1, 'metal'), rope = p.paint('#d8cfb2', 0.95, 0, 'tecido'), vinyl = p.paint('#23282b', 0.6, 0, 'couro');
  const half: V3[] = [[0.98, 0.44, -2.75], [1, 0.44, -1.2], [1, 0.44, 0.5], [0.9, 0.49, 1.7], [0.62, 0.58, 2.65], [0, 0.66, 3.2]], rim = (o = 0, dy = 0, r = 0): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3([...half.map(([x, y, z]) => new THREE.Vector3(-(x + o * (x > 0.01 ? 1 : 0)), y + dy, z + (x < 0.7 ? o * 0.9 : 0) + r)), ...half.slice(0, -1).reverse().map(([x, y, z]) => new THREE.Vector3(x + o, y + dy, z + (x < 0.7 ? o * 0.9 : 0) + r))]);
  put(rubber, new THREE.TubeGeometry(rim(), 110, 0.25, 20));
  put(black, new THREE.TubeGeometry(rim(0.235, 0.02), 110, 0.035, 7));
  for (const e of [-1, 1]) { put(grey, new THREE.CylinderGeometry(0.09, 0.252, 0.36, 20).rotateX(-Math.PI / 2).translate(e * 0.98, 0.44, -2.92)); put(black, new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16).rotateX(Math.PI / 2).translate(e * 0.98, 0.44, -3.1)); }
  const line = rim(), T = new THREE.Vector3(0, 0, 1);
  // emendas dos flutuadores, olhais e corda de borda em catenária
  for (const u of [0.1, 0.24, 0.36, 0.64, 0.76, 0.9]) { const c = line.getPointAt(u), q = new THREE.Quaternion().setFromUnitVectors(T, line.getTangentAt(u)); put(grey, new THREE.CylinderGeometry(0.2535, 0.2535, 0.11, 22, 1, true).rotateX(Math.PI / 2).applyQuaternion(q).translate(c.x, c.y, c.z)); }
  { const outer = rim(0.17, 0.16), pts: THREE.Vector3[] = []; for (let i = 0; i <= 96; i++) { const c = outer.getPointAt(0.05 + (i / 96) * 0.9), k = Math.abs(Math.sin((i / 6) * Math.PI)); c.y -= k * 0.075; pts.push(c); if (i % 6 === 0) put(black, new THREE.SphereGeometry(0.032, 8, 6).translate(c.x, c.y, c.z)); } put(rope, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.011, 5)); }
  // casco em V
  const hull = new THREE.PlaneGeometry(2, 1, 20, 40), v = hull.attributes.position;
  for (let i = 0; i < v.count; i++) { const u = v.getX(i), z = -2.62 + (v.getY(i) + 0.5) * 5.65, t = Math.max(0, (z - 0.4) / 2.65), w = 0.9 * Math.sqrt(Math.max(0.0004, 1 - t ** 2.3)), keel = -0.3 + 0.78 * t ** 2.6, k = Math.abs(u); v.setXYZ(i, u * w, keel + (0.36 + 0.16 * t - keel) * k ** 1.35 + (k > 0.55 && k < 0.75 ? -0.02 : 0), z); }
  hull.computeVertexNormals(); put(white, hull); put(white, new THREE.BoxGeometry(1.62, 0.62, 0.07).translate(0, 0.3, -2.6));
  p.box('tacto', 0, 0.42, -0.35, 1.56, 0.05, 4.4, 0, '#8b908a', g); p.box('tacto', 0, 0.43, 2.05, 1.05, 0.05, 0.7, 0, '#8b908a', g);
  // consola com vidro curvo, volante, manete e mostradores
  const side = new THREE.Shape(); side.moveTo(-0.27, 0); side.lineTo(0.3, 0); side.lineTo(0.27, 0.55); side.quadraticCurveTo(0.24, 0.84, 0.1, 0.87); side.lineTo(-0.06, 0.86); side.lineTo(-0.27, 0.66); side.closePath();
  put(white, new THREE.ExtrudeGeometry(side, { depth: 0.84, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -0.42).rotateY(-Math.PI / 2).translate(0, 0.47, 0.58));
  { const hatch = box(0.6, 0.5, 0.03, 0.012).translate(0, 0.8, 0.9); put(white, hatch); put(black, new THREE.BoxGeometry(0.62, 0.52, 0.006).translate(0, 0.8, 0.888)); for (const e of [-0.2, 0.2]) put(steel, new THREE.BoxGeometry(0.07, 0.03, 0.02).translate(e, 1.06, 0.9)); put(steel, new THREE.TorusGeometry(0.03, 0.007, 6, 16).translate(0, 0.6, 0.922)); put(rubber, new THREE.BoxGeometry(0.905, 0.07, 0.62).translate(0, 0.66, 0.57)); }
  put(black, new THREE.BoxGeometry(0.72, 0.012, 0.24).rotateX(-0.76).translate(0, 1.245, 0.395));
  for (const [i, x] of [-0.24, -0.08, 0.08, 0.24].entries()) { put(steel, new THREE.TorusGeometry(0.052, 0.008, 6, 22).rotateX(-0.76 - Math.PI / 2 + Math.PI).translate(x, 1.257, 0.386)); put(p.glow('#5fae86', i === 1 ? 1.1 : 0.15), new THREE.CylinderGeometry(0.044, 0.044, 0.004, 20).rotateX(-0.76).translate(x, 1.254, 0.388)); }
  put(black, new THREE.TorusGeometry(0.17, 0.016, 8, 30).rotateX(0.75).translate(-0.12, 1.1, 0.2)); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, m = new THREE.Matrix4().makeRotationX(0.75).setPosition(-0.12, 1.1, 0.2); put(steel, new THREE.CylinderGeometry(0.009, 0.009, 0.165, 6).translate(0, 0.082, 0).rotateZ(a).applyMatrix4(m)); }
  put(black, new THREE.BoxGeometry(0.06, 0.1, 0.12).translate(0.3, 1.12, 0.3)); put(steel, new THREE.CylinderGeometry(0.011, 0.011, 0.2, 8).rotateX(-0.4).translate(0.3, 1.24, 0.26)); put(black, new THREE.SphereGeometry(0.03, 12, 8).translate(0.3, 1.33, 0.22));
  { const s = new THREE.PlaneGeometry(1, 1, 18, 5), q = s.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) * 2, k = q.getY(i) + 0.5; q.setXYZ(i, u * (0.44 - 0.05 * k), 1.3 + k * 0.44 * (1 - 0.12 * u ** 6), 0.72 - Math.abs(u) ** 2.6 * 0.24 - k * 0.17); } s.computeVertexNormals(); p.add(new THREE.MeshStandardMaterial({ color: '#8fb0b4', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }), s, null, g, false);
    const rail: THREE.Vector3[] = []; for (let i = 0; i <= 18; i++) { const u = -1 + i / 9; rail.push(new THREE.Vector3(u * 0.4, 1.755 - 0.05 * u ** 6, 0.56 - Math.abs(u) ** 2.6 * 0.24)); } put(steel, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.46, 1.0, 0.42), ...rail, new THREE.Vector3(0.46, 1.0, 0.42)]), 60, 0.013, 8)); }
  // banco corrido de piloto
  put(white, box(0.8, 0.5, 0.42, 0.02).translate(0, 0.72, -0.62)); put(vinyl, box(0.86, 0.13, 0.48, 0.045).translate(0, 1.02, -0.62)); put(vinyl, box(0.86, 0.3, 0.1, 0.04).rotateX(-0.12).translate(0, 1.27, -0.86)); for (const e of [-1, 1]) put(steel, new THREE.CylinderGeometry(0.014, 0.014, 0.4, 8).translate(e * 0.36, 1.13, -0.88));
  // motor: capô, risca, coluna, placa e hélice
  put(black, box(0.42, 0.44, 0.6, 0.09).translate(0, 1.14, -2.86)); put(white, box(0.425, 0.06, 0.605, 0.028).translate(0, 1.08, -2.86)); put(black, box(0.3, 0.16, 0.42, 0.04).translate(0, 0.87, -2.84)); put(black, box(0.16, 1.0, 0.24, 0.05).translate(0, 0.32, -2.88)); put(black, new THREE.BoxGeometry(0.3, 0.015, 0.4).translate(0, 0.02, -2.95)); put(steel, new THREE.BoxGeometry(0.34, 0.34, 0.05).translate(0, 0.6, -2.67));
  put(black, new THREE.CylinderGeometry(0.06, 0.045, 0.42, 14).rotateX(Math.PI / 2).translate(0, -0.18, -2.92)); for (let i = 0; i < 3; i++) put(steel, new THREE.SphereGeometry(0.1, 10, 6).scale(0.55, 1, 0.12).rotateY(0.5).translate(0, 0.12, 0).rotateZ(i * 2.094).translate(0, -0.18, -3.12));
  // arco de luzes
  const arch = new THREE.CatmullRomCurve3(([[-0.86, 0.6, -2.2], [-0.82, 1.4, -2.02], [-0.72, 2.02, -1.92], [-0.5, 2.13, -1.9], [0.5, 2.13, -1.9], [0.72, 2.02, -1.92], [0.82, 1.4, -2.02], [0.86, 0.6, -2.2]] as V3[]).map((q) => new THREE.Vector3(...q)), false, 'catmullrom', 0.35);
  put(steel, new THREE.TubeGeometry(arch, 70, 0.026, 10)); for (const e of [-1, 1]) p.bar(steel, [e * 0.79, 1.6, -1.97], [e * 0.86, 0.62, -1.55], 0.018, null, false, g); p.bar(black, [0.55, 2.14, -1.9], [0.62, 3.3, -2.05], 0.006, null, false, g); put(black, new THREE.CylinderGeometry(0.02, 0.026, 0.14, 10).translate(0.555, 2.2, -1.905));
  put(black, new THREE.CylinderGeometry(0.075, 0.085, 0.04, 20).translate(-0.6, 2.13, -1.9)); put(p.glow('#ff2a1a', 4), new THREE.SphereGeometry(0.066, 18, 10, 0, 6.283, 0, 1.6).scale(1, 1.4, 1).translate(-0.6, 2.15, -1.9));
  const text = drawn(1024, 160, (c) => { c.fillStyle = '#f0ebdc'; c.font = '700 104px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PROTEÇÃO CIVIL', 512, 84); const R = seeded(6); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(0,0,0,${R() * 0.6})`; c.fillRect(R() * 1024, R() * 160, 2 + R() * 26, 1 + R() * 3); } });
  if (text) for (const e of [-1, 1]) { const q = new THREE.CylinderGeometry(0.2525, 0.2525, 1.9, 10, 1, true, -0.5, 1).rotateZ(Math.PI / 2), n = q.attributes.uv; for (let i = 0; i < n.count; i++) n.setXY(i, 1 - n.getY(i), n.getX(i)); q.rotateX(0.62); if (e > 0) q.rotateY(Math.PI / 2); else q.rotateY(-Math.PI / 2); const o = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ map: text, transparent: true, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); o.position.set(e, 0.44, -0.4); o.name = 'letras'; g.add(o); }
  // o que vai a bordo
  for (const [id, x, y, z, ry, k, rx] of [['colete', 0.5, 0.52, 1.35, 2.2, 1, -1.35], ['colete', -0.42, 0.52, 1.6, 0.6, 1, -1.4], ['jerrican', 0.52, 0.47, -1.7, 0.3, 1, 0], ['jerrican', 0.5, 0.47, -1.36, 0.1, 1, 0], ['arcaFerr', -0.42, 0.47, -1.55, 1.7, 0.8, 0], ['boia', 0.02, 0.5, 2.0, 0.4, 0.85, -1.5]] as const) { const m = pecaMesh(id, k); if (!m) continue; m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); g.add(m); }
  const l = p.lamp(-0.6, 2.35, -1.9, '#ff3a22', 6, 13, g); l.name = 'farolim';
  p.tick((_, t) => { l.intensity = 2.5 + 5 * Math.max(0, Math.sin(t * 2.4)); });
  return g;
}
