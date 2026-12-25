import test from 'node:test';
import assert from 'node:assert/strict';
import { baixaMission } from './baixaMission';

const at = { fuse: { x: 1, z: 0 }, panel: { x: 2, z: 0 }, keycard: { x: 3, z: 0 }, pharmacy: { x: 4, z: 0 }, exit: { x: 5, z: 0 } };
const none = { hasFuse: false, generatorPowered: false, hasKeycard: false, hasInsulin: false, extracted: false };

test('the Baixa mission walks the player from the fuse to the boat', () => {
  const f = { ...none };
  const seen = [baixaMission(f, at, null).targetX];
  for (const k of ['hasFuse', 'generatorPowered', 'hasKeycard', 'hasInsulin'] as const) { f[k] = true; seen.push(baixaMission(f, at, null).targetX); }
  assert.deepEqual(seen, [1, 2, 3, 4, 5]);
  f.extracted = true;
  assert.equal(baixaMission(f, at, null).stage, 'completed');
});

test('while the Chimera lives it is the objective, and only at the end', () => {
  const boss = { x: 9, z: 9 };
  assert.equal(baixaMission(none, at, boss).stage, 'find_fuse');
  const m = baixaMission({ ...none, hasFuse: true, generatorPowered: true, hasKeycard: true, hasInsulin: true }, at, boss);
  assert.deepEqual([m.targetX, m.targetZ, m.stage], [9, 9, 'extract_refuge']);
});
