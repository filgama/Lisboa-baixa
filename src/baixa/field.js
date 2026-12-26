// Seleção por instância: das milhares de peças iguais da cidade só vão para a placa as que o olhar apanha,
// cada uma com o pormenor que a distância deixa ver. Um só envio por tipo de peça, seja qual for o quarteirão.
import * as THREE from 'three';

const live = new Set();
const E = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3(), INV = new THREE.Matrix4(), M4 = new THREE.Matrix4(), ZERO = new THREE.Sphere(new THREE.Vector3(), Infinity);
const MARGIN = .14;                       // radianos de folga à volta do que se vê: a sombra e o reflexo usam a mesma escolha
/** enquanto se fotografa a rua para as poças tem de lá estar tudo, também o que fica atrás da câmara */
export const around = { value: false };

/**
 * `kinds`: { chave: { list: Matrix4[] (com .tint opcional), parts: [{ lods: BufferGeometry[], mat, cast }], back?: boolean } }
 * `near`: distâncias a que se troca de pormenor. `groups[i]` diz a que bloco pertence cada instância; só entram os blocos ligados.
 */
export class Field {
  constructor(parent, kinds, { near = [18, 45], reach = 1e9 } = {}) {
    this.near = near; this.reach = reach; this.parent = parent; this.root = new THREE.Group(); this.root.name = 'campo'; this.on = new Set(); this.kinds = []; this.key = '';
    for (const k of Object.values(kinds)) {
      if (!k.list.length) continue;
      const n = k.list.length, m = new Float32Array(n * 16), tinted = k.list.some(q => q.tint), c = tinted ? new Float32Array(n * 3) : null, block = new Array(n), T = new THREE.Color();
      // seguidas por bloco, para saltar os desligados de uma vez
      [...k.list].sort((a, b) => (a.block > b.block) - (a.block < b.block)).forEach((q, i) => { m.set(q.elements, i * 16); if (c) T.set(q.tint || '#ffffff').toArray(c, i * 3); block[i] = q.block; });
      const runs = []; for (let i = 0; i < n; i++) if (!i || block[i] !== block[i - 1]) runs.push([block[i], i, n]); runs.forEach((r, i) => { if (runs[i + 1]) r[2] = runs[i + 1][1]; });
      const L = Math.max(...k.parts.map(p => p.lods.length)), out = [];
      for (let l = 0; l < L; l++) {
        const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16).setUsage(THREE.DynamicDrawUsage), tint = c && new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
        // as peças do mesmo módulo (pedra, madeira, ferro) partilham as posições: um envio serve todas
        const meshes = k.parts.map(p => {
          const g = p.lods[l]; if (!g) return null;
          const o = new THREE.InstancedMesh(g, p.mat, 0); o.instanceMatrix = at; o.count = 0; if (p.tinted !== false) o.instanceColor = tint; o.castShadow = p.cast && l < 2; o.receiveShadow = true; o.frustumCulled = false; o.boundingSphere = ZERO; o.matrixAutoUpdate = false; o.visible = false; o.userData.detail = true; o.userData.rank = 1 + l; this.root.add(o); return o;
        }).filter(Boolean);
        out.push({ at, tint, meshes, n: 0 });
      }
      this.kinds.push({ m, c, runs, out, back: k.back !== false, size: k.size ?? 2.4 });
    }
  }
  /** blocos ligados; null = todos */
  blocks(set) { this.on = set; this.key = ''; if (!this.root.parent) this.parent.add(this.root); live.add(this); }
  dispose() { live.delete(this); }
  /** volta a escolher se o olhar mudou o suficiente */
  cull(camera) {
    this.parent.updateWorldMatrix(true, false); INV.copy(this.parent.matrixWorld).invert();
    M4.multiplyMatrices(INV, camera.matrixWorld); E.setFromMatrixPosition(M4);
    const e = M4.elements; R.set(e[0], e[1], e[2]).normalize(); F.set(-e[8], -e[9], -e[10]).normalize();
    const wide = around.value, key = wide ? `${E.x / 4 | 0},${E.z / 4 | 0}` : `${Math.round(E.x * 1.4)},${Math.round(E.y)},${Math.round(E.z * 1.4)},${Math.round(F.x * 14)},${Math.round(F.y * 8)},${Math.round(F.z * 14)},${camera.fov | 0}`;
    if (key === this.key) return; this.key = key;
    const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + MARGIN, hs = Math.sin(half), hc = Math.cos(half);
    // no plano do chão: o reflexo olha para o mesmo lado, de pernas para o ar
    const fl = Math.hypot(F.x, F.z), steep = wide || fl < .5, fx = F.x / (fl || 1), fz = F.z / (fl || 1), [n0, n1] = this.near, far = this.reach;
    for (const k of this.kinds) {
      const { m, c, out, size } = k, L = out.length; for (const o of out) o.n = 0;
      for (const [id, i0, i1] of k.runs) {
        if (this.on && !this.on.has(id)) continue;
        for (let i = i0; i < i1; i++) {
          const a = i * 16, dx = m[a + 12] - E.x, dy = m[a + 13] - E.y, dz = m[a + 14] - E.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy);
          if (d > far) continue;
          if (d > 9) {
            if (!steep) { const x = dx * fx + dz * fz, y = Math.abs(dx * fz - dz * fx); if (y * hc - x * hs > size) continue; }
            // de costas: o eixo z do módulo aponta para a rua
            if (k.back) { const zl = Math.hypot(m[a + 8], m[a + 10]) || 1, s = -(dx * m[a + 8] + dz * m[a + 10]) / zl; if (s < -.8 - .35 * flat) continue; }
          }
          const l = Math.min(L - 1, d < n0 ? 0 : d < n1 ? 1 : 2), o = out[l], b = o.n * 16, q = o.at.array; for (let j = 0; j < 16; j++) q[b + j] = m[a + j];
          if (c) { const t = o.tint.array, u = o.n * 3; t[u] = c[i * 3]; t[u + 1] = c[i * 3 + 1]; t[u + 2] = c[i * 3 + 2]; }
          o.n++;
        }
      }
      for (const o of out) {
        for (const q of o.meshes) { q.count = o.n; q.visible = o.n > 0; }
        if (!o.n) continue;
        o.at.clearUpdateRanges(); o.at.addUpdateRange(0, o.n * 16); o.at.needsUpdate = true;
        if (o.tint) { o.tint.clearUpdateRanges(); o.tint.addUpdateRange(0, o.n * 3); o.tint.needsUpdate = true; }
      }
    }
  }
}

/** chamado uma vez por fotograma, antes de desenhar */
export function cullFields(scene, camera) {
  if (!live.size) return;
  camera.updateMatrixWorld();
  for (const f of live) {
    let o = f.root, shown = true; while (o.parent) { shown = shown && o.visible; o = o.parent; }
    // o lugar foi desmontado: esquece
    if (o !== scene) { if (f.seen) live.delete(f); continue; }
    f.seen = true; if (shown) f.cull(camera);
  }
}
