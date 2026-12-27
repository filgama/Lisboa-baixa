/**
 * Pernas e bacia. No apoio, o pé fica preso a um ponto do mundo e a perna segue-o por cinemática inversa;
 * no ar, a perna é conduzida a partir da anca: ângulo da anca, dobra do joelho e tornozelo, cada um com a sua curva.
 * Serve o Tomás, a Inês e os infetados.
 */
import * as THREE from 'three';
import { B, SOLA, type Joints } from '../creatures/biped';
import { aberturaDe, amacia, alcance, dobraDe, maximo, membro } from './ik';
import { MARCHA, PARADO, SALTO, TRAVAR, marcha, passada, type Marcha } from './marcha';

/** aceleração angular máxima das juntas de uma perna no ar (rad/s²) */
const FORCA = 540;
const DESCAI = 0.045, DESCE = 0.6, ANTES = 1.3, TIRA = 0.9, RECOLHE = 0.7, COXA = 0.3, ESC = 0.4, SOBE = 40, VIR = 0.1, DEG = 0.7, COLA = 0.3, LADO = -0.24, DELADO = -0.45, ALTURA_DEDOS = 0.018, { smoothstep, clamp, lerp } = THREE.MathUtils, TAU = Math.PI * 2;

interface Pe {
  no: boolean;
  /** pousado: ponto do mundo por baixo do tornozelo com o pé assente, rotação, e ângulo com que aterrou */
  x: number; y: number; z: number; yaw: number; th0: number; th: number; thV: number;
  /** no ar: fase a que largou e progresso */
  larga: number; u: number;
  /** perna no referencial da bacia: anca para a frente, anca para o lado, joelho, tornozelo; e as suas velocidades */
  j: number[]; v: number[]; j0: number[]; v0: number[];
  chao: number;
  /** a perna já não dá mais: larga o chão */
  estica: boolean;
  /** a rodar sobre a ponta: calcanhar no ar */
  roda: number; sobe: number;
  /** distância da anca ao tornozelo no fotograma anterior */
  d: number;
  /** vem de um salto: a sola nunca passa o chão, mesmo no início do balanço */
  solto: number;
  /** no ar: ponto do mundo onde vai pousar; fixa-se à medida que o pé desce */
  tx: number; tz: number; ty: number;
  /** vai pousar noutro degrau: assenta a planta toda, sem bater com o calcanhar */
  plano: number;
  antes: THREE.Quaternion[]; giro: THREE.Vector3[];
}
export interface Passo {
  dt: number; ground?: (x: number, z: number) => number;
  agachado: number; aponta: boolean;
  /** no ar: velocidade vertical; `null` com os pés no chão */
  ar: number | null;
  /** 0..1: a agachar-se para saltar */
  preparar: number;
  /** o corpo pede: descer a bacia, chegá-la à frente, incliná-la para a frente e para o lado */
  descida: number; avanco: number; inclina: number; tomba: number; vira: number;
  /** repouso: desvio do peso, −1..1 */
  peso: number;
  /** a cair morto: a bacia vem dada e os pés ficam presos pela ponta */
  morto?: { y: number; z: number; x: number; /** 0..1: já deitado */ deita: number } | null;
}
export interface Estilo { tabela?: readonly Marcha[]; /** 0..1: arrasta a perna direita */ manco?: number; abre?: number }

const hermite = (u: number, p0: number, m0: number, p1: number, m1: number) => { const a = u * u, b = a * u; return (2 * b - 3 * a + 1) * p0 + (b - 2 * a + u) * m0 + (3 * a - 2 * b) * p1 + (b - a) * m1; };
/** mínimo suave: aproxima-se do teto sem esquina */
const teto = (v: number, max: number, s = 0.008) => { const x = (v - max) / s; return x > 30 ? max : x < -30 ? v : v - s * Math.log1p(Math.exp(x)); };

export class Passada {
  /** voltas da passada: um pé assenta em 0, o outro em 0,5 */
  fase = 0;
  /** passos dados desde o início: o som lê daqui */
  passos = 0;
  /** passadas completas, sem voltar a zero */
  voltas = 0;
  readonly g: Marcha = { ...MARCHA[0] };
  readonly vel = new THREE.Vector3(); readonly acel = new THREE.Vector3(); readonly way = new THREE.Vector3(0, 0, 1);
  /** rapidez, peso da marcha (0 parado, 1 a andar), rotação da bacia para o rumo, travagem 0..1 */
  sp = 0; w = 0; twist = 0; trava = 0; private gira = 0; private tras = false;
  /** rotações da passada: apagam-se no ar e voltam depois de aterrar, porque a fase recomeça */
  rot = 1; private yawB = 0;
  /** quanto a bacia está abaixo da posição de pé: os braços acompanham */
  baixou = 0;
  readonly pes: [Pe, Pe];
  private readonly was = new THREE.Vector3(); private novo = true; private wasYaw = 0;
  private acerto = false; private acertoW = 0;
  private rampa = 0; private rampaV = 0; private sobeV = 0; private degrau = 0; private alto = 0; private altoV = 0; private amort = 0; private amortV = 0; private noAr = false; private vy = 0;
  /** coxa e canela de cada lado: num corpo digitalizado as pernas não são iguais ao milímetro */
  private readonly l: number[][]; private readonly h: number[];
  private readonly t = new THREE.Vector3(); private readonly t2 = new THREE.Vector3(); private readonly p = new THREE.Vector3(); private readonly e = new THREE.Euler(); private readonly q = new THREE.Quaternion(); private readonly qi = new THREE.Quaternion(); private readonly m = new THREE.Matrix4();
  private readonly gm: Marcha = { ...MARCHA[0] };
  private readonly canela: number[]; private readonly d2 = new THREE.Vector3();

  constructor(private readonly bones: THREE.Bone[], private readonly J: Joints, private readonly estilo: Estilo = {}) {
    const d = (a: number, b: number) => Math.hypot(J[a][0] - J[b][0], J[a][1] - J[b][1], J[a][2] - J[b][2]);
    this.l = [[d(B.legL, B.shinL), d(B.shinL, B.footL)], [d(B.legR, B.shinR), d(B.shinR, B.footR)]]; this.h = [J[B.footL][1], J[B.footR][1]];
    this.canela = [[B.shinL, B.footL], [B.shinR, B.footR]].map(([a, b]) => Math.atan2(J[b][2] - J[a][2], J[a][1] - J[b][1]));
    const pe = (): Pe => ({ no: true, x: 0, y: 0, z: 0, yaw: 0, th0: 0, th: 0, thV: 0, larga: 0.6, u: 0, j: [0, 0, 0.1, 0], v: [0, 0, 0, 0], j0: [0, 0, 0.1, 0], v0: [0, 0, 0, 0], chao: 0, estica: false, roda: 0, sobe: 0, d: 9, solto: 0, tx: 0, tz: 0, ty: 0, plano: 0, antes: [0, 1, 2].map(() => new THREE.Quaternion()), giro: [0, 1, 2].map(() => new THREE.Vector3()) });
    this.pes = [pe(), pe()];
  }

  /** onde um pé descansa, no referencial do corpo: um pouco à frente do outro, pontas abertas */
  private repouso(i: number, low: number, out: THREE.Vector3): THREE.Vector3 {
    const f = this.J[i ? B.footR : B.footL], s = i ? -1 : 1, x = f[0] * (0.95 + 0.15 * low + (this.estilo.abre ?? 0)), z = f[2] + s * (0.035 + 0.13 * low);
    return out.set(x * Math.cos(this.twist) + z * Math.sin(this.twist), 0, -x * Math.sin(this.twist) + z * Math.cos(this.twist));
  }
  /** tornozelo de um pé inclinado `th` sobre a dobra dos dedos (ou sobre o calcanhar, se negativo) */
  private tornozelo(i: number, x: number, y: number, z: number, yaw: number, th: number, out: THREE.Vector3): THREE.Vector3 {
    const P = th >= 0 ? SOLA.bola : SOLA.calcanhar, a = th >= 0 ? ALTURA_DEDOS : 0, H = this.h[i] - a, c = Math.cos(th), s = Math.sin(th), d = P + H * s - P * c;
    return out.set(x + Math.sin(yaw) * d, y + a + H * c + P * s, z + Math.cos(yaw) * d);
  }
  /** põe os dois pés em repouso por baixo do corpo, sem transição */
  private assenta(o: Passo, x0: number, y0: number, z0: number, yaw: number, sx: number): void {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.vel.set(0, 0, 0); this.acel.set(0, 0, 0); this.sp = this.w = this.trava = this.twist = this.altoV = this.amort = this.amortV = 0; this.acerto = false;
    for (const i of [0, 1]) {
      const r = this.repouso(i, o.agachado, this.t), p = this.pes[i];
      p.x = x0 + (r.x * c + r.z * s) * sx; p.z = z0 + (-r.x * s + r.z * c) * sx; p.y = o.ground ? clamp(o.ground(p.x, p.z), y0 - 0.4, y0 + 0.4) : y0; p.yaw = yaw + (i ? -1 : 1) * 0.12; p.no = true; p.th = p.th0 = 0; p.v.fill(0);
    }
  }

  avanca(root: THREE.Object3D, o: Passo): void {
    const { dt } = o, b = this.bones, J = this.J, yaw = root.rotation.y, sy = root.scale.y, sx = root.scale.z, c = Math.cos(yaw), s = Math.sin(yaw), k = (r: number) => 1 - Math.exp(-r * dt);
    const X = root.position.x, Y = root.position.y, Z = root.position.z, low = o.agachado;
    // --- velocidade do corpo, no seu referencial e à sua escala
    let dx = X - this.was.x, dz = Z - this.was.z;
    const salto = this.novo || Math.hypot(dx, dz) > 9 * dt + 0.05 || Math.abs(Y - this.was.y) > 12 * dt + 0.3;
    this.was.set(X, Y, Z);
    if (salto) { this.assenta(o, X, Y, Z, yaw, sx); this.novo = false; dx = dz = 0; }
    if (dt > 0) {
      const vx = dx / dt / sx, vz = dz / dt / sx, lx = vx * c - vz * s, lz = vx * s + vz * c, ax = this.vel.x, az = this.vel.z;
      this.vel.x += (lx - ax) * k(22); this.vel.z += (lz - az) * k(22);
      this.acel.x += ((this.vel.x - ax) / dt - this.acel.x) * k(14); this.acel.z += ((this.vel.z - az) / dt - this.acel.z) * k(14);
    }
    const sp = (this.sp = Math.hypot(this.vel.x, this.vel.z)), quer = smoothstep(sp, 0.1, 0.8);
    this.w += (quer - this.w) * k(16);
    const w = this.w;
    if (sp > 0.15) {
      const antes = Math.atan2(this.way.x, this.way.z), d = Math.atan2(this.vel.x, this.vel.z) - antes, r = antes + Math.atan2(Math.sin(d), Math.cos(d)) * (w < 0.1 ? 1 : k(6 + 6 * smoothstep(sp, 0.3, 1.5)));
      this.way.set(Math.sin(r), 0, Math.cos(r));
    }
    // quem roda depressa dá passos mais miúdos
    const roda = dt > 0 ? Math.abs(Math.atan2(Math.sin(yaw - this.wasYaw), Math.cos(yaw - this.wasYaw))) / dt : 0; this.wasYaw = yaw;
    this.gira += ((salto ? 0 : roda) - this.gira) * k(12);
    // a bacia vira-se para onde se anda; o tronco fica com a mira
    let a = Math.atan2(this.way.x, this.way.z), back = 1;
    this.tras = Math.abs(a) > (this.tras ? 1.6 : 1.85); if (this.tras) { a -= Math.sign(a) * Math.PI; back = -1; }
    const lim = o.aponta ? 0.5 : 0.8;
    this.twist += (clamp(a, -lim, lim) * w - this.twist) * k(7);
    const g = marcha(sp, low, this.g, this.estilo.tabela), across = Math.abs(Math.sin(a - this.twist));
    // de lado ou para trás: passos mais curtos, planos e de pé mais baixo
    const torto = Math.max(across, back < 0 ? 0.8 : 0); g.cadencia *= 1 + (back < 0 ? 0.32 : 0.18) * torto + 0.45 * across ** 2; g.apoio = Math.min(0.66, g.apoio + 0.06 * torto * (1 - across)); g.joelho *= 1 - 0.35 * torto;
    // numa escada os passos encurtam: um ou dois degraus de cada vez
    this.sobeV += ((salto || this.noAr ? 0 : Math.abs(this.rampaV)) - this.sobeV) * k(6); g.cadencia *= 1 + ESC * smoothstep(this.sobeV, 0.2, 0.7);
    const recuo = sp > 0.5 ? clamp(-(this.acel.x * this.way.x + this.acel.z * this.way.z) / 26, 0, 1) : 0;
    this.trava += (recuo - this.trava) * k(recuo > this.trava ? 14 : 3.6);

    if (o.morto) { this.cai(root, o); return; } this.mortoT = 0;
    this.salto(root, o, dt);

    // --- fase: os dois pés no chão e o corpo parado, o ciclo espera
    const S = g.apoio, [L, R] = this.pes, anda = sp > 0.14;
    const erro = (i: number) => { const r = this.repouso(i, low, this.t), p = this.pes[i], wx = X + (r.x * c + r.z * s) * sx, wz = Z + (-r.x * s + r.z * c) * sx, dy = Math.atan2(Math.sin(p.yaw - yaw - this.twist), Math.cos(p.yaw - yaw - this.twist)) - (i ? -1 : 1) * 0.12; return Math.max(Math.hypot(wx - p.x, wz - p.z) / sx / PARADO.erro, Math.abs(dy) / PARADO.erroYaw); };
    let rate = 0;
    if (this.noAr) { /* a fase espera pelo chão */ }
    else if (anda) {
      if (L.no && R.no && !this.acerto && w < 0.25) {
        // arranca com o pé que está atrás
        const f = (p: Pe) => { const px = p.x - X, pz = p.z - Z; return (px * c - pz * s) * this.way.x + (px * s + pz * c) * this.way.z; };
        this.fase = f(L) < f(R) ? S - 0.001 : (S + 0.499) % 1;
      }
      this.acerto = false; rate = (g.cadencia / 120) * (1 + 0.35 * smoothstep(this.gira, 1.5, 6));
    } else if (!L.no || !R.no) rate = PARADO.cadencia / 120;
    else {
      const eL = erro(0), eR = erro(1), m = Math.max(eL, eR);
      if (!this.acerto && m > 1) { this.acerto = true; }
      if (this.acerto) { if (m < 0.45) this.acerto = false; else { this.fase = eL > eR ? S + 0.001 : (S + 0.501) % 1; rate = PARADO.cadencia / 120; } }
    }
    this.acertoW += ((!anda && (!L.no || !R.no) ? 1 : 0) - this.acertoW) * k(12);
    // uma perna esticada de mais apressa o passo
    let aperto = 0;
    for (const i of [0, 1]) if (this.pes[i].no && anda) { const p = this.pes[i], h = this.J[i ? B.legR : B.legL]; aperto = Math.max(aperto, (Math.hypot(p.x - X, p.z - Z) / sx - 0.02 - Math.max(0.42 + 0.14 * across, g.apoio * passada(g) * (1 - g.frente))) / h[1]); }
    this.fase += rate * dt * (1 + 5 * Math.max(0, aperto)); const deu = this.fase >= 1; if (deu) this.fase -= 1; this.voltas += rate * dt * (1 + 5 * Math.max(0, aperto));

    // --- largar e assentar
    for (const i of [0, 1]) {
      const p = this.pes[i], u0 = (this.fase + i * 0.5) % 1, outro = this.pes[1 - i];
      if (this.noAr) continue;
      if (p.no) {
        if (rate > 0 && u0 >= S && u0 < 0.93 && (outro.no || S < 0.5) && (anda || this.acerto) || p.estica && anda) { const d = (rate * dt * (1 + 5 * Math.max(0, aperto))); p.no = false; p.solto = 0; p.chao = p.y; p.larga = Math.min(0.9, u0 - d); p.u = d / (1 - p.larga); p.sobe = (p.y - Y) / sy; p.j0 = [...p.j]; p.v0 = p.v.map((x, n) => clamp(x, -[9, 4, 11, 12][n], [9, 4, 14, 12][n])); if (p.v0[0] > 0) p.v0[0] *= 0.5; }
      } else {
        const u = u0 < p.larga - 0.02 ? 1 : (u0 - p.larga) / (1 - p.larga);
        if (u >= 1 || u < p.u - 0.3) this.pousa(i, root, o); else p.u = Math.max(p.u, u);
      }
    }

    // --- bacia
    { let fundo = 0; for (const p of this.pes) if (p.no && !this.noAr) fundo = Math.max(fundo, (Y - p.y) / sy); this.degrau += (Math.min(0.22, fundo * 0.6) - this.degrau) * k(14); }
    const T1 = TAU * this.fase, meio = TAU * (this.fase - S / 2), W = Math.max(w, this.acertoW * 0.8), osc = w * g.oscila * Math.cos(2 * meio), manco = this.estilo.manco ?? 0;
    // degraus: o corpo sobe em rampa, não aos saltos de cada espelho
    if (salto || this.noAr || dt <= 0) { if (dt > 0) { this.rampa = Y; this.rampaV = 0; } }
    else { const d = this.rampa - Y, r = 22, t = (this.rampaV + r * d) * dt, e = Math.exp(-r * dt); this.rampaV = (this.rampaV - r * t) * e; this.rampa = Y + (d + t) * e; }
    this.rot += ((this.noAr ? 0 : 1) - this.rot) * k(this.noAr ? 14 : 7);
    const crouched = (this.l[0][0] + this.l[0][1]) * (1 - Math.cos(low * 0.8)) * 0.98;
    const desce = crouched + lerp(MARCHA[0].descida, g.descida, w) * (1 - 0.5 * low) + this.trava * TRAVAR.descida + o.descida + o.preparar * SALTO.agacha + manco * w * 0.02 * (1 + Math.cos(meio));
    const hips = b[B.hips], lado = Math.cos(meio) * W * this.rot * (g.lado + this.acertoW * 0.02) + o.peso * PARADO.peso * (1 - W), alvoY = J[B.hips][1] - desce + osc + this.amort - this.degrau + clamp((this.rampa - Y) / sy, -0.12, 0.12);
    const yawB = this.twist - Math.cos(T1) * g.bacia * w * back * this.rot + o.vira, roll = Math.cos(meio) * g.queda * w * this.rot + o.tomba + o.peso * DESCAI * (1 - W);
    this.yawB = yawB; hips.rotation.set(o.inclina, yawB, roll, 'YXZ');
    const cx = Math.cos(this.twist), sxT = Math.sin(this.twist);
    hips.position.set(J[B.hips][0] + lado * cx + o.avanco * sxT, alvoY, J[B.hips][2] - low * 0.05 + o.avanco * cx - lado * sxT);
    const anca = (i: number, out: THREE.Vector3) => { const h = J[i ? B.legR : B.legL]; return out.set(h[0] - J[B.hips][0], h[1] - J[B.hips][1], h[2] - J[B.hips][2]).applyQuaternion(hips.quaternion).add(hips.position); };
    // mundo → corpo
    const dentro = (p: Pe, out: THREE.Vector3) => { const x = (p.x - X) / sx, z = (p.z - Z) / sx; return out.set(x * c - z * s, (p.y - Y) / sy, x * s + z * c); };

    // --- pés no chão: inclinação e altura que permitem à bacia
    const H = this.p, T = this.t, F = this.t2; let max = 1e9;
    for (const i of [0, 1]) {
      const p = this.pes[i], LM = maximo(this.l[i][0], this.l[i][1], 0.24 + Math.min(0.3, 3 * this.degrau)); if (!p.no) continue;
      const u0 = (this.fase + i * 0.5) % 1, f = Math.min(1, u0 / S);
      // a rodar no sítio o pé roda sobre a ponta quando a anca já não dá mais
      const rel = Math.atan2(Math.sin(p.yaw - yaw - yawB), Math.cos(p.yaw - yaw - yawB)), sobra = rel - clamp(rel, -0.62, 0.62);
      if (Math.abs(sobra) > 1e-4) { const eixo = (p.th < -0.01 ? SOLA.calcanhar : SOLA.bola) * sx, bx = p.x + Math.sin(p.yaw) * eixo, bz = p.z + Math.cos(p.yaw) * eixo; p.yaw -= sobra; p.x = bx - Math.sin(p.yaw) * eixo; p.z = bz - Math.cos(p.yaw) * eixo; p.roda += (1 - p.roda) * k(12); if (p.th >= -0.01) p.th = Math.max(p.th, Math.min(0.09, p.th + 0.06)); if (Math.abs(sobra) > 0.012 && anda && this.pes[1 - i].no) p.estica = true; } else p.roda *= Math.exp(-10 * dt);
      dentro(p, F); anca(i, H);
      const fy = p.yaw - yaw, cai = p.th0 * (1 - smoothstep(f, 0, 0.2)) * (p.th0 < 0 ? 1 : 1 - this.acertoW), arr = i && manco ? 1 - manco * 0.5 : 1;
      p.th0 *= Math.exp(-6 * dt);
      let th = cai; if (th < 0) { /* ainda a rolar sobre o calcanhar */ } else if (back > 0) th = Math.max(th, g.ponta * arr * w * smoothstep(f, lerp(0.5, 0.32, smoothstep(sp, 1.8, 3)) - 0.14 * smoothstep(sp, 3, 5), 1.12) * 1.18 * (1 - 0.6 * across)); else if (th <= 0.02) th = -0.45 * w * smoothstep(f, 0.55, 1.05);
      // a travar, o calcanhar de trás não volta ao chão enquanto o corpo ainda avança: isso esticava o joelho de repente
      if (back > 0 && f > 0.45 && this.trava > 0.08 && !salto) th = Math.max(th, p.th - DESCE * dt);
      if (p.roda > 0.02 && th >= 0) th = Math.max(th, 0.2 * p.roda);
      if (low > 0 && i) th = Math.max(th, low * 0.5 * (1 - w));
      if (o.descida > 0.1) th = Math.max(th, (i ? 1 : 0.35) * smoothstep(o.descida, 0.1, 0.42) * 0.8);
      // levanta o calcanhar o preciso para a perna chegar
      // o calcanhar também tem massa: arranca e trava sem esticões; o que lhe faltar, dá a bacia
      const th9 = p.th; p.th += (th - p.th) * (salto ? 1 : k(38)); if (p.th >= 0) { H.y += this.alto; p.th = this.chegar(i, F, fy, p.th, H, LM); H.y -= this.alto; }
      if (salto || dt <= 0) p.thV = 0; else { const m = FORCA * dt; p.thV = clamp((p.th - th9) / dt, Math.max(-14, p.thV - m), Math.min(14, p.thV + m)); p.th = th9 + p.thV * dt; }
      this.tornozelo(i, F.x, F.y, F.z, fy, p.th, T);
      const hor = Math.hypot(T.x - H.x, T.z - H.z); max = Math.min(max, T.y + Math.sqrt(Math.max(0.05, LM * LM - hor * hor)) + (hips.position.y - H.y));
    }
    // e a perna que vem a caminho do chão já conta
    for (const i of [0, 1]) {
      const p = this.pes[i]; if (p.no || this.noAr || p.u < 0.35) continue;
      const d = this.destino(i, root, o); anca(i, H); this.tornozelo(i, d.x, (p.chao - Y) / sy, d.z, d.yaw, d.th, T);
      const L2 = maximo(this.l[i][0], this.l[i][1], lerp(0.3, 0.55, smoothstep(sp, 1.5, 5))), hor = Math.hypot(T.x - H.x, T.z - H.z); max = Math.min(max, T.y + Math.sqrt(Math.max(0.05, L2 * L2 - hor * hor)) + (hips.position.y - H.y) + (1 - smoothstep(p.u, 0.35, 0.97)) * 0.1);
    }
    // a bacia obedece às pernas, mas nunca aos solavancos
    max = Math.max(max, alvoY - 0.13);
    let y = teto(alvoY, max);
    const falta = y - alvoY; if (salto) { this.alto = falta; this.altoV = 0; }
    else if (dt > 0) { const kk = 26, n = this.altoV + (kk * kk * (falta - this.alto) - 2 * kk * this.altoV) * Math.min(dt, 0.02); this.altoV = n; this.alto += n * dt; }
    y = Math.min(alvoY + this.alto, max + 0.0015); hips.position.y = y; hips.updateMatrix();
    this.baixou = J[B.hips][1] - y; this.m.copy(hips.matrix).invert(); this.qi.copy(hips.quaternion).invert();

    // --- pernas
    for (const i of [0, 1]) {
      const p = this.pes[i], ids = i ? [B.legR, B.shinR, B.footR, B.toeR] : [B.legL, B.shinL, B.footL, B.toeL], hip = b[ids[0]].position, side = i ? -1 : 1, [l1, l2] = this.l[i];
      let fy: number, th: number, toe: number;
      if (p.no) { dentro(p, F); fy = p.yaw - yaw; th = p.th; this.tornozelo(i, F.x, F.y, F.z, fy, th, T); T.applyMatrix4(this.m); toe = -Math.max(0, th); }
      else { const r = this.balanco(i, root, o, T); fy = yawB + clamp(Math.atan2(Math.sin(r.yaw - yawB), Math.cos(r.yaw - yawB)), -0.62, 0.62); th = r.th; toe = r.toe; T.applyMatrix4(this.m); const d = T.distanceTo(hip), m = maximo(l1, l2, 0.12); if (d > m - 0.04) T.sub(hip).multiplyScalar(teto(d, m, 0.006) / d).add(hip); }
      const D = Math.min(alcance(l1, l2, 0.02), T.distanceTo(hip));
      // joelho aponta para onde aponta o pé, um pouco para fora
      const pk = (fy + yawB) / 2 + side * 0.04 * (1 - w), pole = F.set(Math.sin(pk), 0.0, Math.cos(pk)).applyQuaternion(this.qi);
      membro(b[ids[0]], b[ids[1]], b[ids[2]], T, pole, this.q.setFromEuler(this.e.set(th, fy, 0, 'YXZ')).premultiply(this.qi), true);
     
      // no ar, nenhuma junta muda de velocidade mais do que os músculos deixam; no apoio quem manda é o chão
      for (let n = 0; n < 3; n++) amacia(b[ids[n]].quaternion, p.antes[n], p.giro[n], salto ? 0 : dt, this.noAr ? 560 : p.no ? (n === 2 && this.degrau < 0.03 ? 595 : Infinity) : lerp(FORCA * (1 + DEG * smoothstep(this.degrau, 0.02, 0.06) + VIR * (1 - smoothstep(p.u, 0.05, 0.2)) * smoothstep(this.gira, 3, 6)), 4 * FORCA, smoothstep(p.u, 0.75, 0.97)));
      const tb = b[ids[3]]; if (tb) tb.rotation.x = toe;
      const cx0 = T.x - hip.x, cy = T.y - hip.y, cz = T.z - hip.z, al = Math.atan2(cz, -cy), nj = [al, Math.asin(clamp(cx0 / Math.max(1e-3, D), -1, 1)), dobraDe(l1, l2, D), 0];
      nj[3] = th - this.passo(i, nj[0], nj[2]) - o.inclina;
      if (dt > 0 && !salto) for (let n = 0; n < 4; n++) p.v[n] = (nj[n] - p.j[n]) / dt; else p.v.fill(0);
      p.j = nj; { const f = (this.fase + i * 0.5) % 1; p.estica = p.no && (f > S * 0.4 && f < 0.93 && nj[0] + p.v[0] * dt * 1.2 < -0.5 || D + (f < S * 0.4 ? 0 : Math.max(0, D - p.d) * ANTES) > alcance(l1, l2, f < S * 0.4 ? 0.04 : f > S * 0.55 && f < 0.93 ? lerp(0.2, 0.5, smoothstep(sp, 1.6, 4)) : 0.1) || nj[0] > 1.35 || p.th > 0.8 && this.degrau > 0.03 || nj[1] * side > 0.62 || nj[1] * side < (across > 0.5 ? DELADO : LADO)); p.d = D; }
    }
  }
  /** levanta o calcanhar o preciso para a perna chegar ao chão; `F` é o ponto da sola e `H` a anca */
  private chegar(i: number, F: THREE.Vector3, yaw: number, th: number, H: THREE.Vector3, LM: number): number {
    const T = this.t, [l1, l2] = this.l[i];
    // o tornozelo também tem fim: num agachamento fundo o calcanhar descola
    const falta = (x: number) => { const D = this.tornozelo(i, F.x, F.y, F.z, yaw, x, T).distanceTo(H), al = Math.atan2((T.z - H.z) * Math.cos(yaw) + (T.x - H.x) * Math.sin(yaw), H.y - T.y); return Math.max(D - LM, (-0.5 - x + this.passo(i, al, dobraDe(l1, l2, D))) * 0.2); };
    if (falta(th) <= 0) return th;
    let lo = th, hi = 1.15; if (hi <= lo) return th; const fim = falta(hi); if (fim > 0) return fim < falta(lo) - 0.02 ? hi : lo;
    for (let n = 0; n < 12; n++) { const m = (lo + hi) / 2; if (falta(m) > 0) lo = m; else hi = m; }
    return hi;
  }
  /** inclinação do pé que o tornozelo em repouso daria, para uma anca e um joelho: positiva com a ponta para baixo */
  private passo(i: number, anca: number, joelho: number): number { const D = alcance(this.l[i][0], this.l[i][1], joelho); return joelho - anca - aberturaDe(this.l[i][0], this.l[i][1], D) + this.canela[i]; }

  /** perna no ar: curvas da anca, do joelho e do tornozelo, da saída até ao ponto onde vai pousar */
  private balanco(i: number, root: THREE.Object3D, o: Passo, out: THREE.Vector3): { yaw: number; th: number; toe: number } {
    const p = this.pes[i], { g, w } = this, [l1, l2] = this.l[i], hip = this.bones[i ? B.legR : B.legL].position, F = this.p, side = i ? -1 : 1, u = p.u, yaw1 = this.twist + side * lerp(0.12, 0.06, w);
    let j: number[];
    if (this.noAr) j = p.j0;
    else {
      const fx = Math.sin(this.twist), fz = Math.cos(this.twist), d = this.destino(i, root, o);
      const th1 = d.th, chao = (p.chao - root.position.y) / root.scale.y;
      this.tornozelo(i, d.x, chao, d.z, yaw1, th1, F).applyMatrix4(this.m);
      const D = Math.min(maximo(l1, l2, 0.24), F.distanceTo(hip)), al = Math.atan2(F.z - hip.z, -(F.y - hip.y)), be = Math.asin(clamp((F.x - hip.x) / D, -1, 1)), kn = dobraDe(l1, l2, D), an = th1 - this.passo(i, al, kn) - o.inclina;
      // duração do balanço, e a perna a recuar ao encontro do chão
      const T = (1 - p.larga) * 120 / Math.max(60, w > 0.3 ? g.cadencia : PARADO.cadencia), rec = -(this.vel.z * fz + this.vel.x * fx) / D * T;
      // o joelho já vem a ceder quando toca, à velocidade a que o corpo lhe passa por cima
      const kv = clamp(-rec / T * Math.sin(al) * D * D / (l1 * l2 * Math.max(0.3, Math.sin(kn))), -5, 6) * T * 0.8;
      // o joelho vem a esticar do impulso: essa velocidade morre depressa e a canela dobra logo a seguir
      const v = p.v0.map((q) => q * T), bico = Math.max(0, lerp(0.75, g.joelho, w) - lerp(p.j0[2], kn, 0.38)), pico = (u * u * (1 - u) ** 3) / 0.03456;
      const coxa = COXA * smoothstep(this.sp, 2.1, 4.6) * (1 - o.agachado) * (this.tras ? 0 : 1) * (u * u * u * (1 - u) ** 2) / 0.03456;
      j = [hermite(u, p.j0[0], v[0], al, rec) + coxa, hermite(u, p.j0[1], v[1], be, 0), hermite(u, p.j0[2], Math.max(0, v[2]) * 0.85, kn, kv) + bico * pico + (v[2] < 0 && u < 0.28 ? v[2] * u * (1 - u / 0.28) ** 2 : 0), hermite(u, p.j0[3], v[3] * 0.6, an, 0) - 0.1 * w * Math.sin(Math.PI * u) ** 2];
    }
    j[2] = Math.min(2.45, 0.14 + 0.06 * Math.log1p(Math.exp((j[2] - 0.14) / 0.06)));
    // a coxa não recua nem abre mais do que a anca deixa
    const D = alcance(l1, l2, j[2]); { const m = Math.min(-0.47 - aberturaDe(l1, l2, D), p.j0[0] - 0.06), x = (m - j[0]) / 0.02; j[0] = x > 30 ? m : x < -30 ? j[0] : j[0] + 0.02 * Math.log1p(Math.exp(x)); j[1] = side * clamp(j[1] * side, Math.min(-0.44, p.j0[1] * side), Math.max(0.7, p.j0[1] * side)); }
    const cb = Math.cos(j[1]);
    out.set(Math.sin(j[1]) * D, -Math.cos(j[0]) * cb * D, Math.sin(j[0]) * cb * D).add(hip).applyMatrix4(this.bones[B.hips].matrix);
    const th = this.passo(i, j[0], j[2]) + Math.max(-0.55, j[3]) + o.inclina, dedos = Math.max(0, th) * Math.max(1 - smoothstep(u, 0, 0.45), smoothstep(u, 0.6, 0.92));
    if (!this.noAr) {
      const R = root.rotation.y, c = Math.cos(R), s = Math.sin(R), sc = root.scale.z, X = root.position.x, Z = root.position.z;
      // onde o pé vai pousar, no mundo: o alvo fixa-se durante a descida e o pé chega lá já sem velocidade
      const falta = (1 - u) * (1 - p.larga) * 120 / Math.max(60, w > 0.3 ? g.cadencia : PARADO.cadencia), ox = out.x, oy = out.y, oz = out.z, d = this.destino(i, root, o);
      // o corpo pode estar a travar: conta com o que ainda vai andar
      const trv = Math.max(0, -(this.acel.x * this.vel.x + this.acel.z * this.vel.z) / Math.max(0.2, this.sp)) * falta, ff = this.sp < 0.05 ? 0 : falta * (trv > this.sp ? (0.5 * this.sp) / trv : 1 - (0.5 * trv) / this.sp), ax = d.x + this.vel.x * ff, az = d.z + this.vel.z * ff;
      const wx = X + (ax * c + az * s) * sc, wz = Z + (-ax * s + az * c) * sc, r = u < 0.5 ? 1 : (1 - Math.exp(-40 * o.dt)) * (1 - smoothstep(u, 0.6, 0.9));
      p.tx += (wx - p.tx) * r; p.tz += (wz - p.tz) * r;
      { const ex = p.tx - wx, ez = p.tz - wz, l = Math.hypot(ex, ez), m = 0.14 * sc; if (l > m) { p.tx = wx + (ex * m) / l; p.tz = wz + (ez * m) / l; } } p.ty = r === 1 ? R + d.yaw : p.ty + Math.atan2(Math.sin(R + d.yaw - p.ty), Math.cos(R + d.yaw - p.ty)) * r;
      { const y = this.piso(o, p.tx, p.tz, p.ty, root.position.y, sc); { const de = Math.abs(y - p.y) / sc > 0.06 || Math.abs(this.piso(o, p.tx, p.tz, p.ty, root.position.y, sc, true) - y) / sc > 0.03 ? 1 : 0; p.plano += (de - p.plano) * (u < 0.06 ? 1 : 1 - Math.exp(-18 * o.dt)); }
        p.chao += (y - p.chao) * (u < 0.06 ? 1 : 1 - Math.exp(-24 * o.dt)); }
      out.set(ox, oy, oz); // `destino` usa o mesmo vetor de trabalho
      const q = smoothstep(u, 0.55, 0.97);
if (q > 0) { const mx = (p.tx - X) / sc, mz = (p.tz - Z) / sc; out.x += (mx * c - mz * s - ax) * q; out.z += (mx * s + mz * c - az) * q; }
      // ao largar, a ponta ainda fica um instante no mesmo sítio enquanto o pé roda: levanta primeiro, avança depois
      const cola = p.solto ? 0 : (1 - smoothstep(u, 0.08, COLA)) * Math.max(1 - smoothstep(this.sp, 0.9, 1.4), 0.8 * smoothstep(this.sobeV, 0.1, 0.4)) * (this.tras ? 0 : 1);
      if (cola > 0) { const lx = (p.x - X) / sc, lz = (p.z - Z) / sc; const y0 = p.yaw - R, rel = Math.atan2(Math.sin(y0 - this.yawB), Math.cos(y0 - this.yawB)), y1 = this.yawB + clamp(rel, -0.62, 0.62), B0 = SOLA.bola; this.tornozelo(i, lx * c - lz * s + (Math.sin(y0) - Math.sin(y1)) * B0, 0, lx * s + lz * c + (Math.cos(y0) - Math.cos(y1)) * B0, y1, Math.max(0, th), F); out.x += (F.x - out.x) * cola; out.z += (F.z - out.z) * cola; }
      // folga da sola: sobe a perna o que faltar
      const f = this.tornozelo(i, 0, 0, 0, 0, th, F).y; const alvo = (p.chao - root.position.y) / root.scale.y; let base = lerp((p.y - root.position.y) / root.scale.y, alvo, smoothstep(u, 0, 0.55));
      // degrau pelo caminho: levanta antes de lá chegar
      if (o.ground) {
        const yw = root.rotation.y, c = Math.cos(yw), s = Math.sin(yw), sc = root.scale.z; let mais = -1;
        for (const d of [-0.05, 0.14, 0.26]) { const x = out.x + this.way.x * d, z = out.z + this.way.z * d; mais = Math.max(mais, (o.ground(root.position.x + (x * c + z * s) * sc, root.position.z + (-x * s + z * c) * sc) - root.position.y) / root.scale.y); }
        mais = Math.min(mais, Math.max(alvo, (p.y - root.position.y) / root.scale.y));
        p.sobe += (Math.max(-0.5, mais) - p.sobe) * (1 - Math.exp(-lerp(lerp(4, SOBE, p.plano), 28, smoothstep(u, 0, 0.3)) * o.dt)); base = Math.max(base, lerp(p.sobe, alvo, smoothstep(u, 0.7, 0.97)));
      }
      const pede = base + f - ALTURA_DEDOS * 0 + Math.max(0.03, g.folga) * smoothstep(u, 0, p.larga < g.apoio - 0.04 ? 0.18 : 0.35) * smoothstep(1 - u, 0.01, 0.3);
      const x = (pede - out.y) / 0.006; out.y += x > 30 ? pede - out.y : x < -30 ? 0 : 0.006 * Math.log1p(Math.exp(x)) * Math.max(p.solto, smoothstep(u, 0, 0.12));
      out.y += 0.005 * smoothstep(u, 0, 0.07) * (1 - smoothstep(u, 0.05, 0.2));
    }
    const de = p.yaw - root.rotation.y, a1 = this.noAr ? yaw1 : p.ty - root.rotation.y;
    return { yaw: de + Math.atan2(Math.sin(a1 - de), Math.cos(a1 - de)) * smoothstep(u, 0.05, 0.85), th, toe: -dedos };
  }
  /** altura do chão debaixo da sola, no mundo: conta o ponto mais alto entre o calcanhar e a ponta; `null` se for um buraco */
  private piso(o: Passo, x: number, z: number, yaw: number, y: number, sc: number, tras = false): number {
    if (!o.ground) return y;
    let m = -1e9; for (const d of tras ? [-0.05] : [-0.04, SOLA.bola]) m = Math.max(m, o.ground(x + Math.sin(yaw) * d * sc, z + Math.cos(yaw) * d * sc));
    return m < y - 0.42 * sc ? y : Math.min(m, y + 0.5 * sc);
  }
  /** onde e como o pé vai pousar, no referencial do corpo: ponto por baixo do tornozelo com o pé assente */
  private destino(i: number, root: THREE.Object3D, o: Passo): { x: number; z: number; th: number; yaw: number } {
    const { g, w } = this, manco = i ? this.estilo.manco ?? 0 : 0, A = g.apoio * passada(g) * (1 - 0.3 * manco), rest = this.repouso(i, o.agachado, this.p), fx = Math.sin(this.twist), fz = Math.cos(this.twist), rumo = Math.atan2(this.way.x, this.way.z) - this.twist, larg = lerp(1, g.largura, w * (1 - Math.abs(Math.sin(rumo))));
    const lat = rest.x * fz - rest.z * fx, lon = (rest.x * fx + rest.z * fz) * (1 - w) - 0.01 * w, fr = A * lerp(g.frente, 0.44, Math.abs(Math.sin(rumo))) * w * (Math.cos(rumo) < -0.5 ? 0.95 : 1) + this.trava * TRAVAR.passo * w;
    const x = lat * larg * fz + lon * fx + this.way.x * fr, z = -lat * larg * fx + lon * fz + this.way.z * fr, yw = root.rotation.y, c = Math.cos(yw), s = Math.sin(yw), sc = root.scale.z;
const yaw = this.twist + (i ? -1 : 1) * lerp(0.12, 0.06, w), chao = this.pes[i].no ? 0 : (this.pes[i].chao - root.position.y) / root.scale.y, hit = g.calcanhar * w * Math.cos(rumo) * (1 - o.agachado) * (1 - this.pes[i].plano);
    let th = hit < -0.02 ? hit : Math.max(0, hit * 0.7);
    if (th >= 0) { const hips = this.bones[B.hips], h = this.J[i ? B.legR : B.legL], H = this.p.set(h[0], h[1] - this.J[0][1], h[2] - this.J[0][2]).applyQuaternion(hips.quaternion).add(hips.position); th = Math.min(0.9, this.chegar(i, this.d2.set(x, chao, z), yaw, th, H, maximo(this.l[i][0], this.l[i][1], 0.25))); }
    return { x, z, th, yaw };
  }
  private pousa(i: number, root: THREE.Object3D, o: Passo): void {
    if (!this.noAr && !o.morto) {
      const p = this.pes[i], d = this.destino(i, root, o), yw = root.rotation.y, c = Math.cos(yw), s = Math.sin(yw), sc = root.scale.z;
      p.x = p.tx; p.z = p.tz; p.yaw = p.ty;
      // se o corpo mudou de rumo a meio, o pé assenta onde de facto chegou
      const pe = this.bones[i ? B.footR : B.footL]; pe.updateWorldMatrix(true, false); const T = this.t.setFromMatrixPosition(pe.matrixWorld), F = this.tornozelo(i, 0, 0, 0, p.yaw, d.th, this.t2), ex = T.x - F.x * sc - p.x, ez = T.z - F.z * sc - p.z, l = Math.hypot(ex, ez), fg = (0.03 + this.sp * 1.4 * o.dt) * sc, m = l > fg ? 1 - fg / l : 0; p.x += ex * m; p.z += ez * m; p.y = this.piso(o, p.x, p.z, p.yaw, root.position.y, sc);  { const real = clamp(this.e.setFromQuaternion(pe.getWorldQuaternion(this.q), 'YXZ').x, -0.5, 1), dif = d.th < 0 && this.sp > 2 && p.plano < 0.3 ? real - d.th : 0; p.th = p.th0 = d.th + Math.sign(dif) * Math.max(0, Math.abs(dif) - 0.05); } p.thV = 0; p.no = true; p.u = 0; this.passos++;
      return;
    }
    const p = this.pes[i], b = this.bones, foot = b[i ? B.footR : B.footL], yaw = root.rotation.y;
    // fica exatamente onde a perna o pôs
    foot.updateWorldMatrix(true, false); this.t.setFromMatrixPosition(foot.matrixWorld);
    this.e.setFromQuaternion(foot.getWorldQuaternion(this.q), 'YXZ'); const th = clamp(this.e.x, -0.5, 1), fy = this.e.y, sc = root.scale.z;
    this.tornozelo(i, 0, 0, 0, fy, th, this.t2);
    p.x = this.t.x - this.t2.x * sc; p.z = this.t.z - this.t2.z * sc; p.yaw = fy; void yaw;
    p.y = o.ground ? clamp(o.ground(p.x, p.z), root.position.y - 0.5 * sc, root.position.y + 0.5 * sc) : root.position.y;
    p.no = true; p.th = p.th0 = th; p.thV = 0; p.u = 0; this.passos++;
  }
  /** no ar as pernas recolhem e depois procuram o chão; ao aterrar, o corpo afunda-se e recupera */
  private salto(root: THREE.Object3D, o: Passo, dt: number): void {
    if (o.ar !== null) {
      if (!this.noAr) { this.noAr = true; for (const p of this.pes) { p.no = false; p.j0 = [...p.j]; p.v0 = p.v.map((x) => clamp(x, -8, 8)); p.u = 0.5; } }
      this.vy = o.ar;
      const sobe = smoothstep(o.ar, -2.2, 1.6), larga = smoothstep(o.ar, 1.2, 2.2), corre = smoothstep(this.sp, 1, 3.4), queda = smoothstep(-o.ar, 1.5, 4), W2 = 13 + (13 - 5 * corre) * larga;
      // o chão já vem perto: as pernas começam a ceder antes do toque, para o choque não cair todo num fotograma
      const perto = dt > 0 && o.ground && o.ar < -1 ? clamp((root.position.y - o.ground(root.position.x, root.position.z)) / root.scale.y / -o.ar, 0, 1) : 1, cede = perto < 0.075 ? Math.min(1, -o.ar / 4) : 0;
      for (const i of [0, 1]) {
        const p = this.pes[i], s = i ? -1 : 1, alvo = [lerp(0.1, SALTO.anca * 0.6, sobe) + s * lerp(0.18, lerp(0.3, 0.6, sobe), corre), s * 0.04, lerp(0.2, SALTO.joelho, sobe) + (i ? corre * RECOLHE : -0.12 * (1 - corre)) + (0.2 + (i ? TIRA * corre : 0)) * queda, lerp(-0.05, 0.35, sobe) + 0.45 * queda * (1 - corre)];
        // ao descolar, a perna estica-se toda e empurra pela ponta do pé; só depois recolhe
        if (larga > 0) [(-0.12 + s * corre * 0.45), alvo[1], 0.16 + (i ? 0 : corre * 0.7), 0.55].forEach((x, n) => { alvo[n] = lerp(alvo[n], x, larga); });
        for (let n = 0; n < 4; n++) { const ac = W2 * W2 * (alvo[n] - p.j0[n]) - 2 * W2 * p.v0[n]; p.v0[n] += (cede && n !== 1 && n !== 3 ? (n ? 230 : 120) * cede : ac) * Math.min(dt, 0.03); p.j0[n] += p.v0[n] * dt; }
      }
    } else if (this.noAr) this.chega(root, o);
    const r = SALTO.rigidez; this.amortV += (-r * r * this.amort - 2 * r * this.amortV) * Math.min(dt, 0.03); this.amort = clamp(this.amort + this.amortV * dt, -0.42, 0.05);
  }
  /** quanto falta absorver da aterragem (m) */
  get absorve(): number { return -this.amort; }
  /** m/s de subida, quando vai por degraus acima */
  get subida(): number { return Math.max(0, this.rampaV); }
  get pairar(): boolean { return this.noAr; }

  /** o chão chegou: a correr assenta um pé e o outro segue em passada; senão assentam os dois. O corpo afunda-se com a força da queda */
  private chega(root: THREE.Object3D, o: Passo): void {
    this.fase = 0.01;
    const so = this.sp > 2.2 && !o.morto; let gap = 1;
    for (const i of [0, 1]) {
      const p = this.pes[i];
      if (so && i) { p.larga = 0.505; p.u = 0; p.solto = 1; p.j0 = [...p.j]; p.v0 = p.v.map((x) => clamp(x, -6, 6)); p.y = p.chao = root.position.y; continue; }
      this.pousa(i, root, o); gap = Math.min(gap, (this.t.y - p.y) / root.scale.y - this.t2.y);
    }
    this.noAr = false; this.rampa = root.position.y; this.rampaV = 0; this.amort -= clamp(gap, -0.12, 0.25); this.amortV = clamp(this.vy, -7, 0) * (so ? 0.75 : 0.95);
  }

  /** a cair: a bacia segue o caminho dado e as pernas dobram pelos joelhos com as pontas dos pés presas */
  private readonly h0 = new THREE.Vector3(); private readonly hq = new THREE.Quaternion(); private mortoT = 0;
  private cai(root: THREE.Object3D, o: Passo): void {
    const b = this.bones, J = this.J, hips = b[B.hips], X = root.position.x, Z = root.position.z, yaw = root.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), sc = root.scale.z, m = o.morto!, q = clamp(m.y, 0, 1);
    if (this.noAr) this.chega(root, o);
    for (const i of [0, 1]) if (!this.pes[i].no) { this.pousa(i, root, o); this.pes[i].sobe = Math.max(0, (this.t.y - this.pes[i].y) / root.scale.y - this.t2.y); } else if (!this.mortoT) this.pes[i].sobe = 0;
    if (!this.mortoT) { this.h0.copy(hips.position); this.hq.copy(hips.quaternion); }
    this.mortoT += o.dt; const e = smoothstep(this.mortoT, 0, 0.3);
    // um joelho cede primeiro: a bacia tomba para esse lado e o corpo cai de ombro
    const cede = Math.sin(Math.PI * clamp(this.mortoT / 0.85, 0, 1)); hips.rotation.set(m.x, this.twist * (1 - q) - 0.34 * cede, -0.2 * cede, 'YXZ'); hips.position.set(0, m.y, m.z);
    hips.quaternion.copy(this.q.copy(this.hq).slerp(hips.quaternion, e)); hips.position.lerpVectors(this.t.copy(this.h0), this.t2.copy(hips.position), e); hips.updateMatrix();
    this.m.copy(hips.matrix).invert(); this.qi.copy(hips.quaternion).invert();
    for (const i of [0, 1]) {
      const p = this.pes[i], ids = i ? [B.legR, B.shinR, B.footR, B.toeR] : [B.legL, B.shinL, B.footL, B.toeL];
      { const r = this.repouso(i, 0, this.t), a = 1 - Math.exp(-5 * o.dt); p.x += (X + (r.x * c + r.z * s) * sc - p.x) * a; p.z += (Z + (-r.x * s + r.z * c) * sc - p.z) * a; }
      const x = (p.x - X) / sc, z = (p.z - Z) / sc, fy = p.yaw - yaw, lx = x * c - z * s, lz = x * s + z * c, ly = (p.y - root.position.y) / root.scale.y + (p.sobe *= Math.exp(-11 * o.dt));
      const h = J[i ? B.legR : B.legL]; this.p.set(h[0] - J[0][0], h[1] - J[0][1], h[2] - J[0][2]).applyQuaternion(hips.quaternion).add(hips.position);
      const LM = maximo(this.l[i][0], this.l[i][1]); let th = Math.max(0, p.th); const des = clamp((J[0][1] - m.y) * 2.2, 0, 1.25); th = Math.max(th, des);
      while (th < 1.45 && this.tornozelo(i, lx, ly, lz, fy, th, this.t).distanceTo(this.p) > LM) th += 0.02;
      p.th += (th - p.th) * (1 - Math.exp(-22 * o.dt));
      this.tornozelo(i, lx, ly, lz, fy, p.th, this.t).applyMatrix4(this.m);
      membro(b[ids[0]], b[ids[1]], b[ids[2]], this.t, this.t2.set(Math.sin(fy) + (i ? -0.2 : 0.2), -0.25, Math.cos(fy)).applyQuaternion(this.qi), this.q.setFromEuler(this.e.set(p.th, fy, 0, 'YXZ')).premultiply(this.qi), true);
      if (b[ids[3]]) b[ids[3]].rotation.x = -Math.min(1.15, p.th);
      // deitado: as pernas ficam estendidas para trás, peito do pé no chão
      if (m.deita > 0) [[-0.02, i ? 0.25 : -0.15, i ? -0.16 : 0.14], [i ? 0.16 : 0.05, 0, 0], [0.6, i ? 0.2 : -0.25, 0], [-0.1, 0, 0]].forEach((a, n) => { if (b[ids[n]]) b[ids[n]].quaternion.slerp(this.q.setFromEuler(this.e.set(a[0], a[1], a[2], 'YXZ')), m.deita); });
    }
  }
}
