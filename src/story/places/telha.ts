/** Telhado de telha de canudo, telha a telha, para os sítios onde se anda ao pé dele. */
import * as THREE from 'three';
import type { Place } from '../place';
import { seeded } from '../place';

let capa: THREE.BufferGeometry | null = null, mat: THREE.MeshStandardMaterial | null = null, bica: THREE.MeshStandardMaterial | null = null;
/** meia cana afunilada, 0,46 m, a correr em +x para baixo; a boca vê-se com espessura */
function tile(): THREE.BufferGeometry {
  if (capa) return capa;
  const p: number[] = [], n: number[] = [], ix: number[] = [], N = 7, L = 0.46;
  const ring = (x: number, r: number, k: number): void => { for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI; p.push(x, Math.sin(a) * r * 0.95, Math.cos(a) * r); n.push(k ? 1 : 0.05, k ? 0 : Math.sin(a), k ? 0 : Math.cos(a)); } };
  const join = (a: number, b: number): void => { for (let i = 0; i < N; i++) ix.push(a + i, a + i + 1, b + i, b + i, a + i + 1, b + i + 1); };
  ring(0, 0.076, 0); ring(L, 0.094, 0); join(0, N + 1);
  ring(L, 0.094, 1); ring(L, 0.074, 1); join(2 * (N + 1), 3 * (N + 1));
  ring(L, 0.074, 0); ring(L - 0.12, 0.07, 0); join(4 * (N + 1), 5 * (N + 1));
  capa = new THREE.BufferGeometry(); capa.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); capa.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); capa.setAttribute('uv', new THREE.Float32BufferAttribute(p.filter((_, i) => i % 3 !== 1), 2)); capa.setIndex(ix);
  return capa;
}
/** `x, y, z` é o meio da aresta de cima; desce para `dir` (ângulo em planta), `run` metros de água, `wide` de largura */
export function tiles(p: Place, x: number, y: number, z: number, dir: number, pitch: number, run: number, wide: number, seed: number, broken = 0.03): void {
  if (typeof document === 'undefined') return;
  mat ??= new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, side: THREE.DoubleSide }); bica ??= new THREE.MeshStandardMaterial({ color: '#2b1c16', roughness: 0.95, side: THREE.DoubleSide });
  const R = seeded(seed), cols = Math.max(1, Math.round(wide / 0.225)), rows = Math.max(1, Math.ceil(run / 0.37)), g = new THREE.Group(), o = new THREE.Object3D(), list: THREE.Matrix4[] = [], tint: THREE.Color[] = [];
  const PAL = ['#8e4a33', '#a05a3e', '#7c4030', '#95583f', '#6f4636', '#a86a4c'];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (R() < broken) continue;
    const loose = R() < 0.035; o.position.set((j / rows) * run - 0.04, 0.045 + (loose ? 0.03 : 0), (i + 0.5 - cols / 2) * (wide / cols) + (R() - 0.5) * 0.014); o.rotation.set((R() - 0.5) * 0.08, (R() - 0.5) * (loose ? 0.5 : 0.05), -0.045 + (R() - 0.5) * 0.02); o.scale.setScalar(1); o.updateMatrix(); list.push(o.matrix.clone());
    const c = new THREE.Color(PAL[Math.floor(R() * PAL.length)]).multiplyScalar(0.7 + R() * 0.5); if (R() < 0.12) c.lerp(new THREE.Color('#4c5236'), 0.55); tint.push(c);
  }
  const m = new THREE.InstancedMesh(tile(), mat, list.length); list.forEach((q, i) => { m.setMatrixAt(i, q); m.setColorAt(i, tint[i]); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.userData.espalhado = true;
  const base = new THREE.Mesh(new THREE.BoxGeometry(run, 0.05, wide).translate(run / 2, -0.01, 0), bica); base.receiveShadow = base.castShadow = true;
  g.add(m, base); g.rotation.set(0, dir, -pitch, 'YXZ'); g.position.set(x, y, z); p.world.add(g);
}
/** cumeeira: canudos deitados ao longo de z (ou de x com `dir`) e argamassa por baixo */
export function ridge(p: Place, x: number, y: number, z: number, dir: number, long: number, seed: number): void {
  if (typeof document === 'undefined') return;
  const R = seeded(seed), n = Math.round(long / 0.4), o = new THREE.Object3D(), m = new THREE.InstancedMesh(tile(), mat ?? new THREE.MeshStandardMaterial(), n);
  for (let i = 0; i < n; i++) { const t = (i / n - 0.5) * long; o.position.set(x + Math.cos(dir) * t, y + 0.02, z - Math.sin(dir) * t); o.rotation.set(0, dir, -0.03, 'YXZ'); o.scale.set(1, 1.35, 1.5); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color('#90503a').multiplyScalar(0.7 + R() * 0.5)); }
  m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.userData.espalhado = true; p.world.add(m);
}
