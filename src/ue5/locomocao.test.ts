/**
 * Locomoção: estes testes falham se um pé deslizar, uma junta der um esticão, um ciclo não fechar ou uma pose sair dos limites do corpo.
 * Medem o esqueleto verdadeiro do sobrevivente, com o mesmo código que o jogo corre.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { CENAS, poseDe, type Corpo } from './anim/cenas';
import { CorpoAnimado, type PoseCorpo } from './anim/corpo';
import { limites } from './anim/limites';
import { MARCHA, marcha, passada } from './anim/marcha';
import { LIMIAR, mede, rubrica, type Medido, type Relatorio } from './anim/telemetria';
import { B, makeSkeleton, type Joints } from './creatures/biped';
import { readModel } from './models/format';

const molde = readModel<{ J: Joints; fistL: number[]; fistR: number[] }>('x,' + readFileSync(new URL('../assets/models/survivor_leve.bin', import.meta.url)).toString('base64')).meta;
function boneco(extra: Partial<PoseCorpo> = {}): Medido {
  const { bones } = makeSkeleton(molde.J), root = new THREE.Group(); root.add(bones[0]);
  const c = new CorpoAnimado(root, bones, molde.J, molde.fistL as never, molde.fistR as never);
  return { root, bones, J: molde.J, fase: () => c.fase, pose: (b: Corpo, dt: number) => c.pose(poseDe(b, extra), dt) };
}
const cm = (v: number) => `${(v * 100).toFixed(1)} cm`, onde = (p: { t: number; junta: string }) => `${p.junta} aos ${p.t.toFixed(2)} s`;

function verifica(r: Relatorio): void {
  assert.ok(r.quadros > 60, 'a cena correu');
  assert.ok(r.deslize.valor <= LIMIAR.deslize, `pé a deslizar ${cm(r.deslize.valor)}: ${onde(r.deslize)}`);
  assert.ok(r.velPe.valor <= LIMIAR.velocidade, `pé pousado a ${r.velPe.valor.toFixed(2)} m/s: ${onde(r.velPe)}`);
  assert.ok(r.enterra.valor <= LIMIAR.enterra, `sola enterrada ${cm(r.enterra.valor)}: ${onde(r.enterra)}`);
  assert.ok(r.salto.valor <= LIMIAR.salto, `esticão de ${r.salto.valor.toFixed(1)} rad/s num fotograma: ${onde(r.salto)}`);
  assert.ok(r.angular.valor <= LIMIAR.angular, `junta a ${r.angular.valor.toFixed(1)} rad/s: ${onde(r.angular)}`);
  assert.equal(r.limites.fora, 0, `fora dos limites: ${onde(r.limites.pior)}`);
  if (r.laco) {
    assert.ok(r.laco.pos <= LIMIAR.lacoPos, `o ciclo não fecha: ${cm(r.laco.pos)} no ${r.laco.junta}`);
    assert.ok(r.laco.vel <= LIMIAR.lacoVel, `o ciclo fecha com um salto de ${r.laco.vel.toFixed(2)} m/s`);
  }
}
for (const cena of CENAS) test(`locomoção: ${cena.nome}`, () => verifica(mede(boneco(), cena)));
for (const id of ['andar', 'correr', 'travar']) test(`locomoção de mãos vazias: ${id}`, () => verifica(mede(boneco({ inspect: true, flashlight: false }), CENAS.find((c) => c.id === id)!)));

// num telemóvel lento e num ecrã de 120 Hz o pé apoiado também não pode fugir
for (const fps of [30, 120]) test(`locomoção a ${fps} imagens por segundo`, () => {
  for (const id of ['andar', 'apressado', 'trote', 'correr', 'agachado', 'recuar', 'arrancar', 'travar', 'saltar', 'saltarcorrer', 'escada', 'apanhar']) {
    const r = mede(boneco(), CENAS.find((c) => c.id === id)!, fps);
    assert.ok(r.deslize.valor <= 0.015, `${id}: pé a deslizar ${cm(r.deslize.valor)}: ${onde(r.deslize)}`);
    assert.ok(r.salto.valor <= LIMIAR.salto, `${id}: esticão de ${r.salto.valor.toFixed(1)} rad/s: ${onde(r.salto)}`);
  }
});

test('locomoção: a passada medida é a da tabela', () => {
  for (const id of ['andar', 'apressado', 'trote', 'correr']) {
    const m = mede(boneco(), CENAS.find((c) => c.id === id)!).marcha!;
    assert.ok(Math.abs(m.cadencia - m.pedida.cadencia) < 3, `${id}: ${m.cadencia.toFixed(0)} passos/min, pedidos ${m.pedida.cadencia.toFixed(0)}`);
    assert.ok(Math.abs(m.apoio - m.pedida.apoio) < 0.09, `${id}: apoio ${m.apoio.toFixed(2)}, pedido ${m.pedida.apoio.toFixed(2)}`);
  }
});
test('locomoção: bacia e tronco rodam em sentidos opostos e a cabeça fica quieta', () => {
  for (const id of ['andar', 'trote', 'correr']) {
    const { corpo } = mede(boneco(), CENAS.find((c) => c.id === id)!);
    assert.ok(corpo.oposicao < -0.8, `${id}: correlação ${corpo.oposicao.toFixed(2)}`);
    assert.ok(corpo.cabeca < 0.04, `${id}: cabeça abana ${corpo.cabeca.toFixed(3)} rad`);
  }
});
test('locomoção: a tabela cresce com a velocidade e faz sentido', () => {
  for (let i = 1; i < MARCHA.length; i++) {
    assert.ok(MARCHA[i].cadencia > MARCHA[i - 1].cadencia && MARCHA[i].apoio < MARCHA[i - 1].apoio && passada(MARCHA[i]) > passada(MARCHA[i - 1]));
  }
  assert.ok(marcha(1.4).apoio > 0.5 && marcha(5).apoio < 0.5, 'andar tem duplo apoio, correr tem voo');
});

// --- os detetores têm de apanhar o que procuram
const reta = CENAS.find((c) => c.id === 'andar')!;
const estraga = (f: (m: Medido, n: number) => void): Relatorio => { const m = boneco(), pose = m.pose; let n = 0; return mede({ ...m, pose: (c, dt) => { pose(c, dt); f(m, n++); } }, reta); };
test('detetores: pé a deslizar', () => { assert.ok(estraga((m) => { m.root.position.z *= 0.9; }).deslize.valor > LIMIAR.deslize); });
test('detetores: esticão numa junta', () => { assert.ok(estraga((m, n) => { if (n === 150) m.bones[B.foreL].rotateX(-0.4); }).salto.valor > LIMIAR.salto); });
test('detetores: ciclo que não fecha', () => { assert.ok(estraga((m, n) => { m.bones[B.chest].rotateY(n * 0.002); }).laco!.pos > LIMIAR.lacoPos); });
test('detetores: joelho ao contrário', () => { assert.ok(estraga((m) => { m.bones[B.shinL].rotation.set(-0.6, 0, 0); }).limites.fora > 0); });
test('limites: qualquer pose recortada fica dentro', () => {
  const { bones } = makeSkeleton(molde.J); let x = 7; const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  for (let n = 0; n < 300; n++) {
    for (const b of bones) b.rotation.set(rnd() * 1.4, rnd() * 1.4, rnd() * 1.4);
    limites(bones, molde.J, true); limites(bones, molde.J, true);
    limites(bones, molde.J, false, (j, r) => assert.ok(r < 0.02, `${j} ainda ${r.toFixed(3)} rad fora`));
  }
});
test('rubrica: a parte automática vale pelo menos 58 em 60', () => { const r = rubrica(CENAS.map((c) => mede(boneco(), c))); assert.ok(r.total >= 58, JSON.stringify(r)); });
