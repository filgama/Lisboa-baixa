import React from 'react';
import { Lock, Unlock } from 'lucide-react';
import type { LutPresetId, Ue5SceneParams } from '../../ue5/types';
import { LUT_PRESET_META } from '../../ue5/ue5Calculations';

interface LightingModuleProps {
  params: Ue5SceneParams;
  onUpdate: (patch: Partial<Ue5SceneParams>) => void;
}

export const LightingModule: React.FC<LightingModuleProps> = ({ params, onUpdate }) => {
  const lutEntries = Object.entries(LUT_PRESET_META) as Array<
    [LutPresetId, (typeof LUT_PRESET_META)[LutPresetId]]
  >;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#d99b38]">
          Pilar 02 · Atmosfera TLOU × Resident Evil
        </p>
        <h1 className="font-display font-bold text-[22px] leading-tight text-[#e6ecef]">
          Iluminação, Nevoeiro Volumétrico e Auto-Exposure Bloqueado
        </h1>
        <p className="text-[14px] leading-relaxed text-[#9ca8b1]">
          Controla em tempo real o <span className="font-mono-tech text-[#e6ecef]">Directional Light</span>,{' '}
          <span className="font-mono-tech text-[#e6ecef]">Exponential Height Fog</span> e o bloqueio de{' '}
          <span className="font-mono-tech text-[#e6ecef]">EV100</span> no Post-Process Volume, vendo o impacto
          imediato na cena 3D ao lado.
        </p>
      </header>

      {/* Live Atmosphere Sliders */}
      <section className="space-y-5">
        <h2 className="font-display font-semibold text-[15px] text-[#e6ecef]">
          Controlo em Tempo Real (Sincronizado com o Viewport 3D)
        </h2>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-[13px]">
              <label htmlFor="dir-lux" className="text-[#cbd5dc]">
                Directional Light · Intensidade (Lux Nublado / Luar)
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.directionalLux.toFixed(2)} lux
              </span>
            </div>
            <input
              id="dir-lux"
              type="range"
              min={0.4}
              max={3.8}
              step={0.05}
              value={params.directionalLux}
              onChange={(e) => onUpdate({ directionalLux: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[13px]">
              <label htmlFor="fog-density" className="text-[#cbd5dc]">
                Exponential Height Fog · Fog Density
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.fogDensity.toFixed(3)}
              </span>
            </div>
            <input
              id="fog-density"
              type="range"
              min={0.015}
              max={0.09}
              step={0.002}
              value={params.fogDensity}
              onChange={(e) => onUpdate({ fogDensity: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[13px]">
              <label htmlFor="vol-scatter" className="text-[#cbd5dc]">
                Volumetric Fog · Scattering Distribution / Intensity
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.volumetricScattering.toFixed(2)}×
              </span>
            </div>
            <input
              id="vol-scatter"
              type="range"
              min={0.25}
              max={1.8}
              step={0.05}
              value={params.volumetricScattering}
              onChange={(e) => onUpdate({ volumetricScattering: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          {/* EV100 Auto-Exposure Lock */}
          <div className="p-3.5 rounded border border-[#242b30] bg-[#181d21] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[13px] font-semibold text-[#e6ecef]">
                  Post-Process Volume · Bloqueio Auto-Exposure (EV100)
                </div>
                <p className="text-[12px] text-[#8e9ba4]">
                  {params.ev100Locked
                    ? 'Bloqueado (Manual · Min = Max EV100): mantém o terror em corredores escuros.'
                    : 'Desbloqueado: o olho virtual clareia as sombras ao desligares a lanterna.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpdate({ ev100Locked: !params.ev100Locked })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-[12px] font-mono-tech shrink-0 transition-colors ${
                  params.ev100Locked
                    ? 'border-[#4f8a5b] bg-[#17241a] text-[#e6ecef]'
                    : 'border-[#c95149] bg-[#2a1717] text-[#e6ecef]'
                }`}
              >
                {params.ev100Locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>{params.ev100Locked ? 'Bloqueado' : 'Auto Drift'}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[12px]">
                <label htmlFor="ev100-val" className="text-[#cbd5dc]">
                  Min / Max EV100 (Valores maiores = mais escuro)
                </label>
                <span className="font-mono-tech text-[#d99b38] tabular-nums">
                  EV {params.ev100Value >= 0 ? '+' : ''}
                  {params.ev100Value.toFixed(2)}
                </span>
              </div>
              <input
                id="ev100-val"
                type="range"
                min={-1.0}
                max={2.4}
                step={0.05}
                value={params.ev100Value}
                onChange={(e) => onUpdate({ ev100Value: Number(e.target.value) })}
                className="ue-slider"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Cinematic LUT Selector */}
      <section className="border-t border-[#242b30] pt-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-[15px] text-[#e6ecef]">
            LUT Cinematográfica (Color Grading · ACES Filmic)
          </h2>
          <span className="font-mono-tech text-[11px] text-[#8e9ba4]">256×16 Strip LUT</span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {lutEntries.map(([id, lut]) => {
            const active = params.lutPreset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onUpdate({ lutPreset: id })}
                className={`w-full text-left p-3 rounded border transition-colors flex items-center justify-between gap-3 ${
                  active
                    ? 'border-[#d99b38] bg-[#211d16]'
                    : 'border-[#242b30] bg-[#181d21] hover:border-[#39444c]'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-[13px] font-semibold text-[#e6ecef]">{lut.name}</div>
                  <div className="text-[12px] text-[#8e9ba4]">{lut.subtitle}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className="w-4 h-4 rounded-[2px] border border-[#2f383f]"
                    style={{ backgroundColor: lut.fogHex }}
                    title="Cor do Nevoeiro"
                  />
                  <span
                    className="w-4 h-4 rounded-[2px] border border-[#2f383f]"
                    style={{ backgroundColor: lut.moonHex }}
                    title="Luz Direcional"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Technical Step-by-Step UE 5.5 Actor Reference */}
      <section className="border-t border-[#242b30] pt-6 space-y-4">
        <h2 className="font-display font-semibold text-[15px] text-[#e6ecef]">
          Receita Exata de Atores no UE 5.5 Outliner
        </h2>

        <div className="divide-y divide-[#1f252a] border-y border-[#242b30] text-[13px]">
          <div className="py-3 space-y-1">
            <div className="font-semibold text-[#e6ecef]">1. Directional Light (Movable)</div>
            <p className="font-mono-tech text-[12px] text-[#d99b38]">
              Intensity: 1.2–2.5 lux · Temperature: 7200K · Source Angle: 2.2° · Atmosphere Sun Light: On
            </p>
            <p className="text-[#9ca8b1] text-[12px] leading-relaxed">
              Usa ângulo rasante (~28° de elevação) para criar sombras longas pelas vigas partidas do teto.
              Ativa <span className="font-mono-tech text-[#e6ecef]">Cast Volumetric Shadow</span> para rasgar o nevoeiro.
            </p>
          </div>

          <div className="py-3 space-y-1">
            <div className="font-semibold text-[#e6ecef]">2. Sky Atmosphere + SkyLight (Real Time Capture)</div>
            <p className="font-mono-tech text-[12px] text-[#d99b38]">
              Mie Scattering Scale: 0.018 · Mie Anisotropy: 0.85 · SkyLight Intensity: 0.35
            </p>
            <p className="text-[#9ca8b1] text-[12px] leading-relaxed">
              Aumentar o Mie Scattering cria a humidade pesada de tempestade sem lavar os pretos. Mantém o
              SkyLight baixo para a lanterna ditar o foco visual.
            </p>
          </div>

          <div className="py-3 space-y-1">
            <div className="font-semibold text-[#e6ecef]">3. Exponential Height Fog (Volumetric Fog = True)</div>
            <p className="font-mono-tech text-[12px] text-[#d99b38]">
              Fog Density: 0.04 · Scattering Distribution: 0.65 · Extinction Scale: 1.4 · View Distance: 6500 cm
            </p>
            <p className="text-[#9ca8b1] text-[12px] leading-relaxed">
              Define <span className="font-mono-tech text-[#e6ecef]">r.VolumetricFog.HistoryWeight=0.75</span>{' '}
              para eliminar o rasto fantasma (ghosting) quando o jogador gira rapidamente a lanterna.
            </p>
          </div>

          <div className="py-3 space-y-1">
            <div className="font-semibold text-[#e6ecef]">4. Post-Process Volume (Infinite Extent Unbound)</div>
            <p className="font-mono-tech text-[12px] text-[#d99b38]">
              Metering Mode: Manual · Min EV100 = Max EV100 = 0.65 · Color Grading LUT Intensity: 0.85
            </p>
            <p className="text-[#9ca8b1] text-[12px] leading-relaxed">
              Adiciona <span className="font-mono-tech text-[#e6ecef]">Vignette: 0.45</span>,{' '}
              <span className="font-mono-tech text-[#e6ecef]">Bloom Convolution / Standard 0.35</span> e{' '}
              <span className="font-mono-tech text-[#e6ecef]">Slope: 0.88 / Toe: 0.58</span> para negros densos estilo Resident Evil.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
