/** Percorre a história inteira sem ecrã: anda com as colisões verdadeiras até ao corte de cada parte. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CHAPTERS, WADE, newSave, wade, type StorySave } from './core';
import { PLACES } from './places';
import type { Foe, Host, Place } from './place';

const data = JSON.parse(readFileSync(new URL('../../public/baixa.json', import.meta.url), 'utf8'));
const DT = 0.05;

function run(chapter: number, part: number, save: StorySave, prefer?: string) {
  const player = new THREE.Vector3(), foes: Array<Foe & { age: number }> = [];
  let hp = 100, aim = 0, weapon = 'pistol';
  const given: string[] = [];
  const host: Host = {
    player, foes: () => foes, alert() {}, yaw: () => aim, aiming: () => false, weapon: () => weapon as never,
    spawn(_id, archetype, x, z) { const f = { x, z, y: place.height(x, z), yaw: 0, hp: 100, maxHp: 100, speed: 1, damage: 1, state: 'walk', dead: false, alerted: true, archetype, age: 0 }; foes.push(f); return f; },
    put(x, z, yaw) { player.set(x, place.height(x, z), z); if (yaw !== undefined) aim = yaw; }, turn(y) { aim = y; }, hurt(n) { hp -= n; }, shake() {}, give(w) { given.push(w); weapon = w; }, arm() {}, lantern: () => true, burn() {}, sparks() {}, rig: () => null, mine: () => null, shot: () => 0,
  };
  const spawnPickup = () => () => {};
  const place: Place = PLACES[CHAPTERS[chapter].parts[part].place]({ renderer: null, textures: null, data, soft: true, save, host, chapter, part, persist() {}, spawnPickup, beacon: () => new THREE.Group() }).finish();
  player.set(place.spawn.x, place.height(place.spawn.x, place.spawn.z), place.spawn.z);
  assert.ok(place.nav.reachable(place.spawn.x, place.spawn.z), 'o início tem de ser acessível');
  place.begin();
  const camera = { position: new THREE.Vector3() }, view = { player, camera, playing: true } as never;
  let t = 0, field = 0, deepest = 0;
  const said: string[] = [], goals: string[] = [];
  while (!place.done && t < 420) {
    t += DT;
    place.update(DT, t, view);
    if (place.subtitle && said[said.length - 1] !== place.subtitle.text) said.push(place.subtitle.text);
    if (place.goalText && goals[goals.length - 1] !== place.goalText) goals.push(place.goalText);
    for (const f of foes) { f.age += DT; if (f.script && !f.dead) f.script(f, DT); if (f.age > (f.maxHp > 0 && f.script ? 5 : 2.5)) { f.dead = true; f.hp = 0; } }
    if (place.locked) continue;
    const g = place.choice && prefer === 'Aceitar' ? { x: -1.6, z: -25.6 } : place.goalSpot, near = place.prompt();
    if (near && (!prefer || !place.choice || near.includes(prefer)) && !near.includes('Mudar')) { place.interact(); continue; }
    if (!g) continue;
    if ((field -= DT) <= 0) { field = 0.3; place.nav.retarget(g.x, g.z); }
    const d = Math.hypot(g.x - player.x, g.z - player.z);
    if (d < 0.15) continue;
    const dir = d < 1.4 ? [(g.x - player.x) / d, (g.z - player.z) / d] : place.nav.steer(player.x, player.z) ?? [(g.x - player.x) / d, (g.z - player.z) / d], depth = place.depth(player.x, player.z), v = 4.6 * WADE[wade(depth)].speed * DT;
    deepest = Math.max(deepest, depth);
    const s = place.slide(player.x, player.z, dir[0] * v, dir[1] * v, 0.34);
    player.set(s.x, place.height(s.x, s.z), s.z);
  }
  const cut = place.done;
  place.dispose();
  return { cut, t, hp, given, said, goals, deepest, at: [player.x.toFixed(1), player.z.toFixed(1)] };
}

const save = newSave();
for (const [c, ch] of CHAPTERS.entries()) for (const [p, part] of ch.parts.entries()) {
  test(`capítulo ${ch.n}, ${part.place}: joga-se do início ao corte`, () => {
    const r = run(c, p, save, 'válvula');
    assert.ok(r.cut, `preso em ${r.at} com o objetivo "${r.goals[r.goals.length - 1]}"`);
    assert.ok(r.hp > 0, 'o percurso não pode matar quem não erra');
    if (process.env.VER) console.log(part.place, r.cut, `${r.t.toFixed(0)} s`, 'vida', r.hp, 'fundo', r.deepest.toFixed(2), r.given.join());
    if (part.place === 'estacaria') assert.deepEqual(Object.keys(save.doors).sort(), ['chiado', 'cofres', 'servico']);
    if (part.place === 'nave') assert.equal(save.ending, 'tomas');
  });
}
test('a outra escolha leva ao outro final, com Tomás a descer', () => {
  const s = newSave();
  run(11, 0, s, 'Aceitar');
  assert.equal(s.ending, 'ines');
  assert.ok(run(11, 1, s).cut);
});
test('nenhuma legenda antes dos cofres revela que as linhas são a mesma noite', () => {
  const s = newSave();
  for (const c of [3, 7]) { const r = run(c, 0, s); assert.ok(r.said.length > 1); assert.ok(!r.said.some((x) => /anos|Tomás/.test(x)), r.said.join(' | ')); }
});
test('o ecrã de título abre sem paredes nenhumas', async () => {
  const { Titulo } = await import('./places/titulo');
  const s = newSave(), host = { player: new THREE.Vector3(), foes: () => [] } as unknown as Host;
  assert.ok(new Titulo({ renderer: null, textures: null, data, soft: true, save: s, host, chapter: 0, part: 0, persist() {}, spawnPickup: () => () => {}, beacon: () => new THREE.Group() }).finish().nav);
});
test('entra-se nas quatro lojas da Rua do Ouro e o caminho continua livre', () => {
  const s = newSave(), player = new THREE.Vector3(), got: Array<[number, number]> = [];
  const host = { player, foes: () => [], arm() {}, shake() {}, turn() {}, hurt() {}, spawn() { return {}; } } as unknown as Host;
  const p = PLACES.rua({ renderer: null, textures: null, data, soft: true, save: s, host, chapter: 10, part: 0, persist() {}, spawnPickup: () => (_id: string, _k: string, _l: string, x: number, z: number) => { got.push([x, z]); }, beacon: () => new THREE.Group() } as never).finish();
  player.set(p.spawn.x, 0, p.spawn.z);
  p.begin();
  const view = { player, camera: { position: new THREE.Vector3() }, playing: true } as never;
  for (let t = 0; t < 8 && got.length < 4; t += 0.05) p.update(0.05, t, view);
  assert.equal(got.length, 4);
  for (const [x, z] of got) { assert.ok(p.indoors(x, z)); assert.ok(p.nav.reachable(x, z), `loja em ${x.toFixed(1)}, ${z.toFixed(1)}`); }
});
