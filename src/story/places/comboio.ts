/** Carruagem do Metropolitano: caixa de inox com vãos recortados, portas de duas folhas, interior à vista e cabina. */
import * as THREE from 'three';
import type { Place } from '../place';
import { drawn } from '../textures';

const L = 16.4, HW = 1.35;
type R4 = [z0: number, y0: number, w: number, h: number];
function rounded<T extends THREE.Path>(p: T, [x, y, w, h]: R4, r: number): T {
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); return p;
}
const plate = (outer: R4, holes: R4[], d: number, r = 0.02, hr = 0.09) => { const s = rounded(new THREE.Shape(), outer, r); s.holes = holes.map((h) => rounded(new THREE.Path(), h, hr)); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 6 }); };
const gasket = (o: R4, t = 0.032) => plate([o[0] - t * 0.4, o[1] - t * 0.4, o[2] + t * 0.8, o[3] + t * 0.8], [[o[0] + t * 0.6, o[1] + t * 0.6, o[2] - t * 1.2, o[3] - t * 1.2]], 0.02, 0.1, 0.08);

/** `open`: índices das portas abertas, do lado do cais (-x) */
export function carriage(p: Place, X: number, Z: number, open: number[], lit: number, dest: string): void {
  const steel = p.paint('#949a96', 0.36, 0.3), dull = p.paint('#6d7370', 0.55, 0.3), rubber = p.paint('#0d0f10', 0.75), red = p.paint('#8e2a22', 0.42), seat = p.paint('#7d2f2a', 0.6), pole = p.paint('#c3c8c2', 0.22, 0.3), under = p.paint('#171a1a', 0.85), inner = p.paint('#8d9089', 0.6);
  const glass = new THREE.MeshStandardMaterial({ color: '#0c1416', roughness: 0.07, metalness: 0.1, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false });
  // geometria desenhada no plano (z, y) e encostada à parede de lado `s`
  const side = (g: THREE.BufferGeometry, s: number, x = 0) => g.rotateY(-Math.PI / 2).translate(X + s * (HW + x) + (s > 0 ? 0 : 0.05), 0, Z);
  const doors = [0, 2, 4].map((i) => -6.8 + i * 2.72), D = 1.36, wins: R4[] = [];
  for (const q of doors) wins.push([q + D / 2 + 0.36, 0.92, 2.72 * 2 - D - 0.72, 0.86]);
  wins[2] = [doors[2] + D / 2 + 0.36, 0.92, 1.05, 0.86];
  const holes: R4[] = [...doors.map((q): R4 => [q - D / 2, 0.02, D, 1.98]), ...wins];
  for (const s of [-1, 1]) {
    p.add(steel, side(plate([-L / 2 + 0.12, -0.34, L - 0.24, 2.58], holes, 0.05), s));
    // nervuras do inox, faixa vermelha e rufo por baixo da cobertura
    for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const a = i ? doors[i - 1] + D / 2 + 0.06 : -L / 2 + 0.3, b = i < 3 ? doors[i] - D / 2 - 0.06 : L / 2 - 0.3; p.box(steel, X + s * (HW + 0.012), 0.18 + k * 0.085, Z + (a + b) / 2, 0.022, 0.032, b - a); }
    for (let i = 0; i < 4; i++) { const a = i ? doors[i - 1] + D / 2 + 0.02 : -L / 2 + 0.2, b = i < 3 ? doors[i] - D / 2 - 0.02 : L / 2 - 0.2; p.box(red, X + s * (HW + 0.01), 0.62, Z + (a + b) / 2, 0.012, 0.13, b - a); }
    p.box(red, X + s * (HW + 0.012), -0.27, Z, 0.012, 0.1, L - 0.5); p.box(dull, X + s * (HW + 0.02), 2.12, Z, 0.05, 0.05, L - 0.3);
    for (const w of wins) {
      p.add(rubber, side(gasket(w), s, 0.022)); p.add(glass, side(plate(w, [], 0.004, 0.08), s, -0.005), null, p.world, false);
      p.box(steel, X + s * HW, w[1], Z + w[0] + w[2] / 2, 0.03, w[3], 0.045); p.box(rubber, X + s * (HW + 0.01), w[1] + w[3] * 0.68, Z + w[0] + w[2] / 2, 0.02, 0.022, w[2]);
    }
    doors.forEach((q, i) => {
      const away = s < 0 && open.includes(i) ? D / 2 - 0.05 : 0;
      for (const e of [-1, 1]) {
        const z = q + e * (D / 4 + away), w: R4 = [z - 0.21, 0.86, 0.42, 0.86];
        p.add(steel, side(plate([z - D / 4 + 0.004, 0.03, D / 2 - 0.008, 1.95], [w], 0.03, 0.03, 0.07), s, -0.05));
        p.add(rubber, side(gasket(w, 0.026), s, -0.032)); p.add(glass, side(plate(w, [], 0.004, 0.06), s, -0.04), null, p.world, false);
        p.box(rubber, X + s * (HW - 0.03), 0.03, Z + z - e * (D / 4 - 0.008), 0.05, 1.95, 0.018); // borracha do fecho
        p.bar(pole, [X + s * (HW + 0.0), 1.0, Z + z - e * 0.27], [X + s * (HW + 0.0), 1.42, Z + z - e * 0.27], 0.011);
      }
      p.box(dull, X + s * (HW + 0.02), -0.03, Z + q, 0.1, 0.04, D + 0.06); p.box(p.glow(s < 0 && away ? '#e8a23a' : '#5c1a12', away ? 2.5 : 0.4), X + s * (HW + 0.035), 2.06, Z + q, 0.02, 0.035, 0.12);
    });
  }
  // cobertura abaulada, com nervuras e caixas de ventilação
  const roof = new THREE.Shape(), N = 22, arc = (k: number, o = 0): [number, number] => { const a = Math.PI * k, e = 2 / 2.7; return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * (HW + 0.01 + o), 2.2 + Math.sin(a) ** e * (0.42 + o)]; };
  for (let i = 0; i <= N; i++) roof[i ? 'lineTo' : 'moveTo'](...arc(i / N)); for (let i = N; i >= 0; i--) roof.lineTo(...arc(i / N, -0.05)); roof.closePath();
  p.add(dull, new THREE.ExtrudeGeometry(roof, { depth: L - 0.2, bevelEnabled: false }).translate(X, 0, Z - L / 2 + 0.1));
  for (let i = 0; i < 12; i++) { const r = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, k) => { const [a, b] = arc(0.06 + (k / 12) * 0.88, 0.004); return new THREE.Vector3(X + a, b, Z - L / 2 + 0.8 + i * 1.35); })), 24, 0.013, 5); p.add(dull, r); }
  for (const z of [-4.6, 0, 4.6]) { p.box(dull, X, 2.6, Z + z, 1.25, 0.16, 1.9); for (let k = 0; k < 9; k++) p.box(under, X, 2.762, Z + z - 0.76 + k * 0.19, 1.05, 0.006, 0.09); }
  // interior: chão, forro, calha de luz, varões, pegas e bancos aos pares
  p.box('tacto', X, 0, Z, 2.6, 0.03, L - 0.3, 0, '#55595a'); p.box(inner, X, 2.2, Z, 2.3, 0.03, L - 0.4);
  for (const x of [-0.45, 0.45]) p.box(p.glow('#ffd9a0', lit), X + x, 2.17, Z, 0.14, 0.03, L - 1.6);
  doors.forEach((q) => { for (const [x, z] of [[-0.35, 0], [0.35, 0.3]]) p.bar(pole, [X + x, 0, Z + q + z], [X + x, 2.2, Z + q + z], 0.017); });
  for (const x of [-0.72, 0.72]) { p.bar(pole, [X + x, 1.98, Z - L / 2 + 0.6], [X + x, 1.98, Z + L / 2 - 0.6], 0.015); for (let k = 0; k < 20; k++) { const z = Z - L / 2 + 1 + k * 0.75; p.add(pole, new THREE.TorusGeometry(0.055, 0.009, 6, 14).rotateY(Math.PI / 2).translate(X + x, 1.8, z)); p.bar(rubber, [X + x, 1.97, z], [X + x, 1.855, z], 0.008); } }
  const row = (x: number, z: number, f: number) => { p.add(seat, new THREE.BoxGeometry(0.5, 0.06, 0.44, 4, 1, 4).translate(X + x, 0.44, Z + z)); p.add(seat, new THREE.BoxGeometry(0.5, 0.56, 0.05, 4, 4, 1).rotateX(f * -0.14).translate(X + x, 0.76, Z + z - f * 0.23)); p.box(under, X + x, 0.03, Z + z, 0.09, 0.4, 0.3); p.bar(pole, [X + x - 0.22, 1.04, Z + z - f * 0.27], [X + x + 0.22, 1.04, Z + z - f * 0.27], 0.012); };
  for (const w of wins) for (const x of [-0.95, 0.95]) { const c = w[0] + w[2] / 2; if (w[2] > 2) { row(x, c - 0.95, 1); row(x, c - 0.1, -1); row(x, c + 0.95, -1); } else row(x, c, 1); }
  // caixas técnicas, bogies e rodado
  p.box(under, X, -0.5, Z, 2.3, 0.2, L - 0.5); for (const [z, w] of [[-1.6, 2.2], [1.5, 1.7]]) p.box(under, X, -0.92, Z + z, 2, 0.45, w);
  for (const z of [-5.4, 5.4]) { p.box(under, X, -0.78, Z + z, 1.9, 0.16, 2.6); for (const e of [-0.95, 0.95]) for (const x of [-0.8, 0.8]) p.add(dull, new THREE.CylinderGeometry(0.4, 0.4, 0.13, 26).rotateZ(Math.PI / 2).translate(X + x, -0.86, Z + z + e)); }
  // topos: máscara abaulada em planta, para-brisas, faróis e destino
  for (const e of [-1, 1]) {
    const F = Z + e * (L / 2 - 0.12), nose = (x: number) => 0.34 * (1 - Math.abs(x / HW) ** 3.2), put = (y0: number, y1: number, o: number, k: THREE.Material, x0 = -HW, x1 = HW, rake = 0.1) => {
      const g = new THREE.PlaneGeometry(1, 1, 28, 6), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = x0 + (q.getX(i) + 0.5) * (x1 - x0), y = y0 + (q.getY(i) + 0.5) * (y1 - y0), lean = rake * Math.max(0, y - 0.95) ** 1.3; q.setXYZ(i, X + x * e, y, F + e * (nose(x) + o - lean)); } g.computeVertexNormals(); p.add(k, g); };
    put(-0.34, 2.24, 0, steel); put(0.28, 0.72, 0.006, red); put(0.98, 1.92, 0.012, rubber, -1.22, 1.22); put(1.01, 1.89, 0.02, p.paint('#0a1214', 0.06, 0.15), -1.18, -0.02); put(1.01, 1.89, 0.02, p.paint('#0a1214', 0.06, 0.15), 0.02, 1.18); put(1.95, 2.17, 0.012, rubber, -0.72, 0.72); put(-0.62, -0.34, 0.02, under, -HW + 0.04, HW - 0.04);
    const cap = new THREE.Shape(); cap.moveTo(-HW, 0); for (let i = 0; i <= 24; i++) { const x = -HW + (i / 24) * HW * 2; cap.lineTo(x, -(nose(x) - 0.13)); } cap.lineTo(HW, 0.2); cap.lineTo(-HW, 0.2); p.add(dull, new THREE.ExtrudeGeometry(cap, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.12, bevelSegments: 4 }).rotateX(-Math.PI / 2).scale(1, 1, e).translate(X, 2.22, F));
    const map = drawn(512, 72, (g) => { g.fillStyle = '#050505'; g.fillRect(0, 0, 512, 72); g.fillStyle = '#ff9d2e'; g.font = '700 48px monospace'; g.textAlign = 'center'; g.fillText(dest, 256, 53); g.fillStyle = 'rgba(0,0,0,.55)'; for (let i = 0; i < 512; i += 4) g.fillRect(i, 0, 1, 72); for (let i = 0; i < 72; i += 4) g.fillRect(0, i, 512, 1); });
    if (map) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.19), new THREE.MeshBasicMaterial({ map, color: '#c9a27a' })); m.position.set(X, 2.055, F + e * 0.262); if (e < 0) m.rotation.y = Math.PI; p.world.add(m); }
    for (const x of [-0.92, 0.92]) for (const [dx, r, c, k] of [[0, 0.085, '#d9dcd2', 0], [x > 0 ? -0.21 : 0.21, 0.06, '#7a1812', 0]] as const) { const q = x + dx, z = F + e * (nose(q) + 0.012); p.add(rubber, new THREE.CylinderGeometry(r + 0.025, r + 0.03, 0.05, 26).rotateX(Math.PI / 2).translate(X + q, 0.5, z)); p.add(p.paint(c, 0.08, k), new THREE.SphereGeometry(r, 22, 8, 0, 6.283, 0, 1.1).scale(1, 0.45, 1).rotateX((e * Math.PI) / 2).translate(X + q, 0.5, z)); }
    for (const x of [-0.6, 0.6]) { p.bar(rubber, [X + x, 0.98, F + e * (nose(x) + 0.04)], [X + x * 0.45, 1.6, F + e * (nose(x * 0.45) - 0.02)], 0.009); }
    p.add(under, new THREE.CylinderGeometry(0.1, 0.13, 0.42, 16).rotateX(Math.PI / 2).translate(X, -0.62, F + e * 0.46)); p.box(under, X, -0.78, F + e * 0.68, 0.34, 0.3, 0.1);
    for (const x of [-1.1, 1.1]) p.bar(pole, [X + x, 0.72, F + e * (nose(x) + 0.05)], [X + x, 1.5, F + e * (nose(x) + 0.01)], 0.012);
  }
}
