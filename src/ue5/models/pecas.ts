/** Objetos digitalizados do NVIDIA SimReady e do Poly Haven: cada conjunto é um desenho de textura só, com malha de perto e de longe. Créditos em `credits.ts`. */
import * as THREE from 'three';
import { readModel, type ModelPart } from './format';

export type SetId = 'rua' | 'casa' | 'clinica' | 'sala' | 'quarto' | 'patio' | 'gare';
export type PecaId =
  | 'saco' | 'contentor' | 'bicicletaA' | 'bicicletaB' | 'bicicleta' | 'vespa' | 'triciclo' | 'palete' | 'caixote' | 'cartao' | 'cartaoRaso' | 'cone' | 'barreira' | 'mala' | 'sacoPapel' | 'jerrican' | 'pneu' | 'holofote' | 'gerador' | 'triangulo'
  | 'cadeira' | 'banco' | 'porta' | 'telefonia' | 'relogioParede' | 'candeeiroMesa' | 'candeeiroTeto' | 'vinho' | 'caneca' | 'chavena' | 'jarro' | 'prato' | 'pao' | 'palmier' | 'laranjas' | 'ripas' | 'cesto' | 'vassoura' | 'guitarra' | 'chaleira' | 'panela' | 'castical' | 'vela' | 'livroAberto' | 'livroA' | 'livroB' | 'chaves' | 'caderno' | 'moldura' | 'pano' | 'telefone' | 'balanca' | 'garrafeira'
  | 'seringa' | 'socorros' | 'bolsa' | 'ligaduras' | 'ligadura' | 'mascaras' | 'respirador' | 'cadeiraRodas' | 'cama' | 'carro' | 'biombo' | 'extintor' | 'armarioSocorros' | 'estetoscopio' | 'frasco' | 'mangueira' | 'quadro' | 'maquina' | 'aplique'
  | 'sofa' | 'poltrona' | 'televisao' | 'louceiro' | 'comoda' | 'consola' | 'relogioPe' | 'estante' | 'painel' | 'caixaReg' | 'secretaria' | 'mesaPe'
  | 'camaFerro' | 'camaTalha' | 'divaCama' | 'armario' | 'malaA' | 'malaB' | 'relogioMesa' | 'quadroC' | 'espelho' | 'enciclopedia' | 'candeia' | 'busto' | 'bau' | 'bule' | 'almofada' | 'balde' | 'vaso'
  | 'arCond' | 'carroCoberto' | 'blocoBetao' | 'lixoLata' | 'bidao' | 'bidaoAzul' | 'barrilFogo' | 'armarioRua' | 'quadroEletrico' | 'cimento' | 'terra' | 'boia' | 'colete' | 'boiaMar' | 'escadote' | 'bancoTabua' | 'caixaFerr' | 'carrinho' | 'escadaAlu' | 'cadeiraPlastico' | 'mesaEsplanada' | 'cadeiraEsplanada' | 'estanteMetal' | 'caixaMilitar' | 'pipa' | 'luzParede'
  | 'bancoRua' | 'tubo' | 'projetor' | 'botija' | 'camara' | 'candIndustrial' | 'gaiola' | 'radioTx' | 'arcaFerr' | 'compressor' | 'ardosia' | 'floreira' | 'caixaMed' | 'banquinho' | 'botas' | 'estore' | 'estoreB' | 'caixaAzul' | 'carrinhoMao' | 'baloico' | 'berbequim';

export interface Peca {
  near: THREE.BufferGeometry; far: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; glass: THREE.BufferGeometry | null;
  /** largura, altura e fundo em metros; a base assenta em y = 0 e a frente olha para +z */
  size: [number, number, number];
}
const SETS: Record<SetId, () => Promise<{ bin: string; a: string; n: string; m: string }>> = { rua: () => import('./pecas/rua'), casa: () => import('./pecas/casa'), clinica: () => import('./pecas/clinica'), sala: () => import('./pecas/sala'), quarto: () => import('./pecas/quarto'), patio: () => import('./pecas/patio'), gare: () => import('./pecas/gare') };
const pecas = new Map<string, Peca>(), loading = new Map<SetId, Promise<void>>();

const geometry = (p: ModelPart, idx: ArrayLike<number>, from?: THREE.BufferGeometry): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', from?.attributes.position ?? new THREE.BufferAttribute(p.pos, 3));
  g.setAttribute('normal', from?.attributes.normal ?? new THREE.BufferAttribute(p.nor, 3));
  g.setAttribute('uv', from?.attributes.uv ?? new THREE.BufferAttribute(p.uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx as Uint16Array, 1));
  g.computeBoundingSphere(); g.userData.keep = true;
  return g;
};
export const GLASS = new THREE.MeshStandardMaterial({ color: '#b9c7bf', roughness: 0.07, metalness: 0, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
GLASS.userData.keep = GLASS.userData.gasto = true;

/** `wet`: meses de chuva em cima, para condizer com as ruas abandonadas; o passeio usa as peças como novas */
export async function loadPecas(sets: readonly SetId[], wet = true): Promise<void> {
  await Promise.all(sets.map((s) => {
    let l = loading.get(s);
    if (!l) loading.set(s, (l = load(s, wet).catch((e) => { loading.delete(s); throw e; })));
    return l;
  }));
}
async function load(set: SetId, wet: boolean): Promise<void> {
  const src = await SETS[set](), tex = async (url: string, colour = false) => {
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.flipY = false; t.anisotropy = 8; t.userData.keep = true;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const [map, normalMap, orm] = await Promise.all([tex(src.a, true), tex(src.n), tex(src.m)]);
  const mat = new THREE.MeshStandardMaterial({ map, normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: wet ? 0.8 : 1, metalness: 1, color: wet ? '#d6d2c8' : '#ffffff' });
  // já traz o seu desgaste: não leva a sujidade das fachadas por cima
  mat.userData.keep = mat.userData.gasto = true; mat.name = `pecas-${set}`;
  const { parts } = readModel<object>(src.bin);
  for (const p of Object.values(parts)) {
    if (p.name.endsWith('.vidro')) continue;
    const near = geometry(p, p.idx), v = parts[`${p.name}.vidro`];
    pecas.set(p.name, { near, far: p.far ? geometry(p, p.far, near) : near, mat, glass: v ? geometry(v, v.idx) : null, size: p.tam ?? [1, 1, 1] });
  }
}
/** chapa pintada de várias cores: uma rua de motas todas iguais denuncia a repetição */
const PINTURA: Partial<Record<PecaId, readonly string[]>> = {
  vespa: ['#ffffff', '#b8392c', '#8fc0ac', '#e9d6a6', '#6f93ad', '#ffffff', '#4d6a53', '#d98b3a'],
};
/** a cor entra só na tinta: cromados, que o mapa marca como metal, ficam como estão */
function pintado(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const m = mat.clone();
  m.userData.keep = m.userData.gasto = true; m.name = `${mat.name}-pintada`;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
#ifdef USE_COLOR
  diffuseColor.rgb *= mix( vColor.rgb, vec3( 1.0 ), smoothstep( 0.3, 0.6, metalnessFactor ) );
#endif`);
  };
  m.customProgramCacheKey = () => 'pecas-pintada';
  return m;
}
/** nulo sem modelos carregados (testes) */
export const peca = (id: PecaId): Peca | null => pecas.get(id) ?? null;

/** uma peça solta, para o que se mexe ou se apanha */
export function pecaMesh(id: PecaId, scale = 1): THREE.Group | null {
  const p = peca(id);
  if (!p) return null;
  const g = new THREE.Group(), m = new THREE.Mesh(p.near, p.mat);
  m.castShadow = m.receiveShadow = true; g.add(m);
  if (p.glass) g.add(new THREE.Mesh(p.glass, GLASS));
  g.scale.setScalar(scale);
  return g;
}

/** posição, rotação em y, escala e inclinação (x, z) */
export type Spot = readonly [x: number, y: number, z: number, ry?: number, s?: number, rx?: number, rz?: number];
interface Batch { tint: THREE.Color[] | null; p: Peca; list: THREE.Matrix4[]; near: THREE.InstancedMesh; far: THREE.InstancedMesh | null; glass: THREE.InstancedMesh | null; r: number }
const O = new THREE.Object3D();
O.rotation.order = 'YXZ';

/** Conjunto de peças paradas: uma chamada por tipo, malha trocada pela distância e nada desenhado onde já não se distingue. */
export class Spread {
  private readonly todo = new Map<PecaId, THREE.Matrix4[]>();
  private readonly batches: Batch[] = [];
  private x = 1e9;
  private z = 1e9;
  constructor(private readonly parent: THREE.Object3D, private readonly soft = false) {}
  add(id: PecaId, ...spots: Spot[]): this {
    let l = this.todo.get(id);
    if (!l) this.todo.set(id, (l = []));
    for (const [x, y, z, ry = 0, s = 1, rx = 0, rz = 0] of spots) { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.setScalar(s); O.updateMatrix(); l.push(O.matrix.clone()); }
    return this;
  }
  /** cria o que foi pedido desde a última vez */
  build(): void {
    for (const [id, list] of this.todo) {
      const p = peca(id);
      if (!p || !list.length) continue;
      const cores = PINTURA[id], mat = cores ? pintado(p.mat) : p.mat;
      const tint = cores ? list.map((m) => new THREE.Color(cores[Math.abs(Math.round(m.elements[12] * 7.3 + m.elements[14] * 3.1)) % cores.length])) : null;
      const make = (g: THREE.BufferGeometry, m: THREE.Material, shadow: boolean) => { const o = new THREE.InstancedMesh(g, m, list.length); o.castShadow = shadow && !this.soft; o.receiveShadow = true; o.frustumCulled = false; o.count = 0; o.visible = false; o.userData.espalhado = true; this.parent.add(o); return o; };
      const r = p.near.boundingSphere?.radius ?? 1;
      this.batches.push({ tint, p, list, r, near: make(p.near, mat, true), far: p.far === p.near ? null : make(p.far, mat, r > 0.4), glass: p.glass ? make(p.glass, GLASS, false) : null });
    }
    this.todo.clear();
    this.x = 1e9;
  }
  update(x: number, z: number): void {
    if (this.todo.size) this.build();
    if (Math.hypot(x - this.x, z - this.z) < 1.5) return;
    this.x = x; this.z = z;
    for (const b of this.batches) {
      // limites pelo tamanho no ecrã: uma chávena desaparece muito antes de um contentor
      const n0 = this.soft ? 0 : Math.min(24, 5 + b.r * 11), n1 = Math.min(this.soft ? 45 : 130, 14 + b.r * 95);
      let i = 0, j = 0;
      for (let k = 0; k < b.list.length; k++) {
        const m = b.list[k], cor = b.tint?.[k];
        const d = Math.hypot(m.elements[12] - x, m.elements[14] - z);
        if (d < n0 || (!b.far && d < n1)) { b.near.setMatrixAt(i, m); if (cor) b.near.setColorAt(i, cor); b.glass?.setMatrixAt(i, m); i++; } else if (d < n1 && b.far) { if (cor) b.far.setColorAt(j, cor); b.far.setMatrixAt(j++, m); }
      }
      for (const [o, c] of [[b.near, i], [b.glass, i], [b.far, j]] as const) if (o) { o.count = c; o.visible = c > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
    }
  }
}
