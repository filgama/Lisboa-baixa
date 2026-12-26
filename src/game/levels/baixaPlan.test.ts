import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Seg } from '../cityNav';
import { HORDE, LOOT, SPAWN, WAVE, planBaixa } from './baixaPlan';

const data = JSON.parse(readFileSync(new URL('../../../public/baixa.json', import.meta.url), 'utf8'));
const walls: Seg[] = data.buildings.flatMap((b: { p: number[] }) => b.p.reduce<Seg[]>((a, _, i, p) => (i % 2 ? a : [...a, [p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]] as Seg]), []));
const { nav, spots, pecas } = planBaixa(data, walls, []);

test('every mission place can be walked to from the start', () => {
  assert.ok(nav.reachable(SPAWN.x, SPAWN.z));
  for (const [k, s] of Object.entries(spots)) assert.ok(nav.reachable(s.x, s.z), k);
});

test('loot, enemies and the final wave land on streets the player can reach', () => {
  const at = [...LOOT.map((l) => [l[3], l[4], l[0]] as const), ...HORDE.concat(WAVE).map((h) => [h[1], h[2], h[0]] as const)];
  for (const [x, z, name] of at) {
    const p = nav.snap(x, z, 0.8);
    assert.ok(nav.reachable(p.x, p.z), name);
    assert.ok(Math.hypot(p.x - x, p.z - z) < 14, `${name} moved too far`);
  }
});

test('street objects never close a passage or cover a mission place', () => {
  assert.ok(pecas.scenes.length > 60, `${pecas.scenes.length} recantos`);
  assert.ok(pecas.scenes.some((s) => s.kind === 'triagem'), 'triagem junto à farmácia');
  for (const s of pecas.scenes) assert.ok(nav.reachable(s.x + Math.sin(s.ry) * (s.d + 1.3), s.z + Math.cos(s.ry) * (s.d + 1.3)), `${s.kind} em ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`);
  for (const [k, s] of Object.entries(spots)) assert.ok(nav.clearance(s.x, s.z) > 0.6, k);
});
