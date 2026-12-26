/**
 * Mantém a fluidez: desce de degrau quando a placa não acompanha e volta a subir quando há folga.
 * Decide pelo tempo medido na placa; onde o navegador não o diz, pelo intervalo entre fotogramas. Uma subida
 * que dá logo em descida duplica a espera pela seguinte, para a imagem não andar a oscilar. Se descer não
 * adianta (o atraso é do processador, ou o ecrã só faz 30 Hz), devolve a qualidade que tirou.
 */
export interface Rung { /** fração da resolução do ecrã */ scale: number; level: 1 | 2; shadows: boolean; /** custo em relação ao primeiro */ cost: number }
const rung = (scale: number, level: 1 | 2, shadows = true): Rung => ({ scale, level, shadows, cost: (0.25 + 0.75 * scale * scale) * (level === 2 ? 1 : 0.72) * (shadows ? 1 : 0.8) });
export const ladder = (full: boolean): Rung[] => full
  ? [rung(1, 2), rung(0.87, 2), rung(0.76, 2), rung(0.66, 2), rung(0.66, 1), rung(0.57, 1), rung(0.57, 1, false)]
  : [rung(1, 1), rung(0.87, 1), rung(0.76, 1), rung(0.66, 1), rung(0.57, 1), rung(0.57, 1, false)];

const WINDOW = 0.8;
export class Governor {
  at = 0;
  private t = 0; private n = 0; private sum = 0; private calm = 0; private patience = 4; private sinceUp = 1e9;
  private before = 0; private vain = 0; private from = 0; private rest = 0; private skip = 0; private bad = 0;
  /** `beat`: duração do fotograma que se quer, em ms */
  constructor(readonly steps: Rung[], readonly beat = 1000 / 60) {}
  get now(): Rung { return this.steps[this.at]; }
  /** o que se mediu já não conta */
  hold(): void { this.t = this.n = this.sum = this.calm = this.before = this.bad = 0; this.skip = 0.5; }
  /** lugar novo: esquece o que correu mal no anterior e devolve as sombras; true se mudou de degrau */
  fresh(): boolean {
    this.hold(); this.skip = 1.5; this.patience = 4; this.vain = this.rest = 0;
    if (this.now.shadows) return false;
    this.at = this.steps.length - 2; return true;
  }
  /** `gpu` em ms (0 se não se sabe), `dt` em segundos; devolve true quando mudou de degrau */
  feed(gpu: number, dt: number): boolean {
    if (dt > 0.25) { this.hold(); return false; }
    this.sinceUp += dt; if (this.rest > 0) this.rest -= dt;
    if (this.skip > 0) { this.skip -= dt; return false; }
    this.t += dt; this.n++; this.sum += gpu;
    if (this.t < WINDOW) return false;
    const known = this.sum > 0, ms = known ? this.sum / this.n : (this.t / this.n) * 1000, load = ms / this.beat; this.t = this.n = this.sum = 0;
    if (!known && this.before && this.sinceUp > 6) {
      // a última descida serviu de alguma coisa?
      if (ms > this.before * 0.94) { if (++this.vain >= 2) { this.at = this.from; this.rest = 90; this.vain = this.before = 0; return true; } } else { this.vain = 0; this.from = this.at; }
      this.before = 0;
    }
    if (load > (known ? 0.94 : 1.18)) {
      this.calm = 0;
      if (this.at >= this.steps.length - 1 || this.rest > 0) return false;
      if (this.sinceUp < 6) this.patience = Math.min(240, this.patience * 2);
      // o degrau sem sombras obriga a recompilar: só em último caso, com cinco segundos seguidos muito abaixo do que se quer
      const last = this.steps.length - 2;
      if (this.at === last && (load < 1.7 || ++this.bad < 6)) return false;
      if (this.at !== last) this.bad = 0;
      if (!known) { if (!this.vain) this.from = this.at; this.before = ms; }
      this.at = this.at >= last ? last + 1 : Math.min(last, this.at + (load > 1.6 ? 2 : 1)); this.sinceUp = 1e9; this.skip = 0.3;
      return true;
    }
    // sem medida da placa, 16,7 ms de intervalo tanto podem ser 5 de trabalho como 16: sobe-se às apalpadelas, devagar
    if (this.at === 0 || !this.now.shadows || load > (known ? 0.8 : 1.05)) { this.calm = 0; return false; }
    this.calm += WINDOW;
    if (this.calm < (known ? this.patience : this.patience * 4)) return false;
    if (known && (load * this.steps[this.at - 1].cost) / this.now.cost > 0.84) return false;
    this.at--; this.calm = this.sinceUp = 0; this.skip = 0.3; return true;
  }
}
