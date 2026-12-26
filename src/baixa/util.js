import * as THREE from 'three';
import { encolher } from '../ue5/render/leve';

export const rng = s => () => (s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), ((s ^ s >>> 14) >>> 0) / 4294967296);
export const hash = n => rng(n * 2654435761 | 0)();
export const pick = (a, r) => a[Math.floor(r * a.length) % a.length];

export function canvas(w, h = w) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
export function texture(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(encolher(c));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

/** Acumula quads e triângulos numa só geometria. */
export class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get empty() { return !this.i.length; }
  /** a,b,c,d no sentido anti-horário visto de fora */
  quad(a, b, c, d, col, uv = [0, 0, 1, 1]) {
    const o = this.p.length / 3;
    if (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]) b = c.map((v, k) => (v + b[k]) / 2); // triângulo: a normal não pode ser nula
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1;
    x /= l; y /= l; z /= l;
    this.p.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) { this.n.push(x, y, z); this.c.push(col.r, col.g, col.b); }
    this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** caixa orientada: centro (x,y,z), eixo direito (rx,rz), dimensões w,h,d */
  box(x, y, z, rx, rz, w, h, d, col) {
    const fx = -rz, fz = rx, P = (a, b, c) => [x + rx * a * w / 2 + fx * c * d / 2, y + b * h / 2, z + rz * a * w / 2 + fz * c * d / 2];
    this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), col);
    this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), col);
    this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), col);
    this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), col);
    this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), col);
    this.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), col);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
  mesh(mat, cast = true) {
    const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = true; return m;
  }
}

/** Junta geometrias simples (posição, normal, uv) já transformadas. */
export function merge(list) {
  const P = [], N = [], U = [];
  for (let g of list) {
    if (g.index) g = g.toNonIndexed();
    P.push(g.attributes.position.array); N.push(g.attributes.normal.array); U.push(g.attributes.uv.array);
  }
  const cat = a => { const o = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(cat(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(cat(N), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(cat(U), 2));
  return g;
}
export const boxAt = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
