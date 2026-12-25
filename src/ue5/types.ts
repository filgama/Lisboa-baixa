export type GuideModuleId = 'render' | 'lighting' | 'pbr' | 'camera' | 'gdd';

export type LutPresetId = 'quarantine' | 'raccoon' | 'overcast';

export type ShoulderSide = 'right' | 'left';

export interface Ue5SceneParams {
  // 1. Projeto & Renderização (UE 5.5 PS5 / PC Médio-Alto 60 FPS)
  hwrtEnabled: boolean;
  hwrtRayCount: number; // 16 | 32 | 64
  vsmMaxPages: number; // 1024 | 2048 | 4096
  screenPercentage: number; // 55 - 100 (TSR)
  volumetricGridSize: number; // 8 | 16
  volumetricHistoryWeight: number; // 0.65 - 0.92
  rayTracingCullingRadius: number; // cm (e.g. 15000)

  // 2. Iluminação, Atmosfera & Post-Process Volume
  directionalLux: number; // 0.4 - 4.0 (moonlight / overcast break)
  fogDensity: number; // 0.015 - 0.09
  volumetricScattering: number; // 0.2 - 1.8
  ev100Locked: boolean;
  ev100Value: number; // -1.5 to 3.0
  lutPreset: LutPresetId;

  // 3. Master Material PBR (Vertex Painting R=Musgo, B=Poças)
  mossCoverage: number; // 0 - 1 (Vertex Color R)
  puddleCoverage: number; // 0 - 1 (Vertex Color B)
  heightContrast: number; // 1.0 - 6.0 (HeightLerp Contrast)
  porosityDarken: number; // 0.35 - 0.85 (Albedo wet darkening multiplier)
  rainRipples: number; // 0 - 1

  // 4. Câmara Over-The-Shoulder & Lanterna Volumétrica (C++)
  cameraLagSpeed: number; // 3 - 22
  cameraRotationLag: number; // 4 - 24
  shoulderSide: ShoulderSide;
  flashlightEnabled: boolean;
  flashlightConeAngle: number; // 18 - 44 degrees
  flashlightVolumetricIntensity: number; // 1.0 - 9.0
  flashlightSwayLag: number; // 4 - 20
}

export interface GpuPassMetric {
  id: string;
  label: string;
  ms: number;
  color: string;
  note: string;
}

export interface FrameBudgetBreakdown {
  passes: GpuPassMetric[];
  totalMs: number;
  targetMs: number;
  estimatedFps: number;
  withinBudget: boolean;
  headroomMs: number;
}

export interface ProjectSettingItem {
  id: string;
  section: string;
  setting: string;
  value: string;
  rationale: string;
}

export type MaterialNodeId =
  | 'vertexColor'
  | 'concreteTextures'
  | 'mossTextures'
  | 'heightLerp'
  | 'porosityDarken'
  | 'roughnessLerp'
  | 'normalFlatten'
  | 'materialOutput';

export interface MaterialNodeSpec {
  id: MaterialNodeId;
  title: string;
  category: 'Input' | 'Texture' | 'Blend' | 'Wetness' | 'Output';
  x: number;
  y: number;
  accent: string;
  summary: string;
  pins: Array<{ name: string; type: string; connection: string }>;
  formula: string;
  ue5Tip: string;
}

export interface SandboxLiveState {
  playerX: number;
  playerZ: number;
  yawDeg: number;
  moving: boolean;
  flashlightOn: boolean;
  shoulderSide: ShoulderSide;
  autoExposureDrift: number;
}
