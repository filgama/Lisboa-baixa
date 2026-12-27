// Módulos arquitetónicos pombalinos: texturas de paramento, cantarias, sacadas, arcadas e telhados.
// A volumetria vem dos dados; o desenho das fachadas é gerado a partir da tipologia, não de levantamento.
import * as THREE from 'three';
import { rng, hash, pick, canvas, texture, Batch, merge, boxAt } from './util.js';
import { HOLES, ashlar, glassMaterial, openings } from './vaos.js';
import { weather } from './decay.js';
import { Field } from './field.js';

export const CHUNK = 60;
const ROWS = { plain: 0, door: 1, shop: 2, balcony: 3, sill: 4, attic: 5, tile: 6, noble: 7 };
// rebocos vistos nas fotografias da Rua Augusta, da Prata e dos Fanqueiros: cremes e beges dominam, a cor forte é a exceção
const PAINT = ['#d8cdb4', '#d3c7ad', '#ddd5c2', '#d6c49a', '#d9bd7c', '#cfa04e', '#cdbfa4', '#d9b9a0', '#cc9379', '#c4c9ae', '#b3c1c1', '#dcd8cc', '#c8bda6', '#d9cda9'];
const STONE = new THREE.Color('#bfb4a0'), YELLOW = new THREE.Color('#d59b2c');

// ---------- textura única: 4 vãos na horizontal, 8 tipos de piso na vertical ----------
function wallTextures() {
  const W = 2048, RH = 512, [c, g] = canvas(W, RH * 8), [m, k] = canvas(W, RH * 8), R = rng(7);
  const sx = W / 4 / 3, sy = RH / 3.6;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, RH * 8);
  k.fillStyle = '#f00'; k.fillRect(0, 0, W, RH * 8);           // R = recebe cor, G = luz à noite, B = vidro
  for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(${R() < .5 ? '90,75,60' : '255,255,255'},${R() * .05})`; const s = 4 + R() * 70; g.fillRect(R() * W, R() * RH * 8, s, s * (.4 + R())); }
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
      for (const [a, c] of [[.0, '#2f5a92'], [.045, '#e9eef0'], [.1, '#2f5a92'], [.13, '#e9eef0']]) { const e = .17 - a; box(-.82 - e, .72 - e, 1.64 + 2 * e, 2.26 + 2 * e, c); box(-.98 - e, 2.62 - e * .4, 1.96 + 2 * e, .36 + e * 1.4, c); box(-.98 - e, .72 - e, 1.96 + 2 * e, .3 + e * 1.4, c); }
    }
    const stone = (x, y, w, h) => { box(x, y, w, h, '#cdc4b1', '#000'); for (let i = 0; i < 12; i++) box(x + R() * w * .9, y + R() * h * .9, .1, .05, 'rgba(120,105,85,.18)'); };
    // rés do chão todo em cantaria: fiadas com juntas desencontradas
    const ashlar = () => { stone(-1.5, 0, 3, 3.6); for (let c = 0; c < 8; c++) { const y = c * .45; for (let j = 0; j < 3; j++) box(-1.5 + (j + (c % 2) * .5) * 1, y, 1, .45, `rgba(${R() < .5 ? '70,58,42' : '255,250,235'},${R() * .13})`); box(-1.5, y, 3, .014, '#857b69'); box(-1.5, y + .014, 3, .012, '#dad1bf'); for (let j = 0; j < 4; j++) { const x = -1.5 + j + (c % 2) * .5; if (x < 1.49) { box(x, y, .014, .45, '#857b69'); box(x + .014, y, .01, .45, '#dad1bf'); } } } };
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
      ashlar(); stone(-1.03, 0, 2.06, 3.2);
      const cols = ['#24483a', '#5a2a22', '#2b3b4d', '#3b332b'], X0 = X + 1.5 * sx;
      for (const [r, col, mk] of [[.8, cols[bay], '#000']]) for (const [q, f] of [[g, col], [k, mk]]) {
        q.fillStyle = f; q.beginPath(); q.moveTo(X0 - r * sx, Y); q.lineTo(X0 - r * sx, Y - 2.58 * sy);
        q.quadraticCurveTo(X0 - r * sx, Y - 2.95 * sy, X0, Y - 2.95 * sy); q.quadraticCurveTo(X0 + r * sx, Y - 2.95 * sy, X0 + r * sx, Y - 2.58 * sy); q.lineTo(X0 + r * sx, Y); q.fill();
      }
      for (const s of [-1, 1]) for (const y of [.15, 1.25]) { box(s < 0 ? -.7 : .1, y, .6, .85, 'rgba(255,255,255,.09)'); box(s < 0 ? -.64 : .16, y + .06, .48, .73, 'rgba(0,0,0,.16)'); }
      box(-.01, 0, .02, 2.3, 'rgba(0,0,0,.5)'); glass(-.76, 2.28, 1.52, .4, 4, 1, cols[bay]);
    }
    if (row === ROWS.shop) {
      ashlar(); stone(-1.44, 0, 2.88, 3.15);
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
    if (row === ROWS.attic) { stone(-.78, .68, 1.56, 1.98); glass(-.6, .84, 1.2, 1.6, 2, 3); }
    if (row === ROWS.noble) { stone(-.9, 0, 1.8, 3.1); glass(-.64, .05, 1.28, 2.7, 2, 4); }
    if (row !== ROWS.plain && row !== ROWS.tile && row !== ROWS.shop) {      // escorridos sob os peitoris
      for (let i = 0; i < 5; i++) box(-.9 + R() * 1.8, 0, .04 + R() * .08, .3 + R() * .5, 'rgba(80,65,50,.06)');
    }
  }
  return [texture(c, { repeat: true }), texture(m, { srgb: false, repeat: true })];
}

export const night = { value: 0 };

const glf = v => (Math.round(v * 1e4) / 1e4).toFixed(4);
/** `cut`: perto do jogador a parede tem buracos verdadeiros, e os módulos de vaos.js enchem-nos */
function wallMaterial([map, aux], cut) {
  const hole = Object.entries(HOLES).map(([k, [w, a, b, sp]]) => sp
    ? `if(r==${ROWS[k]}.){float k=clamp((y-${glf(sp)})/${glf(b - sp)},0.,1.),u=1.-sqrt(1.-k);if(y>${glf(a)}&&y<${glf(b)}&&abs(x)<${glf(w)}*(1.-u*u))discard;}`
    : `if(r==${ROWS[k]}.&&abs(x)<${glf(w)}&&y>${glf(a)}&&y<${glf(b)})discard;`).join('');
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .92 });
  mat.onBeforeCompile = s => {
    s.uniforms.aux = { value: aux }; s.uniforms.night = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D aux;uniform float night;varying vec3 vW;float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
      .replace('#include <common>', '#include <common>\nfloat gPedra=0.;').replace('#include <color_fragment>', `{float r=floor((1.-vMapUv.y)*8.);gPedra=max(step(abs(r-${ROWS.door}.),.1),step(abs(r-${ROWS.shop}.),.1));}` + (cut ? `{float r=floor((1.-vMapUv.y)*8.),y=3.6*(1.-fract((1.-vMapUv.y)*8.)-.024)/.952,x=fract(vMapUv.x*4.)*3.-1.5;${hole}}` : '') + 'vec4 ax=texture2D(aux,vMapUv);diffuseColor.rgb*=mix(vec3(1.),vColor.rgb,ax.r);diffuseColor.rgb*=mix(.8,1.,smoothstep(0.,1.,h21(floor(vW.xz*.13))*.6+.4));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,ax.b);')
      .replace('#include <emissivemap_fragment>', `float on=ax.b>.5?step(.62,h21(vec2(floor(vMapUv.x*4.)+floor(vW.x*.05)*7.,floor(vMapUv.y*8.)+floor(vW.z*.05)*3.))):1.;
        totalEmissiveRadiance+=ax.g*on*night*vec3(1.,.67,.32)*mix(.95,.55,ax.b)*(.5+diffuseColor.rgb*2.5);`);
  };
  mat.userData.furos = true; mat.customProgramCacheKey = () => 'parede' + (cut ? 1 : 0);
  return mat;
}

function roofTexture() {
  // telha de canudo: capa redonda, bica escura entre capas, ponta de cada fiada a fazer sombra na de baixo
  const [c, g] = canvas(1024), R = rng(3), q = 64;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const X = x * q, Y = y * q + (R() - .5) * 6, v = 178 + R() * 72, w = (R() - .5) * 30, t = k => `rgb(${v * k + w},${v * k},${v * k - w})`, gr = g.createLinearGradient(X, 0, X + q, 0);
    gr.addColorStop(0, '#2c2c2c'); gr.addColorStop(.14, t(.5)); gr.addColorStop(.36, t(1.06)); gr.addColorStop(.58, t(.92)); gr.addColorStop(.86, t(.42)); gr.addColorStop(1, '#262626');
    g.fillStyle = gr; g.fillRect(X, Y, q, q + 6); const sh = g.createLinearGradient(0, Y, 0, Y + 16); sh.addColorStop(0, 'rgba(0,0,0,.72)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(X, Y, q, 16);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(X + q * .2, Y + q - 5, q * .5, 3);
    if (R() < .1) { g.fillStyle = 'rgba(70,80,45,.5)'; g.beginPath(); g.ellipse(X + q * .5, Y + q * .6, 20 * R() + 8, 14 * R() + 6, 0, 0, 7); g.fill(); }
  }
  return texture(c, { repeat: true });
}

const awning = () => { const plane = (w, h) => new THREE.PlaneGeometry(w, h); return merge([plane(2.5, 1.35).rotateX(-1.02).translate(0, 2.88, .62), plane(2.5, .24).translate(0, 2.41, 1.18)]); };
// trapeira: faces de reboco com empena; o telhado, a janela e a cantaria vêm à parte
const dormer = () => { const s = new THREE.Shape(); s.moveTo(-.68, -.3); s.lineTo(.68, -.3); s.lineTo(.68, 1.42); s.lineTo(0, 1.95); s.lineTo(-.68, 1.42); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 2.6, bevelEnabled: false }).translate(0, 0, -2.6); };
const dormerRoof = () => { const B = new Batch(), W = new THREE.Color(1, 1, 1), D = new THREE.Color(.45, .45, .45); for (const s of [-1, 1]) { const e = [s * .86, 1.32], t = [0, 2.02], P = (p, y, z) => [p[0], p[1] + y, z], q = [P(e, 0, .16), P(t, 0, .16), P(t, 0, -2.7), P(e, 0, -2.7)]; if (s < 0) q.reverse(); B.quad(...q, W, [0, 0, 1.4, .5]); const f = [P(e, -.09, .16), P(t, -.09, .16), P(t, 0, .16), P(e, 0, .16)]; if (s > 0) f.reverse(); B.quad(...f, D); const k = [P(e, -.09, .16), P(e, 0, .16), P(e, 0, -2.7), P(e, -.09, -2.7)]; if (s < 0) k.reverse(); B.quad(...k, D); } return B.geometry(); };
/** perfis de cantaria corridos ao longo da fachada: [altura, saliência], de baixo para cima */
const CIMALHA = [[-.66, 0], [-.63, .05], [-.52, .06], [-.45, .11], [-.36, .22], [-.32, .235], [-.3, .37], [-.17, .4], [-.1, .49], [-.01, .52], [.02, .5], [.03, 0]];
const CINTA = [[-.13, 0], [-.11, .045], [-.03, .055], [.03, .115], [.075, .125], [.09, 0]];
const TILES = ['#b0664a', '#a05a45', '#b97556', '#8f5a49', '#7d5046', '#b46b4e', '#a87a62', '#c07a58'];
const WOOD = ['#e6e3da', '#e2ddcf', '#e6e3da', '#dfd9c8', '#e6e3da', '#24402f', '#1f3a34', '#4c211b', '#3d4d57', '#6b6f64'], DOORS = ['#24483a', '#5a2a22', '#2b3b4d', '#3b332b', '#1f3326', '#4a3a24'];

/** arco de galeria do Terreiro do Paço, 4,4 × 6 m: pilar de cantaria, imposta, arquivolta moldada, fecho e cinta */
function arcadeBay() {
  const R = 1.62, Y = 3.65, H = 6, s = new THREE.Shape(); s.moveTo(-2.2, 0); s.lineTo(-R, 0); s.lineTo(-R, Y); s.absarc(0, Y, R, Math.PI, 0, true); s.lineTo(R, 0); s.lineTo(2.2, 0); s.lineTo(2.2, H); s.lineTo(-2.2, H); s.closePath();
  const ring = (r0, r1, z, d) => { const q = new THREE.Shape(); q.moveTo(-r1, Y); q.absarc(0, Y, r1, Math.PI, 0, true); q.lineTo(r0, Y); q.absarc(0, Y, r0, 0, Math.PI, false); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1, curveSegments: 20 }).translate(0, 0, z); };
  const P = [new THREE.ExtrudeGeometry(s, { depth: .95, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -.95), ring(R + .01, R + .3, -.02, .07), ring(R + .3, R + .37, -.02, .1)];
  for (const e of [-1, 1]) P.push(boxAt(e * 1.9, Y - .13, 0, .66, .1, .14), boxAt(e * 1.9, Y - .04, 0, .7, .09, .2), boxAt(e * 1.91, .32, 0, .66, .64, .16), boxAt(e * 1.91, .68, 0, .63, .07, .12), boxAt(e * 2.02, (Y + .6) / 2, .02, .36, Y - .9, .06));
  const k = new THREE.Shape([[-.15, 0], [.15, 0], [.21, .56], [-.21, .56]].map(p => new THREE.Vector2(...p))); P.push(new THREE.ExtrudeGeometry(k, { depth: .16, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 1 }).translate(0, Y + R - .06, 0));
  return merge(P);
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


/** pisos medidos de edifícios que o OSM só dá por número de andares: Teatro D. Maria II e Estação do Rossio */
const REAL = { 77473968: [17.6], 696491837: [5.6, 5.4], 96530649: [7, 6, 5.6] };
export function buildCity(data, scene, { worn = 1 } = {}) {
  const art = wallTextures(), wallMat = wallMaterial(art, false), cutMat = wallMaterial(art, true), roofMat = new THREE.MeshStandardMaterial({ map: roofTexture(), vertexColors: true, roughness: .95, side: THREE.DoubleSide });
  const trimMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: STONE, vertexColors: true, roughness: .85 });
  const awnMat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, side: THREE.DoubleSide });
  const dormMat = new THREE.MeshStandardMaterial({ color: '#d9cbb4', roughness: .95 });
  const roofTint = roofMat.clone(); roofTint.color.set('#a4634a'); roofMat.userData.pedra = roofTint.userData.pedra = true; // telha não larga reboco
  const M = openings(), FAR = [openings(1), openings(2)], ARC = arcadeBay(), chunks = new Map(), colliders = [], arcInst = [], dorm = [], wallLamps = [];
  const PART = { stone: stoneMat, wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), iron: new THREE.MeshStandardMaterial({ color: '#23282a', vertexColors: true, roughness: .5, metalness: .55 }), glass: glassMaterial(false, null, worn < .5) }; PART.lace = PART.iron.clone(); PART.lace.side = THREE.DoubleSide;
  const tileMat = new THREE.MeshStandardMaterial({ color: '#8a5038', vertexColors: true, roughness: .9, side: THREE.DoubleSide }), metal = new THREE.MeshStandardMaterial({ color: '#6d7375', vertexColors: true, roughness: .55, metalness: .5 }), plankMat = new THREE.MeshStandardMaterial({ color: '#7a6549', vertexColors: true, roughness: .95 }), shopGlass = glassMaterial(true, art[0], worn < .5);
  const matOf = (k, p) => k === 'eave' ? tileMat : k === 'pipe' || k.startsWith('roller') ? metal : k.startsWith('boards') ? plankMat : k === 'shop' && p === 'glass' ? shopGlass : PART[p];
  M.awning = { cloth: awning() };
  const skins = [wallMat, cutMat, stoneMat, PART.wood, PART.iron, PART.lace, tileMat, metal, plankMat, dormMat, roofTint];
  const shopsBy = new Map();
  for (const [b, w, s, n, k] of data.shops) { const id = b + ':' + w; (shopsBy.get(id) || shopsBy.set(id, []).get(id)).push([s, n, k]); }

  const chunk = (x, z) => {
    const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK), id = i + ',' + j;
    if (!chunks.has(id)) chunks.set(id, { cx: (i + .5) * CHUNK, cz: (j + .5) * CHUNK, wall: new Batch(), back: new Batch(), roof: new Batch(), trim: new Batch(), mods: {}, signs: [], detail: null });
    return chunks.get(id);
  };
  const O = new THREE.Object3D(), mat4 = (x, y, z, ry, sx, sy, sz = 1) => { O.position.set(x, y, z); O.rotation.set(0, ry, 0); O.scale.set(sx, sy, sz); O.updateMatrix(); return O.matrix.clone(); };
  const rowV = r => [1 - (r + 1) / 8 + .003, 1 - r / 8 - .003];

  data.buildings.forEach((b, bi) => {
    if (b.id === 1387011082 || b.id === 696491839) return; // Elevador de Santa Justa e pórtico do Teatro: estão em monumentos.js
    const r0 = hash(b.id), r1 = hash(b.id + 11), r2 = hash(b.id + 23), P = b.p, ch = chunk(P[0], P[1]);
    // até onde chegam as casas do bloco: um prédio comprido sai muito do quadrado onde começa
    { const q = ch.bb ||= [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < P.length; i += 2) { q[0] = Math.min(q[0], P[i]); q[1] = Math.max(q[1], P[i]); q[2] = Math.min(q[2], P[i + 1]); q[3] = Math.max(q[3], P[i + 1]); } }
    let cx = 0, cz = 0; for (let i = 0; i < P.length; i += 2) { cx += P[i]; cz += P[i + 1]; } cx /= P.length / 2; cz /= P.length / 2;
    const royal = PLACE(cx, cz) && (b.f.length === 3 || b.f.length === 7 || b.w.some(w => w[4] === 0 && isArcade(w[0], w[1], w[2], w[3]))), tower = royal && b.f.length === 7;
    const church = b.k === 'church' || b.k === 'cathedral';
    const floors = tower ? [6, 5, 3.4, 5.2] : royal ? [6, 5, 3.2] : REAL[b.id] ?? (church ? (h => { const n = Math.max(2, Math.round(h / 5.6)); return Array(n).fill(h / n); })(b.f.reduce((a, v) => a + v, 0)) : null) ?? b.f.map((h, i) => b.core && !b.bare ? h * (.94 + .12 * hash(b.id * 7 + i)) : h), nf = floors.length, H = floors.reduce((a, v) => a + v, 0), y0 = b.y, top = y0 + H;
    const tiled = b.core && !royal && r2 < .12;
    const col = royal ? YELLOW : tiled ? new THREE.Color('#dcdcd2') : b.k === 'theatre' || church ? new THREE.Color('#e9e0cd') : new THREE.Color(pick(PAINT, r0)).multiplyScalar(.94 + r1 * .1);
    const plinth = b.core ? STONE : col, pts = []; for (let i = 0; i < P.length; i += 2) pts.push(new THREE.Vector2(P[i], P[i + 1]));
    const hull = convexArea(pts), A = Math.abs(THREE.ShapeUtils.area(pts)), hip = !b.s && !b.h && A / hull > .9;

    b.w.forEach((w, wi) => {
      const [ax, az, bx, bz, type, from] = w, L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, nx = dz, nz = -dx, ry = Math.atan2(nx, nz);
      const at = (s, y, o = 0) => [bx - dx * s + nx * o, y, bz - dz * s + nz * o];           // s medido da esquerda, visto da rua
      const face = (s0, s1, ya, yb, o, c, uv, to = ch.wall) => to.quad(at(s0, ya, o), at(s1, ya, o), at(s1, yb, o), at(s0, yb, o), c, uv);
      const plain = (ya, yb, c = col) => face(0, L, ya, yb, 0, c, [0, 1 - 1 / 8 + .01, L / 12, 1 - .01]);
      if (type === 2) { plain(y0 + (from ?? 0), top, new THREE.Color('#d8cdbb')); return; }
      const arcade = royal && type === 0 && isArcade(ax, az, bx, bz), cimo = b.core && !royal && L > 6 && r1 * 11 % 1 < .3 && b.k !== 'theatre';
      if (!arcade) colliders.push([ax, az, bx, bz]);
      if (b.k === 'theatre') { plain(y0 - 7, y0, STONE); plain(y0, top); return; }   // a cantaria está em monumentos.js
      if (type === 1 || L < 1.7) {
        const c = type === 1 ? new THREE.Color('#e3dccd').lerp(col, .35) : col;
        plain(y0 - 7, y0, plinth);
        const n = Math.floor(L / 3);
        if (type === 1 && n > 0) { let y = y0; for (const h of floors) { const v = rowV(ROWS.attic); face(0, L, y, y + h, 0, c, [r0, v[0], r0 + n / 4, v[1]], ch.back); y += h; } }
        else plain(y0, top, c);
        if (type === 1) return;
      } else if (!arcade || true) {
        const paint = royal ? '#2c4a3a' : pick(WOOD, r2 * 3.7 % 1), add = (k, x, y, z, ry, sx, sy, c) => { const m = mat4(x, y, z, ry, sx, sy); m.tint = c; (ch.mods[k] ||= []).push(m); };
        const n = Math.max(1, Math.round(L / (church ? 6 : arcade ? 4.4 : royal ? 4.2 : b.core ? 3.05 : 3.3))), bw = L / n, u0 = Math.floor(r1 * 4) / 4;
        const list = shopsBy.get(bi + ':' + wi) || [], shopAt = new Map();
        for (const [s, name, kind] of list) { let i = Math.min(n - 1, Math.max(0, Math.floor((L - s) / bw))); for (let t = 0; t < n && shopAt.has(i); t++) i = (i + 1) % n; if (!shopAt.has(i)) shopAt.set(i, [name, kind]); }
        plain(y0 - 7, y0, plinth);
        let y = y0;
        floors.forEach((fh, f) => {
          if (f === 0 && arcade) {
            for (let i = 0; i < n; i++) { const [x, , z] = at((i + .5) * bw, 0); arcInst.push(mat4(x, y0, z, ry, bw / 4.4, 1)); }
            for (let i = 0; i <= n; i++) { const e = i === 0 ? .3 : i === n ? -.3 : 0, a = at(i * bw + e - .6, 0, .1), c = at(i * bw + e + .6, 0, .1), d = at(i * bw + e + .6, 0, -.95), q = at(i * bw + e - .6, 0, -.95); for (const [m, o] of [[a, c], [c, d], [d, q], [q, a]]) colliders.push([m[0], m[2], o[0], o[2]]); }
            const D = -5.6, v = rowV(ROWS.door); face(0, L, y0, y0 + 5, D, col, [0, v[0], n / 4, v[1]]); for (let i = 0; i < n; i++) { const [x, , z] = at((i + .5) * bw, 0, D); add('door', x, y0, z, ry, bw / 3, 5 / 3.6, '#24402f'); } const cal = new THREE.Color('#e4dac4'); face(0, L, y0 + 5, y0 + 6, D, cal, [0, .89, n / 4, .99]);
            const cq = [at(0, y0 + 5.7, D), at(L, y0 + 5.7, D), at(L, y0 + 5.7, 0), at(0, y0 + 5.7, 0)]; ch.trim.quad(...cq, new THREE.Color('#efe6d2'));
            const p = at(0, 0, D), q = at(L, 0, D); colliders.push([p[0], p[2], q[0], q[2]]);
            for (const s of [0, L]) { const a = at(s, 0, -1), c = at(s, 0, D); ch.wall.quad([a[0], y0, a[2]], [c[0], y0, c[2]], [c[0], y0 + 6, c[2]], [a[0], y0 + 6, a[2]], cal, [0, .89, .4, .99]); ch.wall.quad([c[0], y0, c[2]], [a[0], y0, a[2]], [a[0], y0 + 6, a[2]], [c[0], y0 + 6, c[2]], cal, [0, .89, .4, .99]); }
            for (let i = 0; i < n; i += 3) wallLamps.push([...at((i + .5) * bw, y0 + 4.7, -2.8), 0]);
            y += fh; return;
          }
          let kind = f === 0 ? null : royal ? (f === 1 ? 'noble' : 'sill') : f === nf - 1 && nf > 3 ? (cimo ? 'balcony' : 'attic') : f === 1 ? 'balcony' : f === 2 && r1 > .55 ? 'balcony' : 'sill';
          if (!b.core && f > 0) kind = f === nf - 1 && nf > 2 ? 'attic' : r1 > .6 ? 'balcony' : 'sill';
          if (church && f > 0) kind = 'attic'; if (type === 3) kind = f === nf - 1 && nf > 3 ? 'attic' : 'sill';   // traseiras: só janelas de peito
          if (f === 0 && type !== 3) {
            for (let i = 0; i < n; i++) {
              if (church && (L < 9 || i !== n >> 1)) { face(i * bw, (i + 1) * bw, y, y + fh, 0, STONE, [0, 1 - 1 / 8 + .01, bw / 12, 1 - .01]); continue; }
              const sh = shopAt.get(i), k = sh || (b.core && !royal && !church && hash(b.id + i * 31 + wi) < (worn < .5 ? .62 : .42)) ? 'shop' : 'door', v = rowV(ROWS[k]), u = Math.floor(hash(b.id + i * 7) * 4) / 4;
              face(i * bw, (i + 1) * bw, y, y + fh, 0, col, [u, v[0], u + .25, v[1]]);
              const [x, , z] = at((i + .5) * bw, 0); const q = hash(b.id * 3 + i * 17 + wi * 5); add(k, x, y, z, ry, bw / 3, fh / 3.6, royal || b.k === 'theatre' ? '#24402f' : pick(DOORS, sh ? hash(b.id + i * 13) : r1 * 7.1 % 1));
              if (k === 'shop' && !sh && q < (worn < .5 ? .07 : .5)) add('roller' + (q < .24 ? 0 : q < .36 ? 1 : 2), x, y, z, ry, bw / 3, fh / 3.6, pick(['#ffffff', '#b8c4b4', '#c9b79a', '#9fb0b8'], q * 7 % 1)); else if (k === 'shop' && q > .86 && worn > .5) add('boards2', x, y, z, ry, bw / 3, fh / 3.6, '#ffffff');
              if (sh) { ch.signs.push([sh[0], sh[1], x + nx * .1, y + fh * .825, z + nz * .1, ry, Math.min(bw * .8, 2.7), fh * .115, hash(b.id + i)]); if (hash(b.id + i * 3) < .3) add('awning', x, y, z, ry, bw / 3, fh / 3.6, '#ffffff'); }
            }
          } else {
            if (tiled && kind === 'balcony' && !(f === nf - 1 && cimo)) kind = 'sill'; const v = rowV(tiled && kind === 'sill' ? ROWS.tile : ROWS[kind]);
            face(0, L, y, y + fh, 0, col, [u0, v[0], u0 + n / 4, v[1]]);
            for (let i = 0; i < n; i++) {
              const [x, , z] = at((i + .5) * bw, 0); const gal = kind === 'balcony' && (f === 1 && L > 6 && r0 * 7 % 1 < .3 && nf > 2 || f === nf - 1 && cimo); add(gal ? 'french' : kind, x, y, z, ry, bw / 3, fh / 3.6, paint);
              if (b.core && !royal && f > 1 && kind !== 'attic' && r1 * 5 % 1 < .3) { const q = hash(b.id + i * 5 + f * 3 + wi); if (q > .15) add(q > .72 ? 'shutA' : 'shutB', x, y + (kind === 'sill' ? .9 : 0) * fh / 3.6, z, ry, bw / 3, fh / 3.6 * (kind === 'sill' ? .679 : 1), pick(DOORS, r1 * 9 % 1)); }
              if (worn > .5 && b.core && kind !== 'attic' && hash(b.id + i * 41 + f * 7 + wi) < .06) add(['boards', 'boards3', 'boards4'][(i * 5 + f + wi) % 3], x, y, z, ry, bw / 3, fh / 3.6, '#ffffff');
            }
          }
          y += fh;
        });
        // cada prédio tem as suas manias: sacada corrida no andar nobre, gelosias de madeira
        if (b.core && !royal && type !== 3 && L > 6 && r0 * 7 % 1 < .3 && nf > 2) for (let i = 0; i < n; i++) { const [x, , z] = at((i + .5) * bw, 0); add('gallery', x, y0 + floors[0], z, ry, bw / 3, floors[1] / 3.6, '#ffffff'); }
        // e, em muitos prédios, outra no último piso, a todo o comprimento
        if (cimo && type !== 3 && nf > 3) for (let i = 0; i < n; i++) { const [x, , z] = at((i + .5) * bw, 0); add('gallery', x, top - floors[nf - 1], z, ry, bw / 3, floors[nf - 1] / 3.6, '#ffffff'); }
        if (b.core && !royal) for (let i = 1; i < n; i += 7) wallLamps.push([...at(i * bw, y0 + 4.1, .75), ry]);
        // trapeiras
        if (b.core && !royal && !b.bare && L > 4 && r2 > .22 && hip) for (let i = 0; i < n; i += r2 > .6 ? 1 : 2) { const [x, , z] = at((i + .5) * bw, 0, -.75); dorm.push(mat4(x, top - .1, z, ry, 1, 1)); add('dormer', x, top - .1, z, ry, 1, 1, paint); }
      }
      // cantaria contínua: cimalha, friso do piso térreo e cunhais
      const m = at(L / 2, 0), tr = ch.trim, rx = nz, rz = -nx, B = (s, y, o, W, h, d, c = STONE) => { const p = at(s, y, o); tr.box(p[0], p[1], p[2], rx, rz, W, h, d, c); };
      const run = (prof, y, c = STONE, e = 1) => { for (let i = 0; i < prof.length - 1; i++) { const [ya, oa] = prof[i], [yb, ob] = prof[i + 1], g = ob > oa + .005 ? (yb - ya) < (ob - oa) * .4 ? .5 : .74 : ob < oa - .005 ? 1.08 : 1; tr.quad(at(-oa * e, y + ya, oa), at(L + oa * e, y + ya, oa), at(L + ob * e, y + yb, ob), at(-ob * e, y + yb, ob), c.clone().multiplyScalar(g)); } };
      run(CIMALHA, top);
      if ((type === 0 || type === 3) && !b.bare && !royal && L > 2.5) { const k = Math.max(1, Math.round(L)); for (let i = 0; i < k; i++) { const p = at((i + .5) * L / k, 0, .34), m = mat4(p[0], top + .03, p[2], ry, L / k, 1); m.tint = '#ffffff'; (ch.mods.eave ||= []).push(m); } }
      if (type === 0 && b.core && L > 7 && !arcade) {
        // tubo de queda e cabos presos à cinta
        const s = r1 > .5 ? .3 : L - .3, p = at(s, 0, .07), k = Math.round(H - .7); for (let i = 0; i < k; i++) { const m = mat4(p[0], y0 + i * (H - .7) / k, p[2], ry, 1, (H - .7) / k); m.tint = '#ffffff'; (ch.mods.pipe ||= []).push(m); }
        const ink = new THREE.Color('#15181a'), Y = y0 + floors[0] + .2; for (let j = 0; j < 2 + (r2 > .5); j++) for (let a = 0, q = Math.ceil(L / .75); a < q; a++) { const w = i => { const u = i / q * L / 3.1 + j * .37, f = u - Math.floor(u); return Y + j * .045 - f * (1 - f) * (.3 + j * .16); }, sa = a * L / q, sb = (a + 1) * L / q, o = .05 + j * .02; tr.quad(at(sa, w(a), o), at(sb, w(a + 1), o), at(sb, w(a + 1) + .016, o), at(sa, w(a) + .016, o), ink); }
      }
      // claraboias e antenas: nenhum telhado da Baixa está vazio
      if (type === 0 && b.core && !royal && !b.bare && !church && hip && L > 6) {
        if (r0 > .35) { const s = L * (.25 + r2 * .5), o = -3.1, y = top + 1.86, gl = new THREE.Color('#5d6b70'), mt = new THREE.Color('#8b8f8c'); B(s, y, o, 1.1, .34, 1.3, mt); B(s, y + .19, o, .94, .06, 1.14, gl); }
        if (r1 > .4) { const s = L * (.2 + r0 * .6), o = -3.4, y = top + 2.1, mt = new THREE.Color('#6b6e6d'); B(s, y + 1.2, o, .045, 2.6, .045, mt); for (let i = 0; i < 6; i++) B(s, y + 1.5 + i * .16, o, .9 - i * .1, .02, .02, mt); B(s + .02, y + 1.9, o, .02, .02, 1.1, mt); }
      }
      // chaminés de empena rebocadas, com fendas por baixo de um telhadinho
      if (type === 0 && b.core && !royal && !b.bare && L > 7) for (const s of r1 > .6 ? [1.15, L - 1.35] : [L - 1.35]) { const y1 = top + 1.75 + r2 * .8, o = -2.1, w = .8 + r0 * .5, pl = new THREE.Color('#b9ab90'), cl = new THREE.Color('#7c4734'), dk = new THREE.Color('#15110e'); B(s, (top - .3 + y1) / 2, o, w, y1 - top + .3, .52, pl); B(s, y1 + .03, o, w + .14, .07, .66, STONE); B(s, y1 + .16, o, w - .08, .2, .44, dk); for (const e of [-1, 0, 1]) B(s + e * (w / 2 - .07), y1 + .16, o, .11, .2, .5, pl); for (const [h, k] of [[.29, 1.2], [.35, .86], [.41, .45]]) B(s, y1 + h, o, w + .16, .065, .66 * k, cl); }
      if (b.core || royal) run(CINTA, y0 + floors[0] - (arcade ? .06 : 0), STONE, 0);
      if (b.core && L > 4 && type === 0) for (const s of [.22, L - .22]) B(s, (arcade ? y0 + 6 + top : y0 + top) / 2, .02, royal ? .9 : .5, arcade ? H - 6 : H, .12);
      if (royal && type === 0) { const n = Math.max(1, Math.round(L / 4.2)); for (let i = 0; i < n; i++) { const [x, , z] = at((i + .5) * L / n, 0), m = mat4(x, top + .02, z, ry, L / n / 4.2, 1); m.tint = '#ffffff'; (ch.mods.parapet ||= []).push(m); } }
    });

    // telhado: duas/quatro águas quando a planta é quase convexa; terraço nos restantes casos
    const rc = new THREE.Color().setRGB(b.r[0] / 255, b.r[1] / 255, b.r[2] / 255, THREE.SRGBColorSpace).multiplyScalar(1.7).lerp(new THREE.Color(pick(TILES, r1 * 3.3 % 1)).multiplyScalar(1.75), b.core || r2 > .3 ? .72 : .3);
    if (b.bare) return;                                    // o telhado é feito por quem a pediu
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
    } else if (hip && !tower && b.k !== 'theatre') {
      gableRoof(ch, pts, b, top, rc);
    } else if (hip) {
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
  for (const c of chunks.values()) for (const [k, m] of [['wall', wallMat], ['back', wallMat], ['roof', roofMat], ['trim', trimMat]]) { const o = c[k].empty ? null : c[k].mesh(m); if (o) { scene.add(o); (c.shell ??= []).push(o); } c[k] = k === 'wall' ? o : null; }
  if (arcInst.length) scene.add(inst(ARC, ashlar(new THREE.MeshStandardMaterial({ color: '#cbbfa6', roughness: .85 }), 1.3, .56, true), arcInst));
  if (dorm.length) scene.add(inst(dormer(), dormMat, dorm), inst(dormerRoof(), roofTint, dorm));

  // detalhe próximo, criado quando o visitante se aproxima
  const AWN = ['#a3322b', '#2c5a47', '#e9e0c9', '#28425e'], kinds = {};
  for (const c of chunks.values()) for (const [k, l] of Object.entries(c.mods)) {
    const q = kinds[k] ||= { list: [], back: k !== 'pipe', size: k === 'gallery' ? 3 : 2.4, parts: Object.entries(M[k]).map(([p, geo]) => {
      const lods = [geo]; FAR.forEach(f => { const g = f[k]?.[p]; if (g) lods.push(g); else if (f[k] === undefined) lods.push(geo); });
      return { lods, mat: k === 'awning' ? awnMat : matOf(k, p), tinted: k === 'awning' || p === 'wood' || k.startsWith('roller'), cast: p === 'stone' && !['sill', 'attic', 'eave'].includes(k) || p === 'iron' && k !== 'pipe' || k === 'awning' };
    }) };
    l.forEach((m, i) => { m.block = c; if (k === 'awning') m.tint = AWN[i % 4]; q.list.push(m); });
  }
  const order = new Map([...chunks.values()].map((c, i) => [c, i])); for (const k of Object.values(kinds)) for (const m of k.list) m.block = order.get(m.block);
  const field = new Field(scene, kinds);
  let last = '';
  /** `far`: para lá disto já é tudo nevoeiro e o quarteirão nem se desenha */
  function update(x, z, radius, far = Infinity) {
    const key = Math.round(x / 8) + ',' + Math.round(z / 8) + ',' + radius; if (key === last) return; last = key;
    const on = new Set();
    for (const [c, i] of order) {
      const q = c.bb, d = q ? Math.hypot(Math.max(0, q[0] - x, x - q[1]), Math.max(0, q[2] - z, z - q[3])) : 1e9, near = d < radius;
      if (near) on.add(i);
      if (c.wall) c.wall.material = near ? cutMat : wallMat;
      if (c.shell) for (const o of c.shell) o.visible = d < far;
      if (near && !c.detail && c.signs.length) scene.add(c.detail = signs(c.signs));
      if (c.detail) { c.detail.visible = near; if (d > radius * 3) { scene.remove(c.detail); c.detail.geometry.dispose(); c.detail.material.map?.dispose(); c.detail.material.dispose(); c.detail = null; } }
    }
    field.blocks(on);
  }
  for (const m of [trimMat, ...skins]) if (m !== wallMat && m !== cutMat && m !== dormMat) m.userData.pedra = true;  // só o reboco cai
  weather({ traverse: f => skins.forEach(material => f({ isMesh: true, material })) }, worn);
  return { update, colliders, wallLamps, mats: [...skins, PART.glass, shopGlass] };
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

/** meia folha de plano: fica o lado em que `f` é positivo; vértices [x, z] */
const clip = (P, f) => { const o = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], a = f(p), b = f(q); if (a >= -1e-6) o.push(p); if (a > 1e-6 && b < -1e-6 || a < -1e-6 && b > 1e-6) { const t = a / (a - b); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
/**
 * Telhado pombalino: águas só para a rua e para o saguão. Nas empenas partilhadas não há água nenhuma:
 * a cumeeira segue de prédio para prédio e entre eles sobe a parede guarda-fogo, como no desenho de 1756.
 */
function gableRoof(ch, pts, b, top, rc) {
  const n = pts.length, SL = .6, CAP = 5.4, E = pts.map((p, i) => { const q = pts[(i + 1) % n], l = p.distanceTo(q) || 1e-6, dx = (q.x - p.x) / l, dz = (q.y - p.y) / l; return { p, q, l, dx, dz, d: v => (v[0] - p.x) * -dz + (v[1] - p.y) * dx, free: 0 }; });
  for (const w of b.w) if (w[4] < 2) { const m = [(w[0] + w[2]) / 2, (w[1] + w[3]) / 2]; for (const e of E) { const t = (m[0] - e.p.x) * e.dx + (m[1] - e.p.y) * e.dz; if (Math.abs(e.d(m)) < .2 && t > 0 && t < e.l && Math.abs((w[2] - w[0]) * e.dz - (w[3] - w[1]) * e.dx) < .3) { e.free += Math.hypot(w[2] - w[0], w[3] - w[1]); break; } } }
  let act = E.filter(e => e.free > e.l * .4 && e.l > .6); if (!act.length) act = E; const party = E.filter(e => !act.includes(e)), base = pts.map(p => [p.x, p.y]);
  const h = v => { let m = 1e9; for (const e of act) m = Math.min(m, e.d(v)); return Math.max(0, Math.min(CAP, m * SL)); }, R = ch.roof, dark = rc.clone().multiplyScalar(.62);
  const poly = (Q, nor, uv) => { const o = R.p.length / 3; for (const v of Q) { R.p.push(v[0], top + h(v), v[1]); R.n.push(...nor); R.u.push(...uv(v)); R.c.push(rc.r, rc.g, rc.b); } for (let i = 1; i < Q.length - 1; i++) R.i.push(o, o + i + 1, o + i); };
  const area = Q => { let a = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; }, wind = Q => area(Q) < 0 ? Q.slice().reverse() : Q;
  act.forEach((e, i) => {
    let Q = base; act.forEach((g, j) => { if (i !== j) Q = Q.length ? clip(Q, v => g.d(v) - e.d(v) + (j > i ? 1e-7 : -1e-7)) : Q; }); if (Q.length) Q = clip(Q, v => CAP / SL - e.d(v)); if (Q.length < 3) return;
    const k = 1 / Math.hypot(1, SL); poly(wind(Q), [e.dz * SL * k, k, -e.dx * SL * k], v => [((v[0] - e.p.x) * e.dx + (v[1] - e.p.y) * e.dz) / 2, e.d(v) / k / 2]);
    // telhas de cumeeira e de rincão
    for (let a = 0; a < Q.length; a++) { const p = Q[a], q = Q[(a + 1) % Q.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], dm = e.d(m); if (dm < .3 || Math.hypot(p[0] - q[0], p[1] - q[1]) < .3) continue; if (!act.some((g, j) => j > i && Math.abs(g.d(m) - dm) < .02)) continue; ridge(ch.trim, [p[0], top + h(p), p[1]], [q[0], top + h(q), q[1]], dark); }
  });
  { let Q = base; for (const e of act) Q = Q.length ? clip(Q, v => e.d(v) - CAP / SL) : Q; if (Q.length > 2) poly(wind(Q), [0, 1, 0], v => [v[0] / 2, v[1] / 2]); }
  const wall = new THREE.Color('#c9bfab'), cap = new THREE.Color('#8a4b36');
  for (const e of party) {
    const N = Math.max(4, Math.ceil(e.l / 1.2)), up = b.core ? .42 : .02, T = .32, at = (t, o) => [e.p.x + e.dx * e.l * t - e.dz * o, e.p.y + e.dz * e.l * t + e.dx * o];
    for (let i = 0; i < N; i++) { const a = at(i / N, 0), c = at((i + 1) / N, 0), ha = h(a) , hc = h(c), A2 = at(i / N, T), C2 = at((i + 1) / N, T), y0 = top - .3, uv = [i * .1, .89, i * .1 + .1, .97];
      ch.back.quad([c[0], y0, c[1]], [a[0], y0, a[1]], [a[0], top + ha + up, a[1]], [c[0], top + hc + up, c[1]], wall, uv); if (!b.core) continue;
      ch.back.quad([A2[0], y0, A2[1]], [C2[0], y0, C2[1]], [C2[0], top + hc + up, C2[1]], [A2[0], top + ha + up, A2[1]], wall, uv);
      ch.trim.quad([c[0] , top + hc + up, c[1]], [a[0], top + ha + up, a[1]], [A2[0], top + ha + up + .05, A2[1]], [C2[0], top + hc + up + .05, C2[1]], cap); }
    if (b.core) for (const [t, s] of [[0, -1], [1, 1]]) { const a = at(t, 0), c = at(t, T), k = top + h(a) + up; const q = [[a[0], top - .3, a[1]], [c[0], top - .3, c[1]], [c[0], k, c[1]], [a[0], k, a[1]]]; ch.back.quad(...(s < 0 ? q : q.reverse()), wall, [0, .9, .05, .95]); }
  }
}
/** fiada de telhas de cumeeira entre dois pontos */
function ridge(B, a, b, col) { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, ox = -dz / l * .17, oz = dx / l * .17, P = (p, s, y) => [p[0] + ox * s, p[1] + y, p[2] + oz * s]; B.quad(P(a, 1, -.06), P(b, 1, -.06), P(b, .4, .12), P(a, .4, .12), col); B.quad(P(a, .4, .12), P(b, .4, .12), P(b, -.4, .12), P(a, -.4, .12), col); B.quad(P(a, -.4, .12), P(b, -.4, .12), P(b, -1, -.06), P(a, -1, -.06), col); }

function convexArea(pts) {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y), half = q => { const h = []; for (const v of q) { while (h.length > 1 && (h.at(-1).x - h.at(-2).x) * (v.y - h.at(-2).y) - (h.at(-1).y - h.at(-2).y) * (v.x - h.at(-2).x) <= 0) h.pop(); h.push(v); } h.pop(); return h; };
  return Math.abs(THREE.ShapeUtils.area([...half(p), ...half(p.reverse())])) || 1;
}
