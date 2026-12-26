/**
 * Pormenor à medida. Cada malha pesada ganha listas de triângulos mais leves sobre os mesmos vértices, todas
 * seguidas no mesmo índice; em cada passagem (ecrã, espelho, sombra) desenha-se a mais leve cujo desvio não chega
 * a um píxel. Não há segunda geometria em memória nem salto visível ao trocar.
 */
import * as THREE from 'three';
// @ts-expect-error o Three traz o módulo sem tipos
import { MeshoptSimplifier as Simplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

interface Range { start: number; count: number; err: number }
const S = Simplifier as { supported: boolean; ready: Promise<void>; simplifyWithAttributes(i: Uint32Array, p: Float32Array, ps: number, a: Float32Array, as: number, w: number[], lock: null, n: number, e: number, f: string[]): [Uint32Array, number] };
let able = false;
if (S.supported) S.ready.then(() => { able = true; }, () => { /* sem WASM ficam as malhas inteiras */ });

const done = new WeakMap<THREE.BufferGeometry, Range[] | null>(), wired = new WeakSet<THREE.Mesh>();
let queue: THREE.Mesh[] = [];
/** desvios máximos de cada degrau, em metros */
const STEPS = [0.0008, 0.002, 0.005, 0.012, 0.03];

function flat(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, n: number): Float32Array {
  if (a.array instanceof Float32Array && !('isInterleavedBufferAttribute' in a) && a.itemSize === n && !a.normalized) return a.array;
  const o = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) { o[i * n] = a.getX(i); o[i * n + 1] = a.getY(i); if (n > 2) o[i * n + 2] = a.getZ(i); } return o;
}
/** índice para malhas sem ele: junta os vértices iguais em tudo, senão cada triângulo seria uma ilha */
function weld(g: THREE.BufferGeometry): Uint32Array {
  const parts = Object.values(g.attributes).map((a) => ({ a: a.array, s: a.itemSize })), n = g.attributes.position.count, W = parts.reduce((t, q) => t + q.s, 0), Q = new Int32Array(n * W), out = new Uint32Array(n);
  let at = 0; for (const { a, s } of parts) { for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) Q[i * W + at + j] = Math.round(a[i * s + j] * 8192); at += s; }
  let cap = 1; while (cap < n * 2) cap *= 2; const table = new Int32Array(cap).fill(-1);
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let j = 0; j < W; j++) h = Math.imul(h ^ Q[i * W + j], 16777619); h ^= h >>> 15;
    for (let k = h & (cap - 1); ; k = (k + 1) & (cap - 1)) {
      const o = table[k]; if (o < 0) { table[k] = i; out[i] = i; break; }
      let same = true; for (let j = 0; j < W && same; j++) same = Q[o * W + j] === Q[i * W + j];
      if (same) { out[i] = o; break; }
    }
  }
  return out;
}
/**
 * As geometrias de corpo (`userData.leve`) são trocadas a toda a hora por quem as usa e levam o índice novo no sítio;
 * as outras podem ser clonadas ou fundidas mais tarde, por isso ficam intactas e a malha passa a usar uma gémea
 * com os mesmos vértices.
 */
const twin = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** sem índice cada canto é um vértice à parte: guarda só os diferentes, e a placa trata cada um uma vez em vez de seis */
function compact(g: THREE.BufferGeometry, map: Uint32Array): THREE.BufferGeometry {
  const to = new Uint32Array(map.length); let n = 0; for (let i = 0; i < map.length; i++) if (map[i] === i) to[i] = n++;
  const o = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes) as Array<[string, THREE.BufferAttribute]>) {
    const s = a.itemSize, src = a.array, out = new (src.constructor as Float32ArrayConstructor)(n * s);
    for (let i = 0; i < map.length; i++) if (map[i] === i) for (let j = 0; j < s; j++) out[to[i] * s + j] = src[i * s + j];
    o.setAttribute(name, new THREE.BufferAttribute(out, s, a.normalized));
  }
  const idx = new Uint32Array(map.length); for (let i = 0; i < map.length; i++) idx[i] = to[map[i]];
  o.setIndex(new THREE.BufferAttribute(idx, 1));
  if (!g.boundingSphere) g.computeBoundingSphere(); o.boundingSphere = g.boundingSphere; o.userData = { ...g.userData };
  return o;
}
const plain = (g: THREE.BufferGeometry) => !Object.keys(g.morphAttributes).length && Object.values(g.attributes).every((a) => !('isInterleavedBufferAttribute' in a) && !(a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute);
function build(source: THREE.BufferGeometry): Range[] | null {
  if (!source.attributes.position || !source.attributes.normal || source.drawRange.count !== Infinity || source.groups.length > 1) return null;
  let g = source;
  if (!g.index) { if (!plain(g) || g.attributes.position.count > 600000) return null; const map = weld(g); g = compact(g, map); }
  const P = g.attributes.position, N = g.attributes.normal;
  const pos = flat(P, 3), nor = flat(N, 3), full: Uint32Array = Uint32Array.from(g.index!.array);
  const all: Uint32Array[] = [full], out: Range[] = [{ start: 0, count: full.length, err: 0 }];
  let from: Uint32Array = full, at = full.length, sum = 0;
  for (const e of STEPS) {
    const [idx] = S.simplifyWithAttributes(from, pos, 3, nor, 3, [0.35, 0.35, 0.35], null, 0, e, ['ErrorAbsolute']);
    sum += e;
    if (idx.length > from.length * 0.8) continue;
    if (idx.length < 90) break;
    all.push(idx); out.push({ start: at, count: idx.length, err: sum }); at += idx.length; from = idx;
  }
  if (out.length < 2 && g === source) return null;
  const big = P.count > 65535 ? new Uint32Array(at) : new Uint16Array(at); let k = 0; for (const a of all) { big.set(a, k); k += a.length; }
  let to = g;
  if (!g.userData.leve) { to = new THREE.BufferGeometry(); to.attributes = g.attributes; to.boundingSphere = g.boundingSphere; to.boundingBox = g.boundingBox; to.userData = { ...g.userData }; twin.set(source, to); done.set(to, out); }
  to.setIndex(new THREE.BufferAttribute(big, 1)); to.setDrawRange(0, full.length);
  return out;
}

const C = new THREE.Vector3(), SCALE = new THREE.Vector3(), SPH = new THREE.Sphere(), VP = new THREE.Vector2();
const pick = (g: THREE.BufferGeometry, r: Range[], room: number) => { let q = r[0]; for (const l of r) if (l.err <= room) q = l; g.setDrawRange(q.start, q.count); };
/** quantos metros mede um píxel no ponto mais próximo da malha */
function pixel(mesh: THREE.Mesh, camera: THREE.Camera, height: number): number {
  const c = camera as THREE.PerspectiveCamera; if (!c.isPerspectiveCamera) return 0.02;
  const g = mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
  SPH.copy(g.boundingSphere!).applyMatrix4(mesh.matrixWorld);
  const d = Math.max(c.near, C.setFromMatrixPosition(c.matrixWorld).distanceTo(SPH.center) - SPH.radius);
  return (2 * d) / (c.projectionMatrix.elements[5] * height);
}
function wire(mesh: THREE.Mesh): void {
  if (wired.has(mesh)) return; wired.add(mesh);
  const before = mesh.onBeforeRender, shadow = mesh.onBeforeShadow;
  mesh.onBeforeRender = function (r, s, c, g, m, q) {
    before.call(this, r, s, c, g, m, q);
    const l = done.get(mesh.geometry); if (!l) return;
    const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(VP).y, k = mesh.matrixWorld.getMaxScaleOnAxis() || 1;
    // o ecrã exige menos de meio píxel; o espelho, que a ondulação desfaz, aceita mais
    pick(mesh.geometry, l, (pixel(mesh, c, h) * (c.userData.espelho ? 1.6 : 0.5)) / k);
  };
  mesh.onBeforeShadow = function (r, o, c, sc, g, m, q) {
    shadow.call(this, r, o, c, sc, g, m, q);
    const l = done.get(mesh.geometry); if (l) pick(mesh.geometry, l, Math.max(0.009, pixel(mesh, sc, 1024)) / (SCALE.setFromMatrixScale(mesh.matrixWorld).x || 1));
  };
}
const size = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;

/** põe na fila as malhas pesadas de um ramo da cena */
export function refineLater(root: THREE.Object3D, least = 2500): void {
  if (!S.supported) return;
  const same = new Map<string, THREE.InstancedMesh[]>();
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material) || m.userData.inteira) return;
    if ((m as THREE.InstancedMesh).isInstancedMesh) {
      if (!m.userData.espalhado || m.userData.repartido) return;
      // o mesmo molde, material e pai: junta-se tudo num só
      m.updateMatrix(); const k = [m.geometry.uuid, (m.material as THREE.Material).uuid, m.parent?.uuid, m.castShadow, m.visible, !(m as THREE.InstancedMesh).instanceColor, m.matrix.elements.map((q) => q.toFixed(4)).join()].join();
      (same.get(k) ?? same.set(k, []).get(k)!).push(m as THREE.InstancedMesh); return;
    }
    if (size(m.geometry) >= least && !wired.has(m)) queue.push(m);
  });
  for (const [m, ...more] of same.values()) {
    const n = [m, ...more].reduce((t, q) => t + q.count, 0);
    if (n * size(m.geometry) > 9000 || more.length > 2) { m.userData.repartido = true; m.userData.juntos = more; more.forEach((q) => { q.userData.repartido = true; }); queue.push(m); }
  }
}
/** trata a fila sem passar de `budget` ms, as mais pesadas primeiro; devolve true quando já não há nada à espera */
export function refineStep(budget: number): boolean {
  if (!queue.length || !able) return true;
  if (queue.length > 1) queue.sort((a, b) => size(a.geometry) - size(b.geometry));
  const t = performance.now();
  while (queue.length && performance.now() - t < budget) {
    const m = queue.pop()!, g = m.geometry;
    if (!done.has(g)) done.set(g, build(g));
    if (m.userData.espalhado) { spread(m as THREE.InstancedMesh, twin.get(g) ?? g, done.get(g) ?? [{ start: 0, count: Infinity, err: 0 }]); continue; }
    if (!done.get(g)) continue;
    if (twin.has(g)) m.geometry = twin.get(g)!;
    wire(m);
  }
  return !queue.length;
}
export function refineClear(): void { queue = []; }

/**
 * Peças repetidas que não se mexem (conchas, telhas, basalto): em vez de um envio com todas, só as que o olhar
 * apanha, repartidas por pormenor conforme a distância. A malha original fica vazia e serve de pai às outras.
 */
interface Spread { mesh: THREE.InstancedMesh; m: Float32Array; c: Float32Array | null; r: Float32Array; far: number[]; out: THREE.InstancedMesh[]; key: string }
let spreads: Spread[] = [];
const INV = new THREE.Matrix4(), V4 = new THREE.Matrix4(), EYE = new THREE.Vector3();
function spread(mesh: THREE.InstancedMesh, g: THREE.BufferGeometry, all: Range[]): void {
  const from = [mesh, ...(mesh.userData.juntos as THREE.InstancedMesh[])]; delete mesh.userData.juntos;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const n = from.reduce((t, q) => t + q.count, 0), m = new Float32Array(n * 16), c = mesh.instanceColor ? new Float32Array(n * 3) : null, r = new Float32Array(n), b = g.boundingSphere!, M = new THREE.Matrix4();
  let at = 0; for (const q of from) { m.set((q.instanceMatrix.array as Float32Array).subarray(0, q.count * 16), at * 16); c?.set((q.instanceColor!.array as Float32Array).subarray(0, q.count * 3), at * 3); at += q.count; if (q !== mesh) q.removeFromParent(); }
  for (let i = 0; i < n; i++) r[i] = (b.center.length() + b.radius) * M.fromArray(m, i * 16).getMaxScaleOnAxis();
  const l = all.length > 4 ? [all[0], all[1], all[Math.ceil(all.length / 2)], all[all.length - 1]] : all;
  const out = l.map((q, i) => {
    const h = new THREE.BufferGeometry(); h.attributes = g.attributes; h.index = g.index; h.boundingSphere = b; h.setDrawRange(q.start, q.count);
    const o = new THREE.InstancedMesh(h, mesh.material, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (c) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    o.count = 0; o.visible = false; o.castShadow = mesh.castShadow && i < 2; o.receiveShadow = mesh.receiveShadow; o.renderOrder = mesh.renderOrder; o.frustumCulled = false; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); o.matrixAutoUpdate = false; o.userData.inteira = true; o.userData.rank = mesh.userData.rank; mesh.add(o); return o;
  });
  // a 1440 linhas, a distância a que o desvio de cada degrau fica abaixo de 0,7 píxel
  spreads.push({ mesh, m, c, r, far: l.map((q) => q.err * 2000), out, key: '' });
  mesh.count = 0; mesh.layers.mask = 0;
}
/** chamado uma vez por fotograma; `wide`: tudo à volta, para as fotografias das poças */
export function spreadCull(scene: THREE.Object3D, camera: THREE.PerspectiveCamera, wide: boolean): void {
  if (!spreads.length) return;
  spreads = spreads.filter((s) => { let o: THREE.Object3D = s.mesh; while (o.parent) o = o.parent; return o === scene; });
  for (const s of spreads) {
    INV.copy(s.mesh.matrixWorld).invert(); V4.multiplyMatrices(INV, camera.matrixWorld); EYE.setFromMatrixPosition(V4);
    const e = V4.elements, fl = Math.hypot(e[8], e[9], e[10]), fx = -e[8] / fl, fy = -e[9] / fl, fz = -e[10] / fl;
    const key = `${wide},${Math.round(EYE.x * 1.4)},${Math.round(EYE.y * 1.4)},${Math.round(EYE.z * 1.4)},${Math.round(fx * 14)},${Math.round(fy * 14)},${Math.round(fz * 14)},${camera.fov | 0}`;
    if (key === s.key) continue; s.key = key;
    // cone à volta de todo o ecrã, com folga para a sombra e para o que roda entre duas escolhas; o reflexo vê de baixo
    const t = Math.tan(camera.fov * Math.PI / 360), half = Math.min(1.5, Math.atan(Math.hypot(t * camera.aspect, t)) + 0.2), hs = Math.sin(half), hc = Math.cos(half), { m, c, r, far, out } = s, k = out.map(() => 0), n = r.length;
    for (let i = 0; i < n; i++) {
      const a = i * 16, dx = m[a + 12] - EYE.x, dy = m[a + 13] - EYE.y, dz = m[a + 14] - EYE.z, d = Math.hypot(dx, dy, dz);
      if (!wide && d > 6) { const x = dx * fx + dy * fy + dz * fz, y = Math.sqrt(Math.max(0, d * d - x * x)); if (y * hc - x * hs > r[i] + 0.8) continue; }
      let l = 0; while (l + 1 < far.length && d - r[i] > far[l + 1]) l++;
      const o = out[l], q = o.instanceMatrix.array, b = k[l] * 16; for (let j = 0; j < 16; j++) q[b + j] = m[a + j];
      if (c) { const w = o.instanceColor!.array, u = k[l] * 3; w[u] = c[i * 3]; w[u + 1] = c[i * 3 + 1]; w[u + 2] = c[i * 3 + 2]; }
      k[l]++;
    }
    out.forEach((o, l) => {
      o.count = k[l]; o.visible = k[l] > 0; if (!k[l]) return;
      for (const [q, w] of [[o.instanceMatrix, 16], [o.instanceColor, 3]] as Array<[THREE.InstancedBufferAttribute | null, number]>) if (q) { q.clearUpdateRanges(); q.addUpdateRange(0, k[l] * w); q.needsUpdate = true; }
    });
  }
}
