/** Armas das fichas de modelo. Origem na mão que dispara; +z cano, +y cima, +x esquerda. */
import * as THREE from 'three';
import type { WeaponId } from '../../game/gameRules';
import { Sculpture, noise, rand, rgb, type V3 } from './sculpt';

const STEEL = rgb('#4a4d50'), DARK = rgb('#232527'), WORN = rgb('#74777a'), WOOD = rgb('#7a4526'), WALNUT = rgb('#53301f'), ASH = rgb('#a5763f');
const BRASS = rgb('#b98d3e'), COPPER = rgb('#a8623a'), RED = rgb('#9c2420'), SHELL = rgb('#a02a26'), TAPE = rgb('#4c4a3c'), RUBBER = rgb('#1b1b1c'), CLOTH = rgb('#8f8468'), RUST = rgb('#6d4a35');
const M = 4, W = 5, C = 2, S3 = 3;

class Kit extends Sculpture {
  constructor() { super([]); }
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

function pistol(k: Kit) {
  const y = 0.062;
  k.slab([[-0.062, y - 0.012], [-0.056, y + 0.018], [0.155, y + 0.018], [0.158, y + 0.012], [0.158, y - 0.004], [0.112, y - 0.004], [0.098, y - 0.013]], 0.027, STEEL, M, 0.34);
  k.rod([0, y + 0.006, 0.155], 0.0095, 0.0095, 0.012, WORN); k.rod([0, y + 0.006, 0.1615], 0.0062, 0.0062, 0.002, [0.004, 0.004, 0.004], S3, 0.9);
  k.rod([0, y - 0.012, 0.125], 0.0085, 0.0085, 0.07, DARK); // haste de recuo
  k.slab([[-0.07, y - 0.012], [0.098, y - 0.013], [0.096, y - 0.03], [0.03, y - 0.031], [0.018, y - 0.05], [0.006, -0.062], [-0.036, -0.07], [-0.048, 0.01], [-0.056, y - 0.028], [-0.074, y - 0.02]], 0.022, DARK, M, 0.45);
  k.box([-0.0135, y + 0.008, 0.04], [0.002, 0.014, 0.042], WORN); // janela de ejeção
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box([s * 0.0136, y + 0.002, -0.05 + i * 0.0036], [0.0014, 0.024, 0.0017], DARK);
  k.box([0, y + 0.022, 0.146], [0.0035, 0.007, 0.01], DARK); k.box([0, y + 0.022, -0.046], [0.02, 0.009, 0.014], DARK);
  for (const s of [-1, 1]) k.box([s * 0.0055, y + 0.0235, -0.0535], [0.0026, 0.0026, 0.001], [0.12, 0.7, 0.18], S3, 0.3);
  k.slab([[-0.062, y - 0.002], [-0.072, y + 0.014], [-0.086, y + 0.02], [-0.083, y + 0.012], [-0.07, y - 0.004]], 0.008, STEEL);
  k.ring([0, 0.012, 0.03], 0.019, 0.0026, DARK, M, [0, Math.PI / 2, 0], Math.PI * 2, 1.15); // guarda-mato
  k.slab([[0.016, 0.026], [0.021, 0.024], [0.018, 0.008], [0.024, 0.0], [0.018, 0.002]], 0.007, RUST);
  for (const s of [-1, 1]) {
    k.slab([[-0.044, 0.026], [-0.012, 0.028], [-0.002, 0.012], [-0.006, -0.056], [-0.036, -0.062]], 0.006, WALNUT, W, 0.6, s * 0.0135);
    k.rod([s * 0.017, 0.016, -0.027], 0.004, 0.004, 0.002, WORN, M, 0.3, [0, Math.PI / 2, 0]); k.rod([s * 0.017, -0.05, -0.022], 0.004, 0.004, 0.002, WORN, M, 0.3, [0, Math.PI / 2, 0]);
  }
  k.wrap([0, -0.022, -0.022], 0.0185, 0.0235, 0.016, 2, TAPE, 0.012, [Math.PI / 2 + 0.1, 0, 0]);
  k.box([0, -0.07, -0.02], [0.02, 0.008, 0.04], DARK, M, 0.5, [0.1, 0, 0]);
  // lanterna presa com fita
  k.box([0, y - 0.037, 0.07], [0.018, 0.012, 0.05], DARK); k.rod([0, y - 0.052, 0.07], 0.0125, 0.0125, 0.06, DARK, M, 0.5); k.rod([0, y - 0.052, 0.112], 0.0135, 0.0165, 0.03, DARK, M, 0.45); k.rod([0, y - 0.052, 0.1275], 0.0135, 0.0135, 0.001, [0.75, 0.75, 0.55], S3, 0.1);
  k.box([0, y - 0.025, 0.077], [0.031, 0.062, 0.014], TAPE, C, 0.8);
  k.tube([[0.014, y - 0.045, 0.045], [0.02, y - 0.03, 0.02], [0.019, 0.02, -0.01], [0.02, -0.02, -0.012]], 0.0016, RUBBER, S3);
  k.rope([0, -0.085, -0.044], 0.005, 0.005, 0.02, 3, [Math.PI / 2, 0, 0]);
}

function shotgun(k: Kit) {
  const y = 0.05;
  k.rod([0, y + 0.012, 0.45], 0.0125, 0.0125, 0.5, STEEL); k.rod([0, y + 0.012, 0.701], 0.009, 0.009, 0.002, [0.004, 0.004, 0.004], S3, 0.9);
  k.rod([0, y - 0.018, 0.43], 0.0125, 0.0125, 0.48, DARK); k.rod([0, y - 0.018, 0.655], 0.0145, 0.0145, 0.045, STEEL);
  k.box([0, y - 0.003, 0.62], [0.012, 0.05, 0.014], DARK); k.box([0, y + 0.03, 0.685], [0.005, 0.014, 0.022], DARK);
  k.slab([[0.0, y - 0.03], [-0.015, y + 0.005], [0.03, y + 0.034], [0.21, y + 0.034], [0.215, y - 0.034], [0.03, y - 0.036]], 0.042, STEEL, M, 0.38, 0, 0.006);
  k.box([0, y + 0.041, 0.12], [0.02, 0.006, 0.17], DARK); for (let i = 0; i < 14; i++) k.box([0, y + 0.0465, 0.04 + i * 0.0123], [0.021, 0.005, 0.006], DARK);
  k.box([-0.0215, y + 0.012, 0.13], [0.002, 0.02, 0.07], WORN, M, 0.25);
  k.box([0.024, y, 0.115], [0.006, 0.034, 0.15], RUBBER, C, 0.9);
  for (let i = 0; i < 6; i++) { const z = 0.05 + i * 0.0255; k.rod([0.035, y + 0.004, z], 0.0102, 0.0102, 0.062, SHELL, S3, 0.5, [Math.PI / 2, 0, 0], false, 12); k.rod([0.035, y - 0.032, z], 0.0106, 0.0106, 0.014, BRASS, M, 0.3, [Math.PI / 2, 0, 0], false, 12); k.rod([0.035, y - 0.002, z], 0.0116, 0.0116, 0.026, RUBBER, C, 0.9, [Math.PI / 2, 0, 0], false, 12); }
  k.slab([[0.29, y - 0.004], [0.295, y - 0.04], [0.33, y - 0.045], [0.47, y - 0.043], [0.485, y - 0.03], [0.485, y - 0.004]], 0.044, WOOD, W, 0.6, 0, 0.011); // bomba
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box([s * 0.0222, y - 0.022, 0.315 + i * 0.0085], [0.0015, 0.024, 0.0028], [0.05, 0.028, 0.018], S3, 0.9);
  k.wrap([0, y - 0.023, 0.435], 0.0245, 0.024, 0.055, 3, TAPE, 0.024);
  k.ring([0, 0.003, 0.055], 0.021, 0.0028, STEEL, M, [0, Math.PI / 2, 0], Math.PI * 2, 1.3); k.box([0, 0.006, 0.052], [0.006, 0.022, 0.005], STEEL, M, 0.4, [0.2, 0, 0]);
  k.slab([[0.03, y + 0.022], [0.02, y - 0.032], [-0.02, -0.018], [-0.055, -0.042], [-0.085, -0.036], [-0.13, -0.05], [-0.375, -0.098], [-0.385, 0.03], [-0.17, 0.042], [-0.1, 0.022], [-0.04, 0.045]], 0.04, WOOD, W, 0.58, 0, 0.012, true);
  k.box([0, -0.034, -0.395], [0.042, 0.128, 0.022], RUBBER, S3, 0.85, [-0.04, 0, 0]);
  k.wrap([0, -0.02, -0.27], 0.0245, 0.058, 0.04, 3, TAPE, 0.022, [0.05, 0, 0], 5); k.rope([0, -0.026, -0.325], 0.026, 0.063, 0.03, 6);
}

function rifle(k: Kit) {
  const y = 0.045;
  k.rod([0, y + 0.012, 0.47], 0.0125, 0.0085, 0.6, DARK, M, 0.32); k.rod([0, y + 0.012, 0.771], 0.0045, 0.0045, 0.002, [0.004, 0.004, 0.004], S3, 0.9); k.rod([0, y + 0.012, 0.755], 0.0105, 0.0105, 0.03, STEEL);
  k.ring([0, y + 0.034, 0.75], 0.008, 0.0018, DARK); k.box([0, y + 0.026, 0.3], [0.012, 0.008, 0.06], DARK);
  k.rod([0, y + 0.012, 0.08], 0.0155, 0.0155, 0.2, STEEL, M, 0.28); k.rod([0, y + 0.012, -0.04], 0.011, 0.012, 0.05, WORN, M, 0.28);
  k.tube([[-0.012, y + 0.012, 0.0], [-0.034, y + 0.002, -0.002], [-0.044, y - 0.022, -0.006]], 0.0042, WORN); k.add(new THREE.SphereGeometry(0.0105, 14, 10).translate(-0.046, y - 0.03, -0.007), 0, WORN, M, 0.25);
  k.slab([[0.47, y + 0.008], [0.48, y - 0.004], [0.46, y - 0.02], [0.2, y - 0.03], [0.09, y - 0.036], [0.02, y - 0.034], [-0.02, -0.012], [-0.06, -0.044], [-0.095, -0.036], [-0.14, -0.05], [-0.36, -0.105], [-0.365, 0.028], [-0.17, 0.034], [-0.1, 0.014], [-0.03, y + 0.004], [0.1, y + 0.008]], 0.038, WOOD, W, 0.42, 0, 0.012, true);
  k.box([0, -0.038, -0.372], [0.038, 0.13, 0.018], RUBBER, S3, 0.85);
  k.ring([0, -0.004, 0.045], 0.02, 0.0024, DARK, M, [0, Math.PI / 2, 0], Math.PI * 2, 1.25); k.box([0, 0, 0.042], [0.005, 0.02, 0.004], DARK, M, 0.4, [0.2, 0, 0]);
  // mira telescópica
  const s = y + 0.058;
  k.rod([0, s, 0.06], 0.0125, 0.0125, 0.23, DARK, M, 0.4); k.rod([0, s, 0.185], 0.0125, 0.0205, 0.035, DARK, M, 0.4); k.rod([0, s, 0.225], 0.0205, 0.0205, 0.05, DARK, M, 0.4); k.rod([0, s, 0.2505], 0.018, 0.018, 0.001, [0.02, 0.09, 0.07], S3, 0.06);
  k.rod([0, s, -0.065], 0.0185, 0.0125, 0.04, DARK, M, 0.4); k.rod([0, s, -0.1], 0.0185, 0.0185, 0.035, DARK, M, 0.45); k.rod([0, s, -0.1178], 0.0155, 0.0155, 0.001, [0.03, 0.05, 0.05], S3, 0.06);
  k.rod([0, s + 0.018, 0.06], 0.011, 0.011, 0.018, DARK, M, 0.45, [Math.PI / 2, 0, 0]); k.rod([0.018, s, 0.06], 0.01, 0.01, 0.016, DARK, M, 0.45, [0, Math.PI / 2, 0]);
  for (const z of [0.005, 0.12]) { k.rod([0, s, z], 0.0155, 0.0155, 0.016, STEEL); k.box([0, s - 0.022, z], [0.014, 0.022, 0.016], STEEL); }
  k.wrap([0, s, 0.09], 0.0138, 0.0138, 0.02, 2, CLOTH, 0.012); k.wrap([0, s, 0.225], 0.0218, 0.0218, 0.022, 2, CLOTH, 0.013);
  k.wrap([0, y - 0.006, 0.37], 0.024, 0.028, 0.045, 3, CLOTH, 0.022); k.wrap([0, -0.012, -0.075], 0.0225, 0.033, 0.05, 4, CLOTH, 0.018, [0.55, 0, 0], 8);
  // cartucheira de couro e bandoleira
  k.box([0.0205, -0.03, -0.27], [0.004, 0.085, 0.11], rgb('#4d2a1c'), C, 0.7, [0.08, 0, 0]); for (let i = 0; i < 5; i++) { const z = -0.31 + i * 0.019; k.rod([0.0265, -0.028, z], 0.0048, 0.0048, 0.045, BRASS, M, 0.3, [Math.PI / 2, 0, 0], false, 10); k.rod([0.0265, -0.056, z], 0.0036, 0.0008, 0.014, COPPER, M, 0.35, [Math.PI / 2, 0, 0], false, 10); }
  k.tube([[0, y - 0.03, 0.43], [0, -0.05, 0.3], [0, -0.13, 0.1], [0, -0.17, -0.08], [0, -0.15, -0.22], [0, -0.1, -0.33]], 0.007, rgb('#5c5236'), C, 0.95);
}

function axe(k: Kit) {
  // cabo curvo ao longo de y, gume para +z
  const c = (t: number): V3 => [0, -0.24 + t * 0.86, 0.018 * Math.sin(t * 5.2) - 0.01];
  const P = Array.from({ length: 10 }, (_, i) => new THREE.Vector3(...c(i / 9)));
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 26, 0.0165, 12).scale(0.82, 1, 1), 0, ASH, W, 0.62);
  k.rod([0, 0.615, c(1)[2]], 0.0165, 0.0165, 0.02, ASH, W, 0.7, [-Math.PI / 2, 0, 0]);
  const h = 0.54, z = c(0.92)[2];
  k.slab([[z - 0.03, h - 0.045], [z + 0.03, h - 0.045], [z + 0.075, h - 0.055], [z + 0.12, h - 0.085], [z + 0.13, h + 0.066], [z + 0.07, h + 0.052], [z - 0.03, h + 0.05], [z - 0.07, h + 0.04], [z - 0.13, h + 0.004], [z - 0.06, h + 0.012], [z - 0.03, h - 0.008]], 0.036, RED, M, 0.5, 0, 0.012);
  k.slab([[z + 0.105, h - 0.076], [z + 0.137, h - 0.098], [z + 0.158, h - 0.04], [z + 0.16, h + 0.02], [z + 0.146, h + 0.078], [z + 0.112, h + 0.064], [z + 0.12, h]], 0.013, rgb('#a9abad'), M, 0.24, 0, 0.006);
  k.slab([[z + 0.137, h - 0.098], [z + 0.16, h - 0.04], [z + 0.156, h - 0.03], [z + 0.122, h - 0.06]], 0.015, rgb('#4e0f0c'), S3, 0.25, 0, 0.005);
  k.spike({ at: [0, h + 0.022, z - 0.085], dir: [0, -0.35, -1], len: 0.085, r: 0.013, bone: 0, base: STEEL, tip: WORN, mat: M, rough: 0.3, nu: 8 });
  for (const s of [-1, 1]) { k.box([s * 0.0165, h - 0.12, z], [0.005, 0.15, 0.022], RUST, M, 0.6); for (const d of [-0.07, -0.17]) k.rod([s * 0.021, h + d, z], 0.0055, 0.0055, 0.006, WORN, M, 0.4, [0, Math.PI / 2, 0], false, 6); }
  k.rope([0, h - 0.07, z], 0.021, 0.024, 0.045, 5, [Math.PI / 2, 0, 0], rgb('#3a3a3a')); k.rope([0, 0.2, c(0.52)[2]], 0.017, 0.02, 0.04, 6, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 9; i++) { const t = 0.12 + i * 0.045, q = c(t); k.wrap(q, 0.0158, 0.019, 0.01, 1, RUBBER, 0.028, [Math.PI / 2 + (i % 2 ? 0.25 : -0.12), 0, 0], i + 3); }
  k.rod(c(0.055), 0.0195, 0.0195, 0.028, RUST, M, 0.5, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, q = c(0.055); k.spike({ at: [q[0] + Math.cos(a) * 0.017, q[1], q[2] + Math.sin(a) * 0.017], dir: [Math.cos(a), 0, Math.sin(a)], len: 0.03, r: 0.006, bone: 0, base: STEEL, tip: WORN, mat: M, rough: 0.35 }); }
}

function flamethrower(k: Kit) {
  const y = 0.075;
  k.rod([0, y, 0.17], 0.027, 0.027, 0.36, STEEL, M, 0.4); k.rod([0, y, 0.52], 0.019, 0.019, 0.36, rgb('#5a4a42'), M, 0.4);
  k.rod([0, y, 0.75], 0.034, 0.034, 0.14, rgb('#6b4a3a'), M, 0.42, [0, 0, 0], true); k.rod([0, y, 0.68], 0.022, 0.034, 0.02, rgb('#6b4a3a')); k.rod([0, y, 0.72], 0.028, 0.028, 0.1, [0.006, 0.005, 0.005], S3, 0.95);
  for (let i = 0; i < 12; i++) { const a = (i / 6) * 6.283 + (i > 5 ? 0.5 : 0); k.box([Math.cos(a) * 0.034, y + Math.sin(a) * 0.034, i > 5 ? 0.78 : 0.72], [0.004, 0.012, 0.03], [0.008, 0.007, 0.006], S3, 0.9, [0, 0, a]); }
  k.rod([0, y, 0.44], 0.037, 0.037, 0.18, rgb('#a29a86'), C, 0.95); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.ring([0, y, 0.38 + i * 0.04], 0.0382, 0.0022, rgb('#3b2c22'), S3, [0, s * 0.5, 0]);
  for (const z of [0.335, 0.55, 0.02]) { k.rod([0, y, z], 0.032, 0.032, 0.016, WORN); k.box([0, y + 0.038, z], [0.012, 0.02, 0.014], WORN); }
  k.tube([[0.02, y - 0.03, 0.57], [0.02, y - 0.055, 0.63], [0.02, y - 0.06, 0.72], [0.012, y - 0.044, 0.79]], 0.0045, COPPER, M, 0.3); k.rod([0.01, y - 0.038, 0.805], 0.0075, 0.0075, 0.028, BRASS, M, 0.3, [-0.35, 0, 0]);
  k.box([0, y - 0.045, 0.5], [0.022, 0.02, 0.04], DARK); k.box([0, y - 0.1, 0.505], [0.026, 0.1, 0.032], RUBBER, C, 0.9, [-0.1, 0, 0]); k.wrap([0, y - 0.1, 0.505], 0.0155, 0.018, 0.07, 4, TAPE, 0.02, [Math.PI / 2 - 0.1, 0, 0]);
  // botijas gémeas no flanco direito
  for (const z of [0.12, 0.245]) { const x = -0.082; k.rod([x, y - 0.06, z], 0.055, 0.055, 0.2, rgb('#54605a'), M, 0.5, [Math.PI / 2, 0, 0], false, 22); k.add(new THREE.SphereGeometry(0.055, 20, 10, 0, 6.3, 0, 1.57).translate(x, y + 0.04, z), 0, rgb('#54605a'), M, 0.5); k.rod([x, y - 0.165, z], 0.046, 0.046, 0.02, RUST, M, 0.6, [Math.PI / 2, 0, 0]); k.rod([x, y + 0.105, z], 0.011, 0.011, 0.03, BRASS, M, 0.35, [Math.PI / 2, 0, 0]); k.rod([x, y + 0.124, z], 0.018, 0.018, 0.008, DARK, M, 0.5, [Math.PI / 2, 0, 0], false, 8); k.rod([x, y - 0.06, z], 0.0565, 0.0565, 0.016, DARK, C, 0.8, [Math.PI / 2, 0, 0]); }
  k.rod([-0.082, y + 0.108, 0.183], 0.007, 0.007, 0.12, BRASS, M, 0.32); k.tube([[-0.082, y + 0.108, 0.183], [-0.05, y + 0.1, 0.183], [-0.02, y + 0.04, 0.183], [0, y + 0.02, 0.183]], 0.006, BRASS, M, 0.32);
  k.rod([0.028, y + 0.05, 0.2], 0.026, 0.026, 0.012, WORN, M, 0.35, [0, Math.PI / 2, 0]); k.rod([0.0345, y + 0.05, 0.2], 0.0225, 0.0225, 0.001, rgb('#d8d4c4'), S3, 0.2, [0, Math.PI / 2, 0]); k.box([0.0355, y + 0.052, 0.203], [0.001, 0.022, 0.0025], RED, S3, 0.4, [0.7, 0, 0]);
  k.rod([0.03, y, 0.13], 0.011, 0.011, 0.04, BRASS, M, 0.32, [0, Math.PI / 2, 0]); k.ring([0.03, y + 0.04, 0.13], 0.017, 0.0035, RED, M, [Math.PI / 2, 0, 0]); k.box([0.03, y + 0.02, 0.13], [0.007, 0.04, 0.007], BRASS);
  k.rod([0.045, y - 0.095, 0.29], 0.034, 0.034, 0.1, rgb('#b3b5b0'), M, 0.5, [Math.PI / 2 + 0.35, 0, 0.12]); k.add(new THREE.SphereGeometry(0.034, 16, 8, 0, 6.3, 0, 1.57).applyMatrix4(mat([0.04, y - 0.048, 0.307], [0.35, 0, 0.12])), 0, rgb('#b3b5b0'), M, 0.5);
  k.tube([[0.02, y - 0.03, 0.14], [0.05, y - 0.09, 0.06], [0.04, y - 0.13, -0.02], [0.012, y - 0.06, -0.06], [0, y - 0.01, -0.03]], 0.0085, RUBBER, C, 0.8); k.tube([[-0.06, y - 0.15, 0.18], [-0.02, y - 0.16, 0.26], [0.02, y - 0.09, 0.36], [0.026, y - 0.025, 0.46]], 0.008, RUBBER, C, 0.8);
  // punho traseiro com gatilho
  k.slab([[0.0, y + 0.02], [-0.035, y + 0.03], [-0.06, y + 0.008], [-0.03, -0.06], [-0.004, -0.06], [-0.02, 0.0], [0.0, y - 0.02]], 0.026, DARK, M, 0.5, 0, 0.006); k.wrap([0, -0.015, -0.024], 0.016, 0.0195, 0.065, 5, TAPE, 0.016, [Math.PI / 2 + 0.28, 0, 0]);
  k.slab([[0.006, y - 0.022], [0.014, y - 0.026], [0.006, 0.0], [0.014, -0.02], [0.004, -0.014], [-0.002, 0.004]], 0.008, WORN);
}

/** faca do nível do hospital e do golpe rápido */
function knife(k: Kit) {
  k.rod([0, 0, 0], 0.0145, 0.0135, 0.12, rgb('#5a3a28'), C, 0.7, [-Math.PI / 2, 0, 0]); k.box([0, 0.064, 0], [0.012, 0.01, 0.045], DARK);
  k.slab([[-0.014, 0.068], [0.016, 0.068], [0.018, 0.18], [0.0, 0.24], [-0.014, 0.17]], 0.006, rgb('#aeb4b8'), M, 0.2, 0, 0.0025);
}

const MAKE: Record<WeaponId, (k: Kit) => void> = { pistol, shotgun, rifle, axe, flamethrower, knife };
const cache = new Map<WeaponId, THREE.BufferGeometry>();
export function weaponGeometry(id: WeaponId): THREE.BufferGeometry {
  let g = cache.get(id);
  if (!g) {
    const k = new Kit();
    MAKE[id](k);
    // desgaste: manchas largas de ferrugem e arestas polidas
    for (let i = 0; i < k.pos.length / 3; i++) {
      if (k.srf[i * 2] !== M) continue;
      const n = noise(k.pos[i * 3] * 60, k.pos[i * 3 + 1] * 60, k.pos[i * 3 + 2] * 60 + 11), f = 0.8 + 0.45 * n;
      for (let c = 0; c < 3; c++) k.col[i * 3 + c] *= f * (c === 0 ? 1.03 : 1);
    }
    g = k.geometry();
    cache.set(id, g);
  }
  return g;
}
/** boca do cano, no referencial da arma */
export const MUZZLE: Record<WeaponId, V3> = { pistol: [0, 0.068, 0.19], shotgun: [0, 0.062, 0.74], rifle: [0, 0.057, 0.8], axe: [0, 0.5, 0.1], flamethrower: [0, 0.075, 0.86], knife: [0, 0.2, 0] };
/** onde pousa a mão esquerda */
export const SUPPORT: Partial<Record<WeaponId, V3>> = { shotgun: [0.012, 0.012, 0.39], rifle: [0.012, 0.004, 0.33], flamethrower: [0.004, -0.02, 0.505], axe: [0, 0.17, 0] };
