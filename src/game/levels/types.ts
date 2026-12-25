import type * as THREE from 'three';
import type { MissionFlags, MissionInfo, WeaponId } from '../gameRules';
import type { Ue5SceneParams } from '../../ue5/types';
import type { WorldPickupItem } from '../../ue5/sandbox/pickups';
import type { MonsterSystem } from '../../ue5/sandbox/MonsterSystem';

export type LevelId = 'baixa' | 'hospital' | 'preia';
export interface Spot { x: number; z: number }

export interface LevelTexts {
  start: string;
  fuse: string;
  power: string;
  needFuse: string;
  keycard: string;
  gateNoPower: string;
  gateNoCard: string;
  insulin: string;
  exitBlocked: string;
  exitPrompt: string;
  panelPrompt: string;
  gatePrompt: string;
}

export interface LevelView {
  camera: THREE.Camera;
  player: THREE.Vector3;
  yaw: number;
  /** o próprio jogador, que não entra nos reflexos */
  root: THREE.Object3D;
  flags: MissionFlags;
  unlocked: boolean;
}

/** Tudo o que o motor precisa de saber sobre um cenário. */
export interface Level {
  id: LevelId;
  spawn: Spot & { yaw: number };
  coords: { generatorPanel: Spot; pharmacyDoor: Spot; refugeExit: Spot };
  startWeapons: WeaponId[];
  texts: LevelTexts;
  pickups: WorldPickupItem[];
  objectiveBeacon: THREE.Group;
  /** velocidades e gasto de vigor */
  pace: { walk: number; sprint: number; drain: number };
  far: number;
  sky: boolean;
  mission(flags: MissionFlags, boss: Spot | null): MissionInfo;
  height(x: number, z: number): number;
  slide(x: number, z: number, dx: number, dz: number, r: number): { x: number; z: number; moved: boolean };
  free(x: number, z: number, r: number): boolean;
  /** quanto do braço da câmara cabe, 0..1 */
  cameraRoom(x: number, z: number, tx: number, tz: number): number;
  /** distância à primeira parede numa direção unitária */
  wallDistance(x: number, z: number, dx: number, dz: number, max: number): number;
  /** direção para perseguir o jogador */
  steer(x: number, z: number, tx: number, tz: number): [number, number] | null;
  place(x: number, z: number): string | null;
  spawnInitial(m: MonsterSystem): void;
  spawnExtraction(m: MonsterSystem): void;
  /** ajustes do estúdio; devolve o multiplicador da exposição */
  applyParams(p: Ue5SceneParams, fog: THREE.FogExp2): number;
  sync(flags: MissionFlags): void;
  update(dt: number, time: number, view: LevelView): void;
}
