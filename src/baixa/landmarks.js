// Monumentos: modelos simplificados, implantados nas coordenadas do OpenStreetMap.
import * as THREE from 'three';
import { merge, boxAt } from './util.js';
import { aligeirar, ashlar, encardir, girdle } from './vaos.js';
import { arco } from './arco.js';
import { carmo, estacao, justa, rossio, se, teatro } from './monumentos.js';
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
 * @param {(peca: string) => (THREE.BufferGeometry | null)} [art]
 * @param {boolean} [cais] falso onde o lugar já traz o seu próprio Cais das Colunas */
export function buildLandmarks(data, H, scene, colliders, art = () => null, cais = true) {
  const carve = (name, k, x, y, z, ry = 0) => { const g = art(name); return g && g.clone().scale(k, k, k).rotateY(ry).translate(x, y, z); };
  const lioz = ashlar(std('#cdc3b2'), 2.1, .78, true), recesso = ashlar(std('#8f8674'), 40, 40, true), bronze = std('#4b5f55', { roughness: .62, metalness: .3 }), dark = std('#2b332f', { roughness: .5, metalness: .5 });
  bronze.userData.pedra = dark.userData.pedra = true;
  const leves = [], group = (x, z, ry, parts, y = H(x, z)) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; for (const [mat, list, sombra = true] of parts) { const m = new THREE.Mesh(Array.isArray(list) ? merge(list) : list, mat); if ((mat === lioz || mat === recesso) && m.geometry.attributes.position.count > 3000) encardir(m.geometry); if (m.geometry.attributes.position.count > 24000) { m.geometry.computeBoundingSphere(); const { center: c, radius } = m.geometry.boundingSphere, C = Math.cos(ry), Q = Math.sin(ry); leves.push([m, m.geometry, aligeirar(m.geometry), x + c.x * C + c.z * Q, z - c.x * Q + c.z * C, radius]); } m.castShadow = sombra; m.receiveShadow = true; g.add(m); } scene.add(g); return g; };
  const block = (x, z, ry, w, d, ox = 0, oz = 0) => { const c = Math.cos(ry), s = Math.sin(ry), P = (a, b) => [x + (ox + a) * c + (oz + b) * s, z - (ox + a) * s + (oz + b) * c], q = [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)]; for (let i = 0; i < 4; i++) colliders.push([...q[i], ...q[(i + 1) % 4]]); };
  const S = Math.atan2(.295, .955);                     // virado ao rio, no eixo da malha

  arco({ group, block, carve, S, lioz, bronze, recesso });
  { // D. José I
    const steps = []; for (let i = 0; i < 6; i++) steps.push(new THREE.CylinderGeometry(7.6 - i * .75, 7.6 - i * .75, .3, 88).translate(0, .15 + i * .3, 0));
    group(47.8, 388, S, [[lioz, [...steps, boxAt(0, 4.4, 0, 4, 5.4, 6), boxAt(0, 2.1, 0, 5, .8, 7),
      girdle(0, 0, 4, 6, [[2.5, .5], [2.56, .5], [2.66, .36], [2.78, .32], [2.84, .2], [2.98, .16], [3.02, .06], [3.1, 0]]), girdle(0, 0, 4, 6, [[6.5, 0], [6.55, .07], [6.66, .08], [6.72, .16], [6.86, .2], [6.9, .34], [7.02, .4], [7.06, .56], [7.24, .6], [7.34, .7], [7.42, .72], [7.46, .6], [7.56, .34], [7.56, -2]]),
      // almofadas: moldura em relevo nas quatro faces e medalhão coroado virado ao rio
      ...[[0, 3.02, 2.7, 0], [0, -3.02, 2.7, 0], [2.02, 0, 4.6, 1], [-2.02, 0, 4.6, 1]].flatMap(([x, z, w, s]) => [3.42, 6.18].map(y => s ? boxAt(x, y, z, .1, .14, w) : boxAt(x, y, z, w, .14, .1)).concat([-1, 1].map(e => s ? boxAt(x, 4.8, z + e * w / 2, .1, 2.9, .14) : boxAt(x + e * w / 2, 4.8, z, .14, 2.9, .1)))),
       ...(art('dama') ? [boxAt(4.1, 1.2, -.1, 4.2, 2.4, 5), boxAt(-4.1, 1.2, -.1, 4.2, 2.4, 5), ...[4.1, -4.1].flatMap(x => [girdle(x, -.1, 4.2, 5, [[2.12, 0], [2.16, .05], [2.26, .06], [2.32, .15], [2.4, .17], [2.44, .25], [2.56, .27], [2.61, .2], [2.61, -2]]), girdle(x, -.1, 4.2, 5, [[.9, .14], [1.3, .14], [1.36, .06], [1.44, .05], [1.48, 0]])]), carve('triunfo', 1.05, 3.5, 2.6, 0), carve('dama', 1.05, 3.5, 2.6, 0), carve('fama', 1.05, -3.6, 2.6, 0)] : [...figure(-3.4, 1.8, 1, 3.4), ...figure(3.4, 1.8, 1, 3.4), ball(3.6, 3, -1.2, 1.3, .7, 1, 1.4), ball(-3.6, 2.9, -1.2, 1.2, .7, 1, 1.4)])]], [bronze, medal(3.02)], [bronze, art('rei') ? [carve('rei', 1.42, 0, 7.6, -.1)] : rider().map(g => g.scale(1.12, 1.12, 1.12).translate(0, 7.5, 0))]]); for (let i = 0; i < 16; i++) { const p = (k) => [47.8 + Math.cos(k * Math.PI / 8) * 7.65, 388 + Math.sin(k * Math.PI / 8) * 7.65]; colliders.push([...p(i), ...p(i + 1)]); } // o degrau de baixo
  }
  const metal = std('#6c6a61', { roughness: .55, metalness: .15 }), creme = std('#d8c9a4', { roughness: .8 }), glass = std('#161b1e', { roughness: .12, metalness: .2 }), wood = std('#3a3029', { roughness: .6 }); for (const m of [metal, creme, glass, wood]) m.userData.pedra = true;
  const kit = { group, block, carve, S, H, scene, lioz, recesso, bronze, iron: metal, creme, glass, wood, std, pedra: ashlar(std('#c9bda3'), 2.1, .62, true) }; 
  // cada praça só se desenha de onde se pode ver: as casas tapam o resto
  const alcance = [], longe = (f, R) => { const n = scene.children.length; f(kit); for (const o of scene.children.slice(n)) { const r = o.userData.miudo ?? R; if (o.isInstancedMesh) { o.computeBoundingSphere(); const g = o.geometry, s = o.boundingSphere; if ((g.index?.count ?? g.attributes.position.count) * o.count > 9e4) leves.push([o, g, aligeirar(g, .07), s.center.x, s.center.z, Math.min(s.radius, 14)]); } if (r) { const c = o.isInstancedMesh ? o.boundingSphere.center : o.position; alcance.push([o, c.x, c.z, r]); } } };
  longe(rossio, 300); longe(justa, 430); longe(carmo, 430); longe(teatro, 320); longe(estacao, 260); longe(se, 520);
  group(-55.9, -287.5, S, [[lioz, [...[0, 1, 2].map(i => boxAt(0, .15 + i * .2, 0, 8 - i * .9, .3, 9 - i * .9)), boxAt(0, 2.9, 0, 3.3, 4.6, 5.5),
      girdle(0, 0, 3.3, 5.5, [[.6, .5], [.8, .5], [.92, .34], [1.05, .3], [1.12, .12], [1.3, 0]]), girdle(0, 0, 3.3, 5.5, [[4.5, 0], [4.54, .06], [4.66, .08], [4.74, .24], [4.9, .28], [4.98, .42], [5.14, .44], [5.2, .3], [5.22, -2]]),
      ...[-1, 1].flatMap(e => [[1.62, 1.75, 4.2], [4.18, 1.75, 4.2]].map(([y]) => boxAt(e * 1.66, y, 0, .07, .1, 4.5)).concat([-2.2, 2.2].map(z => boxAt(e * 1.66, 2.9, z, .07, 2.6, .1)))), ...[-1, 1].flatMap(e => [1.62, 4.18].map(y => boxAt(0, y, e * 2.76, 2.4, .1, .07)).concat([-1.15, 1.15].map(x => boxAt(x, 2.9, e * 2.76, .1, 2.6, .07))))]], [bronze, [0, Math.PI].flatMap(a => medal(2.76).map(g => g.clone().translate(0, -1.9, 0).rotateY(a)))], [bronze, art('rei') ? [carve('rei', 1.12, 0, 5.3, -.1)] : rider().map(g => g.scale(.95, .95, .95).translate(0, 5.2, 0))]]); block(-55.9, -287.5, S, 8, 9);

  if (cais) { // Cais das Colunas: escadaria de lioz a toda a largura, a descer até à maré entre as duas colunas
    const N = 18, D = 34 / N, at = (s, l) => [78 + .295 * s + .955 * l, 478 + .955 * s - .295 * l], L = data.land;
    const dry = (x, z) => { let c = false; for (let i = 0, j = L.length - 2; i < L.length; j = i, i += 2) if (L[i + 1] > z !== L[j + 1] > z && x < (L[j] - L[i]) * (z - L[i + 1]) / (L[j + 1] - L[i + 1]) + L[i]) c = !c; return c; };
    // largura de cada degrau, medida na linha da margem
    const span = s => { let a = null, b = null; for (let l = -17.5; l <= 17.6; l += .25) if (dry(...at(s, l))) { a ??= l; b = l; } return a === null ? null : [a - .3, b + .3]; };
    const lodo = ashlar(std('#6d6f54', { roughness: .7 }), 2.4, D / 2, true), seco = [], verde = [], guarda = [], col = [];
    for (let i = -1; i < N; i++) {
      const s0 = i * D, u = span(Math.max(.1, s0)), v = span(s0 + D), w = u && v ? [Math.max(u[0], v[0]), Math.min(u[1], v[1])] : u || v; if (!w) continue;
      const m = s0 + D / 2, y = i < 0 ? 3.46 : H(...at(m, Math.max(w[0], Math.min(w[1], 0)))) + .02, W = w[1] - w[0];
      // o cobertor sai dois dedos do espelho: é essa sombra que desenha o degrau
      const lista = y < .95 ? verde : seco; for (const g of [new THREE.BoxGeometry(W, .1, D + .06).translate(0, y - .05, .03), new THREE.BoxGeometry(W, 1.1, D).translate(0, y - .65, 0)]) lista.push(g.translate((w[0] + w[1]) / 2, 0, m));
    }
    // guardas baixas a seguir a margem e, a poente, o muro que segura o terrapleno
    for (let i = 0; i < L.length; i += 2) { const p = [L[i], L[i + 1]], q = [L[(i + 2) % L.length], L[(i + 3) % L.length]], f = ([x, z]) => [(x - 78) * .295 + (z - 478) * .955, (x - 78) * .955 - (z - 478) * .295], [s0, l0] = f(p), [s1, l1] = f(q); if (Math.min(s0, s1) < 1 || Math.max(s0, s1) > 36 || Math.max(Math.abs(l0), Math.abs(l1)) > 19) continue; if (Math.min(s0, s1) > 33.5) continue; const ln = Math.hypot(q[0] - p[0], q[1] - p[1]), ya = H(...p), yb = H(...q), g = new THREE.BoxGeometry(ln + .5, 1.3, .6), c = new THREE.BoxGeometry(ln + .56, .14, .74).translate(0, .7, 0); guarda.push(new THREE.BoxGeometry(ln + .5, Math.min(ya, yb) + 1.4, .62).rotateY(Math.atan2(-(q[1] - p[1]), q[0] - p[0])).translate((p[0] + q[0]) / 2, (Math.min(ya, yb) - 1) / 2, (p[1] + q[1]) / 2)); for (const k of [g, c]) guarda.push(k.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.atan2(yb - ya, ln))).rotateY(Math.atan2(-(q[1] - p[1]), q[0] - p[0])).translate((p[0] + q[0]) / 2, (ya + yb) / 2, (p[1] + q[1]) / 2)); }
    { let fim = 0; while (fim < 30 && dry(...at(fim, -17.8))) fim += .5; if (fim > 1) { const [x, z] = at(fim / 2, -17.9); guarda.push(new THREE.BoxGeometry(.7, 4, fim + .6).rotateY(S).translate(x, 1.95, z), new THREE.BoxGeometry(.86, .16, fim + .7).rotateY(S).translate(x, 4, z)); } }
    for (const p of data.pillars) if (p[1] > 500 && p[1] < 520) { const [x, z] = p; col.push(boxAt(x, .1, z, 2.3, 2.4, 2.3).translate(-x, 0, -z).rotateY(S).translate(x, 0, z), cyl(x, 1.3, z, .92, .8, .3, 24)); for (let i = 0; i < 5; i++) col.push(cyl(x, 1.6 + i * 1.02, z, .66 - i * .015, .65 - i * .015, 1.0, 24), cyl(x, 2.6 + i * 1.02, z, .62 - i * .015, .62 - i * .015, .02, 24)); col.push(cyl(x, 6.7, z, .6, .84, .22, 24), boxAt(x, 7.02, z, 1.7, .22, 1.7).translate(-x, 0, -z).rotateY(S).translate(x, 0, z), cyl(x, 7.13, z, .5, .36, .3, 20), ball(x, 7.95, z, .56)); }
    group(78, 478, S, [[ashlar(std('#c9bea8'), 2.4, D / 2, true), seco], [lodo, verde]], 0); group(0, 0, 0, [[lioz, [...guarda, ...col]]], 0);
  }
  { // Castelo de São Jorge, silhueta na colina
    const c = ashlar(std('#b9a684', { roughness: 1 }), 2.2, .7, true), P = [], pts = [[262, -372], [300, -385], [338, -362], [345, -318], [318, -285], [276, -300], [255, -335]];
    pts.forEach(([x, z], i) => { const [a, b] = pts[(i + 1) % pts.length], L = Math.hypot(a - x, b - z), y = Math.min(H(x, z), H(a, b)), ry = Math.atan2(-(b - z), a - x); P.push(boxAt(x, y + 8, z, 9, 24, 9)); for (const [u, v] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5], [0, -3.5], [0, 3.5], [3.5, 0], [-3.5, 0]]) P.push(boxAt(x + u, y + 20.7, z + v, 1.8, 1.5, 1.8)); P.push(new THREE.BoxGeometry(L, 20, 2.4).rotateY(ry).translate((x + a) / 2, y + 5, (z + b) / 2)); for (let s = 2; s < L; s += 3) P.push(new THREE.BoxGeometry(1.5, 1.4, 2.4).rotateY(ry).translate(x + (a - x) * s / L, y + 15.6, z + (b - z) * s / L)); });
    group(0, 0, 0, [[c, P]], 0);
  }
  /** chamar de vez em quando com a posição de quem vê */
  return (x, z, k = 1) => { for (const [o, a, b, r] of alcance) o.visible = Math.hypot(a - x, b - z) < r * k; for (const [m, perto, longe, a, b, r] of leves) { const d = Math.hypot(a - x, b - z) - r, l = m.geometry === longe; if (l ? d < 62 : d > 68) m.geometry = l ? perto : longe; } };
}
