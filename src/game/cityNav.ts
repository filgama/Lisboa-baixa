/**
 * Colisões, linha de vista e perseguição nas ruas. Tudo assenta em segmentos de parede [x1, z1, x2, z2]:
 * uma grelha de 8 m para as consultas exatas e um mapa de 1 m para encontrar caminho.
 */
export type Seg = [number, number, number, number];
const CELL = 8;

export class CityNav {
  private readonly grid = new Map<number, Seg[]>();
  private readonly blocked: Uint8Array;
  private readonly reach: Uint8Array;
  private readonly x0: number;
  private readonly z0: number;
  private readonly w: number;
  private readonly h: number;
  // campo de distâncias à volta do alvo
  private readonly R = 48;
  private readonly N = 97;
  private readonly field = new Int16Array(97 * 97);
  private readonly queue = new Int32Array(97 * 97);
  private cx = 1e9;
  private cz = 1e9;

  /** `u`: lado de cada célula do mapa de caminhos; meio metro para interiores */
  constructor(segs: readonly Seg[], start: { x: number; z: number }, private readonly u = 1) {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (const s of segs) { a = Math.min(a, s[0], s[2]); c = Math.max(c, s[0], s[2]); b = Math.min(b, s[1], s[3]); d = Math.max(d, s[1], s[3]); }
    this.x0 = Math.floor(a / u) - 2; this.z0 = Math.floor(b / u) - 2;
    this.w = Math.ceil(c / u) + 3 - this.x0; this.h = Math.ceil(d / u) + 3 - this.z0;
    this.blocked = new Uint8Array(this.w * this.h);
    for (const s of segs) this.insert(s);
    // o que se alcança a pé a partir do início
    this.reach = new Uint8Array(this.w * this.h);
    const q = [this.index(start.x, start.z)];
    this.reach[q[0]] = 1;
    while (q.length) {
      const i = q.pop() as number, x = i % this.w, z = (i / this.w) | 0;
      if (x > 0) this.visit(i - 1, q);
      if (x < this.w - 1) this.visit(i + 1, q);
      if (z > 0) this.visit(i - this.w, q);
      if (z < this.h - 1) this.visit(i + this.w, q);
    }
  }
  private visit(i: number, q: number[]): void {
    if (!this.reach[i] && !this.blocked[i]) { this.reach[i] = 1; q.push(i); }
  }
  private key(i: number, j: number): number { return (i + 4096) * 8192 + j + 4096; }
  private index(x: number, z: number): number {
    return Math.min(this.h - 1, Math.max(0, Math.floor(z / this.u) - this.z0)) * this.w + Math.min(this.w - 1, Math.max(0, Math.floor(x / this.u) - this.x0));
  }
  private insert(s: Seg): void {
    const l = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.ceil(l / 4) + 1, seen = new Set<number>();
    for (let k = 0; k <= n; k++) {
      const id = this.key(Math.floor((s[0] + ((s[2] - s[0]) * k) / n) / CELL), Math.floor((s[1] + ((s[3] - s[1]) * k) / n) / CELL));
      if (seen.has(id)) continue;
      seen.add(id);
      const g = this.grid.get(id);
      if (g) g.push(s); else this.grid.set(id, [s]);
    }
    const u = this.u, m = Math.ceil((l * 2) / u) + 1;
    for (let k = 0; k <= m; k++) {
      const px = s[0] + ((s[2] - s[0]) * k) / m, pz = s[1] + ((s[3] - s[1]) * k) / m;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const x = (Math.floor(px / u) + i + 0.5) * u, z = (Math.floor(pz / u) + j + 0.5) * u;
        if (this.toSeg(s, x, z) < (u < 1 ? 0.33 : 0.55)) this.blocked[this.index(x, z)] = 1;
      }
    }
  }
  private toSeg(s: Seg, x: number, z: number): number {
    const dx = s[2] - s[0], dz = s[3] - s[1], l = dx * dx + dz * dz || 1e-9;
    const t = Math.min(1, Math.max(0, ((x - s[0]) * dx + (z - s[1]) * dz) / l));
    return Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t);
  }
  /** distância à parede mais próxima, até 8 m */
  clearance(x: number, z: number): number {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    let d = CELL;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of this.grid.get(this.key(i + a, j + b)) ?? []) d = Math.min(d, this.toSeg(s, x, z));
    return d;
  }

  /** desloca um círculo, deslizando pelas paredes */
  slide(x: number, z: number, dx: number, dz: number, r: number): { x: number; z: number; moved: boolean } {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.18));
    let px = x, pz = z;
    for (let k = 0; k < n; k++) {
      const ox = px, oz = pz;
      px += dx / n; pz += dz / n;
      let hit = true;
      for (let it = 0; it < 4 && hit; it++) {
        hit = false;
        const i = Math.floor(px / CELL), j = Math.floor(pz / CELL);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of this.grid.get(this.key(i + a, j + b)) ?? []) {
          const ex = s[2] - s[0], ez = s[3] - s[1], l = ex * ex + ez * ez;
          if (l < 1e-6) continue;
          const t = Math.min(1, Math.max(0, ((px - s[0]) * ex + (pz - s[1]) * ez) / l)), qx = px - s[0] - ex * t, qz = pz - s[1] - ez * t, d = Math.hypot(qx, qz);
          if (d < r && d > 1e-6) { px += (qx / d) * (r - d + 1e-4); pz += (qz / d) * (r - d + 1e-4); hit = true; }
        }
      }
      if (hit && this.clearance(px, pz) < r * 0.6) { px = ox; pz = oz; break; }
    }
    return { x: px, z: pz, moved: Math.hypot(px - x, pz - z) > 1e-4 };
  }

  /** distância até à primeira parede numa direção unitária */
  ray(x: number, z: number, dx: number, dz: number, max: number): number {
    let best = max;
    const seen = new Set<Seg>();
    for (let t = 0; t <= Math.min(best, max) + CELL * 0.5; t += CELL * 0.5) {
      const i = Math.floor((x + dx * t) / CELL), j = Math.floor((z + dz * t) / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of this.grid.get(this.key(i + a, j + b)) ?? []) {
        if (seen.has(s)) continue;
        seen.add(s);
        const ex = s[2] - s[0], ez = s[3] - s[1], den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-9) continue;
        const u = ((s[0] - x) * ez - (s[1] - z) * ex) / den, v = ((s[0] - x) * dz - (s[1] - z) * dx) / den;
        if (u >= 0 && u < best && v >= -1e-6 && v <= 1 + 1e-6) best = u;
      }
    }
    return best;
  }
  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az);
    return d < 0.01 || this.ray(ax, az, (bx - ax) / d, (bz - az) / d, d) >= d;
  }

  reachable(x: number, z: number): boolean { return this.reach[this.index(x, z)] === 1; }
  /** ponto alcançável mais próximo, com folga `room` às paredes */
  snap(x: number, z: number, room = 0.9): { x: number; z: number } {
    if (this.reachable(x, z) && this.clearance(x, z) >= room) return { x, z };
    let best = 1e9, o = { x, z };
    for (let r = 1; r < 40 && best > 1e8; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const px = (Math.floor(x / this.u) + i + 0.5) * this.u, pz = (Math.floor(z / this.u) + j + 0.5) * this.u, d = Math.hypot(px - x, pz - z);
      if (d < best && this.reachable(px, pz) && this.clearance(px, pz) >= room) { best = d; o = { x: px, z: pz }; }
    }
    return o;
  }

  /** recalcula as distâncias a pé até ao alvo, num quadrado de 48 células de raio */
  retarget(x: number, z: number): void {
    const { N, R, field, queue } = this;
    this.cx = Math.floor(x / this.u); this.cz = Math.floor(z / this.u);
    field.fill(-1);
    let a = 0, b = 0;
    const put = (i: number, j: number, v: number) => {
      if (i < 0 || j < 0 || i >= N || j >= N || field[j * N + i] >= 0) return;
      const gx = this.cx - R + i - this.x0, gz = this.cz - R + j - this.z0;
      if (v && (gx < 0 || gz < 0 || gx >= this.w || gz >= this.h || this.blocked[gz * this.w + gx])) return;
      field[j * N + i] = v; queue[b++] = j * N + i;
    };
    // o alvo pode estar encostado a uma parede: parte também das células vizinhas livres
    put(R, R, 0);
    while (a < b) {
      const c = queue[a++], i = c % N, j = (c / N) | 0, v = field[c] + 1;
      put(i + 1, j, v); put(i - 1, j, v); put(i, j + 1, v); put(i, j - 1, v);
    }
  }
  /** direção a seguir para chegar ao alvo, ou null se não houver caminho por perto */
  steer(x: number, z: number): [number, number] | null {
    const { N, R, field, u } = this, i = Math.floor(x / u) - this.cx + R, j = Math.floor(z / u) - this.cz + R;
    const at = (p: number, q: number) => (p < 0 || q < 0 || p >= N || q >= N ? -1 : field[q * N + p]);
    let best = at(i, j), o: [number, number] | null = null;
    if (best < 0) best = 1e9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (!a && !b) continue;
      const v = at(i + a, j + b);
      if (v < 0 || v >= best || (a && b && (at(i + a, j) < 0 || at(i, j + b) < 0))) continue;
      best = v; o = [(Math.floor(x / u) + a + 0.5) * u - x, (Math.floor(z / u) + b + 0.5) * u - z];
    }
    if (!o) return null;
    const l = Math.hypot(...o) || 1;
    return [o[0] / l, o[1] / l];
  }
  /** passos de uma célula entre dois pontos de todo o mapa, ou -1 */
  pathLength(ax: number, az: number, bx: number, bz: number): number {
    const D = new Int32Array(this.w * this.h).fill(-1), q = [this.index(ax, az)], end = this.index(bx, bz);
    D[q[0]] = 0;
    for (let k = 0; k < q.length; k++) {
      const i = q[k];
      if (i === end) return D[i];
      for (const n of [i - 1, i + 1, i - this.w, i + this.w]) if (n >= 0 && n < D.length && D[n] < 0 && !this.blocked[n]) { D[n] = D[i] + 1; q.push(n); }
    }
    return -1;
  }
}
