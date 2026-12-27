/** Realizador: abre os lugares pela ordem da história, faz os cortes e grava. */
import { wading } from './places/lume';
import { CHAPTERS, LINE_NAMES, after, clockText, writeSave, type Line, type StorySave, type Store } from './core';
import { storyAudio } from './audio';
import type { Cut, Place, PlaceCtx, Say } from './place';
import { PLACES } from './places';
import { Titulo } from './places/titulo';

export interface StoryHud {
  chapter: number;
  line: Line;
  /** cartão com a hora, no início de cada capítulo */
  card: { hour: string; line: string; title: string } | null;
  subtitle: Say | null;
  minute: number;
  clock: string;
  goal: string;
  watch: boolean;
  broken: boolean;
  mag: { left: number; size: number; reserve: number } | null;
  mask: boolean;
  dark: number;
  fade: 'none' | 'black' | 'white' | 'slow' | 'cut';
  clean: boolean;
  /** arma na mão: há mira */
  armed: boolean;
  plate: string | null;
  banner: string | null;
  hold: number;
  timer: number | null;
  choice: { a: string; b: string } | null;
  film: boolean;
  help: boolean;
  swim: boolean;
  tremor: number;
}

const CUTS: Record<Cut, { fade: StoryHud['fade']; out: number; black: number; sound: () => void }> = {
  relampago: { fade: 'white', out: 0.16, black: 0.25, sound: () => storyAudio.thunder(1) },
  corrente: { fade: 'black', out: 0.2, black: 0.35, sound: () => storyAudio.chain() },
  pendulo: { fade: 'black', out: 0.45, black: 0.3, sound: () => storyAudio.tick() },
  gota: { fade: 'black', out: 0.2, black: 0.5, sound: () => storyAudio.drip() },
  grade: { fade: 'black', out: 0.2, black: 0.3, sound: () => storyAudio.clank() },
  feixe: { fade: 'white', out: 0.3, black: 0.2, sound: () => storyAudio.static(0.4) },
  eco: { fade: 'black', out: 0.35, black: 0.7, sound: () => storyAudio.thunder(0.7) },
  tranca: { fade: 'black', out: 0.12, black: 0.5, sound: () => storyAudio.clank(1.6) },
  escuro: { fade: 'black', out: 0.1, black: 1.4, sound: () => {} },
  /** o clarão com que o prólogo se cala */
  calar: { fade: 'white', out: 0.22, black: 0.1, sound: () => {} },
  /** passa-se de um lado para o outro a andar */
  passo: { fade: 'black', out: 0.35, black: 0.05, sound: () => {} },
  silencio: { fade: 'black', out: 0.05, black: 2, sound: () => storyAudio.hush(2) },
  subida: { fade: 'black', out: 0.6, black: 0.4, sound: () => storyAudio.motor(true) },
  explosao: { fade: 'white', out: 0.5, black: 0.3, sound: () => storyAudio.blast() },
  morte: { fade: 'black', out: 0.8, black: 0.2, sound: () => {} },
};

export class Director {
  place: Place;
  fade: StoryHud['fade'] = 'none';
  private phase: 'play' | 'out' | 'in' = 'play';
  private t = 0;
  private cardT = 0;
  finished = false;

  constructor(private readonly ctx: Omit<PlaceCtx, 'save' | 'chapter' | 'part' | 'persist'>, readonly save: StorySave, private readonly store: Store | null, private readonly enter: (p: Place) => void) {
    this.place = new Titulo(this.full(0, 0)).finish();
  }
  private full(chapter: number, part: number): PlaceCtx { return { ...this.ctx, save: this.save, chapter, part, persist: () => this.persist() }; }
  persist(): void { writeSave(this.store, this.save); }

  /** escolhe onde começar; quem recomeça do início perde as portas trancadas */
  select(chapter: number, part = 0): void {
    this.save.chapter = Math.min(chapter, this.save.reached);
    this.save.part = part;
    if (chapter < 7) this.save.doors = {};
    if (chapter < 11) this.save.ending = null;
    this.persist();
  }
  title(): void { this.open(new Titulo(this.full(0, 0))); this.cardT = 0; }
  /** abre a parte gravada */
  load(card = true): void {
    const { chapter, part } = this.save, id = CHAPTERS[chapter].parts[part].place;
    this.open(PLACES[id](this.full(chapter, part)));
    this.cardT = card && part === 0 && !this.place.clean ? 4.6 : 0;
  }
  private open(p: Place): void {
    this.finished = false;
    this.phase = 'in';
    this.t = 0;
    this.fade = 'black';
    this.place.dispose();
    this.place = p.finish(); wading(this.place);
    this.enter(p);
    p.begin();
  }
  update(dt: number): void {
    this.t += dt;
    if (this.phase === 'play') {
      this.cardT = Math.max(0, this.cardT - dt);
      if (!this.place.done) return;
      const c = CUTS[this.place.done];
      this.phase = 'out';
      this.t = 0;
      this.fade = c.fade;
      c.sound();
    } else if (this.phase === 'out') {
      const c = CUTS[this.place.done as Cut];
      if (this.t < c.out + c.black) return;
      const n = after(this.save.chapter, this.save.part);
      if (!n) { this.finished = true; this.phase = 'play'; this.place.done = null; this.save.chapter = 0; this.save.part = 0; this.persist(); return; }
      [this.save.chapter, this.save.part] = n;
      this.save.reached = Math.max(this.save.reached, n[0]);
      this.persist();
      this.load();
    } else if (this.t > 0.25) { this.phase = 'play'; this.fade = 'none'; }
  }
  /** durante um corte ninguém morre */
  get cutting(): boolean { return this.phase !== 'play'; }
  hud(x: { watch: boolean; mag: StoryHud['mag']; swim: boolean; tremor: number }): StoryHud {
    const p = this.place, c = CHAPTERS[this.save.chapter];
    return {
      ...x, chapter: this.save.chapter, line: p.line, card: this.cardT > 0 ? { hour: c.hour, line: LINE_NAMES[c.line], title: c.title } : null,
      subtitle: p.subtitle, minute: p.minute, clock: clockText(p.minute), goal: p.goalText, broken: p.hero === 'ines', mask: p.mask, armed: !p.barehands, dark: p.dark, fade: this.fade !== 'none' ? this.fade : p.veil, clean: p.clean, plate: p.plate, banner: p.banner, hold: p.hold, timer: p.timer, choice: p.choice, film: !!p.cine, help: this.save.help,
    };
  }
}
