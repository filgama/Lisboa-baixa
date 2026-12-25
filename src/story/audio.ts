/** Som da história: tom de Shepard, estacas, trovões e silêncios, tudo gerado. */
import { gameAudio } from '../game/gameAudio';

class StoryAudio {
  private shep: { osc: OscillatorNode[]; gain: GainNode[]; out: GainNode } | null = null;
  private phase = 0;
  private breath = 0;
  private heart = 0;

  /** `level` 0..1: altura da água e alerta; os tons sobem sempre e nunca chegam */
  update(dt: number, level: number, hp: number, mask: boolean): void {
    const c = gameAudio.context();
    if (!c) { this.stop(); return; }
    const { ctx, bus } = c;
    if (!this.shep) {
      const out = ctx.createGain(), f = ctx.createBiquadFilter();
      out.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 420; f.connect(out); out.connect(bus);
      const osc: OscillatorNode[] = [], gain: GainNode[] = [];
      for (let i = 0; i < 6; i++) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = i % 2 ? 'triangle' : 'sawtooth'; g.gain.value = 0; o.connect(g).connect(f); o.start(); osc.push(o); gain.push(g); }
      this.shep = { osc, gain, out };
    }
    this.phase = (this.phase + dt / 26) % 1;
    const t = ctx.currentTime;
    this.shep.osc.forEach((o, i) => { const p = ((i + this.phase) / 6) % 1, w = Math.sin(Math.PI * p) ** 2; o.frequency.setTargetAtTime(27.5 * 2 ** (p * 4.2), t, 0.06); this.shep!.gain[i].gain.setTargetAtTime(w * 0.11, t, 0.08); });
    this.shep.out.gain.setTargetAtTime(Math.min(0.75, level) * 0.6, t, 0.5);
    if (hp < 45 && (this.heart -= dt) <= 0) { this.heart = 0.55 + hp / 90; this.thump(0.5 - hp / 120); }
    if ((mask || hp < 30) && (this.breath -= dt) <= 0) { this.breath = mask ? 3.1 : 1.7; this.noise('bandpass', mask ? 900 : 500, mask ? 1500 : 800, 4, 0.05, 0.9); this.noise('bandpass', 700, 380, 3, 0.045, 0.9, 1.2); }
  }
  stop(): void { if (!this.shep) return; try { this.shep.osc.forEach((o) => o.stop()); this.shep.out.disconnect(); } catch { /* já parado */ } this.shep = null; }

  private noise(type: BiquadFilterType, f0: number, f1: number, q: number, gain: number, dur: number, at = 0): void {
    const c = gameAudio.context();
    if (!c) return;
    const { ctx, bus, noise } = c, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
    s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.05);
    s.onended = () => g.disconnect();
  }
  private tone(type: OscillatorType, f0: number, f1: number, gain: number, dur: number, at = 0): void {
    const c = gameAudio.context();
    if (!c) return;
    const { ctx, bus } = c, o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.03, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
    o.onended = () => g.disconnect();
  }
  private thump(g: number): void { this.tone('sine', 62, 38, g, 0.16); this.tone('sine', 54, 34, g * 0.7, 0.18, 0.2); }
  /** estacas a ceder: ouve-se cinco segundos antes de a água subir */
  creak(k = 1): void { for (let i = 0; i < 4; i++) { this.tone('sawtooth', 58 + i * 7, 41 + i * 5, 0.09 * k, 0.9 + i * 0.3, i * 0.55); this.noise('bandpass', 260 + i * 60, 130, 9, 0.16 * k, 0.7, i * 0.6); } }
  thunder(k = 1): void { this.noise('lowpass', 900, 60, 0.7, 0.55 * k, 2.8, 0.15); this.noise('highpass', 2400, 900, 0.6, 0.12 * k, 0.25); }
  water(k = 1): void { this.noise('lowpass', 1400, 240, 0.8, 0.5 * k, 3.2); this.noise('bandpass', 500, 120, 0.7, 0.4 * k, 4, 0.4); }
  drip(): void { this.tone('sine', 1500, 620, 0.13, 0.11); this.tone('sine', 900, 1900, 0.05, 0.08, 0.05); }
  clank(k = 1): void { for (const f of [311, 487, 743, 1190]) this.tone('square', f, f * 0.98, 0.035 * k, 0.5 + 180 / f); this.noise('bandpass', 1800, 500, 2, 0.24 * k, 0.16); }
  chain(): void { for (let i = 0; i < 7; i++) this.noise('bandpass', 2600 + Math.random() * 1400, 1500, 7, 0.2, 0.07, i * 0.075); this.clank(1); }
  sizzle(d = 1.2): void { this.noise('highpass', 5200, 3000, 0.7, 0.25, d); }
  weld(): void { this.noise('highpass', 3800, 5200, 0.8, 0.13, 0.5); this.tone('sawtooth', 100, 104, 0.03, 0.5); }
  tick(): void { this.tone('square', 2100, 1700, 0.06, 0.03); this.noise('highpass', 5000, 4000, 1, 0.08, 0.02); }
  motor(on: boolean): void { this.tone('sawtooth', on ? 34 : 72, on ? 74 : 26, 0.1, 1.4); }
  static(d = 1): void { this.noise('bandpass', 1700, 2300, 0.8, 0.09, d); }
  axe(): void { this.noise('lowpass', 1600, 180, 1, 0.6, 0.28); this.tone('triangle', 130, 60, 0.3, 0.2); }
  blast(): void { this.tone('sine', 70, 18, 0.9, 3.4); this.noise('lowpass', 420, 40, 0.6, 0.95, 4.5); }
  shout(low = false): void { const b = low ? 170 : 265; for (const k of [1, 2, 3, 4.2]) this.tone('sawtooth', b * k, b * k * 0.72, 0.07 / k, 0.75); this.noise('bandpass', 1100, 700, 3, 0.1, 0.7); }
  hush(sec = 2, ramp?: number): void { gameAudio.silence(sec, ramp); }

  // ——— prólogo ———
  /** o relógio de pulso, tão perto que parece um coração */
  beat(k: number, tock: boolean): void { this.tone('square', tock ? 1500 : 2100, tock ? 1150 : 1650, 0.05 + k * 0.05, 0.03); this.noise('highpass', 5200, 3800, 1.4, 0.1 + k * 0.1, 0.03); this.tone('sine', tock ? 58 : 72, 40, 0.12 + k * 0.4, 0.15); }
  /** cordas muito graves que sobem meio tom sem se dar por isso */
  drone(sec: number): void { for (const [f, g] of [[32.7, 0.2], [49, 0.09], [65.6, 0.07], [98.4, 0.025]]) this.swell('sawtooth', f, f * 1.0595, g, sec); }
  private swell(type: OscillatorType, f0: number, f1: number, gain: number, dur: number): void {
    const c = gameAudio.context();
    if (!c) return;
    const { ctx, bus } = c, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
    f.type = 'lowpass'; f.frequency.setValueAtTime(90, t); f.frequency.linearRampToValueAtTime(260, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.4);
    o.connect(f).connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.5);
    o.onended = () => g.disconnect();
  }
  /** água contra ferro */
  lap(k = 1): void { this.noise('lowpass', 700, 160, 0.9, 0.3 * k, 1.5); this.noise('bandpass', 420, 900, 5, 0.06 * k, 0.5, 0.35); this.tone('sine', 118, 82, 0.05 * k, 0.9, 0.2); }
  scrape(): void { for (let i = 0; i < 3; i++) { this.noise('bandpass', 2300 + i * 500, 3400 - i * 300, 14, 0.2, 0.42, i * 0.34); this.tone('sawtooth', 820 + i * 90, 610 + i * 40, 0.012, 0.4, i * 0.34); } }
  /** um fio do cabo a partir */
  strand(): void { this.tone('sawtooth', 190, 64, 0.14, 0.5); this.noise('highpass', 3200, 1400, 0.8, 0.22, 0.12); this.tone('triangle', 640, 210, 0.08, 0.9, 0.04); }
  ring(): void { gameAudio.deafen(1.1); this.tone('sine', 3900, 3820, 0.018, 1.3, 0.1); this.noise('lowpass', 2600, 90, 0.7, 0.55, 0.7); }
  glass(k = 1): void { for (let i = 0; i < 7; i++) this.tone('sine', 2600 + Math.random() * 3600, 2200 + Math.random() * 2000, 0.035 * k, 0.12 + Math.random() * 0.2, i * 0.035); this.noise('highpass', 5200, 3600, 0.9, 0.3 * k, 0.35); }
  wave(k = 1): void { this.noise('lowpass', 380, 1100, 0.6, 0.34 * k, 1.3); this.noise('highpass', 1700, 3400, 0.5, 0.11 * k, 2.4, 0.9); }
  outboard(sec: number): void { this.swell('square', 148, 96, 0.05, sec); for (let i = 0; i < sec * 9; i++) this.noise('lowpass', 210, 130, 2, 0.13 * (1 - i / (sec * 9)) ** 1.6, 0.13, i / 9); }
  /** a transmissão morre num estalo metálico */
  dead(): void { this.static(0.35); this.tone('triangle', 1760, 1755, 0.03, 1.6, 0.3); this.tone('square', 440, 436, 0.012, 0.7, 0.3); }
  toll(): void { for (const [f, g, d] of [[98, 0.22, 5], [196.6, 0.1, 4], [294, 0.05, 3], [415, 0.03, 2.4]]) this.tone('sine', f, f * 0.998, g, d); }
}
export const storyAudio = new StoryAudio();
