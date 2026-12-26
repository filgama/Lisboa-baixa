/** Os sobreviventes: Tomás vem inteiro de `tools/models/hero.py`; Inês recebe aqui máscara, correias, coldre e botija. */
import * as THREE from 'three';
import { bodyFile, type BodyId } from '../models/library';
import { B, type Joints } from './biped';
import { refine } from './refine';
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
  return g;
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
  return { S: new Sculpture([], f.parts[soft ? 'lo' : 'hi']), f };
}

/** relógio de pulso no braço esquerdo; os ponteiros são do rig */
function watch(S: Sculpture, J: Joints): void {
  const q = lerp3(J[B.foreL], J[B.handL], 0.8), leather = rgb('#3a2517');
  S.strap(Array.from({ length: 17 }, (_, k) => { const a = (k / 16) * 6.283; return { from: [q[0] + Math.sin(a) * 0.09, q[1], q[2] + Math.cos(a) * 0.09] as V3, to: q }; }), 0.02, 0.004, leather);
}

/** Inês: fato e colete vêm do modelo; máscara, cinto, coldre e botija do maçarico por cima */
function buildInes(soft: boolean): THREE.BufferGeometry {
  const { S } = open('ines', soft), J = HEROES.ines.J, sy = J[B.armL][1], cy = J[B.chest][1], hip = J[B.hips][1];
  const DARK = rgb('#22262a'), LEA = rgb('#3a2517'), RUB = rgb('#15181a'), STEEL = rgb('#8d8f8a');
  // máscara de meia face pendurada ao pescoço
  const m = S.stick([0, sy + 0.005, 0.4], [0, sy + 0.005, 0]).p;
  S.add(new THREE.SphereGeometry(0.048, 16, 12).scale(1.05, 0.95, 0.7).translate(0, m[1], m[2] + 0.02), B.chest, RUB, 3, 0.55);
  for (const x of [-1, 1]) {
    S.add(new THREE.CylinderGeometry(0.032, 0.032, 0.028, 18).rotateX(Math.PI / 2).rotateY(x * 0.6).translate(x * 0.05, m[1] - 0.012, m[2] + 0.034), B.chest, rgb('#5f6a58'), 3, 0.6);
    S.add(new THREE.CylinderGeometry(0.024, 0.024, 0.006, 18).rotateX(Math.PI / 2).rotateY(x * 0.6).translate(x * 0.058, m[1] - 0.012, m[2] + 0.048), B.chest, rgb('#1d211c'), 3, 0.7);
  }
  for (const x of [-1, 1]) {
    // tiras da máscara e correias da botija, por cima dos ombros
    S.strap([0.17, 0.12, 0.07, 0.02, -0.03].map((z) => ({ from: [x * (0.075 + (0.17 - z) * 0.12), sy + 0.35, z] as V3, to: [x * (0.075 + (0.17 - z) * 0.12), sy - 0.1, z * 0.6] as V3 })), 0.012, 0.004, DARK);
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
    S.add(new THREE.CapsuleGeometry(0.047, h, 6, 18).translate(x, cy - 0.02, b[2] - 0.05), B.chest, rgb(c), 4, 0.5);
    S.add(new THREE.CylinderGeometry(0.014, 0.018, 0.05, 10).translate(x, cy + h / 2 + 0.045, b[2] - 0.05), B.chest, STEEL, 4, 0.35);
  }
  watch(S, J);
  return S.geometry();
}

/** Tomás: vem inteiro de `tools/models/hero.py` */
function build(soft: boolean): THREE.BufferGeometry {
  const g = open('tomas', soft).S.geometry();
  if (soft) return g;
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
