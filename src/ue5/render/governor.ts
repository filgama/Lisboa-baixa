/**
 * Mantém a fluidez: desce de degrau quando a placa não acompanha e volta a subir quando há folga.
 * Decide pelo tempo medido na placa; onde o navegador não o diz, pelo intervalo entre fotogramas. Uma subida
 * que dá logo em descida duplica a espera pela seguinte, para a imagem não andar a oscilar. Se descer não
 * adianta (o atraso é do processador, ou o ecrã só faz 30 Hz), devolve a qualidade que tirou, e cada nova
 * tentativa espera quatro vezes mais do que a anterior.
 */
export interface Rung { /** fração da resolução do ecrã */ scale: number; level: 1 | 2; shadows: boolean; /** nevoeiro e oclusão */ air: boolean; /** custo em relação à resolução inteira */ cost: number }
const rung = (scale: number, level: 1 | 2, last = false): Rung => ({ scale, level, shadows: !last, air: !last, cost: (0.25 + 0.75 * scale * scale) * (level === 2 ? 1 : 0.85) * (last ? 0.7 : 1) });
/**
 * `full`: com nevoeiro e oclusão finos. `cap`: fração da resolução a que cabe no orçamento de píxeis; um ecrã
 * Retina ou 4K começa aí (`start`) e só sobe à resolução inteira se a placa mostrar que pode.
 */
export function ladder(full: boolean, cap = 1): { steps: Rung[]; start: number } {
  const top = full ? 2 : 1, k = [1, 0.87, 0.76, 0.66], tight = cap < 0.97, steps = k.map((q) => rung(Math.min(1, cap) * q, top));
  if (tight) steps.unshift(rung(1, top), ...(cap < 0.8 ? [rung(Math.sqrt(cap), top)] : []));
  if (full) steps.push(rung(cap * 0.66, 1));
  steps.push(rung(cap * 0.57, 1), rung(cap * 0.57, 1, true));
  return { steps, start: tight ? (cap < 0.8 ? 2 : 1) : 0 };
}

/** telemóvel: começa abaixo da resolução inteira, desce mais fundo e larga o ar no fim; as sombras ficam, porque tirá-las a meio obriga a recompilar tudo e congela a imagem. `bare`: modo rápido, sem sombras nem nevoeiro desde o início */
export function pocket(bare = false): { steps: Rung[]; start: number } {
  if (bare) return { steps: [0.85, 0.7, 0.55].map((q) => rung(q, 1, true)), start: 0 };
  return { steps: [...[1, 0.85, 0.72, 0.6, 0.5].map((q) => rung(q, 1)), { ...rung(0.5, 1), air: false }, { ...rung(0.42, 1), air: false }], start: 2 };
}

const WINDOW = 0.8;
export class Governor {
  at: number;
  private t = 0; private n = 0; private sum = 0; private calm = 0; private patience = 4; private sinceUp = 1e9;
  private before = 0; private vain = 0; private from = 0; private rest = 0; private wait = 90; private skip = 0; private bad = 0; private stuck = 0;
  /** `beat`: duração do fotograma que se quer, em ms */
  constructor(private steps: Rung[], private start = 0, public beat = 1000 / 60, /** ecrã de telemóvel: anda aos saltos de 60 para 30 e parece que descer não serviu; não se devolve nada */ private readonly firm = false) { this.at = this.from = start; }
  get now(): Rung { return this.steps[this.at]; }
  /** o que se mediu já não conta */
  hold(): void { this.t = this.n = this.sum = this.calm = this.before = this.bad = this.stuck = 0; this.skip = 0.5; }
  /** lugar novo: devolve as sombras; true se mudou de degrau. O que se aprendeu sobre descidas inúteis fica */
  fresh(): boolean {
    this.hold(); this.skip = 1.5; this.patience = 4;
    if (this.now.shadows) return false;
    this.at = this.steps.length - 2; return true;
  }
  /** a janela mudou de tamanho: outra escada, com a mesma distância ao ponto de partida */
  refit(steps: Rung[], start: number): void {
    const off = this.at - this.start, last = !this.now.shadows; this.steps = steps; this.start = start;
    this.at = last ? steps.length - 1 : Math.min(steps.length - 2, Math.max(0, start + off)); this.from = Math.min(this.from, steps.length - 2); this.hold();
  }
  /** `gpu` em ms (0 se não se sabe), `dt` em segundos; devolve true quando mudou de degrau */
  feed(gpu: number, dt: number): boolean {
    // um soluço isolado não diz nada; vários seguidos são uma placa que não aguenta
    if (dt > 0.25) { if (++this.stuck < 4) return false; dt = Math.min(dt, 1); } else this.stuck = 0;
    this.sinceUp += dt; if (this.rest > 0) this.rest -= dt;
    if (this.skip > 0) { this.skip -= dt; return false; }
    this.t += dt; this.n++; this.sum += gpu;
    if (this.t < WINDOW) return false;
    const known = this.sum > 0, gap = (this.t / this.n) * 1000, ms = known ? this.sum / this.n : gap, load = ms / this.beat; this.t = this.n = this.sum = 0;
    if (!known && this.before && this.sinceUp > 6) {
      // a última descida serviu de alguma coisa?
      if (ms > this.before * 0.94) { if (++this.vain >= 2 && !this.firm) { this.at = this.from; this.rest = this.wait; this.wait = Math.min(7200, this.wait * 4); this.vain = this.before = 0; return true; } } else { this.vain = 0; this.from = this.at; this.wait = 90; }
      this.before = 0;
    }
    // placas que baixam o relógio com pouca carga parecem sempre ocupadas: enquanto os fotogramas saírem a horas, não se mexe
    if (load > (known ? 0.94 : 1.18) && !(known && gap < this.beat * 1.06)) {
      this.calm = 0;
      if (this.at >= this.steps.length - 1 || this.rest > 0) return false;
      if (this.sinceUp < 6) this.patience = Math.min(240, this.patience * 2);
      // o último degrau obriga a recompilar e nota-se: só com cinco segundos seguidos muito abaixo do que se quer
      const last = this.steps.length - (this.steps[this.steps.length - 1].shadows ? 1 : 2);
      if (this.at === last && (load < 1.7 || ++this.bad < 6)) return false;
      if (this.at !== last) this.bad = 0;
      if (!known) { if (!this.vain) this.from = this.at; this.before = ms; }
      this.at = this.at >= last ? last + 1 : Math.min(last, this.at + (load > 1.6 ? 2 : 1)); this.sinceUp = 1e9; this.skip = 0.3;
      return true;
    }
    // sem medida da placa, 16,7 ms de intervalo tanto podem ser 5 de trabalho como 16: sobe-se às apalpadelas, devagar,
    // e nunca acima do ponto de partida
    if (this.at <= (known ? 0 : this.start) || !this.now.shadows || load > (known ? 0.8 : 1.05)) { this.calm = 0; return false; }
    this.calm += WINDOW;
    if (this.calm < (known ? this.patience : this.patience * 4)) return false;
    if (known && (load * this.steps[this.at - 1].cost) / this.now.cost > 0.84) return false;
    this.at--; this.calm = this.sinceUp = 0; this.skip = 0.3; return true;
  }
}
