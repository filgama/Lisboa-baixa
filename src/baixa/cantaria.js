// Peças de cantaria e de escultura que os monumentos partilham.
import * as THREE from 'three';
import { boxAt } from './util.js';

export const cyl = (x, y, z, r0, r1, h, n = 16) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
export const ball = (x, y, z, r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z);
export const limb = (a, b, r) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CapsuleGeometry(r, d.length(), 3, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
/** capitel compósito: sino, duas coroas de acanto, volutas nos quatro cantos e ábaco */
export const capital = (x, y, z) => {
  const o = [new THREE.LatheGeometry([[.56, 0], [.6, .05], [.57, .1], [.55, .3], [.6, .8], [.72, 1.12], [.8, 1.2]].map(q => new THREE.Vector2(...q)), 24).translate(x, y, z), boxAt(x, y + 1.31, z, 1.78, .16, 1.78), boxAt(x, y + 1.42, z, 1.9, .08, 1.9)];
  const leaf = h => { const g = new THREE.PlaneGeometry(.4, h, 4, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h + .5, u = p.getX(i) / .2; p.setXYZ(i, p.getX(i) * (.95 - .75 * t ** 4) * (1 + .1 * Math.sin(t * 26)), t * h - (t > .82 ? (t - .82) * h * 1.7 : 0), .03 + .06 * (1 - u * u) + (t ** 3) * .26); } g.computeVertexNormals(); const b = g.clone(), ix = b.index.array; for (let i = 0; i < ix.length; i += 3) { const k = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = k; } b.computeVertexNormals(); return [g, b]; };
  for (const [h, off, r] of [[.58, 0, .56], [.98, .5, .55]]) for (const g of leaf(h)) for (let i = 0; i < 8; i++) o.push(g.clone().translate(0, .08, r).rotateY((i + off) * Math.PI / 4).translate(x, y, z));
  for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2, pts = Array.from({ length: 26 }, (_, k) => { const t = k / 25 * 10.5, r = .25 * (1 - k / 29); return new THREE.Vector3(0, 1.02 + Math.cos(t) * r, .98 + Math.sin(t) * r); }); o.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .055, 5).rotateY(a).translate(x, y, z)); }
  return o;
};
/** escudo com as quinas, coroa e ramos */
export const arms = (x, y, z, k = 1) => {
  const sh = r => { const q = new THREE.Shape(); q.moveTo(-r, r * 1.1); q.lineTo(r, r * 1.1); q.lineTo(r, -r * .25); q.quadraticCurveTo(r, -r * 1.15, 0, -r * 1.4); q.quadraticCurveTo(-r, -r * 1.15, -r, -r * .25); q.closePath(); return q; };
  const ext = (q, d, z0) => new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, z0), o = [ext(sh(1.05), .16, 0), ext(sh(.62), .1, .2)];
  for (const [a, b] of [[0, 0], [0, .38], [0, -.4], [-.33, 0], [.33, 0]]) o.push(ext(sh(.11), .04, .36).translate(a, b, 0));
  for (const [a, b] of [[-.83, .95], [0, .95], [.83, .95], [-.83, .1], [.83, .1], [-.6, -.8], [.6, -.8]]) o.push(boxAt(a, b, .26, .2, .24, .14), boxAt(a, b + .15, .26, .26, .07, .16));
  o.push(new THREE.CylinderGeometry(.62, .56, .2, 20).scale(1, 1, .5).translate(0, 1.36, .16)); for (let i = 0; i < 5; i++) { const a = -.5 + i * .25; o.push(limb([a, 1.45, .2], [a * 1.25, 1.8, .2], .06), limb([a * 1.25, 1.8, .2], [a * .2, 2.08, .2], .05)); } o.push(ball(0, 2.18, .2, .11));
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const a = -1.3 + i * .22, R = 1.5; o.push(new THREE.SphereGeometry(.2, 8, 6).scale(.4, 1.3, .3).rotateZ(s * (a + .5)).translate(s * Math.cos(a) * R, Math.sin(a) * R - .1, .12), new THREE.SphereGeometry(.17, 8, 6).scale(.4, 1.3, .3).rotateZ(s * (a - .5)).translate(s * Math.cos(a) * (R + .16), Math.sin(a) * (R + .1) - .1, .08)); }
  return o.map(g => g.scale(k, k, k).translate(x, y, z));
};
