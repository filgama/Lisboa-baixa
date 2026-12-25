import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Flashlight } from 'lucide-react';
import type { Ue5SceneParams } from '../../ue5/types';
import {
  generateCharacterHeaderCpp,
  generateCharacterSourceCpp,
} from '../../ue5/ue5Calculations';
import { CodeBlock } from './CodeBlock';

interface CameraCppModuleProps {
  params: Ue5SceneParams;
  onUpdate: (patch: Partial<Ue5SceneParams>) => void;
}

export const CameraCppModule: React.FC<CameraCppModuleProps> = ({ params, onUpdate }) => {
  const [codeTab, setCodeTab] = useState<'header' | 'source'>('header');

  const headerCode = useMemo(() => generateCharacterHeaderCpp(params), [params]);
  const sourceCode = useMemo(() => generateCharacterSourceCpp(params), [params]);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#d99b38]">
          Pilar 04 · C++ Completo Exposto a Blueprint (UE 5.5)
        </p>
        <h1 className="font-display font-bold text-[22px] leading-tight text-[#e6ecef]">
          Câmara Over-The-Shoulder e Lanterna Volumétrica
        </h1>
        <p className="text-[14px] leading-relaxed text-[#9ca8b1]">
          Implementação C++ com <span className="font-mono-tech text-[#e6ecef]">USpringArmComponent</span>{' '}
          (camera lag de translação e rotação + troca de ombro) e{' '}
          <span className="font-mono-tech text-[#e6ecef]">USpotLightComponent</span> com IES Profile, feixe
          volumétrico e inércia amortecida via <span className="font-mono-tech text-[#e6ecef]">FMath::RInterpTo</span>.
        </p>
      </header>

      {/* Live Rig Tuning Controls */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-[15px] text-[#e6ecef]">
            Afinação ao Vivo (Atualiza o 3D e o Código C++)
          </h2>
          <span className="font-mono-tech text-[11px] text-[#8e9ba4]">Teclas F e Q no 3D</span>
        </div>

        {/* Instant Action Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onUpdate({ flashlightEnabled: !params.flashlightEnabled })}
            className={`py-2 px-3 rounded border text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors ${
              params.flashlightEnabled
                ? 'border-[#d99b38] bg-[#241e15] text-[#e6ecef]'
                : 'border-[#242b30] bg-[#181d21] text-[#8e9ba4]'
            }`}
          >
            <Flashlight className="w-4 h-4" />
            <span>{params.flashlightEnabled ? 'Lanterna: Ligada' : 'Lanterna: Desligada'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdate({ shoulderSide: params.shoulderSide === 'right' ? 'left' : 'right' })
            }
            className="py-2 px-3 rounded border border-[#242b30] bg-[#181d21] hover:border-[#d99b38] text-[#e6ecef] text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowLeftRight className="w-4 h-4 text-[#d99b38]" />
            <span>Ombro: {params.shoulderSide === 'right' ? 'Direito' : 'Esquerdo'}</span>
          </button>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="cam-lag" className="text-[#cbd5dc]">
                CameraLagSpeed (Peso)
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.cameraLagSpeed.toFixed(1)}
              </span>
            </div>
            <input
              id="cam-lag"
              type="range"
              min={3}
              max={22}
              step={0.5}
              value={params.cameraLagSpeed}
              onChange={(e) => onUpdate({ cameraLagSpeed: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="cam-rot-lag" className="text-[#cbd5dc]">
                CameraRotationLagSpeed
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.cameraRotationLag.toFixed(1)}
              </span>
            </div>
            <input
              id="cam-rot-lag"
              type="range"
              min={4}
              max={24}
              step={0.5}
              value={params.cameraRotationLag}
              onChange={(e) => onUpdate({ cameraRotationLag: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="flash-cone" className="text-[#cbd5dc]">
                OuterConeAngle (Lanterna)
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.flashlightConeAngle}°
              </span>
            </div>
            <input
              id="flash-cone"
              type="range"
              min={18}
              max={44}
              step={1}
              value={params.flashlightConeAngle}
              onChange={(e) => onUpdate({ flashlightConeAngle: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="flash-vol" className="text-[#cbd5dc]">
                VolumetricScatteringIntensity
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.flashlightVolumetricIntensity.toFixed(1)}
              </span>
            </div>
            <input
              id="flash-vol"
              type="range"
              min={1.0}
              max={9.0}
              step={0.2}
              value={params.flashlightVolumetricIntensity}
              onChange={(e) => onUpdate({ flashlightVolumetricIntensity: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="flash-sway" className="text-[#cbd5dc]">
                FlashlightSwayLagSpeed (FMath::RInterpTo Inércia)
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.flashlightSwayLag.toFixed(1)}
              </span>
            </div>
            <input
              id="flash-sway"
              type="range"
              min={4}
              max={20}
              step={0.5}
              value={params.flashlightSwayLag}
              onChange={(e) => onUpdate({ flashlightSwayLag: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>
        </div>
      </section>

      {/* C++ Header & Implementation Switcher */}
      <section className="border-t border-[#242b30] pt-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-[15px] text-[#e6ecef]">
            Código C++ UE 5.5 (Exposto a Blueprint + Enhanced Input)
          </h2>
          <div className="inline-flex rounded border border-[#242b30] overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => setCodeTab('header')}
              className={`px-3 py-1 font-mono-tech text-[12px] transition-colors ${
                codeTab === 'header'
                  ? 'bg-[#241e15] text-[#e6ecef]'
                  : 'bg-[#14181b] text-[#8e9ba4] hover:text-[#e6ecef]'
              }`}
            >
              .h
            </button>
            <button
              type="button"
              onClick={() => setCodeTab('source')}
              className={`px-3 py-1 font-mono-tech text-[12px] border-l border-[#242b30] transition-colors ${
                codeTab === 'source'
                  ? 'bg-[#241e15] text-[#e6ecef]'
                  : 'bg-[#14181b] text-[#8e9ba4] hover:text-[#e6ecef]'
              }`}
            >
              .cpp
            </button>
          </div>
        </div>

        {codeTab === 'header' ? (
          <CodeBlock
            filename="Source/SurvivalSlice/Public/SurvivalHorrorCharacter.h"
            language="C++ Header"
            code={headerCode}
          />
        ) : (
          <CodeBlock
            filename="Source/SurvivalSlice/Private/SurvivalHorrorCharacter.cpp"
            language="C++ Source"
            code={sourceCode}
          />
        )}

        <div className="p-3.5 rounded border border-[#242b30] bg-[#181d21] text-[12px] text-[#9ca8b1] space-y-1.5">
          <div className="font-semibold text-[#e6ecef]">Integração no Blueprint derivado (BP_SurvivalCharacter)</div>
          <p className="leading-relaxed">
            1. Cria um Blueprint filho de <span className="font-mono-tech text-[#e6ecef]">ASurvivalHorrorCharacter</span> e
            adiciona um socket <span className="font-mono-tech text-[#e6ecef]">hand_l_flashlight_socket</span> ao esqueleto.
          </p>
          <p className="leading-relaxed">
            2. Atribui um ficheiro <span className="font-mono-tech text-[#e6ecef]">.ies</span> de lanterna LED tática em{' '}
            <span className="font-mono-tech text-[#e6ecef]">FlashlightIESProfile</span> e liga os Input Actions{' '}
            <span className="font-mono-tech text-[#e6ecef]">IA_ToggleFlashlight (F)</span> e{' '}
            <span className="font-mono-tech text-[#e6ecef]">IA_SwapShoulder (Q)</span> no Mapping Context.
          </p>
        </div>
      </section>
    </div>
  );
};
