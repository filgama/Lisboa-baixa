// Módulos arquitetónicos pombalinos: texturas de paramento, cantarias, sacadas, arcadas e telhados.
// A volumetria vem dos dados; o desenho das fachadas é gerado a partir da tipologia, não de levantamento.
import * as THREE from 'three';
import { rng, hash, pick, canvas, texture, Batch, merge, boxAt } from './util.js';

export const CHUNK = 90;
const ROWS = { plain: 0, door: 1, shop: 2, balcony: 3, sill: 4, attic: 5, tile: 6, noble: 7 };
const PAINT = ['#ecd9a6', '#e8c77e', '#f1ead9', '#f4efe4', '#e9d3c0', '#e2b9a2', '#dfe2da', '#cbd6d3', '#d5dcc6', '#ead0a0', '#f0e2c6', '#d9cdb8'];
const STONE = new THREE.Color('#ddd5c3'), YELLOW = new THREE.Color('#f0bf52');

// ---------- textura única: 4 vãos na horizontal, 8 tipos de piso na vertical ----------
function wallTextures() {
  const W = 2048, RH = 256, [c, g] = canvas(W, RH * 8), [m, k] = canvas(W, RH * 8), R = rng(7);
  const sx = W / 4 / 3, sy = RH / 3.6;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, RH * 8);
  k.fillStyle = '#f00'; k.fillRect(0, 0, W, RH * 8);           // R = recebe cor, G = luz à noite, B = vidro
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${R() < .5 ? '90,75,60' : '255,255,255'},${R() * .05})`; const s = 4 + R() * 70; g.fillRect(R() * W, R() * RH * 8, s, s * (.4 + R())); }
  for (let row = 0; row < 8; row++) for (let bay = 0; bay < 4; bay++) {
    const X = bay * W / 4, Y = (row + 1) * RH;
    // retângulo em metros: x a partir do eixo do vão, y a partir do pavimento
    const box = (x, y, w, h, col, mask) => {
      const a = [X + (1.5 + x) * sx, Y - (y + h) * sy, w * sx, h * sy];
      if (col) { g.fillStyle = col; g.fillRect(...a); }
      if (mask) { k.fillStyle = mask; k.fillRect(...a); }
    };
    if (row === ROWS.tile) {
      box(-1.5, 0, 3, 3.6, '#e9eef0', '#000');
      const q = W / 4 / 16;
      for (let a = 0; a < 16; a++) for (let b = 0; b < RH / q; b++) {
        const cx = X + (a + .5) * q, cy = Y - (b + .5) * q; g.fillStyle = '#3f6f9e';
        g.beginPath(); g.moveTo(cx, cy - q * .42); g.lineTo(cx + q * .42, cy); g.lineTo(cx, cy + q * .42); g.lineTo(cx - q * .42, cy); g.fill();
        g.fillStyle = '#e9eef0'; g.beginPath(); g.arc(cx, cy, q * .17, 0, 7); g.fill();
        g.fillStyle = 'rgba(60,80,95,.35)'; g.fillRect(cx - q / 2, cy - q / 2, q, 1); g.fillRect(cx - q / 2, cy - q / 2, 1, q);
      }
    }
    const stone = (x, y, w, h) => { box(x, y, w, h, '#d8cfbc', '#000'); for (let i = 0; i < 12; i++) box(x + R() * w * .9, y + R() * h * .9, .1, .05, 'rgba(120,105,85,.18)'); };
    const glass = (x, y, w, h, panes = 2, rowsN = 3, frame = '#f3f1ea') => {
      box(x, y, w, h, frame, '#000');
      const cw = w / panes, ch = h / rowsN;
      for (let a = 0; a < panes; a++) for (let b = 0; b < rowsN; b++) {
        const px = x + a * cw + .045, py = y + b * ch + .035, pw = cw - .09, ph = ch - .07;
        const gr = g.createLinearGradient(0, Y - (py + ph) * sy, 0, Y - py * sy); gr.addColorStop(0, '#56666c'); gr.addColorStop(1, '#262c2e');
        box(px, py, pw, ph, gr, '#0ff');
        if (bay % 2 && b > 0) box(px, py, pw, ph, 'rgba(240,234,220,.55)');       // cortinas
      }
    };
    if (row === ROWS.door) {
      stone(-1.5, 0, 3, .55); stone(-1.2, 0, 2.4, 3.2);
      const cols = ['#24483a', '#5a2a22', '#2b3b4d', '#3b332b'], X0 = X + 1.5 * sx;
      for (const [r, col, mk] of [[.93, cols[bay], '#000']]) for (const [q, f] of [[g, col], [k, mk]]) {
        q.fillStyle = f; q.beginPath(); q.moveTo(X0 - r * sx, Y); q.lineTo(X0 - r * sx, Y - 2.35 * sy);
        q.quadraticCurveTo(X0 - r * sx, Y - 2.95 * sy, X0, Y - 2.95 * sy); q.quadraticCurveTo(X0 + r * sx, Y - 2.95 * sy, X0 + r * sx, Y - 2.35 * sy); q.lineTo(X0 + r * sx, Y); q.fill();
      }
      for (const s of [-1, 1]) for (const y of [.15, 1.25]) { box(s < 0 ? -.82 : .1, y, .72, .95, 'rgba(255,255,255,.09)'); box(s < 0 ? -.76 : .16, y + .06, .6, .83, 'rgba(0,0,0,.16)'); }
      box(-.01, 0, .02, 2.3, 'rgba(0,0,0,.5)'); glass(-.72, 2.36, 1.44, .36, 4, 1, cols[bay]);
    }
    if (row === ROWS.shop) {
      stone(-1.5, 0, 3, 3.3);
      const fr = ['#1d1c1a', '#2c4035', '#4a2c20', '#2a2f38'][bay];
      box(-1.22, 0, 2.44, 2.95, fr, '#000');
      const gr = g.createLinearGradient(0, Y - 2.8 * sy, 0, Y); gr.addColorStop(0, '#8d7a58'); gr.addColorStop(.55, '#51483a'); gr.addColorStop(1, '#24211d');
      box(-1.12, .38, 1.28, 2.05, gr, '#0f0'); box(.26, .06, .86, 2.37, gr, '#0f0'); box(-1.12, 2.5, 2.24, .36, '#4d4436', '#0f0');
      // cada montra com o seu ofício: bustos de alfaiate, frascos de farmácia, chapéus, livros
      const at = (x, y) => [X + (1.5 + x) * sx, Y - y * sy], el = (x, y, a, b, c) => { const [u, v] = at(x, y); g.fillStyle = c; g.beginPath(); g.ellipse(u, v, a * sx, b * sy, 0, 0, 7); g.fill(); };
      box(-1.1, .38, 1.24, .1, '#3a2c1e'); for (const y of bay === 1 || bay === 3 ? [.98, 1.5] : [1.62]) { box(-1.1, y, 1.24, .035, '#5b452d'); box(-1.1, y - .05, 1.24, .05, 'rgba(0,0,0,.4)'); }
      if (bay === 0) for (const [x, c] of [[-.84, '#7d6a50'], [-.4, '#39434a'], [-.02, '#6d3530']]) { box(x - .015, .48, .03, .3, '#241c14'); el(x, 1.02, .15, .27, c); el(x, 1.2, .17, .1, c); el(x, 1.34, .045, .07, '#a08a66'); el(x + .06, 1, .05, .24, 'rgba(0,0,0,.28)'); }
      if (bay === 1) for (const y of [.48, 1.02, 1.54]) for (let i = 0; i < 8; i++) { const x = -1.02 + i * .145 + R() * .02, h = .18 + R() * .16, c = pick(['#5d6b46', '#6b4426', '#b9b09a', '#3c5058', '#8a7a4a'], R()); box(x - .038, y, .076, h, c); box(x - .015, y + h, .03, .06, c); box(x - .034, y + h * .25, .068, h * .36, '#cfc5a8'); }
      if (bay === 2) { for (const [x, y, c] of [[-.82, .5, '#2c2a28'], [-.36, .5, '#6b5a44'], [.02, .5, '#3b4640'], [-.6, 1.66, '#594133'], [-.14, 1.66, '#23262a']]) { box(x - .012, y, .024, .28, '#7a6240'); el(x, y + .29, .17, .035, c); el(x, y + .36, .1, .085, c); el(x, y + .33, .1, .018, '#15120e'); } }
      if (bay === 3) for (const y of [.48, 1.02, 1.54]) { let x = -1.06; while (x < .06) { const w = .035 + R() * .04, h = .24 + R() * .14, c = pick(['#5c2b24', '#2e3f38', '#7b6a4a', '#33404c', '#8f8468', '#43301f'], R()); if (R() < .86) { box(x, y, w * .9, h, c); box(x, y + h * .72, w * .9, .012, 'rgba(210,180,110,.7)'); } x += w; } }
      // vidro sujo, fita em cruz e um aviso colado
      for (let i = 0; i < 9; i++) box(-1.12 + R() * 1.1, .38, .03 + R() * .12, .3 + R() * 1.7, 'rgba(150,140,115,.05)');
      box(.42, 1.35, .36, .46, '#c9c0a4'); box(.47, 1.68, .26, .05, '#7d2a20'); for (let i = 0; i < 4; i++) box(.47, 1.57 - i * .055, .2 + R() * .07, .02, '#55503f');
      box(-1.22, 2.42, 2.44, .07, 'rgba(0,0,0,.35)');
    }
    if (row === ROWS.balcony) { stone(-.82, 0, 1.64, 2.98); glass(-.62, .03, 1.24, 2.74, 2, 4); }
    if (row === ROWS.sill || row === ROWS.tile) { stone(-.82, .72, 1.64, 2.26); glass(-.62, .92, 1.24, 1.86, 2, 3); }
    if (row === ROWS.attic) { stone(-.75, .72, 1.5, 1.72); glass(-.57, .9, 1.14, 1.36, 2, 2); }
    if (row === ROWS.noble) { stone(-.9, 0, 1.8, 3.1); glass(-.64, .05, 1.28, 2.7, 2, 4, '#4f6b57'); }
    if (row !== ROWS.plain && row !== ROWS.tile && row !== ROWS.shop) {      // escorridos sob os peitoris
      for (let i = 0; i < 5; i++) box(-.9 + R() * 1.8, 0, .04 + R() * .08, .3 + R() * .5, 'rgba(80,65,50,.06)');
    }
  }
  return [texture(c, { repeat: true }), texture(m, { srgb: false, repeat: true })];
}

export const night = { value: 0 };

function wallMaterial() {
  const [map, aux] = wallTextures();
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .92 });
  mat.onBeforeCompile = s => {
    s.uniforms.aux = { value: aux }; s.uniforms.night = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D aux;uniform float night;varying vec3 vW;float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
      .replace('#include <color_fragment>', 'vec4 ax=texture2D(aux,vMapUv);diffuseColor.rgb*=mix(vec3(1.),vColor.rgb,ax.r);diffuseColor.rgb*=mix(.8,1.,smoothstep(0.,1.,h21(floor(vW.xz*.13))*.6+.4));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,ax.b);')
      .replace('#include <emissivemap_fragment>', `float on=ax.b>.5?step(.62,h21(vec2(floor(vMapUv.x*4.)+floor(vW.x*.05)*7.,floor(vMapUv.y*8.)+floor(vW.z*.05)*3.))):1.;
        totalEmissiveRadiance+=ax.g*on*night*vec3(1.,.67,.32)*mix(.95,.55,ax.b)*(.5+diffuseColor.rgb*2.5);`);
  };
  return mat;
}

function roofTexture() {
  const [c, g] = canvas(256), R = rng(3);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const gr = g.createLinearGradient(x * 32, 0, x * 32 + 32, 0), v = 205 + R() * 50;
    gr.addColorStop(0, '#6d6d6d'); gr.addColorStop(.35, `rgb(${v},${v},${v})`); gr.addColorStop(.7, '#b5b5b5'); gr.addColorStop(1, '#5a5a5a');
    g.fillStyle = gr; g.fillRect(x * 32, y * 32, 32, 32); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x * 32, y * 32, 32, 4);
  }
  return texture(c, { repeat: true });
}

function railTexture() {
  const [c, g] = canvas(512, 256);
  g.strokeStyle = g.fillStyle = '#1c211f'; g.lineWidth = 7;
  for (let i = 0; i <= 14; i++) { const x = 6 + i * 500 / 14; g.fillRect(x - 3.5, 0, 7, 256); }
  g.fillRect(0, 0, 512, 16); g.fillRect(0, 48, 512, 9); g.fillRect(0, 236, 512, 14);
  g.lineWidth = 6; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(42 + i * 71.4, 146, 26, 0, 7); g.stroke(); }
  return texture(c);
}

// ---------- módulos 3D (vão normalizado: 3,0 × 3,6 m; +z = rua) ----------
function modules() {
  const frame = (w, y0, y1, t, d) => [boxAt(-w / 2 - t / 2, (y0 + y1) / 2, d / 2, t, y1 - y0, d), boxAt(w / 2 + t / 2, (y0 + y1) / 2, d / 2, t, y1 - y0, d), boxAt(0, y1 + t / 2, d / 2, w + 2 * t, t, d)];
  const plane = (w, h) => new THREE.PlaneGeometry(w, h);
  const arch = (w, spring, top, t, d) => {
    const s = new THREE.Shape(), o = w / 2 + t, H = top + t;
    s.moveTo(-o, 0); s.lineTo(-w / 2, 0); s.lineTo(-w / 2, spring); s.quadraticCurveTo(-w / 2, top, 0, top); s.quadraticCurveTo(w / 2, top, w / 2, spring); s.lineTo(w / 2, 0);
    s.lineTo(o, 0); s.lineTo(o, spring); s.quadraticCurveTo(o, H, 0, H); s.quadraticCurveTo(-o, H, -o, spring); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 });
  };
  return {
    balcony: merge([...frame(1.24, 0, 2.77, .17, .11), boxAt(0, 3.03, .13, 1.85, .12, .26), boxAt(0, -.07, .27, 1.98, .14, .54), boxAt(-.7, -.24, .16, .16, .22, .3), boxAt(.7, -.24, .16, .16, .22, .3)]),
    sill: merge([...frame(1.24, .9, 2.78, .17, .11), boxAt(0, 3.03, .12, 1.8, .1, .22), boxAt(0, .83, .12, 1.72, .13, .24)]),
    attic: merge([...frame(1.14, .88, 2.26, .16, .1), boxAt(0, .81, .11, 1.56, .12, .22)]),
    door: merge([arch(1.86, 2.35, 2.95, .24, .16), boxAt(0, 3.08, .12, .3, .42, .24)]),
    shop: merge([...frame(2.44, 0, 2.95, .2, .14), boxAt(-1.35, .28, .1, .34, .56, .22), boxAt(1.35, .28, .1, .34, .56, .22)]),
    noble: merge([...frame(1.28, 0, 2.77, .2, .16), boxAt(0, 3.1, .2, 2, .16, .4), boxAt(0, -.07, .27, 2, .16, .54)]),
    rail: merge([plane(1.9, .98).translate(0, .49, .5), plane(.5, .98).rotateY(-Math.PI / 2).translate(-.95, .49, .25), plane(.5, .98).rotateY(Math.PI / 2).translate(.95, .49, .25)]),
    awning: merge([plane(2.5, 1.35).rotateX(-1.02).translate(0, 2.88, .62), plane(2.5, .24).translate(0, 2.41, 1.18)]),
    dormer: merge([boxAt(0, .7, -1.1, 1.35, 1.5, 2.2), boxAt(0, 1.52, -1, 1.65, .12, 2.5)]),
  };
}
/** arco de galeria do Terreiro do Paço, 4,4 × 6,8 m */
function arcadeBay() {
  const s = new THREE.Shape([[-2.2, 0], [2.2, 0], [2.2, 6.8], [-2.2, 6.8]].map(p => new THREE.Vector2(...p)));
  s.curves = []; s.moveTo(-2.2, 0); s.lineTo(-1.6, 0); s.lineTo(-1.6, 4.1); s.absarc(0, 4.1, 1.6, Math.PI, 0, true); s.lineTo(1.6, 0); s.lineTo(2.2, 0); s.lineTo(2.2, 6.8); s.lineTo(-2.2, 6.8); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: .95, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -.95);
  return merge([g, boxAt(-1.9, 4.05, 0, .66, .22, .18), boxAt(1.9, 4.05, 0, .66, .22, .18), boxAt(-1.9, .3, 0, .72, .6, .2), boxAt(1.9, .3, 0, .72, .6, .2), boxAt(0, 6.0, .02, .42, .8, .22), boxAt(0, 6.65, .08, 4.4, .3, .4)]);
}

const ARCADES = [[-69, 332.6, -32.3, 455.8], [113.3, 272.3, 152, 398], [26.9, 285, 79.6, 268.8], [-53.6, 308.5, 3, 291.2], [98, 262, 113, 257.5]];
const isArcade = (a, b, c, d) => {
  const mx = (a + c) / 2, mz = (b + d) / 2, L = Math.hypot(c - a, d - b);
  return L > 3.8 && ARCADES.some(([x0, z0, x1, z1]) => {
    const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, s = (mx - x0) * ux + (mz - z0) * uz;
    return s > -2 && s < l + 2 && Math.abs((mx - x0) * uz - (mz - z0) * ux) < 3.2 && Math.abs((c - a) * uz - (d - b) * ux) / L < .12;
  });
};
const PLACE = (x, z) => (Math.abs(x + 28) < 4 && Math.abs(z - 285) < 4) || x > -110 && x < 270 && z > 250 && z < 500 && z - 300 > (x - 10) * -.31 - 22;

export function buildCity(data, scene) {
  const wallMat = wallMaterial(), roofMat = new THREE.MeshStandardMaterial({ map: roofTexture(), vertexColors: true, roughness: .95, side: THREE.DoubleSide });
  const trimMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: STONE, roughness: .85 });
  const railMat = new THREE.MeshStandardMaterial({ map: railTexture(), alphaTest: .4, side: THREE.DoubleSide, roughness: .6 });
  const awnMat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, side: THREE.DoubleSide });
  const dormMat = new THREE.MeshStandardMaterial({ color: '#d9cbb4', roughness: .95 });
  const M = modules(), ARC = arcadeBay(), chunks = new Map(), colliders = [], arcInst = [], dorm = [], wallLamps = [];
  const MATS = { balcony: stoneMat, sill: stoneMat, attic: stoneMat, door: stoneMat, shop: stoneMat, noble: stoneMat, rail: railMat, awning: awnMat };
  const shopsBy = new Map();
  for (const [b, w, s, n, k] of data.shops) { const id = b + ':' + w; (shopsBy.get(id) || shopsBy.set(id, []).get(id)).push([s, n, k]); }

  const chunk = (x, z) => {
    const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK), id = i + ',' + j;
    if (!chunks.has(id)) chunks.set(id, { cx: (i + .5) * CHUNK, cz: (j + .5) * CHUNK, wall: new Batch(), roof: new Batch(), trim: new Batch(), mods: {}, signs: [], detail: null });
    return chunks.get(id);
  };
  const O = new THREE.Object3D(), mat4 = (x, y, z, ry, sx, sy, sz = 1) => { O.position.set(x, y, z); O.rotation.set(0, ry, 0); O.scale.set(sx, sy, sz); O.updateMatrix(); return O.matrix.clone(); };
  const rowV = r => [1 - (r + 1) / 8 + .003, 1 - r / 8 - .003];

  data.buildings.forEach((b, bi) => {
    if (b.id === 1387011082) return; // a planta do Elevador de Santa Justa: a torre está em landmarks.js
    const r0 = hash(b.id), r1 = hash(b.id + 11), r2 = hash(b.id + 23), P = b.p, ch = chunk(P[0], P[1]);
    let cx = 0, cz = 0; for (let i = 0; i < P.length; i += 2) { cx += P[i]; cz += P[i + 1]; } cx /= P.length / 2; cz /= P.length / 2;
    const royal = PLACE(cx, cz) && (b.f.length === 3 || b.f.length === 7 || b.w.some(w => w[4] === 0 && isArcade(w[0], w[1], w[2], w[3]))), tower = royal && b.f.length === 7;
    const floors = tower ? [6.8, 5.4, 4.6, 3.4] : royal ? [6.8, 5.2, 4.2] : b.f, nf = floors.length, H = floors.reduce((a, v) => a + v, 0), y0 = b.y, top = y0 + H;
    const church = b.k === 'church' || b.k === 'cathedral', tiled = b.core && !royal && r2 < .12;
    const col = royal ? YELLOW : b.k === 'theatre' ? new THREE.Color('#f3e3cf') : new THREE.Color(pick(PAINT, r0)).multiplyScalar(.94 + r1 * .1);
    const plinth = b.core ? STONE : col;

    b.w.forEach((w, wi) => {
      const [ax, az, bx, bz, type, from] = w, L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, nx = dz, nz = -dx, ry = Math.atan2(nx, nz);
      const at = (s, y, o = 0) => [bx - dx * s + nx * o, y, bz - dz * s + nz * o];           // s medido da esquerda, visto da rua
      const face = (s0, s1, ya, yb, o, c, uv) => ch.wall.quad(at(s0, ya, o), at(s1, ya, o), at(s1, yb, o), at(s0, yb, o), c, uv);
      const plain = (ya, yb, c = col) => face(0, L, ya, yb, 0, c, [0, 1 - 1 / 8 + .01, L / 12, 1 - .01]);
      if (type === 2) { plain(y0 + (from ?? 0), top, new THREE.Color('#d8cdbb')); return; }
      const arcade = royal && type === 0 && isArcade(ax, az, bx, bz);
      if (!arcade) colliders.push([ax, az, bx, bz]);
      if (type === 1 || L < 1.7 || church) {
        const c = type === 1 ? new THREE.Color('#e3dccd').lerp(col, .35) : col;
        plain(y0 - 7, y0, plinth);
        const n = Math.floor(L / 3);
        if (type === 1 && n > 0) { let y = y0; for (const h of floors) { const v = rowV(ROWS.attic); face(0, L, y, y + h, 0, c, [r0, v[0], r0 + n / 4, v[1]]); y += h; } }
        else plain(y0, top, c);
        if (type === 1) return;
      } else if (!arcade || true) {
        const n = Math.max(1, Math.round(L / (arcade ? 4.4 : royal ? 4.2 : b.core ? 3.05 : 3.3))), bw = L / n, u0 = Math.floor(r1 * 4) / 4;
        const list = shopsBy.get(bi + ':' + wi) || [], shopAt = new Map();
        for (const [s, name, kind] of list) { let i = Math.min(n - 1, Math.max(0, Math.floor((L - s) / bw))); for (let t = 0; t < n && shopAt.has(i); t++) i = (i + 1) % n; if (!shopAt.has(i)) shopAt.set(i, [name, kind]); }
        plain(y0 - 7, y0, plinth);
        let y = y0;
        floors.forEach((fh, f) => {
          if (f === 0 && arcade) {
            for (let i = 0; i < n; i++) { const [x, , z] = at((i + .5) * bw, 0); arcInst.push(mat4(x, y0, z, ry, bw / 4.4, 1)); }
            for (let i = 0; i <= n; i++) { const e = i === 0 ? .3 : i === n ? -.3 : 0, a = at(i * bw + e - .6, 0, .1), c = at(i * bw + e + .6, 0, .1), d = at(i * bw + e + .6, 0, -.95), q = at(i * bw + e - .6, 0, -.95); for (const [m, o] of [[a, c], [c, d], [d, q], [q, a]]) colliders.push([m[0], m[2], o[0], o[2]]); }
            const D = -5.6, v = rowV(ROWS.door); face(0, L, y0, y0 + 5.2, D, col, [0, v[0], n / 4, v[1]]); face(0, L, y0 + 5.2, y0 + 6.9, D, col, [0, .89, n / 4, .99]);
            const cq = [at(0, y0 + 6.5, D), at(L, y0 + 6.5, D), at(L, y0 + 6.5, 0), at(0, y0 + 6.5, 0)]; ch.trim.quad(...cq, new THREE.Color('#efe6d2'));
            const p = at(0, 0, D), q = at(L, 0, D); colliders.push([p[0], p[2], q[0], q[2]]);
            for (const s of [0, L]) { const a = at(s, 0, -1), c = at(s, 0, D); ch.wall.quad([a[0], y0, a[2]], [c[0], y0, c[2]], [c[0], y0 + 6.8, c[2]], [a[0], y0 + 6.8, a[2]], col, [0, .89, .4, .99]); ch.wall.quad([c[0], y0, c[2]], [a[0], y0, a[2]], [a[0], y0 + 6.8, a[2]], [c[0], y0 + 6.8, c[2]], col, [0, .89, .4, .99]); }
            for (let i = 0; i < n; i += 3) wallLamps.push([...at((i + .5) * bw, y0 + 5.2, -2.8), 0]);
            y += fh; return;
          }
          let kind = f === 0 ? null : royal ? (f === 1 ? 'noble' : 'sill') : f === nf - 1 && nf > 3 ? 'attic' : f === 1 ? 'balcony' : f === 2 && r1 > .55 ? 'balcony' : 'sill';
          if (!b.core && f > 0) kind = f === nf - 1 && nf > 2 ? 'attic' : r1 > .6 ? 'balcony' : 'sill';
          if (f === 0) {
            for (let i = 0; i < n; i++) {
              const sh = shopAt.get(i), k = sh || (b.core && !royal && hash(b.id + i * 31 + wi) < .42) ? 'shop' : 'door', v = rowV(ROWS[k]), u = Math.floor(hash(b.id + i * 7) * 4) / 4;
              face(i * bw, (i + 1) * bw, y, y + fh, 0, col, [u, v[0], u + .25, v[1]]);
              const [x, , z] = at((i + .5) * bw, 0); (ch.mods[k] ||= []).push(mat4(x, y, z, ry, bw / 3, fh / 3.6));
              if (sh) { ch.signs.push([sh[0], sh[1], x + nx * .1, y + fh * .885, z + nz * .1, ry, Math.min(bw * .92, 3.2), fh * .115, hash(b.id + i)]); if (hash(b.id + i * 3) < .3) { (ch.mods.awning ||= []).push(mat4(x, y, z, ry, bw / 3, fh / 3.6)); } }
            }
          } else {
            const v = rowV(tiled && kind !== 'attic' ? (kind === 'balcony' ? ROWS.tile : ROWS.tile) : ROWS[kind]); if (tiled && kind === 'balcony') kind = 'sill';
            face(0, L, y, y + fh, 0, col, [u0, v[0], u0 + n / 4, v[1]]);
            for (let i = 0; i < n; i++) {
              const [x, , z] = at((i + .5) * bw, 0), m = mat4(x, y, z, ry, bw / 3, fh / 3.6);
              (ch.mods[kind] ||= []).push(m); if (kind === 'balcony' || kind === 'noble') (ch.mods.rail ||= []).push(m);
            }
          }
          y += fh;
        });
        if (b.core && !royal) for (let i = 1; i < n; i += 7) wallLamps.push([...at(i * bw, y0 + 4.1, .75), ry]);
        // trapeiras
        if (b.core && !royal && n > 1 && r2 > .25) for (let i = 0; i < n; i += 2) { const [x, , z] = at((i + .5) * bw, 0, -.9); dorm.push(mat4(x, top - .1, z, ry, 1, 1)); }
      }
      // cantaria contínua: cimalha, friso do piso térreo e cunhais
      const m = at(L / 2, 0), tr = ch.trim, rx = nz, rz = -nx, B = (s, y, o, W, h, d, c = STONE) => { const p = at(s, y, o); tr.box(p[0], p[1], p[2], rx, rz, W, h, d, c); };
      B(L / 2, top - .12, .2, L + .5, .24, .62); B(L / 2, top - .38, .08, L + .2, .3, .3);
      if (b.core || royal) B(L / 2, y0 + floors[0] - (arcade ? .1 : .06), .06, L, .2, .2);
      if (b.core && L > 4 && type === 0) for (const s of [.22, L - .22]) B(s, (arcade ? y0 + 6.8 + top : y0 + top) / 2, .02, .44, arcade ? H - 6.8 : H, .12);
      if (royal) { B(L / 2, top + .55, -.05, L, .14, .34); for (let s = .4; s < L; s += .55) B(s, top + .25, -.05, .16, .5, .18); }
    });

    // telhado: duas/quatro águas quando a planta é quase convexa; terraço nos restantes casos
    const pts = []; for (let i = 0; i < P.length; i += 2) pts.push(new THREE.Vector2(P[i], P[i + 1]));
    const hull = convexArea(pts), A = Math.abs(THREE.ShapeUtils.area(pts)), rc = new THREE.Color().setRGB(b.r[0] / 255, b.r[1] / 255, b.r[2] / 255, THREE.SRGBColorSpace).multiplyScalar(1.7);
    if (b.s) {
      for (const rings of b.s) {
        const vs = rings.map(r => { const o = []; for (let i = 0; i < r.length; i += 3) o.push([r[i], top + .02 + r[i + 2], r[i + 1]]); return o; }), flat = vs.flat(), two = vs.map(r => r.map(v => new THREE.Vector2(v[0], v[2])));
        for (const f of THREE.ShapeUtils.triangulateShape(two[0], two.slice(1))) {
          const [p, r, q] = f.map(i => flat[i]), ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
          let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1, sg = n[1] < 0 ? -1 : 1; n = n.map(v => v / l * sg); const o = ch.roof.p.length / 3, h = Math.hypot(n[0], n[2]);
          for (const v of sg > 0 ? [p, q, r] : [p, r, q]) { ch.roof.p.push(...v); ch.roof.n.push(...n); ch.roof.c.push(rc.r, rc.g, rc.b); ch.roof.u.push(...(h > .05 ? [(v[0] * n[2] - v[2] * n[0]) / h / 2, (v[1] - top) / h / 2] : [v[0] / 2, v[2] / 2])); }
          ch.roof.i.push(o, o + 1, o + 2);
        }
      }
    } else if (!b.h && A / hull > .9) {
      let best = 0, ax = 1, az = 0; for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length], d = pts[i].distanceTo(q); if (d > best) { best = d; ax = (q.x - pts[i].x) / d; az = (q.y - pts[i].y) / d; } }
      let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9; for (const p of pts) { const s = p.x * ax + p.y * az, t = -p.x * az + p.y * ax; a0 = Math.min(a0, s); a1 = Math.max(a1, s); c0 = Math.min(c0, t); c1 = Math.max(c1, t); }
      const hw = (c1 - c0) / 2, mid = (c0 + c1) / 2, rise = Math.min(hw * (tower ? .9 : .62), tower ? 9 : 4.6), i0 = Math.min(a0 + hw, (a0 + a1) / 2), i1 = Math.max(a1 - hw, (a0 + a1) / 2);
      const R = p => { const s = Math.min(i1, Math.max(i0, p.x * ax + p.y * az)); return [s * ax - mid * az, top + rise, s * az + mid * ax]; };
      for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], l = p.distanceTo(q); ch.roof.quad([q.x, top, q.y], [p.x, top, p.y], R(p), R(q), rc, [0, 0, l / 2, hw / 2]); }
    } else {
      const holes = (b.h || []).map(h => { const o = []; for (let i = 0; i < h.length; i += 2) o.push(new THREE.Vector2(h[i], h[i + 1])); return o; });
      const all = [pts, ...holes].flat(), y = top + .02, o = ch.roof.p.length / 3;
      for (const p of all) { ch.roof.p.push(p.x, y, p.y); ch.roof.n.push(0, 1, 0); ch.roof.u.push(p.x / 2, p.y / 2); ch.roof.c.push(rc.r, rc.g, rc.b); }
      for (const f of THREE.ShapeUtils.triangulateShape(pts, holes)) ch.roof.i.push(o + f[0], o + f[2], o + f[1]);
    }
  });

  const inst = (geo, mat, list, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); return m; };
  for (const c of chunks.values()) for (const [k, m] of [['wall', wallMat], ['roof', roofMat], ['trim', trimMat]]) { if (!c[k].empty) scene.add(c[k].mesh(m)); c[k] = null; }
  if (arcInst.length) scene.add(inst(ARC, new THREE.MeshStandardMaterial({ color: '#e2d6bd', roughness: .85 }), arcInst));
  if (dorm.length) scene.add(inst(M.dormer, dormMat, dorm));

  // detalhe próximo, criado quando o visitante se aproxima
  const AWN = ['#a3322b', '#2c5a47', '#e9e0c9', '#28425e'];
  function detail(c) {
    const g = new THREE.Group();
    for (const [k, l] of Object.entries(c.mods)) { const m = inst(M[k], MATS[k], l, k !== 'sill' && k !== 'attic'); if (k === 'awning') l.forEach((_, i) => m.setColorAt(i, new THREE.Color(AWN[i % 4]))); g.add(m); }
    if (c.signs.length) g.add(signs(c.signs));
    return g;
  }
  let last = '';
  function update(x, z, radius) {
    const key = Math.round(x / 8) + ',' + Math.round(z / 8) + ',' + radius; if (key === last) return; last = key;
    for (const c of chunks.values()) {
      const d = Math.hypot(Math.max(0, Math.abs(c.cx - x) - CHUNK / 2), Math.max(0, Math.abs(c.cz - z) - CHUNK / 2));
      if (d < radius) { if (!c.detail) scene.add(c.detail = detail(c)); c.detail.visible = true; }
      else if (c.detail) { c.detail.visible = false; if (d > radius * 3) { scene.remove(c.detail); c.detail.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); c.detail = null; } }
    }
  }
  return { update, colliders, wallLamps };
}

/** Tabuletas com os nomes reais do comércio registado no OpenStreetMap. */
function signs(list) {
  const cw = 512, chh = 64, per = Math.min(32, list.length), cols = Math.ceil(list.length / per), [c, g] = canvas(cw * cols, chh * per), B = new Batch(), W = new THREE.Color(1, 1, 1);
  const BG = [['#1f2a26', '#f1e3bd'], ['#7a231c', '#fff2dc'], ['#efe7d4', '#2a2521'], ['#23344a', '#f5efe0'], ['#141414', '#f4f1ea'], ['#c79a3c', '#231a0c']];
  list.forEach(([name, , x, y, z, ry, w, h, r], i) => {
    const X = Math.floor(i / per) * cw, Y = (i % per) * chh, [bg, fg] = pick(BG, r);
    g.fillStyle = bg; g.fillRect(X, Y, cw, chh); g.strokeStyle = fg; g.globalAlpha = .5; g.lineWidth = 2; g.strokeRect(X + 5, Y + 5, cw - 10, chh - 10); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const f = pick(['600 34px Figtree, sans-serif', '34px Marcellus, serif', 'italic 34px Georgia, serif'], r * 7 % 1); g.font = f; g.fillText(name, X + cw / 2, Y + chh / 2 + 2, cw - 36);
    const rx = Math.cos(ry), rz = -Math.sin(ry), nx = Math.sin(ry), nz = Math.cos(ry), P = (s, v) => [x + rx * s * w / 2 + nx * .1, y + v * h / 2, z + rz * s * w / 2 + nz * .1];
    B.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), W, [X / c.width, 1 - (Y + chh) / c.height, (X + cw) / c.width, 1 - Y / c.height]);
  });
  const t = texture(c), m = B.mesh(new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .06 + night.value * .6, roughness: .6 }), false);
  m.userData.sign = true; return m;
}

function convexArea(pts) {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y), half = q => { const h = []; for (const v of q) { while (h.length > 1 && (h.at(-1).x - h.at(-2).x) * (v.y - h.at(-2).y) - (h.at(-1).y - h.at(-2).y) * (v.x - h.at(-2).x) <= 0) h.pop(); h.push(v); } h.pop(); return h; };
  return Math.abs(THREE.ShapeUtils.area([...half(p), ...half(p.reverse())])) || 1;
}
