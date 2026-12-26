/** Preia-Mar: cronologia, maré, capítulos e gravação. Sem 3D, para se poder testar. */
export type Line = 'agua' | 'subsolo' | 'ferro' | 'nave';
export type Hero = 'tomas' | 'ines';
export type PlaceId =
  | 'elevador1' | 'cais' | 'terreiro' | 'relogio' | 'galerias' | 'elevador2' | 'pombalino' | 'telhados' | 'estacaria'
  | 'metro' | 'cofres' | 'cofresInes' | 'rua' | 'atrio' | 'elevador3' | 'nave' | 'torre' | 'fim';
export type Mark = 'circulo' | 'onda' | 'traco' | 'seta';
export type DoorId = 'chiado' | 'servico' | 'cofres';
export type Ending = 'tomas' | 'ines';

export interface Part { place: PlaceId; hero: Hero; hour: string }
export interface Chapter { n: number; hour: string; line: Line; title: string; parts: Part[] }

const part = (place: PlaceId, hour: string, hero: Hero = 'tomas'): Part => ({ place, hero, hour });
/** ordem em que se joga; as horas não são seguidas, e é essa a história */
export const CHAPTERS: Chapter[] = [
  { n: 1, hour: '04:11', line: 'ferro', title: 'Elevador de Santa Justa', parts: [part('elevador1', '04:11')] },
  { n: 2, hour: '22:17', line: 'agua', title: 'Cais das Colunas', parts: [part('cais', '22:17')] },
  { n: 3, hour: '22:31', line: 'agua', title: 'Terreiro do Paço', parts: [part('terreiro', '22:31'), part('relogio', '23:58')] },
  { n: 4, hour: '03:17', line: 'subsolo', title: 'Galerias Romanas', parts: [part('galerias', '03:17', 'ines')] },
  { n: 5, hour: '04:12', line: 'ferro', title: 'Elevador de Santa Justa', parts: [part('elevador2', '04:12')] },
  { n: 6, hour: '01:10', line: 'agua', title: 'Rua dos Correeiros, por dentro', parts: [part('pombalino', '01:10')] },
  { n: 7, hour: '02:52', line: 'agua', title: 'Telhados da Baixa', parts: [part('telhados', '02:52')] },
  { n: 8, hour: '03:28', line: 'subsolo', title: 'Estacaria', parts: [part('estacaria', '03:28', 'ines')] },
  { n: 9, hour: '03:20', line: 'agua', title: 'Metro, Baixa-Chiado', parts: [part('metro', '03:20')] },
  { n: 10, hour: '03:41', line: 'agua', title: 'Cofres da Rua do Ouro', parts: [part('cofres', '03:41'), part('cofresInes', '03:43', 'ines')] },
  { n: 11, hour: '03:47', line: 'agua', title: 'Rua do Ouro', parts: [part('rua', '03:47'), part('atrio', '04:08'), part('elevador3', '04:11')] },
  { n: 12, hour: '04:14', line: 'nave', title: 'Convento do Carmo', parts: [part('nave', '04:14'), part('torre', '04:15'), part('fim', '04:17')] },
];

/** o que o ecrã diz de cada linha; nunca se diz "anos" */
export const LINE_NAMES: Record<Line, string> = {
  agua: 'A Água',
  subsolo: 'O Subsolo, 60 minutos',
  ferro: 'O Ferro, 6 minutos',
  nave: 'A Nave, 3 minutos',
};

const START = 22 * 60 + 17;
/** minutos desde as 22:17 */
export function minutes(hour: string): number {
  const [h, m] = hour.split(':').map(Number);
  return (h * 60 + m - START + 1440) % 1440;
}
export function clockText(min: number): string {
  const t = Math.floor(START + min) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
/** ângulos dos ponteiros, em radianos no sentido dos ponteiros */
export function clockHands(min: number): { hour: number; minute: number } {
  const t = (START + min) % 720;
  return { hour: (t / 720) * Math.PI * 2, minute: ((t % 60) / 60) * Math.PI * 2 };
}
export const HIGH = 7.6;
/** altura do rio, em metros do jogo, `min` minutos depois das 22:17 */
export const tide = (min: number): number => (HIGH / 2) * (1 - Math.cos((Math.PI * Math.min(360, Math.max(0, min))) / 360));
/** as barreiras da quarentena cedem às 03:47 */
export const BREACH = minutes('03:47');
/** só depois da rutura o rio entra nas ruas */
export const streetWater = (min: number): number => (min < BREACH ? -99 : tide(min));

/** o que a água deixa fazer, pela altura em relação aos pés */
export type Wade = 'seco' | 'tornozelo' | 'joelho' | 'cintura' | 'nado';
export function wade(depth: number): Wade {
  return depth < 0.03 ? 'seco' : depth < 0.22 ? 'tornozelo' : depth < 0.6 ? 'joelho' : depth < 1.32 ? 'cintura' : 'nado';
}
export const WADE: Record<Wade, { speed: number; sprint: boolean; long: boolean; weapons: boolean; noise: number }> = {
  seco: { speed: 1, sprint: true, long: true, weapons: true, noise: 1 },
  tornozelo: { speed: 0.96, sprint: true, long: true, weapons: true, noise: 1.35 },
  joelho: { speed: 0.74, sprint: true, long: true, weapons: true, noise: 1.2 },
  cintura: { speed: 0.55, sprint: false, long: false, weapons: true, noise: 0.9 },
  nado: { speed: 0.6, sprint: false, long: false, weapons: false, noise: 0.6 },
};

export const MARKS: Record<Mark, string> = {
  circulo: 'Círculo: há carga',
  onda: 'Onda: vai inundar',
  traco: 'Traço duplo: trancado',
  seta: 'Seta partida: não sigas',
};
export const MARK_ORDER: Mark[] = ['traco', 'seta', 'onda', 'circulo'];

export interface StorySave {
  v: 1;
  chapter: number;
  part: number;
  /** último capítulo já aberto, para o menu */
  reached: number;
  /** portas que Inês trancou no capítulo 8 e o sinal que lá ficou */
  doors: Partial<Record<DoorId, Mark>>;
  ending: Ending | null;
  help: boolean;
  softFlash: boolean;
}
export const newSave = (help = false): StorySave => ({ v: 1, chapter: 0, part: 0, reached: 0, doors: {}, ending: null, help, softFlash: false });

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const KEY = 'preia-mar';
export function loadSave(store: Store | null, help = false): StorySave {
  const base = newSave(help);
  try {
    const raw = JSON.parse(store?.getItem(KEY) ?? 'null') as Partial<StorySave> | null;
    if (!raw || raw.v !== 1) return base;
    const s = { ...base, ...raw, doors: { ...raw.doors } };
    if (!CHAPTERS[s.chapter]?.parts[s.part]) { s.chapter = 0; s.part = 0; }
    s.reached = Math.min(CHAPTERS.length - 1, Math.max(s.chapter, Number(s.reached) || 0));
    return s;
  } catch {
    return base;
  }
}
export function writeSave(store: Store | null, s: StorySave): void {
  try {
    store?.setItem(KEY, JSON.stringify(s));
  } catch {
    // armazenamento indisponível: joga-se na mesma, sem gravar
  }
}

/** parte seguinte, ou null no fim */
export function after(chapter: number, p: number): [number, number] | null {
  if (CHAPTERS[chapter].parts[p + 1]) return [chapter, p + 1];
  return CHAPTERS[chapter + 1] ? [chapter + 1, 0] : null;
}
/** o que Tomás encontra: a porta só está fechada se a linha de Inês já a trancou */
export const locked = (s: StorySave, d: DoorId): boolean => !!s.doors[d];
