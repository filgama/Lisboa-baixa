/** Mede uma animação pelo que o esqueleto faz, sem saber como foi feita: serve igual para a versão antiga e para a nova. */
import * as THREE from 'three';
import { B, type Joints } from '../creatures/biped';
import { limites } from './limites';
import { Corpo, type Cena } from './cenas';
import { marcha } from './marcha';

/** o que um esqueleto tem de oferecer para ser medido */
export interface Medido { root: THREE.Object3D; bones: THREE.Bone[]; J: Joints; pose: (c: Corpo, dt: number) => void; bola?: number; fase?: () => number }

export const LIMIAR = {
  /** altura a que uma sola conta como pousada (m) */
  contacto: 0.004,
  /** deslize total por apoio (m) e velocidade horizontal enquanto pousado (m/s) */
  deslize: 0.012, velocidade: 0.15,
  /** variação da velocidade angular entre dois fotogramas a 60/s (rad/s) e velocidade angular máxima (rad/s) */
  salto: 10, angular: 24,
  /** fecho do ciclo: posição (m) e velocidade (m/s) */
  lacoPos: 0.01, lacoVel: 0.25,
  /** sola enterrada (m) */
  enterra: 0.012,
} as const;

export interface Pico { valor: number; t: number; junta: string }
export interface Relatorio {
  cena: string; nome: string; quadros: number;
  deslize: Pico & { medio: number; apoios: number; maus: number }; velPe: Pico;
  salto: Pico & { p99: number; maus: number }; angular: Pico;
  laco: { pos: number; vel: number; junta: string } | null;
  limites: { fora: number; pior: Pico }; enterra: Pico;
  /** fração do ciclo com cada pé no chão, passos por minuto e passada medidos, e o que a tabela pede */
  marcha: { velocidade: number; apoio: number; cadencia: number; passada: number; pedida: { apoio: number; cadencia: number } } | null;
  /** amplitude vertical da bacia (m), rotação da bacia e do tórax (rad), correlação entre as duas (−1: opostas), abanão da cabeça (rad) */
  corpo: { vertical: number; bacia: number; torax: number; oposicao: number; cabeca: number; atrasoCotovelo: number; joelhoMax: number };
  serie: Array<Record<string, number>>;
}
export const NOMES: Record<number, string> = { [B.hips]: 'bacia', [B.spine]: 'coluna', [B.chest]: 'peito', [B.neck]: 'pescoço', [B.head]: 'cabeça', [B.armL]: 'ombro esq.', [B.foreL]: 'cotovelo esq.', [B.handL]: 'pulso esq.', [B.armR]: 'ombro dir.', [B.foreR]: 'cotovelo dir.', [B.handR]: 'pulso dir.', [B.legL]: 'anca esq.', [B.shinL]: 'joelho esq.', [B.footL]: 'tornozelo esq.', [B.legR]: 'anca dir.', [B.shinR]: 'joelho dir.', [B.footR]: 'tornozelo dir.' };
const JUNTAS = Object.keys(NOMES).map(Number);
const zero = (): Pico => ({ valor: 0, t: 0, junta: '' });

/** no fecho do ciclo usa um passo de tempo que cabe um número inteiro de vezes na passada */
export function mede(m: Medido, cena: Cena, fps = 60): Relatorio {
  const corpo = new Corpo(cena), bola = m.bola ?? 0.14, h = [m.J[B.footL][1], m.J[B.footR][1]], ids = [B.footL, B.footR];
  let dt = 1 / fps, periodo = 0;
  const desde = cena.desde ?? 0.2;
  const agach = cena.ordem(9).agachado ? 1 : 0, v0 = Math.hypot(cena.ordem(9).frente ?? 0, cena.ordem(9).lado ?? 0);
  if (cena.ciclo) { const T = v0 > 0 ? 120 / marcha(v0, agach).cadencia / (cena.ritmo ?? 1) : 0; if (T) { periodo = Math.round(T * fps); dt = T / periodo; } }
  const r: Relatorio = { cena: cena.id, nome: cena.nome, quadros: 0, deslize: { ...zero(), medio: 0, apoios: 0, maus: 0 }, velPe: zero(), salto: { ...zero(), p99: 0, maus: 0 }, angular: zero(), laco: null, limites: { fora: 0, pior: zero() }, enterra: zero(), marcha: null, corpo: { vertical: 0, bacia: 0, torax: 0, oposicao: 0, cabeca: 0, atrasoCotovelo: 0, joelhoMax: 0 }, serie: [] };
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const antesQ = JUNTAS.map(() => new THREE.Quaternion()), antesW = JUNTAS.map(() => new THREE.Vector3()), saltos: number[] = [];
  // por pé: ponto pousado no fotograma anterior e deslize acumulado no apoio em curso
  const pe = [0, 1].map(() => ({ ponto: -1, x: 0, z: 0, soma: 0, em: false, contacto: 0, assenta: [] as number[] })), somas: number[] = [];
  const poses: Float64Array[] = [], fases: number[] = [], frames = Math.round(cena.dur / dt);
  for (let i = 0; i <= frames; i++) {
    corpo.passo(dt);
    m.root.position.set(corpo.x, corpo.y, corpo.z); m.root.rotation.y = corpo.yaw;
    m.pose(corpo, dt); m.root.updateMatrixWorld(true);
    const t = i * dt, conta = t >= desde;
    // velocidades angulares
    JUNTAS.forEach((j, k) => {
      const c = m.bones[j].quaternion; q.copy(antesQ[k]).invert().premultiply(c); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      const s = Math.hypot(q.x, q.y, q.z), a = 2 * Math.atan2(s, q.w), w = p.set(q.x, q.y, q.z).multiplyScalar(s > 1e-9 ? a / s / dt : 0);
      if (i > 1 && conta) {
        const W = w.length(), d = w.distanceTo(antesW[k]) / Math.max(1, dt * 60); saltos.push(d);
        if (W > r.angular.valor) r.angular = { valor: W, t, junta: NOMES[j] };
        if (d > r.salto.valor) Object.assign(r.salto, { valor: d, t, junta: NOMES[j] });
        if (d > LIMIAR.salto) r.salto.maus++;
      }
      antesW[k].copy(w); antesQ[k].copy(c);
    });
    // pés
    const linha: Record<string, number> = { t };
    for (const s of [0, 1]) {
      const f = m.bones[ids[s]], P = pe[s], dedos = m.bones[s ? B.toeR : B.toeL], pts = [p.set(0, -h[s], -0.05).applyMatrix4(f.matrixWorld).clone(), (dedos ? p.set(0, -0.018, 0).applyMatrix4(dedos.matrixWorld) : p.set(0, -h[s], bola).applyMatrix4(f.matrixWorld)).clone()], alt = pts.map((v) => v.y - corpo.chao(v.x, v.z)), n = alt[0] < alt[1] ? 0 : 1, no = alt[n] < LIMIAR.contacto && !corpo.ar && !corpo.ordem.morto;
      if (conta && !corpo.ar && -alt[n] > r.enterra.valor && !corpo.ordem.morto) r.enterra = { valor: -alt[n], t, junta: s ? 'pé dir.' : 'pé esq.' };
      if (no) {
        if (!P.em && conta) P.assenta.push(t);
        // só compara o mesmo ponto da sola: passar do calcanhar para a ponta não é deslizar
        if (P.ponto === n && conta) { const dd = Math.hypot(pts[n].x - P.x, pts[n].z - P.z), v = dd / dt; P.soma += dd; linha[s ? 'vD' : 'vE'] = v; if (v > r.velPe.valor) r.velPe = { valor: v, t, junta: s ? 'pé dir.' : 'pé esq.' }; }
        P.ponto = n; P.x = pts[n].x; P.z = pts[n].z; if (conta) P.contacto++;
      }
      if ((!no || i === frames) && P.em && conta) { somas.push(P.soma); if (P.soma > LIMIAR.deslize) r.deslize.maus++; if (P.soma > r.deslize.valor) Object.assign(r.deslize, { valor: P.soma, t, junta: s ? 'pé dir.' : 'pé esq.' }); }
      if (!no) { P.ponto = -1; P.soma = 0; }
      P.em = no; linha[s ? 'peD' : 'peE'] = alt[n]; linha[s ? 'solaD' : 'solaE'] = no ? 1 : 0;
    }
    if (conta) {
      limites(m.bones, m.J, false, (junta, rad) => { r.limites.fora++; if (rad > r.limites.pior.valor) r.limites.pior = { valor: rad, t, junta }; });
      r.quadros++;
      const yaw = (o: THREE.Object3D) => { e.setFromQuaternion(o.getWorldQuaternion(q), 'YXZ'); return Math.atan2(Math.sin(e.y - corpo.yaw), Math.cos(e.y - corpo.yaw)); };
      linha.bacia = yaw(m.bones[B.hips]); linha.torax = yaw(m.bones[B.chest]); linha.cabeca = yaw(m.bones[B.head]); m.bones[B.head].getWorldQuaternion(q); e.setFromQuaternion(q, 'YXZ'); linha.cabecaX = e.x;
      linha.alto = m.bones[B.hips].getWorldPosition(p).y - corpo.y; e.setFromQuaternion(m.bones[B.chest].getWorldQuaternion(q), 'YXZ'); linha.tronco = e.x;
      const ang = (a: number, b: number) => m.bones[a].position.angleTo(p.copy(m.bones[b].position).applyQuaternion(m.bones[a].quaternion));
      linha.joelhoE = ang(B.shinL, B.footL); linha.joelhoD = ang(B.shinR, B.footR); linha.cotoveloE = ang(B.foreL, B.handL); linha.cotoveloD = ang(B.foreR, B.handR);
      const frente = (a: number, b: number) => { p.copy(m.bones[b].position).applyQuaternion(m.bones[a].quaternion); return Math.atan2(p.z, -p.y); };
      linha.peAngE = -(e.setFromQuaternion(m.bones[B.footL].getWorldQuaternion(q), 'YXZ').x); linha.peAngD = -(e.setFromQuaternion(m.bones[B.footR].getWorldQuaternion(q), 'YXZ').x); linha.ancaE = frente(B.legL, B.shinL); linha.ancaD = frente(B.legR, B.shinR); linha.ombroE = frente(B.armL, B.foreL); linha.ombroD = frente(B.armR, B.foreR); linha.v = corpo.velocidade;
      r.serie.push(linha);
      if (cena.ciclo) { const P = new Float64Array(JUNTAS.length * 3); m.root.updateMatrixWorld(); JUNTAS.forEach((j, k) => { m.root.worldToLocal(m.bones[j].getWorldPosition(p)); P.set([p.x, p.y, p.z], k * 3); }); poses.push(P); if (m.fase) { const f = m.fase(), a = fases[fases.length - 1] ?? f; fases.push(a + ((((f - a) % 1) + 1.5) % 1) - 0.5); } }
    }
  }
  r.deslize.apoios = somas.length; r.deslize.medio = somas.length ? somas.reduce((a, b) => a + b, 0) / somas.length : 0;
  saltos.sort((a, b) => a - b); r.salto.p99 = saltos[Math.floor(saltos.length * 0.99)] ?? 0;
  // fecho: compara a pose com a de um ciclo depois, e a velocidade com que lá chega
  if (cena.ciclo) {
    const N = periodo || Math.round(24 / dt); let pos = 0, vel = 0, junta = '';
    // a versão antiga tem outro período: procura-se o que melhor fecha à volta do nominal
    const erro = (n: number, i: number) => { let a = 0, b = 0, j0 = 0; const A = poses[i], C = poses[i + n], A1 = poses[i + 1], C1 = poses[i + n + 1]; for (let j = 0; j < JUNTAS.length; j++) { const o = j * 3, d = Math.hypot(A[o] - C[o], A[o + 1] - C[o + 1], A[o + 2] - C[o + 2]), w = Math.hypot(A1[o] - A[o] - C1[o] + C[o], A1[o + 1] - A[o + 1] - C1[o + 1] + C[o + 1], A1[o + 2] - A[o + 2] - C1[o + 2] + C[o + 2]) / dt; if (d > a) { a = d; j0 = j; } b = Math.max(b, w); } return [a, b, j0]; };
    let melhor = N;
    if (periodo) { let b = 1e9; for (let n = Math.round(N * 0.7); n <= N * 1.3 && n + 2 < poses.length; n++) { const x = erro(n, 0)[0] + (n === N ? -0.004 : 0); if (x < b) { b = x; melhor = n; } } }
    // com a fase à vista, compara instantes exatamente uma volta depois, mesmo entre dois fotogramas
    if (periodo && fases.length) {
      const K = cena.voltas ?? 1, S = JUNTAS.length * 3, A = (x: number, o: number) => { const n = Math.floor(x), f = x - n, g = (k: number) => poses[Math.min(poses.length - 1, Math.max(0, k))][o], a = g(n - 1), b = g(n), c = g(n + 1), d = g(n + 2); return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
      let n = 0; for (let i = 2; i < poses.length; i++) { while (n < poses.length - 1 && fases[n + 1] < fases[i] + K) n++; if (n >= poses.length - 3) break; const x = n + (fases[i] + K - fases[n]) / (fases[n + 1] - fases[n]), dx = (fases[i] - fases[i - 1]) / Math.max(1e-6, fases[n + 1] - fases[n]); for (let o = 0; o < S; o += 3) { const d = Math.hypot(...[0, 1, 2].map((c) => A(x, o + c) - poses[i][o + c])), v = Math.hypot(...[0, 1, 2].map((c) => A(x, o + c) - A(x - dx, o + c) - poses[i][o + c] + poses[i - 1][o + c])) / dt; if (d > pos) { pos = d; junta = NOMES[JUNTAS[o / 3]]; } vel = Math.max(vel, v); } }
    } else for (let i = 0; i < Math.min(melhor, poses.length - melhor - 1); i += periodo ? 1 : 7) { const [a, b, j] = erro(melhor, i); if (a > pos) { pos = a; junta = NOMES[JUNTAS[j]]; } vel = Math.max(vel, b); }
    r.laco = { pos, vel, junta };
    if (v0) { const P = pe.map((x) => x.assenta).filter((a) => a.length > 1), T = P.length ? P.reduce((s, a) => s + (a[a.length - 1] - a[0]) / (a.length - 1), 0) / P.length : 0, g = marcha(v0, agach); r.marcha = { velocidade: v0, apoio: (pe[0].contacto + pe[1].contacto) / 2 / r.quadros, cadencia: T ? 120 / T : 0, passada: v0 * T, pedida: { apoio: g.apoio, cadencia: g.cadencia * (cena.ritmo ?? 1) } }; }
  }
  const S = r.serie, amp = (k: string) => (S.length ? Math.max(...S.map((l) => l[k])) - Math.min(...S.map((l) => l[k])) : 0), media = (k: string) => S.reduce((a, l) => a + l[k], 0) / S.length;
  const corr = (a: string, b: string, n = 0) => { const A = media(a), C = media(b); let x = 0, y = 0, z = 0; for (let i = Math.max(0, -n); i < S.length - Math.max(0, n); i++) { const u = S[i][a] - A, w = S[i + n][b] - C; x += u * w; y += u * u; z += w * w; } return x / Math.sqrt(y * z + 1e-12); };
  r.corpo = { vertical: amp('alto'), bacia: amp('bacia') / 2, torax: amp('torax') / 2, oposicao: corr('bacia', 'torax'), cabeca: Math.max(amp('cabeca'), amp('cabecaX')) / 2, atrasoCotovelo: 0, joelhoMax: Math.max(...S.map((l) => Math.max(l.joelhoE, l.joelhoD))) };
  let b = -1; for (let n = 0; n <= 12; n++) { const c = Math.abs(corr('ombroE', 'cotoveloE', n)); if (c > b) { b = c; r.corpo.atrasoCotovelo = n * dt; } }
  return r;
}

/** parte automática da rubrica: 60 pontos, 15 por critério. Cada cena perde na proporção em que falha */
export function rubrica(rs: Relatorio[]): { total: number; deslize: number; salto: number; laco: number; limites: number; pior: string } {
  const nota = (f: (r: Relatorio) => number, quem = rs) => 15 * (1 - quem.reduce((s, r) => s + Math.min(1, Math.max(0, f(r))), 0) / quem.length), exc = (v: number, l: number) => Math.max(0, v / l - 1);
  const D = (r: Relatorio) => Math.max(exc(r.deslize.valor, LIMIAR.deslize), exc(r.velPe.valor, LIMIAR.velocidade), exc(r.enterra.valor, LIMIAR.enterra)), S = (r: Relatorio) => Math.max(exc(r.salto.valor, LIMIAR.salto), exc(r.angular.valor, LIMIAR.angular));
  const Q = (r: Relatorio) => (r.laco ? Math.max(exc(r.laco.pos, LIMIAR.lacoPos), exc(r.laco.vel, LIMIAR.lacoVel)) : 0), A = (r: Relatorio) => (r.limites.fora ? 0.25 + r.limites.fora / r.quadros + r.limites.pior.valor : 0);
  const o = { deslize: nota(D), salto: nota(S), laco: nota(Q, rs.filter((r) => r.laco)), limites: nota(A) };
  const pior = (Object.keys(o) as Array<keyof typeof o>).sort((a, b) => o[a] - o[b])[0];
  return { ...o, total: o.deslize + o.salto + o.laco + o.limites, pior };
}
