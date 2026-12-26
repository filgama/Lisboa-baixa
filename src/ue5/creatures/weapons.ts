/** Armas: modelos convertidos por `tools/models`, com os acessórios das fichas montados por cima. Origem na mão que dispara; +z cano, +y cima, +x esquerda. */
import * as THREE from 'three';
import type { WeaponId } from '../../game/gameRules';
import { gunFile } from '../models/library';
import { Sculpture, noise, rand, rgb, type Base, type V3 } from './sculpt';

const STEEL = rgb('#4a4d50'), DARK = rgb('#232527'), WORN = rgb('#74777a'), WOOD = rgb('#7a4526'), WALNUT = rgb('#53301f'), ASH = rgb('#a5763f');
const BRASS = rgb('#b98d3e'), COPPER = rgb('#a8623a'), RED = rgb('#9c2420'), SHELL = rgb('#a02a26'), TAPE = rgb('#4c4a3c'), RUBBER = rgb('#1b1b1c'), CLOTH = rgb('#8f8468'), RUST = rgb('#6d4a35');
const M = 4, W = 5, C = 2, S3 = 3;

class Kit extends Sculpture {
  constructor(base?: Base) { super([], base); }
  box(p: V3, d: V3, c: V3, m = M, rough = 0.42, r: V3 = [0, 0, 0]) { this.add(new THREE.BoxGeometry(...d).applyMatrix4(mat(p, r)), 0, c, m, rough); }
  /** cilindro ao longo de z (ou rodado) */
  rod(p: V3, r0: number, r1: number, l: number, c: V3, m = M, rough = 0.36, r: V3 = [0, 0, 0], open = false, n = 18) { this.add(new THREE.CylinderGeometry(r1, r0, l, n, 1, open).rotateX(Math.PI / 2).applyMatrix4(mat(p, r)), 0, c, m, rough); }
  ring(p: V3, R: number, t: number, c: V3, m = M, r: V3 = [0, 0, 0], arc = Math.PI * 2, sx = 1) { this.add(new THREE.TorusGeometry(R, t, 7, 22, arc).scale(sx, 1, 1).applyMatrix4(mat(p, r)), 0, c, m, 0.4); }
  /** perfil no plano (z, y), com espessura em x */
  slab(pts: Array<[number, number]>, w: number, c: V3, m = M, rough = 0.42, x = 0, bevel = 0.003, curve = false) {
    const s = new THREE.Shape();
    if (curve) { s.moveTo(...pts[0]); s.splineThru([...pts.slice(1), pts[0]].map((p) => new THREE.Vector2(...p))); } else pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
    const b = Math.min(bevel, w / 2.2);
    this.add(new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -(w - 2 * b) / 2).rotateY(-Math.PI / 2).translate(x, 0, 0), 0, c, m, rough);
  }
  tube(pts: V3[], r: number, c: V3, m = M, rough = 0.45, n = 26) { this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 7), 0, c, m, rough); }
  /** voltas de fita ou corda em torno de um eixo z local */
  wrap(p: V3, rx: number, ry: number, l: number, turns: number, c: V3, w: number, r: V3 = [0, 0, 0], seed = 1) {
    const R = rand(seed);
    for (let i = 0; i < turns; i++) {
      const g = new THREE.CylinderGeometry(1, 1, w, 16, 1, true).scale(rx + R() * 0.0012, 1, ry + R() * 0.0012).rotateX(Math.PI / 2 + (R() - 0.5) * 0.5).translate(0, 0, ((i + 0.5) / turns - 0.5) * l).applyMatrix4(mat(p, r));
      const k = 0.7 + R() * 0.5;
      this.add(g, 0, [c[0] * k, c[1] * k, c[2] * k], C, 0.92);
    }
  }
  rope(p: V3, rx: number, ry: number, l: number, turns: number, r: V3 = [0, 0, 0], c = rgb('#6d6244')) {
    const P: V3[] = [];
    for (let i = 0; i <= turns * 10; i++) { const a = (i / 10) * Math.PI * 2; P.push([Math.cos(a) * rx, Math.sin(a) * ry, (i / (turns * 10) - 0.5) * l + Math.sin(a * 0.5) * 0.002]); }
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((q) => new THREE.Vector3(...q))), turns * 12, 0.0028, 5).applyMatrix4(mat(p, r)), 0, c, C, 0.95);
  }
}
const mat = (p: V3, r: V3) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1));

const shell = (k: Kit, p: V3, r: V3, l = 0.058) => {
  const m = mat([0, 0, 0], r), v = (z: number): V3 => { const q = new THREE.Vector3(0, 0, z).applyMatrix4(m); return [p[0] + q.x, p[1] + q.y, p[2] + q.z]; };
  k.rod(v(l * 0.12), 0.0098, 0.0096, l * 0.76, SHELL, S3, 0.5, r, false, 14);
  k.rod(v(-l * 0.36), 0.0102, 0.0102, l * 0.24, BRASS, M, 0.3, r, false, 14);
  k.rod(v(-l * 0.49), 0.0114, 0.0114, 0.0022, BRASS, M, 0.3, r, false, 14);
};

function pistol(k: Kit) {
  // lanterna debaixo do cano, presa com fita
  const y = 0.014, z = 0.122;
  k.box([0, y + 0.0145, z - 0.004], [0.017, 0.011, 0.05], DARK, M, 0.5);
  k.rod([0, y, z - 0.006], 0.0118, 0.0118, 0.056, DARK, M, 0.5); k.rod([0, y, z + 0.03], 0.0122, 0.0158, 0.022, DARK, M, 0.45); k.rod([0, y, z + 0.046], 0.0158, 0.0158, 0.012, DARK, M, 0.45);
  k.rod([0, y, z + 0.0525], 0.0132, 0.0132, 0.001, [0.55, 0.55, 0.38], S3, 0.1); k.rod([0, y, z - 0.038], 0.0095, 0.0112, 0.012, RUBBER, S3, 0.8);
  for (let i = 0; i < 5; i++) k.ring([0, y, z - 0.024 + i * 0.0035], 0.0118, 0.0009, STEEL);
  k.box([0.0135, y + 0.012, z - 0.01], [0.004, 0.009, 0.014], STEEL, M, 0.4);
  for (const s of [-1, 1]) k.box([s * 0.0126, y + 0.026, z - 0.012], [0.0014, 0.05, 0.015], TAPE, C, 0.85, [0.06 * s, 0, 0]);
  k.box([0, 0.0668, z - 0.012], [0.026, 0.0014, 0.015], TAPE, C, 0.85); k.wrap([0, y, z - 0.012], 0.0128, 0.0128, 0.012, 1, TAPE, 0.015);
  // fita no punho e cordão
  k.wrap([0, -0.032, -0.016], 0.0172, 0.0265, 0.018, 2, TAPE, 0.013, [Math.PI / 2 + 0.24, 0, 0]);
  k.rope([0, -0.079, -0.043], 0.005, 0.005, 0.02, 3, [Math.PI / 2, 0, 0]); k.tube([[0, -0.088, -0.044], [0.004, -0.1, -0.05], [-0.003, -0.115, -0.046]], 0.0026, rgb('#6d6244'), C, 0.95);
}

function shotgun(k: Kit) {
  // calha, porta-cartuchos, fita e corda
  k.box([0, 0.0635, 0.15], [0.017, 0.005, 0.17], DARK); for (let i = 0; i < 14; i++) k.box([0, 0.0675, 0.07 + i * 0.0123], [0.0185, 0.0045, 0.0065], DARK);
  k.box([0.0185, 0.03, 0.15], [0.005, 0.04, 0.155], RUBBER, C, 0.9);
  for (let i = 0; i < 6; i++) { const z = 0.087 + i * 0.0252; shell(k, [0.0305, 0.03, z], [-Math.PI / 2, 0, 0], 0.062); k.rod([0.0305, 0.03, z], 0.0112, 0.0112, 0.024, RUBBER, C, 0.9, [Math.PI / 2, 0, 0], true, 14); }
  k.wrap([0, 0.0235, 0.455], 0.0222, 0.0262, 0.05, 3, TAPE, 0.022);
  k.wrap([0, -0.03, -0.17], 0.0225, 0.0545, 0.055, 4, TAPE, 0.02, [0.1, 0, 0], 5); k.rope([0, -0.036, -0.222], 0.0235, 0.0615, 0.03, 6, [0.1, 0, 0]);
  k.ring([0, 0.004, 0.545], 0.008, 0.0018, WORN, M, [0, Math.PI / 2, 0]);
}

function rifle(k: Kit) {
  // panos no cano, no punho e na luneta; cartucheira na coronha
  k.wrap([0, 0.034, 0.44], 0.0245, 0.031, 0.05, 4, CLOTH, 0.02); k.wrap([0, -0.003, -0.072], 0.0225, 0.0325, 0.05, 4, CLOTH, 0.018, [0.3, 0, 0], 8);
  k.wrap([0.002, 0.1075, 0.205], 0.0172, 0.0172, 0.024, 2, CLOTH, 0.013);
  k.box([0.021, -0.022, -0.145], [0.004, 0.07, 0.11], rgb('#4d2a1c'), C, 0.7, [0.1, 0, 0]); k.wrap([0, -0.026, -0.145], 0.0232, 0.05, 0.085, 2, rgb('#4d2a1c'), 0.014, [0.1, 0, 0], 4);
  for (let i = 0; i < 5; i++) { const z = -0.183 + i * 0.019; k.rod([0.0275, -0.02, z], 0.0048, 0.0048, 0.045, BRASS, M, 0.3, [Math.PI / 2, 0, 0], false, 10); k.rod([0.0275, 0.009, z], 0.0008, 0.0036, 0.014, COPPER, M, 0.35, [Math.PI / 2, 0, 0], false, 10); }
}

function axe(k: Kit) {
  // talas de aço com rebites, arame e coleira de picos
  for (const s of [-1, 1]) { k.box([s * 0.0155, 0.44, 0.012], [0.0045, 0.15, 0.024], RUST, M, 0.6, [-0.03, 0, 0]); for (const d of [0.385, 0.44, 0.495]) k.rod([s * 0.0195, d, 0.012], 0.0055, 0.0045, 0.005, WORN, M, 0.4, [0, (s * Math.PI) / 2, 0], false, 8); }
  k.rope([0, 0.475, 0.013], 0.0205, 0.0285, 0.045, 5, [Math.PI / 2, 0, 0], rgb('#3a3a3a')); k.rope([0, 0.27, 0.0], 0.017, 0.024, 0.04, 6, [Math.PI / 2, 0, 0]);
  const y = -0.205, z = 0.002;
  k.rod([0, y, z], 0.0235, 0.0235, 0.026, RUST, M, 0.5, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; k.spike({ at: [Math.cos(a) * 0.021, y, z + Math.sin(a) * 0.021], dir: [Math.cos(a), 0, Math.sin(a)], len: 0.026, r: 0.006, bone: 0, base: STEEL, tip: WORN, mat: M, rough: 0.35 }); }
}

function flamethrower(k: Kit) {
  // pano resistente ao calor com arame, e linha de ignição em cobre
  const y = 0.167;
  k.rod([0, y, 0.475], 0.0225, 0.0225, 0.125, rgb('#8f8468'), C, 0.95); k.wrap([0, y, 0.475], 0.0235, 0.0235, 0.135, 7, rgb('#a29a86'), 0.027, [0, 0, 0], 3);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.ring([0, y, 0.43 + i * 0.03], 0.0246, 0.0014, rgb('#3b2c22'), S3, [0, s * 0.55, 0]);
  k.tube([[0.02, y - 0.02, 0.4], [0.026, y - 0.03, 0.47], [0.024, y - 0.036, 0.56], [0.02, y - 0.034, 0.65], [0.008, y - 0.024, 0.7]], 0.0038, COPPER, M, 0.3);
}

/** faca do nível do hospital e do golpe rápido */
function knife(k: Kit) {
  k.rod([0, 0, 0], 0.0145, 0.0135, 0.12, rgb('#5a3a28'), C, 0.7, [-Math.PI / 2, 0, 0]); k.box([0, 0.064, 0], [0.012, 0.01, 0.045], DARK);
  k.slab([[-0.014, 0.068], [0.016, 0.068], [0.018, 0.18], [0.0, 0.24], [-0.014, 0.17]], 0.006, rgb('#aeb4b8'), M, 0.2, 0, 0.0025);
}

const MAKE: Record<WeaponId, (k: Kit) => void> = { pistol, shotgun, rifle, axe, flamethrower, knife };
const cache = new Map<WeaponId, THREE.BufferGeometry>();
/** precisa de `loadLibrary()` feito */
export function weaponGeometry(id: WeaponId): THREE.BufferGeometry {
  let g = cache.get(id);
  if (!g) {
    const base = id === 'knife' ? undefined : gunFile(id).parts.hi, k = new Kit(base);
    MAKE[id](k);
    // desgaste dos acessórios
    for (let i = base ? base.pos.length / 3 : 0; i < k.pos.length / 3; i++) {
      if (k.srf[i * 2] !== M) continue;
      const f = 0.8 + 0.45 * noise(k.pos[i * 3] * 60, k.pos[i * 3 + 1] * 60, k.pos[i * 3 + 2] * 60 + 11);
      for (let c = 0; c < 3; c++) k.col[i * 3 + c] *= f * (c === 0 ? 1.03 : 1);
    }
    g = k.geometry();
    cache.set(id, g);
  }
  return g;
}
/** boca do cano, no referencial da arma */
export const MUZZLE: Record<WeaponId, V3> = { pistol: [0, 0.058, 0.185], shotgun: [0, 0.052, 0.745], rifle: [0, 0.052, 0.83], axe: [0, 0.56, 0.1], flamethrower: [0, 0.165, 0.72], knife: [0, 0.2, 0] };
/** onde pousa a mão esquerda */
export const SUPPORT: Partial<Record<WeaponId, V3>> = { shotgun: [0.01, 0.004, 0.41], rifle: [0.01, 0.018, 0.34], flamethrower: [0.006, 0.135, 0.4], axe: [0, 0.17, 0] };
