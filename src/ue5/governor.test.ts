import test from 'node:test';
import assert from 'node:assert/strict';
import { Governor, ladder } from './render/governor';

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
test('com folga não mexe na imagem', () => { for (const timer of [true, false]) assert.deepEqual(run(new Governor(ladder(true)), 60, 6, { timer }), [0]); });
test('desce até caber nos 60 e fica lá', () => {
  for (const full of [18, 24, 32]) { const g = new Governor(ladder(true)), path = run(g, 120, full); assert.ok(full * g.now.cost < 1000 / 60, `${full} ms ficou em ${full * g.now.cost}`); assert.ok(path.length < 8, `oscilou: ${path}`); }
});
test('sem relógio da placa também não oscila', () => { const g = new Governor(ladder(true)), path = run(g, 600, 22, { timer: false }); assert.ok(22 * g.now.cost <= 1000 / 60 + 0.01 || g.at > 0); assert.ok(path.length < 16, `oscilou: ${path}`); });
test('volta a subir quando a cena alivia', () => { const g = new Governor(ladder(true)); run(g, 30, 30); assert.ok(g.at > 0); run(g, 60, 8); assert.equal(g.at, 0); });
test('se o atraso não é da placa devolve a qualidade', () => { const g = new Governor(ladder(true)); run(g, 40, 5, { timer: false, cpu: 30 }); assert.equal(g.at, 0); });
test('ecrã a 30 Hz não estraga a imagem', () => { const g = new Governor(ladder(true)); run(g, 40, 5, { timer: false, hz: 30 }); assert.equal(g.at, 0); });
test('as sombras só caem em último caso', () => { const g = new Governor(ladder(true)); run(g, 60, 45); assert.equal(g.now.shadows, true); run(g, 60, 90); assert.equal(g.now.shadows, false); });
test('um lugar novo devolve as sombras', () => { const g = new Governor(ladder(true)); run(g, 90, 90); assert.equal(g.now.shadows, false); assert.equal(g.fresh(), true); assert.equal(g.now.shadows, true); assert.equal(g.fresh(), false); });
test('um arranque aos soluços não tira as sombras', () => { const g = new Governor(ladder(true)); run(g, 4, 60, { timer: false }); assert.equal(g.now.shadows, true); });
