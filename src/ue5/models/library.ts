/** Modelos externos: carregam-se uma vez, antes de montar a cena. Créditos em `credits.ts`. */
import * as THREE from 'three';
import type { EnemyArchetype, WeaponId } from '../../game/gameRules';
import type { BodyMaps } from '../creatures/material';
import type { V3 } from '../creatures/sculpt';
import type { ModelFile } from './format';
import { LEVE } from '../render/leve';

export type BodyId = EnemyArchetype | 'survivor' | 'ines';
export interface BodyMeta {
  J: V3[];
  /** topo, centro, frente e largura da cabeça */
  face: { top: number; z: number; front: number; w: number };
  /** osso, posição e direção da ponta de cada dedo */
  tips: Array<[number, V3, V3]>;
  /** centro do punho fechado, relativo ao pulso (só no sobrevivente) */
  fistL?: V3;
  fistR?: V3;
}
export type BodyFile = ModelFile<BodyMeta>;

/** armas com modelo externo; a faca é montada em `creatures/weapons.ts` */
export type GunId = Exclude<WeaponId, 'knife'>;

interface Entry<M> { read: () => ModelFile<M>; file?: ModelFile<M>; maps: BodyMaps }
const props = new Map<string, ModelFile<object>>(), propMats = new Map<string, THREE.MeshStandardMaterial>();
const bodies = new Map<string, Entry<BodyMeta>>(), guns = new Map<string, Entry<object>>();

function texture(url: string, colour: boolean): Promise<THREE.Texture> {
  return new THREE.TextureLoader().loadAsync(url).then((t) => {
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

let loading: Promise<void> | null = null;
export function loadLibrary(): Promise<void> {
  return (loading ??= (async () => {
    const [{ BODIES, GUNS, PROPS, setSurvivor }, tomas] = await Promise.all([import('./data'), LEVE ? import('./tomasLeve') : import('./tomas')]);
    setSurvivor(tomas.default);
    const scenery = Object.entries(PROPS).map(async ([id, d]) => {
      const [map, normalMap] = await Promise.all([d.albedo ? texture(d.albedo, true) : null, d.normal ? texture(d.normal, false) : null]), q = LOOK[id as PropId];
      const m = new THREE.MeshStandardMaterial({ map, normalMap, roughness: q[0], metalness: q[1], ...(id === 'hera' ? { alphaTest: 0.4, side: THREE.DoubleSide } : {}) });
      m.userData.keep = true;
      props.set(id, d.read()); propMats.set(id, m);
    });
    const fill = <M,>(from: Record<string, { read: () => ModelFile<M>; albedo: string; normal: string }>, to: Map<string, Entry<M>>) => Object.entries(from).map(async ([id, d]) => {
      const [albedo, normal] = await Promise.all([texture(d.albedo, true), texture(d.normal, false)]);
      to.set(id, { read: d.read, maps: { albedo, normal } });
    });
    await Promise.all([...fill(BODIES, bodies), ...fill(GUNS, guns), ...scenery]);
  })().catch((e) => { loading = null; throw e; }));
}
/** adereços do cenário: rugosidade e metal de cada um */
export type PropId = 'carmo' | 'hera' | 'radio' | 'relogio' | 'cogumelo' | 'lampada' | 'candeeiro' | 'ramos' | 'boia' | 'estatua' | 'arco';
const LOOK: Record<PropId, [number, number]> = { carmo: [0.8, 0], hera: [0.55, 0], radio: [0.6, 0.1], relogio: [0.3, 0.5], cogumelo: [0.6, 0], lampada: [0.45, 0.6], candeeiro: [0.45, 0.6], ramos: [0.75, 0], boia: [0.5, 0], estatua: [0.7, 0], arco: [0.7, 0] };
/** peças do monumento a D. José I: rei, triunfo, dama, fama */
export const statue = (part: string): THREE.BufferGeometry | null => (prop('estatua', part) ?? prop('arco', part))?.geo ?? null;
const propGeos = new Map<string, THREE.BufferGeometry>();
/** geometria e material de um adereço, partilhados; nulo sem modelos carregados (testes) */
export function prop(id: PropId, part = 'hi'): { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial } | null {
  const f = props.get(id), mat = propMats.get(id), p = f?.parts[part];
  if (!p || !mat) return null;
  let g = propGeos.get(`${id}.${part}`);
  if (!g) {
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2));
    g.setIndex(new THREE.BufferAttribute(p.idx as Uint32Array, 1));
    g.userData.keep = true;
    propGeos.set(`${id}.${part}`, g);
  }
  return { geo: g, mat };
}
export function propMesh(id: PropId, part = 'hi', mat?: THREE.Material): THREE.Mesh | null {
  const p = prop(id, part);
  if (!p) return null;
  const m = new THREE.Mesh(p.geo, mat ?? p.mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function need<M>(from: Map<string, Entry<M>>, id: string): Entry<M> {
  const b = from.get(id);
  if (!b) throw new Error(`modelo por carregar: ${id}`);
  return b;
}
const opened = <M,>(e: Entry<M>): ModelFile<M> => (e.file ??= e.read());
/** solta os modelos já convertidos em geometria; se voltarem a ser precisos, descodificam-se outra vez */
export function releaseFiles(): void { bodies.forEach((e) => { e.file = undefined; }); guns.forEach((e) => { e.file = undefined; }); }
export const bodyFile = (id: BodyId): BodyFile => opened(need(bodies, id));
export const bodyMaps = (id: BodyId): BodyMaps => need(bodies, id).maps;
export const gunFile = (id: GunId): ModelFile<object> => opened(need(guns, id));
/** sem mapas para a faca */
export const gunMaps = (id: WeaponId): BodyMaps | undefined => (id === 'knife' ? undefined : need(guns, id).maps);
