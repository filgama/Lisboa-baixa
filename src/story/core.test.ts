import assert from 'node:assert/strict';
import test from 'node:test';
import { BREACH, CHAPTERS, HIGH, after, clockHands, clockText, loadSave, locked, minutes, newSave, streetWater, tide, wade, writeSave } from './core';

test('a maré segue a tabela do plano', () => {
  for (const [h, y] of [['22:17', 0], ['00:17', 1.9], ['01:17', 3.8], ['02:17', 5.7], ['03:17', 7.1], ['03:47', 7.5], ['04:17', 7.6]] as const) assert.ok(Math.abs(tide(minutes(h)) - y) < 0.06, `${h} ${tide(minutes(h))}`);
  assert.equal(tide(999), HIGH);
});
test('o rio só entra na rua depois das 03:47', () => {
  assert.ok(streetWater(BREACH - 1) < 0);
  assert.ok(streetWater(BREACH) > 7);
});
test('horas e ponteiros', () => {
  assert.equal(minutes('04:17'), 360);
  assert.equal(clockText(360), '04:17');
  assert.equal(clockText(minutes('23:40')), '23:40');
  const h = clockHands(minutes('03:00'));
  assert.ok(Math.abs(h.hour - Math.PI / 2) < 1e-9 && h.minute < 1e-9);
});
test('doze capítulos encadeados, e cada linha anda para a frente', () => {
  assert.equal(CHAPTERS.length, 12);
  let at: [number, number] | null = [0, 0], n = 0;
  while (at) { n++; at = after(...at); }
  assert.equal(n, CHAPTERS.reduce((a, c) => a + c.parts.length, 0));
  // Tomás e Inês nunca andam para trás na sua própria noite, tirando os regressos ao elevador
  for (const who of ['tomas', 'ines']) {
    const m = CHAPTERS.flatMap((c) => c.parts).filter((p) => p.hero === who && !p.place.startsWith('elevador')).map((p) => minutes(p.hour));
    assert.deepEqual(m, [...m].sort((a, b) => a - b), who);
  }
  assert.ok(minutes('03:43') - minutes('03:41') === 2, 'a solda arrefece em dois minutos');
});
test('a água muda o que se pode fazer', () => {
  assert.deepEqual([0, 0.1, 0.4, 1, 1.5].map(wade), ['seco', 'tornozelo', 'joelho', 'cintura', 'nado']);
});
test('uma porta trancada por Inês continua fechada depois de recarregar', () => {
  const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  const s = newSave();
  assert.equal(locked(loadSave(store), 'servico'), false);
  s.chapter = 8; s.doors.servico = 'seta';
  writeSave(store, s);
  const back = loadSave(store);
  assert.equal(locked(back, 'servico'), true);
  assert.equal(back.doors.servico, 'seta');
  assert.equal(back.chapter, 8);
});
test('gravação estragada volta ao início', () => {
  for (const raw of ['{', '{"v":9}', '{"v":1,"chapter":44,"part":3}']) {
    const s = loadSave({ getItem: () => raw, setItem: () => {} });
    assert.equal(s.chapter, 0);
    assert.equal(s.part, 0);
  }
});
