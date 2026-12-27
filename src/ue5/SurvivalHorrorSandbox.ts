import * as THREE from 'three';
import { LEVE } from './render/leve';
import { controls, PAD, shape } from '../game/controls';
import { acelera, APANHAR, roda, SALTO } from './anim/marcha';
import type { SandboxLiveState, Ue5SceneParams } from './types';
import { DEFAULT_UE5_PARAMS, LUT_PRESET_META, ev100ToExposure } from './ue5Calculations';
import { createSandboxTextures, type SandboxTextureBundle } from './sandboxTextures';
import {
  createHospitalOvercastEnvTexture,
  type VertexPaintUniforms,
} from './sandbox/vertexPaintedMaterial';
import { Flames } from './sandbox/flames';
import type { WorldPickupItem } from './sandbox/pickups';
import {
  SurvivorRig as Rig,
  buildSurvivorCharacterRig,
  type FlashlightBeamUniforms,
  type SurvivorRig,
} from './sandbox/SurvivorCharacterRig';
import { MonsterSystem, type MonsterEntity } from './sandbox/MonsterSystem';
import {
  WEAPON_ORDER,
  WEAPON_SPECS,
  applyMedkitHeal,
  applyPlayerDamage,
  applyReload,
  computeShotDamage,
  createInitialWeapons,
  cycleWeapon,
  type GameHudSnapshot,
  type GamePhase,
  type MissionFlags,
  type WeaponId,
  type WeaponRuntimeState,
} from '../game/gameRules';
import { gameAudio } from '../game/gameAudio';
import { createHospitalLevel } from '../game/levels/hospital';
import { createBaixaLevel } from '../game/levels/baixa';
import type { BaixaData } from '../game/levels/baixaPlan';
import type { Level, LevelId } from '../game/levels/types';
import { Director, type StoryHud } from '../story/director';
import { weaponGeometry } from './creatures/weapons';
import { organicMaterial } from './creatures/material';
import { gunMaps } from './models/library';
import { WADE, clockHands, loadSave, wade, type Hero } from '../story/core';
import { Place, isHeavy, type Host } from '../story/place';
import { storyAudio } from '../story/audio';
import { PostFx, type Air, type PostLevel } from './render/post';
import { clock, softenShadows, skipDarkLights, steadyPoints } from './render/shade';
import { mirrorEvery, mirrorScale, drawMirrors } from './render/water';
import { refineClear, refineLater, refineStep, spreadCull } from './render/lod';
import { Governor, ladder, pocket } from './render/governor';
import { LightSlots } from './render/luzes';
import { Pace } from './render/cadencia';
import { cullFields, captures, view } from '../baixa/field.js';
import { findModel, glint } from './sandbox/achados';
import { createObjectiveBeacon, createPickupSpawner } from './sandbox/pickups';

const MELEE_TIME = { axe: 0.52, knife: 0.26 } as const;

/** sem placa gráfica o jogo usa malhas leves e dispensa sombras */
export function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const info = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(info);
  } catch {
    return false;
  }
}

/** a pergunta faz-se antes de criar o desenhador, porque a resposta decide como ele nasce */
function softwareGl(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return false;
  const soft = detectSoftwareWebGL(gl); gl.getExtension('WEBGL_lose_context')?.loseContext(); return soft;
}
/** a distância conta-se às oitavas (1, 2, 4, 8 m…): dentro de cada uma agrupa-se por material, para não trocar de programa a cada peça */
const band = (q: Drawn): number => Math.floor(Math.log2(Math.max(1, q.z)));
/** de perto para longe: o que fica tapado não chega a ser pintado. `userData.rank`: 0 à frente, 9 no fim (céu) */
const nearFirst = (a: Drawn, b: Drawn): number => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || rank(a) - rank(b) || band(a) - band(b) || a.material.id - b.material.id || a.z - b.z || a.id - b.id;
interface Drawn { groupOrder: number; renderOrder: number; material: THREE.Material; z: number; id: number; object: THREE.Object3D }
const rank = (q: Drawn): number => q.object.userData.veu ? -1 : (q.object as THREE.SkinnedMesh).isSkinnedMesh ? 0 : (q.object.userData.rank as number | undefined) ?? 2;

/** `?imagem=0|1|2` fixa a qualidade e obriga ao caminho completo, mesmo sem placa gráfica */
const FORCED = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('imagem');

export class SurvivalHorrorSandbox {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: SandboxTextureBundle;
  private envTexture: THREE.Texture;

  private params: Ue5SceneParams;
  private disposed = false;
  private contextLost = false;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTickMs = 0;
  private elapsedTime = 0;
  private runElapsedSec = 0;

  // Lights & Atmosphere
  private level!: Level;
  private flames!: Flames;
  private fog!: THREE.FogExp2;

  // Master Material PBR Shader Uniforms
  private vertexPaintUniforms: VertexPaintUniforms;

  // 3rd-Person Survivor Character Rig (Tomás)
  private story: Director | null = null;
  private readonly rigs = new Map<Hero, SurvivorRig>();
  private watchT = 0;
  private magT = 0;
  private depth = 0;
  private playerRoot!: THREE.Group;
  private rig!: SurvivorRig;
  private muzzleFlashMesh!: THREE.Mesh;
  private muzzleLight!: THREE.PointLight;
  private inspectFillLight!: THREE.PointLight;
  private inspectRimLight!: THREE.PointLight;
  private flashlightHead!: THREE.Object3D;
  private flashlightSpot!: THREE.SpotLight;
  /** acesa ou apagada pela intensidade: tirar a luz da cena obrigava a recompilar todos os materiais */
  private torch = true;
  private beamPower = 15;
  private readonly bounce = new THREE.PointLight('#d8c6a6', 0, 9, 1.6);
  private flashlightTarget!: THREE.Object3D;
  private flashlightBeamMesh!: THREE.Mesh;
  private flashlightBeamUniforms!: FlashlightBeamUniforms;
  private flashlightLensMat!: THREE.MeshStandardMaterial;

  // Environment, Interactables & Monster AI System
  private monsterSystem!: MonsterSystem;

  // Core Game State Machine
  private phase: GamePhase = 'title';
  private hp = 100;
  private readonly maxHp = 100;
  private stamina = 100;
  private owned = new Set<WeaponId>(['pistol']);
  private meleeWeapon: 'axe' | 'knife' = 'knife';
  private fireHeld = false;
  private stick = { x: 0, y: 0 };
  private lookPointer: number | null = null;
  private street: string | null = null;
  private streetTimer = 0;
  private bossKilled = false;
  private exitWarned = 0;
  private medkits = 1;
  private crouching = false;
  private sprinting = false;
  private aiming = false;
  private activeWeapon: WeaponId = 'pistol';
  private weapons: Record<WeaponId, WeaponRuntimeState> = createInitialWeapons();
  private fireCooldownTimer = 0;
  private reloadTimer = 0;
  private reloadDuration = 0;
  private meleeSwingTimer = 0;
  private muzzleFlashTimer = 0;
  private recoilKick = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private damageFlash = 0;
  private defeatDelayTimer = 0;
  private hitMarker: 'none' | 'hit' | 'headshot' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;

  // Run telemetry
  private kills = 0;
  private headshots = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private extractionWaveSpawned = false;
  private missionFlags: MissionFlags = {
    hasFuse: false,
    generatorPowered: false,
    hasKeycard: false,
    hasInsulin: false,
    extracted: false,
  };

  // Player & Camera Transform State
  private playerPos = new THREE.Vector3();
  private playerYaw = 0;
  private desiredCamYaw = 0;
  private desiredCamPitch = -0.05;
  private smoothedCamYaw = 0;
  private smoothedCamPitch = -0.05;
  private smoothedCamPos = new THREE.Vector3();
  private smoothedShoulderSign = 1;
  private smoothedFlashlightDir = new THREE.Vector3(0.05, -0.05, -1);
  private readonly pace = new THREE.Vector3();
  private readonly footing = (x: number, z: number): number => this.level.height(x, z);
  private lastFootstepCycle = 0;
  private isMoving = false;
  /** a agachar para saltar (s), velocidade vertical no ar, onde estava, e o que a mão vai buscar */
  private readonly corpoRoda = { yaw: 0, giro: 0 };
  private crouchJump = 0;
  private airV: number | null = null;
  private readonly wasAt = new THREE.Vector2(1e9, 0);
  private grab: { t: number; x: number; y: number; z: number; leve: number; mesh: THREE.Object3D | null; de: THREE.Vector3 } | null = null;
  private autoExposureDrift = 0;

  // 360° Character Inspect Mode
  private inspectMode = false;
  private inspectYaw = 0.28;
  private inspectPitch = -0.03;
  private smoothedInspectYaw = 0.28;
  private smoothedInspectPitch = -0.03;

  // Input & Resize State
  private keys = new Set<string>();
  private pointerLocked = false;
  private draggingLook = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private resizeObserver: ResizeObserver | null = null;
  private resizeRafId: number | null = null;
  private lastCanvasW = 0;
  private lastCanvasH = 0;

  // Callbacks
  private onLiveState?: (state: SandboxLiveState) => void;
  private onHudState?: (snapshot: GameHudSnapshot) => void;
  private onActionToggle?: (patch: Partial<Ue5SceneParams>) => void;
  private onContextLostChange?: (lost: boolean) => void;
  private onInspectModeChange?: (inspecting: boolean) => void;
  private onToggleStudioDrawer?: () => void;
  private lastHudEmit = 0;

  // Zero-GC scratch helpers
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _camTarget = new THREE.Vector3();
  private readonly _camDesiredPos = new THREE.Vector3();
  private readonly _flashOrigin = new THREE.Vector3();
  private readonly _flashAim = new THREE.Vector3();
  private readonly _raycaster = new THREE.Raycaster();
  private readonly _rayNdc = new THREE.Vector2();

  constructor(
    container: HTMLElement,
    initialParams: Ue5SceneParams = DEFAULT_UE5_PARAMS,
    callbacks?: {
      onLiveState?: (state: SandboxLiveState) => void;
      onHudState?: (snapshot: GameHudSnapshot) => void;
      onActionToggle?: (patch: Partial<Ue5SceneParams>) => void;
      onContextLostChange?: (lost: boolean) => void;
      onInspectModeChange?: (inspecting: boolean) => void;
      onToggleStudioDrawer?: () => void;
    },
    levelId: LevelId = 'hospital',
    baixaData: BaixaData = null
  ) {
    this.container = container;
    this.params = { ...initialParams };
    this.onLiveState = callbacks?.onLiveState;
    this.onHudState = callbacks?.onHudState;
    this.onActionToggle = callbacks?.onActionToggle;
    this.onContextLostChange = callbacks?.onContextLostChange;
    this.onInspectModeChange = callbacks?.onInspectModeChange;
    this.onToggleStudioDrawer = callbacks?.onToggleStudioDrawer;

    // 1. WebGLRenderer setup (software-WebGL safe)
    const soft = FORCED === null && softwareGl();
    this.renderer = new THREE.WebGLRenderer({
      // com pós-processamento a cena é alisada na imagem intermédia; alisar também o ecrã era pagar duas vezes
      antialias: soft,
      powerPreference: 'high-performance',
      stencil: false,
      failIfMajorPerformanceCaveat: false,
    });
    const gl = this.renderer.getContext();
    this.contextLost = gl.isContextLost();
    this.isSoftwareGl = soft;
    this.touch = LEVE > 0 || !!window.matchMedia?.('(pointer: coarse)').matches;
    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    this.lastCanvasW = initW;
    this.lastCanvasH = initH;
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.setSize(initW, initH, false);
    this.renderer.setOpaqueSort(nearFirst);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = ev100ToExposure(
      this.params.ev100Value,
      this.params.ev100Locked
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && LEVE !== 2;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    if (LEVE) this.renderer.capabilities.getMaxAnisotropy = () => 2;
    softenShadows();
    skipDarkLights();
    if (!this.contextLost) this.post = new PostFx(this.renderer, FORCED !== null ? (Number(FORCED) as PostLevel) : this.isSoftwareGl ? 0 : this.touch ? 1 : 2, this.samples(initW, initH));
    if (!this.contextLost && !this.isSoftwareGl) { const l = this.rungs(initW, initH); this.governor = new Governor(l.steps, l.start, 1000 / 60, this.touch); if ((FORCED === null || LEVE) && this.post) { this.post.scale = this.governor.now.scale; this.post.misty = this.governor.now.air; } }
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.outline = 'none';
    this.renderer.domElement.tabIndex = 0;
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & Environment
    this.scene = new THREE.Scene();
    const lut = LUT_PRESET_META[this.params.lutPreset];
    this.scene.background = new THREE.Color(lut.skyHex);
    this.fog = new THREE.FogExp2(lut.fogHex, this.params.fogDensity);
    this.scene.fog = this.fog;

    if (!this.contextLost) {
      this.envTexture = createHospitalOvercastEnvTexture(this.renderer);
      this.scene.environment = this.envTexture;
    } else {
      this.envTexture = new THREE.Texture();
    }

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(54, initW / initH, 0.12, 85);

    // 4. PBR Textures & Vertex-Paint Uniforms
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createSandboxTextures(maxAniso, this.isSoftwareGl || LEVE ? 256 : 512);
    this.vertexPaintUniforms = {
      uMossMap: { value: this.textures.moss.albedo },
      uConcreteHeightMap: { value: this.textures.concrete.height },
      uMossHeightMap: { value: this.textures.moss.height },
      uMossCoverage: { value: this.params.mossCoverage },
      uPuddleCoverage: { value: this.params.puddleCoverage },
      uHeightContrast: { value: this.params.heightContrast },
      uPorosityDarken: { value: this.params.porosityDarken },
      uRainRipples: { value: this.params.rainRipples },
      uTime: { value: 0 },
    };

    // 5. Cenário, sobrevivente e infetados
    if (levelId === 'preia') {
      const store = (() => { try { return window.localStorage; } catch { return null; } })();
      const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
      this.story = new Director({
        renderer: this.contextLost ? null : this.renderer, textures: this.textures, data: baixaData, soft: this.isSoftwareGl, host: this.host(),
        spawnPickup: (p) => createPickupSpawner(p.root as unknown as THREE.Scene, p.pickups, (x, z) => p.floor(x, z), true),
        beacon: (root) => createObjectiveBeacon(root as unknown as THREE.Scene),
      }, loadSave(store, touch), store, (p) => this.enterPlace(p));
      this.level = this.story.place;
      this.scene.add(this.story.place.root);
    } else this.level = levelId === 'baixa'
      ? createBaixaLevel(this.scene, this.renderer, baixaData, this.isSoftwareGl)
      : createHospitalLevel(this.scene, this.textures, this.vertexPaintUniforms, this.isSoftwareGl);
    this.camera.far = this.level.far;
    this.camera.updateProjectionMatrix();
    this.placeAtSpawn();

    const rig = buildSurvivorCharacterRig(
      this.scene,
      this.textures,
      this.playerPos,
      this.playerYaw,
      this.isSoftwareGl
    );
    this.playerRoot = rig.playerRoot;
    this.rig = rig.rig;
    this.rigs.set('tomas', rig.rig);
    rig.rig.tape.visible = false;
    this.muzzleFlashMesh = rig.muzzleFlashMesh;
    this.muzzleLight = rig.muzzleLight;
    this.inspectFillLight = rig.inspectFillLight;
    this.inspectRimLight = rig.inspectRimLight;
    this.flashlightHead = rig.flashlightHead;
    this.flashlightSpot = rig.flashlightSpot;
    this.scene.add(this.bounce);
    this.flashlightTarget = rig.flashlightTarget;
    this.flashlightBeamMesh = rig.flashlightBeamMesh;
    this.flashlightBeamUniforms = rig.flashlightBeamUniforms;
    this.flashlightLensMat = rig.flashlightLensMat;

    this.flames = new Flames(this.scene);
    this.monsterSystem = new MonsterSystem(this.scene, this.level, this.flames, this.isSoftwareGl);
    this.level.spawnInitial(this.monsterSystem);
    this.level.sync(this.missionFlags);

    this.updateParams(this.params);
    if (this.story) { this.enterPlace(this.story.place); this.story.place.begin(); }
    this.syncBodyState();
    this.snapCameraImmediate();

    if (!this.isSoftwareGl && !this.contextLost) {
      if (this.post?.level) this.renderer.setRenderTarget(this.post.target);
      this.scene.updateMatrixWorld(); this.lights.settle(this.scene, this.playerPos);
      if (!this.warming) this.renderer.compile(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
    }

    this.bindEvents();
    this.emitHudSnapshot(true);
    this.lastTickMs = performance.now();
    this.scheduleNextFrame();
  }

  // ——— história ———
  private get stage(): Place | null { return this.story ? this.story.place : null; }

  private enterPlace(p: Place): void {
    this.level = p;
    this.monsterSystem.level = p;
    this.monsterSystem.clearAll();
    this.scene.add(p.root);
    this.scene.background = new THREE.Color(p.background ?? p.fog[0]);
    this.scene.environmentIntensity = p.ambient * 1.6;
    this.camera.far = p.far;
    let rig = this.rigs.get(p.hero);
    if (!rig) {
      rig = new Rig(this.textures, this.isSoftwareGl, this.flashlightLensMat, p.hero);
      this.scene.add(rig.root);
      this.rigs.set(p.hero, rig);
    }
    for (const [who, q] of this.rigs) q.root.visible = who === p.hero && this.phase !== 'title';
    // o equipamento diz a hora: a fita vem do Terreiro, a queimadura dos cofres
    rig.tape.visible = p.hero === 'tomas' && p.minute > 22;
    rig.burn.visible = p.line === 'ferro' || p.line === 'nave' || p.ctx.chapter === 10;
    this.rig = rig;
    this.playerRoot = rig.root;
    this.flashlightHead = rig.flashlightHead;
    this.owned = new Set(p.startWeapons);
    this.weapons = createInitialWeapons();
    this.activeWeapon = p.startWeapons[0];
    this.hp = this.maxHp;
    this.reloadTimer = this.reloadDuration = this.fireCooldownTimer = 0;
    this.aiming = this.crouching = this.fireHeld = false;
    this.bossKilled = true;
    this.params.flashlightEnabled = true;
    this.updateParams(this.params);
    this.placeAtSpawn();
    this.camera.updateProjectionMatrix();
    this.snapCameraImmediate();
    refineClear();
    this.warmUp();
  }

  private warming: { asked: boolean; ready: boolean; drawn: number; since: number } | null = null;
  /**
   * Tudo o que um lugar novo obriga a preparar faz-se com o ecrã ainda escuro: programas compilados em paralelo,
   * malhas leves, mapas de sombra e o reflexo da rua. Quando a cena abre já não há nada por fazer.
   */
  private warmUp(): void {
    if (this.governor?.fresh()) this.applyRung(false);
    if (this.isSoftwareGl || this.contextLost || !this.story) return;
    this.warming = { asked: false, ready: false, drawn: 0, since: performance.now() };
  }
  private finds: THREE.Group | null = null;
  /**
   * Põe à vista, às escuras, o que está escondido, fora do ecrã ou só vai cair a meio do jogo, para as malhas e as
   * texturas seguirem já para a placa. As luzes escondidas ficam apagadas: acendê-las obrigava a recompilar tudo.
   */
  private reveal(): () => void {
    if (!this.finds) {
      this.finds = new THREE.Group();
      for (const k of ['ammo_pistol', 'ammo_shotgun', 'ammo_rifle', 'ammo_fuel', 'medkit'] as const) { const m = findModel(k); if (m) this.finds.add(m); }
      this.finds.add(glint());
    }
    this.finds.position.copy(this.playerPos); this.scene.add(this.finds);
    const off: THREE.Object3D[] = [], free: THREE.Object3D[] = [], dark: THREE.Object3D[] = [];
    const walk = (o: THREE.Object3D, seen: boolean): void => {
      if ((o as THREE.Light).isLight) { if (!seen && o.visible) dark.push(o); return; }
      const now = seen && o.visible; if (!o.visible) off.push(o);
      const draws = (o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite;
      if (draws && o.frustumCulled) free.push(o);
      for (const c of o.children) walk(c, now);
    };
    walk(this.scene, true);
    for (const o of dark) o.visible = false; for (const o of off) if (!(o as THREE.Light).isLight) o.visible = true; for (const o of free) o.frustumCulled = false;
    return () => { for (const o of dark) o.visible = true; for (const o of off) o.visible = false; for (const o of free) o.frustumCulled = true; this.finds?.removeFromParent(); };
  }
  /** um passo do aquecimento; devolve true enquanto o ecrã deve continuar escuro */
  private warm(): boolean {
    const w = this.warming; if (!w) return false;
    // ao fim de 12 segundos abre de qualquer maneira
    const late = performance.now() - w.since > 12000;
    if (!w.asked) {
      // só agora, um fotograma depois de entrar: o protagonista e quem o espera já estão em cena
      w.asked = true; this.stepSimulation(0.001); this.monsterSystem.rehearse(true, this.playerPos.x, this.playerPos.y, this.playerPos.z); steadyPoints(this.scene); refineLater(this.playerRoot); if (this.stage) refineLater(this.stage.root); this.choose(); this.emitHudSnapshot(true);
      if (this.post?.level) this.renderer.setRenderTarget(this.post.target);
      this.scene.updateMatrixWorld(); this.lights.settle(this.scene, this.playerPos);
      void this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined).then(() => { w.ready = true; });
      this.renderer.setRenderTarget(null);
    }
    if (!refineStep(24, true) && !late) return true;
    if (!w.ready && !late) return true;
    this.post?.rescan();
    if (w.drawn === 0) { const back = this.reveal(); this.draw(); back(); this.monsterSystem.rehearse(false); } else this.draw();
    if (++w.drawn < 3 && !late) return true;
    this.warming = null as typeof this.warming; this.lastTickMs = performance.now(); this.governor?.hold();
    return false;
  }

  private host(): Host {
    const self = this;
    return {
      get player() { return self.playerPos; },
      spawn: (id, a, x, z, alert) => self.monsterSystem.spawnMonster(id, a, x, z, alert),
      foes: () => self.monsterSystem?.monsters ?? [],
      alert: (x, z, r) => self.monsterSystem.alertMonstersInRadius(x, z, r),
      yaw: () => self.desiredCamYaw,
      aiming: () => self.aiming,
      weapon: () => self.activeWeapon,
      put(x, z, yaw) { self.playerPos.set(x, self.level.height(x, z), z); if (yaw !== undefined) self.playerYaw = self.desiredCamYaw = yaw; self.snapCameraImmediate(); },
      turn(yaw) { self.desiredCamYaw = yaw; },
      hurt: (n) => self.handlePlayerDamaged(n),
      shake(n) { self.cameraTrauma = Math.min(1, self.cameraTrauma + n); },
      give(w) { self.owned.add(w); self.activeWeapon = w; self.reloadTimer = 0; gameAudio.play('door_unlock'); },
      arm(list, ammo) { self.owned = new Set(list); if (!self.owned.has(self.activeWeapon)) self.activeWeapon = list[0]; for (const [w, q] of Object.entries(ammo)) self.weapons[w as WeaponId] = { mag: q[0], reserve: q[1] }; },
      lantern(on) { if (on !== undefined && on !== self.params.flashlightEnabled) { self.params.flashlightEnabled = on; self.updateParams(self.params); } return self.params.flashlightEnabled; },
      burn: (x, y, z, size = 0.6) => self.flames.emit(x + (Math.random() - 0.5) * size, y, z + (Math.random() - 0.5) * size, 0, 1.2 + Math.random(), 0, 0.5 + Math.random() * 0.3, size),
      sparks: (x, y, z, n, colour, speed) => self.monsterSystem.spawnBurstParticles(x, y, z, n, colour, speed),
      rig: (who) => new Rig(self.textures, self.isSoftwareGl, new THREE.MeshStandardMaterial({ color: '#fffbf0', emissive: '#fff0cc', emissiveIntensity: 4 }), who),
      mine: () => self.rig ?? null,
      shot: () => self.shotsFired,
      ammo: (w) => self.weapons[w],
      hp: () => self.hp,
      eye() { self.snapCameraImmediate(); const p = self.camera.position, d = self.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(6).add(p); return { from: [p.x, p.y, p.z], look: [d.x, d.y, d.z], fov: self.stage?.view.fov ?? 54 }; },
      gun(w) { const g = weaponGeometry(w); g.userData.keep = true; const m = new THREE.Mesh(g, organicMaterial(0.25, gunMaps(w))); m.castShadow = !self.isSoftwareGl; return m; },
    };
  }
  public get storySave() { return this.story?.save ?? null; }
  /** começa ou retoma a história */
  public playStory(chapter: number, part = 0): void { this.story?.select(chapter, part); this.phase = 'title'; this.startNewGame(); }
  public setStoryOption(k: 'help' | 'softFlash', on: boolean): void { if (!this.story) return; this.story.save[k] = on; this.story.persist(); this.emitHudSnapshot(true); }
  public skipFilm(): void { this.stage?.skip(); }
  public raiseWatch(): void { this.watchT = 3.6; this.emitHudSnapshot(true); }
  private storyHud(): StoryHud | null {
    if (!this.story) return null;
    const w = this.weapons[this.activeWeapon], spec = WEAPON_SPECS[this.activeWeapon];
    return this.story.hud({ watch: this.watchT > 0, mag: this.magT > 0 && !spec.isMelee ? { left: w.mag, size: spec.magSize, reserve: w.reserve } : null, swim: this.depth >= 1.32, tremor: Math.max(0, 1 - this.hp / 55) });
  }

  private placeAtSpawn(): void {
    const { x, z, yaw } = this.level.spawn;
    this.playerPos.set(x, this.level.height(x, z), z);
    this.playerYaw = this.desiredCamYaw = yaw;
    this.desiredCamPitch = -0.05;
  }

  private syncBodyState(): void {
    const bodyState = this.phase === 'victory' ? 'gameover' : this.phase;
    document.body.dataset.state = bodyState;
    gameAudio.ambience(this.level.sky && this.phase === 'playing' ? 0.13 : 0);
    if (this.phase !== 'playing') storyAudio.stop();
  }

  public startNewGame(): void {
    this.keys.clear();
    this.draggingLook = false;
    this.fireHeld = false;
    this.aiming = false;
    this.crouching = false;
    this.sprinting = false;
    this.inspectMode = false;
    this.hp = this.maxHp;
    this.stamina = 100;
    this.medkits = 1;
    this.activeWeapon = 'pistol';
    this.weapons = createInitialWeapons();
    this.fireCooldownTimer = 0;
    this.reloadTimer = 0;
    this.reloadDuration = 0;
    this.meleeSwingTimer = 0;
    this.muzzleFlashTimer = 0;
    this.recoilKick = 0;
    this.crouchJump = 0; this.airV = null; this.wasAt.x = 1e9; this.dropGrab();
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.damageFlash = 0;
    this.defeatDelayTimer = 0;
    this.hitMarker = 'none';
    this.hitMarkerTimer = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.runElapsedSec = 0;
    this.extractionWaveSpawned = false;
    this.owned = new Set(this.level.startWeapons);
    this.bossKilled = false;
    this.fireHeld = false;

    this.missionFlags = {
      hasFuse: false,
      generatorPowered: false,
      hasKeycard: false,
      hasInsulin: false,
      extracted: false,
    };

    this.level.sync(this.missionFlags);
    for (const p of this.level.pickups) {
      p.collected = false;
      p.mesh.visible = true;
    }
    this.placeAtSpawn();
    this.monsterSystem.clearAll();
    this.level.spawnInitial(this.monsterSystem);
    this.setInspectMode(false);

    this.phase = 'playing';
    this.story?.load();
    this.syncBodyState();
    if (!this.story) this.showBanner(this.level.texts.start);
    this.snapCameraImmediate();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.renderer.domElement.focus?.();
    this.emitHudSnapshot(true);
  }

  public setPhase(next: GamePhase): void {
    if (next === 'playing' && (this.phase === 'title' || this.phase === 'gameover' || this.phase === 'victory')) {
      this.startNewGame();
      return;
    }
    this.phase = next;
    if (next === 'title') this.story?.title();
    this.syncBodyState();
    if (next !== 'playing') {
      this.keys.clear();
      this.draggingLook = false;
      this.aiming = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } else {
      this.keys.clear();
      this.renderer.domElement.focus?.();
    }
    this.emitHudSnapshot(true);
  }

  public requestPointerLock(): void {
    if (this.phase !== 'playing') return;
    try {
      const res = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // ignore in sandboxed iframes
    }
  }

  public toggleMute(): void {
    gameAudio.muted = !gameAudio.muted;
    this.syncBodyState();
    this.emitHudSnapshot(true);
  }

  public equipWeapon(id: WeaponId): void {
    if (this.phase !== 'playing') return;
    if (this.activeWeapon === id || !this.owned.has(id)) return;
    if (this.stage && isHeavy(id) && !WADE[wade(this.depth)].long) return;
    this.activeWeapon = id;
    this.fireHeld = false;
    this.reloadTimer = 0;
    this.reloadDuration = 0;
    this.emitHudSnapshot(true);
  }

  public triggerReload(): void {
    if (this.phase !== 'playing') return;
    const spec = WEAPON_SPECS[this.activeWeapon];
    const state = this.weapons[this.activeWeapon];
    if (spec.isMelee || this.reloadTimer > 0) return;
    if (state.mag >= spec.magSize || state.reserve <= 0) { this.magT = 2.4; return; }
    this.reloadDuration = spec.reloadDuration;
    this.reloadTimer = spec.reloadDuration;
    gameAudio.play('reload');
    this.emitHudSnapshot(true);
  }

  public useMedkit(): void {
    if (this.phase !== 'playing') return;
    const res = applyMedkitHeal(this.hp, this.maxHp, this.medkits);
    if (!res.healed) return;
    this.hp = res.hp;
    this.medkits = res.medkits;
    gameAudio.play('heal');
    this.showBanner('Kit Médico aplicado (+48 Saúde)');
    this.emitHudSnapshot(true);
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing') return;

    const near = (p: { x: number; z: number }) => Math.hypot(p.x - this.playerPos.x, p.z - this.playerPos.z), { coords, texts } = this.level;
    const item = this.nearestPickup();
    if (item) {
      this.collectPickup(item);
      return;
    }
    if (this.stage) { this.stage.interact(); return; }
    if (near(coords.generatorPanel) <= 2.5 && !this.missionFlags.generatorPowered) {
      if (this.missionFlags.hasFuse) {
        this.missionFlags.generatorPowered = true;
        this.level.sync(this.missionFlags);
        gameAudio.play('power_on');
        this.showBanner(texts.power);
        this.monsterSystem.alertMonstersInRadius(this.playerPos.x, this.playerPos.z, this.level.sky ? 30 : 12);
      } else {
        gameAudio.play('empty_click');
        this.showBanner(texts.needFuse);
      }
      this.emitHudSnapshot(true);
      return;
    }
    if (near(coords.pharmacyDoor) <= 2.8 && !this.isPharmacyUnlocked()) {
      gameAudio.play('empty_click');
      this.showBanner(this.missionFlags.generatorPowered ? texts.gateNoCard : texts.gateNoPower);
      this.emitHudSnapshot(true);
      return;
    }
    if (near(coords.refugeExit) <= 2.8 && this.missionFlags.hasInsulin) this.tryExtract();
  }

  private nearestPickup(): WorldPickupItem | null {
    let best = 2.35, out: WorldPickupItem | null = null;
    if (this.stage?.locked) return null;
    for (const p of this.level.pickups) {
      if (p.collected || (p.kind === 'insulin' && !this.isPharmacyUnlocked())) continue;
      const d = Math.hypot(p.x - this.playerPos.x, p.z - this.playerPos.z);
      if (d <= best) { best = d; out = p; }
    }
    return out;
  }

  /** só se foge com a insulina e, na Baixa, com a Quimera morta */
  private tryExtract(): void {
    if (this.monsterSystem.boss) {
      if (this.elapsedTime - this.exitWarned > 4) {
        this.exitWarned = this.elapsedTime;
        this.showBanner(this.level.texts.exitBlocked);
      }
      return;
    }
    this.completeMissionVictory();
  }

  private isPharmacyUnlocked(): boolean {
    return this.missionFlags.generatorPowered && this.missionFlags.hasKeycard;
  }

  private dropGrab(): void { this.guardaCoisa(); this.grab = null; }
  /** a coisa apanhada desaparece e volta ao sítio de onde saiu, para uma nova partida */
  private guardaCoisa(): void { const g = this.grab; if (g?.mesh) { g.mesh.visible = false; g.mesh.position.copy(g.de); g.mesh = null; } }
  /** nos últimos instantes antes do toque, a coisa vem ter com os dedos: os dois encontram-se a meio */
  private puxaCoisa(): void {
    const g = this.grab; if (!g?.mesh) return;
    const e = THREE.MathUtils.smoothstep(g.t, APANHAR.toque * 0.55, APANHAR.toque * 0.97); g.mesh.position.copy(g.de); if (e <= 0) return;
    g.mesh.updateWorldMatrix(true, true); (g.mesh.getObjectByName('pickupFloat') ?? g.mesh).getWorldPosition(this._v1);
    g.mesh.position.addScaledVector(this.rig.maoEsquerda(this._v2).sub(this._v1), e);
  }

  public triggerJump(): void {
    if (this.phase !== 'playing' || this.inspectMode || this.stage?.locked || this.story?.cutting || this.airV !== null || this.crouchJump || this.grab || this.depth > 0.6 || this.defeatDelayTimer > 0) return;
    if (this.crouching) { this.toggleCrouch(); return; }
    if (this.stamina < 8) return;
    this.stamina -= 8;
    this.crouchJump = 1e-6;
  }

  private collectPickup(p: WorldPickupItem): void {
    p.collected = true;
    this.dropGrab();
    // a mão vai lá primeiro: a coisa só desaparece quando os dedos lhe tocam. A andar, o gesto é mais raso
    if (!this.sprinting && !this.aiming && this.airV === null && this.depth < 1.32 && this.meleeSwingTimer <= 0) {
      (p.mesh.getObjectByName('pickupFloat') ?? p.mesh).getWorldPosition(this._v1);
      this.grab = { t: 0, x: p.x, y: Math.max(this._v1.y, this.playerPos.y + 0.04), z: p.z, leve: this.pace.length() > 1.2 ? 0.3 : 1, mesh: p.mesh, de: p.mesh.position.clone() };
      p.mesh.visible = true;
    } else p.mesh.visible = false;

    if (p.kind === 'fuse') {
      this.missionFlags.hasFuse = true;
      gameAudio.play('mission_complete');
      this.showBanner(this.level.texts.fuse);
    } else if (p.kind === 'keycard') {
      this.missionFlags.hasKeycard = true;
      gameAudio.play('door_unlock');
      this.showBanner(this.level.texts.keycard);
    } else if (p.kind === 'insulin') {
      this.missionFlags.hasInsulin = true;
      gameAudio.play('mission_complete');
      this.showBanner(this.level.texts.insulin);
      if (!this.extractionWaveSpawned) {
        this.extractionWaveSpawned = true;
        this.level.spawnExtraction(this.monsterSystem);
      }
    } else if (p.kind === 'ammo_pistol') {
      this.weapons.pistol.reserve += 10;
      gameAudio.play('pickup_item');
      this.showBanner('+10 Munições 9mm recolhidas');
    } else if (p.kind === 'ammo_shotgun') {
      this.weapons.shotgun.reserve += 4;
      gameAudio.play('pickup_item');
      this.showBanner('+4 Cartuchos de Caçadeira recolhidos');
    } else if (p.kind === 'ammo_rifle') {
      this.weapons.rifle.reserve += 5;
      gameAudio.play('pickup_item');
      this.showBanner('+5 Balas de rifle');
    } else if (p.kind === 'ammo_fuel') {
      this.weapons.flamethrower.reserve += 60;
      gameAudio.play('pickup_item');
      this.showBanner('+60 Combustível');
    } else if (p.kind === 'weapon_shotgun' || p.kind === 'weapon_rifle' || p.kind === 'weapon_flamethrower') {
      const id = p.kind.slice(7) as WeaponId;
      this.owned.add(id);
      gameAudio.play('door_unlock');
      this.equipWeapon(id);
      this.showBanner(`${WEAPON_SPECS[id].name} apanhado. Tecla ${WEAPON_SPECS[id].slot} para o empunhar.`);
    } else if (p.kind === 'medkit') {
      this.medkits += 1;
      gameAudio.play('pickup_item');
      this.showBanner('+1 Kit Médico adicionado [H para curar]');
    }
    this.level.sync(this.missionFlags);
    this.emitHudSnapshot(true);
  }

  private completeMissionVictory(): void {
    this.missionFlags.extracted = true;
    this.phase = 'victory';
    this.syncBodyState();
    this.keys.clear();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    gameAudio.play('victory');
    this.emitHudSnapshot(true);
  }

  private showBanner(text: string): void {
    this.statusBanner = text;
    this.statusBannerTimer = 4.2;
  }

  public triggerPrimaryAttack(forceKnife = false): void {
    if (this.phase !== 'playing' || this.inspectMode) return;
    if (this.fireCooldownTimer > 0) return;
    if (this.stage && (this.stage.locked || this.story?.cutting || !WADE[wade(this.depth)].weapons)) return;

    const weaponId: WeaponId = forceKnife ? 'knife' : this.activeWeapon;
    const spec = WEAPON_SPECS[weaponId];
    const wState = this.weapons[weaponId];

    // Cancel active reload if attacking with knife
    if (!spec.isMelee && this.reloadTimer > 0) return;

    if (!spec.isMelee) {
      if (wState.mag <= 0) {
        gameAudio.play('empty_click');
        this.stage?.onDry();
        if (wState.reserve > 0) {
          this.triggerReload();
        } else if (!this.stage?.clean) {
          this.showBanner(`Sem munição para ${spec.name}! Muda de arma ou procura caixas.`);
        }
        return;
      }
      wState.mag -= 1;
      this.shotsFired += 1;
    }

    this.fireCooldownTimer = spec.fireCooldown;
    this.recoilKick = Math.min(0.25, this.recoilKick + spec.recoilPitch * 2.2);
    this.desiredCamPitch = THREE.MathUtils.clamp(
      this.desiredCamPitch + spec.recoilPitch * (this.aiming ? 0.65 : 1.0),
      -0.55,
      0.55
    );
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (weaponId === 'shotgun' || weaponId === 'rifle' ? 0.55 : weaponId === 'flamethrower' ? 0.02 : 0.22));

    // Audio & muzzle FX
    if (weaponId === 'pistol') {
      gameAudio.play('pistol_shot');
      this.muzzleFlashTimer = 0.075;
      this.muzzleFlashMesh.scale.set(0.8, 0.8, 0.9);
      this.muzzleLight.intensity = 13;
    } else if (weaponId === 'shotgun') {
      gameAudio.play('shotgun_shot');
      this.muzzleFlashTimer = 0.085;
      this.muzzleFlashMesh.scale.set(1.5, 1.5, 1.45);
      this.muzzleLight.intensity = 24;
    } else if (weaponId === 'rifle') {
      gameAudio.play('rifle_shot');
      this.muzzleFlashTimer = 0.075;
      this.muzzleFlashMesh.scale.setScalar(1.3);
      this.muzzleLight.intensity = 24;
    } else if (weaponId === 'flamethrower') {
      gameAudio.play('flame');
    } else {
      this.meleeWeapon = weaponId === 'axe' ? 'axe' : 'knife';
      gameAudio.play(weaponId === 'axe' ? 'axe_swing' : 'knife_slash');
      this.meleeSwingTimer = MELEE_TIME[this.meleeWeapon];
    }

    // Alert nearby monsters to gunfire noise
    this.monsterSystem.alertMonstersInRadius(this.playerPos.x, this.playerPos.z, spec.noiseRadius);
    this.stage?.onShot(weaponId);
    if (this.stage?.closed && !spec.isMelee) storyAudio.ring();

    // Hit resolution
    let anyHit = false;
    let anyHeadshot = false;
    let anyKill = false;

    if (weaponId === 'flamethrower') {
      const dir = this.aimDirection(this._v2), from = this.rig.muzzle.getWorldPosition(this._v1);
      this.flames.jet(from, dir);
      for (const m of [...this.monsterSystem.monsters]) {
        if (m.dead || m.state === 'ko') continue;
        const dx = m.x - this.playerPos.x, dz = m.z - this.playerPos.z, dist = Math.hypot(dx, dz) || 0.01, wide = 0.3 + 0.6 / dist;
        if (dist > spec.range || (dx * dir.x + dz * dir.z) / dist < Math.cos(wide) || !m.sees) continue;
        const res = this.monsterSystem.applyHitToMonster(m, computeShotDamage(spec, dist, false), dir.x, dir.z, spec.knockback, this._flashAim.set(m.x, m.y + 1.1, m.z), false, true);
        anyHit = true;
        if (res.killed) { anyKill = true; this.kills += 1; }
      }
      if (anyHit) this.shotsHit += 1;
    } else if (spec.isMelee) {
      const fX = Math.sin(this.desiredCamYaw);
      const fZ = Math.cos(this.desiredCamYaw);
      for (const m of this.monsterSystem.monsters) {
        if (m.dead || m.state === 'ko') continue;
        const dx = m.x - this.playerPos.x;
        const dz = m.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= spec.range + 0.45 && (dist < 1 || this.level.wallDistance(this.playerPos.x, this.playerPos.z, dx / dist, dz / dist, dist) >= dist)) {
          const dot = (dx / (dist || 1)) * fX + (dz / (dist || 1)) * fZ;
          if (dot > 0.25 || dist < 1.35) {
            const hitPt = this._v2.set(m.x, m.y + 1.15, m.z);
            const res = this.monsterSystem.applyHitToMonster(
              m,
              spec.damage,
              fX,
              fZ,
              spec.knockback,
              hitPt,
              false
            );
            anyHit = true;
            if (res.killed) {
              anyKill = true;
              this.kills += 1;
            }
          }
        }
      }
    } else {
      // Center-screen raycast (1 ray for Pistol, 6 spread pellets for Shotgun)
      const spreadScale = this.aiming ? 0.55 : 1.0;
      const pelletDamages = new Map<MonsterEntity, { dmg: number; head: boolean; point: THREE.Vector3 }>();

      for (let p = 0; p < spec.pellets; p++) {
        const sx = (Math.random() - 0.5) * 2 * spec.spreadRad * spreadScale;
        const sy = (Math.random() - 0.5) * 2 * spec.spreadRad * spreadScale;
        this._rayNdc.set(sx * 1.4, sy * 1.4);
        this._raycaster.setFromCamera(this._rayNdc, this.camera);
        this._raycaster.far = spec.range;

        const rd = this._raycaster.ray.direction, flat = Math.hypot(rd.x, rd.z) || 1e-3, ox = this.playerPos.x, oz = this.playerPos.z;
        // a parede conta a partir do jogador, porque a câmara vai atrás dele
        const wall = this.stage ? this.stage.shotDistance(ox, oz, rd.x / flat, rd.z / flat, spec.range, rd.y / flat) : this.level.wallDistance(ox, oz, rd.x / flat, rd.z / flat, spec.range);
        const hits = this._raycaster.intersectObjects(this.monsterSystem.hitboxes, false);
        if (hits.length > 0) {
          const hit = hits[0];
          const monster = hit.object.userData.monster as MonsterEntity | undefined;
          const isHead = hit.object.userData.part === 'head';
          if (monster && !monster.dead && monster.state !== 'ko' && Math.hypot(hit.point.x - ox, hit.point.z - oz) <= wall + 0.6) {
            const dmg = computeShotDamage(spec, hit.distance, isHead);
            const prev = pelletDamages.get(monster);
            if (prev) {
              prev.dmg += dmg;
              prev.head = prev.head || isHead;
            } else {
              pelletDamages.set(monster, { dmg, head: isHead, point: hit.point.clone() });
            }
            continue;
          }
        }
        const y = this.playerPos.y + 1.45 + (rd.y / flat) * wall;
        if (wall < spec.range && y > this.playerPos.y - 1 && y < this.playerPos.y + 16) this.monsterSystem.spawnBurstParticles(ox + (rd.x / flat) * (wall - 0.05), y, oz + (rd.z / flat) * (wall - 0.05), 4, '#8f8a7c', 1.7);
      }

      const fX = Math.sin(this.desiredCamYaw);
      const fZ = Math.cos(this.desiredCamYaw);
      pelletDamages.forEach((entry, monster) => {
        const res = this.monsterSystem.applyHitToMonster(
          monster,
          entry.dmg,
          fX,
          fZ,
          spec.knockback,
          entry.point,
          entry.head
        );
        anyHit = true;
        if (entry.head) {
          anyHeadshot = true;
          this.headshots += 1;
        }
        if (res.killed) {
          anyKill = true;
          this.kills += 1;
        }
      });

      if (anyHit) this.shotsHit += 1;
    }

    if (anyHit) {
      this.hitstopTimer = Math.max(this.hitstopTimer, anyKill ? 0.062 : spec.hitstopSec);
      this.hitMarker = anyKill ? 'kill' : anyHeadshot ? 'headshot' : 'hit';
      this.hitMarkerTimer = 0.24;
      if (weaponId === 'flamethrower' && !anyKill) {
        // o fogo já tem som próprio
      } else if (anyKill) {
        gameAudio.play('enemy_kill');
      } else if (anyHeadshot) {
        gameAudio.play('headshot_crit');
      } else {
        gameAudio.play('hit_flesh');
      }
    }

    // Auto-reload smoothly when mag hits 0 and reserve available
    if (!spec.isMelee && wState.mag === 0 && wState.reserve > 0) {
      this.triggerReload();
    }

    this.emitHudSnapshot(true);
  }

  private aimDirection(out: THREE.Vector3): THREE.Vector3 {
    const c = Math.cos(this.desiredCamPitch);
    return out.set(Math.sin(this.desiredCamYaw) * c, Math.sin(this.desiredCamPitch), Math.cos(this.desiredCamYaw) * c);
  }

  private handlePlayerDamaged = (damage: number): void => {
    if (this.phase !== 'playing' || this.defeatDelayTimer > 0 || this.story?.cutting || this.stage?.cine) return;
    const res = applyPlayerDamage(this.hp, damage);
    this.hp = res.hp;
    this.damageFlash = 0.92;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.62);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    gameAudio.play('player_hurt');

    if (res.dead) {
      this.defeatDelayTimer = 0.55;
      gameAudio.play('gameover');
    }
    this.emitHudSnapshot(true);
  };

  public updateParams(next: Ue5SceneParams): void {
    this.params = { ...next };
    const exposure = this.level.applyParams(next, this.fog);

    this.expo = ev100ToExposure(
      next.ev100Value,
      next.ev100Locked,
      next.flashlightEnabled ? 0.62 : 0.24
    ) * exposure;

    this.vertexPaintUniforms.uMossCoverage.value = next.mossCoverage;
    this.vertexPaintUniforms.uPuddleCoverage.value = next.puddleCoverage;
    this.vertexPaintUniforms.uHeightContrast.value = next.heightContrast;
    this.vertexPaintUniforms.uPorosityDarken.value = next.porosityDarken;
    this.vertexPaintUniforms.uRainRipples.value = next.rainRipples;

    const coneRad = THREE.MathUtils.degToRad(next.flashlightConeAngle);
    this.flashlightSpot.angle = this.flashlightSpot.map ? coneRad * 1.3 : coneRad;
    this.torch = !this.inspectMode && next.flashlightEnabled;
    this.flashlightBeamMesh.visible = !this.inspectMode && next.flashlightEnabled;
    this.flashlightLensMat.emissiveIntensity = next.flashlightEnabled ? 5.5 : 0.0;

    const beamRadius = Math.tan(coneRad) * 11.5 * 0.62;
    this.flashlightBeamMesh.scale.set(beamRadius, beamRadius, 1.0);
    this.flashlightBeamUniforms.uIntensity.value = 0.055 * next.flashlightVolumetricIntensity;
    this.flashlightBeamUniforms.uFogFactor.value = Math.min(
      2.2,
      Math.max(0.5, (next.fogDensity / 0.042) * next.volumetricScattering)
    );
  }

  public setInspectMode(enabled: boolean, initialYaw = 0.28): void {
    this.inspectMode = enabled;
    if (enabled) {
      this.inspectYaw = initialYaw;
      this.inspectPitch = -0.02;
      this.smoothedInspectYaw = initialYaw;
      this.smoothedInspectPitch = -0.02;
      this.torch = false;
      this.flashlightBeamMesh.visible = false;
      this.inspectFillLight.intensity = 4.2;
      this.inspectRimLight.intensity = 2.8;
    } else {
      this.torch = this.params.flashlightEnabled;
      this.flashlightBeamMesh.visible = this.params.flashlightEnabled;
      this.inspectFillLight.intensity = 0;
      this.inspectRimLight.intensity = 0;
    }
    this.snapCameraImmediate();
    this.onInspectModeChange?.(enabled);
  }

  public resetView(): void {
    if (this.inspectMode) this.setInspectMode(false);
    this.placeAtSpawn();
    this.snapCameraImmediate();
  }

  private snapCameraImmediate(): void {
    this.smoothedCamYaw = this.desiredCamYaw;
    this.smoothedCamPitch = this.desiredCamPitch;
    this.smoothedShoulderSign = this.params.shoulderSide === 'right' ? 1 : -1;
    this.computeDesiredCameraPos(this.smoothedCamPos);
    this.camera.position.copy(this.smoothedCamPos);
    this.updateCameraLookAt();
  }

  private computeDesiredCameraPos(out: THREE.Vector3): void {
    if (this.phase === 'title') {
      // Diegetic In-World Awakening: Tomás framed on left third inside the flooded corridor
      const sway = Math.sin(this.elapsedTime * 0.45) * 0.14;
      const y = this.level.spawn.yaw, r = 1.02 + sway, b = 2.15;
      out.set(this.playerPos.x - Math.cos(y) * r - Math.sin(y) * b, this.playerPos.y + 1.56 + Math.sin(this.elapsedTime * 0.7) * 0.03, this.playerPos.z + Math.sin(y) * r - Math.cos(y) * b);
      return;
    }

    if (this.inspectMode) {
      const orbitDist = 2.62;
      const worldAngle = this.playerYaw + this.smoothedInspectYaw;
      const cosP = Math.cos(this.smoothedInspectPitch);
      const sinP = Math.sin(this.smoothedInspectPitch);
      out.set(
        this.playerPos.x + Math.sin(worldAngle) * cosP * orbitDist,
        Math.max(this.playerPos.y + 0.45, this.playerPos.y + 1.0 + sinP * orbitDist * 0.75),
        this.playerPos.z + Math.cos(worldAngle) * cosP * orbitDist
      );
      return;
    }

    const view = this.stage?.view, armLen = this.aiming ? Math.min(1.25, view?.arm ?? 9) : view?.arm ?? 2.02;
    const shoulderOffset = (this.aiming ? 0.48 : view?.shoulder ?? 0.56) * this.smoothedShoulderSign;
    const camHeight = this.crouching ? 1.28 : view?.height ?? 1.62;

    const sinY = Math.sin(this.smoothedCamYaw);
    const cosY = Math.cos(this.smoothedCamYaw);
    const cosP = Math.cos(this.smoothedCamPitch);
    const sinP = Math.sin(this.smoothedCamPitch);

    this._forward.set(sinY * cosP, sinP, cosY * cosP);
    this._right.set(-cosY, 0, sinY);

    // encurta o braço quando há parede atrás
    const tx = this.playerPos.x - this._forward.x * armLen + this._right.x * shoulderOffset, tz = this.playerPos.z - this._forward.z * armLen + this._right.z * shoulderOffset;
    const room = this.level.cameraRoom(this.playerPos.x, this.playerPos.z, tx, tz), finalLen = Math.max(0.12, armLen * room), near = Math.min(1, Math.max(0, (0.62 - finalLen) / 0.25)), lift = Math.max(0, 1 - finalLen) * 0.55 * (this.aiming ? 0.3 : 1) * (1 - near), side = shoulderOffset * Math.min(1, room * 1.3);

    out.set(
      this.playerPos.x - this._forward.x * finalLen + this._right.x * side,
      Math.max(this.playerPos.y + 0.55, this.playerPos.y + camHeight + lift - this._forward.y * finalLen * 0.65),
      this.playerPos.z - this._forward.z * finalLen + this._right.z * side
    );
    if (view) out.y = Math.min(out.y, this.playerPos.y + view.ceiling);
  }

  private updateCameraLookAt(): void {
    if (this.phase === 'title') {
      const y = this.level.spawn.yaw;
      this._camTarget.set(this.playerPos.x - Math.cos(y) * 0.65 + Math.sin(y) * 6.5, this.playerPos.y + (this.level.sky ? 1.85 : 1.38), this.playerPos.z + Math.sin(y) * 0.65 + Math.cos(y) * 6.5);
      this.camera.lookAt(this._camTarget);
      return;
    }

    if (this.inspectMode) {
      this._camTarget.set(this.playerPos.x, this.playerPos.y + 0.92, this.playerPos.z);
      this.camera.lookAt(this._camTarget);
      return;
    }

    const sinY = Math.sin(this.smoothedCamYaw);
    const cosY = Math.cos(this.smoothedCamYaw);
    const cosP = Math.cos(this.smoothedCamPitch);
    const sinP = Math.sin(this.smoothedCamPitch);
    const shoulderOffset = (this.aiming ? 0.36 : 0.42) * this.smoothedShoulderSign;
    const lookY = this.crouching ? 1.18 : 1.48;

    this._right.set(-cosY, 0, sinY);
    const shake = this.cameraTrauma * this.cameraTrauma;
    const shakeX = shake > 0.001 ? (Math.random() - 0.5) * 0.24 * shake : 0;
    const shakeY = shake > 0.001 ? (Math.random() - 0.5) * 0.24 * shake : 0;

    this._camTarget.set(
      this.playerPos.x + sinY * cosP * 14 + this._right.x * shoulderOffset + shakeX,
      this.playerPos.y + lookY + sinP * 14 + shakeY,
      this.playerPos.z + cosY * cosP * 14 + this._right.z * shoulderOffset
    );
    this.camera.lookAt(this._camTarget);
  }

  private computeNearbyPrompt(): string | null {
    if (this.phase !== 'playing') return null;

    const near = (p: { x: number; z: number }) => Math.hypot(p.x - this.playerPos.x, p.z - this.playerPos.z), { coords, texts } = this.level;
    const item = this.nearestPickup();
    if (item) return `[E] Apanhar ${item.label}`;
    if (this.stage) return this.stage.prompt();
    if (near(coords.generatorPanel) <= 2.5 && !this.missionFlags.generatorPowered) return this.missionFlags.hasFuse ? '[E] Inserir Fusível e Ligar a Energia' : texts.panelPrompt;
    if (near(coords.pharmacyDoor) <= 2.8 && !this.isPharmacyUnlocked()) return `${texts.gatePrompt} (${this.missionFlags.generatorPowered ? 'requer cartão' : 'sem energia'})`;
    if (near(coords.refugeExit) <= 2.8 && this.missionFlags.hasInsulin) return this.monsterSystem.boss ? null : texts.exitPrompt;
    return null;
  }

  private stepSimulation(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05), stage = this.stage;
    if (this.watchT > 0) this.watchT -= dt;
    if (this.magT > 0) this.magT -= dt;
    this.depth = stage ? stage.depth(this.playerPos.x, this.playerPos.z) : 0;
    const wadeNow = WADE[wade(this.depth)];
    this.elapsedTime += dt;
    this.vertexPaintUniforms.uTime.value = this.elapsedTime;
    this.flashlightBeamUniforms.uTime.value = this.elapsedTime;

    // Timers that tick in real time (even during hitstop or defeat beat)
    if (this.cameraTrauma > 0) this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.1);
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
      if (this.hitMarkerTimer === 0) this.hitMarker = 'none';
    }
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer = Math.max(0, this.statusBannerTimer - dt);
      if (this.statusBannerTimer === 0) this.statusBanner = null;
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
      this.muzzleFlashMesh.visible = this.muzzleFlashTimer > 0;
      if (this.muzzleFlashTimer === 0) {
        this.muzzleLight.intensity = 0;
      }
    }

    // Defeat beat before Game Over modal
    if (this.defeatDelayTimer > 0) {
      this.defeatDelayTimer = Math.max(0, this.defeatDelayTimer - dt);
      if (this.defeatDelayTimer === 0 && this.phase === 'playing') {
        this.phase = 'gameover';
        this.syncBodyState();
        this.keys.clear();
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.emitHudSnapshot(true);
      }
    }

    // Pause simulation physics cleanly when not playing
    const isPlaying = this.phase === 'playing';
    const simDt =
      !isPlaying || this.defeatDelayTimer > 0
        ? 0
        : this.hitstopTimer > 0
          ? 0
          : dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    }

    if (isPlaying && simDt > 0) {
      this.runElapsedSec += simDt;

      // Cooldowns & reload completion
      if (this.fireCooldownTimer > 0) {
        this.fireCooldownTimer = Math.max(0, this.fireCooldownTimer - simDt);
      }
      if (this.meleeSwingTimer > 0) {
        this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - simDt);
      }
      if (this.recoilKick > 0) {
        this.recoilKick = Math.max(0, this.recoilKick - simDt * 1.4);
      }
      if (this.reloadTimer > 0) {
        this.reloadTimer = Math.max(0, this.reloadTimer - simDt);
        if (this.reloadTimer === 0) {
          this.weapons[this.activeWeapon] = applyReload(
            this.activeWeapon,
            this.weapons[this.activeWeapon]
          );
          this.reloadDuration = 0;
        }
      }

      // Camera turning via Arrow keys (always responsive alongside mouse)
      const keyTurnSpeed = 2.05;
      if (this.inspectMode) {
        if (this.keys.has('ArrowLeft')) this.inspectYaw -= keyTurnSpeed * simDt;
        if (this.keys.has('ArrowRight')) this.inspectYaw += keyTurnSpeed * simDt;
      } else {
        if (this.keys.has('ArrowLeft')) this.desiredCamYaw += keyTurnSpeed * simDt;
        if (this.keys.has('ArrowRight')) this.desiredCamYaw -= keyTurnSpeed * simDt;
      }

      // WASD + ArrowUp/Down movement
      if (this.fireHeld && this.activeWeapon === 'flamethrower') this.triggerPrimaryAttack(false);

      const moveForward =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) + this.stick.y + this.pad.y;
      const moveStrafe =
        (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0) + this.stick.x + this.pad.x;
      const wantsSprint =
        (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.stick.y > 0.92 || this.pad.run) &&
        moveForward > 0 &&
        !this.crouching &&
        !this.aiming &&
        wadeNow.sprint &&
        this.stamina > (this.sprinting ? 0.5 : 12);
      if (stage && !wadeNow.long && isHeavy(this.activeWeapon)) { this.activeWeapon = [...this.owned].find((w) => !isHeavy(w)) ?? this.activeWeapon; this.reloadTimer = this.reloadDuration = 0; }
      if (this.inspectMode && (moveForward !== 0 || moveStrafe !== 0)) {
        this.setInspectMode(false);
      }

      this.sprinting = wantsSprint && !stage?.locked && (moveForward !== 0 || moveStrafe !== 0);
      if (this.sprinting) {
        this.stamina = Math.max(0, this.stamina - this.level.pace.drain * simDt);
      } else {
        this.stamina = Math.min(100, this.stamina + 18 * simDt);
      }

      this._v1.set(0, 0, 0);
      if (!this.inspectMode && !stage?.locked && (moveForward !== 0 || moveStrafe !== 0)) {
        const fX = Math.sin(this.desiredCamYaw);
        const fZ = Math.cos(this.desiredCamYaw);
        const rX = -fZ;
        const rZ = fX;
        this._v1.set(fX * moveForward + rX * moveStrafe, 0, fZ * moveForward + rZ * moveStrafe);
        if (this._v1.lengthSq() > 0.0001) {
          const gait = Math.min(1, this._v1.length()); // com o analógico anda-se devagar
          this._v1.normalize();
          const speed = (this.sprinting
            ? this.level.pace.sprint
            : this.crouching
              ? 1.75
              : this.aiming
                ? 2.1
                : this.level.pace.walk) * (stage ? wadeNow.speed : 1);
          this._v1.multiplyScalar(speed * (this.sprinting ? 1 : Math.max(0.3, gait)));
        }
      }
      // o corpo tem peso: ganha e perde velocidade em dois ou três passos
      const want = this._v1.length();
      if (this.grab) { this._v1.multiplyScalar(this.grab.leve < 1 ? 0.8 : 0.3); if ((this.grab.t += simDt / APANHAR.duracao) >= APANHAR.toque && this.grab.mesh) this.guardaCoisa(); if (this.grab.t >= 1) this.grab = null; }
      // no ar mal se muda de rumo
      if (stage?.locked || this.inspectMode) this.pace.set(0, 0, 0); else if (this.airV !== null) this.pace.lerp(this._v1, 1 - Math.exp(-1.2 * simDt)); else acelera(this.pace, this._v1.x, this._v1.z, simDt);
      if (this.crouchJump && (this.crouchJump += simDt) >= SALTO.preparar) { this.crouchJump = 0; this.airV = SALTO.impulso; }
      if (want < 0.01 && this.pace.lengthSq() < 0.02) this.pace.set(0, 0, 0);
      this.isMoving = false;
      if (this.pace.lengthSq() > 0) {
          const stepRes = this.level.slide(
            this.playerPos.x,
            this.playerPos.z,
            this.pace.x * simDt,
            this.pace.z * simDt,
            0.36
          );
          // contra uma parede o corpo para a sério: não fica a correr no mesmo sítio
          const real = simDt > 0 ? Math.hypot(stepRes.x - this.playerPos.x, stepRes.z - this.playerPos.z) / simDt : 0, full = this.pace.length();
          this.playerPos.x = stepRes.x;
          this.playerPos.z = stepRes.z;
          if (simDt > 0 && real < full * 0.3) this.pace.multiplyScalar(Math.max(0.25, real / Math.max(full, 0.01)));
          this.isMoving = stepRes.moved && full > 0.35 && (simDt <= 0 || real > 0.3);
      }

      // Auto-pickup ammo & medkits on walk-over so resource scavenging feels effortless
      for (const p of this.level.pickups) {
        if (p.collected) continue;
        if (p.kind.startsWith('ammo_') || p.kind === 'medkit') {
          const d = Math.hypot(p.x - this.playerPos.x, p.z - this.playerPos.z);
          if (d <= 1.25) {
            this.collectPickup(p);
          }
        }
      }

      // Auto-trigger Extraction Victory when reaching the Refuge Door with Insulin
      if (this.missionFlags.hasInsulin) {
        const dExit = Math.hypot(
          this.level.coords.refugeExit.x - this.playerPos.x,
          this.level.coords.refugeExit.z - this.playerPos.z
        );
        if (dExit <= 1.65) {
          this.tryExtract();
        }
      }
    } else {
      this.isMoving = false;
      this.sprinting = false;
    }

    const gy = Math.max(this.level.height(this.playerPos.x, this.playerPos.z), stage && this.depth >= 1.32 ? stage.waterAt(this.playerPos.x, this.playerPos.z) - 1.32 : -1e9);
    // um desnível a sério cai-se com a gravidade; degraus e rampas seguem-se
    if (Math.hypot(this.playerPos.x - this.wasAt.x, this.playerPos.z - this.wasAt.y) > 1) this.airV = null;
    else if (this.airV === null && isPlaying && this.playerPos.y - gy > 0.4 && this.playerPos.y - gy < 3 && this.depth < 0.6) this.airV = 0;
    this.wasAt.set(this.playerPos.x, this.playerPos.z);
    if (this.airV !== null) {
      this.airV -= SALTO.gravidade * simDt; this.playerPos.y += this.airV * simDt;
      if (this.airV < 0 && this.playerPos.y <= gy) { if (isPlaying) gameAudio.play('footstep_wet'); this.playerPos.y = gy; this.airV = null; }
    } else this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, gy, 16, dt);
    this.level.update(stage && this.phase !== 'playing' && this.phase !== 'title' ? 0 : dt, this.elapsedTime, { camera: this.camera, player: this.playerPos, yaw: this.desiredCamYaw, root: this.playerRoot, flags: this.missionFlags, unlocked: this.isPharmacyUnlocked() });
    if (this.story && (isPlaying || this.phase === 'title')) {
      if (isPlaying && this.defeatDelayTimer <= 0) this.story.update(dt);
      if (this.story.finished) { this.story.finished = false; this.completeMissionVictory(); }
      const p = this.story.place, h = clockHands(p.minute), sunk = Math.min(1, this.depth / 1.6);
      if (isPlaying) storyAudio.update(dt, Math.min(1, p.dread + sunk * 0.4 + Math.min(0.5, this.monsterSystem.monsters.filter((m) => m.alerted && m.state !== 'ko').length * 0.09)), this.hp, p.mask);
      this.rig.watchHands.forEach((o, i) => { o.rotation.z = -(i === 2 ? Math.floor((p.minute * 60) % 60) * Math.PI / 30 : i ? h.minute : h.hour); });
      this.rig.carry(p.pack ?? this.owned, p.barehands ? null : this.activeWeapon);
      this.rig.slide(this.weapons.pistol.mag <= 0 && this.reloadTimer <= 0);
    }
    if ((this.streetTimer -= dt) <= 0) {
      this.streetTimer = 0.5;
      this.street = this.level.place(this.playerPos.x, this.playerPos.z);
    }

    const missionInfo = this.level.mission(this.missionFlags, this.monsterSystem.boss), beacon = this.level.objectiveBeacon;
    beacon.position.set(missionInfo.targetX, this.level.height(missionInfo.targetX, missionInfo.targetZ), missionInfo.targetZ);
    beacon.visible = this.phase === 'playing' && missionInfo.stage !== 'completed' && (!stage || (!!stage.goalSpot && this.story!.save.help && !stage.cine));
    beacon.rotation.y = this.elapsedTime * 0.9;
    // na rua vê-se de longe
    if (this.level.sky && !stage) beacon.scale.set(0.55, 7, 0.55);

    // Animate world pickups bobbing & spinning
    for (const p of this.level.pickups) {
      if (p.kind === 'insulin') p.mesh.visible = !p.collected && this.isPharmacyUnlocked();
      if (p.collected) continue;
      const floater = p.mesh.getObjectByName('pickupFloat');
      if (floater && stage && p.mesh.userData.rest !== undefined) {
        // pousado; se a água lá chega, boia
        const rest = p.mesh.userData.rest as number, lift = stage.waterAt(p.x, p.z) - stage.floor(p.x, p.z) - 0.05, t = this.elapsedTime, afloat = lift > rest + 0.02;
        floater.position.y = afloat ? lift + Math.sin(t * 1.3 + p.x) * 0.012 : rest;
        floater.rotation.set(afloat ? Math.sin(t * 1.1 + p.z) * 0.06 : 0, afloat ? Math.sin(t * 0.23 + p.x) * 0.5 : 0, afloat ? Math.cos(t * 0.9 + p.x) * 0.06 : 0);
        const g = p.mesh.getObjectByName('brilho') as THREE.Sprite, d = Math.hypot(p.x - this.playerPos.x, p.z - this.playerPos.z), k = Math.max(0, 1 - Math.abs(((t * 0.42 + p.x * 0.37 + p.z * 0.21) % 1) - 0.5) * 9), near = Math.min(1, Math.max(0, (11 - d) / 3)) * Math.min(1, Math.max(0, d - 0.8));
        g.visible = k * near > 0.01; g.position.y = floater.position.y + 0.16; g.scale.setScalar(0.05 + 0.2 * k * near); g.material.opacity = k * near; g.material.rotation = k * 0.5;
      } else if (floater) {
        floater.position.y = p.baseY + Math.sin(this.elapsedTime * 2.6 + p.x) * 0.055;
        floater.rotation.y = this.elapsedTime * 1.4;
      }
    }

    // Update Monsters & Particles
    if (isPlaying || this.defeatDelayTimer > 0) {
      const boss = this.monsterSystem.boss;
      this.monsterSystem.update(simDt, dt, this.camera, this.playerPos.x, this.playerPos.z, this.crouching, this.sprinting, this.handlePlayerDamaged);
      if (this.monsterSystem.burnKills) {
        this.kills += this.monsterSystem.burnKills;
        this.monsterSystem.burnKills = 0;
      }
      if (!stage && boss && !this.monsterSystem.boss && !this.bossKilled) {
        this.bossKilled = true;
        gameAudio.play('mission_complete');
        this.showBanner('A Quimera caiu. O barco espera no Cais das Colunas.');
      }
    }

    this.flames.update(dt, this.camera);

    // Player character rig posture, walk cycle & weapon recoil/melee swing
    if (!this.inspectMode) {
      this.corpoRoda.yaw = this.playerYaw; roda(this.corpoRoda, this.desiredCamYaw, dt, this.aiming || this.fireCooldownTimer > 0 || this.meleeSwingTimer > 0); this.playerYaw = this.corpoRoda.yaw;
    }
    this.playerRoot.position.copy(this.playerPos);
    this.playerRoot.rotation.y = this.playerYaw;

    if (this.isMoving) {
      const stepCycle = this.rig.corpo.pernas.passos;
      if (stepCycle !== this.lastFootstepCycle) {
        this.lastFootstepCycle = stepCycle;
        if (!this.crouching) gameAudio.play('footstep_wet');
        if (stage?.step && this.depth > 0.015 && this.depth < 1.32) { const f = this.rig.lowFoot(this._v1); stage.step(f.x, f.z, this.pace.x, this.pace.z); }
        // correr dentro de água ouve-se; à chuva, menos
        if (stage && !this.crouching && (this.sprinting || this.depth > 0.03)) this.monsterSystem.alertMonstersInRadius(this.playerPos.x, this.playerPos.z, (this.sprinting ? 7 : 3.4) * wadeNow.noise * (stage.sky ? 0.6 : 1));
      }
    }
    if (stage && isPlaying && this.depth > 0.12 && !stage.locked) {
      const c = stage.current(this.playerPos.x, this.playerPos.z);
      if (c[0] || c[1]) { const r = stage.slide(this.playerPos.x, this.playerPos.z, c[0] * simDt, c[1] * simDt, 0.36); this.playerPos.x = r.x; this.playerPos.z = r.z; }
    }
    this.rig.pose({
      ground: this.depth < 1.32 ? this.footing : undefined, moving: this.isMoving, sprinting: this.sprinting, crouching: this.crouching,
      aiming: this.aiming || this.fireCooldownTimer > 0.02 && !WEAPON_SPECS[this.activeWeapon].isMelee && !this.sprinting,
      weapon: this.activeWeapon, melee: this.meleeSwingTimer > 0 ? this.meleeWeapon : null, meleeT: 1 - this.meleeSwingTimer / MELEE_TIME[this.meleeWeapon],
      recoil: this.recoilKick, reload: this.reloadDuration > 0 ? 1 - this.reloadTimer / this.reloadDuration : 0,
      pitch: this.desiredCamPitch, flashlight: this.params.flashlightEnabled, inspect: this.inspectMode, unarmed: this.depth >= 1.32 || !!stage?.barehands, dead: this.phase === 'gameover' || this.defeatDelayTimer > 0, time: this.elapsedTime, wrist: stage?.wrist, hurt: this.damageFlash, cold: Math.min(1, Math.max(0, this.depth - 0.25) * 1.6),
      air: this.airV, crouchJump: Math.min(1, this.crouchJump / SALTO.preparar), grab: this.grab,
    }, dt);
    this.puxaCoisa();
    if (this.muzzleFlashTimer > 0) {
      this.rig.muzzle.getWorldPosition(this.muzzleFlashMesh.position);
      this.muzzleLight.position.copy(this.muzzleFlashMesh.position);
      this.muzzleFlashMesh.quaternion.copy(this.camera.quaternion);
      this.muzzleFlashMesh.rotateZ(this.elapsedTime * 35);
    }

    // Dynamic FOV (ADS zoom vs sprint kick)
    const baseFov = stage?.view.fov ?? 54, targetFov = this.phase === 'title' ? 48 : this.scoped ? 17 : this.aiming ? 40 : this.sprinting ? baseFov + 5 : baseFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 11, dt);
      this.camera.updateProjectionMatrix();
    }

    // Camera damping & volumetric flashlight aim
    if (this.inspectMode) {
      const orbitAlpha = 1 - Math.exp(-10 * dt);
      this.smoothedInspectYaw += (this.inspectYaw - this.smoothedInspectYaw) * orbitAlpha;
      this.smoothedInspectPitch += (this.inspectPitch - this.smoothedInspectPitch) * orbitAlpha;
      this.computeDesiredCameraPos(this._camDesiredPos);
      this.smoothedCamPos.lerp(this._camDesiredPos, orbitAlpha);
      this.camera.position.copy(this.smoothedCamPos);
      this.updateCameraLookAt();
    } else {
      const targetSign = this.params.shoulderSide === 'right' ? 1 : -1;
      this.smoothedShoulderSign = THREE.MathUtils.lerp(
        this.smoothedShoulderSign,
        targetSign,
        Math.min(1, dt * 8.5)
      );

      const rotAlpha = 1 - Math.exp(-Math.max(12, this.params.cameraRotationLag) * dt);
      const camYawDiff = Math.atan2(
        Math.sin(this.desiredCamYaw - this.smoothedCamYaw),
        Math.cos(this.desiredCamYaw - this.smoothedCamYaw)
      );
      this.smoothedCamYaw += camYawDiff * rotAlpha;
      this.smoothedCamPitch += (this.desiredCamPitch - this.smoothedCamPitch) * rotAlpha;

      this.computeDesiredCameraPos(this._camDesiredPos);
      const posAlpha = 1 - Math.exp(-Math.max(10, this.params.cameraLagSpeed) * dt);
      this.smoothedCamPos.lerp(this._camDesiredPos, posAlpha);
      this.camera.position.copy(this.smoothedCamPos);
      // encurralado contra uma parede vê-se pelos olhos dele: o corpo taparia tudo
      this.rig.root.visible = Math.hypot(this.smoothedCamPos.x - this.playerPos.x, this.smoothedCamPos.z - this.playerPos.z) > (this.rig.root.visible ? 0.42 : 0.5) || !!this.stage?.cine || this.phase === 'gameover';
      this.updateCameraLookAt();

      this.playerRoot.updateMatrixWorld(true);
      this.flashlightHead.getWorldPosition(this._flashOrigin);

      this._v2
        .set(
          Math.sin(this.desiredCamYaw) * Math.cos(this.desiredCamPitch),
          Math.sin(this.desiredCamPitch),
          Math.cos(this.desiredCamYaw) * Math.cos(this.desiredCamPitch)
        )
        .normalize();
      const swayAlpha = 1 - Math.exp(-this.params.flashlightSwayLag * dt);
      this.smoothedFlashlightDir.lerp(this._v2, swayAlpha).normalize();

      this.flashlightSpot.position.copy(this._flashOrigin);
      // junto a uma parede o feixe abre menos: evita queimar a imagem
      const fx = this.smoothedFlashlightDir.x, fz = this.smoothedFlashlightDir.z, fl = Math.hypot(fx, fz) || 1;
      const room = this.level.wallDistance(this._flashOrigin.x, this._flashOrigin.z, fx / fl, fz / fl, 9);
      this.beamPower += ((this.flashlightSpot.map ? 34 : 15) * Math.min(1, (this.stage ? this.stage.beam : 0.3) + room / 12) - this.beamPower) * swayAlpha;
      this.flashlightSpot.intensity = this.torch ? this.beamPower : 0;
      this.flashlightSpot.shadow.autoUpdate = this.torch;
      this.flashlightBeamUniforms.uReach.value = Math.max(1.2, room);
      // a parede iluminada devolve um pouco de luz à sala
      const back = Math.min(room, 6) * 0.72;
      this.bounce.position.copy(this._flashOrigin).addScaledVector(this.smoothedFlashlightDir, back);
      this.bounce.intensity = this.torch ? (this.beamPower / 34) * (room < 8.9 ? 1.6 : 0.4) : 0;
      this._flashAim.copy(this._flashOrigin).addScaledVector(this.smoothedFlashlightDir, 12);
      this.flashlightTarget.position.copy(this._flashAim);
      this.flashlightTarget.updateMatrixWorld();

      this.flashlightBeamMesh.position.copy(this._flashOrigin);
      this.flashlightBeamMesh.lookAt(this._flashAim);
    }

    if (stage) {
      const f = stage.shot(this.camera.position, this._camTarget);
      if (f !== null) {
        this.camera.lookAt(this._camTarget);
        if (this.camera.fov !== f) { this.camera.fov = f; this.camera.updateProjectionMatrix(); }
        this.flashlightBeamMesh.visible = false;
      } else this.flashlightBeamMesh.visible = !this.inspectMode && this.params.flashlightEnabled;
    }

    // Throttled HUD snapshot push (<= 10Hz) so React never reconciles at 60Hz
    if (this.elapsedTime - this.lastHudEmit >= 0.1) {
      this.emitHudSnapshot(false);
    }
  }

  private get scoped(): boolean {
    return this.aiming && this.activeWeapon === 'rifle' && this.reloadTimer === 0;
  }

  private emitHudSnapshot(force: boolean): void {
    if (!force && this.elapsedTime - this.lastHudEmit < 0.09) return;
    this.lastHudEmit = this.elapsedTime;

    if (this.onLiveState) {
      this.onLiveState({
        playerX: Number(this.playerPos.x.toFixed(2)),
        playerZ: Number(this.playerPos.z.toFixed(2)),
        yawDeg: Math.round(((THREE.MathUtils.radToDeg(this.desiredCamYaw) % 360) + 360) % 360),
        moving: this.isMoving,
        flashlightOn: this.params.flashlightEnabled,
        shoulderSide: this.params.shoulderSide,
        autoExposureDrift: Number(this.autoExposureDrift.toFixed(2)),
      });
    }

    if (this.onHudState) {
      this.onHudState({
        phase: this.phase,
        hp: Math.round(this.hp),
        maxHp: this.maxHp,
        stamina: Math.round(this.stamina),
        medkits: this.medkits,
        crouching: this.crouching,
        sprinting: this.sprinting,
        aiming: this.aiming,
        flashlightOn: this.params.flashlightEnabled,
        pointerLocked: this.pointerLocked,
        activeWeapon: this.activeWeapon,
        weapons: { ...this.weapons },
        owned: WEAPON_ORDER.filter((w) => this.owned.has(w)),
        bossHp: (() => { const b = this.monsterSystem.boss; return b ? b.hp / b.maxHp : null; })(),
        street: this.street,
        story: this.storyHud(),
        scoped: this.scoped,
        reloadProgress:
          this.reloadDuration > 0
            ? Math.min(1, Math.max(0, 1 - this.reloadTimer / this.reloadDuration))
            : 0,
        mission: this.level.mission(this.missionFlags, this.monsterSystem.boss),
        playerX: this.playerPos.x,
        playerZ: this.playerPos.z,
        playerYaw: this.desiredCamYaw,
        kills: this.kills,
        headshots: this.headshots,
        shotsFired: this.shotsFired,
        shotsHit: this.shotsHit,
        elapsedSec: Math.round(this.runElapsedSec),
        nearbyPrompt: this.computeNearbyPrompt(),
        statusBanner: this.statusBanner,
        hitMarker: this.hitMarker,
        damageFlash: this.damageFlash,
        muted: gameAudio.muted,
        minimapEnemies: this.monsterSystem.monsters
          .filter((m) => !m.dead && m.state !== 'ko')
          .map((m) => ({
            x: m.x,
            z: m.z,
            archetype: m.archetype,
            alerted: m.alerted,
          })),
        minimapPickups: this.level.pickups
          .filter((p) => !p.collected)
          .map((p) => ({
            x: p.x,
            z: p.z,
            kind:
              p.kind === 'fuse' || p.kind === 'keycard' || p.kind === 'insulin'
                ? 'mission'
                : p.kind === 'medkit'
                  ? 'medkit'
                  : 'ammo',
          })),
        activeDoorLocked: !this.isPharmacyUnlocked(),
      });
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl.isContextLost() || typeof gl.fenceSync !== 'function') {
      this.timeoutId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.timeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timeoutId = window.setTimeout(cb, 80);
      }
    };
    this.timeoutId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      if (this.cadence?.early((now - this.lastTickMs) / 1000)) { this.rafId = window.requestAnimationFrame(tick); return; }
      const rawDt = Math.max(0.001, (now - this.lastTickMs) / 1000);
      this.lastTickMs = now;

      const gl = this.renderer.getContext();
      const lostNow = this.contextLost || gl.isContextLost();
      if (lostNow) {
        if (!this.contextLost) {
          this.contextLost = true;
          this.onContextLostChange?.(true);
        }
        return;
      }

      const cold = this.warm();
      if (!cold) {
        this.readPad(rawDt);
        // ecrã a negro e planos filmados andam pelo relógio de parede; a jogar repetem-se até três passos, para uma placa lenta não pôr tudo em câmara lenta
        for (let n = this.stage && (this.stage.veil !== 'none' || this.stage.cine) ? Math.min(10, Math.floor(rawDt / 0.05) - 1) : Math.min(2, Math.ceil(rawDt / 0.05 - 0.2) - 1); n > 0; n--) this.stepSimulation(0.05);
        this.stepSimulation(rawDt);
        this.draw();
      }
      if (!cold && !this.isSoftwareGl && FORCED === null) {
        if (this.cadence?.feed(rawDt) && this.governor) { this.governor.beat = this.cadence.half ? 1000 / 30 : 1000 / 60; this.governor.hold(); }
        this.easeQuality(rawDt);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.rafId = window.requestAnimationFrame(tick);
      }
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private post: PostFx | null = null;
  private readonly air: Air = { density: 0, colour: new THREE.Color(), floor: 0, time: 0, lamp: null };
  /** escolhe as peças repetidas que o olhar apanha */
  private choose(): void { this.rig?.seenBy(this.camera); cullFields(this.scene, this.camera); spreadCull(this.scene, this.camera); }
  private expo = 1;
  private drawn = false;
  private readonly lights = new LightSlots(LEVE === 2 ? 6 : LEVE ? 8 : 14);
  private readonly cadence = LEVE ? new Pace() : null;
  private draw(): void {
    // sem passo final (placas fracas) o brilho vai todo na exposição
    const lift = controls.bright; this.renderer.toneMappingExposure = this.expo * (this.post?.level ? Math.sqrt(lift) : lift * lift); if (this.post) this.post.lift = Math.sqrt(lift);
    clock.value = this.elapsedTime;
    const a = this.air, full = !!this.post?.level;
    mirrorEvery.value = !full ? 3 : LEVE || !this.post!.misty ? 2 : 1; view.height = this.renderer.domElement.height * (this.post?.scale ?? 1); mirrorScale.value = full ? this.post!.scale * (this.post!.level === 2 ? 1 : LEVE ? 0.6 : 0.75) : 1;
    // o nevoeiro a sério substitui o cone desenhado
    this.flashlightBeamMesh.layers.set(full ? 1 : 0);
    a.density = Math.min(0.036, this.fog.density) * (this.level.sky ? 1 : 0.8); a.colour.copy(this.fog.color); a.floor = this.playerPos.y; a.time = this.elapsedTime; a.lamp = this.flashlightSpot;
    refineStep(3);
    this.post?.timer.begin();
    this.lights.settle(this.scene, this.playerPos);
    this.choose();
    for (const f of captures) f(this.renderer, this.scene);
    drawMirrors(this.renderer, this.scene, this.camera);
    // no telemóvel as sombras refazem-se imagem sim, imagem não
    if (LEVE && !this.warming) { this.renderer.shadowMap.autoUpdate = false; if ((this.drawn = !this.drawn)) this.renderer.shadowMap.needsUpdate = true; }
    if (this.post) this.post.render(this.scene, this.camera, a); else this.renderer.render(this.scene, this.camera);
    this.post?.timer.end();
  }

  /** desce ou sobe um degrau de qualidade conforme o tempo que a placa leva */
  private easeQuality(dt: number): void {
    const g = this.governor, p = this.post; if (!g || !p) return;
    if (document.hidden) { g.hold(); return; }
    const had = g.now.shadows;
    if (g.feed(p.timer.seen > 12 ? p.timer.ms : 0, dt)) this.applyRung(had);
  }
  private applyRung(had: boolean): void {
    const g = this.governor!, p = this.post!; p.level = g.now.level; p.scale = g.now.scale; p.misty = g.now.air; p.timer.reset();
    if (had !== g.now.shadows) { this.renderer.shadowMap.enabled = g.now.shadows; this.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach((q) => { q.needsUpdate = true; }); }); }
  }
  private governor: Governor | null = null;
  /** a tela tem os píxeis do ecrã; a cena pode ter menos, e o passo final amplia-a */
  private pixelRatio(): number { return this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, LEVE === 2 ? 1 : LEVE ? 1.25 : 2); }
  /** num ecrã Retina ou 4K começa-se por 3,7 milhões de píxeis (2,1 num telemóvel) e sobe-se se a placa puder */
  private rungs(w: number, h: number): ReturnType<typeof ladder> { if (LEVE) return pocket(LEVE === 2); return ladder(!this.touch, Math.min(1, Math.sqrt((this.touch ? 2.1e6 : 3.7e6) / (w * h * this.pixelRatio() ** 2)))); }
  private samples(w: number, h: number): number { return this.touch || w * h * this.pixelRatio() ** 2 > 3.2e6 ? 2 : 4; }
  private touch = false;

  private handleResize = (): void => {
    if (this.disposed || this.contextLost || this.renderer.getContext().isContextLost()) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    if (w === this.lastCanvasW && h === this.lastCanvasH) return;
    this.lastCanvasW = w;
    this.lastCanvasH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.setSize(w, h, false);
    if (this.post) this.post.samples = this.samples(w, h);
    if (this.governor && FORCED === null) { const l = this.rungs(w, h); this.governor.refit(l.steps, l.start); this.applyRung(this.renderer.shadowMap.enabled); }
  };

  private scheduleResize = (): void => {
    if (this.disposed || this.resizeRafId !== null) return;
    this.resizeRafId = window.requestAnimationFrame(() => {
      this.resizeRafId = null;
      this.handleResize();
    });
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;

    if (e.button === 2) {
      // Right-click = Aim Down Sights + drag-look
      this.aiming = true;
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.emitHudSnapshot(true);
      return;
    }

    if (e.pointerType === 'touch') {
      // no toque, o dedo roda a vista; dispara-se com o botão
      // manda sempre o último dedo: se o navegador engolir o fim de um toque, a vista não fica presa
      this.lookPointer = e.pointerId;
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      return;
    }

    if (e.button === 0) {
      this.pointerDownX = e.clientX;
      this.pointerDownY = e.clientY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      if (this.inspectMode) {
        this.draggingLook = true;
        return;
      }

      // Left-click ALWAYS shoots immediately (whether pointer-locked or not!)
      this.triggerPrimaryAttack(false);
      this.fireHeld = true;
      // Also allow smooth drag-to-aim when holding left mouse button without pointer lock
      this.draggingLook = true;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;

    if (this.pointerLocked) {
      const dx = e.movementX || 0;
      const dy = e.movementY || 0;
      const k = this.camera.fov / 54;
      this.look(-dx * 0.0026 * k * controls.sens, -dy * 0.0022 * k * controls.sens);
      return;
    }

    if (!this.draggingLook || (this.lookPointer !== null && e.pointerId !== this.lookPointer)) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) < 2 && !this.aiming) {
      return;
    }

    if (this.inspectMode) {
      this.inspectYaw -= dx * 0.0085;
      this.inspectPitch = THREE.MathUtils.clamp(this.inspectPitch + dy * 0.0045, -0.34, 0.42);
      return;
    }

    const k = this.camera.fov / 54;
    if (e.pointerType === 'touch') { this.drag(dx, dy); return; }
    this.look(-dx * 0.0048 * k * controls.sens, -dy * 0.0038 * k * controls.sens);
  };
  /** dedo a arrastar, em píxeis: o polegar tem menos curso do que o rato */
  public drag(dx: number, dy: number): void {
    if (this.phase !== 'playing') return;
    const k = (this.camera.fov / 54) * controls.sens * 1.35;
    this.look(-dx * 0.0048 * k, -dy * 0.0038 * k);
  }

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      // os botões e o manípulo tratam dos seus dedos
      if (e.pointerId === this.lookPointer) { this.lookPointer = null; this.draggingLook = false; }
      return;
    }
    if (e.button === 2) {
      this.aiming = false;
      this.emitHudSnapshot(true);
    }
    if (e.button === 0) this.fireHeld = false;
    this.draggingLook = false;
  };

  private keepTouch = (e: TouchEvent): void => { if (this.phase === 'playing' && e.cancelable) e.preventDefault(); };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    this.equipWeapon(cycleWeapon(this.activeWeapon, this.owned, e.deltaY > 0 ? 1 : -1));
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing') {
      e.preventDefault();
    }
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHudSnapshot(true);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    // Title screen Enter / Space starts immediately
    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
      e.preventDefault();
      this.startNewGame();
      return;
    }

    // Pause / Resume toggle
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.setPhase('paused');
        return;
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.setPhase('playing');
        return;
      }
    }

    // Studio GDD / UE5 drawer toggle
    if (e.code === 'Tab' && !e.repeat) {
      e.preventDefault();
      this.onToggleStudioDrawer?.();
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;
    if (this.stage && (this.stage.cine || this.stage.veil !== 'none') && !e.repeat && (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter')) { e.preventDefault(); this.stage.skip(); return; }

    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    this.keys.add(e.code);

    if (e.repeat) return;

    const slot = /^Digit([1-5])$/.exec(e.code);
    if (slot) {
      this.equipWeapon(WEAPON_ORDER[Number(slot[1]) - 1]);
    } else if (e.code === 'Space') {
      this.triggerPrimaryAttack(false);
      this.fireHeld = true;
    } else if (e.code === 'KeyX') {
      this.triggerJump();
    } else if (e.code === 'KeyV') {
      this.triggerPrimaryAttack(true);
    } else if (e.code === 'KeyR') {
      this.triggerReload();
    } else if (e.code === 'KeyE') {
      this.triggerInteract();
    } else if (e.code === 'KeyH' || e.code === 'KeyG') {
      this.useMedkit();
    } else if (e.code === 'KeyC') {
      this.crouching = !this.crouching;
      this.emitHudSnapshot(true);
    } else if (e.code === 'KeyL') {
      this.requestPointerLock();
    } else if (e.code === 'KeyF') {
      const next = !this.params.flashlightEnabled;
      this.params.flashlightEnabled = next;
      this.updateParams(this.params);
      if (next) this.watchT = 3.6;
      this.onActionToggle?.({ flashlightEnabled: next });
      this.emitHudSnapshot(true);
    } else if (e.code === 'KeyT') {
      this.raiseWatch();
    } else if (e.code === 'KeyQ') {
      const nextSide = this.params.shoulderSide === 'right' ? 'left' : 'right';
      this.params.shoulderSide = nextSide;
      this.updateParams(this.params);
      this.onActionToggle?.({ shoulderSide: nextSide });
      this.emitHudSnapshot(true);
    }
  };

  private look(yaw: number, pitch: number): void {
    this.desiredCamYaw += yaw;
    this.desiredCamPitch = THREE.MathUtils.clamp(this.desiredCamPitch + (controls.invertY ? -pitch : pitch), -0.52, 0.45);
  }
  private readonly pad = { x: 0, y: 0, run: false, was: new Set<number>(), menuT: 0 };
  /** comando de consola: lido a cada fotograma, porque o browser não avisa */
  private readPad(dt: number): void {
    const g = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].find((q) => q?.connected && q.mapping === 'standard') : null, p = this.pad;
    if (!g) { p.x = p.y = 0; p.run = false; return; }
    const now = new Set<number>(); g.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.35) now.add(i); });
    const hit = (i: number) => now.has(i) && !p.was.has(i), up = (i: number) => !now.has(i) && p.was.has(i), key = (code: string) => { this.handleKeyDown(new KeyboardEvent('keydown', { code })); this.keys.delete(code); };
    if (this.phase !== 'playing') {
      p.x = p.y = 0;
      // menus: cruzeta ou analógico para escolher, A para confirmar
      const dir = hit(PAD.DOWN) || hit(PAD.RIGHT) ? 1 : hit(PAD.UP) || hit(PAD.LEFT) ? -1 : 0, s = Math.abs(g.axes[1]) > 0.6 ? Math.sign(g.axes[1]) : 0;
      p.menuT = Math.max(0, p.menuT - dt);
      const step = dir || (s && p.menuT <= 0 ? s : 0);
      if (step) {
        p.menuT = 0.26;
        const all = [...document.querySelectorAll<HTMLElement>('main button, main a, main input')].filter((o) => o.offsetParent !== null), i = all.indexOf(document.activeElement as HTMLElement);
        all[i < 0 ? 0 : (i + step + all.length) % all.length]?.focus();
      }
      if (hit(PAD.A)) { const o = document.activeElement as HTMLElement | null, c = o && o !== document.body && document.contains(o) ? o : document.querySelector<HTMLElement>('[data-start]'); c?.click(); }
      if (hit(PAD.START)) { if (this.phase === 'paused') this.setPhase('playing'); else document.querySelector<HTMLElement>('[data-start]')?.click(); }
      if (hit(PAD.B) && this.phase === 'paused') this.setPhase('playing');
      p.was = now;
      return;
    }
    [p.x, p.y] = shape(g.axes[0] ?? 0, -(g.axes[1] ?? 0));
    if (hit(PAD.L3)) p.run = true;
    if (p.y < 0.35) p.run = false;
    const [lx, ly] = shape(g.axes[2] ?? 0, g.axes[3] ?? 0);
    if (lx || ly) {
      // junto a um alvo a vista abranda
      let near = 1;
      for (const m of this.monsterSystem.monsters) { if (m.dead || m.state === 'ko' || !m.root.visible) continue; const a = Math.atan2(m.x - this.playerPos.x, m.z - this.playerPos.z) - this.desiredCamYaw, d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (d < 0.09) near = 0.55; }
      const k = controls.padSens * near * (this.camera.fov / 54) * dt;
      this.look(-lx * 2.9 * k, -ly * 1.7 * k);
    }
    if (hit(PAD.LT) || up(PAD.LT)) { this.aiming = now.has(PAD.LT); this.emitHudSnapshot(true); }
    if (hit(PAD.RT)) this.setFire(true); else if (up(PAD.RT)) this.setFire(false);
    if (hit(PAD.A)) key('KeyE');
    if (hit(PAD.B)) key('KeyC');
    if (hit(PAD.X)) key('KeyR');
    if (hit(PAD.Y)) this.triggerJump();
    if (hit(PAD.RIGHT)) this.equipWeapon(cycleWeapon(this.activeWeapon, this.owned, 1));
    if (hit(PAD.LEFT)) this.equipWeapon(cycleWeapon(this.activeWeapon, this.owned, -1));
    if (hit(PAD.LB)) key('KeyF');
    if (hit(PAD.RB)) key('KeyV');
    if (hit(PAD.UP)) key('KeyH');
    if (hit(PAD.DOWN)) key('KeyT');
    if (hit(PAD.R3)) key('KeyQ');
    if (hit(PAD.START)) this.setPhase('paused');
    p.was = now;
  }
  /** comandos de toque */
  public setStick(x: number, y: number): void {
    this.stick.x = x;
    this.stick.y = y;
  }
  public setFire(on: boolean): void {
    this.fireHeld = on;
    if (on) this.triggerPrimaryAttack(false);
  }
  public toggleAim(): void {
    this.aiming = !this.aiming;
    this.emitHudSnapshot(true);
  }
  public toggleCrouch(): void {
    this.crouching = !this.crouching;
    this.emitHudSnapshot(true);
  }

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'Space') this.fireHeld = false;
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.draggingLook = false;
    this.fireHeld = false;
    this.aiming = false;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.draggingLook = false;
      this.aiming = false;
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timeoutId !== null) {
      window.clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    this.onContextLostChange?.(true);
  };

  private handleContextRestored = (): void => {
    if (this.disposed) return;
    this.contextLost = false;
    this.post?.timer.restore(); this.governor?.hold();
    this.envTexture.dispose();
    this.envTexture = createHospitalOvercastEnvTexture(this.renderer);
    if (!this.level.sky) this.scene.environment = this.envTexture;

    const packs = [
      this.textures.concrete,
      this.textures.moss,
      this.textures.rustedMetal,
      this.textures.hospitalTiles,
      this.textures.peelingPlaster,
      this.textures.cordyceps,
      this.textures.denimWeathered,
      this.textures.packCanvas,
      this.textures.hairStrands,
      this.textures.leatherWorn,
    ];
    for (const p of packs) {
      p.albedo.needsUpdate = true;
      p.normal.needsUpdate = true;
      p.roughness.needsUpdate = true;
      p.height.needsUpdate = true;
    }
    this.textures.faceSkin.needsUpdate = true;
    this.textures.contactShadow.needsUpdate = true;
    this.textures.flashlightIes.needsUpdate = true;

    this.handleResize();
    this.onContextLostChange?.(false);
    this.lastTickMs = performance.now();
    this.scheduleNextFrame();
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    dom.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    // sem isto o navegador toma o arrasto por um deslizar da página e cancela o toque
    dom.style.touchAction = 'none';
    dom.addEventListener('touchstart', this.keepTouch, { passive: false });
    dom.addEventListener('touchmove', this.keepTouch, { passive: false });
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.scheduleResize());
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this.scheduleResize);
    }
  }

  public dispose(): void {
    this.disposed = true;
    storyAudio.stop();
    gameAudio.ambience(0);
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    if (this.resizeRafId !== null) window.cancelAnimationFrame(this.resizeRafId);
    if (this.timeoutId !== null) window.clearTimeout(this.timeoutId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('touchstart', this.keepTouch);
    this.renderer.domElement.removeEventListener('touchmove', this.keepTouch);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.scheduleResize);

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
        geometries.add(obj.geometry);
        if (Array.isArray(obj.material)) obj.material.forEach((m) => materials.add(m));
        else materials.add(obj.material);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());

    this.textures.dispose();
    this.envTexture.dispose();
    this.post?.dispose();
    this.renderer.dispose();
    if (!this.renderer.getContext().isContextLost()) {
      this.renderer.forceContextLoss();
    }
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
