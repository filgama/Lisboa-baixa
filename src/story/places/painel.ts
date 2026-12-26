/**
 * Os quatro painéis de azulejo do naufrágio, pintados a azul de cobalto à maneira do século XVIII.
 * Contam a noite antes de ela acontecer: a partida às quatro e dezassete, o temporal, a torre no meio da água e a nave afundada.
 */
import * as THREE from 'three';
import { seeded, type Place } from '../place';
import { drawn } from '../textures';

type G = CanvasRenderingContext2D;
type P = [number, number];
const W = 1280, H = 960, Q = 80, ink = (a: number, d = 0) => `rgba(${22 + d * 60},${50 + d * 62},${118 + d * 50},${a})`, GLAZE = '#e6e7de';

class Brush {
  constructor(readonly g: G, readonly R: () => number) {}
  /** traço de pincel: engrossa a meio e treme um pouco */
  stroke(pts: P[], w: number, a: number, d = 0): void {
    const { g, R } = this, c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), n = Math.max(6, Math.round(c.getLength() / 9)), q = c.getPoints(n);
    g.strokeStyle = ink(a, d); g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const k = i / n; g.lineWidth = Math.max(0.6, w * (0.35 + 0.8 * Math.sin(Math.PI * (0.08 + k * 0.84))) * (0.85 + R() * 0.3)); g.beginPath(); g.moveTo(q[i].x, q[i].y); g.lineTo(q[i + 1].x, q[i + 1].y); g.stroke(); }
  }
  /** aguada: mancha em várias camadas, com a tinta a juntar na margem */
  wash(pts: P[], a: number, d = 0, smooth = false): void {
    const { g, R } = this; const path = (j: number) => { g.beginPath(); const q = smooth ? new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true).getPoints(pts.length * 8).map((v): P => [v.x, v.y]) : pts; q.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + (R() - 0.5) * j, y + (R() - 0.5) * j)); g.closePath(); };
    for (let k = 0; k < 3; k++) { path(k * 2.4); g.fillStyle = ink(a * 0.42, d); g.fill(); }
    path(1); g.strokeStyle = ink(Math.min(1, a * 1.1), d * 0.4); g.lineWidth = 2; g.stroke();
  }
  /** esconde o que está por trás com o branco do vidrado */
  mask(pts: P[], c = GLAZE): void { const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fillStyle = c; g.fill(); }
  hatch(x: number, y: number, w: number, h: number, step: number, a: number, slope = 0.5): void { for (let i = -h * Math.abs(slope); i < w; i += step) { const x0 = x + i + this.R() * 3; this.stroke([[Math.max(x, x0), y + this.R() * 4], [Math.min(x + w, x0 + h * slope), y + h - this.R() * 8]], 1.6, a); } }
}

function cloud(b: Brush, x: number, y: number, s: number, dark: number): void {
  const R = b.R, n = 7, top: P[] = [];
  for (let i = 0; i <= n; i++) { const k = i / n; top.push([x + (k - 0.5) * s * 2, y - Math.sin(k * Math.PI) * s * (0.45 + R() * 0.3)]); }
  b.mask([...top, [x + s, y + s * 0.14], [x - s, y + s * 0.14]]);
  for (let i = 0; i < n; i++) { const [x0, y0] = top[i], [x1, y1] = top[i + 1], mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - s * 0.24; b.g.fillStyle = GLAZE; b.g.beginPath(); b.g.ellipse(mx, my + s * 0.14, s * 0.2, s * 0.2, 0, 0, 7); b.g.fill(); b.stroke([[x0, y0], [mx - s * 0.08, my], [mx + s * 0.08, my], [x1, y1]], 3.4, 0.55 + dark * 0.35); for (let k = 0; k < 4 + dark * 6; k++) { const t = 0.1 + k * 0.07; b.stroke([[x0 + (mx - x0) * 0.4, y0 + s * t], [mx, my + s * (t + 0.16)], [x1 - s * 0.03, y1 + s * t]], 1.7, (0.22 + dark * 0.4) * (1 - k * 0.07)); } }
  b.stroke([[x - s * 1.15, y + s * 0.12], [x, y + s * 0.18], [x + s * 1.1, y + s * 0.1]], 3, 0.4 + dark * 0.3);
}
/** mar em escamas de pincel; `amp` levanta a vaga */
function sea(b: Brush, y0: number, y1: number, amp: number, dark: number): void {
  const R = b.R, g = b.g; b.mask([[90, y0], [W - 90, y0], [W - 90, y1], [90, y1]]);
  const f = g.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, ink(0.16 + dark * 0.2)); f.addColorStop(1, ink(0.5 + dark * 0.3)); g.fillStyle = f; g.fillRect(90, y0, W - 180, y1 - y0);
  for (let y = y0 + 4; y < y1; ) { const k = (y - y0) / (y1 - y0), len = 34 + k * 120, h = (5 + k * 20) * (0.6 + amp); for (let x = 70 + R() * len; x < W - 90; x += len * (0.75 + R() * 0.5)) { const yy = y + Math.sin(x * 0.011 + y * 0.05) * amp * 26 * k; b.stroke([[x, yy], [x + len * 0.3, yy - h], [x + len * 0.55, yy - h * 0.7], [x + len * 0.95, yy + h * 0.2]], 1.6 + k * 4.5, 0.42 + k * 0.4); if (R() < 0.45) { g.strokeStyle = `rgba(236,238,230,${0.35 + k * 0.45})`; g.lineWidth = 1.4 + k * 3; g.beginPath(); g.moveTo(x + len * 0.12, yy - h * 0.2); g.quadraticCurveTo(x + len * 0.36, yy - h * 1.5, x + len * 0.62, yy - h * 0.9); g.stroke(); } } y += 7 + k * 17; }
}
/** vaga grande com crista enrolada */
function breaker(b: Brush, x: number, y: number, s: number, dir: number): void {
  const X = (k: number) => x + dir * k * s, p: P[] = [[X(-1.5), y + s * 0.2], [X(-0.9), y - s * 0.12], [X(-0.35), y - s * 0.62], [X(0.12), y - s * 0.86], [X(0.46), y - s * 0.74], [X(0.56), y - s * 0.46], [X(0.38), y - s * 0.4], [X(0.2), y - s * 0.52], [X(0.08), y - s * 0.3], [X(0.24), y + s * 0.05], [X(0.7), y + s * 0.22]];
  b.mask(p); b.wash(p, 0.55, 0, true);
  for (let i = 0; i < 9; i++) { const k = i / 9; b.stroke([[X(-1.3 + k * 1.1), y + s * 0.14], [X(-0.6 + k * 0.6), y - s * (0.2 + k * 0.1)], [X(-0.1 + k * 0.3), y - s * (0.66 - k * 0.1)]], 3, 0.7); }
  b.g.fillStyle = 'rgba(238,240,232,.95)'; for (let i = 0; i < 70; i++) { const k = b.R(), r = s * (0.012 + b.R() * 0.03); b.g.beginPath(); b.g.arc(X(-0.1 + k * 0.72) + (b.R() - 0.5) * s * 0.16, y - s * (0.84 - k * k * 0.42) + (b.R() - 0.5) * s * 0.14, r, 0, 7); b.g.fill(); }
}
/** nau de três mastros; a origem fica na linha de água */
function ship(b: Brush, x: number, y: number, s: number, tilt: number, torn = 0): void {
  const g = b.g; g.save(); g.translate(x, y); g.rotate(tilt);
  const hull: P[] = [[-1.02, -0.5], [-0.98, -0.2], [-0.8, 0.08], [0.72, 0.1], [0.98, -0.1], [1.2, -0.36], [0.86, -0.3], [0.8, -0.24], [-0.42, -0.2], [-0.5, -0.36], [-0.72, -0.38], [-0.76, -0.52]].map(([a, c]): P => [a * s, c * s]);
  for (const [m, h] of [[-0.62, 1.05], [0, 1.5], [0.58, 1.2]] as P[]) {
    b.stroke([[m * s, -0.2 * s], [m * s, -(h + 0.25) * s]], 7, 0.95); b.stroke([[m * s, -(h + 0.25) * s], [(m - 0.28) * s, -(h + 0.2) * s], [(m - 0.16) * s, -(h + 0.13) * s], [m * s, -(h + 0.15) * s]], 4, 0.85);
    for (const [y0, y1, w] of [[0.42, 0.92, 0.34], [0.96, 1.36, 0.24]]) { if (y1 > h + 0.1 || (torn && b.R() < torn)) { for (let i = 0; i < 4; i++) b.stroke([[(m - w + i * w * 0.6) * s, -y1 * s], [(m - w + i * w * 0.6 + 0.12) * s, -(y1 - 0.18) * s], [(m - w + i * w * 0.6 + 0.05) * s, -(y1 - 0.3) * s]], 3, 0.7); continue; }
      const q: P[] = [[m - w, -y1], [m + w, -y1], [m + w * 1.16 + 0.1, -(y0 + y1) / 2], [m + w * 1.1, -y0], [m, -y0 - 0.08], [m - w * 1.1, -y0], [m - w * 0.86 + 0.1, -(y0 + y1) / 2]].map(([a, c]): P => [a * s, c * s]);
      b.mask(q); b.wash(q, 0.14, 0.5); for (let i = 0; i < 5; i++) { const k = -w + (i + 0.5) * w * 0.4; b.stroke([[(m + k) * s, -y1 * s], [(m + k + 0.1) * s, (-(y0 + y1) / 2) * s], [(m + k * 1.05) * s, (-y0 - 0.05) * s]], 2.4, 0.34); } b.stroke([[(m - w * 1.1) * s, -y1 * s], [(m + w * 1.1) * s, -y1 * s]], 5, 0.95); }
    for (const e of [-0.3, 0.3]) b.stroke([[m * s, -(h + 0.1) * s], [(m + e) * s, -0.24 * s]], 1.6, 0.65);
  }
  b.stroke([[1.1 * s, -0.34 * s], [1.62 * s, -0.66 * s]], 6, 0.95); b.stroke([[1.56 * s, -0.62 * s], [0.58 * s, -1.3 * s]], 1.6, 0.6);
  b.mask(hull); b.wash(hull, 0.92); g.strokeStyle = 'rgba(226,230,226,.6)'; g.lineWidth = 2.4; for (const k of [-0.13, -0.03]) { g.beginPath(); g.moveTo(-0.94 * s, k * s - 0.04 * s); g.quadraticCurveTo(0, k * s + 0.05 * s, 1.0 * s, k * s - 0.06 * s); g.stroke(); }
  g.fillStyle = 'rgba(232,234,226,.92)'; for (let i = 0; i < 9; i++) g.fillRect((-0.68 + i * 0.16) * s, -0.115 * s, 0.05 * s, 0.05 * s); for (let i = 0; i < 3; i++) g.fillRect((-0.93 + i * 0.065) * s, -0.36 * s, 0.038 * s, 0.07 * s);
  g.restore();
}
/** o elevador: torre de ferro em andares de arcos, terraço e passadiço */
function tower(b: Brush, x: number, base: number, h: number, w: number): void {
  const g = b.g, body: P[] = [[x - w / 2, base], [x - w / 2, base - h], [x + w / 2, base - h], [x + w / 2, base]]; b.mask(body); b.wash(body, 0.3); const n = 7, f = h / n;
  for (let i = 0; i < n; i++) { const y = base - h + i * f; b.stroke([[x - w * 0.56, y], [x + w * 0.56, y]], 7, 0.95);
    for (const e of [-1, 1]) { const c = x + e * w * 0.24, r = w * 0.17; const q: P[] = [[c - r, y + f], [c - r, y + f * 0.5], [c - r * 0.6, y + f * 0.26], [c, y + f * 0.12], [c + r * 0.6, y + f * 0.26], [c + r, y + f * 0.5], [c + r, y + f]]; b.wash(q, i % 2 ? 0.8 : 0.62); g.strokeStyle = 'rgba(232,234,226,.85)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(c, y + f * 0.16); g.lineTo(c, y + f); g.moveTo(c + r * 0.5, y + f * 0.5); g.arc(c, y + f * 0.5, r * 0.5, 0, 6.3); g.stroke(); }
    b.stroke([[x - w / 2, y], [x - w / 2, y + f]], 8, 0.95); b.stroke([[x + w / 2, y], [x + w / 2, y + f]], 8, 0.95); b.stroke([[x, y], [x, y + f]], 5, 0.8); }
  b.hatch(x + w * 0.08, base - h, w * 0.4, h, 12, 0.36, 0.05);
  const T = base - h, deck: P[] = [[x - w * 0.86, T - 6], [x + w * 0.86, T - 6], [x + w * 0.7, T + 16], [x - w * 0.7, T + 16]]; b.wash(deck, 0.95);
  for (let i = 0; i <= 10; i++) b.stroke([[x - w * 0.82 + i * w * 0.164, T - 8], [x - w * 0.82 + i * w * 0.164, T - 34]], 2.4, 0.9); b.stroke([[x - w * 0.86, T - 34], [x + w * 0.86, T - 34]], 4, 0.95);
  const roof: P[] = [[x - w * 0.5, T - 78], [x, T - 112], [x + w * 0.5, T - 78]]; b.wash(roof, 0.8); for (const e of [-0.42, 0, 0.42]) b.stroke([[x + e * w, T - 80], [x + e * w, T - 8]], 5, 0.95); b.stroke([[x, T - 110], [x, T - 150]], 4, 0.9);
}
/** gente pequena, de traço só */
function person(b: Brush, x: number, y: number, s: number, up = 0): void { b.g.fillStyle = ink(0.95); b.g.beginPath(); b.g.ellipse(x, y - s, s * 0.15, s * 0.19, 0, 0, 7); b.g.fill(); b.wash([[x - s * 0.2, y - s * 0.76], [x + s * 0.2, y - s * 0.76], [x + s * 0.24, y], [x - s * 0.24, y]], 0.9); b.stroke([[x + s * 0.16, y - s * 0.7], [x + s * 0.44, y - s * (0.5 + up * 0.7)]], s * 0.13, 0.95); b.stroke([[x - s * 0.16, y - s * 0.7], [x - s * 0.36, y - s * (0.4 + up * 0.5)]], s * 0.13, 0.95); }

/** cercadura: faixa cheia, enrolamentos de acanto e conchas aos cantos */
function border(b: Brush): void {
  const g = b.g, m = Q;
  for (const [x, y, w, h] of [[0, 0, W, m], [0, H - m, W, m], [0, 0, m, H], [W - m, 0, m, H]]) { g.fillStyle = GLAZE; g.fillRect(x, y, w, h); g.fillStyle = ink(0.24, 0.5); g.fillRect(x, y, w, h); }
  const leaf = (x: number, y: number, a: number, f: number) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(1, f); b.stroke([[-78, 14], [-44, -20], [-6, -16], [16, 6], [2, 22], [-14, 12], [-6, 2]], 8.5, 0.95); for (let i = 0; i < 5; i++) { const k = i / 4; b.wash([[-66 + k * 56, -2 - Math.sin(k * 3) * 14], [-60 + k * 56, -24 - Math.sin(k * 3) * 10], [-48 + k * 56, -8 - Math.sin(k * 3) * 14]], 0.72, 0.1, true); } b.stroke([[-20, 18], [14, 26], [46, 12], [76, 18]], 5, 0.85); g.fillStyle = ink(0.95); g.beginPath(); g.arc(-4, 6, 5, 0, 7); g.fill(); g.restore(); };
  for (let i = 0; i < 7; i++) { const x = m + 80 + i * 160; leaf(x, m / 2, 0, i % 2 ? 1 : -1); leaf(x, H - m / 2, Math.PI, i % 2 ? 1 : -1); }
  for (let i = 0; i < 5; i++) { const y = m + 80 + i * 160; leaf(m / 2, y, -Math.PI / 2, i % 2 ? 1 : -1); leaf(W - m / 2, y, Math.PI / 2, i % 2 ? 1 : -1); }
  for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) { g.fillStyle = GLAZE; g.fillRect(Math.min(x, x + sx * m), Math.min(y, y + sy * m), m, m); for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI / 2; b.stroke([[x + sx * 12, y + sy * 12], [x + sx * (12 + Math.cos(a) * 34), y + sy * (12 + Math.sin(a) * 34)], [x + sx * (12 + Math.cos(a) * 60), y + sy * (12 + Math.sin(a) * 60)]], 9, 0.85); } }
  for (const [o, w] of [[m - 3, 6], [m + 7, 2.4], [5, 5]]) { g.strokeStyle = ink(0.95); g.lineWidth = w; g.strokeRect(o, o, W - o * 2, H - o * 2); }
}
const SCENES: Array<(b: Brush) => void> = [
  // a partida: o sol é um relógio às quatro e dezassete, sobre as duas colunas do cais
  (b) => {
    const g = b.g, cx = 420, cy = 285;
    for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.283, r = i % 2 ? 210 : 255; b.wash([[cx + Math.cos(a - 0.05) * 128, cy + Math.sin(a - 0.05) * 128], [cx + Math.cos(a) * r, cy + Math.sin(a) * r], [cx + Math.cos(a + 0.05) * 128, cy + Math.sin(a + 0.05) * 128]], i % 2 ? 0.3 : 0.6); }
    g.fillStyle = GLAZE; g.beginPath(); g.arc(cx, cy, 118, 0, 7); g.fill(); g.strokeStyle = ink(0.95); g.lineWidth = 9; g.stroke(); g.lineWidth = 2.4; g.beginPath(); g.arc(cx, cy, 102, 0, 7); g.stroke();
    g.fillStyle = ink(0.95); g.font = '600 25px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = (i / 12) * 6.283; g.save(); g.translate(cx + Math.sin(a) * 82, cy - Math.cos(a) * 82); g.rotate(a); g.fillText(t, 0, 0); g.restore(); });
    for (const [a, l, w] of [[(4 + 17 / 60) / 12 * 6.283, 52, 11], [(17 / 60) * 6.283, 80, 7]]) b.stroke([[cx - Math.sin(a) * 14, cy + Math.cos(a) * 14], [cx + Math.sin(a) * l, cy - Math.cos(a) * l]], w, 1); g.beginPath(); g.arc(cx, cy, 8, 0, 7); g.fill();
    cloud(b, 900, 220, 150, 0.25); cloud(b, 1090, 330, 110, 0.2); cloud(b, 170, 440, 90, 0.2);
    const hill: P[] = [[84, 560], [200, 520], [330, 500], [470, 520], [600, 500], [760, 470], [900, 500], [1040, 480], [1196, 520], [1196, 570], [84, 570]]; b.wash(hill, 0.24, 0.4, true);
    for (let i = 0; i < 34; i++) { const x = 100 + i * 32, h = 26 + b.R() * 40; b.mask([[x, 566], [x, 566 - h], [x + 15, 550 - h], [x + 30, 566 - h], [x + 30, 566]]); b.wash([[x, 566 - h], [x + 15, 550 - h], [x + 30, 566 - h]], 0.6, 0.2); b.stroke([[x, 566], [x, 566 - h]], 2, 0.7); for (let k = 0; k < 2; k++) { g.fillStyle = ink(0.7); g.fillRect(x + 6 + k * 12, 574 - h, 5, 9); } }
    sea(b, 566, 880, 0.3, 0); ship(b, 860, 690, 120, -0.05);
    for (const x of [230, 560]) { const c: P[] = [[x - 30, 850], [x - 25, 520], [x + 25, 520], [x + 30, 850]]; b.mask(c); b.wash(c, 0.16); b.hatch(x + 2, 520, 24, 330, 6, 0.6, 0); b.wash([[x - 38, 520], [x - 42, 500], [x + 42, 500], [x + 38, 520]], 0.75); b.wash([[x - 26, 498], [x - 20, 466], [x, 452], [x + 20, 466], [x + 26, 498]], 0.5, 0, true); b.wash([[x - 46, 878], [x - 40, 846], [x + 40, 846], [x + 46, 878]], 0.7); }
    for (let i = 0; i < 4; i++) { const y = 800 + i * 21; b.mask([[84, y], [720 - i * 30, y], [740 - i * 30, y + 22], [84, y + 22]]); b.wash([[84, y], [720 - i * 30, y], [740 - i * 30, y + 21], [84, y + 21]], 0.2 + i * 0.1); }
    person(b, 380, 806, 62, 1); person(b, 440, 808, 56); person(b, 330, 822, 60, 0.4);
  },
  // o temporal
  (b) => {
    for (const [x, y, s] of [[230, 230, 170], [560, 180, 190], [900, 215, 200], [1100, 260, 130], [390, 300, 130], [740, 310, 140]]) cloud(b, x, y, s, 1);
    const sky = b.g.createLinearGradient(0, 84, 0, 640); sky.addColorStop(0, ink(0.34)); sky.addColorStop(0.55, ink(0.2)); sky.addColorStop(1, ink(0.04)); b.g.fillStyle = sky; b.g.fillRect(84, 84, W - 168, 556);
    const z: P[] = [[960, 300], [925, 380], [968, 388], [915, 500], [946, 505], [880, 640]]; b.g.lineJoin = 'miter'; b.g.strokeStyle = '#f4f5ee'; b.g.lineWidth = 15; b.g.beginPath(); z.forEach(([x, y], i) => b.g[i ? 'lineTo' : 'moveTo'](x, y)); b.g.stroke(); b.g.strokeStyle = ink(0.9); b.g.lineWidth = 3; b.g.stroke();
    for (let i = 0; i < 150; i++) { const x = 90 + b.R() * 1100, y = 300 + b.R() * 380; b.stroke([[x, y], [x - 26, y + 58]], 1.7, 0.32); }
    sea(b, 560, 880, 1.3, 0.7); breaker(b, 1010, 730, 210, -1); ship(b, 560, 700, 165, 0.36, 0.45); breaker(b, 300, 800, 210, 1); breaker(b, 860, 868, 170, -1);
  },
  // a nau contra a torre
  (b) => {
    for (const [x, y, s] of [[200, 210, 130], [520, 170, 120], [1110, 230, 130]]) cloud(b, x, y, s, 0.7);
    for (let i = 0; i < 9; i++) { const x = 100 + i * 66 + (i > 4 ? 520 : 0), h = 60 + b.R() * 70; b.mask([[x, 640], [x, 640 - h], [x + 32, 612 - h], [x + 64, 640 - h], [x + 64, 640]]); b.wash([[x, 640 - h], [x + 32, 612 - h], [x + 64, 640 - h]], 0.7); b.wash([[x, 640], [x, 640 - h], [x + 64, 640 - h], [x + 64, 640]], 0.14); b.g.fillStyle = ink(0.75); for (let k = 0; k < 6; k++) b.g.fillRect(x + 8 + (k % 3) * 19, 652 - h + (k > 2 ? 32 : 0), 9, 17); }
    const wy = 286; b.mask([[790, wy - 8], [1196, wy - 8], [1196, wy + 20], [790, wy + 20]]); b.wash([[790, wy - 6], [1196, wy - 6], [1196, wy + 16], [790, wy + 16]], 0.9); for (let i = 0; i < 22; i++) b.stroke([[800 + i * 18, wy - 6], [800 + i * 18, wy - 34]], 2.2, 0.85); b.stroke([[790, wy - 34], [1196, wy - 34]], 3.4, 0.95); for (let i = 0; i < 3; i++) b.stroke([[830 + i * 130, wy + 18], [895 + i * 130, wy + 62], [960 + i * 130, wy + 18]], 6, 0.85);
    tower(b, 720, 760, 470, 170); person(b, 660, 288, 44, 1); person(b, 790, 288, 42, 1); person(b, 930, 280, 40); person(b, 1010, 280, 40, 0.6);
    sea(b, 640, 880, 0.9, 0.4);
    // a torre continua dentro de água: volta a aparecer por cima da primeira vaga
    b.g.save(); b.g.beginPath(); b.g.rect(600, 560, 260, 130); b.g.clip(); tower(b, 720, 760, 470, 170); b.g.restore();
    ship(b, 440, 720, 150, -0.34, 0.6); breaker(b, 640, 790, 150, 1); breaker(b, 1020, 850, 170, -1); breaker(b, 230, 868, 150, 1);
    for (let i = 0; i < 8; i++) { const x = 560 + b.R() * 220, y = 600 + b.R() * 120, a = b.R() * 3; b.stroke([[x, y], [x + Math.cos(a) * 44, y + Math.sin(a) * 26]], 6, 0.95); }
  },
  // no fundo: a nave aberta do Carmo, a nau pousada, e alguém com uma luz
  (b) => {
    const g = b.g, f = g.createLinearGradient(0, 80, 0, 880); f.addColorStop(0, ink(0.14)); f.addColorStop(0.5, ink(0.42)); f.addColorStop(1, ink(0.78)); g.fillStyle = f; g.fillRect(84, 84, W - 168, H - 168);
    for (let i = 0; i < 26; i++) { const x = 100 + b.R() * 1080, y = 110 + b.R() * 60; b.stroke([[x - 60, y], [x - 20, y - 12], [x + 20, y - 8], [x + 70, y + 4]], 4, 0.5); }
    g.fillStyle = 'rgba(238,240,230,.17)'; for (let i = 0; i < 6; i++) { const x = 330 + i * 120; g.beginPath(); g.moveTo(x, 90); g.lineTo(x + 44, 90); g.lineTo(x + (x - 640) * 0.4 + 120, 860); g.lineTo(x + (x - 640) * 0.4 - 50, 860); g.fill(); }
    for (let k = 0; k < 4; k++) { const s = [0.42, 0.6, 0.82, 1.1][k], half = 440 * s, base = 640 + k * 74, spr = base - 330 * s, th = 40 * s, X = 640;
      for (const e of [-1, 1]) { const c: P[] = [[X + e * half, base], [X + e * half, spr], [X + e * (half + th), spr], [X + e * (half + th), base]]; if (half + th < 560) { b.mask(c, '#c9d0d6'); b.wash(c, 0.3 + k * 0.13); b.hatch(X + e * half + (e < 0 ? -th : 0), spr, th, base - spr, 7, 0.5, 0); b.wash([[X + e * (half - 8), spr], [X + e * (half + th + 8), spr], [X + e * (half + th + 4), spr - 16 * s], [X + e * (half - 4), spr - 16 * s]], 0.9); } }
      const A = (o: number): P[] => { const out: P[] = []; for (let i = 0; i <= 26; i++) { const t = i / 26, e = t < 0.5 ? -1 : 1, q = Math.abs(t - 0.5) * 2, r = half * 2 * 0.86, a = Math.acos(Math.min(1, (half * q + r - half) / r)); out.push([X + e * half * q, spr - Math.sin(a) * (r + o) - o * 0.4]); } return out; };
      if (half < 480) { const inn = A(0), outr = A(th * 0.8).reverse(); const broken = k === 1 ? 17 : 27; const q: P[] = [...inn.slice(0, broken), ...outr.slice(27 - broken)]; b.mask(q, '#c9d0d6'); b.wash(q, 0.36 + k * 0.14); } }
    const floor: P[] = [[84, 800], [300, 780], [640, 792], [980, 776], [1196, 806], [1196, 880], [84, 880]]; b.mask(floor, '#aeb8c4'); b.wash(floor, 0.62, 0, true);
    ship(b, 830, 818, 118, 0.42, 0.9);
    for (let i = 0; i < 16; i++) { const x = 110 + b.R() * 1060; if (x > 380 && x < 560) continue; const y = 868 - b.R() * 40, l = 60 + b.R() * 110; b.stroke([[x, y], [x + 14, y - l * 0.4], [x - 10, y - l * 0.75], [x + 8, y - l]], 9, 0.85); }
    for (let i = 0; i < 9; i++) { const x = 190 + b.R() * 860, y = 250 + b.R() * 300, d = b.R() < 0.5 ? -1 : 1; b.wash([[x, y], [x + d * 18, y - 10], [x + d * 40, y], [x + d * 54, y - 11], [x + d * 52, y + 11], [x + d * 40, y], [x + d * 18, y + 9]], 0.9); }
    const L: P = [502, 742], q = g.createRadialGradient(L[0], L[1], 2, L[0], L[1], 130); q.addColorStop(0, 'rgba(255,240,186,1)'); q.addColorStop(0.2, 'rgba(250,226,150,.62)'); q.addColorStop(1, 'rgba(250,226,150,0)'); g.fillStyle = q; g.fillRect(L[0] - 130, L[1] - 130, 260, 260); person(b, 462, 806, 84, 1);
    g.fillStyle = 'rgba(240,242,234,.9)'; for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(470 + (b.R() - 0.5) * 60, 700 - i * 23, 2 + b.R() * 5, 0, 7); g.fill(); }
  },
];
const cache = new Map<number, THREE.Texture | null>();
const gone = (i: number, c: number, r: number) => { const R = seeded(700 + i * 53 + c * 17 + r * 131); R(); const edge = c < 2 || c > 13 || r < 2 || r > 9; return R() < (edge ? 0.14 : 0.025); };
function art(i: number) {
  const t = cache.get(i); if (t) return t;
  const map = drawn(W, H, (g) => {
    const b = new Brush(g, seeded(500 + i)); g.fillStyle = GLAZE; g.fillRect(0, 0, W, H); SCENES[i](b); border(b);
    // cada azulejo coze à sua maneira: tom, craquelé e lascas
    for (let r = 0; r < 12; r++) for (let c = 0; c < 16; c++) { const x = c * Q, y = r * Q, v = b.R(); g.fillStyle = v < 0.5 ? `rgba(120,104,60,${v * 0.24})` : `rgba(255,255,255,${(v - 0.5) * 0.2})`; g.fillRect(x, y, Q, Q); g.strokeStyle = 'rgba(70,60,44,.28)'; g.lineWidth = 0.8; if (v > 0.55) for (let k = 0; k < 5; k++) { let X = x + b.R() * Q, Y = y + b.R() * Q; g.beginPath(); g.moveTo(X, Y); for (let q = 0; q < 4; q++) { X = Math.min(x + Q, Math.max(x, X + (b.R() - 0.5) * 38)); Y = Math.min(y + Q, Math.max(y, Y + (b.R() - 0.5) * 38)); g.lineTo(X, Y); } g.stroke(); } if (v < 0.22) { const e = b.R() < 0.5 ? 0 : Q, s = 8 + b.R() * 18; g.fillStyle = '#a98f68'; g.beginPath(); g.moveTo(x + e, y); g.lineTo(x + e + (e ? -s : s), y + b.R() * 5); g.lineTo(x + e + (e ? -s : s) * 0.4, y + s * 0.6); g.lineTo(x + e, y + s); g.fill(); } g.strokeStyle = 'rgba(74,64,46,.75)'; g.lineWidth = 2; g.strokeRect(x, y, Q, Q); }
    for (let k = 0; k < 26; k++) { const x = b.R() * W, l = 120 + b.R() * 620, q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, `rgba(66,54,28,${0.1 + b.R() * 0.2})`); q.addColorStop(1, 'rgba(66,54,28,0)'); g.fillStyle = q; g.fillRect(x, 0, 3 + b.R() * 22, l); }
  });
  cache.set(i, map); if (map) map.userData.keep = true; return map;
}
/** painel `i` de 4, azulejo a azulejo: uns faltam, outros estão a descolar */
export function wreck(p: Place, x: number, y: number, z: number, ry: number, i: number, w = 1.8): void {
  const R = seeded(90 + i), s = w / 16, h = s * 12, pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (let r = 0; r < 12; r++) for (let c = 0; c < 16; c++) {
    if (gone(i, c, r)) continue;
    const loose = R() < 0.05, g = new THREE.BoxGeometry(s * 0.985, s * 0.985, 0.012).toNonIndexed(), a = g.attributes, cx = (c + 0.5) * s - w / 2, cy = h / 2 - (r + 0.5) * s;
    for (let k = 0; k < a.uv.count; k++) uv.push((c + 0.5 + (a.position.getX(k) / s) * 0.985) / 16, 1 - (r + 0.5 - (a.position.getY(k) / s) * 0.985) / 12);
    g.rotateX((R() - 0.5) * (loose ? 0.16 : 0.018)).rotateY((R() - 0.5) * (loose ? 0.16 : 0.018)); if (loose) g.rotateZ((R() - 0.5) * 0.16);
    g.translate(cx, cy, 0.018 + (loose ? 0.012 : R() * 0.0015)); pos.push(...(a.position.array as Float32Array)); nor.push(...(a.normal.array as Float32Array));
  }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const M = (g: THREE.BufferGeometry) => g.rotateY(ry).translate(x, y, z);
  p.add('estuque', M(new THREE.BoxGeometry(w + 0.02, h + 0.02, 0.012).translate(0, 0, 0.005)), '#8c7f66', p.world, false);
  p.add(new THREE.MeshStandardMaterial({ map: art(i), roughness: 0.2, metalness: 0 }), M(q), null, p.world, false, true);
}
