/**
 * Parâmetros de marcha: tudo o que define um movimento está aqui, em metros, segundos e radianos.
 * As fontes e o porquê de cada valor estão em `docs/LOCOMOCAO.md`.
 */
export interface Marcha {
  /** velocidade a que esta linha se refere (m/s) */
  v: number;
  /** cadência, em passos por minuto; o comprimento da passada sai daqui: v × 120 / cadência */
  cadencia: number;
  /** fração do ciclo em que cada pé está no chão */
  apoio: number;
  /** inclinação do tronco para a frente */
  tronco: number;
  /** quanto o centro de massa baixa em relação à posição de pé */
  descida: number;
  /** meia oscilação vertical; positiva: mais alto a meio do apoio (andar); negativa: mais baixo (correr) */
  oscila: number;
  /** bacia: rotação horizontal, queda para o lado da perna no ar, desvio lateral para o pé de apoio */
  bacia: number; queda: number; lado: number;
  /** rotação do tórax, ao contrário da bacia */
  torax: number;
  /** flexão máxima do joelho no ar, e folga mínima da sola ao chão */
  joelho: number; folga: number;
  /** ângulo do pé ao assentar (negativo: calcanhar primeiro) e ao largar o chão */
  calcanhar: number; ponta: number;
  /** quanto do percurso de apoio fica à frente da anca */
  frente: number;
  /** balanço do ombro e flexão média do cotovelo */
  braco: number; cotovelo: number;
  /** largura entre pés, relativa à de pé */
  largura: number;
}
const M = (v: number, cadencia: number, apoio: number, tronco: number, descida: number, oscila: number, bacia: number, queda: number, lado: number, torax: number, joelho: number, folga: number, calcanhar: number, ponta: number, frente: number, braco: number, cotovelo: number, largura: number): Marcha =>
  ({ v, cadencia, apoio, tronco, descida, oscila, bacia, queda, lado, torax, joelho, folga, calcanhar, ponta, frente, braco, cotovelo, largura });

/** do passo arrastado ao sprint; entre linhas interpola-se */
export const MARCHA: readonly Marcha[] = [
  //  v   cad  apoio tronco desc  oscila bacia queda lado  tórax joelho folga  calc   ponta frente braço cotov larg
  M(0.0,  84, 0.68, 0.02, 0.014, 0.004, 0.03, 0.02, 0.02, 0.03, 0.75, 0.03, -0.08, 0.45, 0.42, 0.06, 0.26, 0.95),
  M(0.8,  96, 0.64, 0.03, 0.022, 0.010, 0.05, 0.03, 0.022, 0.05, 1.0, 0.03, -0.2, 0.75, 0.4, 0.22, 0.3, 0.8),
  M(1.4, 118, 0.60, 0.05, 0.038, 0.017, 0.08, 0.05, 0.02, 0.08, 1.1, 0.034, -0.3, 0.95, 0.38, 0.36, 0.38, 0.7),
  M(2.1, 144, 0.51, 0.08, 0.05, 0.008, 0.1, 0.05, 0.014, 0.12, 1.2, 0.04, -0.24, 1.0, 0.35, 0.45, 0.65, 0.6),
  M(2.9, 166, 0.41, 0.12, 0.062, -0.018, 0.1, 0.05, 0.009, 0.14, 1.6, 0.05, -0.12, 0.95, 0.27, 0.5, 1.15, 0.5),
  M(3.6, 174, 0.35, 0.15, 0.066, -0.024, 0.11, 0.05, 0.007, 0.16, 1.95, 0.06, -0.08, 1.0, 0.25, 0.6, 1.35, 0.44),
  M(5.0, 188, 0.28, 0.2, 0.072, -0.028, 0.13, 0.05, 0.005, 0.2, 2.35, 0.07, -0.04, 1.05, 0.22, 0.8, 1.5, 0.36),
  M(5.8, 200, 0.255, 0.23, 0.076, -0.028, 0.14, 0.05, 0.004, 0.22, 2.45, 0.08, -0.03, 1.05, 0.21, 0.9, 1.55, 0.34),
];
const CAMPOS = Object.keys(MARCHA[0]) as Array<keyof Marcha>;

/** comprimento da passada (dois passos), em metros */
export const passada = (m: Pick<Marcha, 'v' | 'cadencia'>): number => (m.v * 120) / m.cadencia;

/** marcha à velocidade `v`; agachado, os passos encurtam e apressam-se e o pé fica mais tempo no chão */
export function marcha(v: number, agachado = 0, out: Marcha = { ...MARCHA[0] }, tabela: readonly Marcha[] = MARCHA): Marcha {
  let i = 0;
  while (i < tabela.length - 2 && v > tabela[i + 1].v) i++;
  const a = tabela[i], b = tabela[i + 1], t = Math.min(1, Math.max(0, (v - a.v) / (b.v - a.v)));
  for (const k of CAMPOS) out[k] = a[k] + (b[k] - a[k]) * t;
  out.v = Math.max(v, 0);
  if (agachado > 0) {
    out.cadencia *= 1 + 0.12 * agachado; out.apoio = Math.min(0.66, out.apoio + 0.07 * agachado); out.oscila *= 1 - 0.7 * agachado;
    out.ponta *= 1 - 0.25 * agachado; out.calcanhar *= 1 - 0.6 * agachado; out.braco *= 1 - 0.5 * agachado; out.largura += (1.05 - out.largura) * agachado * 0.7;
  }
  return out;
}

/** resposta aos comandos: constantes de tempo inversas (1/s). O jogo e o laboratório usam as mesmas */
export const RESPOSTA = { arranque: 9, paragem: 13, viragem: 13, viragemMax: 6.4, viragemMira: 14, aceleracao: 22 } as const;
/** velocidade do corpo a caminho da pedida: responde logo, mas com a aceleração que umas pernas dão */
export function acelera(v: { x: number; z: number }, x: number, z: number, dt: number): void {
  const quer = Math.hypot(x, z), k = 1 - Math.exp(-(quer > 0.01 ? RESPOSTA.arranque : RESPOSTA.paragem) * dt);
  let dx = (x - v.x) * k, dz = (z - v.z) * k; const d = Math.hypot(dx, dz), m = RESPOSTA.aceleracao * dt;
  if (d > m) { dx *= m / d; dz *= m / d; }
  v.x += dx; v.z += dz;
}
/** o corpo roda atrás da vista: arranca e chega sem esticões, porque tem massa. A câmara não passa por aqui */
export function roda(c: { yaw: number; giro: number }, alvo: number, dt: number, mira = false): void {
  if (dt <= 0) return;
  const w = RESPOSTA.viragem, d = Math.atan2(Math.sin(c.yaw - alvo), Math.cos(c.yaw - alvo)), t = (c.giro + w * d) * dt, e = Math.exp(-w * dt), m = mira ? RESPOSTA.viragemMira : RESPOSTA.viragemMax;
  const y = (d + t) * e - d; c.giro = Math.max(-m, Math.min(m, (c.giro - w * t) * e));
  c.yaw += Math.max(-m * dt, Math.min(m * dt, y));
}

/** movimentos que não são ciclos */
export const PARADO = {
  /** o ciclo de repouso fecha ao fim deste tempo; tudo o que oscila cabe nele um número inteiro de vezes */
  ciclo: 24, respiracoes: 6, peso: 0.022,
  /** erro de posição e de rotação de um pé que faz dar um passo de acerto */
  erro: 0.11, erroYaw: 0.5, cadencia: 170,
} as const;
export const TRAVAR = { recuo: 0.012, recuoMax: 0.2, descida: 0.075, passo: 0.16, avanco: 0.006, avancoMax: 0.12 } as const;
export const SALTO = {
  /** agachar antes de sair do chão (curto, para o comando responder), impulso vertical, gravidade */
  preparar: 0.12, impulso: 2.75, gravidade: 9.81, agacha: 0.13,
  /** perna no ar: anca, joelho; e o amortecimento da queda */
  anca: 0.42, joelho: 0.95, rigidez: 11, folego: 9,
} as const;
export const APANHAR = { duracao: 0.85, toque: 0.42, fica: 0.12, tronco: 1.6, descida: 0.22, recuo: 0.12 } as const;
export const CAIR = {
  /** joelhos no chão, peito no chão, assentar */
  joelhos: 0.46, chao: 0.95, fim: 1.5,
} as const;
