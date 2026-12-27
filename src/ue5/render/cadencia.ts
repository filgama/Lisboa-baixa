/**
 * Cadência certa: um telemóvel que faz 40 ou 50 imagens por segundo mostra umas durante 16 ms e outras durante 33, e
 * isso vê-se como um tremor. Quando não aguenta 60, passa a 30 bem espaçadas; de vez em quando volta a tentar.
 */
export class Pace {
  half = false;
  private n = 0; private late = 0; private runs = 0; private left = 0; private wait = 40;
  /** `gap`: segundos desde a última imagem; devolve true quando a cadência mudou */
  feed(gap: number): boolean {
    if (gap > 0.25) { this.n = this.late = 0; return false; }
    if (this.half) {
      if ((this.left -= gap) > 0) return false;
      this.half = false; this.n = this.late = this.runs = 0; return true;
    }
    this.n++; if (gap > 0.021) this.late++;
    if (this.n < 60) return false;
    const bad = this.late > 12; this.n = this.late = 0; this.runs = bad ? this.runs + 1 : 0;
    // três segundos maus seguidos: primeiro dá-se à resolução tempo para descer
    if (this.runs < 4) return false;
    this.half = true; this.left = this.wait; this.wait = Math.min(600, this.wait * 2); return true;
  }
  /** ainda é cedo para a próxima imagem? */
  early(gap: number): boolean { return this.half && gap < 0.0275; }
}
