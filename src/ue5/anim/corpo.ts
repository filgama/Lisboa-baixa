/**
 * Corpo inteiro de um sobrevivente: junta as pernas (`passada.ts`) ao tronco, à cabeça e aos braços.
 * Não conhece malhas nem luzes, por isso corre igual no jogo, no laboratório e nos testes.
 */
import * as THREE from 'three';
import type { WeaponId } from '../../game/gameRules';
import { B, solveArm, type Joints } from '../creatures/biped';
import type { V3 } from '../creatures/sculpt';
import { limites } from './limites';
import { amacia, membro } from './ik';
import { APANHAR, CAIR, PARADO, TRAVAR } from './marcha';
import { Ritmo } from './ritmo';
import { Passada, type Passo } from './passada';

export interface PoseCorpo {
  /** altura do chão num ponto do mundo, para assentar cada pé */
  ground?: (x: number, z: number) => number;
  moving: boolean; sprinting: boolean; crouching: boolean; aiming: boolean;
  weapon: WeaponId;
  /** arma do golpe em curso e progresso 0..1 */
  melee: 'axe' | 'knife' | null; meleeT: number;
  recoil: number;
  /** 0..1, ou 0 se não estiver a recarregar */
  reload: number;
  pitch: number; flashlight: boolean; inspect: boolean;
  /** mãos livres: a nadar ou a segurar outra coisa */
  unarmed?: boolean;
  dead: boolean; time: number;
  /** 0..1: ergue o pulso esquerdo para ver as horas */
  wrist?: number;
  /** 0..1: acabou de levar uma pancada */
  hurt?: number;
  /** 0..1: água fria pelas pernas acima */
  cold?: number;
  /** velocidade vertical enquanto está no ar */
  air?: number | null;
  /** 0..1: a agachar-se para saltar */
  crouchJump?: number;
  /** a apanhar uma coisa: progresso 0..1 e onde ela está, no mundo */
  grab?: { t: number; x: number; y: number; z: number; /** 0..1: quanto o corpo se dobra */ leve?: number } | null;
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LONGAS: Partial<Record<WeaponId, true>> = { shotgun: true, rifle: true, flamethrower: true };
export const longa = (w: WeaponId): boolean => !!LONGAS[w];
const RX = new THREE.Quaternion().setFromAxisAngle(V(1), -Math.PI / 2), RX_INV = RX.clone().invert();
const RZ_SUPPORT = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -Math.PI / 2);
/** mão quando se veem as horas: palma para a cara, dedos para a direita, polegar para cima */
const WRIST = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0.09, -0.6, 0.795).normalize(), V(0.989, -0.09, -0.18).normalize(), V(0.18, 0.8, 0.58).normalize()));
/** mola amortecida: segue o alvo sem esquinas na velocidade, chega sem passar */
const segue = (p: THREE.Vector3, v: THREE.Vector3, alvo: THREE.Vector3, r: number, dt: number): void => {
  const e = Math.exp(-r * dt); for (const c of ['x', 'y', 'z'] as const) { const d = p[c] - alvo[c], t = (v[c] + r * d) * dt; v[c] = (v[c] - r * t) * e; p[c] = alvo[c] + (d + t) * e; }
};
const { smoothstep, clamp, lerp } = THREE.MathUtils, TAU = Math.PI * 2;
/** quanto a mão da lanterna aceita fugir do ângulo reto com o feixe: a pega é oblíqua na palma */
const PEGA = 0.78;
/** quando o antebraço se alinha com o feixe, a mão tomba sempre para o mesmo lado em vez de saltar */
const PEGA_CIMA = 0.6;
/** tronco: rapidez da queda para a frente ao arrancar, inclinação a subir degraus, inclinação por m/s² nas curvas */
const BAIXA = 0.25, POUSA = 0.25, ARRANCA = 22, SUBIDA = 0.14, CURVA = 0.028;
const BRACOS = [B.armL, B.foreL, B.handL, B.armR, B.foreR, B.handR], JUNTAS = [...BRACOS, B.legL, B.shinL, B.footL, B.legR, B.shinR, B.footR];
/** aceleração angular máxima de uma junta do braço (rad/s²) */
const FORCA = 480;

export class CorpoAnimado {
  readonly pernas: Passada;
  readonly wR = V(-0.3, 1, 0.16); readonly wL = V(0.24, 1.3, 0.2);
  readonly qR = new THREE.Quaternion().copy(RX); readonly qL = new THREE.Quaternion();
  /** origem do feixe da lanterna, no referencial do corpo */
  readonly feixe = V(0.2, 1.3, 0.3);
  crouch = 0; lean = 0;
  /** pega da lanterna: 0 polegar para a frente, 1 ao contrário (a apontar) */
  pega = 0;
  /** diagnóstico: cada vez que uma junta pediu mais do que o corpo dá */
  cortou: ((junta: string, rad: number) => void) | null = null;
  private nova = true; private prep = 0; private prepV = 0; private tired = 0; private ar = 0; private idle = 0; private jolt = 0; private fall = 0; private poseArma = 0; private livre = 0; private asa = 0; private arranque = 0; private ladeia = 0; private readonly q0 = V(); private readonly maoL = new THREE.Quaternion();
  private readonly vR = V(); private readonly mR = V(); private readonly mL = V(); private readonly antR = V();
  /** braços soltos: ombro, cotovelo e pulso, cada um atrasado em relação ao anterior */
  private readonly solto = [[0, -0.1, 0.2, 0, 0], [0, -0.1, 0.2, 0, 0]];
  private readonly t1 = V(); private readonly t2 = V(); private readonly t3 = V();
  private readonly look = new THREE.Quaternion(); private readonly q1 = new THREE.Quaternion(); private readonly q2 = new THREE.Quaternion(); private readonly q3 = new THREE.Quaternion();
  private readonly e = new THREE.Euler(); private readonly m = new THREE.Matrix4();
  private readonly passo: Passo = { dt: 0, agachado: 0, aponta: false, ar: null, preparar: 0, descida: 0, avanco: 0, inclina: 0, tomba: 0, vira: 0, peso: 0, morto: null };
  private readonly morto = { x: 0 };
  /** altura da mira dos braços: segue a bacia com um pequeno atraso */
  private baixo = 0;

  constructor(readonly root: THREE.Object3D, readonly bones: THREE.Bone[], readonly J: Joints, readonly L: V3, readonly R: V3) { this.pernas = new Passada(bones, J); this.ritmo = new Ritmo(root, bones); }
  private readonly ritmo: Ritmo; private arAntes = false;

  get fase(): number { return this.pernas.fase; }
  /** só torso e pernas: para medir ou para quem trata dos braços à parte */
  pose(p: PoseCorpo, dt: number, apoio?: V3 | null): void {
    if (this.nova) { this.nova = false; if (!p.dead) this.simula({ ...p, grab: null }, 1, apoio); }
    const ar = (p.air ?? null) !== null; this.ritmo.avanca(dt, (d) => this.simula(p, d, apoio), ar !== this.arAntes); this.arAntes = ar;
  }
  private simula(p: PoseCorpo, dt: number, apoio?: V3 | null): void {
    const b = this.bones, J = this.J, P = this.pernas, k = (r: number) => 1 - Math.exp(-r * dt), o = this.passo, T9 = p.time, TI = (TAU / PARADO.ciclo) * T9;
    // fôlego: quem corre fica a arfar uns segundos; quem está parado olha em volta e muda o peso de perna
    this.tired += ((p.sprinting ? 1 : 0) - this.tired) * (1 - Math.exp(-dt / (p.sprinting ? 2.4 : 5)));
    if (this.tired < 0.002) { const alvo = TI * PARADO.respiracoes; this.ar += dt * (TAU * PARADO.respiracoes) / PARADO.ciclo; this.ar += Math.sin(alvo - this.ar) * k(1); } else {
      this.ar += dt * (1.6 + this.tired * 3.4);
      // a correr, a respiração acerta-se com a passada: uma por cada duas
      if (p.sprinting && P.w > 0.5) { const alvo = (TAU * P.voltas) / 2; this.ar += dt * ((TAU * P.g.cadencia) / 240 - 1.6 - this.tired * 3.4) * this.tired + Math.sin(alvo - this.ar) * k(2.5) * this.tired; }
    }
    this.idle += ((p.moving || p.aiming || p.crouching || p.inspect || p.melee || p.grab || p.dead || (p.wrist ?? 0) > 0 || (p.air ?? null) !== null ? 0 : 1) - this.idle) * k(1.6);
    this.jolt = Math.max(this.jolt * Math.exp(-7 * dt), p.hurt ?? 0);
    this.crouch += ((p.crouching ? 1 : 0) - this.crouch) * k(10);
    const breath = Math.sin(this.ar) * (1 + this.tired * 1.6), cold = (p.cold ?? 0) * (0.6 + 0.4 * Math.sin(T9 * 0.8)), shiver = Math.sin(T9 * 47) * Math.sin(T9 * 5.3) * cold, low = this.crouch, idle = this.idle;
    const gaze = Math.tanh((Math.sin(TI * 2) * 0.6 + Math.sin(TI * 3 + 1) * 0.5) * 2.6) * 0.5 * idle, peso = clamp(Math.sin(TI * 2 + 0.6) * 1.6, -1, 1) * idle;

    // o que as mãos pedem ao corpo: dobrar-se até ao que está no chão
    const gr = p.grab, gt = gr ? gr.t : 0, G = gr ? smoothstep(gt, 0, APANHAR.toque) * (1 - smoothstep(gt, APANHAR.toque + APANHAR.fica, 1)) : 0;
    let curva = 0; const alvo = this.t3;
    if (gr) { this.root.worldToLocal(alvo.set(gr.x, gr.y, gr.z)); const d = Math.hypot(alvo.x, alvo.z); if (d > 0.62) { alvo.x *= 0.62 / d; alvo.z *= 0.62 / d; } if (alvo.z < 0.16) alvo.z = 0.16; curva = clamp((J[B.armL][1] - 0.5 - alvo.y) / 0.85, 0.28, 1) * G * (gr.leve ?? 1); }

    // inclinação: a da marcha, mais o que a aceleração e a travagem pedem
    const g = P.g, af = P.acel.x * P.way.x + P.acel.z * P.way.z, forward = P.way.z, w = P.w;
    const empurra = clamp(af * TRAVAR.avanco, 0, TRAVAR.avancoMax) - Math.min(TRAVAR.recuoMax, P.trava * TRAVAR.recuo * 17);
    // o impulso do arranque dura pouco: o tronco cai depressa para a frente e endireita-se devagar
    this.arranque += (Math.max(0, empurra) - this.arranque) * k(empurra > this.arranque ? ARRANCA : 4.5);
    const leanTo = (g.tronco * w + this.arranque + Math.min(0, empurra) + SUBIDA * smoothstep(P.subida, 0.15, 0.7)) * forward;
    this.lean += (leanTo - this.lean) * k(12 + 6 * P.trava);
    // a curva também: deita-se depressa para dentro e volta com calma
    const ladeia = clamp((P.acel.x * P.way.z - P.acel.z * P.way.x) * CURVA, -0.26, 0.26) * w; this.ladeia += (ladeia - this.ladeia) * k(Math.abs(ladeia) > Math.abs(this.ladeia) ? 14 : 5);
    const lateral = this.ladeia, afunda = this.segue(P.absorve, dt), ks = Math.exp(-30 * dt), pd = this.prep - (p.crouchJump ?? 0), pt = (this.prepV + 30 * pd) * dt;
    this.prepV = (this.prepV - 30 * pt) * ks; const prep = (this.prep = (p.crouchJump ?? 0) + (pd + pt) * ks);
    const dobra = this.lean + low * 0.42 + curva * APANHAR.tronco + 1.1 * (1 - Math.exp(-Math.max(0, afunda) * 3)) + prep * 0.75;

    // --- a cair
    this.fall = p.dead ? this.fall + dt : 0;
    const F = this.fall, ajoelha = smoothstep(F, 0, CAIR.joelhos), tomba = smoothstep(F, CAIR.joelhos * 0.72, CAIR.chao) ** 1.35, assenta = smoothstep(F, CAIR.chao, CAIR.fim);
    if (p.dead) {
      const y0 = J[0][1] - P.baixou * (F < dt * 1.5 ? 1 : 0); if (F < dt * 1.5) this.morto.x = y0;
      const ky = 0.5, ch = 0.155, y = lerp(lerp(this.morto.x, ky, ajoelha ** 1.4), ch, tomba) + Math.sin(Math.PI * clamp((F - CAIR.chao) / 0.22, 0, 1)) * 0.018;
      o.morto = { y, z: lerp(0, 0.3, ajoelha) + tomba * 0.3, x: lerp(this.lean * 0.3, 0.2, ajoelha) + tomba * 1.32 - assenta * 0.03, deita: smoothstep(tomba, 0.1, 1) };
    } else o.morto = null;

    o.dt = dt; o.ground = p.ground; o.agachado = low * (1 - 0.6 * G); o.aponta = p.aiming; o.ar = p.dead ? null : p.air ?? null; o.preparar = prep;
    // o que o arranque e a subida pedem dobra só a coluna: a bacia e as pernas seguem a passada
    const so = this.arranque * forward + SUBIDA * smoothstep(P.subida, 0.15, 0.7);
    o.descida = curva * APANHAR.descida + Math.abs(this.ladeia) * BAIXA; o.avanco = -curva * APANHAR.recuo - (dobra - so) * 0.05 + POUSA * Math.max(0, afunda); o.inclina = (this.lean - so) * 0.3 + w * 0.1 * smoothstep(P.sp, 0.8, 3) * forward + low * 0.1 + curva * 0.55 + prep * 0.25 + 0.2 * (1 - Math.exp(-Math.max(0, afunda) * 3));
    o.tomba = -lateral * 0.6; o.vira = 0; o.peso = peso;
    P.avanca(this.root, o);

    // --- tronco: o peito roda ao contrário da bacia e atrasa-se um pouco em relação a ela
    const hips = b[B.hips], c1 = TAU * P.fase, atras = P.w > 0.02 && forward < -0.2 ? -1 : 1, torax = Math.cos(c1 - 0.22) * g.torax * w * P.rot * atras * (p.aiming ? 0.35 : 1), resta = torax - (hips.rotation.y);
    const up = p.inspect || p.dead ? 0 : clamp(p.pitch, -0.55, 0.5), sobra = dobra - o.inclina, H = clamp(hips.rotation.z, -0.3, 0.3), respira = breath * (0.012 + 0.016 * idle);
    if (p.dead) {
      b[B.spine].rotation.set(lerp(0.12, -0.06, tomba), 0.1 * tomba, 0); b[B.chest].rotation.set(lerp(0.3 * ajoelha, -0.1, tomba), 0.16 * tomba, 0);
      b[B.neck].rotation.set(lerp(0.2 * ajoelha, -0.18, tomba) + assenta * 0.1, 0.4 * tomba, 0); b[B.head].rotation.set(lerp(0.25 * ajoelha, -0.15, tomba) + assenta * 0.1, 0.62 * tomba, 0.1 * tomba);
    } else {
      b[B.spine].rotation.set(sobra * 0.52 - up * 0.18, resta * 0.45 + this.jolt * 0.2, -H * 0.55 - lateral * 0.2 + -peso * 0.045, 'YXZ');
      b[B.chest].rotation.set(sobra * 0.48 - up * 0.18 + respira - this.jolt * 0.32 + shiver * 0.012, resta * 0.55 + gaze * 0.3 + this.jolt * 0.3, -H * 0.45 - lateral * 0.2, 'YXZ');
      // --- cabeça: estável no espaço, seja o que for que o tronco faça
      hips.updateMatrix(); this.q1.copy(hips.quaternion).multiply(b[B.spine].quaternion).multiply(b[B.chest].quaternion);
      const desce = curva * 0.55 + G * 0.42 + low * 0.04 + clamp(afunda, 0, 0.2);
      this.q2.setFromEuler(this.e.set(-up * 0.96 + desce + this.lean * 0.12 - breath * 0.006 + this.jolt * 0.2 + shiver * 0.01 + Math.sin(TI * 2 + 2) * 0.05 * idle, (p.inspect ? 0 : -0.05) + gaze * 1.1 + this.jolt * 0.2 + (gr ? Math.atan2(alvo.x, alvo.z) * 0.4 * G : 0), -lateral * 0.3 + Math.sin(TI + 1) * 0.035 * idle, 'YXZ'));
      this.q3.copy(this.q1).invert().multiply(this.q2);
      b[B.neck].quaternion.identity().slerp(this.q3, 0.45);
      b[B.head].quaternion.copy(b[B.neck].quaternion).invert().multiply(this.q3);
    }
    this.baixo += (P.baixou - this.baixo) * k(30);
    this.bracos(p, dt, { breath, shiver, up: clamp(p.pitch, -0.55, 0.5), G, alvo, F, ajoelha, tomba, assenta }, apoio ?? null);
    limites(b, J, true, this.cortou);
    if (this.pronto) this.inercia(dt, p.dead ? JUNTAS : BRACOS); else { this.pronto = true; JUNTAS.forEach((n, i) => { this.antes[i].copy(b[n].quaternion); this.giro[i].set(0, 0, 0); }); }
    limites(b, J, true, this.cortou);
  }

  private af = 0; private afV = 0;
  /** o tronco cede à aterragem um instante depois das pernas, e sem esticão */
  private segue(x: number, dt: number): number { const r = 15, d = this.af - x, t = (this.afV + r * d) * dt, e = Math.exp(-r * dt); this.afV = (this.afV - r * t) * e; return (this.af = x + (d + t) * e); }
  private pronto = false; private readonly antes = JUNTAS.map(() => new THREE.Quaternion()); private readonly giro = JUNTAS.map(() => V());
  /** um braço tem massa: a velocidade de cada junta não muda mais do que os músculos deixam num fotograma */
  private inercia(dt: number, quais: readonly number[]): void {
    if (dt <= 0) return;
    // as pernas só passam por aqui quando o corpo cai: de pé, quem manda nelas é o chão
    for (let i = quais.length; i < JUNTAS.length; i++) { this.giro[i].set(0, 0, 0); this.antes[i].copy(this.bones[JUNTAS[i]].quaternion); }
    quais.forEach((n, i) => {
      amacia(this.bones[n].quaternion, this.antes[i], this.giro[i], dt, FORCA);
    });
  }

  /** leva um pulso a um ponto do referencial do corpo */
  private alcanca(left: boolean, target: THREE.Vector3, q: THREE.Quaternion | null, pole: THREE.Vector3, relogio = false): void {
    const b = this.bones;
    for (const i of [B.hips, B.spine, B.chest]) b[i].updateMatrix();
    this.m.copy(b[B.hips].matrix).multiply(b[B.spine].matrix).multiply(b[B.chest].matrix);
    this.q2.setFromRotationMatrix(this.m).invert(); this.m.invert();
    this.t1.copy(target).applyMatrix4(this.m);
    const hq = q ? this.q1.copy(this.q2).multiply(q) : null, ids = left ? [B.armL, B.foreL, B.handL] : [B.armR, B.foreR, B.handR];
    // o plano do relógio foi composto com a mão a rodar sobre o pulso: fica como estava
    if (relogio) solveArm(b[ids[0]], b[ids[1]], b[ids[2]], this.t1, pole, hq); else membro(b[ids[0]], b[ids[1]], b[ids[2]], this.t1, pole, hq, false, 0.55);
  }
  /** direção do antebraço, no referencial do corpo, depois de resolvido o braço esquerdo */
  private antebraco(out: THREE.Vector3): THREE.Vector3 {
    const b = this.bones; return out.copy(b[B.handL].position).normalize().applyQuaternion(b[B.foreL].quaternion).applyQuaternion(b[B.armL].quaternion).applyQuaternion(this.q3.copy(this.q2).invert());
  }

  /** braço solto: o ombro segue a passada, o cotovelo segue o ombro e o pulso segue o cotovelo, cada um com o seu atraso */
  private balouca(i: number, dt: number, breath: number, morto: { F: number; ajoelha: number; tomba: number } | null): void {
    const P = this.pernas, g = P.g, b = this.bones, s = i ? -1 : 1, st = this.solto[i], w = P.w, k = (r: number) => 1 - Math.exp(-r * dt), c = Math.cos(TAU * P.fase) * -s, voo = P.pairar ? 1 : 0;
    const rumo = P.way.z < -0.2 ? -0.5 : 1, amp = g.braco * w * rumo;
    // negativo: braço para a frente
    const ombro = 0.02 - c * amp - 0.1 * amp - voo * 0.45 - P.absorve * 1.2, dobra = lerp(0.24, g.cotovelo, w) + Math.max(0, c) * amp * 0.55 + voo * 0.5 + P.absorve * 1.4, abre = s * (-0.09 + 0.06 * w * smoothstep(P.sp, 2, 4) + voo * 0.42 + P.absorve * 0.6);
    const v = st[0]; st[0] += (ombro - st[0]) * k(26); st[1] += (abre - st[1]) * k(10);
    // o cotovelo persegue o que o ombro pede: chega uns 50 ms depois
    st[2] += (dobra - st[2]) * k(15);
    const om = dt > 0 ? (st[0] - v) / dt : 0; st[3] += (clamp(om * 0.045, -0.35, 0.35) - st[3]) * k(12);
    st[4] += ((g.torax * w * c * 0.5) - st[4]) * k(12);
    if (morto) { const q = morto.ajoelha * (1 - morto.tomba); st[0] = lerp(st[0], -0.5 * q, k(20)); }
    b[i ? B.armR : B.armL].quaternion.setFromEuler(this.e.set(st[0], st[4], st[1] + s * breath * 0.004, 'YXZ'));
    b[i ? B.foreR : B.foreL].quaternion.setFromEuler(this.e.set(-st[2], 0, 0, 'XYZ'));
    // a mão fica para trás no arranque de cada balanço
    b[i ? B.handR : B.handL].quaternion.setFromEuler(this.e.set(-st[3], 0, s * -0.06, 'XYZ'));
  }

  private bracos(p: PoseCorpo, dt: number, o: { breath: number; shiver: number; up: number; G: number; alvo: THREE.Vector3; F: number; ajoelha: number; tomba: number; assenta: number }, apoio: V3 | null): void {
    const P = this.pernas, g = P.g, w = P.w, { breath, shiver } = o, k = (r: number) => 1 - Math.exp(-r * dt), long = !p.inspect && !p.unarmed && !p.melee && longa(p.weapon), low = this.crouch, idle = this.idle, pit = o.up, T = this.t2;
    if (p.dead) {
      // as mãos vão à frente amparar a queda e ficam onde caem: só ângulos, para nenhuma junta trocar de lado
      const lento = k(7 + 6 * o.ajoelha);
      for (const i of [0, 1]) {
        const s = i ? -1 : 1, t = o.tomba, ids = i ? [B.armR, B.foreR, B.handR] : [B.armL, B.foreL, B.handL];
        // o esquerdo vai à frente amparar; o direito, com a arma, abre-se para o lado e chega tarde
        const cedo = smoothstep(o.F, i ? 0.22 : 0.04, i ? 0.6 : 0.4), alvo = [[lerp(lerp(0.15, i ? -0.35 : -1.35, cedo), i ? -0.7 : -2.05, t), s * 0.1 * t, s * lerp(i ? 0.2 + 0.55 * cedo : 0.16, i ? 0.95 : 0.6, t)], [lerp(i ? -0.5 : lerp(-0.9, -0.35, cedo), i ? -0.45 : -0.9, t), 0, 0], [lerp(i ? -0.1 : 0.35 * cedo, -0.25, t), 0, 0]];
        ids.forEach((n, x) => this.bones[n].quaternion.slerp(this.q1.setFromEuler(this.e.set(alvo[x][0], alvo[x][1], alvo[x][2], 'YXZ')), lento));
      }
      return;
    }
    this.pega += ((p.aiming ? 1 : 0) - this.pega) * k(14);
    const solta = p.inspect || (p.unarmed && !p.flashlight && !(p.wrist ?? 0));
    this.livre += ((solta ? 1 : 0) - this.livre) * k(12);
    const c = Math.cos(TAU * P.fase), corre = smoothstep(P.sp, 1.8, 4.2) * w, bombeia = g.braco * w * (long ? 0.12 : lerp(0.3, 0.36, corre)) * (P.way.z < -0.2 ? -0.4 : 1) * (p.aiming ? 0.12 : 1);
    const sobe = -this.baixo * 0.96, fz = (this.lean > 0 ? this.lean * 0.5 : -this.lean * 0.35) + low * 0.2 - Math.min(0.1, P.absorve * 0.2), asa = this.asa, atras = this.prep, peg0 = o.G;
    this.asa += ((P.pairar ? 0.35 + 0.65 * smoothstep(p.air ?? 0, -2.5, 1) + 0.55 * smoothstep(-(p.air ?? 0), 2.4, 4) : 0) - this.asa) * k(P.pairar ? 13 : 7); const solo = asa * 0.3 - atras * 0.16 - P.absorve * 0.4;
    // --- mão da arma
    const rl = p.reload > 0 ? Math.sin(Math.min(1, p.reload) * Math.PI) : 0; let rx = -pit, ry = 0, rz = 0;
    if (p.melee) {
      const t = p.meleeT, s = t < 0.32 ? -(t / 0.32) : -1 + 2 * Math.min(1, (t - 0.32) / 0.34);
      if (p.melee === 'axe') { T.set(-0.2 + 0.16 * (s + 1), 1.42 - 0.2 * s, 0.32 + 0.12 * (1 - s * s)); rx = -pit + 0.45 + s * 1.15; ry = s * 0.45; rz = -s * 0.35; }
      else { T.set(-0.26 + 0.2 * (s + 1), 1.3, 0.4 + 0.1 * (1 - s * s)); rx = 1.35; ry = -0.75 + (s + 1) * 0.75; }
    } else if (p.weapon === 'pistol' || p.unarmed) {
      if (p.aiming) T.set(-0.09, 1.455 + pit * 0.42, 0.45); else { T.set(-0.27, 1.02 + corre * 0.07, 0.22 - corre * 0.2); const pende = Math.max(idle, w * (1 - corre) * (1 - low) * (1 - smoothstep(P.subida, 0.1, 0.5))); T.y -= pende * 0.1; T.z -= pende * 0.1; rx = 0.95 - pit * 0.3 - corre * 0.1 + pende * 0.35; ry = 0.12; }
    } else if (p.weapon === 'axe') { T.set(-0.27, 1.06, 0.26); rx = 0.32; ry = 0.1; rz = 0.18; }
    else if (p.weapon === 'flamethrower') { T.set(-0.2, 1.05, 0.1); rx = -pit * 0.9; }
    else if (p.aiming) T.set(-0.11, 1.36 + pit * 0.24, 0.24);
    else { T.set(-0.18, 1.14, 0.14); rx = 0.42 - pit * 0.4; ry = 0.42; }
    T.y += sobe + rl * -0.05 + solo + breath * 0.003; T.z += fz - p.recoil * 0.45;
    // saltar: os braços recuam ao agachar, sobem com o corpo e abrem para o equilíbrio
    if (!p.aiming && !p.melee) { T.z += asa * 0.08 - atras * lerp(0.42, 0.12, corre); T.x -= asa * 0.1; }
    // a apanhar, a arma fica de lado e atrás, longe da cara
    if (peg0 > 0 && !p.melee && !long) { T.y -= peg0 * 0.42 * (p.grab?.leve ?? 1); T.z -= peg0 * 0.3; T.x -= peg0 * 0.16; rx += peg0 * 0.45; }
    // o braço direito vai à frente com a perna esquerda, em arco: sobe quando avança e fecha para o centro
    if (!p.melee) { const f = c * bombeia; T.z += f * (f > 0 ? 0.8 : 1); T.y += (Math.max(0, f) * lerp(0.75, 0.3, corre) - Math.max(0, -f) * 0.1) * (long ? 0.4 : 1); T.x += Math.max(0, f) * 0.3; }
    rx -= p.recoil * 1.5; rz += rl * 0.5; rx -= rl * 0.25;
    // a mão chega primeiro, a rotação do pulso depois; a apontar é tudo imediato
    const pressa = p.melee ? 60 : p.aiming ? 22 : 17, f2 = p.melee ? 60 : p.aiming ? 20 : 11;
    segue(this.wR, this.mR, T, pressa * 2, dt);
    this.vR.lerp(T.subVectors(this.wR, this.antR).multiplyScalar(dt > 0 ? 1 / dt : 0), k(14)); this.antR.copy(this.wR);
    const arrasto = p.aiming || p.melee ? 0 : clamp((this.vR.y - this.vR.z * 0.35) * 0.12, -0.22, 0.22);
    this.look.setFromEuler(this.e.set(rx + arrasto, ry, rz, 'YXZ'));
    this.qR.slerp(this.q1.copy(this.look).multiply(RX), k(f2));
    this.alcanca(false, this.wR, this.qR, T.set(-0.55, -1, -0.45).clone());

    // --- mão esquerda: horas, apoio, lanterna ou solta
    const relogio = (p.wrist ?? 0) > 0.01, peg = o.G;
    if (relogio) {
      // a lanterna fica na mão: um punho fechado à volta de nada parecia partido
      segue(this.wL, this.mL, T.set(0.02, 1.3 + sobe + breath * 0.004, 0.34), 18, dt); this.qL.slerp(WRIST, k(9));
      this.alcanca(true, this.wL, this.qL, V(0.5, -1, -0.2), true);
      this.feixe.lerp(T.set(0.12, 1.36 + sobe, 0.26 + fz), k(14));
    } else if (long && peg < 0.01) {
      const s = apoio ?? [0, 0, 0.3];
      this.look.copy(this.qR).multiply(RX_INV); this.qL.copy(this.look).multiply(RZ_SUPPORT);
      T.set(...this.R).applyQuaternion(this.qR).add(this.wR).add(this.t1.set(s[0], s[1] - 0.02 - rl * 0.1, s[2] - rl * 0.16).applyQuaternion(this.look));
      T.sub(this.t1.set(...this.L).applyQuaternion(this.qL));
      segue(this.wL, this.mL, T, 60, dt); this.alcanca(true, this.wL, this.qL, V(0.5, -1, -0.2));
      this.feixe.lerp(T.set(0.12, 1.36 + sobe, 0.26 + fz), k(14));
    } else if (p.flashlight || peg > 0.01) {
      // lanterna baixa, à frente da anca, polegar para a frente; a apontar sobe e empunha-se ao contrário, junto à arma
      if (p.aiming) T.set(0.07, 1.4 + pit * 0.36 - rl * 0.2, 0.33); else T.set(0.27, 1.02 + pit * 0.2 - rl * 0.1 + corre * 0.08 - idle * 0.06, 0.24 - corre * 0.2 - idle * 0.06);
      T.y += sobe * 1.0 + breath * 0.005 + shiver * 0.005 + solo; T.z += fz; T.x += shiver * 0.004;
      if (!p.aiming) { T.z += asa * (0.04 + 0.2 * corre) - atras * lerp(0.32, 0.05, corre); T.x += asa * 0.1; T.y -= asa * 0.14 * corre; const f = -c * bombeia * lerp(0.7, 1, corre); T.z += f * (f > 0 ? 0.8 : 1); T.y += Math.max(0, f) * 0.5 - Math.max(0, -f) * 0.15; T.x -= Math.max(0, f) * 0.3; }
      if (peg > 0) { T.lerp(this.t1.set(o.alvo.x, Math.max(o.alvo.y + 0.06, 0.07 + (1 - (p.grab?.leve ?? 1)) * 0.75), o.alvo.z - 0.05), peg); T.z += Math.sin(Math.PI * peg) * 0.16; }
      segue(this.wL, this.mL, T, peg > 0 ? 34 : p.aiming ? 40 : 30, dt);
      this.alcanca(true, this.wL, null, T.set(p.aiming ? 0.75 : 0.35, -1, p.aiming ? -0.15 : lerp(0.05, -0.7, corre)).clone());
      const mao = this.bones[B.handL];
      if (peg > 0) {
        // a apanhar, a mão continua o antebraço: nada de torcer o pulso até ao chão
        mao.quaternion.copy(this.maoL.slerp(this.q1.identity(), k(12)));
        this.qL.copy(this.q2).invert().multiply(this.bones[B.armL].quaternion).multiply(this.bones[B.foreL].quaternion).multiply(mao.quaternion);
      } else {
        const fa = this.antebraco(this.t1), punhal = p.aiming ? 1 : -1, cai = pit + (p.aiming ? 0 : 0.55 * corre), mira = T.set(0, Math.sin(cai), Math.cos(cai)), d = this.t3;
        // a mão continua o antebraço, tombada o preciso para o feixe seguir em frente
        const al = fa.dot(mira); d.copy(fa).addScaledVector(mira, -al).addScaledVector(this.q0.set(0, Math.cos(pit), -Math.sin(pit)), PEGA_CIMA * punhal).normalize().addScaledVector(mira, clamp(al, -PEGA, PEGA)).normalize();
        const z = V().copy(mira).addScaledVector(d, -mira.dot(d)).multiplyScalar(-punhal).normalize(), y = d.clone().negate(), x = V().crossVectors(y, z);
        const quer = new THREE.Quaternion().setFromRotationMatrix(this.m.makeBasis(x, y, z));
        this.qL.slerp(quer, k(p.aiming ? 18 : 13));
        this.alcanca(true, this.wL, this.qL, T.set(p.aiming ? 0.75 : 0.35, -1, p.aiming ? -0.15 : lerp(0.05, -0.7, corre)).clone());
        this.maoL.copy(mao.quaternion);
      }
      this.feixe.lerp(T.copy(this.wL).lerp(this.t1.set(0.2, 1.3 + sobe, 0.24 + fz), peg).addScaledVector(this.t3.set(0, Math.sin(pit), Math.cos(pit)), 0.17), k(40));
    }
    // --- mãos vazias
    if (this.livre > 0.002 || (!long && !p.flashlight && !relogio && peg <= 0.01)) {
      const ids = [B.armL, B.foreL, B.handL, B.armR, B.foreR, B.handR], so = solta ? this.livre : 1;
      for (const i of [0, 1]) {
        const direita = i === 1; if (direita && !solta && this.livre < 0.002) continue;
        if (!direita && (relogio || peg > 0.01)) continue;
        const tres = ids.slice(i * 3, i * 3 + 3).map((n) => this.bones[n]), antes = tres.map((x) => x.quaternion.clone());
        this.balouca(i, dt, breath, null);
        const mix = direita ? this.livre : solta ? so : long || p.flashlight ? this.livre : 1;
        if (mix < 0.998) tres.forEach((x, n) => { const q = x.quaternion.clone(); x.quaternion.copy(antes[n]).slerp(q, mix); });
      }
    }
  }
}
