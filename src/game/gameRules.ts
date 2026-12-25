import type { StoryHud } from '../story/director';

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type WeaponId = 'pistol' | 'shotgun' | 'rifle' | 'axe' | 'flamethrower' | 'knife';

export type EnemyArchetype = 'runner' | 'clicker' | 'spitter' | 'brute' | 'chimera';

export type MissionStage =
  | 'find_fuse'
  | 'power_generator'
  | 'find_keycard'
  | 'collect_insulin'
  | 'extract_refuge'
  | 'completed';

export interface WalkableZone {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  id?: string;
}

export interface WeaponSpec {
  id: WeaponId;
  slot: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  role: string;
  damage: number;
  headshotMult: number;
  range: number;
  fireCooldown: number;
  reloadDuration: number;
  magSize: number;
  pellets: number;
  spreadRad: number;
  knockback: number;
  noiseRadius: number;
  recoilPitch: number;
  hitstopSec: number;
  isMelee: boolean;
}

export interface WeaponRuntimeState {
  mag: number;
  reserve: number;
}

export interface MissionFlags {
  hasFuse: boolean;
  generatorPowered: boolean;
  hasKeycard: boolean;
  hasInsulin: boolean;
  extracted: boolean;
}

export interface MissionInfo {
  stage: MissionStage;
  stepNumber: number;
  totalSteps: number;
  title: string;
  detail: string;
  targetX: number;
  targetZ: number;
  targetLabel: string;
}

export interface GameHudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  stamina: number;
  medkits: number;
  crouching: boolean;
  sprinting: boolean;
  aiming: boolean;
  flashlightOn: boolean;
  pointerLocked: boolean;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponRuntimeState>;
  owned: WeaponId[];
  /** vida do chefe em cena, 0..1, ou null */
  bossHp: number | null;
  street: string | null;
  /** estado do modo história, ou null nos outros cenários */
  story?: StoryHud | null;
  scoped: boolean;
  reloadProgress: number; // 0 when not reloading, 0..1 while reloading
  mission: MissionInfo;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  kills: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  elapsedSec: number;
  nearbyPrompt: string | null;
  statusBanner: string | null;
  hitMarker: 'none' | 'hit' | 'headshot' | 'kill';
  damageFlash: number; // 0..1
  muted: boolean;
  minimapEnemies: Array<{
    x: number;
    z: number;
    archetype: EnemyArchetype;
    alerted: boolean;
  }>;
  minimapPickups: Array<{
    x: number;
    z: number;
    kind: 'mission' | 'ammo' | 'medkit';
  }>;
  activeDoorLocked: boolean;
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  pistol: {
    id: 'pistol',
    slot: 1,
    name: 'M1911-S',
    role: 'Precisão · Crítico x2.2',
    damage: 34,
    headshotMult: 2.2,
    range: 34,
    fireCooldown: 0.28,
    reloadDuration: 1.25,
    magSize: 10,
    pellets: 1,
    spreadRad: 0.014,
    knockback: 1.8,
    noiseRadius: 15,
    recoilPitch: 0.038,
    hitstopSec: 0.032,
    isMelee: false,
  },
  shotgun: {
    id: 'shotgun',
    slot: 2,
    name: 'Caçadeira Bruiser',
    role: 'Impacto Pesado · Curta Dist.',
    damage: 22,
    headshotMult: 1.5,
    range: 15,
    fireCooldown: 0.85,
    reloadDuration: 1.85,
    magSize: 4,
    pellets: 6,
    spreadRad: 0.085,
    knockback: 5.4,
    noiseRadius: 24,
    recoilPitch: 0.095,
    hitstopSec: 0.062,
    isMelee: false,
  },
  rifle: {
    id: 'rifle',
    slot: 3,
    name: 'Rifle Hunter-06',
    role: 'Ferrolho · Luneta · Longo alcance',
    damage: 105,
    headshotMult: 2.6,
    range: 95,
    fireCooldown: 1.15,
    reloadDuration: 2.2,
    magSize: 5,
    pellets: 1,
    spreadRad: 0.004,
    knockback: 4.2,
    noiseRadius: 34,
    recoilPitch: 0.085,
    hitstopSec: 0.06,
    isMelee: false,
  },
  axe: {
    id: 'axe',
    slot: 4,
    name: 'Machado Vanguard',
    role: 'Corpo a corpo · Pesado',
    damage: 78,
    headshotMult: 1.4,
    range: 2.5,
    fireCooldown: 0.78,
    reloadDuration: 0,
    magSize: 0,
    pellets: 1,
    spreadRad: 0,
    knockback: 5.2,
    noiseRadius: 4.5,
    recoilPitch: 0.02,
    hitstopSec: 0.07,
    isMelee: true,
  },
  flamethrower: {
    id: 'flamethrower',
    slot: 5,
    name: 'Incinerator',
    role: 'Lança-chamas · Mantém premido',
    damage: 9,
    headshotMult: 1,
    range: 7.5,
    fireCooldown: 0.08,
    reloadDuration: 2.6,
    magSize: 100,
    pellets: 1,
    spreadRad: 0.3,
    knockback: 0.25,
    noiseRadius: 14,
    recoilPitch: 0.001,
    hitstopSec: 0,
    isMelee: false,
  },
  knife: {
    id: 'knife',
    slot: 6,
    name: 'Faca',
    role: 'Silenciosa · Corpo-a-Corpo',
    damage: 42,
    headshotMult: 1.4,
    range: 2.45,
    fireCooldown: 0.44,
    reloadDuration: 0,
    magSize: 0,
    pellets: 1,
    spreadRad: 0,
    knockback: 3.2,
    noiseRadius: 3.2,
    recoilPitch: 0.02,
    hitstopSec: 0.048,
    isMelee: true,
  },
};

/** ordem das ranhuras; a faca é o golpe rápido [V] e não ocupa ranhura */
export const WEAPON_ORDER: WeaponId[] = ['pistol', 'shotgun', 'rifle', 'axe', 'flamethrower'];

/** arma seguinte entre as que o jogador tem */
export function cycleWeapon(current: WeaponId, owned: ReadonlySet<WeaponId>, step: 1 | -1): WeaponId {
  const have = WEAPON_ORDER.filter((w) => owned.has(w));
  if (!have.length) return current;
  return have[(have.indexOf(current) + step + have.length) % have.length];
}

export function createInitialWeapons(): Record<WeaponId, WeaponRuntimeState> {
  return {
    pistol: { mag: 10, reserve: 24 },
    shotgun: { mag: 4, reserve: 8 },
    rifle: { mag: 5, reserve: 10 },
    axe: { mag: 1, reserve: 0 },
    flamethrower: { mag: 100, reserve: 100 },
    knife: { mag: 1, reserve: 0 },
  };
}

/**
 * Connected walkable floorplan of Hospital São Lázaro:
 * - Main flooded corridor (central spine)
 * - West doorway + Generator Wing
 * - East doorway + Triage / Infirmary Ward
 * - North security doorway (unlockable) + Pharmacy Cryo Vault
 */
export const HOSPITAL_ZONES: WalkableZone[] = [
  { id: 'main_corridor', label: 'Corredor Principal', minX: -3.25, maxX: 3.25, minZ: -21.6, maxZ: 11.2 },
  { id: 'west_door', label: 'Acesso Gerador', minX: -4.4, maxX: -3.0, minZ: -2.6, maxZ: 0.4 },
  { id: 'west_generator', label: 'Sala do Gerador', minX: -12.6, maxX: -4.1, minZ: -6.0, maxZ: 2.2 },
  { id: 'east_door', label: 'Acesso Enfermaria', minX: 3.0, maxX: 4.4, minZ: -11.9, maxZ: -8.9 },
  { id: 'east_ward', label: 'Enfermaria Este', minX: 4.1, maxX: 12.6, minZ: -15.0, maxZ: -5.8 },
  { id: 'pharmacy_door', label: 'Porta da Farmácia', minX: -1.35, maxX: 1.35, minZ: -23.1, maxZ: -21.3 },
  { id: 'north_pharmacy', label: 'Farmácia & Frigorífico', minX: -4.2, maxX: 4.2, minZ: -29.8, maxZ: -22.7 },
];

export const PLAYER_SPAWN = { x: -0.35, z: 8.6, yaw: Math.PI };

export const MISSION_COORDS = {
  fuse: { x: -10.8, z: -4.2 },
  generatorPanel: { x: -3.15, z: -7.5 },
  keycard: { x: 10.9, z: -13.2 },
  pharmacyDoor: { x: 0, z: -22.15 },
  insulin: { x: 0, z: -28.2 },
  refugeExit: { x: 0, z: 10.6 },
} as const;

export function getMissionInfo(flags: MissionFlags): MissionInfo {
  if (!flags.hasFuse) {
    return {
      stage: 'find_fuse',
      stepNumber: 1,
      totalSteps: 5,
      title: 'Recuperar o Fusível de 40A',
      detail: 'Entra na Sala do Gerador (Ala Oeste) e apanha o fusível de alta tensão.',
      targetX: MISSION_COORDS.fuse.x,
      targetZ: MISSION_COORDS.fuse.z,
      targetLabel: 'Sala do Gerador (Oeste)',
    };
  }
  if (!flags.generatorPowered) {
    return {
      stage: 'power_generator',
      stepNumber: 2,
      totalSteps: 5,
      title: 'Restaurar Energia de Emergência',
      detail: 'Insere o fusível no quadro elétrico do Corredor Central para ligar o circuito.',
      targetX: MISSION_COORDS.generatorPanel.x,
      targetZ: MISSION_COORDS.generatorPanel.z,
      targetLabel: 'Quadro Elétrico',
    };
  }
  if (!flags.hasKeycard) {
    return {
      stage: 'find_keycard',
      stepNumber: 3,
      totalSteps: 5,
      title: 'Obter o Cartão da Farmácia',
      detail: 'Explora a Enfermaria (Ala Este), elimina as ameaças e apanha o cartão magnético.',
      targetX: MISSION_COORDS.keycard.x,
      targetZ: MISSION_COORDS.keycard.z,
      targetLabel: 'Enfermaria (Este)',
    };
  }
  if (!flags.hasInsulin) {
    return {
      stage: 'collect_insulin',
      stepNumber: 4,
      totalSteps: 5,
      title: 'Recolher a Insulina para Sofia',
      detail: 'Abre o portão da Farmácia Norte e retira a caixa térmica do frigorífico.',
      targetX: MISSION_COORDS.insulin.x,
      targetZ: MISSION_COORDS.insulin.z,
      targetLabel: 'Farmácia Norte',
    };
  }
  if (!flags.extracted) {
    return {
      stage: 'extract_refuge',
      stepNumber: 5,
      totalSteps: 5,
      title: 'Regressar à Porta do Refúgio',
      detail: 'Corre até à saída sul do corredor com a insulina — os infetados acordaram!',
      targetX: MISSION_COORDS.refugeExit.x,
      targetZ: MISSION_COORDS.refugeExit.z,
      targetLabel: 'Saída Sul (Refúgio)',
    };
  }
  return {
    stage: 'completed',
    stepNumber: 5,
    totalSteps: 5,
    title: 'Insulina Entregue',
    detail: 'Sofia recebeu a dose a tempo. Missão cumprida.',
    targetX: MISSION_COORDS.refugeExit.x,
    targetZ: MISSION_COORDS.refugeExit.z,
    targetLabel: 'Refúgio Seguro',
  };
}

export function isPointInsideHospital(
  x: number,
  z: number,
  radius: number,
  pharmacyUnlocked: boolean
): boolean {
  // Check the 4 cardinal perimeter sample points plus center against the union of walkable zones
  const samples: Array<[number, number]> = [
    [x, z],
    [x + radius * 0.72, z],
    [x - radius * 0.72, z],
    [x, z + radius * 0.72],
    [x, z - radius * 0.72],
  ];

  for (const [sx, sz] of samples) {
    let insideAny = false;
    for (const zone of HOSPITAL_ZONES) {
      if (!pharmacyUnlocked && (zone.id === 'pharmacy_door' || zone.id === 'north_pharmacy')) {
        continue;
      }
      if (sx >= zone.minX && sx <= zone.maxX && sz >= zone.minZ && sz <= zone.maxZ) {
        insideAny = true;
        break;
      }
    }
    if (!insideAny) return false;
  }
  return true;
}

export function isPositionWalkable(
  x: number,
  z: number,
  radius: number,
  obstacles: readonly ObstacleBox[],
  pharmacyUnlocked: boolean
): boolean {
  if (!isPointInsideHospital(x, z, radius, pharmacyUnlocked)) {
    return false;
  }
  for (const box of obstacles) {
    if (x + radius > box.minX && x - radius < box.maxX && z + radius > box.minZ && z - radius < box.maxZ) {
      return false;
    }
  }
  return true;
}

export function resolveSlideMovement(
  currentX: number,
  currentZ: number,
  deltaX: number,
  deltaZ: number,
  radius: number,
  obstacles: readonly ObstacleBox[],
  pharmacyUnlocked: boolean
): { x: number; z: number; moved: boolean } {
  let nextX = currentX;
  let nextZ = currentZ;

  if (deltaX !== 0 && isPositionWalkable(currentX + deltaX, currentZ, radius, obstacles, pharmacyUnlocked)) {
    nextX = currentX + deltaX;
  }
  if (deltaZ !== 0 && isPositionWalkable(nextX, currentZ + deltaZ, radius, obstacles, pharmacyUnlocked)) {
    nextZ = currentZ + deltaZ;
  }

  const moved = Math.abs(nextX - currentX) > 1e-5 || Math.abs(nextZ - currentZ) > 1e-5;
  return { x: nextX, z: nextZ, moved };
}

export function computeShotDamage(
  weapon: WeaponSpec,
  distance: number,
  isHeadshot: boolean
): number {
  if (distance > weapon.range) return 0;
  let falloff = 1;
  if (weapon.id === 'shotgun') {
    falloff = Math.max(0.32, 1 - Math.max(0, distance - 4.5) / (weapon.range - 3.5));
  } else if (weapon.id === 'flamethrower') {
    falloff = Math.max(0.45, 1 - distance / (weapon.range * 1.6));
  } else if (weapon.id === 'pistol') {
    falloff = Math.max(0.65, 1 - Math.max(0, distance - 14) / 30);
  }
  const raw = weapon.damage * falloff * (isHeadshot ? weapon.headshotMult : 1);
  return Math.max(1, Math.round(raw));
}

export function applyReload(
  weaponId: WeaponId,
  state: WeaponRuntimeState
): WeaponRuntimeState {
  const spec = WEAPON_SPECS[weaponId];
  if (spec.isMelee || spec.magSize <= 0) return state;
  const needed = spec.magSize - state.mag;
  if (needed <= 0 || state.reserve <= 0) return state;
  const loaded = Math.min(needed, state.reserve);
  return {
    mag: state.mag + loaded,
    reserve: state.reserve - loaded,
  };
}

export function applyPlayerDamage(
  currentHp: number,
  damage: number
): { hp: number; dead: boolean } {
  const nextHp = Math.max(0, Math.round(currentHp - Math.max(0, damage)));
  return { hp: nextHp, dead: nextHp <= 0 };
}

export function applyMedkitHeal(
  currentHp: number,
  maxHp: number,
  medkits: number,
  healAmount = 48
): { hp: number; medkits: number; healed: boolean } {
  if (medkits <= 0 || currentHp <= 0 || currentHp >= maxHp) {
    return { hp: currentHp, medkits, healed: false };
  }
  return {
    hp: Math.min(maxHp, currentHp + healAmount),
    medkits: medkits - 1,
    healed: true,
  };
}
