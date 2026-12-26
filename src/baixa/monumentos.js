// Os grandes edifícios e monumentos fora do Terreiro do Paço: Estação do Rossio, Teatro D. Maria II, Elevador de Santa Justa e Rossio.
// Tudo em geometria: nada de vãos pintados. Cada função recebe `kit` (materiais e auxiliares de landmarks.js).
import * as THREE from 'three';
import { boxAt, merge } from './util.js';
import { girdle } from './vaos.js';
import { ball, capital, cyl } from './cantaria.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const arc = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const tube = (P, r, z = 0, n = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => V(p[0], p[1], p[2] ?? z)), closed, 'centripetal'), P.length * 2, r, n, closed);
/** cabo torcido em pedra ao longo de um caminho: a marca do manuelino */
function rope(P, r, z) {
  const c = new THREE.CatmullRomCurve3(P.map(p => V(p[0], p[1], z)), false, 'centripetal'), L = c.getLength(), n = Math.ceil(L / .11), o = [];
  for (let s = 0; s < 2; s++) { const Q = []; for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPointAt(t), d = c.getTangentAt(t), a = t * L * 7.5 / (r * 10) + s * Math.PI; Q.push(V(p.x - d.y * Math.cos(a) * r * .55, p.y + d.x * Math.cos(a) * r * .55, z + Math.sin(a) * r * .55)); } o.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Q), n, r * .62, 5)); }
  return o;
}
const path = P => { const h = new THREE.Path(); P.forEach((p, i) => i ? h.lineTo(...p) : h.moveTo(...p)); h.closePath(); return h; };
const wall = (P, holes, d, z) => { const s = new THREE.Shape(P.map(p => new THREE.Vector2(...p))); s.holes = holes.map(path); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, z); };

// contornos de vão: `g` afasta a linha do vão para fora, para as molduras
const ferradura = (cx, cy, r, g = 0) => { const a = .62, R = r + g; return [[cx - Math.cos(a) * R, 0], ...arc(cx, cy, R, R, Math.PI + a, -a, 30), [cx + Math.cos(a) * R, 0]]; };
const abatido = (cx, w, h, g = 0) => { const W = w / 2 + g, H = h + g; return [[cx - W, 0], [cx - W, H - 1.5], ...arc(cx - W * .42, H - 1.5, W * .58, 1.05, Math.PI, Math.PI * .56, 7), [cx - W * .2, H - .38], [cx, H + g * .7], [cx + W * .2, H - .38], ...arc(cx + W * .42, H - 1.5, W * .58, 1.05, Math.PI * .44, 0, 7), [cx + W, H - 1.5], [cx + W, 0]]; };
const trilobo = (cx, y0, w, h, g = 0) => { const W = w / 2 + g, y = y0 + h - 1.1; return [[cx - W, y0], ...arc(cx - W * .55, y, W * .45, W * .5, Math.PI, Math.PI * .28, 7), ...arc(cx, y + W * .42, W * .5, W * .62, Math.PI * .92, Math.PI * .08, 10), ...arc(cx + W * .55, y, W * .45, W * .5, Math.PI * .72, 0, 7), [cx + W, y0]]; };

/** Estação do Rossio (José Luís Monteiro, 1890): oito portas, nove janelas, torreão do relógio */
export function estacao({ group, lioz, glass, wood, carve, H }) {
  const a = [-338.5, -401.4], b = [-312.8, -364], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) + Math.PI, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, P = [], G = [], M = [], X = L / 2, F = 1.5;
  const doors = [-19.7, -15, -10.3, 10.3, 15, 19.7], horse = [-4.15, 4.15], wins = [-19.7, -15, -10.3, -5.1, 0, 5.1, 10.3, 15, 19.7], piers = [-22.2, -17.35, -12.65, -8, 8, 12.65, 17.35, 22.2];
  P.push(wall([[-X, 0], [X, 0], [X, 9.7], [-X, 9.7]], [...doors.map(c => abatido(c, 2.7, 7.1)), ...horse.map(c => ferradura(c, 5.15, 3.05))], .9, F - .9), wall([[-X, 9.7], [X, 9.7], [X, 19], [-X, 19]], wins.map(c => trilobo(c, 11.1, 2.1, 5)), .7, F - .7));
  P.push(...[-X + .3, X - .3].map(u => boxAt(u, 9.6, F / 2, .6, 19.2, F - .1)), boxAt(0, 19, F / 2, L, .2, F));
  G.push(new THREE.PlaneGeometry(L - .4, 18.6).translate(0, 9.4, F - 1.0));
  for (const c of horse) {
    const R = 3.05, S = g => ferradura(c, 5.15, R, g); P.push(tube(S(.1), .13, F + .02), ...rope(S(.42), .17, F + .1), tube(S(.72), .1, F + .06), tube(S(.98).slice(2, -2), .16, F + .08));
    // folhagem na arquivolta e florão no topo
    for (let i = 0; i < 22; i++) { const q = Math.PI + .5 - i / 21 * (Math.PI + 1), k = R + .72; P.push(ball(c + Math.cos(q) * k, 5.15 + Math.sin(q) * k, F + .1, .13, 1, 1, .8)); }
    P.push(tube([[c, 9.0], [c, 9.7], [c, 10.3]], .14, F + .16), ball(c, 10.35, F + .2, .26));
    M.push(boxAt(c, 2.1, F - .86, 5.3, .16, .1), boxAt(c, 5.0, F - .86, 6.2, .2, .1), ...[-1.8, -.6, .6, 1.8].map(u => boxAt(c + u, 2.6, F - .86, .1, 5.2, .1)), ...[-2, -1, 0, 1, 2].map(u => boxAt(c + u, 6.6, F - .86, .07, 3.2, .07)));
  }
  // nicho de D. Sebastião entre as ferraduras
  P.push(...[[-.55, 0], [.55, 0]].map(([u]) => cyl(u, 2.2, F + .15, .09, .09, 3.2, 8)), boxAt(0, 2.1, F + .2, 1.5, .24, .7), new THREE.ConeGeometry(.75, 1.7, 6).translate(0, 6.3, F + .2), ball(0, 7.25, F + .2, .13)); { const s = carve('viriato', 1.0, 0, 2.25, F + .25); if (s) P.push(s); }
  for (const c of doors) { const S = g => abatido(c, 2.7, 7.1, g); P.push(tube(S(.1), .11, F + .02), ...rope(S(.4), .13, F + .08), tube(S(.66), .09, F + .05), ball(c, 8.05, F + .14, .24), tube([[c, 7.7], [c, 8.7]], .09, F + .12)); M.push(boxAt(c, 2.5, F - .86, 2.7, .14, .1), boxAt(c, 5.1, F - .86, 2.7, .16, .1), boxAt(c, 3.5, F - .86, .14, 7, .1), ...[-.68, .68].map(u => boxAt(c + u, 3.5, F - .86, .07, 7, .07))); }
  for (const c of wins) { const S = g => trilobo(c, 11.1, 2.1, 5, g); P.push(tube(S(.08), .1, F + .02), ...rope(S(.34), .11, F + .07), tube([[c - 1.5, 15.2], [c - 1.42, 16.1], [c - .7, 16.75], [c, 17.7], [c + .7, 16.75], [c + 1.42, 16.1], [c + 1.5, 15.2]], .11, F + .1), ball(c, 17.85, F + .12, .2), ball(c - 1.5, 15.1, F + .1, .16), ball(c + 1.5, 15.1, F + .1, .16));
    M.push(boxAt(c, 13.5, F - .66, .16, 5.2, .1), boxAt(c, 12.6, F - .66, 2.1, .1, .08), boxAt(c, 14.6, F - .66, 2.1, .12, .08));
    // balcão de pedra rendilhada
    P.push(boxAt(c, 10.95, F + .35, 3, .2, .9), boxAt(c, 12.0, F + .72, 3, .14, .16), ...[-1.05, 0, 1.05].map(u => new THREE.CylinderGeometry(.16, .05, .5, 8).translate(c + u, 10.6, F + .3)), ...[-1.13, -.38, .38, 1.13].map(u => new THREE.TorusGeometry(.32, .055, 5, 14).translate(c + u, 11.48, F + .72)), ...[-1.46, -.75, 0, .75, 1.46].map(u => boxAt(c + u, 11.48, F + .72, .09, .95, .12))); }
  for (const c of piers) { const Q = Array.from({ length: 40 }, (_, i) => [c, .9 + i * .46]); P.push(boxAt(c, .45, F + .3, .95, .9, .8), boxAt(c, 9.4, F + .1, .62, 18.6, .4), ...rope(Q, .2, F + .38), boxAt(c, 9.7, F + .3, .9, .5, .7), boxAt(c, 19.0, F + .3, .9, .5, .7), ...[0, 1, 2].map(i => new THREE.CylinderGeometry(.16 - i * .02, .3 - i * .05, .7, 6).translate(c, 19.6 + i * .65, F + .25)), new THREE.ConeGeometry(.15, 1.2, 6).translate(c, 22.1, F + .25), ball(c, 22.7, F + .25, .13)); }
  // cordões, cornija e platibanda aberta
  P.push(...[[9.35, .18], [9.75, .3], [18.35, .16], [18.8, .34], [19.05, .5]].map(([y, d]) => boxAt(0, y, F + d / 2 - .3, L, .2, d + .6)), ...rope([[-X, 10.08], [0, 10.08], [X, 10.08]], .12, F + .2), boxAt(0, 20.35, F + .1, L, .16, .34), boxAt(0, 19.3, F + .1, L, .2, .34));
  for (let u = -X + .5; u < X - .3; u += .86) if (Math.abs(u) > 3.3) P.push(new THREE.TorusGeometry(.36, .07, 5, 14).translate(u, 19.82, F + .1), boxAt(u + .43, 19.82, F + .1, .09, 1, .16));
  // corpo do relógio e coruchéu
  P.push(boxAt(0, 21.9, F - .9, 5.4, 5.8, 2.6), girdle(0, F - .9, 5.4, 2.6, [[24.5, 0], [24.6, .16], [24.8, .22], [24.9, .4], [25.05, .42], [25.06, -2]]), new THREE.TorusGeometry(1.35, .16, 8, 32).translate(0, 22.3, F + .42), new THREE.TorusGeometry(1.7, .08, 6, 32).translate(0, 22.3, F + .42));
  P.push(...[-2.5, 2.5].flatMap(u => [...rope(Array.from({ length: 12 }, (_, i) => [u, 19.4 + i * .5]), .2, F + .42), new THREE.ConeGeometry(.28, 2.2, 6).translate(u, 26.1, F + .2), ball(u, 27.3, F + .2, .16)]), new THREE.CylinderGeometry(.55, 1.9, 1.7, 8).translate(0, 25.9, F - .9), new THREE.CylinderGeometry(.5, .55, 1.6, 8).translate(0, 27.5, F - .9), new THREE.ConeGeometry(.62, 3, 8).translate(0, 29.8, F - .9), new THREE.TorusGeometry(.5, .045, 5, 20).translate(0, 31.8, F - .9), new THREE.TorusGeometry(.5, .045, 5, 20).rotateY(Math.PI / 2).translate(0, 31.8, F - .9), new THREE.TorusGeometry(.5, .045, 5, 20).rotateX(Math.PI / 2).translate(0, 31.8, F - .9));
  for (let i = 0; i < 12; i++) { const q = i * Math.PI / 6; M.push(new THREE.BoxGeometry(.07, .24, .05).translate(0, 1.04, 0).rotateZ(q).translate(0, 22.3, F + .47)); } M.push(new THREE.BoxGeometry(.08, .9, .05).translate(0, .4, 0).rotateZ(-.52).translate(0, 22.3, F + .5), new THREE.BoxGeometry(.11, .62, .05).translate(0, .26, 0).rotateZ(-2.17).translate(0, 22.3, F + .5));
  P.push(new THREE.CylinderGeometry(1.33, 1.33, .06, 32).rotateX(Math.PI / 2).translate(0, 22.3, F + .42));
  group(x, z, ry, [[lioz, P], [glass, G], [wood, M]], H(x, z) - .1);
}

/** Teatro Nacional D. Maria II (Lodi, 1846): pórtico jónico de seis colunas com Apolo e as musas no frontão */
export function teatro({ group, block, carve, lioz, recesso, wood, H }) {
  const P = [], D = [], M = [], HC = 9.7, Y = 1.65, Z = 5.4, sx = [-7.4, -4.44, -1.48, 1.48, 4.44, 7.4];
  for (let i = 0; i < 9; i++) P.push(boxAt(0, Y - .09 - i * .183, 2.6 + i * .19, 18.6 + i * .16, .184, 7.6 + i * .38));
  for (const x of sx) {
    const f = new THREE.LatheGeometry([[.60, 0], [.605, 2.2], [.585, 4.8], [.55, 7], [.51, 8.6]].map(q => new THREE.Vector2(...q)), 40), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - .05 * (.5 + .5 * Math.cos(a * 20)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } f.computeVertexNormals();
    P.push(f.translate(x, Y + .42, Z), boxAt(x, Y + .09, Z, 1.6, .18, 1.6), new THREE.TorusGeometry(.66, .11, 8, 28).rotateX(Math.PI / 2).translate(x, Y + .27, Z), new THREE.TorusGeometry(.6, .06, 6, 28).rotateX(Math.PI / 2).translate(x, Y + .43, Z), new THREE.CylinderGeometry(.62, .5, .26, 24).translate(x, Y + HC - .55, Z), boxAt(x, Y + HC - .12, Z, 1.42, .2, 1.36), boxAt(x, Y + HC - .3, Z, 1.36, .14, 1.16));
    for (const e of [-1, 1]) for (const s of [-1, 1]) P.push(tube(Array.from({ length: 26 }, (_, i) => { const t = i / 25, r = .31 * (1 - t * .86), q = Math.PI / 2 - t * 11 * e; return [x + e * .56 + Math.cos(q) * r, Y + HC - .56 + Math.sin(q) * r]; }), .05, Z + s * .58, 5)); for (const e of [-1, 1]) P.push(new THREE.CylinderGeometry(.25, .25, 1.12, 14).rotateX(Math.PI / 2).translate(x + e * .56, Y + HC - .56, Z));
  }
  for (const x of [-7.4, 7.4]) P.push(boxAt(x, Y + HC / 2, 1.1, 1.1, HC, .9), boxAt(x, Y + HC - .2, 1.1, 1.4, .4, 1.1));
  const T = Y + HC; // entablamento e frontão
  P.push(girdle(0, 2.9, 16.2, 6.2, [[T - .02, -.2], [T, .02], [T + .35, .02], [T + .36, .07], [T + .7, .07], [T + .74, .16], [T + .84, .16], [T + .86, 0], [T + 1.55, 0], [T + 1.6, .12], [T + 1.7, .3], [T + 1.78, .34], [T + 1.8, .62], [T + 1.96, .66], [T + 2.06, .78], [T + 2.12, .78], [T + 2.13, -6]]), boxAt(0, T + 1, 2.9, 16.1, 2, 6.1));
  for (let i = 0; i < 40; i++) P.push(boxAt(-8.1 + i * .415, T + 1.66, 6.12, .2, .16, .22));
  const W = 8.85, R = 3.75, B = T + 2.12; { const s = new THREE.Shape([[-W, 0], [W, 0], [0, R]].map(p => new THREE.Vector2(...p))); P.push(new THREE.ExtrudeGeometry(s, { depth: 5.2, bevelEnabled: false }).translate(0, B, .3)); D.push(new THREE.ShapeGeometry(new THREE.Shape([[-W + 1.4, .28], [W - 1.4, .28], [0, R - .5]].map(p => new THREE.Vector2(...p)))).translate(0, B, 5.52)); }
  const sl = Math.hypot(W, R), an = Math.atan2(R, W); for (const e of [-1, 1]) for (const [o, h, d] of [[.0, .2, 1.35], [.2, .16, 1.55], [-.18, .16, 1.05]]) P.push(new THREE.BoxGeometry(sl + .3, h, d).rotateZ(-e * an).translate(e * W / 2 - e * Math.sin(an) * -o, B + R / 2 + o * Math.cos(an), 5.4 + d / 2 - .55));
  // Apolo ao centro, as musas de pé e sentadas até aos rios nos cantos
  const rel = [['gloria', 1.42, 0, 0], ['valor', 1.15, -1.5, .1], ['genio', 1.15, 1.5, -.1], ['dama', .95, -2.75, .25], ['dama', .95, 2.75, -.3], ['valor', .82, -3.9, .25], ['genio', .82, 3.9, -.25], ['rio', .92, 5.5, 0], ['rio', .92, -5.5, Math.PI]];
  for (const [n, k, x, r] of rel) { const g = carve(n, k, 0, 0, 0, r); if (!g) continue; g.computeBoundingBox(); P.push(g.scale(1, 1, .55).translate(x, B + .3 - g.boundingBox.min.y, 5.85)); }
  const top = carve('navegador', 1.75, 0, B + R + .9, 4.6), ta = carve('dama', 1.35, -W + .5, B + .95, 4.6), me = carve('dama', 1.35, W - .5, B + .95, 4.6, -.4); if (top) P.push(top, ta, me); P.push(boxAt(0, B + R + .35, 4.6, 1.5, 1.1, 1.4), boxAt(-W + .5, B + .45, 4.6, 1.2, 1, 1.2), boxAt(W - .5, B + .45, 4.6, 1.2, 1, 1.2));
  // parede do fundo com três portas e as sobrejanelas
  P.push(wall([[-8.85, 0], [8.85, 0], [8.85, T + .2], [-8.85, T + .2]], [-5.9, -2.95, 0, 2.95, 5.9].flatMap(x => [[[x - .8, Y + .02], [x - .8, Y + 3.4], [x + .8, Y + 3.4], [x + .8, Y + .02]], [[x - .75, Y + 5.2], [x - .75, Y + 7.9], [x + .75, Y + 7.9], [x + .75, Y + 5.2]]]), .6, -.4));
  for (const x of [-5.9, -2.95, 0, 2.95, 5.9]) { P.push(...[[Y + 3.5, 2.1, .2], [Y + 3.85, 2.3, .14], [Y + 8.05, 2, .2], [Y + 5.1, 2, .16]].map(([y, w, h]) => boxAt(x, y, .3, w, h, .3)), ...[-.9, .9].flatMap(u => [boxAt(x + u, Y + 1.7, .25, .2, 3.4, .14), boxAt(x + u, Y + 6.5, .25, .18, 2.8, .14)])); M.push(boxAt(x, Y + 1.7, -.1, 1.7, 3.5, .1), ...[-.4, .4].flatMap(u => [.75, 2.1, 3].map(y => boxAt(x + u, Y + y, -.03, .56, y > 2.5 ? .5 : 1, .06))), boxAt(x, Y + 6.55, -.05, .08, 2.8, .08), ...[5.9, 6.6, 7.3].map(y => boxAt(x, Y + y, -.05, 1.6, .06, .07))); D.push(boxAt(x, Y + 6.5, -.2, 1.6, 2.9, .05)); }
  P.push(boxAt(0, T, 2.9, 15.6, .2, 5));
  const ry = Math.atan2(6.8, 20.7); group(-236.2, -405.4, ry, [[lioz, P], [recesso, D], [wood, M]], H(-236, -400)); block(-236.2, -405.4, ry, 18.8, 1.2, 0, 0); { const c = Math.cos(ry), s = Math.sin(ry); for (const x of sx) block(-236.2 + x * c + Z * s, -405.4 - x * s + Z * c, ry, 1.2, 1.2); }
}

/** Elevador de Santa Justa (Mesnier du Ponsard, 1902): 45 m de ferro neogótico e o passadiço para o Carmo */
export function justa({ group, block, scene, H, iron, wood, glass }) {
  const x = -206.3, z = -124, S = Math.atan2(.295, .955), W = 8.4, D = 14.4, y = H(-190, -130), n = 5, fh = 6.5, T = n * fh;
  const Q = new THREE.Matrix4().makeRotationY(S).setPosition(x, y, z), mods = {}, M4 = (px, py, pz, r, sx = 1, sy = 1) => new THREE.Matrix4().compose(V(px, py, pz), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r), V(sx, sy, 1)).premultiply(Q), put = (k, ...a) => (mods[k] ||= []).push(M4(...a));
  const bar = (a, b, r) => { const d = V(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0)), l = d.length(); return new THREE.BoxGeometry(r, l, r).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ((a[2] || 0) + (b[2] || 0)) / 2); };
  // vão normalizado 1 × 1 (largura × altura) com ogiva, dois lancis, óculo quadrilobado e friso de cruzes por cima
  const ogiva = (cx, w, y0, y1) => { const h = w / 2, k = y1 - w * .95; return [[cx - h, y0], [cx - h, k], [cx - h * .82, k + w * .45], [cx - h * .4, k + w * .78], [cx, y1], [cx + h * .4, k + w * .78], [cx + h * .82, k + w * .45], [cx + h, k], [cx + h, y0]]; };
  const line = (P, r) => P.slice(1).map((q, i) => bar(P[i], q, r)), Bw = 4.2, geo = {};
  geo.vao = merge([...line(ogiva(0, 3.7, 0, 5.2), .13), ...line(ogiva(-.92, 1.72, 0, 3.9), .085), ...line(ogiva(.92, 1.72, 0, 3.9), .085), new THREE.TorusGeometry(.44, .05, 4, 16).translate(0, 4.05, 0), ...[0, 1, 2, 3].map(i => new THREE.TorusGeometry(.17, .03, 4, 10).translate(Math.cos(i * 1.571) * .2, 4.05 + Math.sin(i * 1.571) * .2, 0)), ...[-1, 1].flatMap(e => [new THREE.TorusGeometry(.33, .035, 4, 14).translate(e * 1.5, 4.72, 0), new THREE.TorusGeometry(.16, .03, 4, 10).translate(e * .85, 4.98, 0), bar([e * .92, 0], [e * .92, 3.1], .05)]),
    boxAt(0, 5.32, 0, Bw, .12, .2), boxAt(0, 6.42, 0, Bw, .16, .34), boxAt(0, 6.2, 0, Bw, .08, .16), ...Array.from({ length: 6 }, (_, i) => { const u = -Bw / 2 + (i + .5) * .7; return [bar([u - .35, 5.38], [u + .35, 6.16], .05), bar([u + .35, 5.38], [u - .35, 6.16], .05), new THREE.TorusGeometry(.17, .028, 4, 10).translate(u, 5.77, .02), bar([u + .35, 5.38], [u + .35, 6.16], .05)]; }).flat(), boxAt(0, 1.05, 0, Bw, .07, .09), ...Array.from({ length: 13 }, (_, i) => bar([-1.8 + i * .3, 0], [-1.8 + i * .3, 1.05], .032))]);
  geo.pilar = merge([...[[-.16, -.16], [.16, -.16], [.16, .16], [-.16, .16]].map(([a, b]) => new THREE.CylinderGeometry(.075, .075, fh, 6).translate(a, fh / 2, b)), boxAt(0, fh / 2, 0, .24, fh, .24), boxAt(0, .2, 0, .62, .4, .62), boxAt(0, 3.6, 0, .54, .12, .54), boxAt(0, 5.35, 0, .58, .18, .58), boxAt(0, 6.42, 0, .64, .16, .64)]);
  geo.mao = merge([...line([[0, -2.6], [.25, -1.5], [.9, -.6], [2.1, -.05]], .12), ...line([[0, 0], [2.1, 0]], .12), ...line([[0, -2.6], [0, 0]], .1), new THREE.TorusGeometry(.42, .04, 4, 14).translate(.55, -.62, 0), new THREE.TorusGeometry(.2, .035, 4, 10).translate(1.18, -.34, 0)]);
  geo.grade = merge([boxAt(0, 1.12, 0, 2, .08, .1), boxAt(0, .1, 0, 2, .06, .06), ...Array.from({ length: 13 }, (_, i) => bar([-1 + i / 6, .1], [-1 + i / 6, 1.1], .03)), ...[-.75, -.25, .25, .75].map(u => new THREE.TorusGeometry(.17, .025, 4, 10).translate(u, .8, 0))]);
  geo.treli = merge([boxAt(0, .1, 0, 2.5, .2, .22), boxAt(0, 2.5, 0, 2.5, .14, .16), bar([-1.25, .2], [1.25, 2.45], .1), bar([1.25, .2], [-1.25, 2.45], .1), bar([1.25, 0], [1.25, 2.5], .12), new THREE.TorusGeometry(.38, .04, 4, 14).translate(0, 1.32, 0)]);
  const nx = 2, nz = 3, bx = W / nx, bz = D / nz;
  for (let k = 0; k < n; k++) for (const f of [-1, 1]) {
    for (let i = 0; i < nx; i++) put('vao', -W / 2 + (i + .5) * bx, k * fh, f * D / 2, f > 0 ? 0 : Math.PI, bx / Bw); for (let i = 0; i < nz; i++) put('vao', f * W / 2, k * fh, -D / 2 + (i + .5) * bz, f * Math.PI / 2, bz / Bw);
    for (let i = 0; i <= nx; i++) put('pilar', -W / 2 + i * bx, k * fh, f * D / 2, 0); for (let i = 1; i < nz; i++) put('pilar', f * W / 2, k * fh, -D / 2 + i * bz, 0);
  }
  // varanda alargada sobre cachorros, galeria e terraço
  const E = 2.1, W2 = W + 2 * E, D2 = D + 2 * E; for (const f of [-1, 1]) { for (let i = 0; i <= nx * 2; i++) put('mao', -W / 2 + i * bx / 2, T, f * D / 2, f > 0 ? -Math.PI / 2 : Math.PI / 2); for (let i = 0; i <= nz * 2; i++) put('mao', f * W / 2, T, -D / 2 + i * bz / 2, f > 0 ? 0 : Math.PI); }
  const ring = (w, d, yy, k, step, s = 1, sy = 1) => { const c = Math.round(w / step), e = Math.round(d / step); for (const f of [-1, 1]) { for (let i = 0; i < c; i++) put(k, -w / 2 + (i + .5) * w / c, yy, f * d / 2, f > 0 ? 0 : Math.PI, w / c / s, sy); for (let i = 0; i < e; i++) put(k, f * w / 2, yy, -d / 2 + (i + .5) * d / e, f * Math.PI / 2, d / e / s, sy); } };
  ring(W2 - .3, D2 - .3, T + .2, 'grade', 2, 2); ring(W, D, T + .2, 'vao', 4.2, Bw, .78); for (const a of [-1, 1]) for (const b of [-1, -1 / 3, 1 / 3, 1]) put('pilar', a * W / 2, T + .2, b * D / 2, 0, 1, .78);
  const T2 = T + .2 + fh * .78; ring(W + .6, D + .6, T2 + .2, 'grade', 2, 2);
  const K = 5, KD = 6; ring(K, KD, T2 + .2, 'vao', 2.5, Bw, .52); ring(K + .8, KD + .8, T2 + 3.75, 'grade', 1.4, 2, .9);
  const solid = [boxAt(0, T + .1, 0, W2, .24, D2), boxAt(0, T2 + .1, 0, W + 1, .24, D + 1), boxAt(0, T2 + 3.65, 0, K + 1.2, .22, KD + 1.2), ...Array.from({ length: n - 1 }, (_, k) => boxAt(0, (k + 1) * fh - .1, 0, W, .16, D))];
  // guias, contrapesos e escadas em caracol
  for (const c of [-3.4, 3.4]) for (const a of [-1.75, 1.75]) for (const b of [-1.5, 1.5]) solid.push(boxAt(a, T / 2, c + b, .14, T, .14)); for (const c of [-3.4, 3.4]) for (let k = 0; k < T; k += 2.2) solid.push(boxAt(0, k, c - 1.5, 3.5, .1, .1), boxAt(0, k, c + 1.5, 3.5, .1, .1));
  for (const e of [-1, 1]) { const cx = e * 3.2, cz = e * 5.7; solid.push(cyl(cx, T, cz, .08, .08, 9.6, 6)); for (let i = 0; i < 44; i++) { const a = i * .42; solid.push(boxAt(.42, 0, 0, .84, .05, .26).rotateY(a).translate(cx, T + .3 + i * .2, cz), new THREE.BoxGeometry(.025, 1, .025).translate(.82, .5, 0).rotateY(a).translate(cx, T + .3 + i * .2, cz)); } }
  const cabs = [], lights = []; for (const [c, h] of [[-3.4, .3], [3.4, 15]]) { cabs.push(boxAt(0, h + .55, c, 3.1, 1.1, 2.7), boxAt(0, h + 2.75, c, 3.1, .5, 2.7), boxAt(0, h + 3.05, c, 2.7, .14, 2.3), ...[-1.5, -.5, .5, 1.5].flatMap(a => [-1.3, 1.3].map(b => boxAt(a, h + 1.6, c + b, .12, 1.8, .1)))); lights.push(boxAt(0, h + 1.8, c, 2.96, 1.5, 2.56)); }
  group(x, z, S, [[iron, solid], [wood, cabs], [glass, lights]], y);
  // passadiço de treliça para o Largo do Carmo
  const len = 25; for (let i = 0; i < 10; i++) for (const f of [-1, 1]) put('treli', -W / 2 - E - 1.25 - i * 2.5, T + .1, f * 1.5, f > 0 ? 0 : Math.PI); for (let i = 0; i < 13; i++) for (const f of [-1, 1]) put('grade', -W / 2 - E - 1 - i * 1.92, T + .3, f * 1.35, f > 0 ? 0 : Math.PI, .96);
  group(x, z, S, [[iron, [boxAt(-W / 2 - E - len / 2, T + .12, 0, len, .16, 3)]]], y);
  for (const k in mods) { const m = new THREE.InstancedMesh(geo[k], iron, mods[k].length); mods[k].forEach((t, i) => m.setMatrixAt(i, t)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); }
  block(x, z, S, W, D);
}

/** Coluna de D. Pedro IV (27,5 m, 1870) e as duas fontes francesas em ferro (1889) */
export function rossio({ group, block, carve, S, lioz, bronze, std }) {
  const P = [], st = [[9.4, 0, .35], [8.4, .35, .35], [7.4, .7, .35], [6.6, 1.05, .5]]; for (const [w, y, h] of st) P.push(boxAt(0, y + h / 2, 0, w, h, w));
  P.push(boxAt(0, 4.4, 0, 3.7, 5.8, 3.7), girdle(0, 0, 3.7, 3.7, [[1.55, .5], [2, .5], [2.1, .3], [2.35, .22], [2.45, 0]]), girdle(0, 0, 3.7, 3.7, [[6.2, 0], [6.3, .1], [6.5, .14], [6.6, .34], [6.8, .4], [6.95, .55], [7.2, .6], [7.3, .3], [7.31, -2]]), boxAt(0, 7.6, 0, 3.1, .6, 3.1));
  // escudos das cidades e festões
  for (let f = 0; f < 4; f++) for (const u of [-1.1, 0, 1.1]) P.push(new THREE.SphereGeometry(.36, 12, 8).scale(1, 1.25, .3).translate(u, 5.35, 1.86).rotateY(f * Math.PI / 2), tube([[u - .5, 5.9], [u - .25, 5.68], [u, 5.62], [u + .25, 5.68], [u + .5, 5.9]], .07, 1.88).rotateY(f * Math.PI / 2));
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, g = carve(i % 2 ? 'dama' : 'valor', i % 2 ? 1.6 : 1.75, 0, 0, 0, a); P.push(boxAt(0, 1.75, 0, 1.7, .9, 1.7).rotateY(a).translate(Math.sin(a) * 3.05, 0, Math.cos(a) * 3.05)); if (g) { g.computeBoundingBox(); P.push(g.translate(Math.sin(a) * 3.15, 2.2 - g.boundingBox.min.y, Math.cos(a) * 3.15)); } }
  // fuste canelado, com o anel das Famas no terço inferior
  const f = new THREE.LatheGeometry([[1.12, 0], [1.13, 3.4], [1.11, 3.6], [1.06, 8], [1.0, 11], [.95, 13.2]].map(q => new THREE.Vector2(...q)), 96), p = f.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 3.5) { const k = 1 - .055 * (.5 + .5 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 24)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } f.computeVertexNormals();
  P.push(f.translate(0, 8.5, 0), new THREE.TorusGeometry(1.22, .2, 10, 40).rotateX(Math.PI / 2).translate(0, 8.12, 0), new THREE.TorusGeometry(1.16, .1, 8, 40).rotateX(Math.PI / 2).translate(0, 8.45, 0), new THREE.TorusGeometry(1.16, .1, 8, 40).rotateX(Math.PI / 2).translate(0, 12.05, 0), new THREE.TorusGeometry(.98, .07, 8, 40).rotateX(Math.PI / 2).translate(0, 21.65, 0), ...capital(0, 0, 0).map(g => g.scale(1.66, 1.4, 1.66).translate(0, 21.7, 0)), cyl(0, 23.8, 0, .95, .85, .9, 24), ball(0, 24.7, 0, .84, 1, .35, 1));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, g = carve('gloria', 1.55, 0, 0, 0, 0); if (g) P.push(g.scale(.62, 1, .4).translate(0, 8.9, 1.16).rotateY(a)); }
  const rei = carve('navegador', 1.9, 0, 24.95, 0); group(-207.5, -307, S, [[lioz, P], ...(rei ? [[bronze, [rei]]] : [])]); block(-207.5, -307, S, 9.2, 9.2);
  const water = std('#6f9ea4', { roughness: .06, transparent: true, opacity: .85 }), jet = new THREE.MeshBasicMaterial({ color: '#eaf3f4', transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }); water.userData.pedra = true;
  const lathe = (q, m = 40) => new THREE.LatheGeometry(q.map(a => new THREE.Vector2(...a)), m), taca = (r, y) => { const g = lathe([[.2, -.75], [.45, -.7], [r * .55, -.42], [r * .86, -.12], [r, .02], [r * 1.02, .12], [r * .97, .16], [r * .9, .04], [.1, -.05]], 48), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + .02 * Math.cos(Math.atan2(q.getZ(i), q.getX(i)) * 16); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } g.computeVertexNormals(); return g.translate(0, y, 0); };
  for (const [x, z] of [[-219.6, -355], [-190.3, -262]]) {
    const B = [lathe([[1.7, 0], [1.7, .3], [1.3, .5], [.95, .9], [.85, 1.5], [.6, 2.2], [.5, 3.4], [.6, 3.5]], 16), taca(2.6, 3.9), lathe([[.42, 3.8], [.34, 4.2], [.42, 4.5], [.24, 5.2], [.3, 5.6]], 14), taca(1.35, 6.1), lathe([[.3, 6], [.2, 6.4], [.26, 6.6]], 12)];
    const top = carve('dama', .95, 0, 6.6, 0); if (top) B.push(top); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4, g = carve(i % 2 ? 'valor' : 'genio', .95, 0, 0, 0, a), h = carve('dama', .72, 0, 4.0, .55, 0); if (g) { g.computeBoundingBox(); B.push(g.translate(Math.sin(a) * 1.75, .55 - g.boundingBox.min.y * .6, Math.cos(a) * 1.75)); } if (h) B.push(h.scale(1, .82, 1).translate(0, .72, 0).rotateY(a)); }
    // bicas em redor
    const J = []; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; J.push(tube([[2.6, 4.02], [2.85, 3.9], [3.1, 3.2], [3.22, 2.2], [3.3, .6]].map(([r, h]) => [Math.cos(a) * r, h, Math.sin(a) * r]), .035)); if (i % 2) J.push(tube([[1.35, 6.2], [1.5, 6.1], [1.7, 5.4], [1.78, 4]].map(([r, h]) => [Math.cos(a) * r, h, Math.sin(a) * r]), .025)); if (i % 2 === 0) J.push(tube([[4.7, .8], [4.2, 1.9], [3.5, 2.3], [2.7, 1.9], [2.2, .6]].map(([r, h]) => [Math.cos(a) * r, h, Math.sin(a) * r]), .03)); }
    group(x, z, 0, [[lioz, [lathe([[5.7, 0], [5.7, .18], [5.45, .22], [5.38, .62], [5.55, .72], [5.55, .88], [4.95, .9], [4.95, .4], [0, .4]], 64)]], [water, [new THREE.CircleGeometry(4.96, 48).rotateX(-Math.PI / 2).translate(0, .66, 0), new THREE.CircleGeometry(2.4, 32).rotateX(-Math.PI / 2).translate(0, 3.98, 0), new THREE.CircleGeometry(1.22, 24).rotateX(-Math.PI / 2).translate(0, 6.18, 0)]], [bronze, B], [jet, J]]); block(x, z, .4, 8.6, 8.6); block(x, z, .4 + Math.PI / 4, 8.6, 8.6);
  }
}
