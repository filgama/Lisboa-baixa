/** Os sobreviventes: Tomás vem inteiro de `tools/models/hero.py`; Inês recebe aqui máscara, correias, coldre e botija. */
import * as THREE from 'three';
import { bodyFile, type BodyId } from '../models/library';
import { B, bendToes, type Joints } from './biped';
import { refine } from './refine';
import { LEVE } from '../render/leve';
import { Sculpture, lerp3, rgb, type V3 } from './sculpt';


/** juntas e centro dos punhos; preenchidos com o modelo, por `survivorGeometry` */
export const SURVIVOR_J: Joints = Array.from({ length: 22 }, () => [0, 0, 0] as V3);
export const FIST_L: V3 = [0, 0, 0], FIST_R: V3 = [0, 0, 0];

export type HeroId = 'tomas' | 'ines';
export interface Hero { body: BodyId; J: Joints; L: V3; R: V3 }
export const HEROES: Record<HeroId, Hero> = {
  tomas: { body: 'survivor', J: SURVIVOR_J, L: FIST_L, R: FIST_R },
  ines: { body: 'ines', J: Array.from({ length: 22 }, () => [0, 0, 0] as V3), L: [0, 0, 0], R: [0, 0, 0] },
};

const made = new Map<HeroId, THREE.BufferGeometry>();
/** precisa de `loadLibrary()` feito */
export function survivorGeometry(soft: boolean, who: HeroId = 'tomas'): THREE.BufferGeometry {
  let g = made.get(who);
  if (!g) made.set(who, (g = who === 'tomas' ? build(soft) : buildInes(soft)));
  g.userData.leve = true;
  return bendToes(g, HEROES[who].J);
}
export function clearSurvivorCache(): void {
  made.forEach((g) => g.dispose());
  made.clear();
}

function open(who: HeroId, soft: boolean): { S: Sculpture; f: ReturnType<typeof bodyFile> } {
  const h = HEROES[who], f = bodyFile(h.body);
  f.meta.J.forEach((p, i) => { h.J[i] = [...p] as V3; });
  h.L.splice(0, 3, ...f.meta.fistL!);
  h.R.splice(0, 3, ...f.meta.fistR!);
  return { S: new Sculpture([], f.parts[soft ? 'lo' : 'hi'] ?? f.parts.lo), f };
}

/** relógio de pulso no braço esquerdo; os ponteiros são do rig */
function watch(S: Sculpture, J: Joints): void {
  const q = lerp3(J[B.foreL], J[B.handL], 0.8), leather = rgb('#3a2517');
  S.strap(Array.from({ length: 17 }, (_, k) => { const a = (k / 16) * 6.283; return { from: [q[0] + Math.sin(a) * 0.09, q[1], q[2] + Math.cos(a) * 0.09] as V3, to: q }; }), 0.02, 0.004, leather);
}

/** capacete de espeleologia com francalete e lanterna, riscado e sujo */
function helmet(S: Sculpture, f: { top: number; z: number; front: number; w: number }, J: Joints): void {
  const N = 96, M = 26, r = f.w / 2 + 0.017, y0 = f.top - 0.088, H = 0.1, cz = f.z + 0.004, len = 1.24, shell = rgb('#b8b3a2'), dark = rgb('#1a1c1c');
  const dome = new THREE.SphereGeometry(1, N, M, 0, Math.PI * 2, 0, Math.PI / 2), p = dome.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = Math.max(0, y), rib = Math.exp(-((x / 0.2) ** 2)) * 0.026 * Math.sin(Math.min(1, v * 1.6) * Math.PI / 2) + Math.exp(-(((Math.abs(x) - 0.46) / 0.09) ** 2)) * 0.016 * v, flat = Math.pow(Math.max(0, 1 - v), 0.12);
    p.setXYZ(i, x * r * (0.94 + 0.06 * flat) * (1 + rib), y * H * (1 + rib), z * r * len * (1 + rib));
  }
  dome.computeVertexNormals(); S.add(dome.translate(0, y0, cz), B.head, shell, 9, 0.62);
  // aba, mais comprida à frente
  const brim = new THREE.TorusGeometry(1, 0.075, 8, N).rotateX(Math.PI / 2), q = brim.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), front = Math.max(0, z) ** 3; q.setXYZ(i, x * r * 1.02, q.getY(i) * 0.05 - front * 0.004, z * r * len * (1.02 + front * 0.17)); }
  brim.computeVertexNormals(); S.add(brim.translate(0, y0, cz), B.head, shell, 9, 0.62);
  S.add(new THREE.TorusGeometry(1, 0.05, 6, N).scale(r * 1.012, r * len * 1.012, 0.16).rotateX(Math.PI / 2).translate(0, y0 + 0.022, cz), B.head, dark, 2, 0.9);
  // lanterna de cabeça
  const lz = cz + r * len + 0.006;
  S.add(pillow(0.062, 0.04, 0.034).translate(0, y0 + 0.034, lz), B.head, dark, 3, 0.55);
  S.add(new THREE.CylinderGeometry(0.0155, 0.0175, 0.012, 22).rotateX(Math.PI / 2).translate(0, y0 + 0.034, lz + 0.019), B.head, rgb('#8d8f8a'), 4, 0.35);
  S.add(new THREE.CircleGeometry(0.0135, 20).translate(0, y0 + 0.034, lz + 0.0256), B.head, rgb('#e9f1ee'), 3, 0.12);
  S.add(pillow(0.05, 0.034, 0.024).translate(0, y0 + 0.03, cz - r * len - 0.006), B.head, dark, 3, 0.6);
  // francalete até ao queixo
  const chin = J[B.head][1] + 0.012;
  S.strap(Array.from({ length: 19 }, (_, k) => { const a = -1 + (2 * k) / 18, u = Math.abs(a), y = y0 + 0.004 - (1 - u ** 2.4) * (y0 - chin + 0.004); return { from: [a * 0.2, y - (1 - u) * 0.09, cz + 0.02 + (1 - u * u) * 0.055] as V3, to: [0, y + (1 - u) * 0.02, cz + 0.02 + (1 - u * u) * 0.03] as V3 }; }), 0.011, 0.003, dark);
}

/** Inês: fato e colete vêm do modelo; máscara, cinto, coldre e botija do maçarico por cima */
function buildInes(soft: boolean): THREE.BufferGeometry {
  const { S, f } = open('ines', soft), J = HEROES.ines.J, sy = J[B.armL][1], cy = J[B.chest][1], hip = J[B.hips][1];
  const DARK = rgb('#22262a'), LEA = rgb('#3a2517'), RUB = rgb('#15181a'), STEEL = rgb('#8d8f8a');
  // máscara de meia face pendurada ao pescoço
  const m = S.stick([0, sy + 0.005, 0.4], [0, sy + 0.005, 0]).p;
  const my = m[1] - 0.005, mz = m[2] + 0.004, cup = new THREE.SphereGeometry(1, 40, 28), cp = cup.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    // taça de borracha: larga no queixo, estreita na cana do nariz, com aba de vedação atrás
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), v = (y + 1) / 2, w = 1 - 0.52 * v ** 1.5, seal = Math.exp(-(((z + 0.05) / 0.16) ** 2)) * 0.13, ridge = Math.exp(-((x / 0.16) ** 2)) * 0.12 * Math.max(0, z);
    cp.setXYZ(i, x * 0.043 * w * (1 + seal), y * 0.043 * (1 + seal * 0.6), z < 0 ? z * 0.004 : z * 0.034 * (1 - 0.4 * v) * (1 + ridge));
  }
  cup.computeVertexNormals(); S.add(cup.rotateX(-0.22).translate(0, my, mz), B.chest, RUB, 3, 0.62);
  // válvula de saída e filtros
  S.add(new THREE.CylinderGeometry(0.011, 0.013, 0.01, 24).rotateX(Math.PI / 2 + 0.2).translate(0, my - 0.012, mz + 0.034), B.chest, rgb('#23282a'), 3, 0.5);
  for (const x of [-1, 1]) {
    const at = (r: number, h: number, d: number, c: string, rough: number) => S.add(new THREE.CylinderGeometry(r, r, h, 30).translate(0, d, 0).rotateX(Math.PI / 2).rotateY(x * 0.85).translate(x * 0.03, my - 0.014, mz + 0.014), B.chest, rgb(c), 3, rough);
    at(0.012, 0.02, 0.008, '#23282a', 0.5); at(0.0235, 0.014, 0.022, '#6d7362', 0.7); at(0.0245, 0.003, 0.0165, '#4a5044', 0.7); at(0.019, 0.002, 0.0295, '#22261f', 0.85);
    for (let k = -2; k <= 2; k++) S.add(new THREE.BoxGeometry(0.0022, 0.0016, Math.sqrt(0.018 ** 2 - (k * 0.0065) ** 2) * 2).translate(k * 0.0065, 0.031, 0).rotateX(Math.PI / 2).rotateY(x * 0.85).translate(x * 0.03, my - 0.014, mz + 0.014), B.chest, rgb('#5a604f'), 3, 0.7);
  }
  // elástico: sai dos lados da máscara, assenta no colarinho e fecha na nuca
  const nape = J[3][1] + 0.022, band = Array.from({ length: 41 }, (_, k): THREE.Vector3 => {
    const a = 0.3 + (k / 40) * (Math.PI * 2 - 0.6), near = Math.min(a, Math.PI * 2 - a), u = Math.min(1, (near - 0.3) / 0.75), y = my + 0.008 + (nape - my - 0.008) * u * u * (3 - 2 * u);
    if (near < 0.42) return new THREE.Vector3(Math.sin(a) > 0 ? 0.036 : -0.036, my + 0.008, mz + 0.006);
    const h = S.stick([Math.sin(a) * 0.2, y, Math.cos(a) * 0.24], [0, y - 0.01, 0]); // o raio apanha o rabo de cavalo: a correia passa por baixo dele
    const r = Math.hypot(h.p[0], h.p[2]) || 1, q = Math.min(1, 0.092 / r); return new THREE.Vector3(h.p[0] * q + h.n[0] * 0.004, h.p[1] + 0.002, h.p[2] * q + h.n[2] * 0.004);
  });
  S.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(band), 120, 0.0042, 8), B.chest, rgb('#2c3130'), 2, 0.85);
  for (const x of [-1, 1]) {
    // correias da botija, por cima dos ombros
    const over = [-0.12, -0.08, -0.04, 0, 0.04, 0.08].map((z) => ({ from: [x * 0.112, sy + 0.35, z] as V3, to: [x * 0.105, sy - 0.12, z * 0.6 - 0.01] as V3 }));
    const down = [0, -0.05, -0.1, -0.15, -0.2, -0.25, -0.3, -0.35, -0.4].map((y) => ({ from: [x * 0.115, sy + y, 0.4] as V3, to: [x * 0.11, sy + y - 0.01, 0] as V3 }));
    S.strap([...over, ...down], 0.032, 0.007, DARK);
  }
  // cinto, bolsas, coldre
  S.strap(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * 6.283; return { from: [Math.sin(a) * 0.19, hip + 0.06, Math.cos(a) * 0.24] as V3, to: [0, hip + 0.06, 0] as V3 }; }), 0.042, 0.008, DARK);
  const box = (at: V3, to: V3, d: V3, bone: number, c: V3) => { const q = S.stick(at, to), yaw = Math.atan2(q.n[0], q.n[2]); S.add(pillow(...d).rotateY(yaw).translate(q.p[0] + Math.sin(yaw) * d[2] * 0.4, q.p[1], q.p[2] + Math.cos(yaw) * d[2] * 0.4), bone, c, 2, 0.8); };
  box([0.22, hip + 0.03, 0.1], [0, hip + 0.03, 0], [0.08, 0.1, 0.045], B.hips, DARK);
  box([0.2, hip + 0.03, -0.16], [0, hip + 0.03, 0], [0.09, 0.09, 0.045], B.hips, DARK);
  const R = J[B.legR];
  box([-0.24, hip - 0.12, 0.02], [R[0], hip - 0.12, 0], [0.07, 0.19, 0.035], B.legR, LEA);
  // botija e mangueira do maçarico às costas
  const b = S.stick([0.045, cy - 0.02, -0.4], [0.045, cy - 0.02, 0]).p;
  for (const [x, c, h] of [[0.06, '#b5532a', 0.3], [-0.05, '#355a7a', 0.26]] as Array<[number, string, number]>) {
    const z = b[2] - 0.05, top = cy - 0.02 + h / 2 + 0.03;
    const pts: Array<[number, number]> = [[0, -h / 2 - 0.036], [0.03, -h / 2 - 0.036], [0.034, -h / 2 - 0.026], [0.045, -h / 2 - 0.012], [0.047, -h / 2 + 0.01], [0.047, h / 2 - 0.012], [0.043, h / 2 + 0.008], [0.03, h / 2 + 0.026], [0.018, h / 2 + 0.034], [0.018, h / 2 + 0.05], [0, h / 2 + 0.05]];
    S.add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 30).translate(x, cy - 0.02, z), B.chest, rgb(c), 9, 0.55);
    // colar soldado, válvula com volante, manómetro
    S.add(new THREE.TorusGeometry(0.0475, 0.0022, 6, 30).rotateX(Math.PI / 2).translate(x, cy + h * 0.28, z), B.chest, rgb(c), 9, 0.6);
    S.add(new THREE.CylinderGeometry(0.0115, 0.014, 0.05, 14).translate(x, top + 0.04, z), B.chest, rgb('#9a7a3e'), 4, 0.4);
    S.add(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 10).rotateZ(Math.PI / 2).translate(x + 0.02, top + 0.045, z), B.chest, rgb('#9a7a3e'), 4, 0.4);
    S.add(new THREE.TorusGeometry(0.0165, 0.0036, 6, 20).rotateX(Math.PI / 2).translate(x, top + 0.072, z), B.chest, rgb(c), 9, 0.6);
    for (let k = 0; k < 3; k++) S.add(new THREE.BoxGeometry(0.032, 0.003, 0.004).rotateY((k * Math.PI) / 3).translate(x, top + 0.072, z), B.chest, STEEL, 4, 0.5);
    S.add(new THREE.CylinderGeometry(0.017, 0.017, 0.011, 20).rotateX(Math.PI / 2).translate(x + 0.044, top + 0.052, z - 0.012), B.chest, rgb('#9a7a3e'), 4, 0.4);
    S.add(new THREE.CircleGeometry(0.0145, 20).rotateY(Math.PI).translate(x + 0.044, top + 0.052, z - 0.0185), B.chest, rgb('#cfcaba'), 3, 0.3);
    // mangueira: sai da válvula, dá a volta ao ombro direito e desce ao cinto
    S.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(([[x + 0.005, top + 0.03, z], [x - 0.05, top + 0.07, z + 0.02], [-0.15, sy - 0.03, -0.17], [-0.2, sy - 0.16, -0.13], [-0.19, hip + 0.2, -0.12], [-0.19, hip + 0.06, -0.06]] as V3[]).map((q) => new THREE.Vector3(...q))), 44, 0.0052, 8), B.chest, rgb(x > 0 ? '#5c2018' : '#1f3646'), 3, 0.6);
  }
  // berço das botijas: chapa, cintas e base
  const bz = b[2] - 0.05;
  S.add(pillow(0.2, 0.36, 0.022).translate(0.005, cy - 0.03, bz + 0.05), B.chest, DARK, 2, 0.9);
  const loop = new THREE.CatmullRomCurve3(Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * 6.283, s = Math.sin(a), c = Math.cos(a); return new THREE.Vector3((c >= 0 ? 0.06 : -0.05) + c * 0.0495, 0, s * 0.0495); }), true);
  for (const y of [-0.11, 0.06]) { const t = new THREE.TubeGeometry(loop, 72, 0.0035, 6, true).scale(1, 3.4, 1); t.computeVertexNormals(); S.add(t.translate(0, cy + y, bz), B.chest, rgb('#1b1d1d'), 2, 0.85); }
  for (const y of [-0.11, 0.06]) S.add(new THREE.BoxGeometry(0.03, 0.028, 0.008).translate(0.005, cy + y, bz - 0.05), B.chest, STEEL, 4, 0.45);
  helmet(S, f.meta.face, J);
  watch(S, J);
  return S.geometry();
}

/** Tomás: vem inteiro de `tools/models/hero.py` */
function build(soft: boolean): THREE.BufferGeometry {
  const g = open('tomas', soft).S.geometry();
  if (soft || LEVE) return g;
  // as mãos e os antebraços enchem o ecrã no plano do relógio
  const near = new Set<number>([B.handL, B.foreL]);
  return refine(g, (bone) => near.has(bone), 1);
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
