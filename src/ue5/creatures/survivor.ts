/** O sobrevivente: corpo, blusão e mochila convertidos por `tools/models`; rolo de cama, coldre, correias e ligaduras montados por cima. */
import * as THREE from 'three';
import { bodyFile } from '../models/library';
import { B, mir, type Joints } from './biped';
import { Sculpture, lerp3, noise, norm, rand, rgb, type V3 } from './sculpt';

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** juntas e centro dos punhos; preenchidos com o modelo, por `survivorGeometry` */
export const SURVIVOR_J: Joints = Array.from({ length: 22 }, () => [0, 0, 0] as V3);
export const FIST_L: V3 = [0, 0, 0], FIST_R: V3 = [0, 0, 0];

let made: THREE.BufferGeometry | null = null;
/** precisa de `loadLibrary()` feito */
export function survivorGeometry(soft: boolean): THREE.BufferGeometry {
  return (made ??= build(soft));
}
export function clearSurvivorCache(): void {
  made?.dispose();
  made = null;
}

function build(soft: boolean): THREE.BufferGeometry {
  const f = bodyFile('survivor'), J = SURVIVOR_J, fine = soft ? 0.5 : 1;
  f.meta.J.forEach((p, i) => { J[i] = [...p] as V3; });
  FIST_L.splice(0, 3, ...f.meta.fistL!);
  FIST_R.splice(0, 3, ...f.meta.fistR!);
  const S = new Sculpture([], f.parts[soft ? 'lo' : 'hi']), R = rand(5), top = f.meta.face.top, hz = f.meta.face.z;
  const both = (g: (m: (p: V3) => V3, left: boolean) => void) => { g((p) => p, true); g(mir, false); };
  const LEA = rgb('#5b3520'), STR = rgb('#5d4a2e'), HAIR = rgb('#2a1d15'), HAIR2 = rgb('#5b412c'), WR = rgb('#9a8a70');
  const sy = J[B.armL][1], cy = J[B.chest][1], hip = J[B.hips][1];

  // cabelo revolto: madeixas assentes no crânio
  for (let i = 0; i < 620 * fine; i++) {
    const a = R() * 6.283, e = 0.05 + R() * 1.5, d: V3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    const q = S.stick([d[0] * 0.3, top - 0.1 + d[1] * 0.3, hz + d[2] * 0.3], [0, top - 0.1, hz]), u = top - q.p[1], w = q.p[2] - hz;
    if (q.bone !== B.head || u > (w > 0.035 ? 0.045 : w > -0.015 ? 0.075 : 0.13)) continue;
    const back = w < -0.01, k = lerp3(HAIR, HAIR2, R() ** 2);
    S.spike({ at: add(q.p, q.n, -0.004), dir: add([q.n[0] * 0.5 + (R() - 0.35) * 0.7, back ? -0.7 : 0.15, back ? -0.35 : 0.55], q.n, 0.45), bend: [(R() - 0.5) * 0.4, -0.55, back ? 0.1 : 0.15], len: 0.024 + R() * 0.024, r: 0.0055, bone: B.head, base: [k[0] * 0.55, k[1] * 0.55, k[2] * 0.55], tip: k, mat: 3, rough: 0.55, nu: 4, nv: 3, blunt: 0.12 });
  }

  // rolo de cama sobre a mochila
  const pk = S.stick([0, 1.9, -0.22], [0, 1.2, -0.22]).p, RY = Math.min(pk[1], sy + 0.1) + 0.04, RZ = -0.225, ROLL = rgb('#9a9372');
  S.sheet(Math.round(28 * fine), 26, B.chest, (u, v) => {
    const a = u * Math.PI * 2, cap = Math.min(v, 1 - v) * 13, x = Math.max(-1, Math.min(1, (v - 0.5) * 2 * 13 / 11)) * 0.19;
    const r = (0.064 + 0.006 * noise(Math.cos(a) * 3 + 5, x * 22, Math.sin(a) * 3) - Math.exp(-(((Math.abs(x) - 0.095) / 0.016) ** 2)) * 0.009) * Math.min(1, cap);
    const spiral = cap < 1 ? 0.55 + 0.45 * Math.sin(r * 700 + a) : 1, g = (0.6 + 0.6 * noise(Math.cos(a) * 4, x * 30, Math.sin(a) * 4)) * spiral;
    return { p: [x + Math.sign(x) * (cap < 1 ? Math.sin(r * 700 + a) * 0.003 : 0), RY + Math.sin(a) * r, RZ + Math.cos(a) * r], c: [ROLL[0] * g, ROLL[1] * g, ROLL[2] * g], mat: 2, rough: 0.92 };
  });
  for (const x of [-0.095, 0.095]) S.add(new THREE.TorusGeometry(0.061, 0.0055, 5, 26).scale(1, 1, 2.4).rotateY(Math.PI / 2).translate(x, RY, RZ), B.chest, LEA, 2, 0.7);

  // correias da mochila, por cima dos ombros e do peito
  both((m) => {
    const over = [-0.13, -0.09, -0.05, -0.01, 0.03, 0.07].map((z) => ({ from: m([0.112, sy + 0.35, z]), to: m([0.105, sy - 0.12, z * 0.6 - 0.01]) }));
    const down = [0.03, -0.01, -0.05, -0.09, -0.13, -0.17, -0.21, -0.25].map((y, i) => ({ from: m([0.118 + i * 0.006, sy + y, 0.4]), to: m([0.112 + i * 0.006, sy + y - 0.01, 0]) }));
    const under = [0.45, 0.9, 1.35].map((a) => ({ from: m([0.16 + Math.sin(a) * 0.3, sy - 0.27 - a * 0.015, Math.cos(a) * 0.3]), to: m([0.1, sy - 0.27, 0]) }));
    S.strap([...over, ...down, ...under], 0.04, 0.008, STR);
  });
  S.strap(Array.from({ length: 11 }, (_, i) => { const x = -0.13 + i * 0.026; return { from: [x, cy + 0.03, 0.4] as V3, to: [x, cy + 0.03, 0] as V3 }; }), 0.022, 0.007, STR);

  // cinto, bolsas e coldre
  const ring = (y: number, cx: number, cz: number, w: number, tilt = 0, n = 25, far = 0.3) => S.strap(Array.from({ length: n }, (_, i) => { const a = (i / (n - 1)) * 6.283; return { from: [cx + Math.sin(a) * far, y + Math.sin(a) * tilt, cz + Math.cos(a) * far] as V3, to: [cx, y, cz] as V3 }; }), w, 0.007, LEA, { rough: 0.55 });
  const pouch = (at: V3, to: V3, d: V3, bone: number, flap = true) => {
    const q = S.stick(at, to), yaw = Math.atan2(q.n[0], q.n[2]);
    const put = (w: number, h: number, t: number, dy: number, out: number, k: number) => S.add(pillow(w, h, t).rotateY(yaw).translate(q.p[0] + Math.sin(yaw) * out, q.p[1] + dy, q.p[2] + Math.cos(yaw) * out), bone, [LEA[0] * k, LEA[1] * k, LEA[2] * k], 2, 0.6);
    put(d[0], d[1], d[2], 0, d[2] * 0.4, 1);
    if (flap) put(d[0] * 1.08, d[1] * 0.42, d[2] * 1.12, d[1] * 0.33, d[2] * 0.45, 0.8);
  };
  ring(hip + 0.055, 0, 0, 0.036, 0.008);
  S.add(new THREE.TorusGeometry(0.018, 0.0035, 6, 18).translate(...add(S.stick([0, hip + 0.055, 0.4], [0, hip + 0.055, 0]).p, [0, 0, 1], 0.003)), B.hips, rgb('#9a927f'), 4, 0.3);
  pouch([0.23, hip + 0.02, 0.12], [0, hip + 0.02, 0], [0.075, 0.085, 0.036], B.hips);
  pouch([0.23, hip + 0.02, -0.14], [0, hip + 0.02, 0], [0.07, 0.085, 0.036], B.hips);
  const L = J[B.legR];
  pouch([-0.24, hip - 0.12, 0.02], [L[0], hip - 0.12, 0], [0.075, 0.2, 0.034], B.legR, false);
  pouch([-0.24, hip - 0.04, 0.02], [L[0], hip - 0.04, 0], [0.085, 0.05, 0.044], B.legR, false);
  for (const y of [hip - 0.1, hip - 0.19]) ring(y, L[0] - 0.012, 0, 0.026, 0, 21, 0.125);

  // lanterna na correia direita
  const fl = S.stick([-0.125, cy + 0.02, 0.4], [-0.12, cy + 0.02, 0]).p, z = fl[2] + 0.014;
  S.add(new THREE.CylinderGeometry(0.0155, 0.0145, 0.085, 14).translate(fl[0], fl[1], z), B.chest, [0.05, 0.05, 0.052], 4, 0.4);
  S.add(new THREE.CylinderGeometry(0.02, 0.0165, 0.03, 14).translate(fl[0], fl[1] + 0.053, z), B.chest, [0.07, 0.07, 0.072], 4, 0.35);
  S.add(new THREE.CylinderGeometry(0.0165, 0.0165, 0.014, 14).rotateX(Math.PI / 2).translate(fl[0], fl[1] + 0.063, z + 0.015), B.chest, [0.3, 0.3, 0.27], 3, 0.1);
  // cartuchos nos flancos da mochila
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const q = S.stick([s * 0.5, cy - 0.06 + i * 0.022, -0.24], [0, cy - 0.06 + i * 0.022, -0.24]).p; S.add(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 10).rotateX(1.3).translate(q[0] + s * 0.004, q[1], q[2]), B.chest, rgb('#b08a43'), 4, 0.28); }

  // ligaduras nos pulsos e nas palmas
  both((m, left) => {
    const fist = left ? FIST_L : mir(FIST_R), W = J[B.handL], E = J[B.foreL];
    for (let i = 0; i < 7; i++) {
      const t = i < 4 ? 0.86 + i * 0.045 : 1, q = i < 4 ? lerp3(E, W, t) : add(W, norm(fist), 0.012 + (i - 4) * 0.017), tl = (i % 2 ? 1 : -1) * 0.01, c = i % 2 ? WR : lerp3(WR, [0.1, 0.08, 0.06], 0.35);
      S.strap(Array.from({ length: 15 }, (_, k) => { const a = (k / 14) * 6.283; return { from: m([q[0] + Math.sin(a) * 0.09, q[1] + Math.sin(a) * tl, q[2] + Math.cos(a) * 0.09]), to: m(q) }; }), 0.021, 0.003, c, { frayed: 0.25 });
    }
  });
  return S.geometry();
}
/** almofada: caixa de cantos moles */
function pillow(w: number, h: number, d: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1, 6, 6, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2, y = p.getY(i) * 2, q = p.getZ(i) * 2, l = (x ** 6 + y ** 6 + q ** 6) ** (1 / 6);
    p.setXYZ(i, (x / l) * w * 0.5, (y / l) * h * 0.5, (q / l) * d * 0.5 * (1.1 - 0.25 * (x * x + y * y) * 0.5));
  }
  g.computeVertexNormals();
  return g;
}
