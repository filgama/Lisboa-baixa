// Mobiliário urbano: bancos, papeleiras, frades, bocas de incêndio, tampas, passadeiras, sinais e floreiras.
import * as THREE from 'three';
import { boxAt, canvas, hash, merge, texture } from './util.js';

const O = new THREE.Object3D(), ex = (a, b) => [a * .955 + b * .295, -a * .295 + b * .955], RY = Math.atan2(.295, .955);
const cyl = (r0, r1, h, x, y, z, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);

export function buildFurniture(data, H, scene, colliders) {
  const std = o => { const m = new THREE.MeshStandardMaterial(o); m.userData.gasto = true; return m; }, casa = (x, z) => data.buildings.some(b => { const p = b.p; let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; });
  const via = (x, z) => { let d = 1e9; for (const r of data.roads) if (r.w > 3 && !/serv/.test(r.k)) for (let i = 0; i < r.p.length - 2; i += 2) { const dx = r.p[i + 2] - r.p[i], dz = r.p[i + 3] - r.p[i + 1], t = Math.min(1, Math.max(0, ((x - r.p[i]) * dx + (z - r.p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - r.p[i] - dx * t, z - r.p[i + 1] - dz * t) - r.w / 2); } return d; };
  // só se desenha o que está à volta de quem passa: a 90 m um frade já não se vê
  const lotes = [], poe = (geo, mat, list, sombra = true) => {
    if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length), M = list.map(([x, z, a = 0, s = 1]) => { O.position.set(x, H(x, z), z); O.rotation.set(0, a, 0); O.scale.setScalar(s); O.updateMatrix(); return O.matrix.clone(); });
    M.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = sombra; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); lotes.push([m, M]); return m;
  };
  let ox = 1e9, oz = 1e9; const perto = p => { if (Math.hypot(p.x - ox, p.z - oz) < 6) return; ox = p.x; oz = p.z; for (const [m, M] of lotes) { let n = 0; for (const q of M) if (Math.hypot(q.elements[12] - ox, q.elements[14] - oz) < 90) m.setMatrixAt(n++, q); m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; } };
  const barra = (x, z, a, w, d) => { const c = Math.cos(a), s = Math.sin(a), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * w / 2 * c + j * d / 2 * s, z - i * w / 2 * s + j * d / 2 * c]); P.forEach((p, i) => colliders.push([...p, ...P[(i + 1) % 4]])); };

  // bancos corridos de lioz no Rossio e na Figueira; bancos de ripas junto às árvores
  const lioz = std({ color: '#bdb29c', roughness: .8 }), ferro = std({ color: '#1f2523', roughness: .55, metalness: .35 }), ripa = std({ color: '#6d4a2e', roughness: .75 });
  const pedra = [], ripas = [];
  for (const [cx, cz, k] of [[-190.3, -262, 1], [-219.6, -355, 1]]) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .5, x = cx + Math.cos(a) * 9.2, z = cz + Math.sin(a) * 9.2; if (via(x, z) > 1.2 && !casa(x, z)) pedra.push([x, z, Math.PI / 2 - a, k]); }
  data.trees.forEach(([x, z], i) => { if (ripas.length > 46 || hash(i * 3 + 1) > .5) return; const a = hash(i) * 2 > 1 ? RY : RY + Math.PI / 2, bx = x + Math.sin(a) * 1.5, bz = z + Math.cos(a) * 1.5; if (via(bx, bz) > 1 && !casa(bx, bz) && Math.abs(x) < 330) ripas.push([bx, bz, a]); });
  poe(merge([boxAt(0, .46, 0, 2.2, .14, .56), boxAt(-.75, .2, 0, .24, .4, .44), boxAt(.75, .2, 0, .24, .4, .44)]), lioz, pedra); for (const [x, z, a] of pedra) barra(x, z, a, 2.2, .6);
  poe(merge([...[-.2, -.1, 0, .1, .2].map(z => boxAt(0, .45, z, 1.8, .035, .075)), ...[.58, .7, .82].map((y, i) => boxAt(0, y, -.26 - i * .035, 1.8, .08, .03))]), ripa, ripas); poe(merge([-.75, .75].flatMap(x => [boxAt(x, .22, .2, .05, .44, .05), boxAt(x, .44, -.27, .05, .9, .05).rotateX(-.08), boxAt(x, .42, 0, .05, .04, .5), boxAt(x, .64, .06, .05, .035, .44)])), ferro, ripas); for (const [x, z, a] of ripas) barra(x, z, a, 1.8, .55);

  // passadeiras no eixo pedonal: do Rossio ao Terreiro, pela Rua Augusta e pelo Arco, e a contornar as praças
  const riscas = [], frades = [], sinais = [], linhas = [[-139.7, -226.5, 37, 352], [-207.5, -307, -277, -285.5], [-207.5, -307, -138, -328.5], [-207.5, -307, -181, -221], [-207.5, -307, -232, -386], [47, 388, 79, 492], [-88, -262, -148, -243]];
  const vistas = []; for (const [x0, z0, x1, z1] of linhas) { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L; for (const r of data.roads) if (r.w > 3 && !/serv/.test(r.k)) for (let i = 0; i < r.p.length - 2; i += 2) {
    const ax = r.p[i], az = r.p[i + 1], bx = r.p[i + 2] - ax, bz = r.p[i + 3] - az, D = ux * bz - uz * bx; if (Math.abs(D) < 1e-6) continue; const t = ((ax - x0) * bz - (az - z0) * bx) / D, u = ((ax - x0) * uz - (az - z0) * ux) / D; if (t < 0 || t > L || u < 0 || u > 1) continue; const l = Math.hypot(bx, bz), seno = Math.abs(D) / l; if (seno < .55) continue;
    const cx = x0 + ux * t, cz = z0 + uz * t; if (vistas.some(v => Math.hypot(v[0] - cx, v[1] - cz) < 9)) continue; vistas.push([cx, cz]); const dx = bx / l, dz = bz / l, w = r.w, a = Math.atan2(dx, dz); for (let q = -w / 2 + .55; q < w / 2 - .3; q += 1) riscas.push([cx - dz * q, cz + dx * q, a]);
    for (const e of [-1, 1]) { const o = w / 2 + .7; for (const k of [-3.4, 3.4]) { const x = cx - dz * o * e + dx * k, z = cz + dx * o * e + dz * k; if (!casa(x, z)) frades.push([x, z]); } const x = cx - dz * (w / 2 + .9) * e + dx * 2.7 * e, z = cz + dx * (w / 2 + .9) * e + dz * 2.7 * e; if (!casa(x, z) && sinais.length < 14) sinais.push([x, z, a + (e > 0 ? Math.PI : 0)]); }
  } }
  { const [c, g] = canvas(64, 256); g.clearRect(0, 0, 64, 256); for (let y = 0; y < 26; y++) for (let x = 0; x < 6; x++) { const v = hash(x * 7 + y * 31); if (v < .06) continue; g.fillStyle = `rgba(${226 - v * 30},${222 - v * 30},${210 - v * 34},${.72 + v * .28})`; g.fillRect(x * 10.6 + 1, y * 9.85 + 1, 9.2, 8.6); }
    const m = poe(new THREE.PlaneGeometry(.5, 3.2).rotateX(-Math.PI / 2).translate(0, .025, 0), std({ map: texture(c), transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), riscas, false); if (m) m.userData.rank = 1; }
  // frades de ferro a fechar a Rua Augusta ao trânsito
  for (const b of [-168, 262]) for (let i = -2; i <= 2; i++) { const [px, pz] = [-139.7 + .2925 * (b + 257.5) + .9563 * i * 1.5, -226.5 + .9563 * (b + 257.5) - .2925 * i * 1.5]; if (!casa(px, pz)) frades.push([px, pz]); }
  poe(new THREE.LatheGeometry([[.1, 0], [.1, .06], [.065, .1], [.055, .62], [.075, .66], [.075, .7], [.05, .74], [.07, .82], [.05, .9], [0, .92]].map(q => new THREE.Vector2(...q)), 12), ferro, frades);
  // sinal de passadeira
  { const [c, g] = canvas(128); g.fillStyle = '#1b4fa3'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(5, 5, 118, 118); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 18); g.lineTo(112, 106); g.lineTo(16, 106); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(64, 44, 4, 0, 7); g.moveTo(63, 54); g.lineTo(62, 74); g.lineTo(52, 92); g.moveTo(62, 74); g.lineTo(76, 90); g.moveTo(50, 66); g.lineTo(63, 57); g.lineTo(76, 68); g.stroke();
    poe(merge([cyl(.03, .03, 2.9, 0, 1.45, 0, 8)]), std({ color: '#8d9294', roughness: .4, metalness: .6 }), sinais); poe(new THREE.BoxGeometry(.6, .6, .02).translate(0, 2.6, .045), [0, 1, 2, 3, 5].reduce((a, i) => (a[i] = std({ color: '#7f8486', roughness: .5 }), a), Array(6).fill(std({ map: texture(c), roughness: .45 }))), sinais); }

  // papeleiras, tampas de saneamento e bocas de incêndio ao longo das ruas da malha
  const lixo = [], tampas = [], bocas = [];
  for (const [n, p] of data.roads.filter(r => r.w > 3 && Math.abs(r.p[0]) < 320 && Math.abs(r.p[1]) < 430).entries()) { const q = p.p; for (let i = 0; i < q.length - 2; i += 2) { const dx = q[i + 2] - q[i], dz = q[i + 3] - q[i + 1], l = Math.hypot(dx, dz); for (let s = 7 + hash(n + i) * 9; s < l - 6; s += 31) { const x = q[i] + dx / l * s, z = q[i + 1] + dz / l * s; if (p.w < 9.5) tampas.push([x + dz / l * .6, z - dx / l * .6, Math.atan2(dx, dz)]); const e = hash(n * 7 + s) < .5 ? -1 : 1, o = p.w / 2 + .55, a = [x - dz / l * o * e, z + dx / l * o * e]; if (!casa(...a) && via(...a) > .2) (hash(n + s * 3) < .8 ? lixo : bocas).push([...a, Math.atan2(-dz * e, dx * e) + Math.PI]); } } }
  poe(merge([cyl(.2, .17, .72, 0, .52, 0, 16), cyl(.225, .225, .05, 0, .9, 0, 16), cyl(.15, .22, .16, 0, 1.06, 0, 16), ...[0, 1, 2].map(i => boxAt(Math.cos(i * 2.09) * .19, .5, Math.sin(i * 2.09) * .19, .03, 1, .03))]), std({ color: '#2c4a3c', roughness: .5, metalness: .2 }), lixo); for (const [x, z] of lixo) barra(x, z, 0, .4, .4);
  poe(merge([cyl(.1, .13, .62, 0, .31, 0, 12), new THREE.SphereGeometry(.11, 12, 6, 0, 6.3, 0, 1.6).translate(0, .62, 0), cyl(.05, .05, .34, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0, .45, 0), cyl(.15, .15, .05, 0, .03, 0, 12)]), std({ color: '#a3241c', roughness: .45 }), bocas);
  { const [c, g] = canvas(128); g.fillStyle = '#3f4142'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = '#5f6263'; g.lineWidth = 4; for (const r of [57, 44]) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); } g.fillStyle = '#6a6d6e'; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (Math.hypot(i, j) < 3.4) g.fillRect(60 + i * 11, 60 + j * 11, 7, 7); const m = poe(new THREE.CircleGeometry(.36, 24).rotateX(-Math.PI / 2).translate(0, .02, 0), std({ map: texture(c), roughness: .5, metalness: .5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), tampas, false); if (m) m.userData.rank = 1; }
  return { perto, riscas: riscas.length, bancos: pedra.length + ripas.length, frades: frades.length };
}
