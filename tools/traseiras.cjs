// Marca com o tipo 3 as paredes de trás (tipo 1) que se veem a andar, no núcleo e em toda a zona de jogo: a cidade dá-lhes janelas verdadeiras.
// uso: node tools/traseiras.cjs   (depois de build_data.py)
const fs = require('fs'), path = require('path'), F = path.join(__dirname, '../public/baixa.json');
let txt = fs.readFileSync(F, 'utf8'); const d = JSON.parse(txt);
const S = .5, X0 = -420, Z0 = -560, W = 1500, N = 2200, g = new Uint8Array(W * N), ix = (x, z) => Math.round((z - Z0) / S) * W + Math.round((x - X0) / S), dentro = (x, z) => x > X0 + 1 && x < X0 + W * S - 1 && z > Z0 + 1 && z < Z0 + N * S - 1;
for (const b of d.buildings) for (const [ax, az, bx, bz] of b.w) { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .2); for (let i = 0; i <= n; i++) for (const u of [-.3, 0, .3]) for (const v of [-.3, 0, .3]) { const x = ax + (bx - ax) * i / n + u, z = az + (bz - az) * i / n + v; if (dentro(x, z)) g[ix(x, z)] = 1; } }
for (let i = 0; i < W; i++) g[i] = g[(N - 1) * W + i] = 1; for (let j = 0; j < N; j++) g[j * W] = g[j * W + W - 1] = 1;
const q = [ix(-206, -330)]; g[q[0]] = 2; for (let h = 0; h < q.length; h++) for (const o of [1, -1, W, -W]) if (g[q[h] + o] === 0) { g[q[h] + o] = 2; q.push(q[h] + o); }
let k = 0; const joga = b => b.core || b.p.some((x, i) => i % 2 === 0 && x > -300 && x < 205 && b.p[i + 1] > -422 && b.p[i + 1] < 550);
for (const b of d.buildings) if (joga(b)) for (const w of b.w) {
  if (w[4] !== 1 && w[4] !== 3) continue; w[4] = 1; const [ax, az, bx, bz] = w, L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L, nz = -(bx - ax) / L; if (L < 1.7) continue;
  if ([.25, .5, .75].some(t => { const x = ax + (bx - ax) * t + nx * 1.2, z = az + (bz - az) * t + nz * 1.2; return dentro(x, z) && g[ix(x, z)] === 2; })) { w[4] = 3; k++; }
}
// troca só o tipo da parede, para o resto do ficheiro ficar como estava
const linhas = txt.split('\n'), i0 = linhas.findIndex(l => l.startsWith('"buildings":')) + 1;
d.buildings.forEach((b, i) => { if (!joga(b)) return; const l = linhas[i0 + i], a = l.indexOf('"w":['); let n = 0; const fim = l.indexOf(']]', a); linhas[i0 + i] = l.slice(0, a + 5) + l.slice(a + 5, fim + 1).replace(/\[([^\]]*)\]/g, (m, t) => { const c = t.split(','); c[4] = String(b.w[n++][4]); return '[' + c.join(',') + ']'; }) + l.slice(fim + 1); });
fs.writeFileSync(F, linhas.join('\n')); console.log(k, 'traseiras à vista');
