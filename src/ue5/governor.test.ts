import test from 'node:test';
import assert from 'node:assert/strict';
import { Governor, ladder } from './render/governor';

const make = (full = true, cap = 1) => { const l = ladder(full, cap); return new Governor(l.steps, l.start); };
/** placa simulada: `full` ms no degrau de cima; devolve os degraus por onde passou */
function run(g: Governor, seconds: number, full: number, o: { timer?: boolean; cpu?: number; hz?: number } = {}): number[] {
  const path = [g.at], hz = o.hz ?? 60;
  for (let t = 0; t < seconds;) {
    const gpu = full * g.now.cost, work = Math.max(gpu, o.cpu ?? 0), dt = Math.ceil(work / (1000 / hz) - 1e-6) / hz;
    if (g.feed(o.timer === false ? 0 : gpu, dt)) path.push(g.at);
    t += dt;
  }
  return path;
}
test('com folga não mexe na imagem', () => { for (const timer of [true, false]) assert.deepEqual(run(make(), 60, 6, { timer }), [0]); });
test('desce até caber nos 60 e fica lá', () => {
  for (const full of [18, 24, 32]) { const g = make(), path = run(g, 120, full); assert.ok(full * g.now.cost < 1000 / 60, `${full} ms ficou em ${full * g.now.cost}`); assert.ok(path.length < 8, `oscilou: ${path}`); }
});
test('sem relógio da placa também não oscila', () => { const g = make(), path = run(g, 600, 22, { timer: false }); assert.ok(22 * g.now.cost <= 1000 / 60 + 0.01 || g.at > 0); assert.ok(path.length < 16, `oscilou: ${path}`); });
test('volta a subir quando a cena alivia', () => { const g = make(); run(g, 30, 30); assert.ok(g.at > 0); run(g, 60, 8); assert.equal(g.at, 0); });
test('se o atraso não é da placa devolve a qualidade', () => { const g = make(); run(g, 40, 5, { timer: false, cpu: 30 }); assert.equal(g.at, 0); });
test('ecrã a 30 Hz não estraga a imagem', () => { const g = make(); run(g, 40, 5, { timer: false, hz: 30 }); assert.equal(g.at, 0); });
test('as sombras só caem em último caso', () => { const g = make(); run(g, 60, 45); assert.equal(g.now.shadows, true); run(g, 60, 90); assert.equal(g.now.shadows, false); });
test('um lugar novo devolve as sombras', () => { const g = make(); run(g, 90, 90); assert.equal(g.now.shadows, false); assert.equal(g.fresh(), true); assert.equal(g.now.shadows, true); assert.equal(g.fresh(), false); });
test('um arranque aos soluços não tira as sombras', () => { const g = make(); run(g, 4, 60, { timer: false }); assert.equal(g.now.shadows, true); });
test('a 30 Hz não anda a pulsar de minuto a minuto', () => { const g = make(), path = run(g, 1200, 5, { timer: false, hz: 30 }); assert.equal(g.at, 0); assert.ok(path.length <= 13, `mudou ${path.length - 1} vezes: ${path}`); });
test('abaixo de quatro fotogramas por segundo também desce', () => { const g = make(); run(g, 20, 330, { timer: false }); assert.ok(g.at > 0); });
test('um soluço por segundo não impede a descida', () => { const g = make(); for (let i = 0; i < 110; i++) g.feed(0, i % 40 ? 0.025 : 0.3); assert.ok(g.at > 0); });
test('ecrã Retina começa no orçamento e só sobe se a placa puder', () => {
  const a = make(true, 0.79), at = a.at; run(a, 60, 6); assert.equal(a.now.scale, 1); assert.ok(at > 0);
  const b = make(true, 0.79); run(b, 60, 14); assert.ok(b.at > 0); const c = make(true, 0.79); run(c, 200, 6, { timer: false }); assert.equal(c.at, at);
});
test('uma placa que poupa o relógio não perde imagem enquanto cumprir a horas', () => { const g = make(); for (let i = 0; i < 6000; i++) g.feed(15.9, 1 / 60); assert.equal(g.at, 0); });
