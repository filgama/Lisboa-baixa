// Os grandes edifícios e monumentos fora do Terreiro do Paço: Estação do Rossio, Teatro D. Maria II, Elevador de Santa Justa e Rossio.
// Tudo em geometria: nada de vãos pintados. Cada função recebe `kit` (materiais e auxiliares de landmarks.js).
import * as THREE from 'three';
import { boxAt, merge } from './util.js';
import { girdle } from './vaos.js';
import { ball, capital, cyl } from './cantaria.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const arc = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const tube = (P, r, z = 0, n = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => V(p[0], p[1], p[2] ?? z)), closed, 'centripetal'), P.length * 2, r, n, closed);
const limbo = (a, b, r) => { const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); return new THREE.BoxGeometry(r, l, r).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
/** cabo torcido em pedra ao longo de um caminho: a marca do manuelino */
function rope(P, r, z) {
  const c = new THREE.CatmullRomCurve3(P.map(p => V(p[0], p[1], z)), false, 'centripetal'), L = c.getLength(), n = Math.ceil(L / .17), o = [];
  for (let s = 0; s < 2; s++) { const Q = []; for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPointAt(t), d = c.getTangentAt(t), a = t * L * 7.5 / (r * 10) + s * Math.PI; Q.push(V(p.x - d.y * Math.cos(a) * r * .55, p.y + d.x * Math.cos(a) * r * .55, z + Math.sin(a) * r * .55)); } o.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Q), n, r * .62, 4)); }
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

const arcado = (c, w, y0, h, g = 0) => { const W = w / 2 + g; return [[c - W, y0 - g], ...arc(c, y0 + h - w / 2, W, W, Math.PI, 0, 14), [c + W, y0 - g]]; };
/** Teatro Nacional D. Maria II (Lodi, 1846): pórtico jónico de seis colunas com Apolo e as musas no frontão */
/** altura a que se anda na escadaria do teatro; fora dela, o chão */
export const pisoTeatro = H => { const ry = Math.atan2(6.8, 20.7), c = Math.cos(ry), s = Math.sin(ry); let y0; return (x, z) => { const g = H(x, z), dx = x + 236.2, dz = z + 405.4, a = dx * c - dz * s, b = dx * s + dz * c; if (Math.abs(a) > 9.6 || b < -1 || b > 9) return g; y0 ??= H(-236, -400); return Math.max(g, y0 + Math.min(1.65, 1.65 - (b - 6.5) * .963)); }; };
export function teatro({ group, block, carve, lioz, recesso, wood, glass, iron, std, H }) {
  const caixa = std('#e6e2d6', { roughness: .7 }); caixa.userData.pedra = true; const G = [], C = [], I = [];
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
  const rel = [['gloria_m', 1.42, 0, 0], ['valor_m', 1.15, -1.5, .1], ['genio_m', 1.15, 1.5, -.1], ['gloria_m', .95, -2.75, .25], ['gloria_m', .95, 2.75, -.3], ['valor_m', .82, -3.9, .25], ['genio_m', .82, 3.9, -.25], ['rio_m', .92, 5.5, 0], ['rio_m', .92, -5.5, Math.PI]];
  for (const [n, k, x, r] of rel) { const g = carve(n, k, 0, 0, 0, r); if (!g) continue; g.computeBoundingBox(); P.push(g.scale(1, 1, .55).translate(x, B + .3 - g.boundingBox.min.y, 5.85)); }
  const top = carve('navegador', 1.75, 0, B + R + .9, 4.6);
  // Talia e Melpómene, nos cantos: a figura do pedestal com o braço caído e a palma recolhida
  const musa = (x, e) => { const g = carve('dama', 1.0, 0, 0, 0); if (!g) return []; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let X = p.getX(i), Y0 = p.getY(i); if (X > .3 && Y0 > 2.2) { const t = Math.min(1, (X - .3) / .2), a = -1.35 * t, u = X - .3, v = Y0 - 2.4; X = .3 + u * Math.cos(a) - v * Math.sin(a); Y0 = 2.4 + u * Math.sin(a) + v * Math.cos(a); } if (Y0 > 2.9 && X < -.25) { Y0 = 2.9 + (Y0 - 2.9) * .13; } p.setXYZ(i, X, Y0, p.getZ(i)); } g.computeVertexNormals(); g.computeBoundingBox(); const k = g.boundingBox; return [g.translate(.15, -k.min.y, -(k.max.z + k.min.z) / 2).scale(e, 1, 1).rotateY(e * .12).translate(x, B + 1.25, 4.75)].map(g => { if (e < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); } return g; }); };
  if (top) P.push(top, ...musa(-W + 1, 1), ...musa(W - 1, -1)); P.push(boxAt(0, B + R + .35, 4.6, 1.5, 1.1, 1.4)); for (const e of [-1, 1]) P.push(boxAt(e * (W - 1), B + .5, 4.7, 1.9, 1.3, 2), boxAt(e * (W - 1), B + 1.17, 4.7, 2.1, .16, 2.2));
  // caixilharia branca de uma janela em arco
  const caixilho = (x, w, y0, h, z, O = C) => { const m = y0 + h - w / 2; O.push(boxAt(x, y0 + h / 2, z, .09, h, .07), boxAt(x, m, z, w, .1, .08), boxAt(x, y0 + .06, z, w, .12, .08), ...[-1, 1].flatMap(e => [boxAt(x + e * (w / 2 - .05), (y0 + m) / 2, z, .1, m - y0, .08), boxAt(x + e * w / 4, (y0 + m) / 2, z, .04, m - y0, .05)]), ...[1, 2, 3].map(i => boxAt(x, y0 + (m - y0) * i / 4, z, w, .04, .05)), tube(arc(x, m, w / 2 - .04, w / 2 - .04, Math.PI, 0, 12), .05, z)); };
  /** o corpo do teatro nas quatro faces: rés do chão de junta fendida, andar nobre em arco, cornija à altura do pórtico, ático com óculos em meia-lua */
  const corpo = () => {
    const TOPO = 17.6, corrida = (x0, x1, z, prof) => new THREE.ExtrudeGeometry(new THREE.Shape(prof.map(p => new THREE.Vector2(...p))), { depth: x1 - x0, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x1, 0, z);
    const CORN = [[-.4, T - .1], [.05, T - .1], [.05, T + .3], [.1, T + .32], [.1, T + .6], [.18, T + .66], [.18, T + .74], [0, T + .78], [0, T + 1.45], [.12, T + 1.55], [.2, T + 1.7], [.55, T + 1.76], [.55, T + 1.92], [.68, T + 2.04], [.68, T + 2.1], [0, T + 2.24], [-.4, T + 2.24]], FIM = [[-.4, TOPO - .55], [.06, TOPO - .55], [.08, TOPO - .4], [.3, TOPO - .3], [.34, TOPO - .08], [.42, TOPO], [.42, TOPO + .06], [-.4, TOPO + .3]], CORD = [[-.1, 4.72], [.08, 4.72], [.1, 4.84], [.1, 5.06], [.2, 5.12], [.2, 5.24], [0, 5.34], [-.1, 5.34]];
    // cada troço: de x0 a x1, face da parede em z; j janelas, p portas, l óculos, q pilastras, r relevos do ático
    const troco = ({ x0, x1, z, j = [], p = [], l = [], q = [], r = [] }) => {
      const w = x1 - x0, m = (x0 + x1) / 2, no = [...j, ...p], pedra = [], fenda = [], vidro = [], cx = [], fe = [], pau = [];
      pedra.push(wall([[x0, 0], [x1, 0], [x1, TOPO], [x0, TOPO]], [...j.map(c => arcado(c, 1.3, 1.7, 2.55)), ...p.map(c => arcado(c, 1.7, .12, 4.15)), ...no.map(c => arcado(c, 1.3, 5.9, 3.4)), ...l.map(c => arc(c, 14.75, 1.02, .98, Math.PI, 0, 14))], .5, z - .5), corrida(x0, x1, z, CORN), corrida(x0, x1, z, FIM), corrida(x0, x1, z, CORD), boxAt(m, .35, z + .06, w, .7, .16));
      for (let y = .95; y < 4.7; y += .54) { const cut = [...j.filter(() => y > 1.55 && y < 4.4).map(c => [c - .84, c + .84]), ...p.filter(() => y < 4.4).map(c => [c - 1.04, c + 1.04])].sort((a, b) => a[0] - b[0]); let s = x0; for (const [a, b] of [...cut, [x1, x1]]) { if (a - s > .1) fenda.push(boxAt((a + s) / 2, y, z, a - s, .045, .012)); s = b; } }
      for (const c of j) { pedra.push(tube(arcado(c, 1.3, 1.7, 2.55, .09), .07, z + .02, 5), boxAt(c, 1.6, z + .09, 1.75, .16, .24)); vidro.push(boxAt(c, 3, z - .4, 1.4, 2.7, .04)); caixilho(c, 1.3, 1.7, 2.55, z - .3, cx); }
      for (const c of p) { pedra.push(tube(arcado(c, 1.7, .12, 4.15, .1), .09, z + .02, 5)); pau.push(boxAt(c, 2.2, z - .32, 1.8, 4.3, .08), boxAt(c, 3.4, z - .25, 1.7, .12, .08), ...[-.42, .42].flatMap(u => [1, 2.35].map(y => boxAt(c + u, y, z - .26, .56, 1.1, .06)))); }
      for (const c of no) {
        pedra.push(tube(arcado(c, 1.3, 5.9, 3.4, .12), .09, z + .03, 5), tube(arcado(c, 1.3, 5.9, 3.4, .3).slice(1, -1), .045, z + .03, 4), boxAt(c, 5.78, z + .12, 1.9, .2, .3), boxAt(c, 9.42, z + .06, .26, .4, .2)); vidro.push(boxAt(c, 7.6, z - .4, 1.4, 3.6, .04)); caixilho(c, 1.3, 5.9, 3.4, z - .3, cx);
        fe.push(boxAt(c, 6.85, z + .02, 1.3, .05, .05), boxAt(c, 6.02, z + .02, 1.3, .04, .04), ...Array.from({ length: 9 }, (_, i) => boxAt(c - .6 + i * .15, 6.43, z + .02, .022, .82, .022)));
        // painel com grinalda por cima de cada janela
        pedra.push(boxAt(c, 10.28, z + .03, 1.36, .07, .1), boxAt(c, 9.86, z + .03, 1.36, .07, .1), ...[-.65, .65].map(u => boxAt(c + u, 10.07, z + .03, .07, .44, .1)), tube([[c - .5, 10.2], [c - .25, 10.04], [c, 10.0], [c + .25, 10.04], [c + .5, 10.2]], .06, z + .03, 5), ball(c, 10.1, z + .02, .1), ball(c - .5, 10.18, z + .02, .07), ball(c + .5, 10.18, z + .02, .07));
      }
      for (const c of l) { pedra.push(tube([[c - 1.1, 14.72], ...arc(c, 14.75, 1.1, 1.06, Math.PI, 0, 14), [c + 1.1, 14.72]], .07, z + .02, 5), boxAt(c, 14.66, z + .06, 2.5, .15, .2)); vidro.push(boxAt(c, 15.25, z - .4, 2.1, 1.1, .04)); cx.push(tube(arc(c, 14.75, .96, .92, Math.PI, 0, 14), .05, z - .3, 5), tube(arc(c, 14.75, .45, .43, Math.PI, 0, 10), .025, z - .3, 4), ...[.2, .4, .6, .8].map(t => limbo([c, 14.75, z - .3], [c + Math.cos(t * Math.PI) * .95, 14.75 + Math.sin(t * Math.PI) * .9, z - .3], .04)), boxAt(c, 14.8, z - .3, 1.9, .09, .07)); }
      for (const c of q) { pedra.push(boxAt(c, 8.2, z + .1, .98, 5.75, .22), boxAt(c, 5.5, z + .13, 1.14, .34, .3), boxAt(c, 2.5, z + .08, 1.1, 4.4, .18), boxAt(c, 11.17, z + .14, 1.24, .16, .32), boxAt(c, 10.92, z + .13, 1, .3, .26)); for (const e of [-1, 1]) pedra.push(new THREE.CylinderGeometry(.24, .24, .34, 16).rotateX(Math.PI / 2).translate(c + e * .5, 10.88, z + .14), new THREE.TorusGeometry(.15, .035, 5, 14).translate(c + e * .5, 10.88, z + .32), ball(c + e * .5, 10.88, z + .32, .06)); }
      for (const c of r) { pedra.push(...[14.55, 16.05].map(y => boxAt(c, y, z + .04, 2.5, .1, .14)), ...[-1.2, 1.2].map(u => boxAt(c + u, 15.3, z + .04, .1, 1.5, .14))); const g = carve('rio_m', .92, 0, 0, 0, c > 0 ? 0 : Math.PI); if (g) { g.computeBoundingBox(); const k = g.boundingBox, f = Math.min(2.1 / (k.max.x - k.min.x), 1.25 / (k.max.y - k.min.y)); pedra.push(g.translate(-(k.max.x + k.min.x) / 2, -k.min.y, -(k.max.z + k.min.z) / 2).scale(f, f, f * .35).translate(c, 14.62, z + .06)); } }
      for (let i = 0; i + 1 < l.length; i++) if (l[i + 1] - l[i] < 5) { const c = (l[i] + l[i + 1]) / 2; pedra.push(boxAt(c, 15.1, z + .05, .16, .7, .12), ball(c, 15.55, z + .06, .17, 1, 1, .6), ball(c, 14.75, z + .05, .11, 1, 1.4, .6)); }
      return [pedra, fenda, vidro, cx, fe, pau];
    };
    const X = 30.95, F = 29.7, passo = (n, L) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * L / n), frente = [-1, 1].flatMap(e => { const m = a => a.map(v => v * e).sort((a, b) => a - b), t = (a, b) => ({ x0: Math.min(a * e, b * e), x1: Math.max(a * e, b * e) }); return [{ ...t(8.8, 18.3), z: .55, j: m([10.5, 13.5, 16.5]), l: m([10.5, 13.5, 16.5]) }, { ...t(18.3, X), z: .85, j: m([20.7, 28.2]), p: m([24.45]), l: m([24.45]), q: m([18.85, 22.55, 26.35, 30.3]), r: m([20.7, 28.2]) }]; });
    const lado = passo(7, F), tras = passo(15, 2 * X), faces = [[0, 0, 0, [...frente]], [X - .5, -F / 2, Math.PI / 2, [{ x0: -F / 2 - .4, x1: F / 2 + .5, z: .5, j: lado, l: lado, q: [-F / 2 + .1, F / 2 - .1] }]], [-X + .5, -F / 2, -Math.PI / 2, [{ x0: -F / 2 - .5, x1: F / 2 + .4, z: .5, j: lado, l: lado, q: [-F / 2 + .1, F / 2 - .1] }]], [0, -F + .2, Math.PI, [{ x0: -X, x1: X, z: .4, j: tras, l: tras }]]];
    P.push(boxAt(0, (T + 2 + TOPO) / 2, -.2, 17.8, TOPO - T - 2, .6), corrida(-8.8, 8.8, .1, FIM));
    for (const [x, z, a, T] of faces) for (const t of T) troco(t).forEach((L, i) => [P, D, G, C, I, M][i].push(...L.map(g => g.rotateY(a).translate(x, 0, z))));
  };
  // parede do fundo: cinco portas em arco e, por cima, as janelas do andar nobre
  const U = [-5.9, -2.95, 0, 2.95, 5.9]; P.push(wall([[-8.85, 0], [8.85, 0], [8.85, T + .2], [-8.85, T + .2]], U.flatMap(x => [arcado(x, 1.7, Y + .02, 4), arcado(x, 1.3, 6.6, 3.3)]), .6, -.4));
  for (const x of U) { P.push(tube(arcado(x, 1.7, Y, 4, .1), .09, .22), tube(arcado(x, 1.3, 6.6, 3.3, .1), .07, .22), boxAt(x, 6.5, .26, 1.8, .16, .3)); M.push(boxAt(x, Y + 2, -.1, 1.8, 4.1, .1), ...[-.4, .4].flatMap(u => [.75, 2.1, 3.2].map(y => boxAt(x + u, Y + y, -.03, .56, y > 3 ? .6 : 1, .06)))); G.push(boxAt(x, 8.2, -.2, 1.4, 3.5, .05)); caixilho(x, 1.3, 6.6, 3.3, -.1); }
  corpo();
  P.push(boxAt(0, T, 2.9, 15.6, .2, 5));
  const ry = Math.atan2(6.8, 20.7); group(-236.2, -405.4, ry, [[lioz, P], [recesso, D], [wood, M], [glass, G], [caixa, C], [iron, I]], H(-236, -400)); block(-236.2, -405.4, ry, 18.8, 1.2, 0, 0); for (const e of [-1, 1]) { block(-236.2, -405.4, ry, .3, 6.2, e * 9.3, 3.4); block(-236.2, -405.4, ry, 9.6, .7, e * 13.6, .3); block(-236.2, -405.4, ry, 12.8, 1.2, e * 24.7, .4); } { const c = Math.cos(ry), s = Math.sin(ry); for (const x of sx) block(-236.2 + x * c + Z * s, -405.4 - x * s + Z * c, ry, 1.2, 1.2); }
}

/** Elevador de Santa Justa (Mesnier du Ponsard, 1902): sete andares de chapa rebitada e renda neogótica, miradouro e passadiço para o Carmo.
 * Frente estreita (+x) para a Rua do Ouro; o lado comprido leva as duas cabines. */
export function justa({ group, block, scene, H, iron, creme, wood, glass, lioz }) {
  const x = -206.3, z = -124, S = Math.atan2(.295, .955), W = 10.2, D = 5.2, y = H(-196, -127), PO = 2.6, n = 7, fh = 4.35, T = n * fh;
  const Q = new THREE.Matrix4().makeRotationY(S).setPosition(x, y + PO, z), mods = {}, geo = {}, M4 = (px, py, pz, r, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(px, py, pz), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r), V(sx, sy, sz)).premultiply(Q), put = (k, ...a) => (mods[k] ||= []).push(M4(...a));
  const plate = (P, holes, d) => { const q = new THREE.Shape(P.map(p => new THREE.Vector2(...p))); q.holes = holes.map(path); return new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -d / 2); };
  const quadri = (cx, cy, r, k = 4, n0 = 5) => Array.from({ length: k }, (_, i) => arc(cx + Math.cos(i * 2 * Math.PI / k) * r * .5, cy + Math.sin(i * 2 * Math.PI / k) * r * .5, r * .48, r * .48, i * 2 * Math.PI / k - 1.75, i * 2 * Math.PI / k + 1.75, n0)).flat();
  const lanceta = (cx, w, y0, ys) => { const h = w / 2; return [[cx - h, y0], [cx - h, ys], ...[[-.98, .16], [-.62, .2], [-.74, .42], [-.6, .62], [-.3, .64], [-.34, .84], [0, 1.25], [.34, .84], [.3, .64], [.6, .62], [.74, .42], [.62, .2], [.98, .16]].map(([u, v]) => [cx + u * h, ys + v * w * .95]), [cx + h, ys], [cx + h, y0]]; };
  // vão de 3,3 × 3,55: quatro lancetas aos pares sob renda de quadrifólios
  const Bw = 3.3, bh = 3.55, lan = [-1.2, -.42, .42, 1.2];
  geo.renda = merge([plate([[-Bw / 2, 0], [Bw / 2, 0], [Bw / 2, bh], [-Bw / 2, bh]], [...lan.map(c => lanceta(c, .68, .16, 1.9)), ...[-.81, .81].flatMap(c => [quadri(c, 3.02, .36), quadri(c - .5, 2.8, .12, 3, 3), quadri(c + .5, 2.8, .12, 3, 3)]), quadri(0, 3.1, .22), quadri(-1.5, 3.22, .13), quadri(1.5, 3.22, .13)], .1),
    ...[-.81, 0, .81].map(c => new THREE.CylinderGeometry(.045, .05, 1.85, 6).translate(c, 1.05, .07)), ...[-.81, 0, .81].flatMap(c => [boxAt(c, 1.98, .07, .16, .12, .16), boxAt(c, .17, .07, .15, .14, .15)]), ...[-.81, .81].map(c => new THREE.TorusGeometry(.43, .03, 4, 18).translate(c, 3.02, .06)),
    ...[-.81, .81].flatMap(c => [-1, 1].map(e => tube([[c + e * .8, 1.95], [c + e * .76, 2.4], [c + e * .48, 2.95], [c, 3.5]], .035, .06, 4)))]);
  // friso de cada andar: caixa moldurada com fiada de ogivas
  geo.friso = merge([boxAt(0, .4, 0, 1, .72, .2), boxAt(0, .04, .06, 1, .1, .42), boxAt(0, .76, .06, 1, .1, .46), boxAt(0, .66, .1, 1, .05, .16), ...[-.375, -.125, .125, .375].flatMap(u => [tube([[u - .11, .16], [u - .1, .36], [u, .56], [u + .1, .36], [u + .11, .16]], .018, .11, 4), tube([[u - .05, .16], [u - .04, .3], [u, .38], [u + .04, .3], [u + .05, .16]], .012, .11, 4)])]);
  // pilar: chapa larga em U com duas fiadas de rebites
  const reb = []; for (let i = 0; i < 12; i++) for (const e of [-.34, .34]) reb.push(new THREE.ConeGeometry(.03, .025, 4, 1, true).rotateX(Math.PI / 2).translate(e, .2 + i * .36, .455), new THREE.ConeGeometry(.03, .025, 4, 1, true).rotateX(Math.PI / 2).translate(e, .2 + i * .36, .455).rotateY(Math.PI / 2));
  geo.pilar = merge([boxAt(0, fh / 2, 0, .86, fh, .86), boxAt(0, .12, 0, 1.02, .24, 1.02), boxAt(0, 3.5, 0, .98, .12, .98), ...[-1, 1].flatMap(e => [boxAt(e * .41, fh / 2, 0, .07, fh, .92), boxAt(0, fh / 2, e * .41, .92, fh, .07)]), ...reb]);
  // consola de folhagem: braço em S com rosetas
  const flor = (u, v, r) => Array.from({ length: 5 }, (_, i) => ball(u + Math.cos(i * 1.257) * r * .6, v + Math.sin(i * 1.257) * r * .6, 0, r * .45, 1, 1, .8)).concat(ball(u, v, .05, r * .35));
  geo.mao = merge([tube([[0, -1.9], [.12, -1.5], [.1, -1.1], [.32, -.75], [.62, -.55], [.78, -.25], [1.15, -.05]], .075, 0, 6), tube([[.1, -1.1], [.38, -1.12], [.45, -.9], [.28, -.8]], .045, 0, 5), tube([[.62, -.55], [.92, -.62], [1.02, -.42], [.86, -.3]], .045, 0, 5), tube([[.06, -.6], [.28, -.42], [.3, -.15], [.08, -.08]], .045, 0, 5), ...flor(.36, -.42, .15), ...flor(.2, -1.42, .12), ...flor(.72, -.86, .12), boxAt(0, -.95, 0, .1, 1.9, .16), boxAt(.6, -.03, 0, 1.2, .1, .16)]);
  // gradeamentos: chapa de malha alongada e volutas
  geo.grade = merge([plate([[-1, .08], [1, .08], [1, 1.06], [-1, 1.06]], Array.from({ length: 10 }, (_, i) => { const u = -.9 + i * .2; return [[[u - .07, .3], [u, .16], [u + .07, .3], [u + .07, .72], [u, .86], [u - .07, .72]], [[u + .04, .93], [u + .1, .88], [u + .16, .93], [u + .1, .99]]]; }).flat(), .035), boxAt(0, 1.1, 0, 2, .08, .12), boxAt(0, .06, 0, 2, .08, .1)]);
  const vol = (u, v, r, d) => tube(Array.from({ length: 11 }, (_, i) => { const t = i / 10, q = r * (1 - t * .8), a = Math.PI / 2 + d * t * 7; return [u + Math.cos(a) * q, v + Math.sin(a) * q]; }), .02, 0, 4);
  geo.voluta = merge([boxAt(0, 1.1, 0, 1, .06, .09), boxAt(0, .08, 0, 1, .06, .07), ...[-.25, .25].flatMap(u => [vol(u - .1, .78, .15, 1), vol(u + .1, .4, .15, -1), vol(u + .1, .82, .1, -1), vol(u - .1, .34, .11, 1), boxAt(u + .25, .6, 0, .028, 1.02, .028), boxAt(u, .6, 0, .02, 1.02, .02)])]);
  geo.rede = merge([boxAt(0, 1.02, 0, 2, .05, .07), ...[-1, -.33, .33].map(u => boxAt(u, .5, 0, .045, 1.05, .045)), ...Array.from({ length: 14 }, (_, i) => [1, -1].map(e => new THREE.BoxGeometry(.012, 1.4, .012).rotateZ(e * .75).translate(-1 + (i + .5) / 7, .5, 0))).flat()]);
  geo.treli = merge([boxAt(0, .1, 0, 2.5, .24, .26), boxAt(0, 2.45, 0, 2.5, .16, .22), boxAt(1.25, 1.25, 0, .14, 2.4, .14), ...[1, -1].map(e => new THREE.BoxGeometry(.11, 3.3, .07).rotateZ(e * .84).translate(0, 1.28, 0)), new THREE.TorusGeometry(.42, .045, 4, 16).translate(0, 1.28, 0), ...[-.8, .8].map(u => new THREE.TorusGeometry(.2, .03, 4, 12).translate(u, 1.28, 0))]);
  const nx = 3, pw = .86, bx = (W - pw) / nx, bz = D - pw;
  const andar = (yy, h) => { for (const f of [-1, 1]) { for (let i = 0; i < nx; i++) put('renda', -W / 2 + pw / 2 + (i + .5) * bx, yy, f * (D / 2 - .3), f > 0 ? 0 : Math.PI, (bx - pw) / Bw, h / fh); put('renda', f * (W / 2 - .3), yy, 0, f * Math.PI / 2, (bz - pw) / Bw, h / fh); for (let i = 0; i <= nx; i++) put('pilar', -W / 2 + pw / 2 + i * bx, yy, f * (D / 2 - pw / 2), 0, i % nx ? .7 : 1, h / fh); } };
  const cinta = yy => { for (const f of [-1, 1]) { for (let i = 0; i < 6; i++) put('friso', -W / 2 + (i + .5) * W / 6, yy, f * (D / 2 - .05), f > 0 ? 0 : Math.PI, W / 6); for (let i = 0; i < 3; i++) put('friso', f * (W / 2 - .05), yy, -D / 2 + (i + .5) * D / 3, f * Math.PI / 2, D / 3); } };
  for (let k = 0; k < n; k++) { andar(k * fh, fh); cinta(k * fh + 3.55); }
  // abas laterais que alargam a torre nos três últimos andares, forradas a creme, sobre consolas
  const EX = 2.3, EZ = 1.65, solid = [], pale = [], of = [1.0, 1.2, 1.42, EZ], quad4 = (a, b, c, d) => { const g = new THREE.BufferGeometry(), v = [a, b, c, a, c, d]; g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(v.flatMap(() => [0, 0]), 2)); g.computeVertexNormals(); return g.setIndex([0, 1, 2, 3, 4, 5]); };
  for (const f of [-1, 1]) {
    for (let k = 0; k < 3; k++) { const y0 = T - (3 - k) * fh * .78, y1 = T - (2 - k) * fh * .78, z0 = f * (D / 2 + of[k]), z1 = f * (D / 2 + of[k + 1] - .06), q = [[-W / 2, y0, z0], [W / 2, y0, z0], [W / 2, y1, z1], [-W / 2, y1, z1]]; pale.push(quad4(...(f > 0 ? q : q.slice().reverse())), quad4(...(f > 0 ? q.slice().reverse() : q))); solid.push(boxAt(0, y0, f * (D / 2 + of[k] / 2), W + .1, .1, of[k]), boxAt(0, y0 + .02, z0, W + .2, .22, .16)); for (let i = 0; i <= nx; i++) { const u = -W / 2 + .1 + i * (W - .2) / nx; solid.push(limbo([u, y0, z0], [u, y1, z1], .1)); put('mao', u, y1 - .1, f * D / 2, f > 0 ? -Math.PI / 2 : Math.PI / 2, of[k + 1] / 1.2, 1, 1.4); } }
    const X0 = f * W / 2, X1 = f * (W / 2 + EX), zz = D / 2 + EZ, q = [[X0, T - 1.9, -D / 2], [X1, T - .1, -zz], [X1, T - .1, zz], [X0, T - 1.9, D / 2]]; pale.push(quad4(...(f > 0 ? q : q.slice().reverse()))); for (const c of [-D / 2 + .3, 0, D / 2 - .3]) solid.push(limbo([X0, T - 1.95, c], [X1, T - .12, c * 1.6], .12)); solid.push(limbo([f * (W / 2 + EX / 2), T - 1.02, -D / 2 - EZ / 2], [f * (W / 2 + EX / 2), T - 1.02, D / 2 + EZ / 2], .12)); for (const e of [-1, 1]) { put('mao', X0, T - .75, e * D / 2, f > 0 ? 0 : Math.PI, 1.4, 1.3, 1.6); const t = [[X0, T - 1.9, e * D / 2], [X1, T - .1, e * zz], [X0, T - .1, e * zz]]; pale.push(quad4(t[0], t[1], t[2], t[2]), quad4(t[2], t[1], t[0], t[0])); }
  }
  // miradouro: piso, gradeamento, rede e cobertura
  const PX = W + 2 * EX, PZ = D + 2 * EZ, ring = (w, d, yy, k, step, len, sy = 1) => { const c = Math.round(w / step), e = Math.round(d / step); for (const f of [-1, 1]) { for (let i = 0; i < c; i++) put(k, -w / 2 + (i + .5) * w / c, yy, f * d / 2, f > 0 ? 0 : Math.PI, w / c / len, sy); for (let i = 0; i < e; i++) put(k, f * w / 2, yy, -d / 2 + (i + .5) * d / e, f * Math.PI / 2, d / e / len, sy); } };
  solid.push(boxAt(0, T + .02, 0, PX + .1, .26, PZ + .1), boxAt(0, T + .2, 0, PX + .3, .1, PZ + .3), boxAt(0, T + 3.12, 0, PX + .34, .14, PZ + .34), boxAt(0, T + 3.0, 0, PX + .1, .16, PZ + .1)); ring(PX, PZ, T + .2, 'grade', 2, 2, 1.05); ring(PX, PZ, T + 1.4, 'rede', 2, 2, 1.12);
  for (const f of [-1, 1]) { for (const c of [-.5, -1 / 6, 1 / 6, .5]) solid.push(boxAt(c * PX, T + 1.5, f * PZ / 2, .13, 3, .13)); for (const c of [-.17, .17]) solid.push(boxAt(f * PX / 2, T + 1.5, c * PZ, .13, 3, .13)); }
  andar(T + .1, 2.95);
  // terraço: quiosque de renda, duas escadas em caracol e o varandim de cima com os topos redondos
  const T2 = T + 3.2, K = 5.2, KD = 3.1, T3 = T2 + 3.9, RR = 1.45, Zc = 2.75;
  for (const f of [-1, 1]) { for (const u of [-1.3, 1.3]) put('renda', u, T2, f * KD / 2, f > 0 ? 0 : Math.PI, 2.5 / Bw, 1.05); put('renda', f * K / 2, T2, 0, f * Math.PI / 2, KD / Bw, 1.05); for (const e of [-1, 1]) solid.push(boxAt(f * K / 2, T2 + 1.9, e * KD / 2, .3, 3.8, .3)); }
  const orla = (yy, k) => { for (const f of [-1, 1]) { for (let i = 0; i < 14; i++) { const a = -.35 + (i + .5) / 14 * (Math.PI + .7), r = RR; put(k, Math.cos(a) * r * 1.9, yy, f * (Zc + Math.sin(a) * r), f > 0 ? Math.PI / 2 - Math.atan2(Math.sin(a) * 1.9, Math.cos(a)) : Math.PI / 2 + Math.atan2(Math.sin(a) * 1.9, Math.cos(a)), .62); } } };
  for (const [yy, th] of [[T2, .12], [T3, .3]]) for (const f of [-1, 1]) solid.push(new THREE.CylinderGeometry(RR, RR - (th > .2 ? .12 : 0), th, 32).scale(1.9, 1, 1).translate(0, yy, f * Zc)); solid.push(boxAt(0, T3, 0, 5.6, .3, 5.4), boxAt(0, T3 - .3, 0, 5.4, .4, 5.0)); orla(T2 + .05, 'voluta'); orla(T3 + .15, 'voluta');
  for (const f of [-1, 1]) { const cz = f * Zc; solid.push(cyl(0, T2, cz, .07, .07, 4.6, 6)); for (let i = 0; i < 22; i++) { const a = i * .52, yy = T2 + .15 + i * .17; solid.push(boxAt(.52, 0, 0, 1.0, .04, .3).rotateY(a).translate(0, yy, cz), new THREE.BoxGeometry(.022, 1, .022).translate(1.0, .5, 0).rotateY(a).translate(0, yy, cz)); } for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; solid.push(boxAt(Math.cos(a) * 1.12, T2 + 1.9, cz + Math.sin(a) * 1.12, .025, 3.8, .025)); } }
  // interior: guias, plataformas e as duas cabines de madeira
  for (const c of [-2.45, 2.45]) { for (const a of [-1.6, 1.6]) for (const b of [-1.35, 1.35]) solid.push(boxAt(c + a, T / 2, b, .12, T, .12)); for (let k = 1; k < T; k += 2.175) solid.push(boxAt(c, k, -1.35, 3.2, .09, .09), boxAt(c, k, 1.35, 3.2, .09, .09)); }
  const cabs = [], lights = []; for (const [c, h] of [[-2.45, .15], [2.45, 17]]) { cabs.push(boxAt(c, h + .55, 0, 2.9, 1.1, 2.4), boxAt(c, h + 2.6, 0, 2.9, .4, 2.4), boxAt(c, h + 2.85, 0, 2.5, .14, 2), ...[-1.4, -.47, .47, 1.4].flatMap(a => [-1.15, 1.15].map(b => boxAt(c + a, h + 1.6, b, .11, 1.8, .09)))); lights.push(boxAt(c, h + 1.75, 0, 2.76, 1.4, 2.26)); }
  // embasamento e escadaria do lado da Rua do Ouro
  const st = [boxAt(-.2, -PO / 2 - .2, 0, W + 1.4, PO + .4, PZ - .2)]; for (let i = 0; i < 15; i++) st.push(boxAt(W / 2 + .5 + (i + .5) * .32, -PO / 2 - .2 - (i + 1) * PO / 32, 0, .33, PO + .4 - (i + 1) * PO / 16, 4.6)); const rail = []; for (const e of [-1, 1]) for (let i = 0; i < 4; i++) rail.push(limbo([W / 2 + .5 + i * 1.2, 1.0 - i * .65, e * 2.35], [W / 2 + 1.7 + i * 1.2, .35 - i * .65, e * 2.35], .06), boxAt(W / 2 + .6 + i * 1.2, .42 - i * .65, e * 2.35, .05, 1.1, .05));
  for (let i = 0; i < 7; i++) for (const f of [-1, 1]) put('grade', -W / 2 - .6 + (i + .5) * 1.66, 0, f * (PZ / 2 - .2), 0, .83, .95);
  group(x, z, S, [[iron, [...solid, ...rail]], [creme, pale], [wood, cabs], [glass, lights], [lioz, st]], y + PO);
  // passadiço de treliça para o Largo do Carmo
  const X0 = -W / 2 - EX; for (let i = 0; i < 21; i++) for (const f of [-1, 1]) put('treli', X0 - 1.25 - i * 2.5, T + .05, f * 1.55, f > 0 ? 0 : Math.PI); group(x, z, S, [[iron, [boxAt(X0 - 26.2, T + .1, 0, 52.4, .18, 3.1), ...[-1.2, 1.2].flatMap(e => [-.9, .9].map(q => limbo([X0 - 20 + q * 1.5, -PO, e * 1.5], [X0 - 20 + q, T, e], .17))), ...Array.from({ length: 9 }, (_, i) => boxAt(X0 - 20, 1 + i * 3.4, 0, 2.6, .14, 3))]], [creme, [boxAt(X0 - 26.2, T - .02, 0, 52.2, .06, 2.7)]]], y + PO);
  for (const k in mods) { const m = new THREE.InstancedMesh(geo[k], iron, mods[k].length); mods[k].forEach((t, i) => m.setMatrixAt(i, t)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); if (/voluta|rede|grade|mao/.test(k)) m.userData.miudo = 130; scene.add(m); }
  block(x, z, S, W + 1.4, PZ, -.2, 0); block(x, z, S, 4.8, 4.8, W / 2 + 2.9, 0);
}

/** Ruínas do Carmo, no alto do muro onde o passadiço desemboca: cabeceira gótica, naves sem teto e os arcos nus contra o céu */
export function carmo({ group, S, H, lioz, recesso }) {
  const x = -206.3, z = -124, y0 = H(-196, -127) + 2.6, T = 7 * 4.35, P = [], esc = [], ch = 7.5 - y0;
  const ogiva = (c, w, a, b) => { const h = w / 2, q = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * 1.047; q.push([c + h - w + Math.cos(t) * w, b + Math.sin(t) * w]); } return [[c - h, a], [c + h, a], ...q, ...q.slice(0, -1).reverse().map(([u, v]) => [2 * c - u, v])]; };
  const muro = (w, h, d, vaos) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); s.holes = vaos.map(o => new THREE.Path(o.map(p => new THREE.Vector2(...p)))); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -d / 2); };
  // muro de suporte com contrafortes, da encosta à cota do largo
  P.push(boxAt(-84, (ch + T) / 2, 0, 48, T - ch, 27), boxAt(-84, T + .15, 0, 48.6, .5, 27.6)); for (let i = 0; i < 8; i++) for (const f of [-1, 1]) P.push(boxAt(-63 - i * 6, (ch + T) / 2 - 1.5, f * 14, 1.8, T - ch - 3, 2.2)); for (let i = -2; i <= 2; i++) P.push(boxAt(-59.4, (ch + T) / 2 - 1.5, i * 5.6, 2, T - ch - 3, 1.7));
  // capela-mor de cinco faces, com gigantes entre as frestas, e uma absidíola de cada lado
  for (const [cz, r, h, w] of [[0, 5.6, 15, 1.5], [9.4, 3.1, 9.5, 1], [-9.4, 3.1, 9.5, 1]]) for (let i = 0; i < 5; i++) { const a = -1.257 + i * .628, l = 2 * r * Math.tan(.314) + .5, q = muro(l, h, .9, [ogiva(0, w, h * .26, h * .72)]).rotateY(Math.PI / 2).translate(r, 0, 0); P.push(q.rotateY(a + Math.PI).translate(-71, T, cz)); const b = a + .314; if (i < 4) P.push(boxAt(-r * 1.05 - .5, h * .42, 0, 1.5, h * .84, .9).rotateY(b).translate(-71, T, cz), boxAt(-r * 1.05 - .2, h * .9, 0, .9, h * .18, .7).rotateY(b).translate(-71, T, cz)); esc.push(boxAt(r - .35, h * .5, 0, .1, h * .9, w * 1.4).rotateY(a + Math.PI).translate(-71, T, cz)); }
  // paredes das naves e, a cavalo entre elas, os arcos ogivais nus
  for (const f of [-1, 1]) { P.push(muro(36, 14.5, 1, [-14.4, -7.2, 0, 7.2, 14.4].map(c => ogiva(c, 4.6, .5, 5.2)).concat([-14.4, -7.2, 0, 7.2, 14.4].map(c => ogiva(c, 1.2, 10.6, 12.2)))).translate(-90, T, f * 5.8), muro(36, 9, .9, [-14.4, -7.2, 0, 7.2, 14.4].map(c => ogiva(c, 1.3, 3.4, 6))).translate(-90, T, f * 12.4)); for (let i = 0; i < 6; i++) P.push(boxAt(-72 - i * 7.2, T + 4, f * 13.4, 1.2, 8, 1.5)); }
  for (let i = 0; i < 5; i++) { const s = new THREE.Shape(), o = ogiva(0, 11.4, 0, 0).slice(2), e = o.map(([u, v]) => [u * 1.13, v * 1.1]); [...e, ...o.slice().reverse()].forEach((p, k) => s[k ? 'lineTo' : 'moveTo'](...p)); P.push(new THREE.ExtrudeGeometry(s, { depth: .9, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-75.6 - i * 7.2, T + 11.6, 0)); }
  group(x, z, S, [[lioz, P], [recesso, esc]], y0);
}

/** relógio da água, avançado por quem anima a cidade */
export const relogio = { value: 0 };

/** Coluna de D. Pedro IV (27,5 m, 1870) e as duas fontes francesas em ferro (1889) */
export function rossio({ group, block, carve, S, lioz, bronze, std }) {
  const P = [], st = [[9.4, 0, .35], [8.4, .35, .35], [7.4, .7, .35], [6.6, 1.05, .5]]; for (const [w, y, h] of st) P.push(boxAt(0, y + h / 2, 0, w, h, w));
  P.push(boxAt(0, 4.4, 0, 3.7, 5.8, 3.7), girdle(0, 0, 3.7, 3.7, [[1.55, .5], [2, .5], [2.1, .3], [2.35, .22], [2.45, 0]]), girdle(0, 0, 3.7, 3.7, [[6.2, 0], [6.3, .1], [6.5, .14], [6.6, .34], [6.8, .4], [6.95, .55], [7.2, .6], [7.3, .3], [7.31, -2]]), boxAt(0, 7.6, 0, 3.1, .6, 3.1));
  // escudos das cidades e festões
  for (let f = 0; f < 4; f++) for (const u of [-1.1, 0, 1.1]) P.push(new THREE.SphereGeometry(.36, 12, 8).scale(1, 1.25, .3).translate(u, 5.35, 1.86).rotateY(f * Math.PI / 2), tube([[u - .5, 5.9], [u - .25, 5.68], [u, 5.62], [u + .25, 5.68], [u + .5, 5.9]], .07, 1.88).rotateY(f * Math.PI / 2));
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, g = carve(i % 2 ? 'valor' : 'genio', 1.75, 0, 0, 0, a); P.push(boxAt(0, 1.75, 0, 1.7, .9, 1.7).rotateY(a).translate(Math.sin(a) * 3.05, 0, Math.cos(a) * 3.05)); if (g) { g.computeBoundingBox(); P.push(g.translate(Math.sin(a) * 3.15, 2.2 - g.boundingBox.min.y, Math.cos(a) * 3.15)); } }
  // fuste canelado, com o anel das Famas no terço inferior
  const f = new THREE.LatheGeometry([[1.12, 0], [1.13, 3.4], [1.11, 3.6], [1.06, 8], [1.0, 11], [.95, 13.2]].map(q => new THREE.Vector2(...q)), 96), p = f.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 3.5) { const k = 1 - .055 * (.5 + .5 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 24)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } f.computeVertexNormals();
  P.push(f.translate(0, 8.5, 0), new THREE.TorusGeometry(1.22, .2, 10, 40).rotateX(Math.PI / 2).translate(0, 8.12, 0), new THREE.TorusGeometry(1.16, .1, 8, 40).rotateX(Math.PI / 2).translate(0, 8.45, 0), new THREE.TorusGeometry(1.16, .1, 8, 40).rotateX(Math.PI / 2).translate(0, 12.05, 0), new THREE.TorusGeometry(.98, .07, 8, 40).rotateX(Math.PI / 2).translate(0, 21.65, 0), ...capital(0, 0, 0).map(g => g.scale(1.66, 1.4, 1.66).translate(0, 21.7, 0)), cyl(0, 23.8, 0, .95, .85, .9, 24), new THREE.TorusGeometry(.9, .1, 8, 28).rotateX(Math.PI / 2).translate(0, 24.6, 0));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, g = carve('gloria_m', 1.55, 0, 0, 0, 0); if (g) P.push(g.scale(.62, 1, .4).translate(0, 8.9, 1.16).rotateY(a)); }
  const escuro = std('#3a2c26', { roughness: .5, metalness: .4 }), rei = carve('viriato', 2.3, 0, 25.0, 0); escuro.userData.pedra = true; group(-207.5, -307, S, [[lioz, P], ...(rei ? [[escuro, [rei, ball(0, 24.75, 0, .9, 1, .4, 1)]]] : [])]); block(-207.5, -307, S, 9.2, 9.2);
  const water = std('#3c5350', { roughness: .07, metalness: .1 }), jet = new THREE.MeshStandardMaterial({ color: '#dfeaec', roughness: .25, transparent: true, side: THREE.DoubleSide, depthWrite: false }); water.userData.pedra = jet.userData.pedra = true;
  // água viva: o espelho treme com os pingos e os fios desfazem-se em gotas a caminho de baixo
  const ruido = 'varying vec3 vF;uniform float uF;float hF(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float nF(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hF(i),hF(i+vec2(1,0)),f.x),mix(hF(i+vec2(0,1)),hF(i+vec2(1,1)),f.x),f.y);}', liga = (m, k, f) => { m.onBeforeCompile = s => { s.uniforms.uF = relogio; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + ruido); f(s); }; m.customProgramCacheKey = () => k; };
  liga(water, 'fonte-agua', s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    {vec2 p=vF.xz*3.4;vec2 g=vec2(0.);for(int i=0;i<3;i++){float k=1.+float(i)*.9;vec2 q=p*k+vec2(uF*.9,-uF*.7)*(1.+float(i)*.4)+float(i)*5.;g+=vec2(nF(q+vec2(.12,0.))-nF(q-vec2(.12,0.)),nF(q+vec2(0.,.12))-nF(q-vec2(0.,.12)))/k;}
    float r=length(vF.xz),o=sin(r*13.-uF*7.)*.05*smoothstep(4.4,3.2,r)*smoothstep(2.2,3.,r);normal=normalize(normal+(viewMatrix*vec4(g.x*.34+o*vF.x/max(r,.1),0.,g.y*.34+o*vF.z/max(r,.1),0.)).xyz);}`); });
  liga(jet, 'fonte-jato', s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    {float a=atan(vF.z,vF.x)*26.,q=nF(vec2(a*2.,vF.y*2.6+uF*6.5))*.6+nF(vec2(a*5.,vF.y*9.+uF*11.))*.4,fio=smoothstep(.36,.66,q),desc=smoothstep(3.6,1.,vF.y);diffuseColor.a=mix(.5,.95,fio)*mix(1.,fio,desc)*.62;}`); });
  const lathe = (q, m = 40) => new THREE.LatheGeometry(q.map(a => new THREE.Vector2(...a)), m), taca = (r, y) => { const g = lathe([[.2, -.75], [.45, -.7], [r * .55, -.42], [r * .86, -.12], [r, .02], [r * 1.02, .12], [r * .97, .16], [r * .9, .04], [.1, -.05]], 48), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + .02 * Math.cos(Math.atan2(q.getZ(i), q.getX(i)) * 16); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } g.computeVertexNormals(); return g.translate(0, y, 0); };
  // ferro pintado de verde: claro e escorrido onde a água bate
  const verde = std('#4f5e57', { roughness: .5, metalness: .25 }); verde.userData.pedra = true; verde.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vF,vFn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=position;vFn=normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFn;uniform float uZ;' + ruido.replace('uniform float uF;', '')).replace('#include <color_fragment>', `#include <color_fragment>
    {float a=atan(vF.z,vF.x)*9.,e=nF(vec2(a*2.3,vF.y*.8))*.6+nF(vF.xy*6.+vF.zz*4.)*.4;diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.55,.6,.6),diffuseColor.rgb*vec3(1.25,1.38,1.3),smoothstep(.32,.68,e));diffuseColor.rgb*=.75+.25*smoothstep(-.6,.6,vFn.y);}`); }; verde.customProgramCacheKey = () => 'fonte-ferro';
  for (const [x, z] of [[-219.6, -355], [-190.3, -262]]) {
    const B = [lathe([[1.7, 0], [1.7, .3], [1.3, .5], [.95, .9], [.85, 1.5], [.6, 2.2], [.5, 3.4], [.6, 3.5]], 16), taca(2.6, 3.9), lathe([[.42, 3.8], [.34, 4.2], [.42, 4.5], [.24, 5.2], [.3, 5.6]], 14), taca(1.35, 6.1), lathe([[.3, 6], [.2, 6.4], [.26, 6.6]], 12)];
    B.push(lathe([[.2, 6.5], [.32, 6.75], [.16, 6.95], [.5, 7.2], [.52, 7.28], [.12, 7.3], [.2, 7.6], [.1, 7.8], [.3, 7.95], [.06, 8.1], [.12, 8.3], [0, 8.6]], 16)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4, g = carve('gloria_m', .62, 0, 0, 0, a), h = carve('gloria_m', .72, 0, 4.0, .55, 0); if (g) { g.computeBoundingBox(); B.push(g.translate(Math.sin(a) * 1.45, .75 - g.boundingBox.min.y, Math.cos(a) * 1.45)); } if (h) B.push(h.scale(1, .82, 1).translate(0, .72, 0).rotateY(a)); }
    // tritões e sereias à volta, a soprar para a taça
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .2, g = carve('gloria_m', .56, 0, 0, 0, a + Math.PI); if (g) { g.computeBoundingBox(); B.push(g.translate(Math.sin(a) * 3.85, .62 - g.boundingBox.min.y - .22, Math.cos(a) * 3.85)); } }
    // bicas em redor
    const J = []; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; J.push(tube([[2.6, 4.02], [2.85, 3.9], [3.1, 3.2], [3.22, 2.2], [3.3, .6]].map(([r, h]) => [Math.cos(a) * r, h, Math.sin(a) * r]), .022)); if (i % 2) J.push(tube([[1.35, 6.2], [1.5, 6.1], [1.7, 5.4], [1.78, 4]].map(([r, h]) => [Math.cos(a) * r, h, Math.sin(a) * r]), .016)); if (i % 2 === 0) J.push(tube([[3.9, 1.9], [3.6, 2.9], [3.0, 3.8], [2.5, 4.2], [2.2, 4.0]].map(([r, h]) => [Math.cos(a) * r, h, Math.sin(a) * r]), .018)); }
    group(x, z, 0, [[lioz, [lathe([[5.7, 0], [5.7, .18], [5.45, .22], [5.38, .62], [5.55, .72], [5.55, .88], [4.95, .9], [4.95, .4], [0, .4]], 64)]], [water, [new THREE.CircleGeometry(4.96, 48).rotateX(-Math.PI / 2).translate(0, .66, 0), new THREE.CircleGeometry(2.4, 32).rotateX(-Math.PI / 2).translate(0, 3.98, 0), new THREE.CircleGeometry(1.22, 24).rotateX(-Math.PI / 2).translate(0, 6.18, 0)]], [verde, B], [jet, J]]); block(x, z, .4, 8.6, 8.6); block(x, z, .4 + Math.PI / 4, 8.6, 8.6);
  }
}

/** Sé de Lisboa, frente poente: duas torres com ameias, portal românico em arquivoltas e rosácea. O corpo atrás é o edifício da cidade. */
export function se({ group, block, pedra, recesso, glass, wood }) {
  const P = [], D = [], G = [], M = [], ry = Math.atan2(-.995, .098), rom = (c, w, y0, h, g = 0) => arcado(c, w, y0, h, g);
  const ameias = (x0, x1, z, y, a = 0, ox = 0, oz = 0) => { const n = Math.round((x1 - x0) / 1.75), p = (x1 - x0) / n; for (let i = 0; i < n; i++) for (const g of [boxAt(x0 + (i + .5) * p, y + .6, z, p * .58, 1.2, .6), new THREE.ConeGeometry(p * .44, .42, 4).rotateY(Math.PI / 4).scale(1, 1, .75).translate(x0 + (i + .5) * p, y + 1.4, z)]) P.push(g.rotateY(a).translate(ox, 0, oz)); };
  const W = 9.6, F = 10.2, A = 27;
  for (const e of [-1, 1]) {
    const cx = e * 9.6, cz = 3.2 - F / 2;
    for (const [a, w, d] of [[0, W, F], [Math.PI / 2, F, W], [-Math.PI / 2, F, W], [Math.PI, W, F]]) {
      const put = (L, ...g) => L.push(...g.map(q => q.rotateY(a).translate(cx, 0, cz))), z = d / 2;
      put(P, wall([[-w / 2, -5], [w / 2, -5], [w / 2, A], [-w / 2, A]], [rom(0, .5, 6.2, 2.4), rom(0, 1.3, 12.6, 3.1), rom(-1.35, 1.5, 19.8, 4.4), rom(1.35, 1.5, 19.8, 4.4)], .8, z - .8));
      put(D, boxAt(0, 12, z - 1.1, w - 1.7, 30, .1));
      // colunelos e arquivoltas dos vãos
      for (const [c, q, y, h] of [[0, 1.3, 12.6, 3.1], [-1.35, 1.5, 19.8, 4.4], [1.35, 1.5, 19.8, 4.4]]) { put(P, tube(rom(c, q, y, h, .13), .1, z + .02), tube(rom(c, q, y, h, .36).slice(1, -1), .07, z + .02)); for (const s of [-1, 1]) put(P, cyl(c + s * (q / 2 - .12), y, z - .3, .1, .1, h - q / 2, 8), boxAt(c + s * (q / 2 - .12), y + h - q / 2 + .06, z - .3, .34, .24, .34)); put(P, boxAt(c, y - .12, z + .05, q + .7, .24, .3)); }
      // contrafortes de canto, cordões e cachorrada
      for (const s of [-1, 1]) put(P, boxAt(s * (w / 2 - .62), 6.7, z + .22, 1.5, 23.4, .5), new THREE.BoxGeometry(1.5, .1, .74).rotateX(.75).translate(s * (w / 2 - .62), 18.55, z + .2));
      put(P, boxAt(0, 11.3, z + .06, w + .1, .3, .3), boxAt(0, 18.85, z + .1, w + .2, .34, .4), boxAt(0, .2, z + .2, w + .4, 2.2, .6), boxAt(0, A - .3, z + .18, w + .66, .32, .6)); for (let i = 0; i < 9; i++) put(P, boxAt((i - 4) * w / 9.2, A - .72, z + .1, .3, .5, .42));
      ameias(-w / 2 - .1, w / 2 + .1, z + .1, A - .1, a, cx, cz);
    }
    P.push(boxAt(cx, A - .4, cz, W - .2, .4, F - .2), new THREE.ConeGeometry(4.4, 1.6, 4).rotateY(Math.PI / 4).translate(cx, A + .5, cz));
  }
  // corpo central recuado: portal fundo, cordão, rosácea e terraço ameado
  const z = 2.4; P.push(wall([[-4.9, -5], [4.9, -5], [4.9, 20], [-4.9, 20]], [rom(0, 6, 0, 9), arc(0, 14.9, 2.5, 2.5, 0, Math.PI * 2, 40).slice(0, -1)], .7, z - .7));
  for (let i = 0; i < 5; i++) { const w = 6 - i * .62, h = 9 - i * .36, d = z - i * .36; P.push(wall(rom(0, w + .9, -.2, h + .45), [rom(0, w - .62, -.1, h - .31)], .3, d - .5), tube(rom(0, w, .3, h - .3, -.08), .13, d - .12)); for (const s of [-1, 1]) P.push(boxAt(s * (w / 2 - .06), h - w / 2 + .1, d - .1, .46, .42, .46), boxAt(s * (w / 2 - .06), .35, d - .1, .44, .7, .44)); }
  M.push(boxAt(0, 3.6, z - 1.95, 3.7, 7.6, .16), ...[-1, 1].flatMap(s => [1.3, 3.3, 5.1].map(y => boxAt(s * .82, y, z - 1.84, 1.3, 1.6, .1)))); D.push(boxAt(0, 4.4, z - 2.06, 7, 9.4, .1));
  P.push(boxAt(0, 10.7, z + .1, 9.6, .34, .5), boxAt(0, 18.6, z + .12, 9.6, .34, .5)); for (let i = 0; i < 9; i++) P.push(boxAt((i - 4) * 1.02, 10.32, z + .08, .3, .42, .4)); ameias(-4.8, 4.8, z - .2, 19.9);
  for (const [r, t] of [[2.62, .16], [2.95, .09], [2.3, .1], [.62, .1]]) P.push(new THREE.TorusGeometry(r, t, 8, 44).translate(0, 14.9, z + (r > 2.4 ? .03 : -.3)));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a), b = a + Math.PI / 12; P.push(limbo([c * .62, 14.9 + s * .62, z - .3], [c * 1.75, 14.9 + s * 1.75, z - .3], .11), new THREE.TorusGeometry(.4, .06, 6, 16).translate(Math.cos(b) * 1.86, 14.9 + Math.sin(b) * 1.86, z - .3)); }
  G.push(new THREE.CircleGeometry(2.5, 36).translate(0, 14.9, z - .5)); for (let i = 0; i < 7; i++) P.push(boxAt(0, -.1 - i * .17, z + 1.4 + i * .34, 9.5, .18, 2.8 + i * .68));
  block(324.8, 131.7, ry, 9.8, 2.6, 0, 1.1); for (const e of [-1, 1]) block(324.8, 131.7, ry, 10.4, 10.8, e * 9.6, -1.7);
  group(324.8, 131.7, ry, [[pedra, P], [recesso, D], [glass, G], [wood, M]]);
}
