// Vãos pombalinos a sério: a parede é furada e atrás do buraco há ombreira, caixilho, vidro e um quarto.
// Medidas no vão normalizado de 3,0 × 3,6 m; +z é a rua e z = 0 o plano do reboco.
import * as THREE from 'three';
import { Batch } from './util.js';

const REC = -.24;                                              // recuo do caixilho
const cache = new Map(), G = v => { const k = v.toFixed(2); if (!cache.has(k)) cache.set(k, new THREE.Color(v, v, v)); return cache.get(k); };
/** o que a parede deixa de ter em cada tipo de piso: meia largura, base, topo, nascente do arco (0 = verga direita) */
export const HOLES = { door: [.8, 0, 2.95, 2.58], shop: [1.22, 0, 2.95, 0], balcony: [.62, 0, 2.77, 0], sill: [.62, .9, 2.78, 0], attic: [.6, .82, 2.5, 2.2], tile: [.62, .9, 2.78, 0], noble: [.64, 0, 2.77, 0] };

/** pormenor com que se constrói: 0 ao pé, 1 a partir de ~18 m (o chanfro já é menor que um píxel), 2 ao longe */
let LOD = 0;

/** caixa com as arestas da frente chanfradas; sem costas */
function bev(B, x0, x1, y0, y1, z0, z1, c = .012, g = 1, skip = '') {
  if (LOD) {
    const F = G(g), S = G(g * .93); B.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], F);
    if (LOD > 1 && z1 - z0 < .06) return;
    if (!skip.includes('l')) B.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], S);
    if (!skip.includes('r')) B.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], S);
    if (!skip.includes('t') && LOD < 2) B.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], F);
    if (!skip.includes('b')) B.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], G(g * .6));
    return;
  }
  const m = z1 - c, F = G(g), S = G(g * .93), E = G(Math.min(1.25, g * 1.12));
  B.quad([x0 + c, y0 + c, z1], [x1 - c, y0 + c, z1], [x1 - c, y1 - c, z1], [x0 + c, y1 - c, z1], F);
  B.quad([x0, y0, m], [x0 + c, y0 + c, z1], [x0 + c, y1 - c, z1], [x0, y1, m], E);
  B.quad([x1 - c, y0 + c, z1], [x1, y0, m], [x1, y1, m], [x1 - c, y1 - c, z1], E);
  B.quad([x0 + c, y1 - c, z1], [x1 - c, y1 - c, z1], [x1, y1, m], [x0, y1, m], E);
  B.quad([x0, y0, m], [x1, y0, m], [x1 - c, y0 + c, z1], [x0 + c, y0 + c, z1], S);
  if (!skip.includes('l')) B.quad([x0, y0, z0], [x0, y0, m], [x0, y1, m], [x0, y1, z0], S);
  if (!skip.includes('r')) B.quad([x1, y0, m], [x1, y0, z0], [x1, y1, z0], [x1, y1, m], S);
  if (!skip.includes('t')) B.quad([x0, y1, m], [x1, y1, m], [x1, y1, z0], [x0, y1, z0], F);
  if (!skip.includes('b')) B.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, m], [x0, y0, m], G(g * .6));
}
/** perfil moldado corrido na horizontal: lista de [y, saliência] de baixo para cima, com topos virados */
function mould(B, x0, x1, prof, z = 0, g = 1) {
  if (LOD > 1 && prof.length > 4) { const k = prof.reduce((a, p, i) => p[1] > prof[a][1] ? i : a, 0); prof = prof.filter((_, i) => i === 0 || i === k || i === prof.length - 1); }
  for (let i = 0; i < prof.length - 1; i++) {
    const [ya, oa] = prof[i], [yb, ob] = prof[i + 1], e = oa === ob ? 1 : ob > oa ? .72 : 1.12, c = G(g * e);
    B.quad([x0 - oa, ya, z + oa], [x1 + oa, ya, z + oa], [x1 + ob, yb, z + ob], [x0 - ob, yb, z + ob], c);
    B.quad([x0 - oa, ya, z], [x0 - oa, ya, z + oa], [x0 - ob, yb, z + ob], [x0 - ob, yb, z], G(g * e * .95));
    B.quad([x1 + oa, ya, z + oa], [x1 + oa, ya, z], [x1 + ob, yb, z], [x1 + ob, yb, z + ob], G(g * e * .95));
  }
}
/** lados do buraco, a escurecer para dentro */
function reveal(B, w, y0, y1, d = REC - .04) {
  for (const [a, b, g] of [[.0, -.07, .82], [-.07, d, .5]]) {
    B.quad([-w, y0, a], [-w, y0, b], [-w, y1, b], [-w, y1, a], G(g));
    B.quad([w, y0, b], [w, y0, a], [w, y1, a], [w, y1, b], G(g));
    B.quad([-w, y1, a], [-w, y1, b], [w, y1, b], [w, y1, a], G(g * .55));
    B.quad([-w, y0, a], [w, y0, a], [w, y0, b], [-w, y0, b], G(g * 1.15));
  }
}
/** contorno de um vão de verga curva, da base esquerda à base direita; a mesma curva fura a parede em facades.js */
const arch = (w, sp, top, n = 14, y0 = 0) => { const o = [[-w, y0], [-w, sp]]; for (let i = 1; i <= n; i++) { const t = i / n; o.push([-w * (1 - t * t), sp + (top - sp) * (1 - (1 - t) ** 2)]); } return [...o, ...o.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; };
/** cantaria e lados de um vão de verga curva: `a` é a aresta de dentro, `b` a de fora */
function archway(S, a, b, d, R, dark) {
  for (let i = 0; i < a.length - 1; i++) {
    const [p, q, r, s] = [a[i], a[i + 1], b[i + 1], b[i]], v = (e, z) => [e[0], e[1], z], mid = (e, f, k) => [e[0] + (f[0] - e[0]) * k, e[1] + (f[1] - e[1]) * k];
    const p1 = mid(p, s, .1), q1 = mid(q, r, .1), s1 = mid(p, s, .93), r1 = mid(q, r, .93);
    S.quad(v(s1, d), v(p1, d), v(q1, d), v(r1, d), G(1)); S.quad(v(p1, d), v(p, d - .02), v(q, d - .02), v(q1, d), G(1.1)); S.quad(v(s, d - .015), v(s1, d), v(r1, d), v(r, d - .015), G(1.1)); S.quad(v(s, 0), v(s, d - .015), v(r, d - .015), v(r, 0), G(.85));
    for (const [z0, z1, g] of [[d - .02, -.06, .85], [-.06, R, .5]]) S.quad(v(p, z0), v(p, z1), v(q, z1), v(q, z0), G(g * (p[1] > dark ? .7 : 1)));
  }
}
const pane = (B, x0, x1, y0, y1, z) => B.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], G(1), [x0, y0, x1, y1]);
/** barra de ferro quadrada, quatro faces */
function rod(B, x0, y0, z0, x1, y1, z1, r) {
  const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize(), u = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), a = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(r), b = new THREE.Vector3().crossVectors(d, a).normalize().multiplyScalar(r);
  const q = (LOD || r < .008 ? [[0, 1.2], [-1.1, -.8], [1.1, -.8]] : [[1, 1], [-1, 1], [-1, -1], [1, -1]]).map(([i, j]) => [a.x * i + b.x * j, a.y * i + b.y * j, a.z * i + b.z * j]);
  for (let i = 0; i < q.length; i++) { const p = q[i], s = q[(i + 1) % q.length]; B.quad([x0 + s[0], y0 + s[1], z0 + s[2]], [x0 + p[0], y0 + p[1], z0 + p[2]], [x1 + p[0], y1 + p[1], z1 + p[2]], [x1 + s[0], y1 + s[1], z1 + s[2]], G(1)); }
}
/** arco de ferro no plano da grade: `f(a, r)` dá o ponto */
function curl(B, f, a0, a1, r0, r1, n, t) { if (LOD > 1) return; if (LOD) n = Math.ceil(n * .6); let p = f(a0, r0); for (let i = 1; i <= n; i++) { const k = i / n, q = f(a0 + (a1 - a0) * k, r0 + (r1 - r0) * k); rod(B, ...p, ...q, t); p = q; } }
/** a mesma curva em fita (o material tem duas faces): as volutas são muitas e só se veem de frente */
function ribbon(B, f, a0, a1, r0, r1, n, t) { if (LOD) return; const P = (k, s) => { const r = r0 + (r1 - r0) * k; return f(a0 + (a1 - a0) * k, r + s * t); }, c = G(1.1); for (let i = 0; i < n; i++) { const a = P(i / n, 1), b = P((i + 1) / n, 1), d = P((i + 1) / n, -1), e = P(i / n, -1); B.quad(a, b, d, e, c); } }

/** janela de duas folhas com pinázios */
function casement(W, L, w, y0, y1, rows, z = REC) {
  const f = .055, m = .032;
  for (const s of [-1, 1]) {
    const o = s < 0 ? -w : 0, a = o + (s < 0 ? f : .036), b = o + w - (s < 0 ? .036 : f);
    bev(W, s < 0 ? -w : w - f, s < 0 ? -w + f : w, y0, y1, z - .03, z + .045, .008, .3, 'lrtb');
    bev(W, o + (s < 0 ? w - .036 : 0), o + (s < 0 ? w : .036), y0 + f, y1 - f, z - .03, z + .03 + (s < 0 ? .012 : 0), .006, 1, 'tb');
    for (let r = 1; r < rows; r++) { const y = y0 + .11 + (y1 - y0 - .11 - f) * r / rows; bev(W, a, b, y - m / 2, y + m / 2, z - .02, z + .018, .007, .97, 'lr'); }
  }
  bev(W, -w + f, w - f, y0, y0 + .11, z - .03, z + .04, .01, .95, 'lr');
  bev(W, -w + f, w - f, y1 - f, y1, z - .03, z + .04, .008, .3, 'lrt');
  pane(L, -w + f * .5, w - f * .5, y0 + .05, y1 - .03, z - .012);
}
const VERGA = y => [[y, .05], [y + .02, .07], [y + .05, .075], [y + .085, .12], [y + .12, .15], [y + .15, .155], [y + .165, 0]];
/** moldura de cantaria: ombreiras, verga e orelhas nos cantos */
function frame(S, w, y0, y1, t, d, sill) {
  bev(S, -w - t, -w, y0, y1 + t * .02, 0, d, .014, 1, 'tb'); bev(S, w, w + t, y0, y1 + t * .02, 0, d, .014, 1, 'tb');
  bev(S, -w - t - .035, w + t + .035, y1, y1 + t, 0, d + .012, .014, 1.03);
  // filete interior: a sombra fina que desenha a aresta
  bev(S, -w - .035, -w, y0, y1, d - .01, d + .014, .006, 1.05, 'tb'); bev(S, w, w + .035, y0, y1, d - .01, d + .014, .006, 1.05, 'tb');
  if (sill) { mould(S, -w - t - .04, w + t + .04, [[y0 - .15, 0], [y0 - .14, .05], [y0 - .1, .06], [y0 - .06, .12], [y0 - .015, .135], [y0, .12], [y0 + .012, 0]]); }
}
/** varanda: laje moldada sobre mísulas e grade de ferro batido */
function balcony(S, I, hw, dep, F, open = false) {
  mould(S, -hw + (open ? .3 : .12), hw - (open ? .3 : .12), [[-.2, .3], [-.185, .33], [-.15, .36], [-.12, dep - .1], [-.085, dep - .05], [-.05, dep - .04], [-.045, dep], [-.005, dep], [0, dep - .015], [.001, 0]]);
  S.quad([-hw + .12 - .3, -.2, 0], [hw - .12 + .3, -.2, 0], [hw - .12 + .3, -.2, .3], [-hw + .12 - .3, -.2, .3], G(.5));
  for (const x of [-hw + .2, 0, hw - .2]) { bev(S, x - .075, x + .075, -.42, -.2, 0, .2, .02, .9, 't'); bev(S, x - .07, x + .07, -.33, -.2, .15, .34, .03, .95, 't'); bev(S, x - .06, x + .06, -.52, -.4, 0, .1, .02, .85, 't'); }
  const z = dep - .07, X = open ? hw : hw + .3, top = .96;
  bev(I, -X - .02, X + .02, top - .012, top + .022, z - .03, z + .03, .008, 1); for (const s of [-1, 1]) rod(I, s * X, top, 0, s * X, top, z, .018);
  for (const y of [.07, .74, .84]) { rod(I, -X, y, z, X, y, z, .009); for (const s of [-1, 1]) rod(I, s * X, y, 0, s * X, y, z, .009); }
  // ao longe metade dos varões com o dobro da largura: a mesma mancha, sem cintilar
  const n = Math.round(X * 2 / .125 / (LOD > 1 ? 2 : 1)), t = LOD > 1 ? .013 : .0075;
  for (let i = 0; i <= n; i++) { const x = -X + X * 2 * i / n, e = i === 0 || i === n; rod(I, x, .0, z, x, e || LOD > 1 ? top : .74, z, e ? .014 : t); if (!e && LOD < 2) rod(I, x, .84, z, x, top, z, .0075); }
  if (LOD) { bev(I, -X, X, .785, .795, z, z + .008, 0, .9, 'lrtb'); }
  if (LOD < 2) for (const s of [-1, 1]) for (let i = 1; i < 4; i++) rod(I, s * X, .07, z * i / 4, s * X, .74, z * i / 4, .0075);
  // anéis no friso e volutas ao centro de cada pano
  for (let i = 0; i < n; i++) { const x = -X + X * 2 * (i + .5) / n; ribbon(F, (a, r) => [x + Math.cos(a) * r, .79 + Math.sin(a) * r, z], 0, 6.283, .044, .044, 6, .006); }
  for (let i = 0; i < 4; i++) { const x = -X + X * 2 * (i + .5) / 4; for (const s of [-1, 1]) for (const u of [-1, 1]) ribbon(F, (a, r) => [x + s * (.055 + Math.cos(a) * r), .41 + u * (.13 + Math.sin(a) * r), z + .012], -1.57, 3.6, .078, .016, 8, .007); }
}
function planks(B, w, y0, y1, seed) {
  const r = i => { const s = Math.sin(seed * 91.7 + i * 47.3) * 43758.5; return s - Math.floor(s); };
  const n = Math.round((y1 - y0) / .34); for (let i = 0; i < n; i++) { if (r(i) < .12) continue; const y = y0 + (i + .5) * (y1 - y0) / n, a = (r(i + 9) - .5) * .16, h = .1 + r(i + 5) * .04, x = (r(i + 3) - .5) * .1, z = .075 + (i % 2) * .028, l = w + .13, g = .7 + r(i + 7) * .5;
    for (const e of [-1, 1]) for (const u of [-.3, .3]) { const nx = x + e * (w + .06), ny = y + a * e * w + u * h; B.quad([nx - .009, ny - .009, z + .027], [nx + .009, ny - .009, z + .027], [nx + .009, ny + .009, z + .027], [nx - .009, ny + .009, z + .027], G(.12)); }
    const P = (s, v, d) => [x + s * l, y + s * a * l + v * h, z + d]; B.quad(P(-1, -1, .024), P(1, -1, .024), P(1, 1, .024), P(-1, 1, .024), G(g), [0, r(i), 1, r(i) + .12]); B.quad(P(-1, 1, .024), P(1, 1, .024), P(1, 1, 0), P(-1, 1, 0), G(g * 1.1)); B.quad(P(-1, -1, 0), P(1, -1, 0), P(1, -1, .024), P(-1, -1, .024), G(g * .5)); for (const s of [-1, 1]) B.quad(P(s, -1, s > 0 ? .024 : 0), P(s, -1, s > 0 ? 0 : .024), P(s, 1, s > 0 ? 0 : .024), P(s, 1, s > 0 ? .024 : 0), G(g * .8)); }
}
/** estore metálico de enrolar, com a caixa em cima; `y0` é até onde desceu */
function roller(I, y0) {
  const w = 1.22, z = -.1, n = Math.round((2.72 - y0) / .085);
  for (let i = 0; i < n; i++) { const y = y0 + (2.72 - y0) * i / n, h = (2.72 - y0) / n; I.quad([-w, y, z], [w, y, z], [w, y + h * .5, z + .022], [-w, y + h * .5, z + .022], G(.62)); I.quad([-w, y + h * .5, z + .022], [w, y + h * .5, z + .022], [w, y + h, z], [-w, y + h, z], G(1.1)); }
  bev(I, -w, w, 2.7, 2.95, -.2, -.02, .02, .8); bev(I, -w, w, y0 - .05, y0 + .03, -.13, -.06, .01, .9); for (const s of [-1, 1]) bev(I, s * w - .035, s * w + .035, 0, 2.7, -.14, -.04, .008, .7);
}

/** os mesmos vãos com `lod` 0, 1 ou 2 */
export function openings(lod = 0) {
  LOD = lod;
  const kit = () => ({ stone: new Batch(), wood: new Batch(), iron: new Batch(), glass: new Batch(), lace: new Batch() }), out = {}, make = (k, f) => { const q = kit(); f(q.stone, q.wood, q.iron, q.glass, q.lace); out[k] = q; };
  make('sill', (S, W, I, L) => { frame(S, .62, .9, 2.78, .16, .06, true); reveal(S, .62, .9, 2.78); mould(S, -.8, .8, VERGA(2.94)); casement(W, L, .62, .9, 2.78, 3); });
  make('attic', (S, W, I, L) => { const n = LOD ? 3 : 7; archway(S, arch(.6, 2.2, 2.5, n, .82), arch(.75, 2.24, 2.68, n, .82), .055, REC - .04, 2.15);
    mould(S, -.8, .8, [[.67, 0], [.68, .05], [.72, .06], [.76, .12], [.805, .135], [.82, .12], [.832, 0]]); S.quad([-.6, .82, .1], [.6, .82, .1], [.6, .82, REC], [-.6, .82, REC], G(.85)); casement(W, L, .6, .82, 2.5, 3); });
  make('balcony', (S, W, I, L, F) => { frame(S, .62, 0, 2.77, .16, .06); reveal(S, .62, 0, 2.77); mould(S, -.8, .8, VERGA(2.93)); casement(W, L, .62, 0, 2.77, 4); balcony(S, I, .72, .5, F); });
  make('french', (S, W, I, L) => { frame(S, .62, 0, 2.77, .16, .06); reveal(S, .62, 0, 2.77); mould(S, -.8, .8, VERGA(2.93)); casement(W, L, .62, 0, 2.77, 4); });
  make('gallery', (S, W, I, L, F) => { balcony(S, I, 1.5, .62, F, true); });
  // gelosias: duas folhas de ripas, abertas contra a parede ou meio fechadas
  for (const [k, op] of [['shutA', [2.9, 2.75]], ['shutB', [2.95, 1.1]]]) make(k, (S, W) => { for (const s of [-1, 1]) { const a = op[s < 0 ? 0 : 1], q = new Batch(), h = 2.74, w = .56; for (const [x0, x1] of [[0, .06], [w - .06, w]]) bev(q, x0, x1, .02, h, 0, .045, .008, 1); for (const y of [.02, h * .5, h - .09]) bev(q, .06, w - .06, y, y + .09, 0, .045, .008, 1, 'lr'); for (let y = .16; y < h - .12; y += .075) if (Math.abs(y - h * .5) > .06) q.quad([.06, y, .036], [w - .06, y, .036], [w - .06, y + .062, .008], [.06, y + .062, .008], G(.85)); const c = Math.cos(a), n = Math.sin(a), R = i => { const x = q.p[i], z = q.p[i + 2]; const X = x * c + z * n, Z = x * n - z * c; return [s * (.66 - X * 1), q.p[i + 1], .085 + Math.abs(Z) * 1]; };
    for (let i = 0; i < q.p.length; i += 12) { const v = [R(i), R(i + 3), R(i + 6), R(i + 9)], col = new THREE.Color(q.c[i], q.c[i + 1], q.c[i + 2]); W.quad(...v, col); W.quad(...v.slice().reverse(), col.clone().multiplyScalar(.7)); } } });
  make('noble', (S, W, I, L, F) => {
    frame(S, .64, 0, 2.77, .2, .07); reveal(S, .64, 0, 2.77); casement(W, L, .64, 0, 2.77, 4); balcony(S, I, .78, .56, F);
    mould(S, -.84, .84, [[2.96, .06], [2.99, .09], [3.03, .1], [3.08, .16], [3.14, .22], [3.18, .24], [3.21, .24], [3.23, 0]]);
  });
  // porta de loja pombalina: verga curva abatida, ombreiras largas até ao soco, bandeira envidraçada por cima de duas folhas
  make('door', (S, W, I, L) => {
    const w = .8, n = LOD ? 4 : 8, d = .07, R = -.3, a = arch(w, 2.58, 2.95, n), b = arch(1.0, 2.62, 3.17, n); archway(S, a, b, d, R, 2.6);
    // soco das ombreiras e fecho da verga
    bev(S, -.1, .1, 2.93, 3.2, 0, .1, .014, 1.03); for (const s of [-1, 1]) { const x0 = s < 0 ? -1.03 : .785, x1 = s < 0 ? -.785 : 1.03; bev(S, x0, x1, 0, .62, 0, .1, .016, .92, 'b'); }
    S.quad([-w, .0, .1], [w, .0, .1], [w, .05, R], [-w, .05, R], G(.7));
    for (const s of [-1, 1]) { const x0 = s < 0 ? -w : .01, x1 = s < 0 ? -.01 : w; bev(W, x0, x1, .04, 2.2, R - .03, R + .05, .006, .82, 'tb'); for (const [y0, y1] of [[.14, .66], [.78, 1.42], [1.54, 2.1]]) { bev(W, x0 + .1, x1 - .1, y0, y1, R + .04, R + .066, .022, 1.08); bev(W, x0 + .17, x1 - .17, y0 + .07, y1 - .07, R + .06, R + .08, .016, 1); } }
    bev(W, -.028, .028, .04, 2.2, R + .02, R + .085, .012, 1.05); bev(W, -w, w, 2.18, 2.28, R - .02, R + .1, .014, 1);
    // bandeira: caixilho de quatro vidros, com grade de ferro por fora
    const lu = [[-w, 2.28], ...a.filter(p => p[1] > 2.3), [w, 2.28]]; for (let i = 0; i < lu.length - 1; i++) L.quad([lu[i][0], 2.28, R + .01], [lu[i + 1][0], 2.28, R + .01], [lu[i + 1][0], lu[i + 1][1], R + .01], [lu[i][0], lu[i][1], R + .01], G(1), [0, 2.4, 0, 2.6]);
    const top = x => { for (let i = 0; i < lu.length - 1; i++) if (x >= lu[i][0] && x <= lu[i + 1][0] && lu[i + 1][0] > lu[i][0]) return lu[i][1] + (lu[i + 1][1] - lu[i][1]) * (x - lu[i][0]) / (lu[i + 1][0] - lu[i][0]); return 2.6; };
    for (const x of [-.4, 0, .4]) bev(W, x - .02, x + .02, 2.28, top(x), R - .01, R + .05, .008, .95, 'tb');
    if (!LOD) for (let x = -.7; x < .75; x += .1) rod(I, x, 2.29, R + .1, x, top(x) - .01, R + .1, .0075);
    for (const s of [-1, 1]) { curl(I, (t, r) => [s * .14 + Math.cos(t) * r, 1.3 + Math.sin(t) * r, R + .12], 0, 6.283, .045, .045, 8, .008); bev(I, s * .14 - .03, s * .14 + .03, 1.32, 1.41, R + .075, R + .115, .012, 1); }
    bev(I, .06, .11, 1.0, 1.17, R + .075, R + .095, .006, .8);
  });
  make('shop', (S, W, I, L) => {
    frame(S, 1.22, 0, 2.95, .2, .07); reveal(S, 1.22, 0, 2.95, -.32); for (const s of [-1, 1]) { const x0 = s < 0 ? -1.46 : 1.2, x1 = s < 0 ? -1.2 : 1.46; bev(S, x0, x1, 0, .52, 0, .13, .02, .9, 'b'); }
    const z = -.24; for (const [x0, x1] of [[-1.22, -1.13], [.15, .27], [1.13, 1.22]]) bev(W, x0, x1, 0, 2.93, z - .04, z + .08, .012, 1, 'tb');
    bev(W, -1.14, .16, 0, .46, z - .03, z + .05, .01, .85, 'lrb'); for (const x of [-1.08, -.45]) bev(W, x, x + .56, .08, .38, z + .04, z + .072, .02, 1.05); mould(W, -1.1, .12, [[.46, .05], [.48, .1], [.51, .105], [.52, 0]], z);
    bev(W, -1.22, 1.22, 2.42, 2.54, z - .04, z + .1, .014, 1.05, 'lr'); bev(W, -1.22, 1.22, 2.84, 2.95, z - .04, z + .08, .01, .8, 'lrt'); for (const x of [-.72, -.28, .7]) bev(W, x - .018, x + .018, 2.54, 2.85, z - .02, z + .03, .008, .95, 'tb');
    // porta da loja: envidraçada, com almofada em baixo e puxador
    bev(W, .27, .36, .02, 2.42, z - .03, z + .045, .01, .95, 'tb'); bev(W, 1.04, 1.13, .02, 2.42, z - .03, z + .045, .01, .95, 'tb'); bev(W, .36, 1.04, .02, .66, z - .03, z + .035, .01, .8, 'lr'); bev(W, .44, .96, .14, .56, z + .03, z + .055, .02, 1.05); bev(W, .36, 1.04, 2.32, 2.42, z - .03, z + .045, .01, .85, 'lr'); bev(W, .36, 1.04, 1.02, 1.09, z - .02, z + .035, .01, 1, 'lr');
    rod(I, .4, 1.14, z + .07, .4, 1.42, z + .07, .011); rod(I, .4, 1.15, z + .03, .4, 1.15, z + .07, .009); rod(I, .4, 1.41, z + .03, .4, 1.41, z + .07, .009);
    pane(L, -1.14, .16, .46, 2.44, z - .01); pane(L, .34, 1.06, .64, 2.34, z - .01); pane(L, -1.14, 1.14, 2.52, 2.86, z - .01);
  });
  for (const [k, y] of [['roller0', .02], ['roller1', .86], ['roller2', 1.7]]) make(k, (S, W, I) => roller(I, y));
  make('boards', (S, W) => planks(W, .62, 1, 2.7, 3)); make('boards3', (S, W) => planks(W, .62, 1.3, 2.8, 14)); make('boards4', (S, W) => planks(W, .62, .95, 2.2, 27)); make('boards2', (S, W) => planks(W, 1.2, .5, 2.4, 8));
  make('parapet', (S) => {
    const T = 1.36, z0 = -.34; mould(S, -2.1, 2.1, [[0, 0], [.02, .06], [.12, .07], [.17, .02], [.18, 0]]); mould(S, -2.1, 2.1, [[T - .18, 0], [T - .15, .05], [T - .1, .06], [T - .06, .11], [T, .12], [T + .01, 0]]);
    S.quad([-2.1, T, 0], [2.1, T, 0], [2.1, T, z0], [-2.1, T, z0], G(1.05)); for (const s of [-1, 1]) { const x0 = s < 0 ? -2.1 : .92, x1 = s < 0 ? -.92 : 2.1; S.quad([x0, .16, 0], [x1, .16, 0], [x1, T - .16, 0], [x0, T - .16, 0], G(1)); bev(S, x0 + .2, x1 - .2, .32, T - .32, 0, .03, .012, 1.03); S.quad([s * .92, .16, s < 0 ? 0 : z0], [s * .92, .16, s < 0 ? z0 : 0], [s * .92, T - .16, s < 0 ? z0 : 0], [s * .92, T - .16, s < 0 ? 0 : z0], G(.75)); }
    S.quad([-.92, .16, 0], [.92, .16, 0], [.92, .16, z0], [-.92, .16, z0], G(.8)); S.quad([2.1, .1, z0], [-2.1, .1, z0], [-2.1, T, z0], [2.1, T, z0], G(.0001 + .8)); 
    const pr = LOD > 1 ? [[.16, .07], [T - .16, .07]] : LOD ? [[.16, .08], [.42, .11], [.85, .05], [T - .16, .08]] : [[.16, .1], [.24, .1], [.27, .06], [.36, .1], [.5, .115], [.66, .085], [.86, .05], [.98, .045], [1.0, .07], [1.06, .06], [1.1, .1], [T - .16, .1]], N = LOD ? 5 : 9;
    for (let k = 0; k < 6; k++) { const x = -.92 + (k + .5) * 1.84 / 6; for (let i = 0; i < pr.length - 1; i++) for (let j = 0; j < N; j++) { const a = j / N * 6.2832, b = (j + 1) / N * 6.2832, P = (t, [y, r]) => [x + Math.cos(t) * r, y, z0 / 2 + Math.sin(t) * r]; S.quad(P(b, pr[i]), P(a, pr[i]), P(a, pr[i + 1]), P(b, pr[i + 1]), G(.92 + .12 * Math.sin(b))); } }
  });
  make('dormer', (S, W, I, L) => {
    const w = .4, y0 = .22, y1 = 1.24, z = .012; bev(S, -w - .13, -w, y0, y1, 0, .07, .012, 1, 'tb'); bev(S, w, w + .13, y0, y1, 0, .07, .012, 1, 'tb'); bev(S, -w - .16, w + .16, y1, y1 + .14, 0, .085, .012, 1.04); mould(S, -w - .16, w + .16, [[y0 - .12, 0], [y0 - .1, .06], [y0 - .03, .11], [y0, .1], [y0 + .01, 0]]);
    casement(W, L, w, y0, y1, 2, z + .02); });
  // beirado: uma fiada de capas e bicas, 1 m
  make('eave', (S) => { for (let i = 0; i < 5; i++) for (const [r, o, y, g] of [[.062, .2, .045, 1], [.05, .1, 0, .55]]) { const x = -.5 + (i + (o > .15 ? .5 : 0)) * .2, N = LOD ? 2 : o > .15 ? 4 : 3; if (LOD > 1 && o < .15) continue; for (let k = 0; k < N; k++) { const a = Math.PI * k / N, b = Math.PI * (k + 1) / N, s = o > .15 ? 1 : -1, P = (t, z, m = 1) => [x + Math.cos(t) * r * m, y + s * Math.sin(t) * r * m * 1.05 + (z < 0 ? .16 : 0), z < 0 ? -.4 : .16 + o * .5]; s > 0 ? S.quad(P(a, 1), P(a, -1), P(b, -1), P(b, 1), G(g * (.8 + .3 * Math.sin((a + b) / 2)))) : S.quad(P(b, 1), P(b, -1), P(a, -1), P(a, 1), G(g * .7)); if (s > 0 && !LOD) S.quad(P(b, 1, .74), P(a, 1, .74), P(a, 1), P(b, 1), G(.9)); if (s > 0 && LOD < 2) S.quad([x, y, .15 + o * .5], [x, y, .15 + o * .5], P(b, 1, .74), P(a, 1, .74), G(.12)); } } });
  // tubo de queda: 1 m, repete-se em altura
  make('pipe', (S, W, I) => { const N = LOD ? 5 - LOD : 8, c = (r, y0, y1, g) => { for (let k = 0; k < N; k++) { const a = k / N * 6.283, b = (k + 1) / N * 6.283, P = (t, y) => [Math.cos(t) * r, y, .075 + Math.sin(t) * r]; I.quad(P(b, y0), P(a, y0), P(a, y1), P(b, y1), G(g)); } }; c(.05, 0, 1, 1); c(.062, .02, .1, 1.2); bev(I, -.08, .08, .04, .075, 0, .06, .004, .8); });
  const res = {}; for (const [k, q] of Object.entries(out)) { res[k] = {}; for (const [p, b] of Object.entries(q)) if (!b.empty) res[k][p] = b.geometry(); } LOD = 0; return res;
}

const HASH = 'float vh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh(i),vh(i+vec2(1,0)),f.x),mix(vh(i+vec2(0,1)),vh(i+vec2(1,1)),f.x),f.y);}';
/** vidro com um quarto por trás: o raio segue até às paredes, passa por cortinas e portadas e só depois vê o fundo */
/** `whole`: vidros inteiros e montras iluminadas, para a cidade habitada */
export function glassMaterial(shop, atlas, whole = false) {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .1, metalness: 0, envMapIntensity: 1 });
  m.userData.gasto = true;                                    // a sujidade do vidro é feita aqui
  m.onBeforeCompile = s => {
    s.uniforms.atlas = { value: atlas };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;varying vec3 vO;flat varying vec2 vS;').replace('#include <project_vertex>', `#include <project_vertex>
      vL=position;mat4 iw=modelMatrix;
      #ifdef USE_INSTANCING
      iw=modelMatrix*instanceMatrix;
      #endif
      vO=(inverse(iw)*vec4(cameraPosition,1.)).xyz;vec2 k=floor(iw[3].xz*7.)+floor(iw[3].y*3.);vS=vec2(fract(sin(dot(k,vec2(12.9898,78.233)))*43758.5453),fract(sin(dot(k,vec2(39.346,11.135)))*24634.6345));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL;varying vec3 vO;flat varying vec2 vS;uniform sampler2D atlas;float gHole=0.,gDirt=0.;vec3 gLit=vec3(0.);${HASH}`)
      .replace('#include <color_fragment>', `{vec3 p=vL,d=normalize(vL-vO);vec2 S=vS;d.z=min(d.z,-.02);
      const float DP=${shop ? '1.7' : '3.4'};float bx=${shop ? '1.36' : '1.46'};
      vec3 t3=vec3((d.x>0.?bx-p.x:-bx-p.x)/(abs(d.x)<1e-4?1e-4:d.x),(d.y>0.?${shop ? '2.9' : '3.25'}-p.y:-p.y)/(abs(d.y)<1e-4?1e-4:d.y),(-DP-p.z)/d.z);
      float t=min(t3.x,min(t3.y,t3.z));vec3 h=p+d*t,c;float seed=S.x*17.;
      ${shop ? `
      vec3 wood=mix(vec3(.16,.1,.06),vec3(.1,.11,.09),S.y);
      if(t==t3.z){float b=floor(S.x*4.),x=mix(-1.08,.12,clamp((h.x+bx)/(2.*bx),0.,1.)),y=mix(.42,2.38,clamp(h.y/2.75,0.,1.));c=texture2D(atlas,vec2((b+(1.5+x)/3.)*.25,1.-(3.-y/3.6)/8.)).rgb*1.1;}
      else if(t==t3.x){c=wood*(.7+.3*step(.06,fract(h.z*3.)))*(.6+.4*step(.04,fract(h.y*1.6)));}
      else if(d.y<0.){vec2 g=floor(h.xz*3.3);c=mix(vec3(.3,.27,.22),vec3(.09,.09,.085),mod(g.x+g.y,2.))*(.6+.6*vn(h.xz*4.));}
      else c=vec3(.2,.18,.15);
      // balcão à frente do fundo
      float tc=(-1.05-p.z)/d.z;vec3 q=p+d*tc;if(tc<t&&q.y<.98&&q.x<.55){c=wood*(1.1+.5*step(.92,q.y))*(.75+.25*step(.05,fract(q.x*2.2)));t=tc;}
      c*=exp(-t*.42);` : `
      vec3 paper=S.x<.25?vec3(.34,.31,.2):S.x<.5?vec3(.2,.26,.25):S.x<.75?vec3(.33,.2,.16):vec3(.31,.31,.28);
      if(t==t3.y){c=d.y>0.?vec3(.36,.34,.3)*(.7+.3*vn(h.xz*2.)):vec3(.2,.13,.08)*(.6+.4*step(.05,fract(h.x*5.)))*(.7+.5*vn(h.xz*vec2(9.,1.)));}
      else{vec2 w=t==t3.z?h.xy:h.zy;c=paper*(.86+.14*sin(w.x*40.))*(.62+.5*vn(w*1.7+seed));
        c=mix(c,vec3(.1,.075,.05),step(w.y,.16));c*=1.-.6*smoothstep(1.1,.2,w.y)*vn(w*3.+seed);
        if(t==t3.z){float dx=(S.y-.5)*1.6;vec2 e=w-vec2(dx,1.05);if(abs(e.x)<.45&&e.y<1.1)c=mix(vec3(.045,.04,.035),vec3(.24,.19,.12),step(.38,abs(e.x))+step(1.03,e.y));
          vec2 f=w-vec2(-dx*.8+(S.y>.5?.75:-.75)*.6,1.75);if(abs(f.x)<.24&&abs(f.y)<.3&&abs(e.x)>.5)c=mix(vec3(.09,.1,.085)*(1.+vn(f*20.)),vec3(.36,.27,.12),step(.2,abs(f.x))+step(.26,abs(f.y)));}}
      // um móvel a meio da sala
      float tm=(-2.2-p.z)/d.z;vec3 q=p+d*tm;float mx=(S.y-.4)*1.8;if(tm<t&&S.x>.3&&abs(q.x-mx)<.5&&q.y<(S.y>.5?1.95:.85)){c=vec3(.13,.08,.045)*(.7+.5*step(.03,abs(q.x-mx)))*(.8+.4*step(.05,abs(fract(q.y*1.4)-.5)));t=tm;}
      c*=exp(-t*.36);
      // cortinas e portadas de dentro
      float th=(-.36-p.z)/d.z;vec3 k=p+d*th;float x=abs(k.x),mode=S.y,fold=sin(k.x*46.+sin(k.y*2.3+seed)*1.6)*.5+.5;
      if(mode<.4){float edge=.2+.26*S.x+.1*sin(k.y*1.9+seed)*S.x+.2*smoothstep(1.6,2.7,k.y)*-1.;float torn=vn(k.xy*vec2(7.,2.2)+seed);if(x>max(edge,.02)&&torn>.2){vec3 cl=S.x<.5?vec3(.42,.39,.32):vec3(.3,.2,.15);c=cl*(.32+.6*fold)*(.7+.3*torn);}}
      else if(mode<.62){float leaf=S.x<.55?1.:step(0.,k.x*(S.x-.77));if(leaf>.5){vec2 w=vec2(abs(k.x)-.31,mod(k.y,.92)-.46);float r=max(abs(w.x)/.21,abs(w.y)/.36);vec3 pc=S.x<.3?vec3(.36,.35,.3):vec3(.2,.24,.2);c=pc*(r<1.?.8:1.)*(1.-.45*smoothstep(.1,.0,abs(r-1.)))*(.75+.3*vn(k.xy*vec2(22.,3.)));c*=smoothstep(.0,.012,abs(k.x));}}`}
      // vidraça partida, uma em cada oito
      vec2 pid=vec2(step(0.,p.x),floor(p.y/${shop ? '3.' : '.66'})),pc=vec2((pid.x-.5)*.62,(pid.y+.5)*.66),e=p.xy-pc;float br=vh(pid+S*31.);
      float ang=atan(e.y,e.x),star=.13+.09*vh(vec2(floor(ang*2.2),br*40.))+.05*sin(ang*7.+br*20.);float rr=length(e*vec2(1.,.8));
      ${whole ? 'float on=0.;' : shop ? 'float on=step(S.y,.16);star*=3.;' : 'float on=step(br,.13);'}
      gHole=on*smoothstep(star+.004,star-.004,rr);float crack=on*(1.-gHole)*smoothstep(.02,.0,abs(fract(ang*1.6+br*9.)-.5)*rr*1.4)*smoothstep(.42,.1,rr);
      c*=mix(1.,.62,gHole);
      // pó nos cantos e escorridos da chuva
      gDirt=(smoothstep(.5,1.,vn(p.xy*vec2(26.,1.7)+seed*3.))*.32+smoothstep(.45,.9,vn(p.xy*2.6+seed))*.35+.08)*(1.-gHole)${whole ? '*.3' : ''};${whole && shop ? 'c*=vec3(2.6,2.3,1.9);' : ''}
      diffuseColor.rgb=mix(c,vec3(.27,.27,.24),gDirt*.5)+crack*.5+on*(1.-gHole)*smoothstep(.02,.0,abs(rr-star))*.35;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.07+gDirt*.7,.97,gHole);')
      .replace('#include <emissivemap_fragment>', `${shop ? '' : 'if(vS.x>.35&&vS.x<.362)totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.6,.75,.28)*2.4;'}`);
  };
  m.customProgramCacheKey = () => 'vidro' + (shop ? 1 : 0) + whole;
  return m;
}

/** silharia: juntas finas e blocos de tom diferente nas faces direitas da pedra; esculturas e fustes ficam lisos */
/** `old`: pedra de monumento, de juntas finas e com a fuligem nos recantos e escorridos sob as cornijas */
export function ashlar(mat, bw = 1.2, bh = .6, old = false) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAp,vAn;attribute float sujo;varying float vSu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAp=position;vAn=normal;vSu=sujo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAp,vAn;varying float vSu;${HASH}`).replace('#include <color_fragment>', `{vec3 n=abs(normalize(vAn));vec2 q=n.x>.995?vAp.zy:n.z>.995?vAp.xy:${old ? 'n.y>.995?vAp.xz:' : ''}vec2(1e5);
      if(q.x<9e4){vec2 c=q/vec2(${glf(bw)},${glf(bh)});float row=floor(c.y);c.x+=mod(row,2.)*.5+vh(vec2(row,3.))*.12;vec2 id=floor(c),f=(fract(c)-.5)*vec2(${glf(bw)},${glf(bh)});vec2 e=vec2(${glf(bw / 2)},${glf(bh / 2)})-abs(f);
        float w=fwidth(q.x)+fwidth(q.y),m=min(e.x,e.y),chip=.004+.02*pow(vn(q*7.),5.);diffuseColor.rgb*=${old ? '.95+.09' : '.86+.24'}*vh(id);diffuseColor.rgb*=mix(1.,mix(${old ? '.72' : '.42'},1.,smoothstep(chip*.6,chip*.6+.005+w*.5,m)),smoothstep(.12,.02,w));}
      // veios e fósseis do lioz
      vec2 v=q.x<9e4?q:vAp.xz;float a=vn(v*3.+vn(v*1.3)*4.);diffuseColor.rgb*=.9+.14*a;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,.93,.82),smoothstep(.55,.8,vn(v*.8+9.))${old ? '*.4' : ''});
      ${old ? `float up=vAn.y/length(vAn),hh=vAp.x+vAp.z*1.1,chao=smoothstep(.5,.9,up),run=vn(vec2(hh*2.3,vAp.y*.13))*.6+vn(vec2(hh*7.,vAp.y*.35))*.4,sv=vAp.y;vec2 sq=mix(vec2(hh,sv),vAp.xz,step(.7,up));float sp=vn(sq*1.1)*.5+vn(sq*5.)*.3+vn(sq*19.)*.2;run*=1.-chao;
      float gr=smoothstep(.48,.78,run*.7+sp*.35)*.55+smoothstep(.1,-.6,up)*.5+smoothstep(.5,.95,up)*smoothstep(.35,.6,sp)*.45;diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.39,.35),clamp(gr,0.,.85));float oc=smoothstep(.12,.62,vSu*(.75+.5*sp));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.33,.30,.265),oc*.9);` : ''}}`);
  };
  mat.userData.pedra = true; mat.customProgramCacheKey = () => `silhar${bw}x${bh}${old}`; return mat;
}
/** quanto cada ponto está metido em reentrâncias (0–1), por amostragem da própria malha numa grelha: é onde a cidade deixa o negro */
export function encardir(g, c = .34) {
  g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, n = g.attributes.normal, ix = g.index, nx = Math.ceil((b.max.x - b.min.x) / c) + 7, ny = Math.ceil((b.max.y - b.min.y) / c) + 7, nz = Math.ceil((b.max.z - b.min.z) / c) + 7, G3 = new Uint8Array(nx * ny * nz), id = (x, y, z) => ((x - b.min.x) / c + 3 | 0) + nx * (((y - b.min.y) / c + 3 | 0) + ny * ((z - b.min.z) / c + 3 | 0)), m = ix ? ix.count : p.count, v = k => { const i = ix ? ix.getX(k) : k; return [p.getX(i), p.getY(i), p.getZ(i)]; };
  for (let k = 0; k < m; k += 3) { const a = v(k), q = v(k + 1), r = v(k + 2), l = Math.max(Math.hypot(a[0] - q[0], a[1] - q[1], a[2] - q[2]), Math.hypot(a[0] - r[0], a[1] - r[1], a[2] - r[2]), Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2])), s = Math.min(90, Math.ceil(l / c * 1.4)); for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) { const u = i / s, w = j / s, t = 1 - u - w; G3[id(a[0] * t + q[0] * u + r[0] * w, a[1] * t + q[1] * u + r[1] * w, a[2] * t + q[2] * u + r[2] * w)] = 1; } }
  const o = new Float32Array(p.count), D = []; for (let i = 0; i < 18; i++) { const y = 1 - (i + .5) / 9, r = Math.sqrt(1 - y * y), a = i * 2.39996; D.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), A = n.getX(i), E = n.getY(i), C = n.getZ(i), l = Math.hypot(A, E, C) || 1; let h = 0, t = 0; for (const d of D) { const f = (d[0] * A + d[1] * E + d[2] * C) / l; if (f < .22) continue; t += f; for (const e of [.62, 1.05]) if (G3[id(X + d[0] * e + A / l * .12, Y + d[1] * e + E / l * .12, Z + d[2] * e + C / l * .12)]) { h += f; break; } } o[i] = t ? h / t : 0; }
  g.setAttribute('sujo', new THREE.BufferAttribute(o, 1)); return g;
}
/** malha para ver de longe: junta os vértices de cada cubo de lado `c` que olham para o mesmo lado e deita fora os triângulos que colapsam */
export function aligeirar(g, c = .12) {
  const p = g.attributes.position, n = g.attributes.normal, N = p.count, ix = g.index, m = ix ? ix.count : N, casa = new Map(), quem = new Uint32Array(N), rep = [];
  for (let i = 0; i < N; i++) {
    const a = n.getX(i), b = n.getY(i), d = n.getZ(i), A = Math.abs(a), B = Math.abs(b), D = Math.abs(d), f = A >= B && A >= D ? (a > 0 ? 0 : 1) : B >= D ? (b > 0 ? 2 : 3) : d > 0 ? 4 : 5;
    const k = ((Math.round(p.getX(i) / c) + 4096) * 8192 + Math.round(p.getZ(i) / c) + 4096) * 8192 * 8 + (Math.round(p.getY(i) / c) + 1024) * 8 + f; let r = casa.get(k); if (r === undefined) { casa.set(k, r = rep.length); rep.push(i); } quem[i] = r;
  }
  const I = []; for (let k = 0; k < m; k += 3) { const a = quem[ix ? ix.getX(k) : k], b = quem[ix ? ix.getX(k + 1) : k + 1], d = quem[ix ? ix.getX(k + 2) : k + 2]; if (a !== b && b !== d && a !== d) I.push(a, b, d); }
  const o = new THREE.BufferGeometry(); for (const [nome, t] of Object.entries(g.attributes)) { const S = t.itemSize, v = new t.array.constructor(rep.length * S); rep.forEach((i, j) => { for (let k = 0; k < S; k++) v[j * S + k] = t.array[i * S + k]; }); o.setAttribute(nome, new THREE.BufferAttribute(v, S, t.normalized)); }
  o.setIndex(I); o.boundingSphere = g.boundingSphere; return o;
}
/** moldura corrida à volta de um bloco de `w` por `d`: lista de [altura, saliência] */
export function girdle(x, z, w, d, prof) {
  const B = new Batch();
  for (let i = 0; i < prof.length - 1; i++) { const [ya, a] = prof[i], [yb, b] = prof[i + 1], c = (y, o) => [[x - w / 2 - o, y, z + d / 2 + o], [x + w / 2 + o, y, z + d / 2 + o], [x + w / 2 + o, y, z - d / 2 - o], [x - w / 2 - o, y, z - d / 2 - o]], P = c(ya, a), Q = c(yb, b); for (let k = 0; k < 4; k++) B.quad(P[k], P[(k + 1) % 4], Q[(k + 1) % 4], Q[k], G(1)); }
  const g = B.geometry().toNonIndexed(); g.deleteAttribute('color'); return g;
}
const glf = v => v.toFixed(4);
