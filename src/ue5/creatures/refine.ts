/** Mais triângulos só onde a câmara chega perto: divide as faces escolhidas e curva-as pelas normais (triângulos PN), para acabar com as facetas. */
import * as THREE from 'three';

type Fill = (i: number) => number;
export function refine(g: THREE.BufferGeometry, inside: (bone: number) => boolean, levels = 2): THREE.BufferGeometry {
  for (let l = 0; l < levels; l++) g = once(g, inside);
  return g;
}
function once(g: THREE.BufferGeometry, inside: (bone: number) => boolean): THREE.BufferGeometry {
  const A = g.attributes as Record<string, THREE.BufferAttribute>, I = g.index!, n0 = A.position.count, out: Record<string, number[]> = {}, P = A.position, N = A.normal;
  for (const k of Object.keys(A)) { const a = A[k], v: number[] = []; for (let i = 0; i < n0; i++) for (let c = 0; c < a.itemSize; c++) v.push(a.getComponent(i, c)); out[k] = v; }
  const inn = new Uint8Array(n0); for (let i = 0; i < n0; i++) inn[i] = inside(A.skinIndex.getX(i)) ? 1 : 0;
  const mid = new Map<number, number>(), idx: number[] = []; let count = n0;
  const split = (a: number, b: number): number => {
    const key = Math.min(a, b) * n0 + Math.max(a, b), old = mid.get(key);
    if (old !== undefined) return old;
    for (const k of Object.keys(A)) if (k !== 'skinIndex' && k !== 'skinWeight') for (let c = 0; c < A[k].itemSize; c++) out[k].push((A[k].getComponent(a, c) + A[k].getComponent(b, c)) / 2);
    if (A.skinIndex) {
      const w = new Map<number, number>();
      for (const v of [a, b]) for (let c = 0; c < 4; c++) { const q = A.skinWeight.getComponent(v, c); if (q > 0) { const j = A.skinIndex.getComponent(v, c); w.set(j, (w.get(j) ?? 0) + q); } }
      const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1;
      for (let c = 0; c < 4; c++) { out.skinIndex.push(top[c]?.[0] ?? 0); out.skinWeight.push((top[c]?.[1] ?? 0) / sum); }
    }
    const o = count * 3, d = (nr: Fill) => { let s = 0; for (let c = 0; c < 3; c++) s += (P.getComponent(b, c) - P.getComponent(a, c)) * nr(c); return s; };
    const na: Fill = (c) => N.getComponent(a, c), nb: Fill = (c) => N.getComponent(b, c);
    let q = 0; for (let c = 0; c < 3; c++) q += na(c) * nb(c);
    // só curva dentro da zona e onde a aresta não é uma quina
    if (inn[a] && inn[b] && q > 0.2) { const wa = d(na), wb = -d(nb); for (let c = 0; c < 3; c++) out.position[o + c] += -(wa * na(c) + wb * nb(c)) / 8; }
    let l = 0; for (let c = 0; c < 3; c++) l += out.normal[o + c] ** 2; l = Math.sqrt(l) || 1; for (let c = 0; c < 3; c++) out.normal[o + c] /= l;
    mid.set(key, count); return count++;
  };
  for (let t = 0; t < I.count; t += 3) {
    const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2);
    // uma face só fica inteira se nenhuma aresta foi dividida pela vizinha
    if (!inn[a] && !inn[b] && !inn[c]) { idx.push(a, b, c); continue; }
    const x = split(a, b), y = split(b, c), z = split(c, a);
    idx.push(a, x, z, x, b, y, z, y, c, x, y, z);
  }
  const r = new THREE.BufferGeometry();
  for (const k of Object.keys(A)) { const T = A[k].array.constructor as Float32ArrayConstructor, f = A[k].normalized; r.setAttribute(k, f ? new THREE.Float32BufferAttribute(out[k], A[k].itemSize) : new THREE.BufferAttribute(new T(out[k]), A[k].itemSize)); }
  r.setIndex(idx);
  return r;
}
