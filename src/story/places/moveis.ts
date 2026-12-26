/** Marcenaria: secretárias, mesas, armários e a bilheteira, com almofadas, gavetas, puxadores e pés torneados. */
import { peca } from '../../ue5/models/pecas';
import * as THREE from 'three';
import type { Place } from '../place';
import { drawn } from '../textures';

const soft = (w: number, h: number, d: number, b = 0.008) => { const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); const k = Math.min(b, d * 0.4); return new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - k * 2), bevelEnabled: true, bevelSize: b, bevelThickness: k, bevelSegments: 2 }).translate(0, 0, -d / 2 + k); };
/** oficina: tudo em coordenadas da peça, com a frente para +z e y a contar do chão */
class Bench {
  readonly m: THREE.Matrix4;
  constructor(readonly p: Place, x: number, y: number, z: number, ry: number, readonly tint: string) { this.m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); }
  put(s: Parameters<Place['add']>[0], g: THREE.BufferGeometry, tint: string | null = null, cast = true): void { this.p.add(s, g.applyMatrix4(this.m), tint, this.p.world, cast); }
  slab(x: number, y: number, z: number, w: number, h: number, d: number, tint = this.tint, b = 0.008): void { this.put('madeira', soft(w, h, d, b).translate(x, y + h / 2, z), tint); }
  /** porta ou gaveta: moldura saliente, almofada e puxador */
  panel(x: number, y: number, z: number, w: number, h: number, face = 1, pull: 'botao' | 'concha' | null = null, tint = this.tint): void {
    const f = Math.min(0.055, h * 0.24), k = (dx: number, dy: number, a: number, c: number, t: number, col: string) => this.put('madeira', soft(a, c, t, 0.006).translate(x + dx, y + h / 2 + dy, z + face * t / 2), col);
    k(0, 0, w, h, 0.012, tint);
    for (const e of [-1, 1]) { k((e * (w - f)) / 2, 0, f, h, 0.026, tint); k(0, (e * (h - f)) / 2, w - f * 1.6, f, 0.026, tint); }
    if (h > 0.3) k(0, 0, w - f * 3.2, h - f * 3.2, 0.022, tint);
    if (pull === 'botao') this.put('latao', new THREE.SphereGeometry(0.014, 12, 8).translate(x, y + h / 2, z + face * 0.045));
    if (pull === 'concha') { this.put('latao', new THREE.TorusGeometry(0.036, 0.006, 6, 16, Math.PI).rotateZ(Math.PI).translate(x, y + h / 2 + 0.008, z + face * 0.04)); for (const e of [-1, 1]) this.put('latao', new THREE.SphereGeometry(0.01, 8, 6).translate(x + e * 0.036, y + h / 2 + 0.01, z + face * 0.032)); }
  }
}
const footprint = (p: Place, x: number, z: number, w: number, d: number, ry: number) => p.block(x, z, w, d, ry);
/** secretária de dois corpos; `w` é o comprimento, a frente das gavetas olha para +z local */
export function desk(p: Place, x: number, y: number, z: number, w: number, h: number, d: number, ry: number, tint = '#6b4a2e'): void {
  const b = new Bench(p, x, y, z, ry, tint), k = Math.min(0.46, w * 0.3); footprint(p, x, z, w, d, ry);
  b.slab(0, h - 0.035, 0, w + 0.05, 0.035, d + 0.05, tint, 0.012); b.slab(0, h - 0.05, 0, w, 0.018, d, tint);
  for (const e of [-1, 1]) {
    const c = (e * (w - k)) / 2, n = 3, f = (h - 0.05 - 0.09) / n; b.slab(c, 0.07, -0.01, k, h - 0.12, d - 0.05); b.slab(c, 0, 0, k + 0.02, 0.075, d - 0.02);
    for (let i = 0; i < n; i++) b.panel(c, 0.085 + i * f, d / 2 - 0.036, k - 0.03, f - 0.016, 1, 'concha');
    // costas e topo, também almofadados
    b.panel(c, 0.09, -d / 2 + 0.016, k - 0.03, h - 0.17, -1);
  }
  b.panel(0, h - 0.17, d / 2 - 0.036, w - k * 2 - 0.02, 0.115, 1, 'concha'); b.panel(0, 0.2, -d / 2 + 0.05, w - k * 2, h - 0.27, -1);
}
/** mesa de pés torneados */
export function table(p: Place, x: number, y: number, z: number, w: number, h: number, d: number, ry: number, tint = '#7a5433'): void {
  const b = new Bench(p, x, y, z, ry, tint); footprint(p, x, z, w, d, ry);
  b.slab(0, h - 0.032, 0, w, 0.032, d, tint, 0.012); for (const e of [-1, 1]) { b.slab(0, h - 0.13, e * (d / 2 - 0.1), w - 0.22, 0.1, 0.022); b.slab(e * (w / 2 - 0.1), h - 0.13, 0, 0.022, 0.1, d - 0.22); }
  const H = h - 0.032, prof = [[0.018, 0], [0.026, 0.02], [0.03, 0.05], [0.02, 0.09], [0.024, 0.3], [0.036, 0.46], [0.022, 0.5], [0.04, 0.53], [0.024, 0.56], [0.024, 0.6]].map(([r, t]) => new THREE.Vector2(r, (t / 0.6) * (H - 0.13)));
  for (const a of [-1, 1]) for (const c of [-1, 1]) { b.put('madeira', new THREE.LatheGeometry(prof, 16).translate(a * (w / 2 - 0.1), 0, c * (d / 2 - 0.1)), tint); b.slab(a * (w / 2 - 0.1), H - 0.13, c * (d / 2 - 0.1), 0.066, 0.13, 0.066); }
}
/** armário ou cómoda de `n` portas; baixo leva gavetas */
export function cabinet(p: Place, x: number, y: number, z: number, w: number, h: number, d: number, ry: number, tint = '#5d4028', n = 2): void {
  const b = new Bench(p, x, y, z, ry, tint), low = h < 1.2, k = (w - 0.05) / n; footprint(p, x, z, w, d, ry);
  b.slab(0, 0.06, 0, w, h - 0.1, d - 0.03); b.slab(0, 0, 0, w + 0.02, 0.07, d); b.slab(0, h - 0.05, 0.005, w + 0.05, 0.022, d + 0.03); b.slab(0, h - 0.028, 0.01, w + 0.09, 0.028, d + 0.06, tint, 0.012);
  if (low) { const rows = Math.max(2, Math.round((h - 0.12) / 0.22)), f = (h - 0.14) / rows; for (let i = 0; i < rows; i++) for (const e of w > 1 ? [-1, 1] : [0]) b.panel((e * w) / 4, 0.08 + i * f, d / 2 - 0.016, (w > 1 ? w / 2 : w) - 0.03, f - 0.012, 1, 'concha'); }
  else for (let i = 0; i < n; i++) { const c = -w / 2 + 0.025 + k * (i + 0.5), cut = (h - 0.16) * 0.42; b.panel(c, 0.08, d / 2 - 0.016, k - 0.01, cut); b.panel(c, 0.08 + cut + 0.008, d / 2 - 0.016, k - 0.01, h - 0.17 - cut); b.put('latao', new THREE.SphereGeometry(0.015, 12, 8).translate(c + (i % 2 ? -1 : 1) * (k / 2 - 0.05), 0.08 + cut + 0.12, d / 2 + 0.035)); }
  for (const e of [-1, 1]) { const g = soft(d * 0.68, h * 0.72, 0.014, 0.006).rotateY(Math.PI / 2).translate(e * (w / 2 + 0.004), h * 0.5, 0); b.put('madeira', g, tint); }
}
/** bilheteira de estação antiga: guiché envidraçado, balcão de latão, tabela de preços e cornija */
export function booth(p: Place, x: number, y: number, z: number, w: number, h: number, d: number, ry: number): void {
  const tint = '#4e5a44', trim = '#8a6a42', b = new Bench(p, x, y, z, ry, tint), F = d / 2, sill = 1.02, top = 1.92, gw = w * 0.52; footprint(p, x, z, w, d, ry);
  // corpo: quatro painéis à volta de um interior escuro
  b.slab(0, 0, -0.02, w, 0.14, d + 0.02, trim); b.slab(0, 0.1, 0, w - 0.04, sill - 0.1, d - 0.06); b.slab(0, top, 0, w - 0.04, h - top, d - 0.06); b.slab(0, sill, -d / 2 + 0.08, w - 0.04, top - sill, 0.1);
  for (const e of [-1, 1]) { b.slab(e * (w / 2 - 0.06), sill, 0, 0.08, top - sill, d - 0.06); b.slab(e * (w / 2 - (w - gw) / 4), sill, F - 0.07, (w - gw) / 2 - 0.04, top - sill, 0.07); b.slab(e * (w / 2 - 0.04), 0.12, F - 0.02, 0.09, h - 0.2, 0.05, trim); }
  for (let i = 0; i < 3; i++) b.panel(-w / 2 + 0.1 + ((w - 0.2) / 3) * (i + 0.5), 0.2, F - 0.03, (w - 0.2) / 3 - 0.03, 0.72);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const g = (y0: number, q: number) => { const f = soft((d - 0.2) / 2 - 0.05, q, 0.02, 0.008).rotateY(Math.PI / 2).translate(s * (w / 2 - 0.012), y0 + q / 2, (i - 0.5) * ((d - 0.2) / 2)); b.put('madeira', f, tint); }; g(0.22, 0.7); g(1.1, 1.0); }
  // cornija e frontão
  b.slab(0, h, 0.02, w + 0.1, 0.05, d + 0.12, trim, 0.012); b.slab(0, h + 0.05, 0.03, w + 0.2, 0.045, d + 0.22, trim, 0.016); b.slab(0, h - 0.1, 0.01, w + 0.03, 0.03, d + 0.03, trim);
  // guiché: arco, vidro sujo com fresta, varões e luz quente lá dentro
  const s = new THREE.Shape(); s.moveTo(-gw / 2 - 0.05, sill); s.lineTo(gw / 2 + 0.05, sill); s.lineTo(gw / 2 + 0.05, top + 0.04); s.lineTo(-gw / 2 - 0.05, top + 0.04); s.closePath(); const o = new THREE.Path(); o.moveTo(-gw / 2, sill + 0.02); o.lineTo(gw / 2, sill + 0.02); o.lineTo(gw / 2, top - 0.24); o.quadraticCurveTo(gw / 2, top - 0.03, 0, top - 0.02); o.quadraticCurveTo(-gw / 2, top - 0.03, -gw / 2, top - 0.24); o.closePath(); s.holes = [o];
  b.put('madeira', new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, F - 0.03), trim);
  b.put(p.paint('#17130c', 1), new THREE.BoxGeometry(w - 0.2, top - sill, 0.02).translate(0, (sill + top) / 2, -d / 2 + 0.15)); b.put(p.glow('#ffb765', 1.2), new THREE.SphereGeometry(0.05, 14, 10).translate(0.12, top - 0.2, 0));
  for (let i = 0; i < 12; i++) b.put('papel', new THREE.BoxGeometry(0.07, 0.1, 0.05).translate(-gw / 2 + 0.05 + (i % 6) * 0.13, sill + 0.35 + Math.floor(i / 6) * 0.2, -d / 2 + 0.2), i % 3 ? '#c9b07a' : '#a8543a');
  b.put(new THREE.MeshStandardMaterial({ color: '#a9b8a4', roughness: 0.12, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }), new THREE.PlaneGeometry(gw, top - sill - 0.2).translate(0, (sill + top) / 2 + 0.1, F - 0.02), null, false);
  for (let i = 0; i <= 6; i++) b.put('latao', new THREE.CylinderGeometry(0.006, 0.006, top - sill - 0.22, 8).translate(-gw / 2 + 0.03 + (i / 6) * (gw - 0.06), (sill + top) / 2 + 0.07, F - 0.005)); b.put('latao', new THREE.CylinderGeometry(0.008, 0.008, gw, 8).rotateZ(Math.PI / 2).translate(0, sill + 0.19, F - 0.005));
  b.slab(0, sill - 0.03, F + 0.09, gw + 0.24, 0.04, 0.26, trim, 0.012); b.put('latao', new THREE.CylinderGeometry(0.075, 0.075, 0.008, 24).translate(0, sill + 0.014, F + 0.08)); for (const e of [-1, 1]) b.slab(e * (gw / 2), sill - 0.2, F + 0.05, 0.035, 0.18, 0.14, trim);
  const M = (t: THREE.Texture | null, cx: number, cy: number, q: number, r: number) => { const o2 = new THREE.Mesh(new THREE.PlaneGeometry(q, r), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); o2.applyMatrix4(b.m.clone().multiply(new THREE.Matrix4().makeTranslation(cx, cy, F + 0.012))); p.world.add(o2); };
  M(drawn(768, 128, (g, W, H) => { g.fillStyle = '#16211a'; g.fillRect(0, 0, W, H); g.strokeStyle = '#b8914a'; g.lineWidth = 5; g.strokeRect(9, 9, W - 18, H - 18); g.fillStyle = '#e7cf94'; g.font = '700 70px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('B I L H E T E S', W / 2, H / 2 + 5); }), 0, h - 0.24, Math.min(1.5, w * 0.72), Math.min(1.5, w * 0.72) / 6);
  M(drawn(256, 512, (g, W, H) => { g.fillStyle = '#d9cfae'; g.fillRect(0, 0, W, H); g.strokeStyle = '#5a2d20'; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20); g.fillStyle = '#4a2418'; g.textAlign = 'center'; g.font = '700 34px Georgia, serif'; g.fillText('TARIFAS', W / 2, 62); g.font = '400 23px Georgia, serif'; ['Subida', 'Descida', 'Ida e volta', 'Miradouro', 'Crianças', 'Bagagem'].forEach((t, i) => { g.textAlign = 'left'; g.fillText(t, 28, 120 + i * 48); g.textAlign = 'right'; g.fillText(['2,60', '2,60', '6,10', '1,50', 'grátis', '—'][i], W - 28, 120 + i * 48); }); g.fillStyle = 'rgba(160,30,20,.85)'; g.save(); g.translate(W / 2, 438); g.rotate(-0.12); g.font = '700 38px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('ENCERRADO', 0, 0); g.restore(); const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(60,46,20,0)'); q.addColorStop(1, 'rgba(60,46,20,.55)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }), w / 2 - (w - gw) / 4 - 0.02, 1.48, Math.min(0.36, (w - gw) / 2 - 0.16), Math.min(0.72, (w - gw) - 0.32));
}
/** cadeira de costas em travessas curvas */
export function chair(p: Place, x: number, y: number, z: number, ry: number, tint = '#6d4a2e', fallen = false): void {
  if (peca('cadeira')) { const c = Math.cos(ry), s = Math.sin(ry); p.pecas.add('cadeira', fallen ? [x + 0.42 * s, y + 0.27, z + 0.42 * c, ry, 1, -Math.PI / 2] : [x, y, z, ry]); return; }
  const b = new Bench(p, x, y, z, ry, tint); if (fallen) b.m.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0.22, 0.2));
  const leg = (r: number, h: number) => new THREE.CylinderGeometry(r, r * 0.72, h, 12);
  const seat = new THREE.Shape(); seat.moveTo(-0.19, -0.19); seat.lineTo(0.19, -0.19); seat.quadraticCurveTo(0.23, 0.04, 0.2, 0.2); seat.quadraticCurveTo(0, 0.24, -0.2, 0.2); seat.quadraticCurveTo(-0.23, 0.04, -0.19, -0.19);
  b.put('madeira', new THREE.ExtrudeGeometry(seat, { depth: 0.022, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 8 }).rotateX(Math.PI / 2).translate(0, 0.455, 0), tint);
  for (const e of [-1, 1]) {
    b.put('madeira', leg(0.019, 0.43).rotateX(-0.06).rotateZ(e * 0.05).translate(e * 0.17, 0.215, 0.17), tint);
    // perna de trás e prumo das costas numa peça só, recurvada
    b.put('madeira', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[e * 0.19, 0, -0.24], [e * 0.175, 0.24, -0.185], [e * 0.17, 0.45, -0.17], [e * 0.18, 0.7, -0.2], [e * 0.185, 0.94, -0.27]].map((v) => new THREE.Vector3(...(v as [number, number, number])))), 18, 0.016, 8), tint);
    b.put('madeira', leg(0.009, 0.34).rotateX(Math.PI / 2).translate(e * 0.178, 0.17, -0.01), tint);
  }
  b.put('madeira', leg(0.009, 0.33).rotateZ(Math.PI / 2).translate(0, 0.2, 0.17), tint);
  for (const [v, h, dz] of [[0.6, 0.045, -0.185], [0.73, 0.045, -0.21], [0.87, 0.075, -0.25]]) { const g = new THREE.BoxGeometry(0.36, h, 0.014, 10, 1, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) - 0.035 * (1 - (q.getX(i) / 0.18) ** 2)); g.computeVertexNormals(); b.put('madeira', g.translate(0, v, dz), tint); }
}
