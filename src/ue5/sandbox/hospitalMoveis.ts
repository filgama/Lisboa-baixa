/** O que no hospital é feito à medida: gerador, balcão das enfermeiras, frigorífico da farmácia, portas, corrimões e fetos. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type M = THREE.MeshStandardMaterial;
const std = (color: string, roughness: number, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}): M => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
const steel = std('#8d938f', 0.38, 0.55), dark = std('#23282a', 0.55, 0.4), black = std('#121415', 0.8), green = std('#4c6150', 0.55, 0.3), yellow = std('#c79a22', 0.6, 0.1), cream = std('#c9c8b8', 0.5), laminate = std('#8fa39a', 0.45), red = std('#a02a20', 0.45), brass = std('#a8894a', 0.4, 0.7);

/** junta as peças por material: um envio por cor, seja qual for o pormenor */
class Kit {
  private readonly by = new Map<M, THREE.BufferGeometry[]>();
  add(m: M, g: THREE.BufferGeometry, x = 0, y = 0, z = 0): this { const q = g.index ? g.toNonIndexed() : g; q.translate(x, y, z); (this.by.get(m) ?? this.by.set(m, []).get(m)!).push(q); return this; }
  box(m: M, x: number, y: number, z: number, w: number, h: number, d: number, r = 0): this { return this.add(m, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), x, y, z); }
  rod(m: M, x: number, y: number, z: number, r: number, l: number, axis: 'x' | 'y' | 'z' = 'y', n = 16): this { const g = new THREE.CylinderGeometry(r, r, l, n); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return this.add(m, g, x, y, z); }
  into(g: THREE.Group): THREE.Group { for (const [m, l] of this.by) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = o.receiveShadow = true; g.add(o); } return g; }
}
const group = (x: number, y: number, z: number): THREE.Group => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };

/** gerador de socorro a gasóleo, 2,3 m, com canópia, radiador, escape e quadro de comando */
export function gerador(x: number, z: number): THREE.Group {
  const k = new Kit();
  for (const s of [-1, 1]) { k.box(dark, 0, 0.11, s * 0.5, 2.36, 0.2, 0.12); for (const e of [-0.95, 0.95]) k.box(black, e, 0.02, s * 0.5, 0.16, 0.04, 0.18); }
  for (const e of [-1.1, -0.4, 0.4, 1.1]) k.box(dark, e, 0.12, 0, 0.1, 0.14, 0.95);
  k.box(dark, 0, 0.26, 0, 2.2, 0.1, 1.06, 0.02).box(green, 0, 0.8, 0, 2.1, 0.98, 0.94, 0.035).box(green, 0, 1.32, 0, 2.16, 0.07, 1.02, 0.02);
  for (const s of [-1, 1]) {
    const Z = s * 0.475;
    for (const e of [-0.62, 0.08]) {
      // portas da canópia: aba saliente, dobradiças, fecho e persianas
      k.box(green, e, 0.8, Z, 0.64, 0.84, 0.03, 0.012); for (const y of [0.5, 1.1]) k.rod(steel, e - 0.32, y, Z + s * 0.018, 0.012, 0.11);
      k.box(black, e + 0.25, 0.8, Z + s * 0.018, 0.05, 0.14, 0.012).box(steel, e + 0.25, 0.82, Z + s * 0.028, 0.02, 0.08, 0.016);
      for (let i = 0; i < 9; i++) { k.add(green, new THREE.BoxGeometry(0.4, 0.05, 0.012).rotateX(s * 0.7), e - 0.03, 0.52 + i * 0.05, Z + s * 0.026); k.box(black, e - 0.03, 0.505 + i * 0.05, Z + s * 0.0165, 0.4, 0.016, 0.004); }
    }
    for (const e of [-1, 1]) k.add(steel, new THREE.TorusGeometry(0.05, 0.013, 8, 18), e * 0.7, 1.4, s * 0.38);
  }
  // radiador na testa: caixilho, favos e ventoinha
  k.box(dark, 1.065, 0.8, 0, 0.05, 0.9, 0.86, 0.01).box(black, 1.093, 0.8, 0, 0.008, 0.8, 0.76); for (let i = 0; i < 24; i++) k.box(steel, 1.105, 0.42 + i * 0.033, 0, 0.012, 0.006, 0.76);
  for (const r of [0.12, 0.22, 0.32]) k.add(steel, new THREE.TorusGeometry(r, 0.006, 6, 36).rotateY(Math.PI / 2), 1.116, 0.8, 0); for (const a of [0, 1, 2, 3]) k.add(steel, new THREE.BoxGeometry(0.008, 0.66, 0.012).rotateX((a / 4) * Math.PI), 1.116, 0.8, 0);
  // comando na outra testa, com mostradores, botões e paragem de emergência
  k.box(cream, -1.07, 0.98, 0, 0.05, 0.5, 0.7, 0.015); for (const e of [-0.22, 0, 0.22]) { k.rod(black, -1.1, 1.1, e, 0.07, 0.03, 'x', 28).rod(cream, -1.117, 1.1, e, 0.058, 0.004, 'x', 28); k.add(red, new THREE.BoxGeometry(0.004, 0.05, 0.005).rotateX(e * 2 + 0.6), -1.121, 1.115, e); }
  for (let i = 0; i < 4; i++) k.rod([green, yellow, black, red][i], -1.103, 0.9, -0.24 + i * 0.13, 0.018, 0.022, 'x'); k.rod(yellow, -1.1, 0.8, 0.24, 0.045, 0.01, 'x', 24).rod(red, -1.115, 0.8, 0.24, 0.03, 0.035, 'x', 20);
  // tomadas de força e cabo
  for (const e of [-0.2, 0]) k.rod(dark, -1.1, 0.5, e, 0.045, 0.06, 'x', 20); k.add(black, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-1.12, 0.5, -0.2), new THREE.Vector3(-1.3, 0.3, -0.24), new THREE.Vector3(-1.45, 0.03, -0.1), new THREE.Vector3(-1.7, 0.025, 0.5), new THREE.Vector3(-1.2, 0.025, 0.95), new THREE.Vector3(-0.3, 0.025, 0.85)]), 40, 0.022, 10));
  // escape: coletor, silenciador deitado, chaminé com tampa
  k.rod(dark, -0.3, 1.52, -0.2, 0.13, 0.75, 'x', 24); for (const e of [-0.66, 0.06]) k.add(steel, new THREE.TorusGeometry(0.132, 0.01, 6, 28).rotateY(Math.PI / 2), e, 1.52, -0.2);
  k.rod(dark, 0.02, 1.38, -0.2, 0.045, 0.12).rod(dark, -0.65, 2.05, -0.2, 0.055, 1.05, 'y', 20).add(steel, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20).rotateZ(0.5), -0.68, 2.6, -0.2);
  k.rod(dark, 0.6, 1.39, 0.1, 0.05, 0.05).rod(yellow, 0.6, 1.42, 0.1, 0.06, 0.03, 'y', 24);
  for (let i = 0; i < 7; i++) k.add(i % 2 ? black : yellow, new THREE.BoxGeometry(0.1, 0.1, 0.004), -0.9 + i * 0.1, 0.26, 0.534);
  return k.into(group(x, 0, z));
}

/** balcão do posto de enfermagem: painéis em laminado, rodapé recolhido, tampo de borda redonda */
export function balcao(x: number, z: number): THREE.Group {
  const k = new Kit();
  k.box(black, 0, 0.05, 0, 1.98, 0.1, 0.82).box(cream, 0, 0.5, 0, 2.1, 0.82, 0.92, 0.012).box(laminate, 0, 0.965, 0, 2.24, 0.045, 1.08, 0.018).box(steel, 0, 0.935, 0, 2.22, 0.014, 1.06);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.box(laminate, -0.68 + i * 0.68, 0.5, s * 0.465, 0.64, 0.74, 0.018, 0.006);
    k.box(steel, 0, 0.2, s * 0.482, 2.08, 0.09, 0.014, 0.005); k.box(laminate, s * 1.055, 0.5, 0, 0.018, 0.74, 0.86, 0.006);
  }
  // do lado de dentro: gavetas
  for (let i = 0; i < 3; i++) { k.box(cream, 0.68, 0.74 - i * 0.2, -0.48, 0.6, 0.18, 0.02, 0.006).rod(steel, 0.68, 0.76 - i * 0.2, -0.505, 0.008, 0.2, 'x'); }
  return k.into(group(x, 0, z));
}

/** frigorífico de farmácia de duas portas de vidro, com prateleiras cheias; a luz lá dentro é o que ilumina a sala */
export function frigorifico(x: number, z: number): THREE.Group {
  const k = new Kit(), back = std('#c4e6ea', 0.6, 0, { emissive: '#5fb4c6', emissiveIntensity: 0.38 }), tube = std('#ffffff', 0.4, 0, { emissive: '#bdf1ff', emissiveIntensity: 2.6 });
  const packs = ['#e8e6dc', '#c9d7df', '#5b86a8', '#b4584a', '#6c9a72', '#d8c26a'].map((c) => std(c, 0.7));
  k.box(cream, 0, 0.17, 0, 2.2, 0.34, 0.95, 0.015).box(cream, 0, 2.2, 0, 2.2, 0.3, 0.95, 0.015).box(back, 0, 1.2, -0.44, 2.1, 1.74, 0.03);
  for (const e of [-1, 1]) k.box(cream, e * 1.07, 1.2, 0, 0.06, 1.74, 0.95); k.box(cream, 0, 1.2, -0.02, 0.04, 1.74, 0.86).box(tube, 0, 2.02, 0.3, 2, 0.025, 0.04);
  for (let i = 0; i < 13; i++) k.box(black, 0, 0.07 + i * 0.018, 0.477, 1.9, 0.006, 0.004); k.box(dark, 0, 2.22, 0.478, 0.5, 0.12, 0.01).box(tube, 0, 2.22, 0.485, 0.14, 0.05, 0.004);
  let n = 3; const R = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let s = 0; s < 5; s++) {
    const y = 0.38 + s * 0.33; k.box(steel, 0, y, -0.03, 2.06, 0.012, 0.76); k.box(steel, 0, y + 0.012, 0.35, 2.06, 0.03, 0.006);
    for (const e of [-1, 1]) for (let a = 0.08; a < 0.9;) {
      const w = 0.05 + R() * 0.09, h = 0.06 + R() * 0.16, m = packs[Math.floor(R() * packs.length)]; if (R() < 0.8) { if (R() < 0.25) k.rod(m, e * (a + w / 2 + 0.04), y + h / 2 + 0.01, 0.2 - R() * 0.2, w * 0.4, h, 'y', 14); else { k.box(m, e * (a + w / 2 + 0.04), y + h / 2 + 0.008, 0.18 - R() * 0.2, w, h, 0.16); k.box(packs[Math.floor(R() * 2)], e * (a + w / 2 + 0.04), y + h * 0.6, 0.262 - 0.0, w * 0.7, h * 0.2, 0.002); } }
      a += w + 0.012;
    }
  }
  const g = group(x, 0, z), glass = std('#cfeef2', 0.06, 0, { transparent: true, opacity: 0.16, depthWrite: false });
  for (const e of [-1, 1]) {
    for (const [px, py, w, h] of [[0.53, 2.03, 1.02, 0.05], [0.53, 0.37, 1.02, 0.05], [0.04, 1.2, 0.05, 1.7], [1.02, 1.2, 0.05, 1.7]]) k.box(steel, e * px, py, 0.46, w, h, 0.05, 0.008);
    k.rod(steel, e * 0.12, 1.2, 0.53, 0.013, 0.7); for (const y of [0.9, 1.5]) k.rod(steel, e * 0.12, y, 0.505, 0.009, 0.05, 'z');
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 1.62), glass); p.position.set(e * 0.53, 1.2, 0.462); g.add(p);
  }
  return k.into(g);
}

/** folha de porta corta-fogo, virada para os dois lados: óculo aramado, barra antipânico, chapa de proteção, rebites */
export function porta(w: number, h: number, tone: '#8a8f86' | '#7d4a34' | string, leaves = 2, bar = true): THREE.Group {
  const k = new Kit(), skin = std(tone, 0.5, 0.3), glass = std('#1d2a2b', 0.12, 0.2), lw = w / leaves, g = new THREE.Group();
  for (let i = 0; i < leaves; i++) {
    const x = -w / 2 + lw * (i + 0.5), e = leaves === 1 ? 1 : i ? -1 : 1; k.box(skin, x, h / 2, 0, lw - 0.012, h - 0.02, 0.07, 0.01);
    for (const s of [-1, 1]) {
      const Z = s * 0.04; k.box(steel, x, 0.2, Z, lw - 0.1, 0.32, 0.006).box(skin, x, h * 0.32 + 0.12, Z, lw - 0.26, h * 0.2, 0.012, 0.004);
      k.box(steel, x + e * lw * 0.12, h * 0.74, Z, 0.34, 0.62, 0.016, 0.006).box(glass, x + e * lw * 0.12, h * 0.74, Z + s * 0.007, 0.27, 0.55, 0.006); for (let a = 1; a < 6; a++) k.box(steel, x + e * lw * 0.12, h * 0.74 - 0.275 + a * 0.092, Z + s * 0.0105, 0.27, 0.002, 0.002); for (let a = 1; a < 3; a++) k.box(steel, x + e * lw * 0.12 - 0.135 + a * 0.09, h * 0.74, Z + s * 0.0105, 0.002, 0.55, 0.002);
      if (bar) { k.rod(red, x, 1.05, Z + s * 0.075, 0.017, lw - 0.3, 'x'); for (const q of [-1, 1]) k.box(dark, x + q * (lw / 2 - 0.15), 1.05, Z + s * 0.035, 0.06, 0.13, 0.07, 0.01); }
      for (const y of [0.09, 0.31]) for (let a = 0; a < 5; a++) k.rod(steel, x - lw / 2 + 0.09 + (a * (lw - 0.18)) / 4, y, Z + s * 0.005, 0.009, 0.006, 'z', 10);
    }
    for (const y of [0.3, h / 2, h - 0.3]) k.rod(brass, x - e * (lw / 2 - 0.01), y, 0.045, 0.014, 0.14);
  }
  return k.into(g);
}
/** quadro elétrico de parede, frente virada a +x */
export function quadro(): THREE.Group {
  const k = new Kit(); k.box(cream, 0, 0, 0, 0.2, 0.74, 0.56, 0.015).box(cream, 0.108, 0, 0, 0.02, 0.68, 0.5, 0.008).box(yellow, 0.12, -0.02, 0, 0.003, 0.13, 0.14).add(black, new THREE.ConeGeometry(0.028, 0.08, 3).rotateX(Math.PI).scale(0.05, 1, 1), 0.122, -0.02, 0);
  k.box(dark, 0.125, -0.02, 0.2, 0.014, 0.12, 0.035).rod(steel, 0.12, 0.27, -0.255, 0.008, 0.08).rod(steel, 0.12, -0.27, -0.255, 0.008, 0.08); for (const e of [-0.12, 0, 0.12]) { k.rod(dark, 0, 0.8, e, 0.017, 0.88); k.rod(steel, 0, 0.39, e, 0.026, 0.04); }
  return k.into(new THREE.Group());
}
/** corrimão de hospital: perfil de vinil com friso e apoios, encostado a uma parede ao longo de z; `s` = lado para onde sai */
export function corrimao(x: number, z: number, l: number, s: 1 | -1): THREE.Group {
  const k = new Kit(); k.box(laminate, s * 0.075, 1.0, 0, 0.04, 0.14, l, 0.018).box(cream, s * 0.097, 1.0, 0, 0.004, 0.03, l); for (let a = -l / 2 + 0.4; a < l / 2; a += 1.2) k.box(steel, s * 0.03, 1.0, a, 0.06, 0.06, 0.05, 0.01); for (const e of [-1, 1]) k.box(dark, s * 0.05, 1.0, e * (l / 2), 0.09, 0.15, 0.04, 0.015);
  return k.into(group(x, 0, z));
}
/** fronde de feto: nervura e pares de pínulas que diminuem para a ponta; 1 m, arqueada */
export function fronde(): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], curve = (t: number): [number, number] => [t * (1 - 0.18 * t), t * t * 0.5];
  const leaf = (t: number, s: number) => {
    const [y, z] = curve(t), l = 0.2 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.7 * (1 - t * 0.55) + 0.012, w = 0.021 * (1.25 - t * 0.7), n = 4;
    const P = (a: number, e: number): [number, number, number] => { const q = Math.sin(Math.PI * Math.min(1, a * 0.86 + 0.14)); return [s * a * l, y + a * l * 0.34 + e * w * q, z + a * a * l * 0.35 - Math.abs(e) * 0.006]; };
    for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const a = i / n, b = (i + 1) / n, q = [P(a, 0), P(b, 0), P(b, e), P(a, 0), P(b, e), P(a, e)]; for (const v of q) { pos.push(...v); uv.push(0, 0); } }
  };
  for (let i = 1; i < 26; i++) for (const s of [-1, 1]) leaf(i / 26, s);
  for (let i = 0; i < 12; i++) { const a = curve(i / 12), b = curve((i + 1) / 12), r = 0.006; for (const v of [[-r, a[0], a[1]], [r, a[0], a[1]], [r, b[0], b[1]], [-r, a[0], a[1]], [r, b[0], b[1]], [-r, b[0], b[1]]]) { pos.push(...v); uv.push(0, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
