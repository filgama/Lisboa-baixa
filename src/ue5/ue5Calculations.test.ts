import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_UE5_PARAMS,
  MATERIAL_GRAPH_NODES,
  PROJECT_SETTINGS_CHECKLIST,
  TARGET_FRAME_MS_60FPS,
  computeFrameBudgetMs,
  computeHeightLerp,
  ev100ToExposure,
  generateCharacterHeaderCpp,
  generateCharacterSourceCpp,
  generateDefaultEngineIni,
  sanitizeChecklistState,
  sanitizeUe5Params,
} from './ue5Calculations';

test('default UE 5.5 PS5/PC mid-high baseline fits cleanly under 16.67ms (60 FPS)', () => {
  const budget = computeFrameBudgetMs(DEFAULT_UE5_PARAMS);
  assert.equal(budget.targetMs, TARGET_FRAME_MS_60FPS);
  assert.equal(budget.withinBudget, true);
  assert.ok(budget.totalMs < 16.67, `Expected <16.67ms, got ${budget.totalMs}ms`);
  assert.ok(budget.headroomMs > 0);
  assert.equal(budget.passes.length, 6);
});

test('pushing native 100% resolution + 64 HWRT rays + 4096 VSM pages exceeds 60 FPS budget', () => {
  const heavy = computeFrameBudgetMs({
    ...DEFAULT_UE5_PARAMS,
    screenPercentage: 100,
    hwrtRayCount: 64,
    vsmMaxPages: 4096,
    rayTracingCullingRadius: 25000,
  });
  assert.equal(heavy.withinBudget, false);
  assert.ok(heavy.totalMs > 16.67);
});

test('HeightLerp prioritizes concrete crevices before raised ridges', () => {
  const creviceAlpha = computeHeightLerp(0.15, 0.65, 0.45, 4.0);
  const ridgeAlpha = computeHeightLerp(0.88, 0.5, 0.45, 4.0);
  assert.ok(creviceAlpha > ridgeAlpha);
  assert.equal(computeHeightLerp(0.5, 0.5, 0, 4.0), 0);
  assert.equal(computeHeightLerp(0.5, 0.5, 1, 4.0), 1);
});

test('EV100 exposure calibration darkens as EV100 rises and drifts upward when unlocked', () => {
  const darkLocked = ev100ToExposure(1.5, true, 0.2);
  const brightLocked = ev100ToExposure(0.0, true, 0.2);
  assert.ok(darkLocked < brightLocked);

  const unlockedInDark = ev100ToExposure(1.5, false, 0.15);
  assert.ok(unlockedInDark > darkLocked);
});

test('DefaultEngine.ini generator reflects exact UE 5.5 CVars from state', () => {
  const ini = generateDefaultEngineIni({
    ...DEFAULT_UE5_PARAMS,
    hwrtRayCount: 32,
    vsmMaxPages: 2048,
    screenPercentage: 70,
    volumetricHistoryWeight: 0.75,
  });
  assert.match(ini, /r\.Lumen\.HardwareRayTracing=1/);
  assert.match(ini, /r\.Shadow\.Virtual\.MaxPhysicalPages=2048/);
  assert.match(ini, /r\.ScreenPercentage=70/);
  assert.match(ini, /r\.VolumetricFog\.HistoryWeight=0\.75/);
});

test('C++ character header and source generators expose camera lag and volumetric flashlight properties', () => {
  const header = generateCharacterHeaderCpp({
    ...DEFAULT_UE5_PARAMS,
    cameraLagSpeed: 12.5,
    flashlightVolumetricIntensity: 6.4,
    shoulderSide: 'left',
  });
  const source = generateCharacterSourceCpp({
    ...DEFAULT_UE5_PARAMS,
    flashlightConeAngle: 30,
  });

  assert.match(header, /UPROPERTY\(EditAnywhere, BlueprintReadWrite, Category = "Camera\|OTS"\)/);
  assert.match(header, /CameraLagSpeedValue = 12\.5f/);
  assert.match(header, /FlashlightVolumetricScattering = 6\.4f/);
  assert.match(header, /bIsRightShoulder = false/);
  assert.match(source, /CreateDefaultSubobject<USpringArmComponent>/);
  assert.match(source, /CreateDefaultSubobject<USpotLightComponent>/);
  assert.match(source, /VolumetricScatteringIntensity = FlashlightVolumetricScattering/);
  assert.match(source, /FMath::RInterpTo/);
});

test('checklist and Master Material node graph cover all required UE 5.5 pillars', () => {
  assert.equal(PROJECT_SETTINGS_CHECKLIST.length, 6);
  assert.equal(MATERIAL_GRAPH_NODES.length, 8);
});

test('sanitizeUe5Params rejects invalid presets and clamps out-of-range values safely', () => {
  const sanitized = sanitizeUe5Params({
    lutPreset: 'corrupted_preset',
    shoulderSide: 'center',
    screenPercentage: 999,
    fogDensity: -5,
    hwrtRayCount: 999,
    flashlightEnabled: 'yes',
  });
  assert.equal(sanitized.lutPreset, DEFAULT_UE5_PARAMS.lutPreset);
  assert.equal(sanitized.shoulderSide, DEFAULT_UE5_PARAMS.shoulderSide);
  assert.equal(sanitized.screenPercentage, 100);
  assert.equal(sanitized.fogDensity, 0.015);
  assert.equal(sanitized.hwrtRayCount, DEFAULT_UE5_PARAMS.hwrtRayCount);
  assert.equal(sanitized.flashlightEnabled, DEFAULT_UE5_PARAMS.flashlightEnabled);

  const checklist = sanitizeChecklistState({ a: true, b: 'nope', c: false });
  assert.deepEqual(checklist, { a: true, c: false });
});
