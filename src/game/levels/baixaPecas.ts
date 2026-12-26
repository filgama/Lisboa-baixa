/** Onde ficam os objetos soltos da Baixa. Cada recanto conta uma coisa: o lixo que deixou de ser recolhido, a mota de quem fugiu a pé, a triagem à porta da farmácia. Sem WebGL, para se poder testar. */
import type { PecaId, Spot } from '../../ue5/models/pecas';
import type { CityNav, Seg } from '../cityNav';

interface P { x: number; z: number }
interface Frame extends P { ry: number }
/** peça no referencial da parede: `a` ao longo dela, `b` para a rua, `y` acima do chão */
type Bit = [id: PecaId, a: number, b: number, ry?: number, y?: number, s?: number, rx?: number, rz?: number];
interface Scene { w: number; d: number; bits: Bit[]; solid?: Array<[a: number, b: number, w: number, d: number]> }
export interface Placed { spots: Array<[PecaId, ...Spot]>; segs: Seg[]; scenes: Array<Frame & { kind: string; d: number }>; /** debaixo de um objeto com corpo: ali não cresce erva */ covers: (x: number, z: number) => boolean }

const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const TAU = Math.PI * 2;

/** `R` devolve 0..1; as cenas variam mas são sempre as mesmas para o mesmo lugar */
const lixo = (R: () => number): Scene => {
  const bits: Bit[] = [], n = 1 + Math.floor(R() * 2);
  for (let i = 0; i < n; i++) bits.push(['contentor', (i - (n - 1) / 2) * 0.78, 0.42, (R() - 0.5) * 0.25]);
  const edge = n * 0.39 + 0.12;
  for (let i = 0; i < 4 + R() * 5; i++) { const e = R() < 0.5 ? -1 : 1, k = i > 4; bits.push(['saco', e * (edge + 0.12 + R() * (k ? 0.3 : 0.75)), 0.32 + R() * 0.5, R() * TAU, k ? 0.2 : 0, 0.95 + R() * 0.4, k ? 0.2 : 0]); }
  bits.push(['cartao', edge + 1.1, 0.42, R() * 0.6, 0, 0.8 + R() * 0.3], ['cartaoRaso', -edge - 0.55, 0.14, 0, 0.42, 1, 1.25], ['sacoPapel', edge + 0.75, 0.95, R() * TAU, 0.08, 1, 1.5]);
  return { w: 3.6, d: 1.1, bits, solid: [[0, 0.45, edge * 2 + 0.7, 0.9]] };
};
const encostada = (id: PecaId) => (R: () => number): Scene => ({ w: 2, d: 0.7, bits: [[id, 0, 0.33, R() < 0.5 ? 0 : Math.PI, 0, 1, 0, 0]], solid: [[0, 0.33, 1.6, 0.5]] });
const desfeita = (R: () => number): Scene => ({ w: 2.2, d: 1.2, bits: [[R() < 0.5 ? 'bicicletaA' : 'bicicletaB', 0, 0.65, R() * 0.6 - 0.3]], solid: [] });
const vespas = (R: () => number): Scene => {
  const n = 1 + Math.floor(R() * 3), bits: Bit[] = [];
  // em espinha, de frente para a rua; a última às vezes tombada
  for (let i = 0; i < n; i++) { const down = i === n - 1 && R() < 0.4; bits.push(['vespa', (i - (n - 1) / 2) * 1.05, 0.95, -Math.PI / 2 + 0.25 + (R() - 0.5) * 0.12, down ? 0.26 : 0, 1, down ? 1.38 : 0]); }
  return { w: n * 1.05 + 0.8, d: 1.9, bits, solid: [[0, 0.95, n * 1.05 + 0.2, 1.6]] };
};
const fuga = (R: () => number): Scene => ({
  w: 2.6, d: 1.4, solid: [],
  bits: [['mala', -0.5, 0.35, 0.2 + R() * 0.4], ['mala', 0.05, 0.5, 1.9 + R(), 0.135, 1, 1.45], ['sacoPapel', 0.5, 0.35, R() * TAU], R() < 0.5 ? ['triciclo', 0.95, 0.9, R() * TAU, 0.27, 1, 1.45] : ['cadeiraRodas', 1, 0.62, 0.5 + R() * 0.5], ['bolsa', 0.3, 1, R() * TAU, 0.05, 1.6, 1.4], ['mascaras', -0.2, 1.1, R() * TAU]],
});
const descarga = (R: () => number): Scene => {
  const bits: Bit[] = [['palete', 0, 0.55, 0, 0], ['palete', 0, 0.56, 0.03, 0.21]];
  for (const [a, b, y] of [[-0.3, 0.4, 0.42], [0.35, 0.42, 0.42], [-0.05, 0.42, 0.94]]) if (R() < 0.85) bits.push(['cartao', a, b, (R() - 0.5) * 0.3, y, 0.88]);
  bits.push(['cartao', 1.05, 0.7, 0.7 + R(), 0.0, 0.85], ['cartaoRaso', 0.5, 1.4, R() * TAU, 0.004], ['caixote', -1.35, 0.52, 0.06, 0, 0.82]);
  return { w: 3.6, d: 1.5, bits, solid: [[-0.35, 0.55, 2.8, 1]] };
};
const oficina = (R: () => number): Scene => ({ w: 2.4, d: 1, solid: [[0, 0.45, 1.5, 0.8]], bits: [['pneu', -0.4, 0.05, 0, 0.127, 1, Math.PI / 2], ['pneu', -0.38, 0.08, 0.06, 0.381, 1, Math.PI / 2], ['pneu', 0.42, 0.24, 0, 0, 1, -0.2], ['jerrican', 0.85, 0.3, R() * TAU], ['caixote', 0.98, 0.62, 0.3, 0, 0.45]] });
const obra = (R: () => number): Scene => ({ w: 3, d: 1.5, solid: [[0, 0.5, 1.9, 0.6]], bits: [['barreira', 0, 0.42, 0.05], ['cone', -1.15, 0.8, R() * TAU], ['cone', 1.15, 0.9, R() * TAU], ['cone', 0.5, 1.25, R() * TAU, 0.17, 1, 1.5]] });
const triagem = (): Scene => ({
  w: 8.5, d: 2.9, solid: [[-2.6, 0.75, 2.3, 1.1], [2.35, 0.7, 0.9, 0.95], [3.45, 0.55, 0.8, 0.8], [-0.3 - 3.9, 1.3, 0.35, 2.2]],
  bits: [['cama', -2.6, 0.75, 0], ['biombo', -4.2, 1.45, Math.PI / 2], ['carro', 2.35, 0.55, 0.05], ['cadeiraRodas', 3.45, 0.62, -0.3], ['cadeiraRodas', 1.9, 2.1, 2.2, 0.27, 1, 0, 1.5], ['extintor', 3.98, 0.24, 0], ['holofote', -1.05, 0.5, 0.5], ['gerador', -0.95, 1.35, 0.3],
    ['ligaduras', -2.2, 0.75, 0.4, 0.62, 1], ['socorros', -3.2, 0.72, 0.2, 0.62], ['mascaras', -0.3, 1.9, 1], ['mascaras', 0.4, 2.3, 2.6], ['ligadura', 0.1, 2.05, 1], ['ligadura', -1.9, 1.7, 1], ['respirador', 1.2, 1.7, 0.8], ['saco', 1.45, 0.4, 0], ['saco', 1.75, 0.45, 2, 0, 1.2]],
});
const DOWN: Array<[string, number, (R: () => number) => Scene]> = [['lixo', 26, lixo], ['vespas', 15, vespas], ['desfeita', 12, desfeita], ['fuga', 14, fuga], ['descarga', 13, descarga], ['oficina', 8, oficina], ['obra', 8, obra], ['bicicleta', 4, encostada('bicicleta')]];
const LIVE: typeof DOWN = [['vespas', 34, (R) => { const s = vespas(R); s.bits.forEach((b) => { b[4] = 0; b[6] = 0; }); return s; }], ['bicicleta', 26, encostada('bicicleta')], ['descarga', 18, descarga], ['contentor', 14, (R) => ({ w: 1.8, d: 1, bits: [['contentor', -0.4, 0.42, 0.04], ['contentor', 0.4, 0.42, (R() - 0.5) * 0.1]], solid: [[0, 0.42, 1.6, 0.75]] })], ['obra', 8, (R) => { const s = obra(R); s.bits.pop(); return s; }]];

const at = (f: Frame, a: number, b: number): [number, number] => [f.x + a * Math.cos(f.ry) + b * Math.sin(f.ry), f.z - a * Math.sin(f.ry) + b * Math.cos(f.ry)];

/** `avoid`: lugares da missão e do saque, que têm de ficar livres; `open`: diz se um ponto pode ser ocupado (fora da faixa de rodagem, por exemplo) */
export function planPecas(nav: CityNav, walls: readonly Seg[], H: (x: number, z: number) => number, o: { avoid?: P[]; triagem?: Frame; vehicles?: Array<P & { a: number; L: number; W: number }>; open?: (x: number, z: number) => boolean; live?: boolean; every?: number } = {}): Placed {
  const boxes = new Map<string, number[][]>(), cell = (x: number, z: number): string => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
  const out: Placed = { spots: [], segs: [], scenes: [], covers: (x, z) => (boxes.get(cell(x, z)) ?? []).some((b) => Math.abs((x - b[0]) * b[2] - (z - b[1]) * b[3]) < b[4] && Math.abs((x - b[0]) * b[3] + (z - b[1]) * b[2]) < b[5]) }, avoid = o.avoid ?? [], kinds = o.live ? LIVE : DOWN, total = kinds.reduce((a, k) => a + k[1], 0), every = o.every ?? 21;
  const lay = (f: Frame, kind: string, s: Scene): void => {
    for (const [id, a, b, ry = 0, y = 0, k = 1, rx = 0, rz = 0] of s.bits) { const [x, z] = at(f, a, b); out.spots.push([id, x, H(x, z) + y, z, f.ry + ry, k, rx, rz]); }
    for (const [a, b, w, d] of s.solid ?? []) { const [cx, cz] = at(f, a, b), box = [cx, cz, Math.cos(f.ry), Math.sin(f.ry), w / 2 + 0.1, d / 2 + 0.1]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = cell(cx + i * 4, cz + j * 4); boxes.set(k, [...(boxes.get(k) ?? []), box]); } const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => at(f, a + (i * w) / 2, b + (j * d) / 2)); q.forEach((p, i) => out.segs.push([...p, ...q[(i + 1) % 4]])); }
    out.scenes.push({ ...f, kind, d: s.d });
  };
  // há sítio: encostado à parede, com passagem à frente e o chão a direito
  const fits = (f: Frame, w: number, d: number): boolean => {
    const nx = Math.sin(f.ry), nz = Math.cos(f.ry);
    for (const a of [-w / 2, 0, w / 2]) {
      const [x, z] = at(f, a, 0.12), [ex, ez] = at(f, a, d);
      if (nav.ray(x, z, nx, nz, d + 2.4) < d + 2.3 || !nav.reachable(...at(f, a, d + 1.2)) || (o.open && !o.open(ex, ez)) || Math.abs(H(x, z) - H(ex, ez)) > 0.22) return false;
    }
    const [mx, mz] = at(f, 0, d / 2);
    return Math.abs(H(...at(f, -w / 2, d / 2)) - H(...at(f, w / 2, d / 2))) < 0.09 * w && avoid.every((q) => Math.hypot(q.x - mx, q.z - mz) > w / 2 + 2) && out.scenes.every((q) => Math.hypot(q.x - f.x, q.z - f.z) > 11);
  };
  if (o.triagem) {
    // a farmácia fica ao centro; a triagem estende-se para o lado que tiver espaço
    for (const a of [6, -6, 8, -8, 10, -10, 13, -13]) { const [x, z] = at(o.triagem, a, 0), f = { x, z, ry: o.triagem.ry }; if (fits(f, 8.4, 2.9)) { lay(f, 'triagem', triagem()); break; } }
  }
  walls.forEach((s, w) => {
    const l = Math.hypot(s[2] - s[0], s[3] - s[1]);
    if (l < 3) return;
    const dx = (s[2] - s[0]) / l, dz = (s[3] - s[1]) / l;
    for (let c = 1.6 + hash(w) * 5; c < l - 1.4; c += every * (0.6 + hash(w * 7 + c) * 0.9)) {
      const h = hash(w * 3.3 + c * 1.7), x = s[0] + dx * c, z = s[1] + dz * c;
      if (h > 0.6) continue;
      for (const k of [1, -1]) {
        const nx = -dz * k, nz = dx * k;
        if (!nav.reachable(x + nx * 2, z + nz * 2)) continue;
        let r = (h / 0.6) * total, i = 0;
        while (r > kinds[i][1]) r -= kinds[i++][1];
        let seed = w * 11 + Math.round(c * 10);
        const f = { x, z, ry: Math.atan2(nx, nz) }, q = kinds[i][2](() => hash(seed++));
        if (c > q.w / 2 && c < l - q.w / 2 && fits(f, q.w, q.d)) { lay(f, kinds[i][0], q); break; }
      }
    }
  });
  // avarias: triângulo atrás do carro, um pneu desmontado ao lado
  for (const [i, v] of (o.vehicles ?? []).entries()) {
    if (hash(i * 9.7) > 0.3) continue;
    const s = Math.sin(v.a), c = Math.cos(v.a), put = (id: PecaId, a: number, b: number, y: number, ry: number, rx = 0): void => { const x = v.x + s * a + c * b, z = v.z + c * a - s * b; if (nav.clearance(x, z) > 0.45) out.spots.push([id, x, H(x, z) + y, z, v.a + ry, 1, rx]); };
    put('triangulo', -v.L / 2 - 3.2, 0, 0, Math.PI); put('pneu', v.L * 0.3, v.W / 2 + 0.75, 0.127, 0, Math.PI / 2); if (i % 2) put('jerrican', -v.L * 0.35, v.W / 2 + 0.6, 0, 1);
  }
  return out;
}
