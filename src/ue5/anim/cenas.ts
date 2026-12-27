/** Cenas de ensaio: as mesmas para o laboratório e para os testes. O corpo move-se como no jogo; a animação só vê o resultado. */
import type { PoseCorpo } from './corpo';
import { acelera, roda, SALTO, APANHAR } from './marcha';

export interface Ordem {
  /** velocidade pedida no referencial do corpo: frente e esquerda (m/s) */
  frente?: number; lado?: number;
  yaw?: number; agachado?: boolean; aponta?: boolean; corre?: boolean; salta?: boolean; morto?: boolean;
  /** objeto a apanhar, no referencial do corpo */
  apanha?: [number, number, number];
}
export interface Cena {
  id: string; nome: string; dur: number;
  /** ciclo contínuo a velocidade constante: verifica-se o fecho */
  ciclo?: boolean;
  chao?: (x: number, z: number) => number;
  /** passadas até tudo se repetir: a correr, a respiração leva duas */
  voltas?: number;
  /** cadência em relação à da tabela: para trás e de lado os passos são mais curtos e apressados */
  ritmo?: number;
  /** onde começa a contar (deixa o ciclo estabilizar) */
  desde?: number;
  ordem: (t: number) => Ordem;
}
const reto = (id: string, nome: string, v: number, o: Ordem = {}): Cena => ({ id, nome, dur: 5, desde: 1.5, ciclo: true, ordem: () => ({ frente: v, ...o }) });
const degraus = (_: number, z: number) => Math.max(0, Math.min(1.44, Math.floor((z - 1) / 0.32 + 1) * 0.16));
export const CENAS: Cena[] = [
  { id: 'parado', nome: 'Parado', dur: 26, desde: 1, ciclo: true, ordem: () => ({}) },
  reto('andar', 'Andar', 1.4),
  reto('apressado', 'Passo apressado', 2.1),
  reto('trote', 'Trote (andar do jogo)', 2.9),
  { ...reto('correr', 'Correr', 5, { corre: true }), dur: 15, desde: 11, voltas: 2 },
  reto('agachado', 'Agachado', 1.75, { agachado: true }),
  { ...reto('recuar', 'Recuar a apontar', -1.6, { aponta: true }), ritmo: 1.256 },
  { ...reto('deslado', 'De lado a apontar', 0, { lado: 1.8, aponta: true }), ritmo: 1.50453 },
  { id: 'arrancar', nome: 'Parado → andar → correr → andar', dur: 7, ordem: (t) => (t < 0.8 ? {} : t < 2.6 ? { frente: 1.4 } : t < 5 ? { frente: 5, corre: true } : { frente: 1.4 }) },
  { id: 'travar', nome: 'Correr e travar', dur: 4.5, ordem: (t) => (t < 2.2 ? { frente: 5, corre: true } : {}) },
  { id: 'soluco', nome: 'Arrancar e parar', dur: 6, ordem: (t) => ((t % 1.5) < 0.7 ? { frente: 2.9 } : {}) },
  { id: 'virar', nome: 'Virar em andamento', dur: 6, ordem: (t) => ({ frente: 2.9, yaw: t < 1.5 ? 0 : t < 3.2 ? Math.PI / 2 : -Math.PI / 2 }) },
  { id: 'rodar', nome: 'Rodar no sítio', dur: 6, ordem: (t) => ({ yaw: t < 0.8 ? 0 : t < 2.6 ? 1.2 : t < 4.2 ? -0.9 : 2.2 }) },
  { id: 'saltar', nome: 'Saltar parado', dur: 3, ordem: (t) => ({ salta: t > 0.8 && t < 0.9 }) },
  { id: 'saltarcorrer', nome: 'Saltar a correr', dur: 4.5, ordem: (t) => ({ frente: 4.6, corre: true, salta: t > 2 && t < 2.1 }) },
  { id: 'degrau', nome: 'Cair de um muro', dur: 4, chao: (_x, z) => (z < 2.2 ? 1.1 : 0), ordem: (t) => (t < 0.4 ? {} : t < 2.4 ? { frente: 2.4 } : {}) },
  { id: 'escada', nome: 'Subir degraus', dur: 5, chao: degraus, ordem: () => ({ frente: 1.6 }) },
  { id: 'apanhar', nome: 'Apanhar do chão', dur: 3, ordem: (t) => (t > 0.7 && t < 0.75 ? { apanha: [0.12, 0.08, 0.52] } : {}) },
  { id: 'apanharandar', nome: 'Apanhar da mesa a andar', dur: 4, ordem: (t) => ({ frente: t < 1 ? 1.6 : 0, ...(t > 1.1 && t < 1.15 ? { apanha: [0.25, 0.85, 0.5] as [number, number, number] } : {}) }) },
  { id: 'cair', nome: 'Cair morto', dur: 3.2, ordem: (t) => (t < 1.4 ? { frente: 2.4 } : { morto: true }) },
];

/** o corpo do jogador, com a mesma resposta aos comandos que o jogo */
export class Corpo {
  x = 0; y = 0; z = 0; yaw = 0; giro = 0; vx = 0; vz = 0; vy = 0;
  ar = false; preparar = 0; t = 0;
  apanha: { t: number; x: number; y: number; z: number } | null = null;
  ordem: Ordem = {};
  constructor(readonly cena: Cena) { this.y = this.chao(0, 0); }
  readonly chao = (x: number, z: number): number => this.cena.chao?.(x, z) ?? 0;
  passo(dt: number): void {
    const o = (this.ordem = this.cena.ordem(this.t)); this.t += dt;
    const alvo = o.yaw ?? 0; roda(this, alvo, dt, o.aponta);
    const f = o.morto ? 0 : o.frente ?? 0, l = o.morto ? 0 : o.lado ?? 0, wx = Math.sin(alvo) * f + Math.cos(alvo) * l, wz = Math.cos(alvo) * f - Math.sin(alvo) * l, quer = Math.hypot(wx, wz);
    const v = { x: this.vx, z: this.vz }; acelera(v, wx, wz, dt); this.vx = v.x; this.vz = v.z;
    if (quer < 0.01 && Math.hypot(this.vx, this.vz) < 0.14) this.vx = this.vz = 0;
    this.x += this.vx * dt; this.z += this.vz * dt;
    if (o.salta && !this.ar && !this.preparar) this.preparar = 1e-6;
    if (this.preparar && !this.ar && (this.preparar += dt) >= SALTO.preparar) { this.preparar = 0; this.ar = true; this.vy = SALTO.impulso; }
    const g = this.chao(this.x, this.z);
    if (!this.ar && this.y - g > 0.4) { this.ar = true; this.vy = 0; }
    if (this.ar) { this.vy -= SALTO.gravidade * dt; this.y += this.vy * dt; if (this.y <= g && this.vy < 0) { this.y = g; this.ar = false; } }
    else this.y += (g - this.y) * (1 - Math.exp(-16 * dt));
    if (o.apanha && !this.apanha) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), [ax, ay, az] = o.apanha; this.apanha = { t: 0, x: this.x + ax * c + az * s, y: this.y + ay, z: this.z - ax * s + az * c }; }
    if (this.apanha && (this.apanha.t += dt / APANHAR.duracao) >= 1) this.apanha = null;
  }
  get velocidade(): number { return Math.hypot(this.vx, this.vz); }
}

/** o que o jogo diria à personagem neste instante; `extra`: arma, lanterna, mãos vazias */
export function poseDe(c: Corpo, extra: Partial<PoseCorpo> = {}): PoseCorpo {
  const o = c.ordem;
  return { ground: c.chao, moving: c.velocidade > 0.35, sprinting: !!o.corre, crouching: !!o.agachado, aiming: !!o.aponta, weapon: 'pistol', melee: null, meleeT: 0, recoil: 0, reload: 0, pitch: 0, flashlight: true, inspect: false, dead: !!o.morto, time: c.t, air: c.ar ? c.vy : null, crouchJump: Math.min(1, c.preparar / SALTO.preparar), grab: c.apanha, ...extra };
}
