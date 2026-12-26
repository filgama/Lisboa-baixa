// Arco da Rua Augusta (Veríssimo José da Costa, 1873). Cotas tiradas de fotografias frontais, à escala das colunas de ~11 m.
// Eixos locais: +z é o Terreiro do Paço, -z a Rua Augusta, x = 0 o eixo do vão.
import * as THREE from 'three';
import { canvas, texture, boxAt } from './util.js';
import { girdle } from './vaos.js';
import { arms, capital, cyl } from './cantaria.js';

const W = 4.5, SPRING = 15, F = 4.7, N = -6.4, HALF = 10.4;     // meio vão, nascente, face sul, face norte, meia largura
const ENT = [[-2.9, 0], [-2.86, .06], [-2.45, .07], [-2.42, .13], [-2.02, .14], [-1.98, .22], [-1.86, .24], [-1.84, .03], [-1.0, .03], [-.96, .12], [-.8, .16], [-.76, .3], [-.62, .32], [-.6, .62], [-.36, .66], [-.3, .74], [-.1, .86], [0, .9], [.02, 0], [.02, -2]];
const TOP = [[0, 0], [.05, .1], [.3, .12], [.36, .26], [.6, .32], [.64, .72], [.95, .78], [1.05, .95], [1.4, 1.12], [1.52, 1.14], [1.55, 0], [1.55, -3]];
const BASE = [[0, .16], [.32, .16], [.36, .08], [.46, .06], [.5, 0]], CAP = [[-.3, 0], [-.27, .07], [-.18, .09], [-.12, .18], [-.02, .2], [0, .16], [.01, 0], [.01, -1]];
const at = (prof, y) => prof.map(([a, o]) => [a + y, o]);
const span = (x0, x1, y0, y1, z0, z1) => boxAt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
const ring = (r0, r1, d, z, y = SPRING, a0 = 0, a1 = Math.PI) => { const q = new THREE.Shape(); q.absarc(0, y, r1, a0, a1, false); q.absarc(0, y, r0, a1, a0, true); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1, curveSegments: 40 }).translate(0, 0, z); };
const bola = (x, y, z, r, a = 1, b = 1, c = 1) => new THREE.SphereGeometry(r, 7, 5).scale(a, b, c).translate(x, y, z);
/** bloco com base e cornija próprias */
const block = (x, z, w, d, y0, y1, base = BASE, cap = CAP) => [span(x - w / 2, x + w / 2, y0, y1 - .01, z - d / 2, z + d / 2), girdle(x, z, w, d, at(base, y0)), girdle(x, z, w, d, at(cap, y1))];
/** almofada rebaixada: só a moldura, em relevo sobre a face */
const panel = (x, y0, y1, w, z, s, t = .1) => [[x, y0, w, t], [x, y1, w, t]].map(([a, b, c, d]) => boxAt(a, b, z + s * .03, c, d, .1)).concat([-1, 1].map(e => boxAt(x + e * w / 2, (y0 + y1) / 2, z + s * .03, t, y1 - y0 + t, .1)));

/** folha alongada de relevo, com nervura, deitada no plano e com a ponta a sair */
const LEAF = (() => { const g = new THREE.PlaneGeometry(1, 1, 2, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = p.getY(i) + .5, w = .5 * Math.sin(Math.PI * Math.min(1, t * .92 + .06)) ** .8; p.setXYZ(i, u * w, t, .16 * (1 - u * u) * (1 - .4 * t) + .22 * t * t - .05 * (Math.abs(u) < .1 ? 1 : 0)); } g.computeVertexNormals(); return g; })();
const leaf = (x, y, a, l, w, z = 0, lift = 1) => LEAF.clone().scale(w, l, w * lift).rotateZ(a - Math.PI / 2).translate(x, y, z);

/** o grande relevo do ático: concha, cartela, palmas, grinaldas e ramos sobre a arquivolta. `clock` põe o relógio no lugar das armas */
function relief(z, s, clock) {
  const o = [], C = 22.75;
  // raios da concha e cercadura da cartela
  for (let i = 0; i < 34; i++) { const a = -.95 + i / 33 * 5.04; o.push(new THREE.CapsuleGeometry(.1, .62, 1, 5).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 1.92, C + Math.sin(a) * 1.92, .1)); }
  o.push(new THREE.TorusGeometry(2.36, .13, 8, 60).translate(0, C, .12), new THREE.TorusGeometry(1.48, .1, 8, 48).translate(0, C, .16), new THREE.CylinderGeometry(2.3, 2.3, .1, 48).rotateX(Math.PI / 2).translate(0, C, .02));
  if (!clock) o.push(...arms(0, C - .25, .1, .84));
  for (const e of [-1, 1]) {
    // palmas abertas em leque, como penas, de cada lado
    for (let i = 0; i < 9; i++) { const a = 1.35 - i * .2, l = 2.35 - Math.abs(i - 3) * .13, x0 = 2.25 + i * .05, y0 = C - .55 + (4 - i) * .13, bend = .5 - i * .05, P = Array.from({ length: 7 }, (_, k) => { const t = k / 6; return new THREE.Vector3(e * (x0 + Math.cos(a + bend * t) * l * t), y0 + Math.sin(a + bend * t * .6) * l * t, .12 + .22 * t * t); }); o.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 7, .055, 4)); for (let k = 1; k < 7; k++) for (const q of [-1, 1]) { const p = P[k], b = Math.atan2(P[k].y - P[k - 1].y, P[k].x - P[k - 1].x); o.push(leaf(p.x, p.y, b + q * .55, .5, .17, p.z - .06)); } }
    // flores
    for (const [x, y, r] of [[2.55, C + 1.75, .3], [3.05, C + 1.6, .24], [2.2, C + 2.2, .2]]) { for (let k = 0; k < 6; k++) o.push(leaf(e * x, y, k * 1.047, r * 1.25, r * .85, .22)); o.push(bola(e * x, y, .34, r * .34)); }
    // grinalda de louro: desce da concha, sobe e cai em pendente
    const G = new THREE.CatmullRomCurve3([[2.0, C + 1.2], [2.35, C - .1], [2.9, C - 1.15], [3.7, C - 1.05], [4.35, C + .6]].map(([x, y]) => new THREE.Vector3(e * x, y, .3)));
    for (let k = 0; k < 26; k++) { const p = G.getPoint(k / 25), t = G.getTangent(k / 25), a = Math.atan2(t.y, t.x); for (const q of [-1, 0, 1]) o.push(leaf(p.x, p.y, a + q * .75, .36, .24, .3 - Math.abs(q) * .1, 1.6)); }
    for (let k = 0; k < 13; k++) { const y = C + .55 - k * .24, w = .13 + .05 * Math.sin(k / 12 * Math.PI); for (const q of [-1, 1]) o.push(bola(e * 4.35 + q * w * .7, y, .18, w, .9, 1.15, .9)); o.push(bola(e * 4.35, y - .1, .28, w)); }
    // ramos que acompanham a arquivolta, com folhas e bagas
    for (let j = 0; j < 3; j++) { const R = W + 1.15 + j * .52, a0 = 1.36 - j * .05, a1 = .52 + j * .09, P = Array.from({ length: 9 }, (_, k) => { const t = k / 8, a = a0 + (a1 - a0) * t, r = R + .14 * Math.sin(t * 9 + j * 2); return new THREE.Vector3(e * Math.cos(a) * r, SPRING + Math.sin(a) * r, .12 + .05 * Math.sin(t * 7 + j)); }); o.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 14, .06, 4)); const c = new THREE.CatmullRomCurve3(P); for (let k = 1; k < 15; k++) { const p = c.getPoint(k / 15), t = c.getTangent(k / 15), a = Math.atan2(t.y, t.x), q = k % 2 ? 1 : -1; if (p.y > C + .2 || Math.abs(p.x) > 4.85) continue; o.push(leaf(p.x, p.y, a + q * .85, .5, .3, .1, 1.3), leaf(p.x, p.y, a + q * 1.7, .34, .24, .14, 1.4)); if (k % 3 === 0) for (const [u, v] of [[0, 0], [.1, .06], [-.05, .11]]) o.push(bola(p.x + u, p.y + v + q * .2, .2, .075)); } }
  }
  // penacho sobre a cartela
  for (let i = 0; i < 9; i++) o.push(leaf(0, C + 2.35, Math.PI / 2 + (i - 4) * .3, 1.05 - Math.abs(i - 4) * .06, .34, .2));
  return o.map(g => (s < 0 ? g.scale(1, 1, 1.7).rotateY(Math.PI) : g.scale(1, 1, 1.7)).translate(0, 0, z));
}

export function arco({ group, block: wall, carve, S, lioz, bronze, recesso }) {
  const P = [], miudo = [], fundo = [], D = F - N, mid = (F + N) / 2;
  // corpo: dois pilares e o cheio por cima da volta
  { const s = new THREE.Shape(); s.moveTo(-HALF, 0); s.lineTo(-W, 0); s.lineTo(-W, SPRING); s.absarc(0, SPRING, W, Math.PI, 0, true); s.lineTo(W, 0); s.lineTo(HALF, 0); s.lineTo(HALF, SPRING); s.lineTo(9.2, SPRING); s.lineTo(9.2, 26.2); s.lineTo(-9.2, 26.2); s.lineTo(-9.2, SPRING); s.lineTo(-HALF, SPRING); s.closePath(); P.push(new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, N)); }
  // caixotões da abóbada
  for (let j = 0; j < 5; j++) for (let i = 0; i < 13; i++) { const a = (i + .5) / 13 * Math.PI, z = N + D * (j + .5) / 5, w = 2 * W * Math.sin(Math.PI / 26) - .16, l = D / 5 - .2; const put = g => miudo.push(g.rotateZ(a - Math.PI / 2).translate(0, SPRING, z)); for (const e of [-1, 1]) { put(new THREE.BoxGeometry(w, .16, .1).translate(0, W - .06, e * l / 2)); put(new THREE.BoxGeometry(.1, .16, l).translate(e * w / 2, W - .06, 0)); } put(new THREE.SphereGeometry(.2, 6, 3).scale(1, .5, 1).translate(0, W - .03, 0)); }
  // ordem do lado do Terreiro: em cada pilar, um par de colunas avançado, uma recuada para fora e outra junto ao vão
  for (const e of [-1, 1]) {
    const px = e * 7.12, pw = 3.5, pz = F + 1.15, pd = 2.5;
    P.push(...block(px, pz, pw, pd, 0, 1.85), ...block(e * 10.15, F + .45, 1.5, 1.5, 0, 1.85), ...block(e * 4.95, F + .3, 1.3, 1.3, 0, 1.85));
    for (const [x, z, r] of [[e * 6.22, F + 1.65, .56], [e * 8.02, F + 1.65, .56], [e * 10.15, F + .5, .53], [e * 4.95, F + .35, .5]]) {
      const shaft = new THREE.LatheGeometry([[r * 1.0, 0], [r * 1.0, 2.6], [r * .985, 4.6], [r * .95, 6.6], [r * .9, 8.1], [r * .86, 8.75]].map(q => new THREE.Vector2(...q)), 26).translate(x, 2.2, z), k = r / .56;
      P.push(shaft, boxAt(x, 1.93, z, r * 2.7, .16, r * 2.7), new THREE.TorusGeometry(r * 1.17, .085, 8, 26).rotateX(Math.PI / 2).translate(x, 2.09, z), new THREE.TorusGeometry(r * 1.07, .055, 8, 26).rotateX(Math.PI / 2).translate(x, 2.24, z), new THREE.TorusGeometry(r * .9, .04, 6, 24).rotateX(Math.PI / 2).translate(x, 10.9, z), ...capital(0, 0, 0).map(g => g.scale(k * .82, .8, k * .82).translate(x, 10.94, z)));
    }
    // pilastras atrás das colunas avançadas
    for (const x of [6.22, 8.02]) P.push(boxAt(e * x, 7, F + .1, 1.05, 10.2, .3));
    P.push(...[[px, F + .9, pw, 3], [e * 10.15, F - .3, 1.5, 2.6], [e * 4.95, F - .1, 1.3, 1.7]].flatMap(([x, z, w, d]) => [span(x - w / 2, x + w / 2, 12.1, 15, z - d / 2, z + d / 2), girdle(x, z, w, d, at(ENT, 15))]));
    // pedestais e estátuas do ático
    P.push(...block(px, F + .95, 3, 2.3, 15, 17.55), ...block(px, F + .85, 2.35, 1.9, 17.55, 19.3), ...block(e * 9.75, F - .5, 1.6, 1.9, 15, 18.6));
    const h = [['navegador', 'viriato'], ['viriato', 'navegador']][e < 0 ? 0 : 1], a = carve(h[0], 2.5, px, 19.3, F + .85, e * -.06), b = carve(h[1], 2.2, e * 9.75, 18.6, F - .1, e * .32); if (a) P.push(a, b);
    // pilastra do ático com almofada por trás da estátua
    P.push(span(px - 1.75, px + 1.75, 15, 26.2, F - .1, F + .38), ...panel(px, 20.2, 25.5, 2.2, F + .38, 1), span(e < 0 ? -10.3 : 9, e < 0 ? -9 : 10.3, 15, 26.2, N + 1, F - 1.1), ...panel(e * 9.75, 20, 25.4, .8, F - 1.1, 1, .07));
    // alas: um vão de galeria revestido a pedra, com a pilastra extrema e o rio deitado em cima
    const [x0, bw] = e < 0 ? [9.84, 4.235] : [10.42, 4.577], cx = e * (x0 + bw / 2), x1 = x0 + bw, z = 4.2, L = (a, b, y0, y1, d0 = z - .1, d1 = z + .1) => span(Math.min(a, b) , Math.max(a, b), y0, y1, d0, d1);
    P.push(L(cx - .92, e < 0 ? -x1 : x0, 6.05, 12.2), L(cx + .92, e < 0 ? -x0 : x1, 6.05, 12.2), L(cx - .93, cx + .93, 9.35, 12.2), ...panel(cx, 10.25, 11.7, 1.9, z + .1, 1, .08));
    for (const x of [x1, x0 + .55]) P.push(L(e * x - .5, e * x + .5, 0, 11.0, z - .1, z + .42), boxAt(e * x, .8, z + .2, 1.16, 1.6, .7), boxAt(e * x, 1.66, z + .2, 1.1, .12, .62), ...capital(0, 0, 0).map(g => g.scale(.62, .8, .3).translate(e * x, 10.9, z + .22)));
    P.push(L(e * (x0 - .3), e * (x1 + .55), 12.1, 15, 1.2, z + .4), girdle(e * (x0 + x1 + .25) / 2, 2.8, bw + .85, 3.6, at(ENT, 15)), ...block(cx, 2.9, bw + .5, 2.6, 15, 17.1));
    const r = carve('rio', 2.55, 0, 0, 0); if (r) { if (e > 0) P.push(r.translate(cx, 18.05, 3.1)); else { const m = r.scale(-1, 1, 1), i = m.index; if (i) { const q = i.clone(); for (let k = 0; k < q.count; k += 3) { const t = q.getX(k); q.setX(k, q.getX(k + 1)); q.setX(k + 1, t); } m.setIndex(q); } P.push(m.translate(cx, 18.05, 3.1)); } }
    // volutas onde o rio assenta
    for (const q of [-1, 1]) { const V = Array.from({ length: 24 }, (_, k) => { const t = k / 23 * 9, R = .5 * (1 - k / 27); return new THREE.Vector3(cx + q * (1.95 + Math.cos(t) * R), 17.55 + Math.sin(t) * R, 3.6); }); P.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(V), 40, .1, 6)); }
    // lado da Rua Augusta: pilastras, sem estátuas
    for (const x of [5.75, 8.85]) P.push(boxAt(e * x, 6.4, N - .12, 1.25, 9.1, .34), ...block(e * x, N - .15, 1.5, .5, 0, 1.85), ...capital(0, 0, 0).map(g => g.scale(.8, .8, .32).translate(e * x, 10.94, N - .1)), boxAt(e * x, 6.6, N - .3, .8, 7.6, .08));
    P.push(boxAt(e * 7.3, 6.4, N - .02, 1.7, 9, .1), girdle(e * 7.35, N + .9, 5.3, 2.4, at(ENT, 15)), span(e * 7.35 - 2.65, e * 7.35 + 2.65, 12.1, 15, N - .3, N + 1), ...block(e * 7.2, N + .4, 3.6, 1.4, 15, 17.55), span(e * 7.2 - 1.6, e * 7.2 + 1.6, 15, 26.2, N - .3, N + .1), ...panel(e * 7.2, 18.6, 25.4, 2.1, N - .3, -1));
  }
  // o campo do relevo: fundo enegrecido entre as pilastras, recortado pela arquivolta
  for (const [z, s] of [[F + .03, 1], [N - .03, -1]]) { const q = new THREE.Shape(); q.moveTo(-5.3, 25.7); q.lineTo(-5.3, 17.7); q.lineTo(-Math.sqrt(5.24 ** 2 - 2.7 ** 2), 17.7); q.absarc(0, SPRING, 5.24, Math.PI - Math.asin(2.7 / 5.24), Math.asin(2.7 / 5.24), true); q.lineTo(5.3, 17.7); q.lineTo(5.3, 25.7); q.closePath(); const g = new THREE.ShapeGeometry(q, 40); if (s < 0) g.rotateY(Math.PI); fundo.push(g.translate(0, 0, z)); }
  // imposta por dentro da passagem
  for (const e of [-1, 1]) P.push(girdle(e * (W + .5), mid, 1, D - .4, at(ENT.filter(q => q[0] > -1.1 && q[0] < .01).map(([y, o]) => [y, o * .45]), 15)));
  for (const [z, s] of [[F, 1], [N, -1]]) { const k = z + (s < 0 ? -.1 : 0); P.push(ring(W, W + .34, .1, k), ring(W + .34, W + .62, .16, k - (s < 0 ? .06 : 0)), ring(W + .62, W + .74, .24, k - (s < 0 ? .14 : 0))); P.push(new THREE.CylinderGeometry(.5, .36, 1.5, 4, 1).rotateY(Math.PI / 4).scale(1.1, 1, .9).translate(0, SPRING + W + .42, z + s * .3), new THREE.CylinderGeometry(.24, .24, .8, 14).rotateZ(Math.PI / 2).translate(0, SPRING + W + 1.02, z + s * .52), new THREE.CylinderGeometry(.16, .16, .74, 12).rotateZ(Math.PI / 2).translate(0, SPRING + W - .12, z + s * .44)); miudo.push(...relief(z, s, s < 0)); }
  // cornija principal, com os ressaltos das pilastras, e o ático
  P.push(span(-10.3, 10.3, 26.2, 27.75, N + .6, F - .9), girdle(0, (F - 1.1 + N + 1) / 2, 20.6, F - 1.1 - N - 1, at(TOP, 26.2)), girdle(0, mid, 18.4, D, at(TOP, 26.2)));
  for (const e of [-1, 1]) P.push(girdle(e * 7.12, mid, 3.5, D + .76, at(TOP, 26.2)), ...block(e * 7.12, mid, 3.7, D + .7, 27.7, 29.6, [[0, .1], [.2, .1], [.24, 0]]));
  P.push(...block(0, mid, 18.6, D - .1, 27.7, 29.5, [[0, .1], [.2, .1], [.24, 0]]), ...block(0, F - 1.6, 6.4, 3.2, 29.5, 30.6, [[0, .05], [.06, 0]], [[-.05, .05], [0, .05], [.01, 0]]), ...block(0, F - 1.7, 4, 2.6, 30.6, 31.8, [[0, .04], [.06, 0]], [[-.05, .05], [0, .05], [.01, 0]]));
  for (const e of [-1, 1]) for (const z of [F - 1, N + 1]) P.push(boxAt(e * 9.4, 29.9, z, .5, .6, .5), bola(e * 9.4, 30.4, z, .28));
  const g = carve('gloria', 3.3, 0, 31.8, F - 1.7); let C = []; if (g) { P.push(g, carve('valor', 2.55, -3.35, 31.75, F - 1.3, -.12), carve('genio', 2.55, 3.35, 31.75, F - 1.3, .12)); C = [carve('coroas', 3.3, 0, 31.8, F - 1.7)]; } else P.push(boxAt(0, 34, F - 1.7, 1.4, 5, 1.2));
  P.push(cyl(0, 37.4, F - 1.8, .025, .012, 2.4, 6));

  const letter = (w, h, px, lines) => { const [c, q] = canvas(1024, Math.round(1024 * h / w)); q.clearRect(0, 0, c.width, c.height); q.fillStyle = '#23322d'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `700 ${px}px Marcellus, "Times New Roman", serif`; lines.forEach((t, i) => q.fillText(t, 512, c.height * (i + .5) / lines.length + px * .04, 1000)); const t = texture(c); return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, metalness: .4, polygonOffset: true, polygonOffsetFactor: -2 }); };
  const [k, q] = canvas(512); q.fillStyle = '#e4dcc8'; q.beginPath(); q.arc(256, 256, 254, 0, 7); q.fill(); q.strokeStyle = q.fillStyle = '#1d1c1a'; q.lineWidth = 6; q.beginPath(); q.arc(256, 256, 236, 0, 7); q.moveTo(422, 256); q.arc(256, 256, 166, 0, 7); q.stroke();
  q.font = '600 54px "Times New Roman", serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { q.save(); q.translate(256, 256); q.rotate(i * Math.PI / 6); q.fillText(n, 0, -200); q.restore(); }); for (let i = 0; i < 60; i++) { q.save(); q.translate(256, 256); q.rotate(i * Math.PI / 30); q.fillRect(-1.5, -236, 3, i % 5 ? 9 : 16); q.restore(); }
  const hand = (a, l, w) => { q.save(); q.translate(256, 256); q.rotate(a); q.beginPath(); q.moveTo(-w, 34); q.lineTo(-w * .5, -l * .8); q.lineTo(0, -l); q.lineTo(w * .5, -l * .8); q.lineTo(w, 34); q.fill(); q.restore(); }; hand(4.17 / 12 * 6.2832 , 128, 11); hand(17 / 60 * 6.2832, 206, 8); q.beginPath(); q.arc(256, 256, 17, 0, 7); q.fill();
  const face = new THREE.MeshStandardMaterial({ map: texture(k), roughness: .6 }); for (const m of [face]) m.userData.pedra = true;
  group(15.8, 284.2, S, [[lioz, P], [recesso, fundo], [lioz, miudo, false], ...(C.length ? [[bronze, C]] : []),
    [letter(11.6, 1.05, 54, ['VT.SIT.OMNIBVS.DOCVMENTO.P.P.D.']), [new THREE.PlaneGeometry(11.6, 1.05).translate(0, 28.72, F + .02)]],
    [letter(3.7, 1.0, 118, ['VIRTVTIBVS']), [new THREE.PlaneGeometry(3.7, 1.0).translate(0, 31.2, F - .36)]], [letter(3.1, .95, 130, ['MAIORVM']), [new THREE.PlaneGeometry(3.1, .95).translate(0, 30.05, F + .04)]],
    [face, [new THREE.CircleGeometry(1.42, 48).rotateY(Math.PI).translate(0, 22.75, N - .2)]]]);
  for (const f of [-1, 1]) { wall(15.8, 284.2, S, HALF - W, D, f * (HALF + W) / 2, mid); wall(15.8, 284.2, S, 4.9, 2.6, f * 7.4, F + 1.2); }

}
