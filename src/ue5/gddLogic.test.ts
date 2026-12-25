import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CRAFTING_RECIPES,
  GRID_COLS,
  GRID_ROWS,
  MVP_ZONES,
  canCraftRecipe,
  canPlaceRect,
  computeInventoryStats,
  createInitialInventory,
  executeCraftingRecipe,
  generateGddMarkdown,
  moveInventoryItem,
  rotateInventoryItem,
  sanitizeInventory,
  tryPickupInsulinCooler,
} from './gddLogic';

test('initial 6x4 inventory fits strictly inside bounds without overlapping cells', () => {
  const items = createInitialInventory();
  const occupied = new Set<string>();
  for (const item of items) {
    assert.ok(item.x >= 0 && item.y >= 0);
    assert.ok(item.x + item.w <= GRID_COLS);
    assert.ok(item.y + item.h <= GRID_ROWS);
    for (let dy = 0; dy < item.h; dy++) {
      for (let dx = 0; dx < item.w; dx++) {
        const key = `${item.x + dx},${item.y + dy}`;
        assert.equal(occupied.has(key), false, `overlap at ${key}`);
        occupied.add(key);
      }
    }
  }
});

test('moving an inventory item succeeds on free cells and rejects occupied or out-of-bounds cells', () => {
  const items = createInitialInventory();
  const spray = items.find((i) => i.templateId === 'spray')!;

  const ok = moveInventoryItem(items, spray.id, 5, 2);
  assert.equal(ok.moved, true);
  assert.equal(ok.items.find((i) => i.id === spray.id)?.x, 5);
  assert.equal(ok.items.find((i) => i.id === spray.id)?.y, 2);

  const blocked = moveInventoryItem(items, spray.id, 2, 2);
  assert.equal(blocked.moved, false);

  const oob = moveInventoryItem(items, spray.id, 6, 2);
  assert.equal(oob.moved, false);
});

test('rotating a 1x2 item toggles dimensions when adjacent cells are clear', () => {
  const items = createInitialInventory();
  const spray = items.find((i) => i.templateId === 'spray')!;
  // Rotate spray at (4,2) -> becomes 2x1 spanning (4,2)-(5,2), which is clear!
  const rotated = rotateInventoryItem(items, spray.id);
  assert.equal(rotated.rotated, true);
  const updated = rotated.items.find((i) => i.id === spray.id)!;
  assert.equal(updated.rotated, true);
  assert.equal(canPlaceRect(rotated.items, updated.x, updated.y, 2, 1, updated.id), true);
});

test('crafting Bandagem consumes Alcohol + Rag and frees 1 grid cell', () => {
  const items = createInitialInventory();
  const bandageRecipe = CRAFTING_RECIPES.find((r) => r.id === 'bandage')!;
  assert.equal(canCraftRecipe(items, bandageRecipe), true);

  const beforeStats = computeInventoryStats(items);
  const res = executeCraftingRecipe(items, bandageRecipe);
  assert.equal(res.crafted, true);

  const afterStats = computeInventoryStats(res.items);
  assert.equal(afterStats.usedCells, beforeStats.usedCells - 1);
  assert.equal(res.items.some((i) => i.templateId === 'bandage'), true);
  assert.equal(res.items.some((i) => i.templateId === 'alcohol'), false);
  assert.equal(res.items.some((i) => i.templateId === 'rag'), false);
});

test('Insulin Cooler (2x2) pickup detects initial space shortage and succeeds after moving Spray to column 6', () => {
  const items = createInitialInventory();
  const blocked = tryPickupInsulinCooler(items);
  assert.equal(blocked.pickedUp, false);

  const spray = items.find((i) => i.templateId === 'spray')!;
  const reorganized = moveInventoryItem(items, spray.id, 5, 2).items;
  const ok = tryPickupInsulinCooler(reorganized);
  assert.equal(ok.pickedUp, true);
  assert.equal(computeInventoryStats(ok.items).hasInsulin, true);
});

test('10-minute MVP zones sum to exactly 10 minutes and Markdown export includes all core pillars', () => {
  const totalMin = MVP_ZONES.reduce((sum, z) => sum + z.durationMin, 0);
  assert.equal(totalMin, 10);

  const md = generateGddMarkdown(createInitialInventory());
  assert.match(md, /SILÊNCIO HÚMIDO/);
  assert.match(md, /Tomás/);
  assert.match(md, /Clara/);
  assert.match(md, /Core Loop/);
  assert.match(md, /Direção de Arte, Som 3D/);
  assert.match(md, /Farmácia de Quarentena/);
});

test('sanitizeInventory falls back cleanly on unknown categories, out-of-bounds, or overlapping items', () => {
  const initialCount = createInitialInventory().length;
  const badCategory = sanitizeInventory([
    {
      id: 'x',
      templateId: 'pistol',
      name: 'Bad',
      shortLabel: 'BD',
      category: 'invalid_cat',
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      rotated: false,
      noiseWeight: 1,
      description: '',
    },
  ]);
  assert.equal(badCategory.length, initialCount);

  const outOfBounds = sanitizeInventory([
    {
      id: 'x',
      templateId: 'pistol',
      name: 'OOB',
      shortLabel: 'OB',
      category: 'weapon',
      x: 5,
      y: 0,
      w: 2,
      h: 1,
      rotated: false,
      noiseWeight: 2,
      description: '',
    },
  ]);
  assert.equal(outOfBounds.length, initialCount);

  const overlapping = sanitizeInventory([
    {
      id: 'a',
      templateId: 'a',
      name: 'A',
      shortLabel: 'A',
      category: 'consumable',
      x: 0,
      y: 0,
      w: 2,
      h: 1,
      rotated: false,
      noiseWeight: 1,
      description: '',
    },
    {
      id: 'b',
      templateId: 'b',
      name: 'B',
      shortLabel: 'B',
      category: 'consumable',
      x: 1,
      y: 0,
      w: 1,
      h: 1,
      rotated: false,
      noiseWeight: 1,
      description: '',
    },
  ]);
  assert.equal(overlapping.length, initialCount);

  const valid = sanitizeInventory([
    {
      id: 'a',
      templateId: 'a',
      name: 'A',
      shortLabel: 'A',
      category: 'consumable',
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      rotated: false,
      noiseWeight: 1,
      description: 'ok',
    },
  ]);
  assert.equal(valid.length, 1);
  assert.equal(valid[0].id, 'a');
});
