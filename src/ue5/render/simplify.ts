/** A parte pesada do pormenor à medida, só com vetores: corre num Worker, ou na página se não o houver. */
// @ts-expect-error o Three traz o módulo sem tipos
import { MeshoptSimplifier as Simplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

export interface Range { start: number; count: number; /** desvio máximo, em metros */ err: number }
export interface Raw { name: string; array: Float32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array | Int8Array; size: number; normalized: boolean }
/** `attrs` completos quando não há índice (é preciso compactar); com índice bastam posição e normal */
export interface Job { attrs: Raw[]; index: Uint32Array | null; /** as bordas não mexem: a malha encosta a outra */ lock?: boolean }
export interface Result { attrs: Raw[] | null; index: Uint32Array | Uint16Array; ranges: Range[] }

const S = Simplifier as { supported: boolean; ready: Promise<void>; simplifyWithAttributes(i: Uint32Array, p: Float32Array, ps: number, a: Float32Array, as: number, w: number[], lock: null, n: number, e: number, f: string[]): [Uint32Array, number] };
export const supported = S.supported;
export const ready: Promise<boolean> = S.supported ? S.ready.then(() => true, () => false) : Promise.resolve(false);
/** desvios máximos de cada degrau, em metros */
const STEPS = [0.0008, 0.002, 0.005, 0.012, 0.03];

/** junta os vértices iguais em tudo; sem isso cada triângulo seria uma ilha */
function weld(attrs: Raw[]): Uint32Array {
  const n = attrs[0].array.length / attrs[0].size, W = attrs.reduce((t, q) => t + q.size, 0), Q = new Int32Array(n * W), out = new Uint32Array(n);
  let at = 0; for (const { array, size } of attrs) { for (let i = 0; i < n; i++) for (let j = 0; j < size; j++) Q[i * W + at + j] = Math.round(array[i * size + j] * 8192); at += size; }
  let cap = 1; while (cap < n * 2) cap *= 2; const table = new Int32Array(cap).fill(-1);
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let j = 0; j < W; j++) h = Math.imul(h ^ Q[i * W + j], 16777619); h ^= h >>> 15;
    for (let k = h & (cap - 1); ; k = (k + 1) & (cap - 1)) {
      const o = table[k]; if (o < 0) { table[k] = i; out[i] = i; break; }
      let same = true; for (let j = 0; j < W && same; j++) same = Q[o * W + j] === Q[i * W + j];
      if (same) { out[i] = o; break; }
    }
  }
  return out;
}
/** guarda só os vértices diferentes: a placa trata cada um uma vez em vez de seis */
function compact(attrs: Raw[]): { attrs: Raw[]; index: Uint32Array } {
  const map = weld(attrs), to = new Uint32Array(map.length); let n = 0; for (let i = 0; i < map.length; i++) if (map[i] === i) to[i] = n++;
  const out = attrs.map((a) => {
    const s = a.size, o = new (a.array.constructor as Float32ArrayConstructor)(n * s);
    for (let i = 0; i < map.length; i++) if (map[i] === i) for (let j = 0; j < s; j++) o[to[i] * s + j] = a.array[i * s + j];
    return { ...a, array: o };
  });
  const index = new Uint32Array(map.length); for (let i = 0; i < map.length; i++) index[i] = to[map[i]];
  return { attrs: out, index };
}
const three = (a: Raw): Float32Array => a.array instanceof Float32Array && a.size === 3 ? a.array : Float32Array.from({ length: (a.array.length / a.size) * 3 }, (_, i) => a.array[Math.floor(i / 3) * a.size + (i % 3)]);

export function simplify(job: Job): Result | null {
  const made = job.index ? null : compact(job.attrs), attrs = made ? made.attrs : job.attrs, full = made ? made.index : job.index!;
  const pos = three(attrs.find((a) => a.name === 'position')!), nor = three(attrs.find((a) => a.name === 'normal')!);
  const all: Uint32Array[] = [full], ranges: Range[] = [{ start: 0, count: full.length, err: 0 }];
  let from = full, at = full.length, sum = 0;
  for (const e of STEPS) {
    const [idx] = S.simplifyWithAttributes(from, pos, 3, nor, 3, [0.35, 0.35, 0.35], null, 0, e, job.lock ? ['ErrorAbsolute', 'LockBorder'] : ['ErrorAbsolute']);
    sum += e;
    if (idx.length > from.length * 0.8) continue;
    if (idx.length < 90) break;
    all.push(idx); ranges.push({ start: at, count: idx.length, err: sum }); at += idx.length; from = idx;
  }
  if (ranges.length < 2 && !made) return null;
  const index = pos.length / 3 > 65535 ? new Uint32Array(at) : new Uint16Array(at); let k = 0; for (const a of all) { index.set(a, k); k += a.length; }
  return { attrs: made && made.attrs, index, ranges };
}
