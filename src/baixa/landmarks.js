// Monumentos: modelos simplificados, implantados nas coordenadas do OpenStreetMap.
import * as THREE from 'three';
import { merge, boxAt } from './util.js';
import { ashlar, girdle } from './vaos.js';
import { arco } from './arco.js';
import { estacao, justa, rossio, teatro } from './monumentos.js';
import { limb, ball, cyl } from './cantaria.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .82, ...o });

const figure = (x, y, z, h, arm = 0) => { const k = h / 1.8, L = (a, b, r) => limb(a.map((v, i) => v * k + [x, y, z][i]), b.map((v, i) => v * k + [x, y, z][i]), r * k); return [
  new THREE.CylinderGeometry(.16 * k, .34 * k, 1.05 * k, 10).translate(x, y + .52 * k, z), L([0, 1.0, 0], [0, 1.35, 0], .19), ball(x, y + 1.68 * k, z, .125 * k, 1, 1.2, 1), L([.24, 1.4, 0], [.5 + arm * .1, 1.15 + arm * .5, .15], .06), L([-.24, 1.4, 0], [-.36, .95, .16], .06)]; };
const rider = () => [ // cavalo e cavaleiro, frente = +z, altura ≈ 6 m
  ball(0, 2.75, 0, 1, .72, .8, 1.5), ball(0, 2.9, 1, .75, .85, 1, 1), ball(0, 2.8, -1.05, .82, .88, 1, 1), limb([0, 3.2, 1.35], [0, 4.35, 2], .36), limb([0, 4.4, 2.05], [0, 4.0, 2.75], .22),
  limb([.38, 2.3, 1.1], [.4, 1.55, 1.75], .17), limb([.4, 1.55, 1.75], [.4, .95, 1.45], .11), limb([-.38, 2.3, 1.1], [-.38, .1, 1.15], .15), limb([.42, 2.2, -1.2], [.42, 1.15, -1.5], .19), limb([.42, 1.15, -1.5], [.42, .1, -1.2], .12), limb([-.42, 2.2, -1.2], [-.42, 1.15, -1.7], .19), limb([-.42, 1.15, -1.7], [-.42, .1, -1.6], .12), limb([0, 3, -1.7], [0, 1.5, -2.2], .2),
  limb([0, 3.6, 0], [0, 4.7, .05], .38), ball(0, 5.42, .1, .25, 1, 1.15, 1), limb([.42, 3.5, .2], [.62, 2.2, .35], .17), limb([-.42, 3.5, .2], [-.62, 2.2, .35], .17), limb([.42, 4.75, .05], [.85, 4.3, .7], .13), limb([-.42, 4.75, .05], [-.6, 4.1, .75], .13), new THREE.ConeGeometry(.75, 2, 10, 1).scale(1, 1, .5).translate(0, 4.1, -.45), new THREE.ConeGeometry(.2, .7, 8).translate(0, 5.95, .1)];

/** medalhão do pedestal, em bronze: disco, efígie de perfil em meio relevo e coroa de louros */
const medal = z => {
  const disc = new THREE.LatheGeometry([[.95, 0], [.93, .1], [.88, .16], [.8, .15], [.76, .05]].map(q => new THREE.Vector2(...q)), 56).rotateX(Math.PI / 2).scale(1, 1.18, 1).translate(0, 4.78, z);
  // efígie: relevo de altura, com as massas fundidas umas nas outras (cabeleira, rosto, pescoço, manto)
  const E = [[.0, .2, .27, .34, .2], [.13, .3, .15, .15, .2], [.15, .04, .13, .12, .19], [.27, .15, .055, .075, .19], [.245, .02, .06, .035, .185], [.24, -.045, .055, .03, .18], [.17, -.1, .09, .06, .17], [.03, -.22, .13, .26, .14], [-.16, .36, .17, .15, .19], [-.25, .16, .13, .13, .18], [-.27, -.04, .11, .11, .17], [-.24, -.22, .09, .1, .16], [-.2, -.38, .07, .1, .14], [-.05, -.62, .5, .24, .13], [.2, -.52, .22, .13, .16], [-.3, -.6, .2, .2, .15], [.05, .5, .17, .09, .17]];
  const hgt = (x, y) => { let s = 0; for (const [cx, cy, rx, ry, h] of E) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d < 1) s += Math.exp(26 * h * Math.sqrt(1 - d)) - 1; } let v = Math.log(1 + s) / 26; if (v > .02) { v += .006 * Math.sin((x * .6 + y) * 62) * (x < -.08 && y > -.45 ? 1 : 0); if (y < -.42) v += .009 * Math.sin((x - y * .8) * 34); if (Math.hypot((x - .2) / .034, (y - .17) / .018) < 1) v -= .02; } return v; };
  const N = 120, g = new THREE.PlaneGeometry(1.56, 1.84, N, N), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), k = Math.hypot(x / .77, y / .905); if (k > 1) { q.setX(i, x / k); q.setY(i, y / k); } q.setZ(i, .03 + hgt(q.getX(i), q.getY(i)) * (k < .97 ? 1 : 0)); } g.computeVertexNormals(); g.translate(0, 4.78, z + .01);
  const blade = new THREE.SphereGeometry(1, 8, 6), bp = blade.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setX(i, bp.getX(i) * .042 * (1 - .45 * y)); bp.setZ(i, bp.getZ(i) * .02 + .03 * (1 - y * y) * .5); bp.setY(i, y * .125); } blade.computeVertexNormals();
  const leaf = Array.from({ length: 120 }, (_, i) => { const s = i % 2 ? 1 : -1, k = (i / 6 | 0) / 19, v = (i % 6 >> 1) - 1, a = -1.46 + k * 2.86, R = 1.09 + v * .062; return blade.clone().rotateX(.22).rotateZ(s * (a + v * .6)).translate(s * Math.cos(a) * R, 4.78 + Math.sin(a) * R * 1.17, z + .045 - Math.abs(v) * .015); });
  return [disc, g, ...leaf, boxAt(0, 3.56, z + .04, .4, .2, .14)];
};
/** `art(peça)` devolve a escultura feita por tools/models/estatua.py, ou nada; sem ela ficam as figuras simples
 * @param {(peca: string) => (THREE.BufferGeometry | null)} [art] */
export function buildLandmarks(data, H, scene, colliders, art = () => null) {
  const carve = (name, k, x, y, z, ry = 0) => { const g = art(name); return g && g.clone().scale(k, k, k).rotateY(ry).translate(x, y, z); };
  const lioz = ashlar(std('#c9bea8'), 2.1, .78, true), recesso = ashlar(std('#8f8674'), 40, 40, true), bronze = std('#4b5f55', { roughness: .62, metalness: .3 }), dark = std('#2b332f', { roughness: .5, metalness: .5 });
  bronze.userData.pedra = dark.userData.pedra = true;
  const group = (x, z, ry, parts, y = H(x, z)) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; for (const [mat, list, sombra = true] of parts) { const m = new THREE.Mesh(Array.isArray(list) ? merge(list) : list, mat); m.castShadow = sombra; m.receiveShadow = true; g.add(m); } scene.add(g); return g; };
  const block = (x, z, ry, w, d, ox = 0, oz = 0) => { const c = Math.cos(ry), s = Math.sin(ry), P = (a, b) => [x + (ox + a) * c + (oz + b) * s, z - (ox + a) * s + (oz + b) * c], q = [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)]; for (let i = 0; i < 4; i++) colliders.push([...q[i], ...q[(i + 1) % 4]]); };
  const S = Math.atan2(.295, .955);                     // virado ao rio, no eixo da malha

  arco({ group, block, carve, S, lioz, bronze, recesso });
  { // D. José I
    const steps = []; for (let i = 0; i < 6; i++) steps.push(new THREE.CylinderGeometry(7.6 - i * .75, 7.6 - i * .75, .3, 88).translate(0, .15 + i * .3, 0));
    group(47.8, 388, S, [[lioz, [...steps, boxAt(0, 4.4, 0, 4, 5.4, 6), boxAt(0, 2.1, 0, 5, .8, 7),
      girdle(0, 0, 4, 6, [[2.5, .5], [2.56, .5], [2.66, .36], [2.78, .32], [2.84, .2], [2.98, .16], [3.02, .06], [3.1, 0]]), girdle(0, 0, 4, 6, [[6.5, 0], [6.55, .07], [6.66, .08], [6.72, .16], [6.86, .2], [6.9, .34], [7.02, .4], [7.06, .56], [7.24, .6], [7.34, .7], [7.42, .72], [7.46, .6], [7.56, .34], [7.56, -2]]),
      // almofadas: moldura em relevo nas quatro faces e medalhão coroado virado ao rio
      ...[[0, 3.02, 2.7, 0], [0, -3.02, 2.7, 0], [2.02, 0, 4.6, 1], [-2.02, 0, 4.6, 1]].flatMap(([x, z, w, s]) => [3.42, 6.18].map(y => s ? boxAt(x, y, z, .1, .14, w) : boxAt(x, y, z, w, .14, .1)).concat([-1, 1].map(e => s ? boxAt(x, 4.8, z + e * w / 2, .1, 2.9, .14) : boxAt(x + e * w / 2, 4.8, z, .14, 2.9, .1)))),
       ...(art('dama') ? [boxAt(4.1, 1.2, -.1, 4.2, 2.4, 5), boxAt(-4.1, 1.2, -.1, 4.2, 2.4, 5), ...[4.1, -4.1].flatMap(x => [girdle(x, -.1, 4.2, 5, [[2.12, 0], [2.16, .05], [2.26, .06], [2.32, .15], [2.4, .17], [2.44, .25], [2.56, .27], [2.61, .2], [2.61, -2]]), girdle(x, -.1, 4.2, 5, [[.9, .14], [1.3, .14], [1.36, .06], [1.44, .05], [1.48, 0]])]), carve('triunfo', 1.05, 3.5, 2.6, 0), carve('dama', 1.05, 3.5, 2.6, 0), carve('fama', 1.05, -3.6, 2.6, 0)] : [...figure(-3.4, 1.8, 1, 3.4), ...figure(3.4, 1.8, 1, 3.4), ball(3.6, 3, -1.2, 1.3, .7, 1, 1.4), ball(-3.6, 2.9, -1.2, 1.2, .7, 1, 1.4)])]], [bronze, medal(3.02)], [bronze, art('rei') ? [carve('rei', 1.22, 0, 7.5, 0)] : rider().map(g => g.scale(1.12, 1.12, 1.12).translate(0, 7.5, 0))]]); for (let i = 0; i < 16; i++) { const p = (k) => [47.8 + Math.cos(k * Math.PI / 8) * 7.65, 388 + Math.sin(k * Math.PI / 8) * 7.65]; colliders.push([...p(i), ...p(i + 1)]); } // o degrau de baixo
  }
  const metal = std('#7b807c', { roughness: .5, metalness: .15 }), creme = std('#d8c9a4', { roughness: .8 }), glass = std('#161b1e', { roughness: .12, metalness: .2 }), wood = std('#3a3029', { roughness: .6 }); for (const m of [metal, creme, glass, wood]) m.userData.pedra = true;
  const kit = { group, block, carve, S, H, scene, lioz, recesso, bronze, iron: metal, creme, glass, wood, std }; 
  // cada praça só se desenha de onde se pode ver: as casas tapam o resto
  const alcance = [], longe = (f, R) => { const n = scene.children.length; f(kit); for (const o of scene.children.slice(n)) { const r = o.userData.miudo ?? R; if (r) { if (o.isInstancedMesh) o.computeBoundingSphere(); const c = o.isInstancedMesh ? o.boundingSphere.center : o.position; alcance.push([o, c.x, c.z, r]); } } };
  longe(rossio, 300); longe(justa, 430); longe(teatro, 320); longe(estacao, 260);
  group(-55.9, -287.5, S, [[lioz, [boxAt(0, .3, 0, 8, .6, 9), boxAt(0, 2.6, 0, 3.4, 4.4, 5.6), boxAt(0, 5, 0, 3.9, .5, 6)]], [bronze, art('rei') ? [carve('rei', 1.05, 0, 5.2, 0)] : rider().map(g => g.scale(.95, .95, .95).translate(0, 5.2, 0))]]); block(-55.9, -287.5, S, 8, 9);

  { // Cais das Colunas
    const P = []; for (const p of data.pillars) if (p[1] > 500 && p[1] < 520) P.push(cyl(p[0], -1.5, p[1], 1, 1, 2.2, 14), cyl(p[0], .5, p[1], .62, .54, 5.2, 16), cyl(p[0], 5.7, p[1], .75, .75, .4, 16), ball(p[0], 6.6, p[1], .62));
    group(0, 0, 0, [[lioz, P]], 0); const st = []; for (let i = 0; i < 14; i++) st.push(boxAt(0, -.2, i * 2.2, 26, .5, .5)); const g = group(80, 484, S, [[lioz, st.map((q, i) => q.translate(0, H(80 + .295 * i * 2.2, 484 + .955 * i * 2.2) - 0, 0))]], 0);
  }
  { // Castelo de São Jorge, silhueta na colina
    const c = std('#b9a684', { roughness: 1 }), P = [], pts = [[262, -372], [300, -385], [338, -362], [345, -318], [318, -285], [276, -300], [255, -335]];
    pts.forEach(([x, z], i) => { const [a, b] = pts[(i + 1) % pts.length], L = Math.hypot(a - x, b - z), y = Math.min(H(x, z), H(a, b)), ry = Math.atan2(-(b - z), a - x); P.push(boxAt(x, y + 8, z, 9, 24, 9)); for (const [u, v] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5], [0, -3.5], [0, 3.5], [3.5, 0], [-3.5, 0]]) P.push(boxAt(x + u, y + 20.7, z + v, 1.8, 1.5, 1.8)); P.push(new THREE.BoxGeometry(L, 20, 2.4).rotateY(ry).translate((x + a) / 2, y + 5, (z + b) / 2)); for (let s = 2; s < L; s += 3) P.push(new THREE.BoxGeometry(1.5, 1.4, 2.4).rotateY(ry).translate(x + (a - x) * s / L, y + 15.6, z + (b - z) * s / L)); });
    group(0, 0, 0, [[c, P]], 0);
  }
  /** chamar de vez em quando com a posição de quem vê */
  return (x, z, k = 1) => { for (const [o, a, b, r] of alcance) o.visible = Math.hypot(a - x, b - z) < r * k; };
}
