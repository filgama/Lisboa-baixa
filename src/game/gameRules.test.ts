import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MISSION_COORDS,
  PLAYER_SPAWN,
  WEAPON_SPECS,
  applyMedkitHeal,
  applyPlayerDamage,
  applyReload,
  WEAPON_ORDER,
  cycleWeapon,
  computeShotDamage,
  getMissionInfo,
  isPositionWalkable,
  resolveSlideMovement,
} from './gameRules';

test('mission state machine advances cleanly through all 5 objectives to victory', () => {
  const m1 = getMissionInfo({
    hasFuse: false,
    generatorPowered: false,
    hasKeycard: false,
    hasInsulin: false,
    extracted: false,
  });
  assert.equal(m1.stage, 'find_fuse');
  assert.equal(m1.stepNumber, 1);

  const m2 = getMissionInfo({
    hasFuse: true,
    generatorPowered: false,
    hasKeycard: false,
    hasInsulin: false,
    extracted: false,
  });
  assert.equal(m2.stage, 'power_generator');
  assert.equal(m2.stepNumber, 2);

  const m3 = getMissionInfo({
    hasFuse: true,
    generatorPowered: true,
    hasKeycard: false,
    hasInsulin: false,
    extracted: false,
  });
  assert.equal(m3.stage, 'find_keycard');
  assert.equal(m3.stepNumber, 3);

  const m4 = getMissionInfo({
    hasFuse: true,
    generatorPowered: true,
    hasKeycard: true,
    hasInsulin: false,
    extracted: false,
  });
  assert.equal(m4.stage, 'collect_insulin');
  assert.equal(m4.stepNumber, 4);

  const m5 = getMissionInfo({
    hasFuse: true,
    generatorPowered: true,
    hasKeycard: true,
    hasInsulin: true,
    extracted: false,
  });
  assert.equal(m5.stage, 'extract_refuge');
  assert.equal(m5.stepNumber, 5);

  const mDone = getMissionInfo({
    hasFuse: true,
    generatorPowered: true,
    hasKeycard: true,
    hasInsulin: true,
    extracted: true,
  });
  assert.equal(mDone.stage, 'completed');
});

test('all spawn, doorway, and mission coordinates are walkable and pharmacy stays locked until unlocked', () => {
  const r = 0.36;
  assert.equal(isPositionWalkable(PLAYER_SPAWN.x, PLAYER_SPAWN.z, r, [], false), true);
  // West doorway & generator room
  assert.equal(isPositionWalkable(-3.5, -1.1, r, [], false), true);
  assert.equal(isPositionWalkable(MISSION_COORDS.fuse.x, MISSION_COORDS.fuse.z, r, [], false), true);
  // East doorway & infirmary ward
  assert.equal(isPositionWalkable(3.5, -10.4, r, [], false), true);
  assert.equal(isPositionWalkable(MISSION_COORDS.keycard.x, MISSION_COORDS.keycard.z, r, [], false), true);
  // North pharmacy blocked when locked, walkable when unlocked
  assert.equal(isPositionWalkable(0, -22.2, r, [], false), false);
  assert.equal(isPositionWalkable(0, -22.2, r, [], true), true);
  assert.equal(isPositionWalkable(MISSION_COORDS.insulin.x, MISSION_COORDS.insulin.z, r, [], true), true);
  // Wall outside corridor is blocked
  assert.equal(isPositionWalkable(15, 0, r, [], true), false);
});

test('slide movement slides smoothly along obstacles without getting stuck', () => {
  const box = { minX: -1, maxX: 1, minZ: -1, maxZ: 1 };
  const res = resolveSlideMovement(0, 1.4, 0.5, -0.5, 0.35, [box], false);
  assert.equal(res.moved, true);
  assert.ok(res.x > 0.4);
  assert.equal(res.z, 1.4);
});

test('weapon damage, headshots, reload, player death reachability, and medkit healing work accurately', () => {
  const pistolBody = computeShotDamage(WEAPON_SPECS.pistol, 8, false);
  const pistolHead = computeShotDamage(WEAPON_SPECS.pistol, 8, true);
  assert.ok(pistolHead > pistolBody * 1.9);

  const shotgunClose = computeShotDamage(WEAPON_SPECS.shotgun, 3, false);
  const shotgunFar = computeShotDamage(WEAPON_SPECS.shotgun, 13, false);
  assert.ok(shotgunClose > shotgunFar);
  assert.equal(computeShotDamage(WEAPON_SPECS.shotgun, 20, false), 0);

  const reloaded = applyReload('pistol', { mag: 3, reserve: 5 });
  assert.deepEqual(reloaded, { mag: 8, reserve: 0 });

  const deadRes = applyPlayerDamage(25, 30);
  assert.equal(deadRes.hp, 0);
  assert.equal(deadRes.dead, true);

  const healRes = applyMedkitHeal(40, 100, 1);
  assert.equal(healRes.healed, true);
  assert.equal(healRes.hp, 88);
  assert.equal(healRes.medkits, 0);

  const fullHealRes = applyMedkitHeal(100, 100, 2);
  assert.equal(fullHealRes.healed, false);
});

test('new weapons: rifle reaches the length of a street, flames fade, and cycling skips weapons not found yet', () => {
  assert.ok(computeShotDamage(WEAPON_SPECS.rifle, 80, false) >= 100);
  assert.ok(computeShotDamage(WEAPON_SPECS.flamethrower, 1, false) > computeShotDamage(WEAPON_SPECS.flamethrower, 7, false));
  assert.equal(computeShotDamage(WEAPON_SPECS.flamethrower, 8, false), 0);
  assert.deepEqual(WEAPON_ORDER.map((w) => WEAPON_SPECS[w].slot), [1, 2, 3, 4, 5]);
  const owned = new Set(['pistol', 'axe'] as const);
  assert.equal(cycleWeapon('pistol', owned, 1), 'axe');
  assert.equal(cycleWeapon('axe', owned, 1), 'pistol');
  assert.equal(cycleWeapon('pistol', owned, -1), 'axe');
});
