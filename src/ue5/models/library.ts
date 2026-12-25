/** Modelos externos: carregam-se uma vez, antes de montar a cena. Créditos em `credits.ts`. */
import * as THREE from 'three';
import type { EnemyArchetype, WeaponId } from '../../game/gameRules';
import type { BodyMaps } from '../creatures/material';
import type { V3 } from '../creatures/sculpt';
import type { ModelFile } from './format';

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

interface Entry<M> { file: ModelFile<M>; maps: BodyMaps }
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
    const { BODIES, GUNS } = await import('./data');
    const fill = <M,>(from: Record<string, { read: () => ModelFile<M>; albedo: string; normal: string }>, to: Map<string, Entry<M>>) => Object.entries(from).map(async ([id, d]) => {
      const [albedo, normal] = await Promise.all([texture(d.albedo, true), texture(d.normal, false)]);
      to.set(id, { file: d.read(), maps: { albedo, normal } });
    });
    await Promise.all([...fill(BODIES, bodies), ...fill(GUNS, guns)]);
  })().catch((e) => { loading = null; throw e; }));
}
function need<M>(from: Map<string, Entry<M>>, id: string): Entry<M> {
  const b = from.get(id);
  if (!b) throw new Error(`modelo por carregar: ${id}`);
  return b;
}
export const bodyFile = (id: BodyId): BodyFile => need(bodies, id).file;
export const bodyMaps = (id: BodyId): BodyMaps => need(bodies, id).maps;
export const gunFile = (id: GunId): ModelFile<object> => need(guns, id).file;
/** sem mapas para a faca */
export const gunMaps = (id: WeaponId): BodyMaps | undefined => (id === 'knife' ? undefined : need(guns, id).maps);
