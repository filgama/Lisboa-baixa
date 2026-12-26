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
function build(g: THREE.BufferGeometry): Range[] | null {
  const P = g.attributes.position, N = g.attributes.normal;
  if (!P || !N || g.drawRange.count !== Infinity || g.groups.length > 1) return null;
  const pos = flat(P, 3), nor = flat(N, 3), full = g.index ? Uint32Array.from(g.index.array) : P.count <= 90000 ? weld(g) : null;
  if (!full) return null;
  const all: Uint32Array[] = [full], out: Range[] = [{ start: 0, count: full.length, err: 0 }];
  let from = full, at = full.length, sum = 0;
  for (const e of STEPS) {
    const [idx] = S.simplifyWithAttributes(from, pos, 3, nor, 3, [0.35, 0.35, 0.35], null, 0, e, ['ErrorAbsolute']);
    sum += e;
    if (idx.length > from.length * 0.8) continue;
    if (idx.length < 90) break;
    all.push(idx); out.push({ start: at, count: idx.length, err: sum }); at += idx.length; from = idx;
  }
  if (out.length < 2) return null;
  const big = P.count > 65535 ? new Uint32Array(at) : new Uint16Array(at); let k = 0; for (const a of all) { big.set(a, k); k += a.length; }
  let to = g;
  if (!g.userData.leve) { to = new THREE.BufferGeometry(); to.attributes = g.attributes; to.boundingSphere = g.boundingSphere; to.boundingBox = g.boundingBox; to.userData = { ...g.userData }; twin.set(g, to); done.set(to, out); }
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
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material) || (m as unknown as THREE.InstancedMesh).isInstancedMesh || m.userData.inteira) return;
    if (size(m.geometry) >= least && !wired.has(m)) queue.push(m);
  });
}
/** trata a fila sem passar de `budget` ms; as mais pesadas primeiro */
/** devolve true quando já não há nada à espera */
export function refineStep(budget: number): boolean {
  if (!queue.length || !able) return true;
  if (queue.length > 1) queue.sort((a, b) => size(a.geometry) - size(b.geometry));
  const t = performance.now();
  while (queue.length && performance.now() - t < budget) {
    const m = queue.pop()!, g = m.geometry;
    if (!done.has(g)) done.set(g, build(g));
    if (!done.get(g)) continue;
    if (twin.has(g)) m.geometry = twin.get(g)!;
    wire(m);
  }
  return !queue.length;
}
export function refineClear(): void { queue = []; }
