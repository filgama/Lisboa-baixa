// O que se mexe numa cidade habitada: carros, táxis e carrinhas que cedem a passagem, veículos estacionados e pombos.
import * as THREE from 'three';
import { hash, merge } from './util.js';
import { carBody } from './decay.js';

const O = new THREE.Object3D(), C = new THREE.Color(), RAIO = 170;
const TINTA = ['#d9dbdc', '#0c0d0f', '#8c9298', '#e8e6e0', '#24303c', '#5b1512', '#3a4046', '#b9bdbf', '#1d2a44', '#6f7478'];
const TAXI = '#010101';                 // preto de tejadilho verde: o próprio material pinta o tejadilho

const chapa = () => {
  const m = new THREE.MeshStandardMaterial({ roughness: .28, metalness: .25 }); m.userData.gasto = true;
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK;').replace('#include <color_fragment>', `#include <color_fragment>
      if(max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))<.0006)diffuseColor.rgb=mix(vec3(.006),vec3(.05,.36,.27),step(1.0,vK.y));
      diffuseColor.rgb*=.82+.18*smoothstep(.25,.6,vK.y);`);
  }; m.customProgramCacheKey = () => 'chapa'; return m;
};

/** troços com o mesmo nome cosidos ponta a ponta, na corrente mais comprida */
function corrente(roads, nomes, wmin) {
  const L = roads.filter(r => nomes.includes(r.n) && r.w >= wmin).map(r => r.p.slice()); let best = [], bl = 0;
  const comp = p => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; };
  while (L.length) {
    let p = L.pop();
    for (let go = true; go;) { go = false; for (let i = 0; i < L.length; i++) { const q = L[i], rev = []; for (let k = q.length - 2; k >= 0; k -= 2) rev.push(q[k], q[k + 1]); const eq = (a, b, c, d) => Math.hypot(a - c, b - d) < .6;
      const e = [p.at(-2), p.at(-1)], s = [p[0], p[1]]; let n = null; if (eq(...e, q[0], q[1])) n = [...p, ...q.slice(2)]; else if (eq(...e, rev[0], rev[1])) n = [...p, ...rev.slice(2)]; else if (eq(...s, q.at(-2), q.at(-1))) n = [...q, ...p.slice(2)]; else if (eq(...s, rev.at(-2), rev.at(-1))) n = [...rev, ...p.slice(2)];
      if (n) { p = n; L.splice(i, 1); go = true; break; } } }
    const l = comp(p); if (l > bl) { bl = l; best = p; }
  }
  return best;
}
/** circuito fechado pela rede de ruas, a passar por estes pontos por ordem */
function circuito(roads, pts) {
  const V = [], ix = new Map(), A = [], no = (x, z) => { const k = Math.round(x * 2) + ',' + Math.round(z * 2); if (!ix.has(k)) { ix.set(k, V.length); V.push([x, z]); A.push([]); } return ix.get(k); };
  for (const r of roads) if (/resid|tert|second|prim|serv|living/.test(r.k)) for (let i = 0; i < r.p.length - 2; i += 2) { const a = no(r.p[i], r.p[i + 1]), b = no(r.p[i + 2], r.p[i + 3]), d = Math.hypot(V[a][0] - V[b][0], V[a][1] - V[b][1]) * (/serv|living/.test(r.k) ? 5 : 1); A[a].push([b, d]); A[b].push([a, d]); }
  const perto = ([x, z]) => V.reduce((m, v, i) => Math.hypot(v[0] - x, v[1] - z) < Math.hypot(V[m][0] - x, V[m][1] - z) ? i : m, 0), W = pts.map(perto), out = [];
  for (let k = 0; k < W.length; k++) {
    const a = W[k], b = W[(k + 1) % W.length], D = Array(V.length).fill(1e9), P = Array(V.length).fill(-1), feito = new Set(), antes = out.length > 1 ? out.at(-1) : -1; D[a] = 0;
    for (;;) { let u = -1; for (let i = 0; i < V.length; i++) if (!feito.has(i) && D[i] < 1e9 && (u < 0 || D[i] < D[u])) u = i; if (u < 0 || u === b) break; feito.add(u); for (const [v, d] of A[u]) if ((D[u] > 0 || v !== antes) && D[u] + d < D[v]) { D[v] = D[u] + d; P[v] = u; } }
    if (P[b] < 0) return []; const q = []; for (let u = P[b]; u >= 0; u = P[u]) q.push(u); out.push(...q.reverse());
  }
  return [...out, out[0]].flatMap(i => V[i]);
}
function via(p, o) {
  const cum = [0]; for (let i = 2; i < p.length; i += 2) cum.push(cum.at(-1) + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  const L = cum.at(-1), anel = Math.hypot(p[0] - p.at(-2), p[1] - p.at(-1)) < 1;
  const cru = s => { s = anel ? (s % L + L) % L : Math.min(L, Math.max(0, s)); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [p[2 * i - 2] + (p[2 * i] - p[2 * i - 2]) * f, p[2 * i - 1] + (p[2 * i + 1] - p[2 * i - 1]) * f]; };
  // cantos arredondados: média de três pontos à volta, e só depois a distância ao eixo
  const eixo = s => { const a = cru(s - 4), b = cru(s), c = cru(s + 4); return [(a[0] + b[0] * 2 + c[0]) / 4, (a[1] + b[1] * 2 + c[1]) / 4]; };
  return { L, anel, at(s) { const [x, z] = eixo(s), a = eixo(s - 1.5), b = eixo(s + 1.5), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [x - dz / l * o, z + dx / l * o, dx / l, dz / l]; } };
}

export function buildTraffic(data, H, scene, colliders) {
  const G = { car: carBody('car', .42), van: carBody('van', .42) }, paint = chapa(), std = o => { const m = new THREE.MeshStandardMaterial(o); m.userData.gasto = true; return m; };
  const vidro = std({ color: '#0e1417', roughness: .06, metalness: .1 }), escuro = std({ color: '#17181a', roughness: .8, side: THREE.DoubleSide }), farol = std({ color: '#c9c7bd', roughness: .15, metalness: .2, emissive: '#fff0d0', emissiveIntensity: 0, side: THREE.DoubleSide });
  // só os vidros da frente e de trás dão luz: branca à frente, vermelha atrás; os tampões das rodas não
  farol.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat tras=step(vK.z,-1.9);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.35,.012,.01),tras);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=step(1.9,abs(vK.z))*mix(vec3(1.),vec3(.8,.03,.02),tras);'); }; farol.customProgramCacheKey = () => 'farol';
  const rg = []; { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.filter = 'blur(5px)'; g.fillStyle = '#000'; g.fillRect(12, 8, 40, 48); rg.push(new THREE.CanvasTexture(c)); }
  const chao = new THREE.MeshBasicMaterial({ map: rg[0], transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

  const parados = [], moveis = [], ruas = data.roads.filter(r => r.w > 2 && !/serv/.test(r.k));
  const dist = (p, x, z) => { let d = 1e9; for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.min(1, Math.max(0, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t)); } return d; };
  // estacionados de um lado das ruas largas, longe dos cruzamentos e dos carris
  for (const r of data.roads) if (/Fanqueiros|Madalena|Áurea|Comércio$|Correeiros|Sapateiros/.test(r.n || '') && r.w >= 7.5 && r.w < 11) { const v = via(r.p, r.w / 2 - 1.05); for (let s = 9; s < v.L - 9; s += 5.6) { const h = hash(Math.round(r.p[0] * 3 + s * 7)); if (h > .62) continue; const [x, z, dx, dz] = v.at(s); if (Math.abs(x) > 330 || Math.abs(z) > 460 || ruas.some(q => q.n !== r.n && dist(q.p, x, z) < q.w / 2 + 6) || data.trams.some(t => dist(t, x, z) < 2.6) || parados.some(q => Math.hypot(q.x - x, q.z - z) < 5.4)) continue; parados.push({ x, z, dx, dz, k: h < .1 ? 'van' : 'car', c: TINTA[Math.floor(h * 97 % TINTA.length)] }); } }
  for (const q of parados) { const W = q.k === 'van' ? 1 : .86, L = q.k === 'van' ? 2.7 : 2.1, P = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => [q.x - q.dz * i * W + q.dx * j * L, q.z + q.dx * i * W + q.dz * j * L]); P.forEach((p, i) => colliders.push([...p, ...P[(i + 1) % 4]])); }

  // um circuito pelo Ouro, Rossio, Figueira e Fanqueiros; outro pela Madalena; e a marginal, que entra e sai longe da vista
  const marg = ['Avenida Infante Dom Henrique', 'Praça do Comércio', 'Avenida da Ribeira das Naus'], linhas = [
    [circuito(data.roads, [[-66.5, 260.9], [-138.9, 23.7], [-209.5, -207.3], [-237.9, -320.9], [-208.6, -387.9], [-165.6, -279.4], [-89.5, -256.9], [-5.3, -273.1], [119.7, 112.3], [159.1, 246.3]]), .8, 13, 6],
    [circuito(data.roads, [[206.9, 253.1], [153.8, 79.9], [37.5, -286.1], [-5.3, -273.1], [119.7, 112.3], [159.1, 246.3]]), .8, 8, 6.4],
    [corrente(data.roads, marg, 9), 2.4, 7, 9], [corrente(data.roads, marg, 9), -2.4, 6, 9]].filter(l => l[0].length > 3).map(([p, o, n, v], k) => { const q = via(p, o); return { ...q, n, v, sinal: o < 0 ? -1 : 1 }; });
  linhas.forEach((l, k) => { for (let i = 0; i < l.n; i++) { const h = hash(k * 17 + i * 5); moveis.push({ l, s: (i + .5 * h) / l.n * l.L, v: 0, k: h < .14 ? 'van' : 'car', c: h > .55 ? TAXI : TINTA[Math.floor(h * 71 % TINTA.length)] }); } });

  const lotes = {}; for (const k of ['car', 'van']) { const p = parados.filter(v => v.k === k), m = moveis.filter(v => v.k === k), all = [...p, ...m], n = Math.max(1, all.length); lotes[k] = { p, m, all, ms: [[G[k].body, paint, true], [G[k].glass, vidro, false], [G[k].dark, escuro, true], [G[k].lights, farol, false], [new THREE.PlaneGeometry(G[k].W * 1.6, G[k].L * 1.25).rotateX(-Math.PI / 2).translate(0, .05, 0), chao, false]].map(([g, mat, cast]) => { const q = new THREE.InstancedMesh(g, mat, n); q.castShadow = cast; q.receiveShadow = mat !== chao; q.frustumCulled = false; scene.add(q); return q; }) }; }

  function por(q, eye, lote, j) {
    if (Math.hypot(q.x - eye.x, q.z - eye.z) > RAIO) return j;
    const yf = H(q.x + q.dx * 1.4, q.z + q.dz * 1.4), yb = H(q.x - q.dx * 1.4, q.z - q.dz * 1.4); O.position.set(q.x, (yf + yb) / 2 + .01, q.z); O.rotation.set(-Math.atan2(yf - yb, 2.8), Math.atan2(q.dx, q.dz), 0, 'YXZ'); O.scale.setScalar(1); O.updateMatrix();
    for (const m of lote.ms) m.setMatrixAt(j, O.matrix); lote.ms[0].setColorAt(j, C.set(q.c)); return j + 1;
  }

  // ---- pombos: andam, picam e levantam voo quando alguém se chega ----
  const corpo = merge([new THREE.SphereGeometry(.075, 8, 6).scale(.8, .85, 1.5).translate(0, .13, 0), new THREE.SphereGeometry(.036, 7, 5).translate(0, .245, .1), new THREE.CylinderGeometry(.03, .045, .1, 6).rotateX(.5).translate(0, .195, .08), new THREE.BoxGeometry(.07, .015, .13).translate(0, .13, -.15), new THREE.ConeGeometry(.009, .035, 4).rotateX(Math.PI / 2).translate(0, .24, .145), ...[-1, 1].map(s => new THREE.CylinderGeometry(.006, .006, .07, 4).translate(s * .025, .035, 0))].map(g => g.index ? g.toNonIndexed() : g));
  const asa = new THREE.BufferGeometry(); asa.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .07, .26, 0, .02, .2, 0, -.07, 0, 0, .07, .2, 0, -.07, 0, 0, -.08], 3)); asa.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2)); asa.computeVertexNormals();
  const pena = std({ color: '#fff', roughness: .8 }), penaA = std({ color: '#7d8590', roughness: .85, side: THREE.DoubleSide }), bandos = [[-196, -300], [-183, -285], [-203, -278], [30, 372], [66, 405], [10, 410], [-150, -205], [2, 310]], NP = 72;
  const pm = new THREE.InstancedMesh(corpo, pena, NP), pa = new THREE.InstancedMesh(asa, penaA, NP * 2); for (const m of [pm, pa]) { m.frustumCulled = false; m.castShadow = true; scene.add(m); }
  const pombos = Array.from({ length: NP }, (_, i) => { const b = bandos[i % bandos.length], a = hash(i * 3) * 6.283, r = Math.sqrt(hash(i * 7)) * 5.5; pm.setColorAt(i, C.set(['#767d88', '#8a8f98', '#5c626c', '#a9a49c'][i % 4])); return { cx: b[0], cz: b[1], x: b[0] + Math.cos(a) * r, z: b[1] + Math.sin(a) * r, y: 0, a, t: hash(i * 11) * 4, voo: 0 }; });

  let time = 0;
  function update(dt, eye, gente, tram) {
    time += dt;
    for (const q of moveis) {
      const l = q.l, [x, z, dx, dz] = l.at(q.s), sx = dx * l.sinal, sz = dz * l.sinal; let alvo = l.v;
      const frente = (ox, oz, lado, longe) => { const a = (ox - x) * sx + (oz - z) * sz, b = Math.abs((ox - x) * sz - (oz - z) * sx); if (a > .5 && a < longe && b < lado) alvo = Math.min(alvo, Math.max(0, (a - 5.2) * 1.1)); };
      for (const r of moveis) if (r !== q && r.x !== undefined && Math.abs(r.x - x) < 16 && Math.abs(r.z - z) < 16) frente(r.x, r.z, 1.9, 15);
      if (Math.hypot(x - eye.x, z - eye.z) < 110) { if (!eye.fly) frente(eye.x, eye.z, 1.8, 13); for (const g of gente) if (Math.abs(g.x - x) < 13 && Math.abs(g.z - z) < 13) frente(g.x, g.z, 1.6, 12); }
      if (tram) for (const o of [-3, 0, 3]) frente(tram.position.x + Math.sin(tram.rotation.y) * o, tram.position.z + Math.cos(tram.rotation.y) * o, 3, 14);
      if (!l.anel) { const fim = l.sinal > 0 ? l.L - q.s : q.s, a = l.at(0), b = l.at(l.L); if (fim < 1) { const ini = l.at(l.sinal > 0 ? 0 : l.L), livre = !moveis.some(r => r !== q && r.x !== undefined && Math.hypot(r.x - ini[0], r.z - ini[1]) < 9); if (livre && Math.min(Math.hypot(a[0] - eye.x, a[1] - eye.z), Math.hypot(b[0] - eye.x, b[1] - eye.z)) > 90) q.s = l.sinal > 0 ? .5 : l.L - .5; alvo = 0; } else if (fim < 14 && Math.min(Math.hypot(a[0] - eye.x, a[1] - eye.z), Math.hypot(b[0] - eye.x, b[1] - eye.z)) < 90) alvo = Math.min(alvo, fim * .5); }
      q.v += Math.max(-7 * dt, Math.min(2.2 * dt, alvo - q.v)); if (q.v < .02 && alvo < .05) q.v = 0; q.s += q.v * dt * l.sinal; if (l.anel) q.s = (q.s + l.L) % l.L;
      const e = l.at(q.s); q.x = e[0]; q.z = e[1]; q.dx = e[2] * l.sinal; q.dz = e[3] * l.sinal;
    }
    for (const k in lotes) { const L = lotes[k]; let j = 0; for (const q of L.all) j = por(q, eye, L, j); for (const m of L.ms) { m.count = j; m.visible = j > 0; m.instanceMatrix.needsUpdate = true; } if (L.ms[0].instanceColor) L.ms[0].instanceColor.needsUpdate = true; }

    let j = 0; pombos.forEach((p, i) => {
      const d = Math.hypot(p.x - eye.x, p.z - eye.z); if (d > 70) return;
      if (!p.voo && (d < 2.6 || gente.some(g => Math.abs(g.x - p.x) < .8 && Math.abs(g.z - p.z) < .8))) { p.voo = .001; p.a = Math.atan2(p.x - eye.x, p.z - eye.z) + (hash(i + Math.floor(time)) - .5) * 1.4; p.ox = p.x; p.oz = p.z; p.v = 3.4 + hash(i) * 1.6; }
      let pic = 0, bate = -1;
      if (p.voo) { p.voo += dt; const T = 3.2, f = p.voo / T; if (f >= 1) { p.voo = 0; p.y = 0; } else { const c = Math.hypot(p.x - p.cx, p.z - p.cz); if (f > .5 && c > 6) { let q = Math.atan2(p.cx - p.x, p.cz - p.z) - p.a; q = Math.atan2(Math.sin(q), Math.cos(q)); p.a += q * dt * 2.2; } p.x += Math.sin(p.a) * p.v * dt; p.z += Math.cos(p.a) * p.v * dt; p.y = Math.sin(f * Math.PI) * 2.6; bate = Math.sin(time * 52 + i) * .95 + .25; } }
      else { p.t -= dt; const anda = p.t > 1.4; if (p.t < 0) { p.t = 1.6 + hash(i * 5 + Math.floor(time * 3)) * 2.6; const c = Math.hypot(p.x - p.cx, p.z - p.cz); p.a = c > 5.5 ? Math.atan2(p.cx - p.x, p.cz - p.z) : p.a + (hash(i * 9 + Math.floor(time * 7)) - .5) * 2.4; } if (anda) { p.x += Math.sin(p.a) * .34 * dt; p.z += Math.cos(p.a) * .34 * dt; } else pic = Math.max(0, Math.sin(p.t * 9)) * .75; }
      O.position.set(p.x, H(p.x, p.z) + p.y, p.z); O.rotation.set(pic, p.a, 0, 'YXZ'); O.scale.setScalar(1.15); O.updateMatrix(); pm.setMatrixAt(j, O.matrix);
      const base = O.matrix.clone(); for (const s of [-1, 1]) { O.position.set(s * .045, .165, .02); O.rotation.set(0, bate < -.9 && !p.voo ? s * 1.35 : 0, p.voo ? s * bate : -s * .25); O.scale.set(p.voo ? s : s * .62, 1, 1); O.updateMatrix(); O.matrix.premultiply(base); pa.setMatrixAt(j * 2 + (s + 1) / 2, O.matrix); }
      j++;
    }); pm.count = j; pa.count = j * 2; pm.visible = pa.visible = j > 0; pm.instanceMatrix.needsUpdate = pa.instanceMatrix.needsUpdate = true;
  }
  return { update, moveis, setNight(v) { farol.emissiveIntensity = v * 1.6; } };
}
