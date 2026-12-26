// Seleção por instância: das milhares de peças iguais da cidade só vão para a placa as que o olhar apanha,
// cada uma com o pormenor que a distância deixa ver. Um só envio por tipo de peça, seja qual for o quarteirão.
import * as THREE from 'three';

const live = new Set();
const E = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3(), INV = new THREE.Matrix4(), M4 = new THREE.Matrix4(), ZERO = new THREE.Sphere(new THREE.Vector3(), Infinity);
const MARGIN = .14;                       // radianos de folga à volta do que se vê: a sombra e o reflexo usam a mesma escolha
/** linhas da imagem que se vai desenhar: as distâncias de troca crescem com a resolução e com a aproximação da mira */
export const view = { height: 1080 };
/** quanto maior do que o normal (1080 linhas, 54 graus) se vê cada coisa */
export const zoom = camera => Math.max(.7, Math.tan(27 * Math.PI / 180) / Math.tan(camera.fov * Math.PI / 360) * view.height / 1080);
/** o que se desenha antes da cena (as fotografias da rua para as poças) */
export const captures = new Set();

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
      // o último é para as fotografias da rua: a peça mais leve, com lista própria para não mexer no que a câmara escolheu
      for (let n0 = 0; n0 <= L; n0++) {
        const l = Math.min(n0, L - 1), photo = n0 === L;
        const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16).setUsage(THREE.DynamicDrawUsage), tint = c && new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
        // as peças do mesmo módulo (pedra, madeira, ferro) partilham as posições: um envio serve todas
        const meshes = k.parts.map(p => {
          const g = p.lods[l] ?? (photo ? p.lods.at(-1) : null); if (!g) return null;
          const o = new THREE.InstancedMesh(g, p.mat, 0); o.instanceMatrix = at; o.count = 0; if (p.tinted !== false) o.instanceColor = tint; o.castShadow = p.cast && !photo && l < 2; o.receiveShadow = true; o.frustumCulled = false; o.boundingSphere = ZERO; o.matrixAutoUpdate = false; o.visible = false; o.userData.detail = true; o.userData.rank = 1 + l; this.root.add(o); return o;
        }).filter(Boolean);
        out.push({ at, tint, meshes, n: 0 });
      }
      this.kinds.push({ m, c, runs, photo: [out.pop()], out, back: k.back !== false, size: k.size ?? 2.4 });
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
    const z = zoom(camera), key = `${z.toFixed(1)},${Math.round(E.x * 1.4)},${Math.round(E.y)},${Math.round(E.z * 1.4)},${Math.round(F.x * 14)},${Math.round(F.y * 8)},${Math.round(F.z * 14)},${camera.fov | 0}`;
    if (key === this.key) return; this.key = key;
    this.pick(Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + MARGIN, false, z);
  }
  /** fotografia: só o que esta câmara vê, na versão mais leve, com o resto escondido */
  photo(camera, shoot) {
    M4.multiplyMatrices(INV.copy(this.parent.matrixWorld).invert(), camera.matrixWorld); E.setFromMatrixPosition(M4);
    const e = M4.elements; F.set(-e[8], -e[9], -e[10]).normalize(); this.pick(Math.PI / 4 + .05, true, 1);
    const hid = []; for (const k of this.kinds) for (const o of k.out) for (const q of o.meshes) if (q.visible) { q.visible = false; hid.push(q); }
    try { shoot(); } finally { for (const q of hid) q.visible = true; for (const k of this.kinds) for (const q of k.photo[0].meshes) q.visible = false; }
  }
  pick(half, photo, z) {
    const hs = Math.sin(half), hc = Math.cos(half);
    // no plano do chão: o reflexo olha para o mesmo lado, de pernas para o ar
    const fl = Math.hypot(F.x, F.z), steep = fl < .5, fx = F.x / (fl || 1), fz = F.z / (fl || 1), [n0, n1] = this.near.map(d => d * z), far = this.reach;
    for (const k of this.kinds) {
      const { m, c, size } = k, out = photo ? k.photo : k.out, L = out.length; for (const o of out) o.n = 0;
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

/** desenha `shoot` com as peças da cidade em versão de fotografia */
export function photograph(camera, shoot) {
  camera.updateWorldMatrix(true, false);
  [...live].filter(f => f.seen && f.root.parent).reduce((next, f) => () => f.photo(camera, next), shoot)();
}
