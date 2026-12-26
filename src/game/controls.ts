/** Preferências de comandos: guardadas no browser e lidas pelo motor a cada movimento. */
export interface Controls { sens: number; padSens: number; invertY: boolean; /** brilho da imagem */ bright: number }
const KEY = 'preia-mar-comandos', base: Controls = { sens: 1, padSens: 1, invertY: false, bright: 1.3 };
function load(): Controls {
  try {
    const q = JSON.parse(localStorage.getItem(KEY) ?? '{}'), n = (v: unknown, d = 1) => (typeof v === 'number' && v >= 0.2 && v <= 3 ? v : d);
    return { sens: n(q.sens), padSens: n(q.padSens), invertY: q.invertY === true, bright: n(q.bright, base.bright) };
  } catch { return { ...base }; }
}
export const controls: Controls = load();
export function setControls(patch: Partial<Controls>): void {
  Object.assign(controls, patch);
  try { localStorage.setItem(KEY, JSON.stringify(controls)); } catch { /* sem armazenamento: vale só para esta sessão */ }
}
/** zona morta e curva: devagar ao centro, rápido na ponta */
export function shape(x: number, y: number, dead = 0.16): [number, number] {
  const l = Math.hypot(x, y);
  if (l < dead) return [0, 0];
  const k = Math.min(1, (l - dead) / (0.96 - dead)) ** 1.7 / l;
  return [x * k, y * k];
}
/** botões do comando padrão */
export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;
