/**
 * Limites anatómicos. Cada junta é decomposta nos seus eixos e recortada; nenhuma pose passa daqui.
 * Convenção do esqueleto: em repouso os braços e as pernas apontam para −y; +z é a frente e +x a esquerda.
 */
import * as THREE from 'three';
import { B, type Joints } from '../creatures/biped';

const G = Math.PI / 180;
type Faixa = readonly [min: number, max: number];
/** `flexao` para a frente, `lado` para fora do corpo, `torcao` para fora */
export interface Limite { flexao: Faixa; lado: Faixa; torcao: Faixa }
const L = (f: Faixa, l: Faixa, t: Faixa): Limite => ({ flexao: [f[0] * G, f[1] * G], lado: [l[0] * G, l[1] * G], torcao: [t[0] * G, t[1] * G] });
export const LIMITES = {
  anca: L([-30, 125], [-28, 45], [-45, 45]),
  joelho: { flexao: [0, 150 * G] as Faixa },
  /** flexão positiva: dorsiflexão (ponta para cima); lado positivo: inversão (sola para dentro) */
  tornozelo: L([-55, 35], [-28, 35], [-32, 32]),
  dedos: { flexao: [-35 * G, 70 * G] as Faixa },
  /** tronco e cabeça: `flexao` para a frente */
  bacia: L([-35, 95], [-25, 25], [-180, 180]),
  coluna: L([-25, 50], [-22, 22], [-30, 30]),
  peito: L([-20, 40], [-18, 18], [-35, 35]),
  pescoco: L([-50, 40], [-30, 30], [-50, 50]),
  cabeca: L([-40, 35], [-28, 28], [-50, 50]),
  ombro: { cone: 172 * G, atras: 62 * G },
  cotovelo: { flexao: [0, 148 * G] as Faixa },
  /** `flexao` da palma; `lado` para o polegar (radial) e para o mindinho (cubital); `torcao`: pronação e supinação */
  pulso: { flexao: [-68 * G, 72 * G] as Faixa, lado: [-32 * G, 22 * G] as Faixa, torcao: [-88 * G, 88 * G] as Faixa },
} as const;

const clamp = (v: number, [a, b]: Faixa): number => Math.min(b, Math.max(a, v));
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _s = new THREE.Quaternion(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _d = new THREE.Vector3();

/** quanto uma junta passou do limite, em radianos; 0 está dentro */
export interface Excesso { junta: string; rad: number }
type Nota = ((junta: string, rad: number) => void) | null;
const over = (v: number, f: Faixa) => Math.max(0, f[0] - v, v - f[1]);

/** separa `q` em torção à volta de `eixo` e inclinação */
function torcer(q: THREE.Quaternion, eixo: THREE.Vector3): number {
  const p = q.x * eixo.x + q.y * eixo.y + q.z * eixo.z, a = 2 * Math.atan2(p, q.w), w = a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a;
  _t.setFromAxisAngle(eixo, w); _s.copy(q).multiply(_q.copy(_t).invert());
  return w;
}
/** tronco, pescoço e cabeça: rotação de Euler à volta de y, x, z */
function tronco(b: THREE.Bone, nome: string, l: Limite, corta: boolean, nota: Nota): void {
  _e.setFromQuaternion(b.quaternion, 'YXZ');
  const f = over(_e.x, l.flexao) + over(_e.z, l.lado) + over(_e.y, l.torcao);
  if (f <= 1e-4) return;
  nota?.(nome, f);
  if (corta) b.quaternion.setFromEuler(_e.set(clamp(_e.x, l.flexao), clamp(_e.y, l.torcao), clamp(_e.z, l.lado), 'YXZ'));
}
/** membro que em repouso aponta para `dir`: ângulos de flexão (frente), lado (fora) e torção */
function membro(q: THREE.Quaternion, dir: THREE.Vector3, s: number): { f: number; l: number; t: number } {
  const t = torcer(q, dir);
  _v.copy(dir).applyQuaternion(_s);
  // relativo à direção de repouso, para a abertura natural dos ossos não contar como desvio
  const f = Math.atan2(_v.z, -_v.y) - Math.atan2(dir.z, -dir.y), l = Math.asin(THREE.MathUtils.clamp(_v.x, -1, 1)) - Math.asin(THREE.MathUtils.clamp(dir.x, -1, 1));
  return { f: Math.atan2(Math.sin(f), Math.cos(f)), l: l * s, t: -t * s };
}

/**
 * Percorre as juntas; com `corta` recorta-as, com `nota` relata o que estava fora.
 * O corte da perna fica para casos extremos: a passada já respeita os limites ao escolher onde pousar o pé.
 */
export function limites(b: THREE.Bone[], J: Joints, corta: boolean, nota: Nota = null): void {
  tronco(b[B.spine], 'coluna', LIMITES.coluna, corta, nota);
  tronco(b[B.chest], 'peito', LIMITES.peito, corta, nota);
  tronco(b[B.neck], 'pescoço', LIMITES.pescoco, corta, nota);
  tronco(b[B.head], 'cabeça', LIMITES.cabeca, corta, nota);
  for (const s of [1, -1]) {
    const e = s > 0, lado = e ? ' esq.' : ' dir.';
    // anca
    const leg = b[e ? B.legL : B.legR], shin = b[e ? B.shinL : B.shinR], foot = b[e ? B.footL : B.footR], toe = b[e ? B.toeL : B.toeR];
    _d.copy(shin.position).normalize();
    let m = membro(leg.quaternion, _d, s), l: Limite = LIMITES.anca, x = over(m.f, l.flexao) + (m.f > 1.2 ? 0 : over(m.l, l.lado)) + over(m.t, l.torcao);
    if (x > 1e-4) {
      nota?.('anca' + lado, x);
      if (corta) {
        const f = clamp(m.f, l.flexao) + Math.atan2(_d.z, -_d.y), k = clamp(m.l, l.lado) * s + Math.asin(_d.x), t = -clamp(m.t, l.torcao) * s;
        leg.quaternion.setFromUnitVectors(_d, _v.set(Math.sin(k), -Math.cos(k) * Math.cos(f), Math.cos(k) * Math.sin(f))).multiply(_t.setFromAxisAngle(_d, t));
      }
    }
    dobra(shin, foot, 1, 'joelho' + lado, LIMITES.joelho.flexao, corta, nota);
    // tornozelo
    _e.setFromQuaternion(foot.quaternion, 'YXZ'); l = LIMITES.tornozelo;
    x = over(-_e.x, l.flexao) + over(_e.y, l.torcao) + over(-_e.z * s, l.lado);
    if (x > 1e-4) { nota?.('tornozelo' + lado, x); if (corta) foot.quaternion.setFromEuler(_e.set(-clamp(-_e.x, l.flexao), clamp(_e.y, l.torcao), -s * clamp(-_e.z * s, l.lado), 'YXZ')); }
    if (toe) { const f = -toe.rotation.x; x = over(f, LIMITES.dedos.flexao); if (x > 1e-4) { nota?.('dedos' + lado, x); if (corta) toe.rotation.x = -clamp(f, LIMITES.dedos.flexao); } }
    // ombro: cone à volta do repouso, e o braço não vai longe para trás
    const arm = b[e ? B.armL : B.armR], fore = b[e ? B.foreL : B.foreR], hand = b[e ? B.handL : B.handR];
    _d.copy(fore.position).normalize();
    _v.copy(_d).applyQuaternion(arm.quaternion);
    const atras = Math.asin(THREE.MathUtils.clamp(-_v.z, -1, 1)); x = Math.max(0, _d.angleTo(_v) - LIMITES.ombro.cone) + Math.max(0, atras - LIMITES.ombro.atras);
    if (x > 1e-4) { nota?.('ombro' + lado, x); if (corta && atras > LIMITES.ombro.atras) { const c = Math.cos(LIMITES.ombro.atras) / Math.max(1e-3, Math.hypot(_v.x, _v.y)); _a.set(_v.x * c, _v.y * c, -Math.sin(LIMITES.ombro.atras)); arm.quaternion.premultiply(_q.setFromUnitVectors(_v.normalize(), _a.normalize())); } }
    dobra(fore, hand, 0, 'cotovelo' + lado, LIMITES.cotovelo.flexao, corta, nota);
    pulso(hand, s, 'pulso' + lado, corta, nota);
  }
  void J;
}
/** ângulo entre os dois ossos de uma dobradiça; `frente`: só dobra com a canela para trás */
export function flexao(meio: THREE.Bone, ponta: THREE.Bone): number {
  return _a.copy(meio.position).normalize().angleTo(_v.copy(ponta.position).normalize().applyQuaternion(meio.quaternion));
}
function dobra(meio: THREE.Bone, ponta: THREE.Bone, frente: number, nome: string, f: Faixa, corta: boolean, nota: Nota): void {
  let a = flexao(meio, ponta);
  // canela à frente da coxa: joelho dobrado ao contrário
  if (frente && a > 0.12) { _v.copy(ponta.position).normalize().applyQuaternion(meio.quaternion); if (_v.z - _a.z > 0.05) a = -a; }
  const x = over(a, f);
  if (x <= 1e-3 || (a < 0 && a > -0.12)) return;
  nota?.(nome, x);
  if (corta) meio.quaternion.slerp(_q.identity(), a <= 0 ? 1 : 1 - f[1] / a);
}
const _polegar = new THREE.Vector3(), _palma = new THREE.Vector3();
/** ângulos do pulso: flexão da palma, desvio (positivo para o polegar) e pronação */
export function anguloPulso(hand: THREE.Bone, s: number): { flexao: number; lado: number; torcao: number } {
  _d.copy(hand.position).normalize();
  const t = torcer(hand.quaternion, _d);
  _polegar.set(0, 0, 1).addScaledVector(_d, -_d.z).normalize(); _palma.crossVectors(_polegar, _d).multiplyScalar(1); // aponta para dentro ou para fora conforme o lado
  if (_palma.x * s > 0) _palma.negate();
  _v.copy(_d).applyQuaternion(_s);
  const c = _v.dot(_d);
  return { flexao: Math.atan2(_v.dot(_palma), c), lado: Math.atan2(_v.dot(_polegar), c), torcao: t };
}
function pulso(hand: THREE.Bone, s: number, nome: string, corta: boolean, nota: Nota): void {
  const a = anguloPulso(hand, s), l = LIMITES.pulso, x = over(a.flexao, l.flexao) + over(a.lado, l.lado) + over(a.torcao, l.torcao);
  if (x <= 1e-4) return;
  nota?.(nome, x);
  if (!corta) return;
  const f = Math.tan(clamp(a.flexao, l.flexao)), k = Math.tan(clamp(a.lado, l.lado)), t = clamp(a.torcao, l.torcao);
  _v.copy(_d).addScaledVector(_palma, f).addScaledVector(_polegar, k).normalize();
  hand.quaternion.setFromUnitVectors(_d, _v).multiply(_t.setFromAxisAngle(_d, t));
}
