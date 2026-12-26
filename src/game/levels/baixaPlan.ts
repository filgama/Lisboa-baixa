/** Lugares, colisões e inimigos da Baixa. Sem WebGL nem imagens, para se poder testar. */
import { placeVehicles } from '../../baixa/decay.js';
import type { createPickupSpawner } from '../../ue5/sandbox/pickups';
import type { EnemyArchetype } from '../gameRules';
import { CityNav, type Seg } from '../cityNav';
import { planPecas } from './baixaPecas';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type BaixaData = any;

/** limites da quarentena */
export const BOUNDS = { x0: -270, x1: 175, z0: -392, z1: 520 };
export const SPAWN = { x: -141, z: -232, yaw: 0.297 };
export const TRAM = [-20, 155];

const nearestOnSeg = (s: Seg, x: number, z: number): [number, number, number] => {
  const dx = s[2] - s[0], dz = s[3] - s[1], l = dx * dx + dz * dz || 1e-9, t = Math.min(0.9, Math.max(0.1, ((x - s[0]) * dx + (z - s[1]) * dz) / l));
  const px = s[0] + dx * t, pz = s[1] + dz * t;
  return [px, pz, Math.hypot(px - x, pz - z)];
};
export interface WallSpot { wx: number; wz: number; x: number; z: number; ry: number }
/** ponto de parede acessível mais perto de (x, z), com a frente virada à rua */
export function wallSpot(nav: CityNav, walls: readonly Seg[], x: number, z: number): WallSpot {
  let best = 1e9, out: WallSpot = { wx: x, wz: z, x, z, ry: 0 };
  for (const s of walls) {
    const l = Math.hypot(s[2] - s[0], s[3] - s[1]);
    if (l < 2.4) continue;
    const [px, pz, d] = nearestOnSeg(s, x, z);
    if (d >= best) continue;
    for (const k of [1, -1]) {
      const nx = (-(s[3] - s[1]) / l) * k, nz = ((s[2] - s[0]) / l) * k;
      if (nav.reachable(px + nx * 1.5, pz + nz * 1.5) && nav.ray(px + nx * 0.05, pz + nz * 0.05, nx, nz, 1.5) >= 1.5) { best = d; out = { wx: px + nx * 0.06, wz: pz + nz * 0.06, x: px + nx * 1.5, z: pz + nz * 1.5, ry: Math.atan2(nx, nz) }; }
    }
  }
  return out;
}

/** recorta um segmento a um retângulo */
function clip(s: Seg, x0: number, z0: number, x1: number, z1: number): Seg | null {
  const dx = s[2] - s[0], dz = s[3] - s[1];
  let a = 0, b = 1;
  for (const [p, q] of [[-dx, s[0] - x0], [dx, x1 - s[0]], [-dz, s[1] - z0], [dz, z1 - s[1]]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) a = Math.max(a, t); else b = Math.min(b, t);
  }
  return a < b ? [s[0] + dx * a, s[1] + dz * a, s[0] + dx * b, s[1] + dz * b] : null;
}

/** colisões e lugares da missão: não depende de WebGL, para se poder testar */
export function planBaixa(data: BaixaData, colliders: readonly Seg[], tram: readonly Seg[], walls: readonly Seg[] = colliders, H: (x: number, z: number) => number = () => 0) {
  const land: Seg[] = [];
  for (let i = 0; i < data.land.length; i += 2) land.push([data.land[i], data.land[i + 1], data.land[(i + 2) % data.land.length], data.land[(i + 3) % data.land.length]]);
  const { x0, x1, z0, z1 } = BOUNDS, limit: Seg[] = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
  const cut = [...[...colliders, ...land, ...tram].map((q) => clip(q, x0 - 6, z0 - 6, x1 + 6, z1 + 6)).filter((q): q is Seg => !!q), ...limit];
  const base = new CityNav(cut, SPAWN);
  const panel = wallSpot(base, walls, -196, -128), pharmacy = wallSpot(base, walls, -129.1, 33.7);
  const fuse = base.snap(-62, -282, 1.4), exit = base.snap(83, 492, 1.2);
  const keycard = base.snap(TRAM[0] + 1, TRAM[1] - 3.4, 0.7);
  const spots = { fuse, panel: { x: panel.x, z: panel.z }, keycard, pharmacy: { x: pharmacy.x, z: pharmacy.z }, exit };
  const placed = placeVehicles(data, (x: number, z: number) => base.clearance(x, z), [...Object.values(spots), SPAWN]);
  const full = [...cut, ...(placed.segs as Seg[])], first = new CityNav(full, SPAWN);
  const avoid = [...Object.values(spots), SPAWN, { x: panel.wx, z: panel.wz }, { x: pharmacy.wx, z: pharmacy.wz }, ...LOOT.map(([, , , x, z]) => ({ x, z }))];
  const vehicles = placed.vehicles as Array<{ x: number; z: number; a: number; kind: string; L: number; W: number }>;
  const pecas = planPecas(first, walls, H, { avoid, vehicles, triagem: { x: pharmacy.wx, z: pharmacy.wz, ry: pharmacy.ry } });
  const nav = new CityNav([...full, ...pecas.segs], SPAWN);
  return { nav, spots, panel, pharmacy, vehicles, pecas };
}

export const LOOT: Array<[string, Parameters<ReturnType<typeof createPickupSpawner>>[1], string, number, number]> = [
  ['w_shotgun', 'weapon_shotgun', 'Caçadeira Bruiser', -92, -262],
  ['w_rifle', 'weapon_rifle', 'Rifle Hunter-06', -172, -140],
  ['w_flame', 'weapon_flamethrower', 'Lança-chamas Incinerator', 18, 268],
  ['p1', 'ammo_pistol', 'Munição 9mm (+10)', -118, -240], ['p2', 'ammo_pistol', 'Munição 9mm (+10)', -110, -128], ['p3', 'ammo_pistol', 'Munição 9mm (+10)', -58, 30], ['p4', 'ammo_pistol', 'Munição 9mm (+10)', -30, 128], ['p5', 'ammo_pistol', 'Munição 9mm (+10)', 60, 372],
  ['s1', 'ammo_shotgun', 'Cartuchos (+4)', -70, -262], ['s2', 'ammo_shotgun', 'Cartuchos (+4)', -92, -70], ['s3', 'ammo_shotgun', 'Cartuchos (+4)', -118, 52], ['s4', 'ammo_shotgun', 'Cartuchos (+4)', 2, 212], ['s5', 'ammo_shotgun', 'Cartuchos (+4)', 22, 352],
  ['r1', 'ammo_rifle', 'Balas .30 (+5)', -76, -10], ['r2', 'ammo_rifle', 'Balas .30 (+5)', -8, 180], ['r3', 'ammo_rifle', 'Balas .30 (+5)', 78, 402],
  ['f1', 'ammo_fuel', 'Combustível (+60)', 30, 318], ['f2', 'ammo_fuel', 'Combustível (+60)', 96, 356], ['f3', 'ammo_fuel', 'Combustível (+60)', 10, 398],
  ['m1', 'medkit', 'Kit Médico (+1)', -52, -296], ['m2', 'medkit', 'Kit Médico (+1)', -182, -118], ['m3', 'medkit', 'Kit Médico (+1)', -44, 78], ['m4', 'medkit', 'Kit Médico (+1)', -134, 60], ['m5', 'medkit', 'Kit Médico (+1)', 4, 242], ['m6', 'medkit', 'Kit Médico (+1)', 68, 330], ['m7', 'medkit', 'Kit Médico (+1)', 50, 430],
];
export const HORDE: Array<[EnemyArchetype, number, number]> = [
  ['runner', -118, -258], ['clicker', -84, -284], ['runner', -58, -268], ['spitter', -46, -300],
  ['runner', -122, -168], ['runner', -150, -146], ['clicker', -186, -142],
  ['brute', -86, -40], ['runner', -70, 6], ['spitter', -40, 86],
  ['clicker', -32, 146], ['runner', -2, 160], ['runner', -52, 170],
  ['spitter', -124, 60], ['runner', -132, 14], ['brute', -120, 92],
  ['clicker', 2, 224], ['runner', 10, 252],
];
export const WAVE: Array<[EnemyArchetype, number, number]> = [['runner', -118, 90], ['runner', -96, 66], ['clicker', -60, 118], ['spitter', 30, 330], ['runner', 48, 352], ['runner', 20, 376], ['brute', 74, 380]];
