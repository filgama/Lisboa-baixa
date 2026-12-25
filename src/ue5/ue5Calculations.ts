import type {
  FrameBudgetBreakdown,
  LutPresetId,
  MaterialNodeSpec,
  ProjectSettingItem,
  Ue5SceneParams,
} from './types';

export const TARGET_FRAME_MS_60FPS = 16.67;

export const DEFAULT_UE5_PARAMS: Ue5SceneParams = {
  // 1. UE 5.5 PS5 / PC Médio-Alto (RTX 4070) 60 FPS Baseline
  hwrtEnabled: true,
  hwrtRayCount: 32,
  vsmMaxPages: 2048,
  screenPercentage: 70,
  volumetricGridSize: 8,
  volumetricHistoryWeight: 0.75,
  rayTracingCullingRadius: 15000,

  // 2. Iluminação & Atmosfera (TLOU × Resident Evil · Hospital Abandonado)
  directionalLux: 1.55,
  fogDensity: 0.044,
  volumetricScattering: 1.25,
  ev100Locked: true,
  ev100Value: 0.55,
  lutPreset: 'quarantine',

  // 3. Master Material PBR (Vertex Painting)
  mossCoverage: 0.62,
  puddleCoverage: 0.64,
  heightContrast: 4.0,
  porosityDarken: 0.46,
  rainRipples: 0.75,

  // 4. Câmara OTS & Lanterna Volumétrica
  cameraLagSpeed: 10.5,
  cameraRotationLag: 14.0,
  shoulderSide: 'right',
  flashlightEnabled: true,
  flashlightConeAngle: 26,
  flashlightVolumetricIntensity: 6.2,
  flashlightSwayLag: 11.0,
};

export const UE5_PRESETS: Record<
  'ps5_60fps' | 'raccoon_damp' | 'tlou_overgrown',
  { label: string; description: string; patch: Partial<Ue5SceneParams> }
> = {
  ps5_60fps: {
    label: 'Hospital Abandonado (60 FPS)',
    description: 'Referência TLOU × RE: corredor inundado, azulejo húmido, claraboia fria e HWRT a 32 raios.',
    patch: { ...DEFAULT_UE5_PARAMS },
  },
  raccoon_damp: {
    label: 'Mansão / Corredor Opressivo',
    description: 'EV100 mais fechado, poças espelhadas profundas, nevoeiro espesso e LUT azul-ardósia.',
    patch: {
      directionalLux: 0.85,
      fogDensity: 0.062,
      volumetricScattering: 1.48,
      ev100Locked: true,
      ev100Value: 1.05,
      lutPreset: 'raccoon',
      mossCoverage: 0.42,
      puddleCoverage: 0.78,
      porosityDarken: 0.42,
      rainRipples: 0.9,
      flashlightVolumetricIntensity: 7.2,
      flashlightConeAngle: 23,
    },
  },
  tlou_overgrown: {
    label: 'Estação / Ruína Verde',
    description: 'Claraboia nublada mais aberta, musgo denso nas juntas via HeightLerp e vegetação húmida.',
    patch: {
      directionalLux: 2.3,
      fogDensity: 0.032,
      volumetricScattering: 1.0,
      ev100Locked: true,
      ev100Value: 0.18,
      lutPreset: 'overcast',
      mossCoverage: 0.84,
      puddleCoverage: 0.54,
      heightContrast: 4.5,
      porosityDarken: 0.5,
      rainRipples: 0.5,
      flashlightVolumetricIntensity: 4.8,
      flashlightConeAngle: 30,
    },
  },
};

export const LUT_PRESET_META: Record<
  LutPresetId,
  {
    name: string;
    subtitle: string;
    fogHex: string;
    skyHex: string;
    moonHex: string;
    shadowTint: [number, number, number];
    highlightTint: [number, number, number];
    saturation: number;
    contrast: number;
  }
> = {
  quarantine: {
    name: 'Hospital Olive-Teal',
    subtitle: 'Azulejo húmido verde-ardósia + claraboia fria + feixe quente da lanterna',
    fogHex: '#121a17',
    skyHex: '#182423',
    moonHex: '#96b6c2',
    shadowTint: [0.86, 0.98, 0.96],
    highlightTint: [1.06, 1.01, 0.92],
    saturation: 0.86,
    contrast: 1.14,
  },
  raccoon: {
    name: 'Raccoon Damp',
    subtitle: 'Contraste opressivo de corredor molhado em azul-ardósia',
    fogHex: '#0b1017',
    skyHex: '#0e1520',
    moonHex: '#7092bd',
    shadowTint: [0.8, 0.9, 1.08],
    highlightTint: [1.04, 0.98, 0.92],
    saturation: 0.78,
    contrast: 1.22,
  },
  overcast: {
    name: 'Overgrown Overcast',
    subtitle: 'Nublado húmido de chuva com verdes botânicos preservados',
    fogHex: '#151c19',
    skyHex: '#1d2723',
    moonHex: '#a7bdb2',
    shadowTint: [0.9, 1.02, 0.96],
    highlightTint: [1.03, 1.02, 0.96],
    saturation: 0.94,
    contrast: 1.06,
  },
};

/**
 * Computes realistic UE 5.5 GPU frame-time breakdown on a PS5 / RTX 4070 class target
 * against a 16.67 ms (60 FPS) budget.
 */
export function computeFrameBudgetMs(params: Ue5SceneParams): FrameBudgetBreakdown {
  const resScale = Math.pow(params.screenPercentage / 70, 1.65);

  // Nanite visibility buffer + Base Pass + Foliage WPO
  const naniteMs = Number((2.35 * Math.pow(resScale, 0.65) + 0.55).toFixed(2));

  // Lumen Hardware Ray Tracing GI + Radiosity
  const rayFactor = params.hwrtRayCount / 32;
  const cullingPenalty = params.rayTracingCullingRadius > 18000 ? 0.55 : 0;
  const lumenGiMs = Number(
    (
      (params.hwrtEnabled ? 3.15 * (0.55 + 0.45 * rayFactor) + cullingPenalty : 2.65) *
      Math.pow(resScale, 0.55)
    ).toFixed(2)
  );

  // Lumen HWRT Reflections (Surface Cache + Screen Traces)
  const lumenReflMs = Number(
    ((params.hwrtEnabled ? 1.55 : 1.15) * (0.7 + 0.3 * rayFactor) * Math.pow(resScale, 0.6)).toFixed(2)
  );

  // Virtual Shadow Maps (cached physical page pool + clipmaps)
  const vsmPageFactor = params.vsmMaxPages / 2048;
  const vsmMs = Number((1.95 * (0.65 + 0.35 * vsmPageFactor)).toFixed(2));

  // Exponential Height Fog + Volumetric Fog Froxel Grid (8px vs 16px)
  const gridFactor = params.volumetricGridSize <= 8 ? 1.38 : 0.72;
  const volFogMs = Number((1.12 * gridFactor).toFixed(2));

  // TSR Upscaling + Post-Process Volume (LUT, Bloom, Vignette, CA) + HUD
  const tsrPostMs = Number((1.75 * Math.pow(resScale, 0.5) + 0.75).toFixed(2));

  const passes = [
    {
      id: 'nanite',
      label: 'Nanite VisBuffer + Foliage',
      ms: naniteMs,
      color: '#4f8a5b',
      note: 'Async Compute ativo; sem overdraw de LODs',
    },
    {
      id: 'lumen_gi',
      label: params.hwrtEnabled ? 'Lumen GI (HWRT)' : 'Lumen GI (Software SDF)',
      ms: lumenGiMs,
      color: '#d99b38',
      note: `${params.hwrtRayCount} raios/probe · TLAS culling ${(params.rayTracingCullingRadius / 100).toFixed(0)}m`,
    },
    {
      id: 'lumen_refl',
      label: 'Lumen Reflexos (Poças)',
      ms: lumenReflMs,
      color: '#3d85a8',
      note: 'Screen Traces + MaxRoughness 0.60',
    },
    {
      id: 'vsm',
      label: 'Virtual Shadow Maps',
      ms: vsmMs,
      color: '#8f6aa8',
      note: `${params.vsmMaxPages} páginas físicas em cache`,
    },
    {
      id: 'volfog',
      label: 'Volumetric Fog Froxels',
      ms: volFogMs,
      color: '#6b9490',
      note: `GridPixelSize ${params.volumetricGridSize} · History ${params.volumetricHistoryWeight.toFixed(2)}`,
    },
    {
      id: 'tsr',
      label: 'TSR + Post-Process LUT',
      ms: tsrPostMs,
      color: '#9aa4ad',
      note: `ScreenPercentage ${params.screenPercentage}% → 4K reconstruído`,
    },
  ];

  const totalMs = Number(passes.reduce((sum, p) => sum + p.ms, 0).toFixed(2));
  const headroomMs = Number((TARGET_FRAME_MS_60FPS - totalMs).toFixed(2));
  const estimatedFps = Math.min(120, Math.max(15, Math.round(1000 / Math.max(1, totalMs))));

  return {
    passes,
    totalMs,
    targetMs: TARGET_FRAME_MS_60FPS,
    estimatedFps,
    withinBudget: totalMs <= TARGET_FRAME_MS_60FPS,
    headroomMs,
  };
}

/**
 * Exact Unreal Engine HeightLerp node math:
 * forces Layer B (moss) to settle into low crevices of Layer A (concrete) first.
 */
export function computeHeightLerp(
  concreteHeight: number,
  mossHeight: number,
  vertexMask: number,
  contrast: number
): number {
  const c = Math.max(0.01, contrast);
  const clampedMask = Math.max(0, Math.min(1, vertexMask));
  if (clampedMask <= 0.001) return 0;
  if (clampedMask >= 0.999) return 1;
  // Transition phase biased by height difference so crevices fill before ridges
  const heightDiff = mossHeight - concreteHeight;
  const raw = (clampedMask * 2 - 1 + heightDiff) * c + 0.5;
  return Math.max(0, Math.min(1, raw));
}

/**
 * Maps UE 5.5 EV100 exposure lock into Three.js ACES Filmic toneMappingExposure.
 * Higher EV100 = darker image (standard photographic exposure equation).
 */
export function ev100ToExposure(
  ev100Value: number,
  locked: boolean,
  ambientBounceFactor = 0.5
): number {
  const effectiveEv = locked
    ? ev100Value
    : ev100Value - (1 - Math.max(0, Math.min(1, ambientBounceFactor))) * 0.95;
  const exposure = 1.28 * Math.pow(2, -effectiveEv * 0.55);
  return Number(Math.max(0.32, Math.min(2.4, exposure)).toFixed(3));
}

export function generateDefaultEngineIni(params: Ue5SceneParams): string {
  const hwrt = params.hwrtEnabled ? '1' : '0';
  return `; Config/DefaultEngine.ini — UE 5.5 Vertical Slice (PS5 / PC Médio-Alto 60 FPS)
[/Script/Engine.RendererSettings]
; --- Pipeline DX12 / SM6 & Nanite ---
r.DefaultGraphicsRHI=DefaultGraphicsRHI_DX12
r.Nanite=True
r.Nanite.AllowTessellation=1
r.Nanite.Streaming.Async=1
r.Nanite.Streaming.AsyncCompute=1
r.Nanite.RasterSort=1

; --- Lumen Global Illumination & Reflections (HWRT) ---
r.DynamicGlobalIlluminationMethod=1
r.ReflectionMethod=1
r.RayTracing=True
r.Lumen.HardwareRayTracing=${hwrt}
r.Lumen.HardwareRayTracing.Pipeline=1
r.Lumen.DiffuseIndirect.Allow=1
r.Lumen.Reflections.HardwareRayTracing=${hwrt}
r.Lumen.Radiosity.HardwareRayTracing=${hwrt}

; --- Virtual Shadow Maps (VSM) ---
r.Shadow.Virtual.Enable=True
r.Shadow.Virtual.Cache=True
r.Shadow.Virtual.MaxPhysicalPages=${params.vsmMaxPages}
r.Shadow.Virtual.TileResolution=128
r.DefaultFeature.AutoExposure.ExtendDefaultLuminanceRange=True

[SystemSettings]
; --- Orçamento 60 FPS (16.67 ms) + TSR ---
r.AntiAliasingMethod=4
r.TemporalSuperResolution.Enable=1
r.ScreenPercentage=${params.screenPercentage}

; --- Afinação Lumen & TLAS Culling (<100k instâncias) ---
r.Lumen.ScreenProbeGather.RayCount=${params.hwrtRayCount}
r.Lumen.ScreenProbeGather.RadianceCache.GridResolution=32
r.Lumen.Reflections.ScreenTraces=1
r.Lumen.Reflections.MaxRoughness=0.6
r.Lumen.Reflections.TraceMeshSDFs=0
r.RayTracing.Culling=1
r.RayTracing.Culling.Radius=${params.rayTracingCullingRadius}

; --- VSM Clipmap & Volumetric Fog Anti-Ghosting ---
r.Shadow.Virtual.Clipmap.ScreenRayLength=0.03
r.Shadow.Virtual.ResolutionLodBias=1
r.VolumetricFog.GridPixelSize=${params.volumetricGridSize}
r.VolumetricFog.GridSizeZ=128
r.VolumetricFog.HistoryWeight=${params.volumetricHistoryWeight.toFixed(2)}`;
}

export function generateCharacterHeaderCpp(params: Ue5SceneParams): string {
  const shoulderY = params.shoulderSide === 'right' ? '58.0f' : '-58.0f';
  return `// Source/SurvivalSlice/Public/SurvivalHorrorCharacter.h
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "InputActionValue.h"
#include "SurvivalHorrorCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class USpotLightComponent;
class UTextureLightProfile;
class UInputMappingContext;
class UInputAction;

UCLASS()
class SURVIVALSLICE_API ASurvivalHorrorCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    ASurvivalHorrorCharacter();

protected:
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaTime) override;
    virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

    // --- Componentes Principais (Expostos a Blueprint) ---
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera|OTS")
    TObjectPtr<USpringArmComponent> CameraBoom;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera|OTS")
    TObjectPtr<UCameraComponent> FollowCamera;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Flashlight")
    TObjectPtr<USpotLightComponent> FlashlightSpot;

    // --- Parâmetros Over-The-Shoulder Editáveis em Blueprint ---
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Camera|OTS")
    float BaseArmLength = 165.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Camera|OTS")
    FVector RightShoulderOffset = FVector(0.0f, ${shoulderY}, 54.0f);

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Camera|OTS", meta = (ClampMin = "1.0", ClampMax = "25.0"))
    float CameraLagSpeedValue = ${params.cameraLagSpeed.toFixed(1)}f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Camera|OTS", meta = (ClampMin = "1.0", ClampMax = "25.0"))
    float CameraRotationLagSpeedValue = ${params.cameraRotationLag.toFixed(1)}f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Camera|OTS")
    float ShoulderSwapInterpSpeed = 8.5f;

    // --- Parâmetros da Lanterna Volumétrica (IES + Inércia) ---
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Flashlight")
    TObjectPtr<UTextureLightProfile> FlashlightIESProfile;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Flashlight", meta = (ClampMin = "0.0", ClampMax = "12.0"))
    float FlashlightVolumetricScattering = ${params.flashlightVolumetricIntensity.toFixed(1)}f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Flashlight", meta = (ClampMin = "10.0", ClampMax = "60.0"))
    float FlashlightOuterConeAngle = ${params.flashlightConeAngle.toFixed(1)}f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Flashlight", meta = (ClampMin = "2.0", ClampMax = "24.0"))
    float FlashlightSwayLagSpeed = ${params.flashlightSwayLag.toFixed(1)}f;

    // --- Enhanced Input (UE 5.5) ---
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputMappingContext> DefaultMappingContext;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> ToggleFlashlightAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> SwapShoulderAction;

    UFUNCTION(BlueprintCallable, Category = "Flashlight")
    void ToggleFlashlight();

    UFUNCTION(BlueprintCallable, Category = "Camera|OTS")
    void SwapCameraShoulder();

private:
    bool bIsRightShoulder = ${params.shoulderSide === 'right' ? 'true' : 'false'};
    bool bFlashlightActive = ${params.flashlightEnabled ? 'true' : 'false'};
    FRotator SmoothedFlashlightRot = FRotator::ZeroRotator;
};`;
}

export function generateCharacterSourceCpp(params: Ue5SceneParams): string {
  const innerCone = Math.max(8, Math.round(params.flashlightConeAngle * 0.56));
  return `// Source/SurvivalSlice/Private/SurvivalHorrorCharacter.cpp
#include "SurvivalHorrorCharacter.h"
#include "Camera/CameraComponent.h"
#include "Components/SpotLightComponent.h"
#include "Engine/TextureLightProfile.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/SpringArmComponent.h"

ASurvivalHorrorCharacter::ASurvivalHorrorCharacter()
{
    PrimaryActorTick.bCanEverTick = true;

    // Movimento pesado e deliberado estilo Survival Horror
    bUseControllerRotationYaw = false;
    GetCharacterMovement()->bOrientRotationToMovement = false;
    GetCharacterMovement()->bUseControllerDesiredRotation = true;
    GetCharacterMovement()->RotationRate = FRotator(0.0f, 320.0f, 0.0f);
    GetCharacterMovement()->MaxWalkSpeed = 240.0f;

    // 1. Spring Arm Over-The-Shoulder com Camera Lag Cinematográfico
    CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
    CameraBoom->SetupAttachment(RootComponent);
    CameraBoom->TargetArmLength = BaseArmLength;
    CameraBoom->SocketOffset = RightShoulderOffset;
    CameraBoom->bUsePawnControlRotation = true;
    CameraBoom->bDoCollisionTest = true;
    CameraBoom->ProbeSize = 14.0f;

    // Atraso suave na translação e rotação para dar peso físico ao ombro
    CameraBoom->bEnableCameraLag = true;
    CameraBoom->CameraLagSpeed = CameraLagSpeedValue;
    CameraBoom->CameraLagMaxDistance = 32.0f;
    CameraBoom->bEnableCameraRotationLag = true;
    CameraBoom->CameraRotationLagSpeed = CameraRotationLagSpeedValue;

    // 2. Follow Camera
    FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
    FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
    FollowCamera->bUsePawnControlRotation = false;
    FollowCamera->FieldOfView = 72.0f;

    // 3. Lanterna Volumétrica Dinâmica (SpotLight + IES + Inércia no Tick)
    FlashlightSpot = CreateDefaultSubobject<USpotLightComponent>(TEXT("FlashlightSpot"));
    FlashlightSpot->SetupAttachment(GetMesh(), TEXT("hand_l_flashlight_socket"));
    FlashlightSpot->SetIntensityUnits(ELightUnits::Lumens);
    FlashlightSpot->Intensity = 4200.0f;
    FlashlightSpot->LightColor = FColor(255, 240, 214); // 4800K LED tático ligeiramente quente
    FlashlightSpot->AttenuationRadius = 2400.0f;
    FlashlightSpot->InnerConeAngle = ${innerCone}.0f;
    FlashlightSpot->OuterConeAngle = FlashlightOuterConeAngle;
    FlashlightSpot->SourceRadius = 2.5f; // Penumbra realista na cabeça da lanterna
    FlashlightSpot->bCastVolumetricShadow = true;
    FlashlightSpot->VolumetricScatteringIntensity = FlashlightVolumetricScattering;
    FlashlightSpot->bUseIESBrightness = false;
    FlashlightSpot->SetVisibility(bFlashlightActive);
}

void ASurvivalHorrorCharacter::BeginPlay()
{
    Super::BeginPlay();

    if (FlashlightIESProfile)
    {
        FlashlightSpot->SetIESTexture(FlashlightIESProfile);
    }
    SmoothedFlashlightRot = GetControlRotation();

    if (APlayerController* PC = Cast<APlayerController>(Controller))
    {
        if (UEnhancedInputLocalPlayerSubsystem* Sub =
            ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
        {
            if (DefaultMappingContext)
            {
                Sub->AddMappingContext(DefaultMappingContext, 0);
            }
        }
    }
}

void ASurvivalHorrorCharacter::Tick(float DeltaTime)
{
    Super::Tick(DeltaTime);

    // Interpolação suave na troca de ombro (Esquerdo <-> Direito)
    const float TargetY = bIsRightShoulder
        ? FMath::Abs(RightShoulderOffset.Y)
        : -FMath::Abs(RightShoulderOffset.Y);
    const FVector TargetOffset(RightShoulderOffset.X, TargetY, RightShoulderOffset.Z);
    CameraBoom->SocketOffset = FMath::VInterpTo(
        CameraBoom->SocketOffset, TargetOffset, DeltaTime, ShoulderSwapInterpSpeed);

    // Inércia amortecida da lanterna: atrasa ligeiramente face à mira para realismo AAA
    if (FlashlightSpot && bFlashlightActive)
    {
        const FRotator DesiredAim = FollowCamera->GetComponentRotation();
        SmoothedFlashlightRot = FMath::RInterpTo(
            SmoothedFlashlightRot, DesiredAim, DeltaTime, FlashlightSwayLagSpeed);
        FlashlightSpot->SetWorldRotation(SmoothedFlashlightRot);
    }
}

void ASurvivalHorrorCharacter::ToggleFlashlight()
{
    bFlashlightActive = !bFlashlightActive;
    if (FlashlightSpot)
    {
        FlashlightSpot->SetVisibility(bFlashlightActive);
    }
}

void ASurvivalHorrorCharacter::SwapCameraShoulder()
{
    bIsRightShoulder = !bIsRightShoulder;
}

void ASurvivalHorrorCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
    Super::SetupPlayerInputComponent(PlayerInputComponent);

    if (UEnhancedInputComponent* EIC = Cast<UEnhancedInputComponent>(PlayerInputComponent))
    {
        if (ToggleFlashlightAction)
        {
            EIC->BindAction(ToggleFlashlightAction, ETriggerEvent::Started, this, &ASurvivalHorrorCharacter::ToggleFlashlight);
        }
        if (SwapShoulderAction)
        {
            EIC->BindAction(SwapShoulderAction, ETriggerEvent::Started, this, &ASurvivalHorrorCharacter::SwapCameraShoulder);
        }
    }
}`;
}

export const PROJECT_SETTINGS_CHECKLIST: ProjectSettingItem[] = [
  {
    id: 'rhi_dx12',
    section: 'Platforms → Windows',
    setting: 'Default RHI & Shader Model',
    value: 'DirectX 12 · SM6 (Shader Model 6)',
    rationale: 'Obrigatório para Nanite, Virtual Shadow Maps e Lumen Hardware Ray Tracing em UE 5.5.',
  },
  {
    id: 'nanite_enable',
    section: 'Engine → Rendering → Nanite',
    setting: 'Nanite + Async Streaming + Foliage',
    value: 'Enabled · Preserve Area ativo na vegetação',
    rationale: 'Permite fetos, heras e betão fracturado com milhões de polígonos sem popping de LOD.',
  },
  {
    id: 'lumen_hwrt',
    section: 'Engine → Rendering → Global Illumination',
    setting: 'Lumen GI & Reflections (Use Hardware Ray Tracing)',
    value: 'Surface Cache · 32 raios · MaxRoughness 0.6',
    rationale: 'Reflexos nítidos nas poças de chuva e GI limpa em interiores escuros dentro de 16,67 ms.',
  },
  {
    id: 'vsm_pool',
    section: 'Engine → Rendering → Shadows',
    setting: 'Shadow Map Method: Virtual Shadow Maps',
    value: 'Cache On · 2048 páginas · LOD Bias 1',
    rationale: 'Sombras ultra-nítidas na folhagem e lanterna com reciclagem de páginas estáticas.',
  },
  {
    id: 'tsr_upscale',
    section: 'Engine → Rendering → Default Settings',
    setting: 'Anti-Aliasing: TSR (Temporal Super Resolution)',
    value: 'ScreenPercentage 70% (1440p → 4K)',
    rationale: 'Recupera ~35% do orçamento de pixel shader na PS5/RTX 4070 preservando detalhe fino do musgo.',
  },
  {
    id: 'ev_luminance',
    section: 'Engine → Rendering → Default Settings',
    setting: 'Extend default luminance range in Auto Exposure',
    value: 'True (Escala física em EV100)',
    rationale: 'Permite bloquear EV100 no Post-Process Volume sem o motor clarear corredores escuros.',
  },
];

export const MATERIAL_GRAPH_NODES: MaterialNodeSpec[] = [
  {
    id: 'vertexColor',
    title: 'Vertex Color (R / B)',
    category: 'Input',
    x: 24,
    y: 96,
    accent: '#d99b38',
    summary: 'Lê a pintura de vértices feita no Mesh Paint Mode (Shift+2): Canal R controla musgo, Canal B controla poças.',
    pins: [
      { name: 'R (Red)', type: 'Scalar 0–1', connection: '→ HeightLerp (Transition Phase)' },
      { name: 'B (Blue)', type: 'Scalar 0–1', connection: '→ Puddle Mask (Multiply × 1-Height)' },
    ],
    formula: 'MaskMoss = VertexColor.R; MaskPuddle = saturate(VertexColor.B * (1.0 - ConcreteHeight))',
    ue5Tip: 'Subdivide as lajes de betão ou ativa Nanite Tessellation para teres densidade de vértices suficiente ao pintar poças orgânicas.',
  },
  {
    id: 'concreteTextures',
    title: 'Layer A · Betão Degradado',
    category: 'Texture',
    x: 24,
    y: 22,
    accent: '#8e9ba4',
    summary: 'Pack ORM (AO / Roughness / Height) + BaseColor + Normal do betão rachado com agregado exposto.',
    pins: [
      { name: 'BaseColor', type: 'RGB', connection: '→ BlendMaterialAttributes (A)' },
      { name: 'Height (A)', type: 'Scalar', connection: '→ HeightLerp (Height A)' },
      { name: 'Normal', type: 'Tangent XYZ', connection: '→ BlendMaterialAttributes (A)' },
    ],
    formula: 'ConcreteRoughness = lerp(0.68, 0.94, ORM.G)',
    ue5Tip: 'Empacota AO(R), Roughness(G) e Height(B) numa única textura Linear (Masks) para poupar 2 texture samplers.',
  },
  {
    id: 'mossTextures',
    title: 'Layer B · Musgo Húmido',
    category: 'Texture',
    x: 24,
    y: 170,
    accent: '#4f8a5b',
    summary: 'Vegetação rasteira, líquenes e terra húmida inspirada em The Last of Us, com FuzzyShading subtil.',
    pins: [
      { name: 'BaseColor', type: 'RGB', connection: '→ BlendMaterialAttributes (B)' },
      { name: 'Height', type: 'Scalar', connection: '→ HeightLerp (Height B)' },
      { name: 'Roughness', type: 'Scalar', connection: '0.72–0.92 (mate orgânico)' },
    ],
    formula: 'MossAlbedo = FuzzyShading(BaseColor, EdgeBrightness=0.14)',
    ue5Tip: 'Adiciona um nó FuzzyShading subtil ao BaseColor do musgo para simular as micro-fibras aveludadas sob a luz da lanterna.',
  },
  {
    id: 'heightLerp',
    title: 'HeightLerp (Fissuras)',
    category: 'Blend',
    x: 235,
    y: 78,
    accent: '#4f8a5b',
    summary: 'Substitui o Lerp linear: o musgo nasce primeiro dentro das rachas fundas do betão antes de cobrir a laje.',
    pins: [
      { name: 'Height A / B', type: 'Scalar', connection: 'Betão Height + Musgo Height' },
      { name: 'Transition Phase', type: 'Scalar', connection: 'Vertex Color R' },
      { name: 'Contrast', type: 'Scalar', connection: 'Param: 3.0 – 5.0' },
    ],
    formula: 'Alpha = saturate(((MaskR * 2 - 1) + (HeightB - HeightA)) * Contrast + 0.5)',
    ue5Tip: 'Mantém o Contrast entre 3.5 e 4.5 para bordas nítidas e biológicas sem aspeto "esborratado" de pincel.',
  },
  {
    id: 'porosityDarken',
    title: 'Porosity Albedo Darken',
    category: 'Wetness',
    x: 446,
    y: 22,
    accent: '#3d85a8',
    summary: 'Escurece o BaseColor nas zonas húmidas e poças (betão molhado absorve mais luz difusa por dispersão interna).',
    pins: [
      { name: 'BaseColor In', type: 'RGB', connection: '← Blend Betão/Musgo' },
      { name: 'Puddle Mask', type: 'Scalar', connection: '← Vertex Color B (Alargada)' },
    ],
    formula: 'WetAlbedo = BaseColor * lerp(1.0, PorosityFactor(0.45), WetRingMask)',
    ue5Tip: 'Cria uma auréola húmida ligeiramente maior do que a poça (PuddleMask + 0.15) para escurecer a borda do betão à volta da água.',
  },
  {
    id: 'roughnessLerp',
    title: 'Roughness Override (0.02)',
    category: 'Wetness',
    x: 446,
    y: 96,
    accent: '#3d85a8',
    summary: 'Força a rugosidade das poças para ~0.02 (espelho líquido) para ativar os reflexos Lumen HWRT nítidos.',
    pins: [
      { name: 'A (Dry)', type: 'Scalar', connection: 'Roughness Betão/Musgo' },
      { name: 'B (Water)', type: 'Scalar', connection: 'Constante 0.02' },
    ],
    formula: 'FinalRoughness = lerp(SurfaceRoughness, 0.02, PuddleMask)',
    ue5Tip: 'Mantém r.Lumen.Reflections.MaxRoughness=0.6: assim as poças (0.02) recebem reflexo HWRT nítido enquanto o musgo mate (0.85) poupa GPU.',
  },
  {
    id: 'normalFlatten',
    title: 'Normal Flatten + Ripples',
    category: 'Wetness',
    x: 446,
    y: 170,
    accent: '#3d85a8',
    summary: 'Achata o Normal Map rugoso do betão para (0,0,1) na água e soma micro-ondas concêntricas de chuva.',
    pins: [
      { name: 'A (Surface)', type: 'Tangent XYZ', connection: 'Normal Betão/Musgo' },
      { name: 'B (Flat)', type: 'Vector3', connection: '(0, 0, 1) + RainRippleNormal' },
    ],
    formula: 'FinalNormal = normalize(lerp(SurfaceNormal, float3(0,0,1) + RippleXY, PuddleMask))',
    ue5Tip: 'Sem achatar a normal para (0,0,1), a água parecerá gelatina ondulada sobre o relevo do betão.',
  },
  {
    id: 'materialOutput',
    title: 'M_Master_Ruins_VP',
    category: 'Output',
    x: 658,
    y: 96,
    accent: '#d99b38',
    summary: 'Saída final em Material Attributes com Specular 0.35 na água, pronta para instanciar em pisos, pilares e muros.',
    pins: [
      { name: 'BaseColor', type: 'RGB', connection: '← Porosity Darken' },
      { name: 'Roughness', type: 'Scalar', connection: '← Roughness Override' },
      { name: 'Normal', type: 'Tangent XYZ', connection: '← Normal Flatten' },
    ],
    formula: 'Specular = lerp(0.5, 0.28, PuddleMask) // IOR 1.33 água',
    ue5Tip: 'Converte este Master Material em Material Instances (MI_) por zona para alterar densidade de musgo sem recompilar shaders.',
  },
];

const PARAMS_STORAGE_KEY = 'ue5_vertical_slice_params_v2';
const CHECKLIST_STORAGE_KEY = 'ue5_vertical_slice_checklist_v1';

function clampFinite(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function pickAllowed<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export function sanitizeUe5Params(raw: unknown): Ue5SceneParams {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_UE5_PARAMS };
  }
  const p = raw as Record<string, unknown>;
  const lutPreset: LutPresetId =
    typeof p.lutPreset === 'string' && Object.prototype.hasOwnProperty.call(LUT_PRESET_META, p.lutPreset)
      ? (p.lutPreset as LutPresetId)
      : DEFAULT_UE5_PARAMS.lutPreset;

  return {
    hwrtEnabled: typeof p.hwrtEnabled === 'boolean' ? p.hwrtEnabled : DEFAULT_UE5_PARAMS.hwrtEnabled,
    hwrtRayCount: pickAllowed(p.hwrtRayCount, [16, 32, 64] as const, DEFAULT_UE5_PARAMS.hwrtRayCount),
    vsmMaxPages: pickAllowed(p.vsmMaxPages, [1024, 2048, 4096] as const, DEFAULT_UE5_PARAMS.vsmMaxPages),
    screenPercentage: clampFinite(p.screenPercentage, DEFAULT_UE5_PARAMS.screenPercentage, 55, 100),
    volumetricGridSize: pickAllowed(p.volumetricGridSize, [8, 16] as const, DEFAULT_UE5_PARAMS.volumetricGridSize),
    volumetricHistoryWeight: clampFinite(p.volumetricHistoryWeight, DEFAULT_UE5_PARAMS.volumetricHistoryWeight, 0.65, 0.92),
    rayTracingCullingRadius: clampFinite(p.rayTracingCullingRadius, DEFAULT_UE5_PARAMS.rayTracingCullingRadius, 5000, 30000),

    directionalLux: clampFinite(p.directionalLux, DEFAULT_UE5_PARAMS.directionalLux, 0.4, 4.0),
    fogDensity: clampFinite(p.fogDensity, DEFAULT_UE5_PARAMS.fogDensity, 0.015, 0.09),
    volumetricScattering: clampFinite(p.volumetricScattering, DEFAULT_UE5_PARAMS.volumetricScattering, 0.2, 1.8),
    ev100Locked: typeof p.ev100Locked === 'boolean' ? p.ev100Locked : DEFAULT_UE5_PARAMS.ev100Locked,
    ev100Value: clampFinite(p.ev100Value, DEFAULT_UE5_PARAMS.ev100Value, -1.5, 3.0),
    lutPreset,

    mossCoverage: clampFinite(p.mossCoverage, DEFAULT_UE5_PARAMS.mossCoverage, 0, 1),
    puddleCoverage: clampFinite(p.puddleCoverage, DEFAULT_UE5_PARAMS.puddleCoverage, 0, 1),
    heightContrast: clampFinite(p.heightContrast, DEFAULT_UE5_PARAMS.heightContrast, 1.0, 6.0),
    porosityDarken: clampFinite(p.porosityDarken, DEFAULT_UE5_PARAMS.porosityDarken, 0.35, 0.85),
    rainRipples: clampFinite(p.rainRipples, DEFAULT_UE5_PARAMS.rainRipples, 0, 1),

    cameraLagSpeed: clampFinite(p.cameraLagSpeed, DEFAULT_UE5_PARAMS.cameraLagSpeed, 3, 22),
    cameraRotationLag: clampFinite(p.cameraRotationLag, DEFAULT_UE5_PARAMS.cameraRotationLag, 4, 24),
    shoulderSide: pickAllowed(p.shoulderSide, ['right', 'left'] as const, DEFAULT_UE5_PARAMS.shoulderSide),
    flashlightEnabled:
      typeof p.flashlightEnabled === 'boolean' ? p.flashlightEnabled : DEFAULT_UE5_PARAMS.flashlightEnabled,
    flashlightConeAngle: clampFinite(p.flashlightConeAngle, DEFAULT_UE5_PARAMS.flashlightConeAngle, 18, 44),
    flashlightVolumetricIntensity: clampFinite(
      p.flashlightVolumetricIntensity,
      DEFAULT_UE5_PARAMS.flashlightVolumetricIntensity,
      1.0,
      9.0
    ),
    flashlightSwayLag: clampFinite(p.flashlightSwayLag, DEFAULT_UE5_PARAMS.flashlightSwayLag, 4, 20),
  };
}

export function sanitizeChecklistState(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, boolean> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof val === 'boolean') {
      result[key] = val;
    }
  }
  return result;
}

export function loadSavedParams(): Ue5SceneParams {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_UE5_PARAMS };
    }
    const raw = window.localStorage.getItem(PARAMS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UE5_PARAMS };
    return sanitizeUe5Params(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_UE5_PARAMS };
  }
}

export function saveParams(params: Ue5SceneParams): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PARAMS_STORAGE_KEY, JSON.stringify(params));
    }
  } catch {
    // ignore quota errors
  }
}

export function loadChecklistState(): Record<string, boolean> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    return raw ? sanitizeChecklistState(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function saveChecklistState(state: Record<string, boolean>): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore quota errors
  }
}
