import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controls, setControls, shape } from './controls.ts';

test('zona morta do comando não deixa a vista a andar sozinha', () => {
  assert.deepEqual(shape(0.1, -0.1), [0, 0]);
  const [x, y] = shape(1, 0); assert.ok(Math.abs(x - 1) < 1e-9 && y === 0);
  const [s] = shape(0.5, 0), [t] = shape(0.8, 0); assert.ok(s > 0 && s < 0.5 && t > s);
});
test('sem localStorage as preferências ficam em memória', () => {
  setControls({ sens: 1.4, invertY: true }); assert.equal(controls.sens, 1.4); assert.equal(controls.invertY, true); setControls({ sens: 1, invertY: false });
});
