/** Materiais dos lugares da história: digitalizações quando carregadas (`ue5/render/materia.ts`), desenho por código no resto. */
import * as THREE from 'three';
import { scanned } from '../ue5/render/materia';

type G = CanvasRenderingContext2D;
export type Surface =
  | 'lioz' | 'romano' | 'estuque' | 'azulejo' | 'azulejoBranco' | 'naufragio' | 'madeira' | 'soalho' | 'telha' | 'marmore' | 'latao' | 'ferro' | 'betao'
  | 'lodo' | 'cofre' | 'pano' | 'tijolo' | 'calcada' | 'papel' | 'fungo' | 'liso' | 'tacto' | 'fachada'
  | 'reboco' | 'cimento' | 'movel';
interface Def { m: number; rough: number; metal?: number; bump?: number; paint: (g: G, h: G, n: number, R: () => number) => void }

export const rnd = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const fill = (g: G, c: string, n: number) => { g.fillStyle = c; g.fillRect(0, 0, n, n); };
const grey = (v: number, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
/** manchas e grão que se repetem sem costura */
function stain(g: G, n: number, R: () => number, count: number, r0: number, r1: number, colour: (r: number) => string): void {
  for (let i = 0; i < count; i++) {
    const x = R() * n, y = R() * n, r = r0 + R() * R() * (r1 - r0), c = colour(R());
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
      if (x + ox + r < 0 || x + ox - r > n || y + oy + r < 0 || y + oy - r > n) continue;
      const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      q.addColorStop(0, c);
      q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = q;
      g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
}
const grain = (g: G, n: number, R: () => number, k: number, a = 0.1) => { for (let i = 0; i < k; i++) { g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${R() * a})` : `rgba(255,255,255,${R() * a})`; g.fillRect(R() * n, R() * n, 1 + R() * 2, 1 + R() * 2); } };
/** fenda no reboco: corre em arcos longos, treme em miúdo, afina até desaparecer e ramifica; repete-se sem costura */
function crack(g: G, h: G, n: number, R: () => number, x: number, y: number, a: number, len: number, w: number, depth = 0): void {
  let bend = (R() - 0.5) * 0.05;
  for (let k = 0; k < len; k += 3) {
    if (R() < 0.08) bend = (R() - 0.5) * 0.09;
    a += bend + (R() - 0.5) * 0.5; const t = 1 - k / len, X = x + Math.cos(a) * 3, Y = y + Math.sin(a) * 3;
    for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) {
      if (x + ox < -8 || x + ox > n + 8 || y + oy < -8 || y + oy > n + 8) continue;
      const line = (c: G, colour: string, lw: number, d: number) => { c.strokeStyle = colour; c.lineWidth = lw; c.beginPath(); c.moveTo(x + ox + d, y + oy); c.lineTo(X + ox + d, Y + oy); c.stroke(); };
      line(g, `rgba(232,222,198,${0.09 * t})`, w * t + 0.8, 1); line(g, `rgba(34,27,17,${0.2 + 0.4 * t})`, w * t * (0.5 + R() * 0.7) + 0.25, 0); line(h, `rgba(20,20,20,${0.3 + 0.4 * t})`, w * t + 0.4, 0);
    }
    if (depth < 2 && R() < 0.02) crack(g, h, n, R, X, Y, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.7), len * t * 0.55, w * t * 0.7, depth + 1);
    x = X; y = Y;
  }
}
/** pedras em fiadas: [altura da fiada, comprimento médio] */
function courses(g: G, h: G, n: number, R: () => number, rows: number, len: number, tone: (r: number) => string, joint: string, gap: number, soft = 0, deep = '#383838'): void {
  fill(g, joint, n);
  fill(h, deep, n);
  const rh = n / rows;
  for (let j = 0; j < rows; j++) {
    const k = Math.max(1, Math.round(n / len)), w = n / k, o = (j % 2) * w * 0.5 + (soft ? R() * 6 : 0);
    for (let i = -1; i <= k; i++) {
      const x = i * w + o + gap / 2, y = j * rh + gap / 2, e = () => R() * soft;
      g.fillStyle = tone(R());
      h.fillStyle = grey(150 + R() * 60);
      for (const c of [g, h]) { c.beginPath(); c.moveTo(x + soft / 2, y + soft / 2); c.lineTo(x + w - gap - soft / 2, y + soft / 2); c.lineTo(x + w - gap, y + rh - gap - soft / 2); c.lineTo(x + e() * 0.3, y + rh - gap); c.fill(); }
    }
  }
}
/** silharia romana gasta: fiadas de altura variável, arestas comidas, marcas de cinzel e argamassa funda só onde caiu */
function ashlar(g: G, h: G, n: number, R: () => number): void {
  fill(g, '#5d4c33', n); fill(h, '#5a5a5a', n); grain(g, n, R, 5000, 0.16); grain(h, n, R, 5000, 0.2);
  const rows = [0.19, 0.15, 0.17, 0.14, 0.19, 0.16], k = n / 512; let y = 0;
  for (const f of rows) {
    const rh = f * n, cuts: number[] = []; let x = R() * 0.2; while (x < 0.86) { cuts.push(x); x += 0.2 + R() * 0.2; }
    cuts.forEach((c, i) => {
      const x0 = c * n, w = ((cuts[i + 1] ?? cuts[0] + 1) - c) * n, gap = (1.6 + R() * 1.6) * k, X = x0 + gap, Y = y + gap, W = w - gap * 2, H = rh - gap * 2, r = Math.min(W, H) * (0.05 + R() * 0.07), pts: Array<[number, number]> = [];
      const per = 2 * (W + H), m = Math.round(per / (9 * k)), ch = Array.from({ length: 4 }, () => (R() < 0.3 ? 2.4 : 1));
      for (let q = 0; q < m; q++) { let d = (q / m) * per, px, py; if (d < W) { px = d; py = 0; } else if ((d -= W) < H) { px = W; py = d; } else if ((d -= H) < W) { px = W - d; py = H; } else { px = 0; py = H - (d - W); }
        // cantos arredondados e aresta roída
        for (const [e, [cx, cy]] of ([[0, 0], [W, 0], [W, H], [0, H]] as Array<[number, number]>).entries()) { const l = Math.hypot(px - cx, py - cy), rr = r * ch[e]; if (l < rr) { const t = (rr - l) / rr; px += (W / 2 - cx > 0 ? 1 : -1) * t * rr * 0.36; py += (H / 2 - cy > 0 ? 1 : -1) * t * rr * 0.36; } }
        pts.push([X + px + (R() - 0.5) * 2.6 * k, Y + py + (R() - 0.5) * 2.6 * k]); }
      const t = R(), warm = R(), tone = (v: number) => `rgb(${(118 + t * 44 + warm * 10) * v},${(100 + t * 40) * v},${(72 + t * 34 - warm * 8) * v})`, lvl = 150 + R() * 46;
      for (const ox of [-n, 0]) {
        const path = (c: G, inset: number) => { c.beginPath(); pts.forEach(([a, b], q) => { const ux = X + W / 2 - a, uy = Y + H / 2 - b, l = Math.hypot(ux, uy) || 1; c[q ? 'lineTo' : 'moveTo'](a + ox + (ux / l) * inset, b + (uy / l) * inset); }); c.closePath(); };
        // almofadado: cinco degraus de altura fazem a aresta boleada
        for (let q = 0; q < 6; q++) { const v = q / 5; path(h, q * 1.7 * k); h.fillStyle = grey(96 + (lvl - 96) * Math.sin((v * Math.PI) / 2)); h.fill(); path(g, q * 1.7 * k); g.fillStyle = tone(0.74 + 0.26 * v); g.fill(); }
        for (const c of [g, h]) { c.save(); path(c, 3 * k); c.clip(); }
        const a = -0.9 + R() * 0.5 + (R() < 0.5 ? 1.5 : 0), many = Math.round((W * H) / (170 * k * k));
        for (let q = 0; q < many; q++) { const px = X + ox + R() * W, py = Y + R() * H, l = (4 + R() * 11) * k, b = a + (R() - 0.5) * 0.35, dark = R() < 0.6; for (const c of [g, h]) { c.strokeStyle = dark ? `rgba(20,14,8,${c === g ? 0.13 : 0.28})` : `rgba(255,244,214,${c === g ? 0.09 : 0.2})`; c.lineWidth = (0.7 + R() * 1.1) * k; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); c.stroke(); } }
        for (let q = 0; q < 9; q++) { const px = X + ox + R() * W, py = Y + R() * H, z = (1 + R() * 4.5) * k; for (const c of [g, h]) { const o = c.createRadialGradient(px, py, 0, px, py, z); o.addColorStop(0, `rgba(14,10,6,${c === g ? 0.4 : 0.7})`); o.addColorStop(1, 'rgba(14,10,6,0)'); c.fillStyle = o; c.fillRect(px - z, py - z, z * 2, z * 2); } }
        for (const c of [g, h]) c.restore();
      }
      R();
    });
    y += rh;
  }
}
const planks = (g: G, h: G, n: number, R: () => number, k: number, base: [number, number, number], horizontal = false, joints = false) => {
  const w = n / k;
  g.save(); h.save();
  if (horizontal) for (const c of [g, h]) { c.translate(n, 0); c.rotate(Math.PI / 2); }
  for (let i = 0; i < k; i++) {
    const t = 0.72 + R() * 0.45;
    g.fillStyle = `rgb(${base.map((v) => v * t).join(',')})`;
    g.fillRect(i * w, 0, w, n);
    h.fillStyle = grey(135 + R() * 45);
    h.fillRect(i * w, 0, w, n);
    // cada tábua: veio que contorna os nós, faixas largas de tom, topos desencontrados com pregos
    for (const c of [g, h]) { c.save(); c.beginPath(); c.rect(i * w, 0, w, n); c.clip(); }
    for (let q = 0; q < 5; q++) { const x = i * w + R() * w, l = w * (0.1 + R() * 0.3); g.fillStyle = R() < 0.5 ? `rgba(20,11,5,${0.08 + R() * 0.12})` : `rgba(196,150,100,${0.05 + R() * 0.08})`; g.fillRect(x, 0, l, n); }
    const knots = Array.from({ length: R() < 0.7 ? 1 + Math.floor(R() * 2) : 0 }, () => [i * w + w * (0.25 + R() * 0.5), R() * n, 5 + R() * 6]);
    for (let q = 0; q < 17; q++) {
      const x = i * w + ((q + R() * 0.8) / 17) * w, a = 0.05 + R() * 0.17, ph = R() * 6, am = 1 + R() * 3, lw = 0.5 + R() * 1.3;
      for (const c of [g, h]) {
        c.strokeStyle = `rgba(12,7,3,${a})`; c.lineWidth = lw; c.beginPath();
        for (let y = 0; y <= n; y += 12) { let X = x + Math.sin((y / n) * 12.566 + ph) * am; for (const [kx, ky, r] of knots) { const d = X - kx; X += Math.sign(d || 1) * r * 1.5 * Math.exp(-(((y - ky) / (r * 3.4)) ** 2)) * Math.exp(-Math.abs(d) / (r * 1.6)); } c[y ? 'lineTo' : 'moveTo'](X, y); }
        c.stroke();
      }
    }
    for (const [kx, ky, r] of knots) for (let q = 4; q > 0; q--) for (const c of [g, h]) { c.strokeStyle = 'rgba(14,7,3,.5)'; c.fillStyle = 'rgba(24,12,6,.3)'; c.lineWidth = 1; c.beginPath(); c.ellipse(kx, ky, (r * 0.55 * q) / 4, (r * 1.25 * q) / 4, 0, 0, 7); c.fill(); c.stroke(); }
    if (joints) { const end = (i * 0.37 + R() * 0.3) % 1 * n; for (const c of [g, h]) { c.fillStyle = 'rgba(6,4,2,.75)'; c.fillRect(i * w, end, w, 2.5); for (const y of [-9, 11]) for (const x of [0.22, 0.78]) { c.beginPath(); c.arc(i * w + w * x, end + y, 1.8, 0, 7); c.fill(); } } }
    for (const c of [g, h]) c.restore();
    g.fillStyle = 'rgba(6,4,2,.8)'; g.fillRect(i * w - 1.5, 0, 3, n);
    h.fillStyle = '#000'; h.fillRect(i * w - 2, 0, 4, n);
  }
  g.restore(); h.restore();
};

export const DEFS: Record<Surface, Def> = {
  lioz: { m: 2.6, rough: 0.72, bump: 1.4, paint(g, h, n, R) { courses(g, h, n, R, 5, n / 2.4, (r) => `rgb(${196 + r * 26},${184 + r * 24},${162 + r * 22})`, '#94876f', 1.7, 0, '#7c7c7c'); stain(g, n, R, 60, 10, 90, (r) => `rgba(${70 + r * 60},${60 + r * 40},${40},${0.05 + r * 0.12})`); stain(h, n, R, 90, 2, 12, () => 'rgba(20,20,20,.35)'); grain(g, n, R, 5000); } },
  romano: { m: 2, rough: 0.82, bump: 2.6, paint(g, h, n, R) { ashlar(g, h, n, R);
    stain(g, n, R, 70, 14, 90, (r) => `rgba(${26 + r * 34},${30 + r * 34},${16},${0.08 + r * 0.16})`); stain(g, n, R, 26, 10, 60, (r) => `rgba(${196 + r * 30},${184 + r * 30},${156 + r * 30},${0.05 + r * 0.1})`); grain(g, n, R, 9000, 0.1); grain(h, n, R, 9000, 0.12); } },
  tijolo: { m: 1.15, rough: 0.9, bump: 2, paint(g, h, n, R) { courses(g, h, n, R, 16, n / 6, (r) => `rgb(${124 + r * 50},${62 + r * 26},${42 + r * 18})`, '#6d6354', 5, 3); stain(g, n, R, 60, 10, 60, (r) => `rgba(20,16,12,${r * 0.3})`); grain(g, n, R, 5000, 0.15); } },
  estuque: { m: 3.2, rough: 0.9, bump: 1.6, paint(g, h, n, R) {
    fill(g, '#b9ab8f', n); fill(h, '#a0a0a0', n);
    stain(g, n, R, 90, 20, 130, (r) => `rgba(${60 + r * 70},${54 + r * 50},${34 + r * 26},${0.06 + r * 0.16})`);
    for (let i = 0; i < 6; i++) { // estuque caído: bordo roído, fasquias à vista e sombra por dentro
      const x = R() * n, y = R() * n, r = 6 + R() * R() * 40, sx = 0.7 + R() * 0.8, p: number[][] = Array.from({ length: 46 }, (_, k) => { const a = (k / 46) * 6.283, q = r * (0.8 + 0.13 * Math.sin(a * 2 + i * 1.9) + 0.07 * Math.sin(a * 5 + i * 2.7) + R() * 0.13); return [x + Math.cos(a) * q * sx, y + Math.sin(a) * q]; });
      const path = (c: G, k: number) => { c.beginPath(); p.forEach(([a, b], q) => c[q ? 'lineTo' : 'moveTo'](x + (a - x) * k, y + (b - y) * k)); c.closePath(); };
      g.fillStyle = 'rgba(226,214,186,.55)'; path(g, 1.12); g.fill(); h.fillStyle = '#8a8a8a'; path(h, 1.12); h.fill();
      for (const c of [g, h]) { c.save(); path(c, 1); c.clip(); c.fillStyle = c === g ? '#57452f' : '#3c3c3c'; c.fillRect(x - 90, y - 90, 180, 180);
        for (let q = -60; q < 60; q += 7) { c.fillStyle = c === g ? `rgb(${104 + R() * 34},${80 + R() * 26},${52 + R() * 18})` : '#666'; c.fillRect(x - 90, y + q, 180, 4.6); }
        c.strokeStyle = 'rgba(14,9,4,.62)'; c.lineWidth = 7; path(c, 1.02); c.stroke(); c.restore(); }
    }
    for (let i = 0; i < 5; i++) crack(g, h, n, R, R() * n, R() * n, 1.2 + R() * 0.6, 60 + R() * 110, 1.5);
    grain(g, n, R, 5000);
  } },
  azulejo: { m: 1.2, rough: 0.24, bump: 1, paint(g, h, n, R) {
    const q = n / 8;
    fill(g, '#dfe0d6', n); fill(h, '#b4b4b4', n);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      g.save(); g.translate((i + 0.5) * q, (j + 0.5) * q); g.rotate(((i % 2) + (j % 2) * 2 === 3 ? 2 : (i % 2) + (j % 2) * 3) * Math.PI / 2);
      g.strokeStyle = g.fillStyle = `rgba(30,62,${128 + R() * 30},.9)`; g.lineWidth = 3.4;
      g.beginPath(); g.arc(-q / 2, -q / 2, q * 0.62, 0, Math.PI / 2); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(-q / 2, -q / 2, q * 0.76, 0, Math.PI / 2); g.stroke();
      for (let a = 0; a < 3; a++) { g.save(); g.translate(-q / 2, -q / 2); g.rotate(0.3 + a * 0.5); g.beginPath(); g.ellipse(q * 0.34, 0, q * 0.17, q * 0.06, 0, 0, 7); g.fill(); g.restore(); }
      g.fillStyle = 'rgba(206,158,60,.9)'; g.beginPath(); g.arc(q / 2, q / 2, q * 0.16, 0, 7); g.fill(); g.restore();
      if (R() < 0.045) { g.fillStyle = '#9a8f78'; g.fillRect(i * q, j * q, q, q); h.fillStyle = '#505050'; h.fillRect(i * q, j * q, q, q); }
    }
    for (let i = 0; i <= 8; i++) for (const [c, f] of [[g, '#7d7868'], [h, '#404040']] as Array<[G, string]>) { c.fillStyle = f; c.fillRect(i * q - 0.9, 0, 1.8, n); c.fillRect(0, i * q - 0.9, n, 1.8); }
    grain(g, n, R, 2500, 0.08);
  } },
  azulejoBranco: { m: 1.27, rough: 0.16, bump: 0.8, paint(g, h, n, R) {
    const k = 8, q = n / k;
    fill(g, '#76786f', n); fill(h, '#404040', n);
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const v = 208 + R() * 30; g.fillStyle = `rgb(${v},${v},${v - 8})`; g.fillRect(i * q + 1.5, j * q + 1.5, q - 3, q - 3); h.fillStyle = grey(170 + R() * 30); h.fillRect(i * q + 2, j * q + 2, q - 4, q - 4); }
    stain(g, n, R, 26, 20, 120, (r) => `rgba(66,58,30,${0.05 + r * 0.16})`); grain(g, n, R, 1500, 0.06);
  } },
  naufragio: { m: 0, rough: 0.24, bump: 0.8, paint(g, h, n, R) {
    fill(g, '#e2e2d6', n); fill(h, '#b4b4b4', n);
    const b = (a: number) => `rgba(26,56,122,${a})`;
    for (let i = 0; i < 90; i++) { g.strokeStyle = b(0.12 + R() * 0.3); g.lineWidth = 1 + R() * 2; const y = R() * n * 0.4, x = R() * n; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 30, y - 18, x + 60, y + 14, x + 110, y - 4); g.stroke(); }
    for (let j = 0; j < 16; j++) { const y = n * (0.5 + j * 0.032); g.strokeStyle = b(0.4 + j * 0.03); g.lineWidth = 2 + j * 0.25; g.beginPath(); for (let x = 0; x <= n; x += 8) g.lineTo(x, y + Math.sin(x * 0.03 + j * 1.7) * (6 + j)); g.stroke(); }
    // torre em arcos e barco a bater na base: o fim do jogo, visto cedo demais
    g.fillStyle = b(0.85); g.fillRect(n * 0.6, n * 0.1, n * 0.13, n * 0.56); g.fillRect(n * 0.57, n * 0.08, n * 0.19, n * 0.04); g.fillRect(n * 0.73, n * 0.12, n * 0.27, n * 0.02);
    g.fillStyle = '#e2e2d6'; for (let j = 0; j < 7; j++) for (const x of [0.615, 0.672]) { g.beginPath(); g.arc(n * (x + 0.022), n * (0.165 + j * 0.07), n * 0.017, Math.PI, 0); g.rect(n * (x + 0.005), n * (0.165 + j * 0.07), n * 0.034, n * 0.026); g.fill(); }
    g.fillStyle = b(0.9); g.save(); g.translate(n * 0.42, n * 0.6); g.rotate(-0.3); g.beginPath(); g.moveTo(-n * 0.13, 0); g.quadraticCurveTo(0, n * 0.1, n * 0.15, -n * 0.02); g.lineTo(-n * 0.13, 0); g.fill(); g.restore();
    g.beginPath(); g.arc(n * 0.2, n * 0.18, n * 0.06, 0, 7); g.fillStyle = b(0.28); g.fill(); g.lineWidth = 3; g.strokeStyle = b(0.9); g.stroke(); g.beginPath(); g.moveTo(n * 0.2, n * 0.18); g.lineTo(n * 0.24, n * 0.2); g.moveTo(n * 0.2, n * 0.18); g.lineTo(n * 0.235, n * 0.15); g.stroke();
    const k = 8, q = n / k; for (let i = 0; i <= k; i++) for (const [c, f] of [[g, '#8b8674'], [h, '#404040']] as Array<[G, string]>) { c.fillStyle = f; c.fillRect(i * q - 1.5, 0, 3, n); c.fillRect(0, i * q - 1.5, n, 3); }
    for (const [i, j] of [[0, 6], [1, 7], [6, 1], [7, 5], [3, 0], [5, 7]]) { g.fillStyle = '#8d8069'; g.fillRect(i * q, j * q, q, q); h.fillStyle = '#4a4a4a'; h.fillRect(i * q, j * q, q, q); }
  } },
  madeira: { m: 1.05, rough: 0.7, bump: 1.6, paint(g, h, n, R) { planks(g, h, n, R, 7, [118, 82, 50]); stain(g, n, R, 30, 10, 70, (r) => `rgba(10,8,4,${r * 0.35})`); } },
  soalho: { m: 1.8, rough: 0.62, bump: 1.4, paint(g, h, n, R) { planks(g, h, n, R, 12, [104, 74, 48], true, true); stain(g, n, R, 40, 20, 90, (r) => `rgba(20,14,8,${r * 0.4})`); } },
  telha: { m: 2.5, rough: 0.85, bump: 3.2, paint(g, h, n, R) {
    fill(g, '#5a2f1e', n); fill(h, '#000', n);
    const k = 8, q = n / k;
    for (let j = 0; j < 5; j++) for (let i = 0; i < k; i++) {
      const t = 0.7 + R() * 0.5, y = (j * n) / 5, x = i * q, a = g.createLinearGradient(x, 0, x + q, 0), b = h.createLinearGradient(x, 0, x + q, 0);
      for (const [p, v] of [[0, 0.35], [0.5, 1], [1, 0.35]]) { a.addColorStop(p, `rgb(${168 * t * v},${88 * t * v},${56 * t * v})`); b.addColorStop(p, grey(40 + 180 * v - 60 * (1 - v))); }
      g.fillStyle = a; g.fillRect(x, y, q, n / 5); h.fillStyle = b; h.fillRect(x, y, q, n / 5);
      g.fillStyle = 'rgba(12,6,4,.65)'; g.fillRect(x, y, q, 5); h.fillStyle = 'rgba(0,0,0,.7)'; h.fillRect(x, y, q, 6);
    }
    stain(g, n, R, 60, 6, 40, (r) => `rgba(${60 + r * 60},${74 + r * 40},30,${0.1 + r * 0.3})`);
  } },
  marmore: { m: 2, rough: 0.2, bump: 0.3, paint(g, h, n, R) {
    fill(g, '#5d6157', n); fill(h, '#808080', n);
    stain(g, n, R, 60, 30, 150, (r) => `rgba(${90 + r * 80},${96 + r * 74},${80 + r * 70},.22)`);
    for (let i = 0; i < 34; i++) { let x = R() * n, y = R() * n; g.strokeStyle = i % 4 ? `rgba(28,30,24,${0.08 + R() * 0.2})` : `rgba(196,192,170,${0.05 + R() * 0.11})`; g.lineWidth = 0.6 + R() * 2.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 12; k++) { x += R() * 40 - 8; y += (R() - 0.4) * 34; g.lineTo(x, y); } g.stroke(); }
    for (const c of [g, h]) { c.fillStyle = 'rgba(8,8,6,.75)'; c.fillRect(0, 0, n, 2); c.fillRect(0, 0, 2, n); }
  } },
  latao: { m: 1.2, rough: 0.32, metal: 0.9, bump: 0.6, paint(g, h, n, R) { fill(g, '#b08a45', n); fill(h, '#808080', n); stain(g, n, R, 90, 6, 60, (r) => `rgba(${40 + r * 60},${44 + r * 30},20,${0.08 + r * 0.25})`); for (let i = 0; i < 300; i++) { g.strokeStyle = `rgba(255,230,160,${R() * 0.12})`; g.beginPath(); const y = R() * n; g.moveTo(0, y); g.lineTo(n, y); g.stroke(); } grain(g, n, R, 2000, 0.1); } },
  ferro: { m: 2, rough: 0.55, metal: 0.75, bump: 1.3, paint(g, h, n, R) { fill(g, '#474d4b', n); fill(h, '#909090', n); stain(g, n, R, 110, 4, 46, (r) => `rgba(${96 + r * 50},${46 + r * 20},18,${0.12 + r * 0.4})`); stain(h, n, R, 140, 2, 14, () => 'rgba(20,20,20,.4)'); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { const x = (i + 0.5) * n / 8, y = (j + 0.05) * n / 2; h.fillStyle = '#fff'; h.beginPath(); h.arc(x, y, 6, 0, 7); h.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x - 1, y - 1, 5, 0, 7); g.fill(); } grain(g, n, R, 5000, 0.14); } },
  betao: { m: 3, rough: 0.92, bump: 1.4, paint(g, h, n, R) { fill(g, '#7d7e77', n); fill(h, '#909090', n); stain(g, n, R, 120, 10, 120, (r) => `rgba(${30 + r * 60},${32 + r * 60},${28 + r * 50},${0.06 + r * 0.16})`); stain(h, n, R, 200, 1, 9, () => 'rgba(0,0,0,.4)'); for (const c of [g, h]) { c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, 0, n, 3); c.fillRect(0, 0, 3, n); } grain(g, n, R, 7000, 0.12); } },
  lodo: { m: 1.9, rough: 0.34, bump: 2, paint(g, h, n, R) { fill(g, '#3a3a2c', n); fill(h, '#707070', n); stain(g, n, R, 160, 8, 80, (r) => `rgba(${36 + r * 60},${40 + r * 50},${22 + r * 26},.3)`); stain(h, n, R, 220, 4, 34, (r) => (r < 0.5 ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.3)')); grain(g, n, R, 6000, 0.14); } },
  cofre: { m: 1.92, rough: 0.3, metal: 0.7, bump: 1.6, paint(g, h, n, R) {
    fill(g, '#2b2c28', n); fill(h, '#202020', n);
    const kx = 6, ky = 8, w = n / kx, q = n / ky;
    for (let j = 0; j < ky; j++) for (let i = 0; i < kx; i++) {
      const x = i * w + 2, y = j * q + 2, v = 0.8 + R() * 0.3, open = R() < 0.1;
      g.fillStyle = open ? '#0a0a08' : `rgb(${156 * v},${150 * v},${128 * v})`; g.fillRect(x, y, w - 4, q - 4); h.fillStyle = open ? '#000' : '#b0b0b0'; h.fillRect(x, y, w - 4, q - 4);
      if (open) continue;
      g.strokeStyle = 'rgba(30,28,20,.8)'; g.strokeRect(x + 4, y + 4, w - 12, q - 12);
      for (const a of [0.34, 0.66]) { g.fillStyle = '#b08a45'; g.beginPath(); g.arc(x + w * a - 2, y + q * 0.66, 6, 0, 7); g.fill(); g.fillStyle = '#15120a'; g.fillRect(x + w * a - 3, y + q * 0.66 - 3, 2, 7); h.fillStyle = '#fff'; h.beginPath(); h.arc(x + w * a - 2, y + q * 0.66, 6, 0, 7); h.fill(); }
      g.fillStyle = '#1b1a14'; g.font = 'bold 15px monospace'; g.textAlign = 'center'; g.fillText(String(100 + j * kx + i + 37 * j), x + w / 2 - 2, y + q * 0.36);
    }
    stain(g, n, R, 30, 10, 60, (r) => `rgba(60,40,16,${r * 0.3})`);
  } },
  pano: { m: 0.8, rough: 0.95, bump: 1, paint(g, h, n, R) { fill(g, '#a7a493', n); fill(h, '#808080', n); for (let i = 0; i < n; i += 4) { g.fillStyle = `rgba(0,0,0,${0.03 + R() * 0.07})`; g.fillRect(i, 0, 2, n); g.fillRect(0, i, n, 2); h.fillStyle = 'rgba(0,0,0,.15)'; h.fillRect(i, 0, 2, n); } stain(g, n, R, 36, 10, 80, (r) => `rgba(${60 + r * 40},${44},${26},${0.05 + r * 0.25})`); } },
  calcada: { m: 1.1, rough: 0.6, bump: 2, paint(g, h, n, R) { courses(g, h, n, R, 16, n / 16, (r) => `rgb(${168 + r * 46},${162 + r * 46},${148 + r * 42})`, '#4e4a40', 5, 5); stain(g, n, R, 50, 20, 90, (r) => `rgba(20,24,16,${r * 0.3})`); grain(g, n, R, 5000, 0.12); } },
  papel: { m: 1.4, rough: 0.95, bump: 0.6, paint(g, h, n, R) { fill(g, '#8d8a6a', n); fill(h, '#909090', n); for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(70,74,46,.4)'; g.fillRect(i * n / 8, 0, 3, n); for (let j = 0; j < 8; j++) { const x = (i + 0.5) * n / 8, y = (j + (i % 2) / 2) * n / 8 + 20; g.fillStyle = 'rgba(120,60,44,.5)'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.fillStyle = 'rgba(60,72,40,.6)'; g.fillRect(x - 1, y + 5, 2, 18); } } stain(g, n, R, 40, 20, 120, (r) => `rgba(50,40,18,${0.05 + r * 0.3})`); } },
  fungo: { m: 0.7, rough: 0.62, bump: 2.4, paint(g, h, n, R) { fill(g, '#dcc6a4', n); fill(h, '#808080', n);
    // pele aveludada: fibras curtas, poros e nódoas húmidas; a cor vem dos vértices
    for (let i = 0; i < 90; i++) { const x = R() * n, y = R() * n, r = 14 + R() * 50, k = R() < 0.5; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { const a = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); a.addColorStop(0, k ? 'rgba(96,66,42,.34)' : 'rgba(236,214,178,.3)'); a.addColorStop(1, 'rgba(120,90,60,0)'); g.fillStyle = a; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
    for (let i = 0; i < 5200; i++) { const x = R() * n, y = R() * n, a = R() * 6.283, l = 2 + R() * 7, v = Math.floor(R() * 255); h.strokeStyle = `rgba(${v},${v},${v},.3)`; h.lineWidth = 0.8 + R(); h.beginPath(); h.moveTo(x, y); h.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); h.stroke(); if (i % 3 === 0) { g.strokeStyle = v > 128 ? 'rgba(240,222,190,.16)' : 'rgba(60,38,22,.2)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
    for (let i = 0; i < 700; i++) { const x = R() * n, y = R() * n, r = 0.6 + R() * 1.4; h.fillStyle = 'rgba(0,0,0,.6)'; h.beginPath(); h.arc(x, y, r, 0, 7); h.fill(); g.fillStyle = 'rgba(50,30,18,.35)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } } },
  liso: { m: 2, rough: 0.7, bump: 0.5, paint(g, h, n, R) { fill(g, '#e8e6df', n); fill(h, '#808080', n); stain(g, n, R, 50, 20, 120, (r) => `rgba(60,54,40,${r * 0.14})`); grain(g, n, R, 3000, 0.07); } },
  tacto: { m: 1, rough: 0.6, metal: 0.4, bump: 2, paint(g, h, n, R) { fill(g, '#5b5d58', n); fill(h, '#606060', n); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { h.fillStyle = '#e0e0e0'; h.fillRect(i * n / 8 + 10, j * n / 8 + 24, 44, 12); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(i * n / 8 + 10, j * n / 8 + 24, 44, 5); } grain(g, n, R, 4000, 0.14); } },
  fachada: { m: 3.1, rough: 0.85, bump: 1.4, paint(g, h, n, R) {
    fill(g, '#c9b98f', n); fill(h, '#707070', n); stain(g, n, R, 60, 20, 120, (r) => `rgba(50,46,30,${r * 0.26})`);
    g.fillStyle = '#cfc6b2'; g.fillRect(n * 0.28, n * 0.16, n * 0.44, n * 0.7); h.fillStyle = '#c0c0c0'; h.fillRect(n * 0.28, n * 0.16, n * 0.44, n * 0.7);
    g.fillStyle = '#12181b'; g.fillRect(n * 0.34, n * 0.22, n * 0.32, n * 0.62); h.fillStyle = '#202020'; h.fillRect(n * 0.34, n * 0.22, n * 0.32, n * 0.62);
    g.fillStyle = h.fillStyle = '#8c8872'; for (const x of [0.34, 0.49, 0.64]) for (const c of [g, h]) c.fillRect(n * x, n * 0.22, n * 0.02, n * 0.62); for (const y of [0.22, 0.42, 0.62]) for (const c of [g, h]) c.fillRect(n * 0.34, n * y, n * 0.32, n * 0.014);
    for (const c of [g, h]) { c.fillStyle = '#ddd3bd'; c.fillRect(0, n * 0.95, n, n * 0.05); }
    grain(g, n, R, 4000, 0.08);
  } },
  reboco: { m: 2.4, rough: 0.9, bump: 1.6, paint: (g, h, n, R) => DEFS.estuque.paint(g, h, n, R) },
  cimento: { m: 2.6, rough: 0.92, bump: 1.4, paint: (g, h, n, R) => DEFS.betao.paint(g, h, n, R) },
  movel: { m: 0.95, rough: 0.5, bump: 1, paint: (g, h, n, R) => DEFS.madeira.paint(g, h, n, R) },
};

export interface SurfaceMaps { map: THREE.Texture; normal: THREE.Texture; /** oclusão, rugosidade e metal num só mapa */ orm: THREE.Texture }
const cache = new Map<Surface, SurfaceMaps | null>();
export const surfaceDef = (s: Surface): { m: number; rough: number; metal: number; bump: number } => ({ metal: 0, bump: 1, ...DEFS[s] });

/** média à volta de cada ponto, com repetição nas margens */
function blurred(src: Uint8ClampedArray, n: number, r: number): Float32Array {
  const a = new Float32Array(n * n), b = new Float32Array(n * n), w = 2 * r + 1;
  for (let y = 0; y < n; y++) { let s = 0; for (let i = -r; i <= r; i++) s += src[(y * n + ((i + n) % n)) * 4]; for (let x = 0; x < n; x++) { a[y * n + x] = s / w; s += src[(y * n + ((x + r + 1) % n)) * 4] - src[(y * n + ((x - r + n) % n)) * 4]; } }
  for (let x = 0; x < n; x++) { let s = 0; for (let i = -r; i <= r; i++) s += a[((i + n) % n) * n + x]; for (let y = 0; y < n; y++) { b[y * n + x] = s / w; s += a[((y + r + 1) % n) * n + x] - a[((y - r + n) % n) * n + x]; } }
  return b;
}

/** null fora do navegador (testes) */
export function surface(s: Surface): SurfaceMaps | null {
  const hit = scanned(s) ?? cache.get(s);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return null;
  const n = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; }, a = mk(), b = mk();
  const g = a.getContext('2d') as G, h = b.getContext('2d', { willReadFrequently: true }) as G;
  let seed = 7;
  for (const c of s) seed = seed * 31 + c.charCodeAt(0);
  DEFS[s].paint(g, h, n, rnd(seed));
  const src = h.getImageData(0, 0, n, n).data, out = h.createImageData(n, n), at = (x: number, y: number) => src[(((y + n) % n) * n + ((x + n) % n)) * 4], k = (DEFS[s].bump ?? 1) / 255;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), o = (y * n + x) * 4;
    out.data[o] = (dx / l) * 127 + 128; out.data[o + 1] = (dy / l) * 127 + 128; out.data[o + 2] = (1 / l) * 127 + 128; out.data[o + 3] = 255;
  }
  h.putImageData(out, 0, 0);
  // reentrâncias: quanto a altura fica abaixo da média à volta. A cor diz o que está sujo, gasto ou enferrujado
  const o3 = mk(), k3 = o3.getContext('2d') as G, orm = k3.createImageData(n, n), paint = g.getImageData(0, 0, n, n).data, low = blurred(src, n, 7), d = surfaceDef(s);
  let mean = 0;
  for (let i = 0; i < paint.length; i += 4) mean += paint[i] + paint[i + 1] + paint[i + 2];
  mean /= (paint.length / 4) * 3;
  for (let i = 0; i < n * n; i++) {
    const q = i * 4, r = paint[q], v = (r + paint[q + 1] + paint[q + 2]) / 3, pit = Math.max(0, low[i] - src[q]) / 255, up = Math.max(0, src[q] - low[i]) / 255;
    const rust = d.metal ? Math.min(1, Math.max(0, (r - paint[q + 2] * 1.35) / 40)) * (s === 'latao' ? 0 : 1) : 0;
    orm.data[q] = 255 * Math.max(0.25, 1 - pit * 2.2);
    orm.data[q + 1] = 255 * Math.min(1, Math.max(0.08, d.rough + (mean - v) / 255 * 0.45 + pit * 0.5 - up * 0.35 + rust * 0.35));
    orm.data[q + 2] = 255 * d.metal * (1 - rust * 0.85);
    orm.data[q + 3] = 255;
  }
  k3.putImageData(orm, 0, 0);
  const tex = (c: HTMLCanvasElement, colour: boolean) => { const t = new THREE.CanvasTexture(c); t.userData.keep = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const maps = { map: tex(a, true), normal: tex(b, false), orm: tex(o3, false) };
  cache.set(s, maps);
  return maps;
}
/** textura avulsa a partir de um desenho; null nos testes */
export function drawn(w: number, h: number, paint: (g: G, w: number, h: number) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d') as G, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
