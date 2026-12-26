/** Elevador de Santa Justa. A cabina está parada na origem; é a torre e a cidade que descem. */
import * as THREE from 'three';
import { carve, city, nightSky, rain } from '../city';
import { Place, seeded, type Foe, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';
import { storyAudio } from '../audio';
import { propMesh } from '../../ue5/models/library';
import { moss } from './props';

const TOP = 32.4, FH = 5.4, IRON = '#7c8780';
/** patamar onde a cabina encrava da segunda vez */
const LANDING = 21.6;

export function lattice(): THREE.Texture | null {
  return drawn(512, 512, (g) => {
    g.strokeStyle = '#8b958e'; g.lineWidth = 11; g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = i * 128;
      g.lineWidth = 11; g.beginPath(); g.moveTo(a + 5, 512); g.lineTo(a + 5, 200); g.quadraticCurveTo(a + 5, 90, a + 64, 24); g.quadraticCurveTo(a + 123, 90, a + 123, 200); g.lineTo(a + 123, 512); g.stroke();
      g.lineWidth = 6; g.beginPath(); g.arc(a + 64, 150, 30, 0, 7); g.stroke();
      for (let k = 0; k < 4; k++) { const b = (k * Math.PI) / 2; g.beginPath(); g.arc(a + 64 + Math.cos(b) * 14, 150 + Math.sin(b) * 14, 12, 0, 7); g.stroke(); }
      g.lineWidth = 5; for (let k = 0; k < 3; k++) { const y = 220 + k * 98; g.beginPath(); g.moveTo(a, y + 90); g.quadraticCurveTo(a + 64, y + 40, a + 128, y); g.moveTo(a + 128, y + 90); g.quadraticCurveTo(a + 64, y + 40, a, y); g.stroke(); g.beginPath(); g.arc(a + 64, y + 45, 10, 0, 7); g.stroke(); }
    }
    g.fillStyle = '#8b958e'; g.fillRect(0, 0, 512, 16); g.fillRect(0, 494, 512, 18);
  });
}

/** a torre inteira, com a base em y=0 e o centro em z=-3.6; serve também o átrio e a descida */
export function tower(p: Place, parent: THREE.Object3D, z0 = -3.6, open = -1): void {
  const lat = new THREE.MeshStandardMaterial({ map: lattice(), alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5, color: '#9aa39c' });
  const W = 8.5, D = 14.5, quad = (w: number, h: number, x: number, y: number, z: number, ry: number) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.round(w / 4.2)); if (lat.map) lat.map.wrapS = THREE.RepeatWrapping; p.add(lat, g.rotateY(ry).translate(x, y, z), null, parent, true, true); };
  for (let i = 0; i < 6; i++) {
    const m = (i + 0.5) * FH, y = (i + 1) * FH;
    quad(D, FH, W / 2, m, z0, Math.PI / 2); quad(D, FH, -W / 2, m, z0, Math.PI / 2); quad(W, FH, 0, m, z0 - D / 2, 0); if (i !== open) quad(W, FH, 0, m, z0 + D / 2, 0);
    for (const x of [-W / 2, W / 2]) p.box('ferro', x, y - 0.18, z0, 0.42, 0.36, D + 0.6, 0, IRON, parent);
    for (const z of [-D / 2, D / 2]) p.box('ferro', 0, y - 0.18, z0 + z, W + 0.6, 0.36, 0.42, 0, IRON, parent);
    // arcos em relevo, só nas faces que se veem da cabina
    for (const x of [-W / 2, W / 2]) for (const z of [-3.6, 0, 3.6]) { const c = new THREE.TorusGeometry(1.55, 0.07, 5, 14, Math.PI).scale(1, 1.35, 1).rotateY(Math.PI / 2).translate(x, m + 0.35, z0 + z); p.add('ferro', c, IRON, parent); }
  }
  for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2, 0, D / 2]) if ((x || z) && !(open >= 0 && !x && z > 0)) p.box('ferro', x, 0, z0 + z, 0.4, TOP, 0.4, 0, IRON, parent);
  // casa das máquinas e passadiço
  p.box('ferro', 0, TOP - 0.1, z0, W + 4, 0.35, D + 3, 0, IRON, parent);
  p.box('ferro', 0, TOP + 4.8, z0, W + 4, 0.35, D + 3, 0, IRON, parent);
  // por baixo da cobertura: madres, longarinas e beiral com friso
  for (let k = -5; k <= 5; k++) p.box('ferro', 0, TOP + 4.52, z0 + k * 1.6, W + 3.8, 0.28, 0.12, 0, '#93a097', parent);
  for (const x of [-4, 0, 4]) p.box('ferro', x, TOP + 4.42, z0, 0.16, 0.3, D + 2.8, 0, '#93a097', parent);
  for (const s of [-1, 1]) { p.box('ferro', (s * (W + 4)) / 2, TOP + 4.5, z0, 0.1, 0.75, D + 3, 0, '#93a097', parent); p.box('ferro', 0, TOP + 4.5, z0 + (s * (D + 3)) / 2, W + 4, 0.75, 0.1, 0, '#93a097', parent); }
}

/** caixilho neogótico: dois arcos quebrados e um quadrifólio por cima */
function tracery(): THREE.Texture | null {
  return drawn(512, 512, (g) => {
    g.strokeStyle = '#4a3a2c'; g.lineCap = 'round';
    const arch = (x: number, w: number, y: number, foot: number) => { g.beginPath(); g.moveTo(x, foot); g.lineTo(x, y); g.quadraticCurveTo(x + w * 0.04, y - w * 0.62, x + w / 2, y - w * 0.95); g.quadraticCurveTo(x + w * 0.96, y - w * 0.62, x + w, y); g.lineTo(x + w, foot); g.stroke(); };
    g.lineWidth = 34; g.strokeRect(12, 12, 488, 488);
    g.lineWidth = 26; arch(30, 452, 330, 500);
    g.lineWidth = 20; arch(34, 216, 322, 500); arch(262, 216, 322, 500);
    for (const x of [142, 370]) { g.lineWidth = 9; g.beginPath(); g.moveTo(x, 130); g.lineTo(x, 500); g.stroke(); }
    // quadrifólio e enchimento dos cantos
    g.lineWidth = 15; g.beginPath(); g.arc(256, 112, 58, 0, 7); g.stroke();
    g.lineWidth = 9; for (let k = 0; k < 4; k++) { const t = (k * Math.PI) / 2; g.beginPath(); g.arc(256 + Math.cos(t) * 24, 112 + Math.sin(t) * 24, 20, 0, 7); g.stroke(); }
    for (const x of [72, 440]) { g.lineWidth = 11; g.beginPath(); g.arc(x, 74, 30, 0, 7); g.stroke(); }
    // fio de luz na aresta
    g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(190,170,138,.42)'; g.lineWidth = 4; arch(38, 436, 330, 500); arch(42, 200, 322, 500); arch(270, 200, 322, 500);
  });
}
/** o que resta do vidro: cacos presos ao caixilho */
function shards(): THREE.Texture | null {
  return drawn(512, 512, (g) => {
    g.fillStyle = 'rgba(150,176,178,.2)'; g.strokeStyle = 'rgba(214,236,238,.62)'; g.lineWidth = 1.6;
    const cut = (q: number[]) => { g.beginPath(); for (let i = 0; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.closePath(); g.fill(); g.stroke(); };
    cut([20, 500, 20, 300, 70, 372, 92, 430, 128, 452, 160, 500]); cut([240, 500, 246, 390, 214, 440, 190, 500]); cut([500, 210, 500, 500, 428, 500, 446, 420, 402, 372, 464, 316]);
    cut([20, 20, 180, 20, 150, 88, 96, 104, 62, 190, 20, 214]); cut([500, 20, 330, 20, 352, 70, 420, 96, 456, 170, 500, 180]); cut([270, 500, 274, 420, 300, 470, 322, 500]);
    // lascas miúdas a toda a volta, rachas e pó
    const R = seeded(12); for (let i = 0; i < 46; i++) { const s = Math.floor(R() * 4), t = 24 + R() * 464, w = 8 + R() * 22, d = 10 + R() * R() * 74, k = (R() - 0.5) * 22, P = (a: number, b: number) => (s === 0 ? [a, 20 + b] : s === 1 ? [a, 500 - b] : s === 2 ? [20 + b, a] : [500 - b, a]); cut([...P(t - w / 2, 0), ...P(t + k, d), ...P(t + w / 2, 0)]); }
    g.globalCompositeOperation = 'source-atop'; g.lineWidth = 0.8; for (let i = 0; i < 40; i++) { let x = R() * 512, y = R() * 512; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 60; y += (R() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); } for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(30,34,28,${R() * 0.35})`; g.fillRect(R() * 512, R() * 512, 1 + R() * 3, 1 + R() * 16); }
  });
}
/** corrimão de ferro com aros, ao longo das janelas */
function rail(p: Place, parent: THREE.Object3D, x: number, z0: number, z1: number): void {
  const m = p.paint('#4c4038', 0.5, 0.7), l = z1 - z0, n = Math.round(l / 0.2);
  for (const y of [1.1, 1.32]) p.bar(m, [x, y, z0], [x, y, z1], 0.017, null, false, parent);
  for (let i = 0; i < n; i++) p.add(m, new THREE.TorusGeometry(0.082, 0.011, 6, 16).rotateY(Math.PI / 2).translate(x, 1.21, z0 + ((i + 0.5) / n) * l), null, parent);
}

/** fiada de rebites: calotes baixas, encostadas à face que olha para `n` */
function rivets(p: Place, parent: THREE.Object3D, a: [number, number, number], b: [number, number, number], step: number, n: 'x' | '-x' | 'z' | '-z' | '-y', r = 0.013): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), k = Math.max(1, Math.round(l / step)), m = p.paint('#6b5646', 0.45, 0.3);
  for (let i = 0; i <= k; i++) {
    const g = new THREE.SphereGeometry(r, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1), t = i / k;
    if (n === 'x') g.rotateZ(-Math.PI / 2); else if (n === '-x') g.rotateZ(Math.PI / 2); else if (n === 'z') g.rotateX(Math.PI / 2); else if (n === '-z') g.rotateX(-Math.PI / 2); else g.rotateX(Math.PI);
    p.add(m, g.translate(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t), null, parent);
  }
}
/** cabina de madeira escura e ferro: painéis, janelas neogóticas partidas, banco corrido e manípulo */
export function cabin(p: Place, parent: THREE.Object3D, lit = true): THREE.PointLight | null {
  const wood = '#7d6350', dark = '#5b4a3c', W = 3.6, D = 4.4, H = 2.75, LO = 0.98, HI = 2.42;
  p.box('soalho', 0, -0.12, 0, W + 0.2, 0.12, D + 0.2, 0, '#8f6b48', parent);
  p.box('madeira', 0, H, 0, W + 0.3, 0.14, D + 0.3, 0, wood, parent);
  // teto em caixotões
  for (let i = -2; i <= 2; i++) p.box('madeira', 0, H - 0.07, i * 0.88, W, 0.08, 0.1, 0, dark, parent);
  for (const x of [-1.2, 0, 1.2]) p.box('madeira', x, H - 0.05, 0, 0.09, 0.06, D, 0, dark, parent);
  const frame = new THREE.MeshStandardMaterial({ map: tracery(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.55, color: '#a3968a', metalness: 0.25 }), glass = new THREE.MeshStandardMaterial({ map: shards(), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.12, metalness: 0, color: '#46565a' });
  const pane = (x: number, z: number, w: number, ry: number) => {
    for (const d of [-0.03, 0, 0.03]) p.add(frame, new THREE.PlaneGeometry(w, HI - LO).translate(0, 0, d).rotateY(ry).translate(x, (HI + LO) / 2, z), null, parent, true, true);
    if (typeof document !== 'undefined') p.add(glass, new THREE.PlaneGeometry(w, HI - LO).rotateY(ry).translate(x, (HI + LO) / 2, z), null, parent, false, true);
  };
  for (const x of [-W / 2, W / 2]) {
    const s = Math.sign(x);
    p.box('madeira', x, 0, 0, 0.09, LO, D, 0, wood, parent);
    p.box('madeira', x, HI, 0, 0.09, H - HI, D, 0, wood, parent);
    for (const z of [-D / 2, -0.75, 0.75, D / 2]) { p.box('madeira', x, 0, z, 0.15, H, 0.15, 0, dark, parent); p.box('madeira', x - s * 0.02, HI - 0.06, z, 0.2, 0.12, 0.22, 0, dark, parent); }
    for (const z of [-1.47, 0, 1.47]) {
      pane(x, z, 1.36, Math.PI / 2);
      // almofada em relevo
      p.box('madeira', x - s * 0.055, 0.16, z, 0.03, 0.66, 1.16, 0, dark, parent); p.box('madeira', x - s * 0.075, 0.24, z, 0.03, 0.5, 1, 0, wood, parent);
    }
    p.box('madeira', x - s * 0.05, LO - 0.05, 0, 0.16, 0.06, D, 0, dark, parent);
    rail(p, parent, x - s * 0.13, -D / 2 + 0.1, D / 2 - 0.1);
  }
  // ferragens: chapas nos montantes, cantoneira em cima e em baixo, rodapé de ferro batido
  const iron = '#6f5f50';
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.08), f = s > 0 ? '-x' : 'x';
    for (const z of [-D / 2 + 0.09, -0.75, 0.75, D / 2 - 0.09]) for (const [y, h] of [[0.02, 0.3], [0.86, 0.26], [HI - 0.3, 0.24]]) { p.box('ferro', x, y, z, 0.012, h, 0.12, 0, iron, parent); rivets(p, parent, [x - s * 0.006, y + 0.045, z], [x - s * 0.006, y + h - 0.045, z], 0.08, f); }
    p.box('ferro', x + s * 0.02, 0, 0, 0.02, 0.11, D - 0.1, 0, iron, parent); p.box('ferro', x - s * 0.015, H - 0.075, 0, 0.09, 0.012, D, 0, iron, parent); p.box('ferro', x + s * 0.02, H - 0.17, 0, 0.012, 0.1, D, 0, iron, parent);
    rivets(p, parent, [x + s * 0.012, H - 0.12, -D / 2 + 0.1], [x + s * 0.012, H - 0.12, D / 2 - 0.1], 0.15, f); rivets(p, parent, [x + s * 0.01, 0.055, -D / 2 + 0.2], [x + s * 0.01, 0.055, D / 2 - 0.2], 0.22, f, 0.01);
  }
  for (let i = -2; i <= 2; i++) { p.box('ferro', 0, H - 0.084, i * 0.88, W - 0.1, 0.012, 0.05, 0, iron, parent); rivets(p, parent, [-W / 2 + 0.2, H - 0.084, i * 0.88], [W / 2 - 0.2, H - 0.084, i * 0.88], 0.3, '-y', 0.01); }
  // verga de ferro sobre a cancela, com friso
  p.box('ferro', 0, HI - 0.02, D / 2 - 0.08, W - 0.1, 0.05, 0.05, 0, iron, parent); p.box('ferro', 0, HI + 0.05, D / 2 - 0.05, W - 0.1, 0.16, 0.02, 0, iron, parent); rivets(p, parent, [-W / 2 + 0.15, HI + 0.13, D / 2 - 0.061], [W / 2 - 0.15, HI + 0.13, D / 2 - 0.061], 0.17, '-z');
  p.box('madeira', 0, 0, -D / 2, W, H, 0.09, 0, wood, parent);
  for (const x of [-1.3, 0, 1.3]) p.box('madeira', x, 0.16, -D / 2 + 0.06, 1.05, 0.66, 0.04, 0, dark, parent);
  // espelho de 1902: o estanho comido nas bordas, picado de humidade, e o clarão do que tem à frente
  const mir = new THREE.MeshStandardMaterial({ color: '#a9b0a8', roughness: 0.24, metalness: 0.35, envMapIntensity: 1.4 });
  mir.map = drawn(512, 512, (g, w, h) => {
    const R = seeded(1902), f = g.createLinearGradient(0, 0, w * 0.7, h); f.addColorStop(0, '#97a19a'); f.addColorStop(0.45, '#6f7a74'); f.addColorStop(0.55, '#a7b0a7'); f.addColorStop(1, '#58625d'); g.fillStyle = f; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const e = R() < 0.8, t = R() * w, d = R() ** 3 * 90, s = Math.floor(R() * 4), x = e ? [t, w - d, t, d][s] : R() * w, y = e ? [d, t, h - d, t][s] : R() * h, r = (e ? 3 + R() * 15 * (1 - d / 100) : 0.6 + R() * 2.2); g.fillStyle = `rgba(${28 + R() * 34},${22 + R() * 20},${12 + R() * 12},${e ? 0.12 + R() * 0.3 : 0.5})`; g.beginPath(); g.ellipse(x, y, r, r * (0.6 + R() * 0.7), R() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 9; i++) { const x = R() * w; g.fillStyle = `rgba(220,226,214,${0.04 + R() * 0.07})`; g.fillRect(x, R() * h * 0.4, 1 + R() * 3, h * (0.2 + R() * 0.5)); }
    g.strokeStyle = 'rgba(225,232,222,0.55)'; g.lineWidth = 3; g.strokeRect(17, 17, w - 34, h - 34); g.strokeStyle = 'rgba(20,24,22,0.5)'; g.strokeRect(21, 21, w - 42, h - 42);
  });
  for (const x of [-0.95, 0.95]) { { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.35), mir); q.position.set(x, 1.725, -D / 2 + 0.072); q.receiveShadow = true; (parent ?? p.world).add(q); } for (const q of [-0.74, 0.74]) p.box('latao', x + q, 1.03, -D / 2 + 0.07, 0.05, 1.4, 0.03, 0, null, parent); for (const y of [1.02, 2.4]) p.box('latao', x, y, -D / 2 + 0.07, 1.52, 0.05, 0.03, 0, null, parent); }
  // bancos corridos
  for (const x of [-1, 1]) { p.box('madeira', x * (W / 2 - 0.27), 0.42, -0.5, 0.44, 0.07, 3, 0, wood, parent); for (const z of [-1.8, -0.5, 0.8]) p.box('madeira', x * (W / 2 - 0.27), 0, z, 0.3, 0.42, 0.06, 0, dark, parent); }
  // manípulo e chapa
  p.cyl('latao', 1.42, 0, 1.75, 0.055, 1.0, '#a08050', 20, 0.055, parent); p.cyl('latao', 1.42, 0, 1.75, 0.13, 0.05, '#a08050', 24, 0.11, parent); for (const h of [0.3, 0.86]) p.cyl('latao', 1.42, h, 1.75, 0.068, 0.03, '#a08050', 20, 0.068, parent);
  p.add('latao', new THREE.TorusGeometry(0.19, 0.02, 10, 32).translate(1.42, 1.08, 1.75), '#a08050', parent); p.bar('latao', [1.42, 1.08, 1.68], [1.56, 1.26, 1.62], 0.014, '#a08050', false, parent); p.add(p.paint('#1c1512', 0.35), new THREE.SphereGeometry(0.032, 16, 12).translate(1.57, 1.27, 1.615), null, parent);
  p.add('latao', new THREE.CylinderGeometry(0.19, 0.19, 0.07, 20).rotateX(Math.PI / 2).translate(1.42, 1.08, 1.75), '#7d633c', parent);
  p.sign('ASCENSOR DE SANTA JUSTA\nLISBOA · 1902\nLOTAÇÃO 25 PESSOAS', 0, 2.52, D / 2 - 0.03, 1.2, 0.3, Math.PI, '#8c6d36', '#241a0c', 0.05).removeFromParent();
  // chão molhado
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshStandardMaterial({ color: '#0d0f0e', roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.55, depthWrite: false }));
  wet.rotation.x = -Math.PI / 2; wet.position.y = 0.006; parent.add(wet);
  const cage = propMesh('lampada'), hot = propMesh('lampada', 'vidro', p.glow('#ffc878', 3));
  if (cage && hot) for (const o of [cage, hot]) { o.rotation.x = Math.PI / 2; o.position.set(0, H - 0.05, 0.25); o.castShadow = false; parent.add(o); }
  if (!lit) return null;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffd89a', emissive: '#ffc06a', emissiveIntensity: 5 }));
  bulb.position.set(0, H - 0.16, 0.25); bulb.name = 'lampada'; parent.add(bulb);
  if (hot) hot.material = bulb.material;
  return p.lamp(0, H - 0.4, 0.2, '#ffd7a0', 10, 11, parent);
}
/** grade de fole em losangos; `torn` abre-lhe um rasgão */
export function gate(p: Place, parent: THREE.Object3D, z: number, torn = false): THREE.Group {
  const g = new THREE.Group(), m = p.paint('#5a4a3c', 0.5, 0.75), hole = (x: number, y: number) => torn && Math.hypot((x + 0.15) / 0.62, (y - 1.5) / 0.58) < 1;
  for (let i = 0; i <= 14; i++) {
    const x = -1.68 + i * 0.24;
    if (i % 7 === 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 2.3, 0.035), m); b.position.set(x, 1.15, 0); g.add(b); }
    if (i < 14) for (let k = 0; k < 7; k++) { const y = 0.2 + k * 0.325; for (const s of [-1, 1]) { if (hole(x + 0.12, y)) continue; const edge = torn && Math.hypot((x - 0.03) / 0.62, (y - 1.5) / 0.58) < 1.45, d = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.41, 0.012), m); d.position.set(x + 0.12, y, edge ? 0.06 + ((i * 7 + k * 3) % 5) * 0.02 : 0); d.rotation.set(edge ? 0.35 : 0, 0, s * 0.64 + (edge ? s * 0.3 : 0)); g.add(d); } }
  }
  for (const y of [0.04, 2.27]) { const b = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.05, 0.05), m); b.position.y = y; g.add(b); }
  g.position.z = z;
  parent.add(g);
  return g;
}

type Pass = 1 | 2 | 3;
export class Elevador extends Place {
  override beam = 0.62;
  spawn = { x: 0.1, z: -0.4, yaw: 0 };
  private readonly cab = new THREE.Group();
  private readonly other = new THREE.Group();
  private readonly grate: THREE.Group;
  private readonly lampLight: THREE.PointLight;
  private readonly bulb: THREE.Mesh;
  lift = 0;
  private want = 0;
  private flicker = 0;
  private out = false;
  private dent = 0;
  /** quem subiu antes deste instante larga a grade e cai */
  private shed = -1;
  private surge = 0;
  /** no plano do salto a mão fica a um palmo da lâmpada: menos luz, para não estourar */
  private key = 1;
  private dry = false;
  constructor(c: PlaceCtx, readonly pass: Pass) {
    super(c);
    this.root.add(this.cab);
    this.startWeapons = pass === 1 ? ['pistol'] : pass === 2 ? ['flamethrower', 'pistol', 'axe', 'shotgun'] : ['pistol', 'flamethrower', 'axe', 'shotgun'];
    this.clean = pass === 1;
    this.closed = true;
    this.fog = ['#10181a', 0.011];
    this.far = 900;
    this.ambient = 0.3;
    this.view = { arm: pass === 2 ? 0.95 : 1.3, height: 1.66, shoulder: pass === 2 ? -0.45 : 0.5, fov: 58, ceiling: 2.5 };
    this.pace = { walk: 2.1, sprint: 3, drain: 12 };
    cabin(this, this.cab);
    this.lampLight = this.cab.children.find((o) => (o as THREE.PointLight).isPointLight) as THREE.PointLight;
    this.bulb = this.cab.getObjectByName('lampada') as THREE.Mesh;
    this.grate = gate(this, this.cab, 2.2, true);
    // a grade cede para dentro a cada puxão
    this.tick((dt, t) => { this.dent *= Math.exp(-6 * dt); if (!this.grate) return; this.grate.position.z = 2.2 - Math.sin(t * 46) * 0.035 * this.dent; this.grate.rotation.x = Math.sin(t * 39) * 0.02 * this.dent; });
    this.beams();
    this.drips();
    this.sign('ASCENSOR DE SANTA JUSTA\nLISBOA · 1902 · LOTAÇÃO 25', 0, 2.55, 2.13, 1.5, 0.24, Math.PI, '#8c6d36', '#241a0c', 0.08).removeFromParent();
    const plate = this.sign('SANTA JUSTA · LISBOA · 1902\nLOTAÇÃO 25 PESSOAS', 0, 2.54, -2.12, 1.5, 0.24, 0, '#8c6d36', '#241a0c', 0.08);
    this.cab.add(plate);
    tower(this, this.world, -3.6, 4);
    cabin(this, this.other, false);
    this.other.position.z = -7.2;
    this.world.add(this.other);
    this.lamp(0, 2.3, 0, '#ffb860', 6, 9, this.other);
    // patamar do encravamento e fachada a que a cabina encosta
    this.box('soalho', 0, LANDING - 0.14, 4.5, 6.4, 0.14, 4.4);
    for (const x of [-3.1, 3.1]) this.box('estuque', x, LANDING, 4.5, 0.2, 3, 4.4);
    this.box('estuque', 0, LANDING, 6.7, 6.4, 3, 0.2);
    this.box('madeira', 0.6, LANDING, 6.58, 1.1, 2.1, 0.08, 0, '#6d4a2b');
    this.box('madeira', 0, LANDING + 3, 4.5, 6.4, 0.12, 4.4);
    // cidade às escuras em volta
    const base = -0.2;
    if (c.data) { const q = new THREE.Group(); q.position.set(0, base - 7.5, -3.6); this.world.add(q); const town = city(this, -206.3, -124, c.soft ? 80 : 130, { skyline: true, parent: q, follow: false, reach: c.soft ? 0 : 40 }); carve(town, [{ min: [-3.7, -60, -3.7], max: [3.7, 90, 3.7] }]); }
    const flash = nightSky(this);
    rain(this, 3200, [[-1.86, -0.3, -2.25], [1.86, 2.85, 2.2]]);
    this.hemi('#6b8088', '#26221a', 0.75);
    this.lightning([0.7, 0.6, 0.5], 3.4, 7, flash);
    // paredes da cabina e do patamar
    this.block(0, 0, 3.4, 4.3);
    this.seg(-3, 2.2, -1.7, 2.2); this.seg(1.7, 2.2, 3, 2.2); this.seg(-3, 2.2, -3, 6.5); this.seg(3, 2.2, 3, 6.5); this.seg(-3, 6.5, 3, 6.5);
    this.nodes.splice(2, 1); // o lado da grade é um portão à parte
    this.gate('grade', [[-1.7, 2.15, 1.7, 2.15]]);
    for (const x of [-1, 1]) this.block(x * 1.53, -0.5, 0.44, 3);
    this.lift = this.want = pass === 1 ? 2 : pass === 2 ? 11 : 0.2;
    this.tick((dt, t) => this.move(dt, t));
  }
  private move(dt: number, t: number): void {
    const d = this.want - this.lift;
    this.lift += Math.sign(d) * Math.min(Math.abs(d), dt * 0.62);
    const going = Math.abs(d) > 0.01, jolt = going ? Math.sin(t * 31) * 0.004 : 0;
    this.world.position.y = -this.lift + jolt;
    this.other.position.y = TOP - this.lift * 1 - 1.2;
    this.flicker = Math.max(0, this.flicker - dt);
    // sem corrente a lâmpada fica em brasa: vê-se quem está na cabina
    const on = this.out ? 0.2 : this.flicker > 0 && Math.sin(t * 47) + Math.sin(t * 29) > 0.1 ? 0.08 : 1;
    this.surge = Math.max(0, this.surge - dt * 0.4);
    this.lampLight.intensity = (9 * this.key + this.surge * 8) * on;
    (this.bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = (5 + this.surge * 45) * on;
    if (this.pass !== 1) this.dread = 0.25 + this.lift / 60;
  }
  /** vigas em cruz à volta da cabina, encharcadas e com musgo: é por elas que eles trepam */
  private beams(): void {
    const c = '#6f7b74';
    for (let y = -2; y < 30; y += 4.6) {
      if (y > LANDING - 5 && y < LANDING + 3.4) continue;
      for (const s of [-1, 1]) {
        this.bar('ferro', [s * -3.3, y, 3.35], [s * 3.3, y + 4.6, 3.35], 0.085, c, true);
        for (const e of [-1, 1]) this.bar('ferro', [e * 3.2, y, s * -3], [e * 3.2, y + 4.6, s * 3], 0.075, c, true);
      }
      this.box('ferro', 0, y - 0.1, 3.4, 6.8, 0.2, 0.2, 0, c);
      moss(this, [[-1.6, y + 1.2, 3.3], [1.7, y + 1.25, 3.3], [-2.6, y + 0.1, 3.3], [0.6, y + 0.05, 3.3], [2.9, y + 4, 3.3], [3.15, y + 1.4, -1], [-3.15, y + 1.7, -0.6]], 0.34, Math.round(y * 7) + 90);
    }
  }
  /** pingos que caem do teto e da lâmpada */
  private drips(): void {
    if (typeof document === 'undefined') return;
    const m = new THREE.MeshBasicMaterial({ color: '#c8d6d2', transparent: true, opacity: 0.32 }), n = 5, mesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0022, 0.016, 3, 6), m, n), o = new THREE.Object3D(), d = Array.from({ length: n }, (_, i) => ({ x: [0.12, 0.05, -1.5, 1.42, 0.8][i], z: [0.95, 1.02, -0.9, 1.7, 2][i], y: Math.random() * 2.6, v: 0 }));
    mesh.frustumCulled = false; this.cab.add(mesh);
    this.tick((dt) => { d.forEach((q, i) => { q.v += dt * 9.8; q.y -= q.v * dt; if (q.y < 0) { q.y = 2.68 + Math.random() * 2; q.v = 0; } o.position.set(q.x, Math.min(2.68, q.y), q.z); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; });
  }
  onDry(): void { this.dry = true; }
  height(x: number, z: number): number { return this.floor(x, z); }
  shotDistance(_x: number, _z: number, _dx: number, _dz: number, max: number): number { return max; }

  /** sombra que trepa pela torre, por fora da grade */
  private climber(x: number, z: number, from: number, speed: number): Foe {
    // os que chegam à grade colam-se a ela; os outros sobem pelas vigas
    const near = Math.abs(x) < 1.8, stop = near ? 0.05 + Math.abs(Math.sin(x * 9 + from)) * 0.5 : 9, side = x > 0 ? 1 : -1;
    if (near) z = 2.58;
    const f = this.host.spawn(`trepa${x}${this.time}`, 'runner', x, z, true);
    let y = from, bite = 0; const born = this.time;
    f.hold = { z: z - 2.22, reach: 0, side };
    f.hp = 40;
    f.script = (m: Foe & { sees?: boolean }, dt) => {
      m.sees = true;
      if (this.shed >= born) { y -= dt * 11; m.y = y; m.hp = Math.min(m.hp, 1); if (y < -45) { m.hp = 0; m.dead = true; } return 0; }
      y = Math.min(stop, y + (speed + (Math.abs(this.want - this.lift) > 0.01 ? -0.3 : 0)) * dt);
      m.x = x; m.z = z; m.y = y; m.yaw = Math.PI;
      if (y >= 8.98) { m.hp = 0; m.dead = true; if (m.root) m.root.visible = false; return 0; }
      if (near && y >= stop - 0.02) {
        m.hold!.reach = Math.min(1, m.hold!.reach + dt * 1.6);
        if ((bite += dt) > 1.7) { bite = 0; this.flicker = 0.5; storyAudio.clank(0.8); this.host.shake(0.3); this.dent = 1; this.host.sparks(x, 1.5 + y, 2.2, 14, '#ffcf8a', 2.6); if (Math.hypot(this.player.x - x, this.player.z - z) < 1.5) this.host.hurt(9); }
        return 0.4;
      }
      return 1;
    };
    return f;
  }
  /** agarrado às grades de uma janela lateral, com os braços para dentro */
  private clinger(side: number, z: number, from: number, speed: number): Foe {
    const x = side * 2.14, f = this.host.spawn(`janela${side}${z}${this.time}`, 'runner', x, z, true);
    let y = from, bite = 0;
    f.hp = 60;
    f.hold = { z: 0.34, reach: 0, side: z > this.player.z ? side : -side };
    f.script = (m: Foe & { sees?: boolean }, dt) => {
      m.sees = true;
      y = Math.min(0.12, y + speed * dt);
      m.x = x; m.z = z; m.y = y; m.yaw = -side * Math.PI / 2;
      if (y < 0.12) return 1;
      m.hold!.reach = Math.min(1, m.hold!.reach + dt * 1.6);
      if ((bite += dt) > 2.4) { bite = 0; storyAudio.glass(0.7); storyAudio.clank(0.5); this.host.shake(0.25); this.host.sparks(side * 1.78, 1.6, z, 10, '#cfe2e2', 2); if (Math.abs(this.player.x - side * 1.8) < 1.9 && Math.abs(this.player.z - z) < 1.3) this.host.hurt(6); }
      return 0.4;
    };
    return f;
  }
  /** 04:11 pela primeira vez: sem nome, sem objetivo, sem nada escrito */
  private *prologue(): Script {
    const again = this.ctx.save.reached > 0;
    this.veil = 'cut'; this.frozen = true; this.hurry = false;
    this.host.arm(['pistol'], { pistol: [10, 14] });
    this.pack = ['flamethrower'];
    const v = new THREE.Vector3();
    this.smoke(() => { const rig = this.host.mine(); return rig ? rig.nozzle.getWorldPosition(v) : null; });
    this.want = this.lift; this.dread = 0;
    // só o relógio, as cordas e a água contra o ferro
    const beats = again ? 3 : 6;
    this.plate = 'ELEVADOR DE SANTA JUSTA — 04:11';
    storyAudio.drone(beats / 2 + 3);
    for (let i = 0; i < beats && !this.hurry; i++) { storyAudio.beat(i / beats, i % 2 === 1); if (i % 6 === 3) storyAudio.lap(0.5 + i / beats); if (i === Math.max(0, beats - 4)) this.wrist = 1; yield* this.pause(0.5); }
    this.wrist = 1; this.want = 9; this.hurry = false;
    yield 0.6;
    this.plate = null; this.veil = 'none';
    storyAudio.motor(true);
    const a = this.wristShot();
    for (let i = 0; i < 6; i++) this.tick(((at: number) => (dt: number) => { if (at > 0 && (at -= dt) <= 0) storyAudio.beat(0.4 - at, i % 2 === 1); })(0.5 + i * 0.5));
    yield* this.film({ from: a.from, to: [a.from[0] * 0.98, a.from[1] - 0.01, a.from[2]], look: a.look, time: 3.2, fov: 27 });
    this.wrist = 0;
    const e = this.host.eye?.();
    if (e) yield* this.film({ from: a.from, to: e.from, look: a.look, lookTo: e.look, time: 3.6, fov: 27, fovTo: e.fov, arc: [0.25, 0.5] });
    this.frozen = false;
    // a lâmpada chia sempre que o cabo estremece
    let shiver = 1.2, live = true;
    this.tick((dt) => { if (!live || (shiver -= dt) > 0) return; shiver = this.out ? 5 + Math.random() * 4 : 2.2 + Math.random() * 2; storyAudio.strand(); this.host.shake(0.16); if (!this.out) { this.flicker = 0.7; storyAudio.sizzle(0.5); } });
    // alguém passa pelas vigas, do lado de fora, a caminho do telhado
    yield 2.4;
    storyAudio.scrape(); this.climber(2.35, 3.3, -3.4, 3.6);
    yield 1.5;
    storyAudio.creak(0.7); storyAudio.clank(0.5); this.host.shake(0.28); this.flicker = 0.8; storyAudio.sizzle(0.7);
    this.climber(-2.3, 3.4, -3.4, 4.2);
    yield 2.6;
    // o gerador falha um segundo
    this.want = this.lift; storyAudio.motor(false); storyAudio.clank(1.7); storyAudio.creak(1.3);
    this.host.shake(0.95); this.out = true; this.dread = 0.35;
    yield 1.1;
    storyAudio.scrape();
    let mob: Foe[] = [this.climber(-0.25, 2.62, -0.9, 0.9), this.climber(1.5, 3, -4.6, 0.75), this.climber(-1.55, 3, -6, 0.75)];
    yield 1.4;
    storyAudio.scrape(); storyAudio.shout();
    const left = () => { const q = this.host.ammo?.('pistol'); return q ? q.mag + q.reserve : 1; };
    const standing = () => mob.filter((m) => !m.dead && m.state !== 'ko' && m.hp > 0).length;
    const waves: Array<() => Foe[]> = [
      () => [this.clinger(-1, 0.35, -3.2, 1.3)],
      () => [this.clinger(1, -0.4, -3, 1.4), this.climber(0.9, 2.75, -6, 1.3)],
      () => [this.clinger(-1, -0.9, -3, 1.5), this.climber(-1, 2.75, -5, 1.4), this.climber(0.4, 2.75, -9, 1.5)],
      () => [this.clinger(1, 0.4, -3, 1.6), this.clinger(-1, 0.2, -6, 1.6)],
    ];
    for (const [i, w] of waves.entries()) {
      let t = 0; const from = this.time;
      yield () => { t = this.time - from; return left() <= 0 || (standing() === 0 && t > 4.5) || t > 26; };
      if (left() <= 0) break;
      this.dread = 0.45 + i * 0.13;
      storyAudio.scrape(); storyAudio.strand(); this.host.shake(0.3);
      mob = [...mob, ...w()];
    }
    const from = this.time;
    yield () => left() <= 0 || standing() === 0 || this.time - from > 26;
    // a última bala foi a anterior
    this.host.arm(['pistol'], { pistol: [0, 0] });
    this.dread = 1; this.dry = false; storyAudio.scrape();
    const side = Math.sin(this.host.yaw()) > 0 ? 1 : -1, z = Math.min(0.7, Math.max(-0.7, this.player.z + 0.2)), last = this.clinger(side, z, -2.4, 1.7);
    last.hp = 9999;
    yield () => last.y > 0;
    storyAudio.glass(1.2); storyAudio.shout(); this.host.shake(0.4); this.host.sparks(side * 1.78, 1.7, z, 40, '#d6e8e8', 3.5);
    const seen = this.time;
    yield () => this.dry || this.time - seen > 6;
    live = false;
    // rasga a fresta e atira-se para dentro, e nesse instante tudo volta
    let k = 0;
    // neste plano só pode haver um: os outros já caíram
    for (const m of this.host.foes()) if (m !== last) { m.hold = null; m.script = (q) => { q.y = -40; return 2; }; }
    last.hold = null;
    last.script = (m, dt) => { k = Math.min(0.95, k + dt * (k < 0.7 ? 1.5 : 0.8)); m.x = side * (2.14 - k * 1.15) + (side * this.player.x > 0.05 ? side * 0.3 : 0); m.y = 0.12 + Math.sin(k * Math.PI) * 0.4; m.z = z; m.lunge = Math.min(1, k * 1.8); m.yaw = -side * Math.PI / 2; return 0; };
    storyAudio.shout(true); storyAudio.glass(1.4);
    yield 0.24;
    this.out = false; this.flicker = 0; this.key = 0.42; this.surge = 0.12; this.strike(1); this.bolt(); this.host.lantern(false);
    // contraluz frio pela janela rasgada: a criatura recorta-se, a cara fica na sombra
    for (const [dx, y, dz, k] of [[2.3, 2.3, 0.7, 24], [2.3, 0.9, -0.8, 14]]) this.lamp(side * dx, y, z + dz, '#cfe2ff', k, 7);
    this.dread = 0;
    storyAudio.hush(3.2, 0.05);
    // o último instante, ao lado da cara dele: a criatura no ar, de mãos abertas, a encher o vão
    const P = this.player, eye: [number, number, number] = [P.x + side * 0.02, 1.54, P.z + 0.38];
    this.cine = { shots: [{ from: eye, to: [eye[0] - side * 0.1, 1.47, eye[2] + 0.03], look: [side * 1.5, 1.42, z], time: 3, fov: 54, fovTo: 48 }], i: 0, t: 0 };
    yield 0.36;
    this.cut('calar');
  }
  /** o raio sobre o Carmo, lá em cima */
  private bolt(): void {
    const q = [new THREE.Vector3(-26, 78, 30)]; for (let i = 1; i < 14; i++) q.push(new THREE.Vector3(-26 + (Math.random() - 0.5) * 9 + i * 0.7, 78 - i * 4.2, 30));
    this.root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q, false, 'catmullrom', 0.05), 60, 0.16, 5), new THREE.MeshBasicMaterial({ color: '#eaf4ff', fog: false })));
  }
  private *lever(text: string, spot = { x: 1.05, z: 1.5 }): Script { yield* this.use(spot, text, { r: 1.25, hold: 1.1, goal: text }); storyAudio.clank(); storyAudio.motor(true); }
  private *jam(at: number): Script {
    this.want = at;
    yield () => Math.abs(this.lift - at) < 0.02;
    storyAudio.clank(1.4); storyAudio.motor(false);
    this.host.shake(0.55); this.flicker = 1.6;
    yield 1.2;
  }
  protected *play(): Script {
    const T = 'TOMÁS';
    if (this.pass === 1) { yield* this.prologue(); return; }
    if (this.pass === 2) {
      this.host.arm(['flamethrower', 'pistol', 'axe', 'shotgun'], { flamethrower: [34, 0], pistol: [0, 0], shotgun: [2, 0] });
      this.flicker = 1;
      yield* this.film({ from: [-0.95, 1.42, 0.75], to: [-0.72, 1.32, 0.5], look: [0.05, 1.05, -0.3], time: 4.2, fov: 34 });
      this.say(T, 'Encravou outra vez.');
      yield* this.use({ x: -0.4, z: 0.6 }, 'Olhar para a mão', { r: 1.6, goal: 'A mão esquerda não fecha' });
      this.say(T, 'A palma está queimada através da luva.');
      this.say(T, 'Já não dói. Isso é mau sinal.');
      yield* this.film({ from: [-0.62, 1.32, this.player.z + 0.85], to: [-0.5, 1.2, this.player.z + 0.7], look: [this.player.x - 0.2, 1.05, this.player.z + 0.2], time: 5, fov: 26 });
      this.climber(-1.2, 2.75, -7, 1.5); this.climber(1.3, 2.75, -10, 1.6);
      this.say(T, 'Vêm pela grade.');
      yield* this.lever('Forçar o manípulo');
      this.want = 20;
      this.climber(0.2, 2.75, -9, 1.7);
      // alguém passa pelas vigas, do lado de fora, a caminho do telhado
    yield 2.4;
    storyAudio.scrape(); this.climber(2.35, 3.3, -3.4, 3.6);
    yield 1.5;
    storyAudio.creak(0.7); storyAudio.clank(0.5); this.host.shake(0.28); this.flicker = 0.8; storyAudio.sizzle(0.7);
    this.climber(-2.3, 3.4, -3.4, 4.2);
    yield 2.6;
      this.flicker = 2;
      this.cut('grade');
      return;
    }
    this.host.arm(['pistol', 'flamethrower', 'axe', 'shotgun'], { pistol: [10, 0], flamethrower: [88, 0], shotgun: [3, 2] });
    this.want = 9;
    yield* this.film({ from: [2.9, 0.7, 5.2], to: [1.9, 1.2, 4.4], look: [0, 1.3, 0], time: 4, fov: 44 });
    this.say(T, 'A Inês está lá em cima. Tem de estar.');
    this.goal('Aguentar até ao topo');
    yield 5;
    this.climber(3.6, 0.6, -9, 1.9); this.climber(-3.6, -0.8, -12, 2.1);
    yield* this.jam(11);
    this.say(T, 'Outra vez aqui. Eu sei como isto se solta.');
    this.climber(-1.1, 2.75, -6, 1.6); this.climber(1.1, 2.75, -9, 1.5);
    yield* this.lever('Forçar o manípulo');
    this.want = LANDING;
    yield 4;
    // a segunda cabina passa a descer
    this.say(T, 'A outra cabina vem a descer, vazia, com o chão molhado. Alguém subiu nela há pouco.');
    this.climber(0, 2.75, -11, 1.8);
    yield* this.jam(LANDING);
    this.say(T, 'Patamar. A grade não aguenta.');
    this.shed = this.time;
    storyAudio.shout(true);
    yield 1;
    this.gate('grade', null);
    this.grate.scale.x = 0.12; this.grate.position.x = -1.45;
    storyAudio.clank(1.5);
    for (const [x, z] of [[-1.6, 5.6], [1.4, 5.9], [0, 5.2]]) this.foe('runner', x, z, true);
    this.goal('Segurar o patamar');
    yield () => this.alive() === 0;
    this.foe('clicker', 0.6, 5.8, true); this.foe('runner', -1.5, 5.8, true);
    yield 0.4;
    yield () => this.alive() === 0;
    yield* this.lever('Fechar a grade e subir');
    this.grate.scale.x = 1; this.grate.position.x = 0;
    this.gate('grade', [[-1.7, 2.15, 1.7, 2.15]]);
    if (this.player.z > 1.9) this.host.put(0, 0.8);
    this.want = TOP;
    yield 5;
    this.say(T, 'Quatro anos a ouvir a mesma gravação. E ela estava dois minutos à minha frente.');
    yield () => this.lift > TOP - 0.05;
    storyAudio.clank();
    yield 1;
    this.cut('subida');
  }
}
