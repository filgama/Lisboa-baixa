// Monumentos: modelos simplificados, implantados nas coordenadas do OpenStreetMap.
import * as THREE from 'three';
import { canvas, texture, merge, boxAt, Batch } from './util.js';
import { ashlar, girdle } from './vaos.js';

const cyl = (x, y, z, r0, r1, h, n = 16) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
const ball = (x, y, z, r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z);
const limb = (a, b, r) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CapsuleGeometry(r, d.length(), 3, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .82, ...o });

const figure = (x, y, z, h, arm = 0) => { const k = h / 1.8, L = (a, b, r) => limb(a.map((v, i) => v * k + [x, y, z][i]), b.map((v, i) => v * k + [x, y, z][i]), r * k); return [
  new THREE.CylinderGeometry(.16 * k, .34 * k, 1.05 * k, 10).translate(x, y + .52 * k, z), L([0, 1.0, 0], [0, 1.35, 0], .19), ball(x, y + 1.68 * k, z, .125 * k, 1, 1.2, 1), L([.24, 1.4, 0], [.5 + arm * .1, 1.15 + arm * .5, .15], .06), L([-.24, 1.4, 0], [-.36, .95, .16], .06)]; };
const rider = () => [ // cavalo e cavaleiro, frente = +z, altura ≈ 6 m
  ball(0, 2.75, 0, 1, .72, .8, 1.5), ball(0, 2.9, 1, .75, .85, 1, 1), ball(0, 2.8, -1.05, .82, .88, 1, 1), limb([0, 3.2, 1.35], [0, 4.35, 2], .36), limb([0, 4.4, 2.05], [0, 4.0, 2.75], .22),
  limb([.38, 2.3, 1.1], [.4, 1.55, 1.75], .17), limb([.4, 1.55, 1.75], [.4, .95, 1.45], .11), limb([-.38, 2.3, 1.1], [-.38, .1, 1.15], .15), limb([.42, 2.2, -1.2], [.42, 1.15, -1.5], .19), limb([.42, 1.15, -1.5], [.42, .1, -1.2], .12), limb([-.42, 2.2, -1.2], [-.42, 1.15, -1.7], .19), limb([-.42, 1.15, -1.7], [-.42, .1, -1.6], .12), limb([0, 3, -1.7], [0, 1.5, -2.2], .2),
  limb([0, 3.6, 0], [0, 4.7, .05], .38), ball(0, 5.42, .1, .25, 1, 1.15, 1), limb([.42, 3.5, .2], [.62, 2.2, .35], .17), limb([-.42, 3.5, .2], [-.62, 2.2, .35], .17), limb([.42, 4.75, .05], [.85, 4.3, .7], .13), limb([-.42, 4.75, .05], [-.6, 4.1, .75], .13), new THREE.ConeGeometry(.75, 2, 10, 1).scale(1, 1, .5).translate(0, 4.1, -.45), new THREE.ConeGeometry(.2, .7, 8).translate(0, 5.95, .1)];

/** medalhão do pedestal, em bronze: disco, efígie de perfil em meio relevo e coroa de louros */
const medal = z => {
  const disc = new THREE.LatheGeometry([[.95, 0], [.93, .1], [.88, .16], [.8, .15], [.75, .08], [.7, .03], [.001, .03]].map(q => new THREE.Vector2(...q)), 40).rotateX(Math.PI / 2).scale(1, 1.18, 1).translate(0, 4.78, z);
  const B = (x, y, r, sx, sy, sz, rz = 0) => new THREE.SphereGeometry(r, 18, 14).scale(sx, sy, sz).rotateZ(rz).translate(x, 4.78 + y, z + .05);
  const bust = [B(0, .22, .3, .92, 1.12, .55), B(.02, -.02, .17, 1, 1.1, .6), B(.13, .02, .13, 1.2, .8, .6), B(.29, .17, .075, 1.3, .8, .7, -.5), B(.24, .3, .08, .9, 1.1, .7), B(.25, .05, .05, 1.1, .6, .7), B(-.02, -.3, .19, .85, 1.6, .55), B(-.04, -.68, .42, 1.2, .55, .35), B(.1, -.58, .16, 1.4, .8, .7, -.5), ...[[-.2, .42], [-.3, .28], [-.33, .1], [-.3, -.08], [-.26, -.24], [-.02, .52], [.12, .48]].map(([x, y]) => B(x, y, .115, 1.15, .95, .75, x * 2))];
  const leaf = Array.from({ length: 108 }, (_, i) => { const s = i % 2 ? 1 : -1, k = (i / 6 | 0) / 17, v = (i % 6 >> 1) - 1, a = -1.46 + k * 2.86, R = 1.1 + v * .05; return new THREE.ConeGeometry(.05, .24, 5).scale(1, 1, .5).rotateX(.18).rotateZ(s * (a + v * .55)).translate(s * Math.cos(a) * R, 4.78 + Math.sin(a) * R * 1.17, z + .05 - Math.abs(v) * .02); });
  return [disc, ...bust, ...leaf, boxAt(0, 3.56, z + .04, .4, .2, .14)];
};
/** `art(peça)` devolve a escultura feita por tools/models/estatua.py, ou nada; sem ela ficam as figuras simples
 * @param {(peca: string) => (THREE.BufferGeometry | null)} [art] */
export function buildLandmarks(data, H, scene, colliders, art = () => null) {
  const carve = (name, k, x, y, z, ry = 0) => { const g = art(name); return g && g.clone().scale(k, k, k).rotateY(ry).translate(x, y, z); };
  const lioz = ashlar(std(art('dama') ? '#c4bba6' : '#e4dcc9')), bronze = std('#46705f', { roughness: .55, metalness: .35 }), dark = std('#2b332f', { roughness: .5, metalness: .5 });
  const group = (x, z, ry, parts, y = H(x, z)) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; for (const [mat, list] of parts) { const m = new THREE.Mesh(Array.isArray(list) ? merge(list) : list, mat); m.castShadow = m.receiveShadow = true; g.add(m); } scene.add(g); return g; };
  const block = (x, z, ry, w, d, ox = 0, oz = 0) => { const c = Math.cos(ry), s = Math.sin(ry), P = (a, b) => [x + (ox + a) * c + (oz + b) * s, z - (ox + a) * s + (oz + b) * c], q = [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)]; for (let i = 0; i < 4; i++) colliders.push([...q[i], ...q[(i + 1) % 4]]); };
  const S = Math.atan2(.295, .955);                     // virado ao rio, no eixo da malha

  { // Arco da Rua Augusta
    const W = 20.6, D = 13, w = 4.1, s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(-w, 0); s.lineTo(-w, 8.6); s.absarc(0, 8.6, w, Math.PI, 0, true); s.lineTo(w, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, 17); s.lineTo(-W / 2, 17); s.closePath();
    const P = [new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -D / 2), girdle(0, 0, W, D, [[15.9, 0], [16, .12], [16.35, .14], [16.42, .28], [16.8, .32], [16.9, .5], [17.2, .56], [17.28, .95], [17.6, 1], [17.75, 1.18], [17.95, 1.22], [18, 1.05], [18, -4]]), girdle(0, 0, W, D, [[9.6, 0], [9.66, .08], [9.8, .1], [9.86, .2], [10, .22], [10.04, 0]].map(([y, o]) => [y + 3, o])), boxAt(0, 20.4, -.6, W - 3.6, 4.8, D - 4), boxAt(0, 23.1, -.6, W - 2.6, .7, D - 3), boxAt(0, 24.4, .6, 7.4, 2, 5)];
    const ar = new THREE.TorusGeometry(w + .35, .32, 6, 24, Math.PI); P.push(ar.clone().translate(0, 8.6, D / 2 + .1), ar.clone().translate(0, 8.6, -D / 2 - .1), boxAt(0, 13.3, D / 2 + .2, 1.2, 2, .7), boxAt(0, 13.3, -D / 2 - .2, 1.2, 2, .7));
    for (const x of [-8.9, -5.6, 5.6, 8.9]) { for (const f of [1, -1]) { const z = f * (D / 2 + .75); P.push(boxAt(x, 1.5, z, 1.7, 3, 1.7), cyl(x, 3, z, .68, .56, 11.3, 18), cyl(x, 14.3, z, .55, .9, 1.4, 10), boxAt(x, 15.9, z, 2, 1.8, 1.9)); } P.push(...figure(x, 18, D / 2 - .5, 3.6)); }
    P.push(...(art('dama') ? [carve('dama', 2.1, .3, 25.4, -1.4), carve('dama', 1.2, -2.7, 25.4, .1, .5), carve('dama', 1.2, 2.9, 25.4, .1, -.5)] : [...figure(0, 25.4, 1.2, 6.6, .6), ...figure(-2.6, 25.4, 1.6, 3.6), ...figure(2.6, 25.4, 1.6, 3.6)]), boxAt(-6.6, 24.3, .4, 5, 1.6, 2.6), boxAt(6.6, 24.3, .4, 5, 1.6, 2.6));
    const [c, g] = canvas(1024, 160); g.fillStyle = '#ddd4c0'; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#6d6252'; g.textAlign = 'center'; g.font = '46px Marcellus, serif'; g.fillText('VIRTVTIBVS MAIORVM', 512, 62); g.font = '34px Marcellus, serif'; g.fillText('VT SIT OMNIBVS DOCVMENTO · PPD', 512, 122);
    const [k, q] = canvas(256); q.fillStyle = '#efe8d6'; q.beginPath(); q.arc(128, 128, 126, 0, 7); q.fill(); q.strokeStyle = '#2a2622'; q.lineWidth = 6; q.stroke(); for (let i = 0; i < 12; i++) { q.save(); q.translate(128, 128); q.rotate(i * Math.PI / 6); q.fillStyle = '#2a2622'; q.fillRect(-4, -112, 8, 26); q.restore(); } q.lineWidth = 9; q.beginPath(); q.moveTo(128, 128); q.lineTo(172, 92); q.moveTo(128, 128); q.lineTo(116, 34); q.stroke();
    const G = group(15.8, 284.2, S, [[lioz, P], [std('#fff', { map: texture(c) }), [new THREE.PlaneGeometry(13, 2).translate(0, 20.6, D / 2 - 2.55)]], [std('#fff', { map: texture(k) }), [new THREE.CircleGeometry(1.9, 32).rotateY(Math.PI).translate(0, 20.6, -D / 2 + 1.35)]]]);
    for (const f of [-1, 1]) block(15.8, 284.2, S, 6.2, D + 3, f * 7.2);
  }
  { // D. José I
    const steps = []; for (let i = 0; i < 6; i++) steps.push(new THREE.CylinderGeometry(7.6 - i * .75, 7.6 - i * .75, .3, 40).translate(0, .15 + i * .3, 0));
    group(47.8, 388, S, [[lioz, [...steps, boxAt(0, 4.4, 0, 4, 5.4, 6), boxAt(0, 2.1, 0, 5, .8, 7),
      girdle(0, 0, 4, 6, [[2.5, .5], [2.56, .5], [2.66, .36], [2.78, .32], [2.84, .2], [2.98, .16], [3.02, .06], [3.1, 0]]), girdle(0, 0, 4, 6, [[6.5, 0], [6.55, .07], [6.66, .08], [6.72, .16], [6.86, .2], [6.9, .34], [7.02, .4], [7.06, .56], [7.24, .6], [7.34, .7], [7.42, .72], [7.46, .6], [7.56, .34], [7.56, -2]]),
      // almofadas: moldura em relevo nas quatro faces e medalhão coroado virado ao rio
      ...[[0, 3.02, 2.7, 0], [0, -3.02, 2.7, 0], [2.02, 0, 4.6, 1], [-2.02, 0, 4.6, 1]].flatMap(([x, z, w, s]) => [3.42, 6.18].map(y => s ? boxAt(x, y, z, .1, .14, w) : boxAt(x, y, z, w, .14, .1)).concat([-1, 1].map(e => s ? boxAt(x, 4.8, z + e * w / 2, .1, 2.9, .14) : boxAt(x + e * w / 2, 4.8, z, .14, 2.9, .1)))),
       ...(art('dama') ? [boxAt(4.1, 1.2, -.1, 4.2, 2.4, 5), boxAt(-4.1, 1.2, -.1, 4.2, 2.4, 5), ...[4.1, -4.1].flatMap(x => [girdle(x, -.1, 4.2, 5, [[2.12, 0], [2.16, .05], [2.26, .06], [2.32, .15], [2.4, .17], [2.44, .25], [2.56, .27], [2.61, .2], [2.61, -2]]), girdle(x, -.1, 4.2, 5, [[.9, .14], [1.3, .14], [1.36, .06], [1.44, .05], [1.48, 0]])]), carve('triunfo', 1.05, 3.5, 2.6, 0), carve('dama', 1.05, 3.5, 2.6, 0), carve('fama', 1.05, -3.6, 2.6, 0)] : [...figure(-3.4, 1.8, 1, 3.4), ...figure(3.4, 1.8, 1, 3.4), ball(3.6, 3, -1.2, 1.3, .7, 1, 1.4), ball(-3.6, 2.9, -1.2, 1.2, .7, 1, 1.4)])]], [bronze, medal(3.02)], [bronze, art('rei') ? [carve('rei', 1.22, 0, 7.5, 0)] : rider().map(g => g.scale(1.12, 1.12, 1.12).translate(0, 7.5, 0))]]); for (let i = 0; i < 16; i++) { const p = (k) => [47.8 + Math.cos(k * Math.PI / 8) * 7.65, 388 + Math.sin(k * Math.PI / 8) * 7.65]; colliders.push([...p(i), ...p(i + 1)]); } // o degrau de baixo
  }
  { // Rossio: coluna de D. Pedro IV e as duas fontes
    const fl = new THREE.CylinderGeometry(1.02, 1.2, 14.5, 40).translate(0, 13.3, 0), p = fl.attributes.position; for (let i = 0; i < p.count; i++) if (i % 2) { p.setX(i, p.getX(i) * .93); p.setZ(i, p.getZ(i) * .93); }
    group(-207.5, -307, S, [[lioz, [boxAt(0, .3, 0, 9, .6, 9), boxAt(0, .9, 0, 7.4, .6, 7.4), boxAt(0, 3.2, 0, 3.6, 4, 3.6), boxAt(0, 5.4, 0, 4.2, .5, 4.2), fl, cyl(0, 20.5, 0, 1, 1.7, 1.4, 16), boxAt(0, 22.1, 0, 3.4, .5, 3.4), cyl(0, 22.3, 0, .9, .8, 1.3), ...[[-2.3, -2.3], [2.3, -2.3], [2.3, 2.3], [-2.3, 2.3]].flatMap(([x, z]) => figure(x, 1.2, z, 2.3))]], [bronze, figure(0, 23.6, 0, 4, .1)]]); block(-207.5, -307, S, 9, 9);
    const water = std('#7fa9ac', { roughness: .1, transparent: true, opacity: .85 }), jet = new THREE.MeshBasicMaterial({ color: '#eaf3f4', transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false });
    for (const [x, z] of [[-219.6, -355], [-190.3, -262]]) { const pr = [[0, 0], [5.4, 0], [5.4, .75], [5, .75], [5, .45], [0, .45]].map(a => new THREE.Vector2(...a)); group(x, z, 0, [[lioz, new THREE.LatheGeometry(pr, 40)], [water, new THREE.CircleGeometry(5, 32).rotateX(-Math.PI / 2).translate(0, .6, 0)], [bronze, [cyl(0, 0, 0, 1.3, .8, 1.7), new THREE.CylinderGeometry(2.3, .5, .6, 24).translate(0, 2.4, 0), cyl(0, 2.5, 0, .5, .35, 1.6), new THREE.CylinderGeometry(1.3, .3, .4, 20).translate(0, 4.2, 0), ...figure(0, 4.3, 0, 1.8, .5), ...[0, 1, 2, 3].flatMap(i => { const a = i * 1.571; return figure(Math.cos(a) * 1.35, .6, Math.sin(a) * 1.35, 1.7); })]], [jet, [new THREE.CylinderGeometry(2.25, 2.6, 1.8, 32, 1, true).translate(0, 1.5, 0), new THREE.CylinderGeometry(1.28, 1.5, 1.7, 24, 1, true).translate(0, 3.4, 0)]]]); block(x, z, .4, 8.6, 8.6); block(x, z, .4 + Math.PI / 4, 8.6, 8.6); }
  }
  group(-55.9, -287.5, S, [[lioz, [boxAt(0, .3, 0, 8, .6, 9), boxAt(0, 2.6, 0, 3.4, 4.4, 5.6), boxAt(0, 5, 0, 3.9, .5, 6)]], [bronze, art('rei') ? [carve('rei', 1.05, 0, 5.2, 0)] : rider().map(g => g.scale(.95, .95, .95).translate(0, 5.2, 0))]]); block(-55.9, -287.5, S, 8, 9);

  { // Elevador de Santa Justa
    const x = -206.3, z = -124, ry = S, W = 8.5, D = 14.5, [c, g] = canvas(512); g.clearRect(0, 0, 512, 512); g.strokeStyle = '#59615c'; g.lineWidth = 13;
    for (const X of [6, 128, 256, 384, 506]) { g.beginPath(); g.moveTo(X, 0); g.lineTo(X, 512); g.stroke(); } g.lineWidth = 9;
    for (let i = 0; i < 4; i++) { const a = i * 128; g.beginPath(); g.moveTo(a, 512); g.lineTo(a, 200); g.quadraticCurveTo(a, 90, a + 64, 30); g.quadraticCurveTo(a + 128, 90, a + 128, 200); g.stroke(); g.beginPath(); g.arc(a + 64, 150, 32, 0, 7); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(a, 500); g.lineTo(a + 128, 220); g.moveTo(a + 128, 500); g.lineTo(a, 220); g.stroke(); g.lineWidth = 9; }
    g.fillStyle = '#59615c'; g.fillRect(0, 0, 512, 20); g.fillRect(0, 488, 512, 24);
    const lat = texture(c), lm = new THREE.MeshStandardMaterial({ map: lat, alphaTest: .35, side: THREE.DoubleSide, roughness: .6, metalness: .3 }), iron = std('#5f6862', { roughness: .55, metalness: .3 });
    const y = H(-190, -130), panels = [], solid = [], n = 6, fh = 5.4;
    for (let i = 0; i < n; i++) { const m = (i + .5) * fh; for (const f of [-1, 1]) panels.push(new THREE.PlaneGeometry(W, fh).translate(0, m, f * D / 2), new THREE.PlaneGeometry(D, fh).rotateY(Math.PI / 2).translate(f * W / 2, m, 0)); solid.push(boxAt(0, (i + 1) * fh, 0, W + .7, .35, D + .7)); }
    for (const a of [-1, 1]) for (const b of [-1, 0, 1]) solid.push(boxAt(a * W / 2, n * fh / 2, b * D / 2, .5, n * fh, .5));
    const t = n * fh; solid.push(boxAt(0, t + .3, 0, W + 4.6, .5, D + 3.6), boxAt(0, t + 5.4, 0, W + 4.6, .45, D + 3.6), boxAt(0, t + 7.6, 0, W - 2, 4, D - 5), boxAt(0, t + 10.4, 0, W, .4, D - 3)); for (const f of [-1, 1]) panels.push(new THREE.PlaneGeometry(W + 4, 5).translate(0, t + 2.9, f * (D / 2 + 1.5)), new THREE.PlaneGeometry(D + 3, 5).rotateY(Math.PI / 2).translate(f * (W / 2 + 2), t + 2.9, 0), new THREE.PlaneGeometry(W + 4, 1.1).translate(0, t + 6.1, f * (D / 2 + 1.5)), new THREE.PlaneGeometry(D + 3, 1.1).rotateY(Math.PI / 2).translate(f * (W / 2 + 2), t + 6.1, 0));
    const cab = std('#8a6a3d', { roughness: .4 }); for (const f of [-1, 1]) solid.push(boxAt(f * 2.1, t / 2, 0, .12, t, .12));
    // passadiço para o Carmo
    const G = group(x, z, ry - Math.PI / 2, [[lm, panels.map(p => p.rotateY(Math.PI / 2))], [iron, solid.map(p => p.rotateY(Math.PI / 2))], [cab, [boxAt(0, 2.4, -2.1, 3.6, 3, 2.8), boxAt(0, 14, 2.1, 3.6, 3, 2.8)]]], y);
    const b = new Batch(), ic = new THREE.Color('#5f6862'), len = 26; b.box(x - Math.cos(ry) * (len / 2 + 5), y + t - .2, z + Math.sin(ry) * (len / 2 + 5), Math.cos(ry), -Math.sin(ry), len, .5, 3, ic); for (const o of [-1.45, 1.45]) b.box(x - Math.cos(ry) * (len / 2 + 5) + Math.sin(ry) * o, y + t + .9, z + Math.sin(ry) * (len / 2 + 5) + Math.cos(ry) * o, Math.cos(ry), -Math.sin(ry), len, .1, .08, ic); scene.add(b.mesh(std('#fff', { vertexColors: true })));
    block(x, z, ry, D, W);
  }
  { // pórtico do Teatro Nacional D. Maria II
    const P = []; for (let i = 0; i < 6; i++) { const x = -7.5 + i * 3; P.push(cyl(x, 1.6, 4.6, .62, .52, 9.6, 20), boxAt(x, 11.4, 4.6, 1.5, .5, 1.4), boxAt(x, 1.5, 4.6, 1.5, .4, 1.5)); }
    const s = new THREE.Shape([[-9.4, 0], [9.4, 0], [0, 4.2]].map(p => new THREE.Vector2(...p))); P.push(boxAt(0, .7, 2.8, 19, 1.4, 6.4), boxAt(0, 12.4, 2.8, 18.4, 1.6, 6), new THREE.ExtrudeGeometry(s, { depth: 6.2, bevelEnabled: false }).translate(0, 13.2, -.2), ...figure(0, 17.2, 5, 3.2)); for (let i = 0; i < 4; i++) P.push(boxAt(0, .15 + i * .3, 6.6 - i * .35, 19.6, .3, 1.6));
    group(-236.2, -405.4, Math.atan2(-6.8, 20.7) * -1, [[lioz, P]]); block(-236.2, -405.4, S, 19, 8, 0, 4);
  }
  { // fachada neomanuelina da Estação do Rossio
    const [c, g] = canvas(2048, 900); g.fillStyle = '#dccfb6'; g.fillRect(0, 0, 2048, 900); g.lineWidth = 14;
    const hs = (x, y, r) => { g.fillStyle = '#20262a'; g.beginPath(); g.moveTo(x - r * .82, 900); g.lineTo(x - r * .82, y + r * .57); g.arc(x, y, r, Math.PI - .6, .6 + Math.PI * 2); g.lineTo(x + r * .82, 900); g.fill(); g.strokeStyle = '#f0e6d0'; g.lineWidth = 26; g.stroke(); g.strokeStyle = '#a08f72'; g.lineWidth = 6; g.stroke(); };
    hs(800, 660, 165); hs(1248, 660, 165); for (const x of [130, 330, 530, 1518, 1718, 1918]) { g.fillStyle = '#2a2f31'; g.beginPath(); g.moveTo(x - 62, 900); g.lineTo(x - 62, 610); g.quadraticCurveTo(x - 62, 530, x, 500); g.quadraticCurveTo(x + 62, 530, x + 62, 610); g.lineTo(x + 62, 900); g.fill(); g.strokeStyle = '#f0e6d0'; g.lineWidth = 16; g.stroke(); }
    for (let i = 0; i < 11; i++) { const x = 130 + i * 178.8; g.fillStyle = '#343c40'; g.beginPath(); g.moveTo(x - 48, 390); g.lineTo(x - 48, 190); g.quadraticCurveTo(x - 40, 130, x, 130); g.quadraticCurveTo(x + 40, 130, x + 48, 190); g.lineTo(x + 48, 390); g.fill(); g.strokeStyle = '#f0e6d0'; g.lineWidth = 14; g.stroke(); g.fillStyle = '#b8a888'; g.fillRect(x - 70, 400, 140, 12); } g.fillStyle = '#c3b393'; g.fillRect(0, 440, 2048, 16); g.fillRect(0, 60, 2048, 22);
    const a = [-338.5, -401.4], b = [-312.8, -364], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) + Math.PI, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, P = [boxAt(0, 20.3, -.6, L, 1, 1.4), boxAt(0, 22.4, -1.6, 5, 4.6, 3), new THREE.ConeGeometry(2.2, 5, 4).rotateY(Math.PI / 4).translate(0, 27, -1.6)]; for (let i = -10; i <= 10; i++) P.push(new THREE.ConeGeometry(.35, 1.8, 6).translate(i * L / 21, 21.6, -.5));
    group(x, z, ry, [[std('#fff', { map: texture(c) }), [boxAt(0, 10, -.3, L, 20, 1.2)]], [lioz, P]]);
  }
  { // Cais das Colunas
    const P = []; for (const p of data.pillars) if (p[1] > 500 && p[1] < 520) P.push(cyl(p[0], -1.5, p[1], 1, 1, 2.2, 14), cyl(p[0], .5, p[1], .62, .54, 5.2, 16), cyl(p[0], 5.7, p[1], .75, .75, .4, 16), ball(p[0], 6.6, p[1], .62));
    group(0, 0, 0, [[lioz, P]], 0); const st = []; for (let i = 0; i < 14; i++) st.push(boxAt(0, -.2, i * 2.2, 26, .5, .5)); const g = group(80, 484, S, [[lioz, st.map((q, i) => q.translate(0, H(80 + .295 * i * 2.2, 484 + .955 * i * 2.2) - 0, 0))]], 0);
  }
  { // Castelo de São Jorge, silhueta na colina
    const c = std('#b9a684', { roughness: 1 }), P = [], pts = [[262, -372], [300, -385], [338, -362], [345, -318], [318, -285], [276, -300], [255, -335]];
    pts.forEach(([x, z], i) => { const [a, b] = pts[(i + 1) % pts.length], L = Math.hypot(a - x, b - z), y = Math.min(H(x, z), H(a, b)), ry = Math.atan2(-(b - z), a - x); P.push(boxAt(x, y + 8, z, 9, 24, 9)); for (const [u, v] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5], [0, -3.5], [0, 3.5], [3.5, 0], [-3.5, 0]]) P.push(boxAt(x + u, y + 20.7, z + v, 1.8, 1.5, 1.8)); P.push(new THREE.BoxGeometry(L, 20, 2.4).rotateY(ry).translate((x + a) / 2, y + 5, (z + b) / 2)); for (let s = 2; s < L; s += 3) P.push(new THREE.BoxGeometry(1.5, 1.4, 2.4).rotateY(ry).translate(x + (a - x) * s / L, y + 15.6, z + (b - z) * s / L)); });
    group(0, 0, 0, [[c, P]], 0);
  }
}
