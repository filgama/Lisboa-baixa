import test from 'node:test';
import assert from 'node:assert/strict';
import { CityNav, type Seg } from './cityNav';

const room: Seg[] = [[0, 0, 40, 0], [40, 0, 40, 40], [40, 40, 0, 40], [0, 40, 0, 0], [20, 0, 20, 30], [30.2, 30.3, 34.1, 26.4], [34.1, 26.4, 37, 30], [37, 30, 30.2, 30.3]];
const nav = () => new CityNav(room, { x: 5, z: 5 });

test('walls stop walkers and let them slide, even diagonally or at high speed', () => {
  const n = nav();
  const a = n.slide(18, 10, 5, 2, 0.4);
  assert.ok(a.x <= 19.61, `x=${a.x}`);
  assert.ok(a.z > 11.5, `z=${a.z}`);
  assert.ok(n.slide(1, 1, -30, -30, 0.4).x > 0);
});

test('line of sight and shots are blocked by walls, not by open ground', () => {
  const n = nav();
  assert.equal(n.clear(5, 5, 35, 5), false);
  assert.equal(n.clear(5, 5, 5, 35), true);
  assert.ok(Math.abs(n.ray(5, 5, 1, 0, 90) - 15) < 1e-6);
});

test('enclosed blocks are unreachable and points inside them snap to the street', () => {
  const n = nav();
  assert.equal(n.reachable(33.5, 28.8), false);
  const p = n.snap(33.5, 28.8);
  assert.ok(n.reachable(p.x, p.z) && n.clearance(p.x, p.z) >= 0.9);
});

test('a chaser goes round the wall and reaches the player', () => {
  const n = nav();
  const player = { x: 30, z: 5 };
  n.retarget(player.x, player.z);
  let x = 10, z = 5, steps = 0;
  while (Math.hypot(x - player.x, z - player.z) > 1.5 && steps++ < 2000) {
    const d = n.clear(x, z, player.x, player.z) ? null : n.steer(x, z);
    const l = Math.hypot(player.x - x, player.z - z), dx = d ? d[0] : (player.x - x) / l, dz = d ? d[1] : (player.z - z) / l;
    ({ x, z } = n.slide(x, z, dx * 0.1, dz * 0.1, 0.4));
  }
  assert.ok(steps < 1200, `steps=${steps}`);
  assert.ok(n.pathLength(10, 5, 30, 5) > 60);
});
