import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LightSlots } from './render/luzes';
import { Pace } from './render/cadencia';

const lit = (s: THREE.Scene) => { let n = 0; const cam = new THREE.PerspectiveCamera(); s.traverseVisible((o) => { if ((o as THREE.PointLight).isPointLight && o.layers.test(cam.layers)) n++; }); return n; };
const lamp = (x: number, power = 10) => { const l = new THREE.PointLight('#fff', power, 12); l.position.x = x; l.updateMatrixWorld(); return l; };
test('o número de luzes nunca muda, acendam-se ou apaguem-se', () => {
  const s = new THREE.Scene(), q = new LightSlots(4), eye = new THREE.Vector3(), L = [1, 2, 3, 4, 5, 6].map((x) => lamp(x)); s.add(...L);
  q.settle(s, eye); assert.equal(lit(s), 4);
  L.slice(0, 5).forEach((l) => { l.visible = false; }); q.settle(s, eye); assert.equal(lit(s), 4);
  L.forEach((l) => l.removeFromParent()); q.settle(s, eye); assert.equal(lit(s), 4);
});
test('ficam as lâmpadas que mais alumiam o jogador', () => {
  const s = new THREE.Scene(), q = new LightSlots(2), far = lamp(30), near = lamp(1), mid = lamp(3), dead = lamp(0, 0); s.add(dead, far, near, mid);
  q.settle(s, new THREE.Vector3()); assert.deepEqual([near, mid, far, dead].map((l) => l.layers.isEnabled(0)), [true, true, false, false]);
  dead.intensity = 40; q.settle(s, new THREE.Vector3()); assert.equal(dead.layers.isEnabled(0), true);
});
test('a 60 certos não mexe; a 45 passa a 30 e mais tarde volta a tentar', () => {
  const a = new Pace(); for (let i = 0; i < 5000; i++) a.feed(1 / 60); assert.equal(a.half, false);
  const b = new Pace(); for (let i = 0; i < 600; i++) b.feed(i % 3 ? 1 / 60 : 1 / 30); assert.equal(b.half, true);
  assert.ok(b.early(1 / 60) && !b.early(1 / 30)); let freed = false; for (let i = 0; i < 1500; i++) freed ||= b.feed(1 / 30) && !b.half; assert.ok(freed);
});
