import React, { useMemo } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import type { Ue5SceneParams } from '../../ue5/types';
import {
  PROJECT_SETTINGS_CHECKLIST,
  UE5_PRESETS,
  computeFrameBudgetMs,
  generateDefaultEngineIni,
} from '../../ue5/ue5Calculations';
import { CodeBlock } from './CodeBlock';

interface RenderModuleProps {
  params: Ue5SceneParams;
  onUpdate: (patch: Partial<Ue5SceneParams>) => void;
  checklist: Record<string, boolean>;
  onToggleChecklist: (id: string) => void;
}

export const RenderModule: React.FC<RenderModuleProps> = ({
  params,
  onUpdate,
  checklist,
  onToggleChecklist,
}) => {
  const budget = useMemo(() => computeFrameBudgetMs(params), [params]);
  const iniCode = useMemo(() => generateDefaultEngineIni(params), [params]);
  const completedCount = PROJECT_SETTINGS_CHECKLIST.filter((item) => checklist[item.id]).length;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#d99b38]">
          Pilar 01 · UE 5.5 · PS5 &amp; PC Médio-Alto (60 FPS)
        </p>
        <h1 className="font-display font-bold text-[22px] leading-tight text-[#e6ecef]">
          Projeto e Renderização: Nanite, Lumen HWRT e VSM
        </h1>
        <p className="text-[14px] leading-relaxed text-[#9ca8b1]">
          Configuração exata de <span className="font-mono-tech text-[#e6ecef]">Project Settings</span> e{' '}
          <span className="font-mono-tech text-[#e6ecef]">DefaultEngine.ini</span> para entregar reflexos
          Lumen com Hardware Ray Tracing e vegetação Nanite dentro do orçamento estrito de{' '}
          <span className="font-mono-tech text-[#e6ecef]">16,67 ms</span>.
        </p>
      </header>

      {/* Quick Atmosphere & Performance Presets */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-[14px] text-[#e6ecef]">
            Perfis de Referência Rápida
          </h2>
          <span className="font-mono-tech text-[11px] text-[#8e9ba4]">Sincroniza 3D + INI</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(Object.entries(UE5_PRESETS) as Array<[keyof typeof UE5_PRESETS, (typeof UE5_PRESETS)[keyof typeof UE5_PRESETS]]>).map(
            ([key, preset]) => (
              <button
                key={key}
                type="button"
                onClick={() => onUpdate(preset.patch)}
                className="text-left p-3 rounded border border-[#242b30] bg-[#181d21] hover:border-[#d99b38] transition-colors space-y-1"
              >
                <div className="text-[13px] font-semibold text-[#e6ecef]">{preset.label}</div>
                <p className="text-[12px] leading-snug text-[#8e9ba4]">{preset.description}</p>
              </button>
            )
          )}
        </div>
      </section>

      {/* Live 16.67ms GPU Frame Budget Simulator */}
      <section className="border-t border-[#242b30] pt-6 space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="font-display font-semibold text-[15px] text-[#e6ecef]">
              Orçamento de Frame GPU (Alvo 60 FPS)
            </h2>
            <p className="text-[12px] text-[#8e9ba4]">
              RTX 4070 / PS5 · 4K reconstruído via TSR · Limite 16,67 ms
            </p>
          </div>
          <div className="text-right shrink-0">
            <div
              className={`font-mono-tech font-semibold text-[20px] tabular-nums ${
                budget.withinBudget ? 'text-[#4f8a5b]' : 'text-[#c95149]'
              }`}
            >
              {budget.totalMs.toFixed(2)} ms
            </div>
            <div className="font-mono-tech text-[11px] text-[#8e9ba4] tabular-nums">
              ~{budget.estimatedFps} FPS ·{' '}
              {budget.withinBudget
                ? `+${budget.headroomMs.toFixed(2)} ms margem`
                : `${Math.abs(budget.headroomMs).toFixed(2)} ms acima`}
            </div>
          </div>
        </div>

        {/* Stacked Proportional GPU Bar */}
        <div className="space-y-1.5">
          <div className="relative h-3 w-full rounded-sm bg-[#0c0f11] border border-[#242b30] overflow-hidden flex">
            {budget.passes.map((pass) => {
              const pct = Math.min(100, (pass.ms / 22) * 100);
              return (
                <div
                  key={pass.id}
                  style={{ width: `${pct}%`, backgroundColor: pass.color }}
                  title={`${pass.label}: ${pass.ms.toFixed(2)} ms`}
                  className="h-full transition-all duration-150"
                />
              );
            })}
            {/* 16.67ms marker line */}
            <div
              style={{ left: `${(16.67 / 22) * 100}%` }}
              className="absolute top-0 bottom-0 w-[2px] bg-[#e6ecef]"
              title="Limite 16,67 ms (60 FPS)"
            />
          </div>
          <div className="flex justify-between font-mono-tech text-[10px] text-[#707e87] tabular-nums">
            <span>0 ms</span>
            <span>8 ms</span>
            <span className="text-[#e6ecef]">16,67 ms (60 FPS)</span>
            <span>22 ms</span>
          </div>
        </div>

        {/* Per-Pass Breakdown Table */}
        <div className="divide-y divide-[#1f252a] border-y border-[#242b30]">
          {budget.passes.map((pass) => (
            <div key={pass.id} className="py-2 flex items-center justify-between gap-3 text-[13px]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                  style={{ backgroundColor: pass.color }}
                />
                <div className="min-w-0">
                  <div className="text-[#e6ecef] font-medium truncate">{pass.label}</div>
                  <div className="text-[11px] text-[#7f8d96] truncate">{pass.note}</div>
                </div>
              </div>
              <span className="font-mono-tech text-[12px] text-[#cbd5dc] tabular-nums shrink-0">
                {pass.ms.toFixed(2)} ms
              </span>
            </div>
          ))}
        </div>

        {/* Interactive CVar Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="tsr-scale" className="text-[#cbd5dc]">
                TSR ScreenPercentage
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.screenPercentage}%
              </span>
            </div>
            <input
              id="tsr-scale"
              type="range"
              min={55}
              max={100}
              step={5}
              value={params.screenPercentage}
              onChange={(e) => onUpdate({ screenPercentage: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="vol-history" className="text-[#cbd5dc]">
                Volumetric HistoryWeight
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.volumetricHistoryWeight.toFixed(2)}
              </span>
            </div>
            <input
              id="vol-history"
              type="range"
              min={0.65}
              max={0.92}
              step={0.01}
              value={params.volumetricHistoryWeight}
              onChange={(e) => onUpdate({ volumetricHistoryWeight: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-[12px] text-[#cbd5dc] block">Lumen Ray Tracing Mode</span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onUpdate({ hwrtEnabled: true })}
                className={`py-1.5 px-2 text-[12px] rounded border font-mono-tech transition-colors ${
                  params.hwrtEnabled
                    ? 'border-[#d99b38] bg-[#241e15] text-[#e6ecef]'
                    : 'border-[#242b30] bg-[#181d21] text-[#8e9ba4]'
                }`}
              >
                HWRT (Ativo)
              </button>
              <button
                type="button"
                onClick={() => onUpdate({ hwrtEnabled: false })}
                className={`py-1.5 px-2 text-[12px] rounded border font-mono-tech transition-colors ${
                  !params.hwrtEnabled
                    ? 'border-[#d99b38] bg-[#241e15] text-[#e6ecef]'
                    : 'border-[#242b30] bg-[#181d21] text-[#8e9ba4]'
                }`}
              >
                Software SDF
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[12px] text-[#cbd5dc] block">Lumen RayCount / Probe</span>
            <div className="grid grid-cols-3 gap-1.5">
              {[16, 32, 64].map((rays) => (
                <button
                  key={rays}
                  type="button"
                  onClick={() => onUpdate({ hwrtRayCount: rays })}
                  className={`py-1.5 text-[12px] rounded border font-mono-tech transition-colors ${
                    params.hwrtRayCount === rays
                      ? 'border-[#d99b38] bg-[#241e15] text-[#e6ecef]'
                      : 'border-[#242b30] bg-[#181d21] text-[#8e9ba4]'
                  }`}
                >
                  {rays}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[12px] text-[#cbd5dc] block">VSM MaxPhysicalPages</span>
            <div className="grid grid-cols-3 gap-1.5">
              {[1024, 2048, 4096].map((pages) => (
                <button
                  key={pages}
                  type="button"
                  onClick={() => onUpdate({ vsmMaxPages: pages })}
                  className={`py-1.5 text-[12px] rounded border font-mono-tech transition-colors ${
                    params.vsmMaxPages === pages
                      ? 'border-[#d99b38] bg-[#241e15] text-[#e6ecef]'
                      : 'border-[#242b30] bg-[#181d21] text-[#8e9ba4]'
                  }`}
                >
                  {pages}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[12px] text-[#cbd5dc] block">Volumetric GridPixelSize</span>
            <div className="grid grid-cols-2 gap-1.5">
              {[8, 16].map((grid) => (
                <button
                  key={grid}
                  type="button"
                  onClick={() => onUpdate({ volumetricGridSize: grid })}
                  className={`py-1.5 text-[12px] rounded border font-mono-tech transition-colors ${
                    params.volumetricGridSize === grid
                      ? 'border-[#d99b38] bg-[#241e15] text-[#e6ecef]'
                      : 'border-[#242b30] bg-[#181d21] text-[#8e9ba4]'
                  }`}
                >
                  {grid} px {grid === 8 ? '(AAA)' : '(Leve)'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Project Settings Checklist */}
      <section className="border-t border-[#242b30] pt-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-[15px] text-[#e6ecef]">
            Checklist Exata de Project Settings (UE 5.5)
          </h2>
          <span className="font-mono-tech text-[12px] text-[#8e9ba4] tabular-nums">
            {completedCount}/{PROJECT_SETTINGS_CHECKLIST.length} validados
          </span>
        </div>
        <div className="divide-y divide-[#1f252a] border-y border-[#242b30]">
          {PROJECT_SETTINGS_CHECKLIST.map((item) => {
            const done = Boolean(checklist[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleChecklist(item.id)}
                className="w-full text-left py-3 flex items-start gap-3 hover:bg-[#181d21] px-2 -mx-2 rounded transition-colors"
              >
                {done ? (
                  <CheckSquare className="w-4 h-4 text-[#4f8a5b] mt-0.5 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-[#64737c] mt-0.5 shrink-0" />
                )}
                <div className="space-y-0.5 min-w-0">
                  <div className="font-mono-tech text-[11px] text-[#8e9ba4]">{item.section}</div>
                  <div className={`text-[13px] font-semibold ${done ? 'text-[#8e9ba4] line-through' : 'text-[#e6ecef]'}`}>
                    {item.setting}
                  </div>
                  <div className="font-mono-tech text-[12px] text-[#d99b38]">{item.value}</div>
                  <p className="text-[12px] text-[#8e9ba4] leading-snug">{item.rationale}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live DefaultEngine.ini Output */}
      <section className="border-t border-[#242b30] pt-6 space-y-3">
        <h2 className="font-display font-semibold text-[15px] text-[#e6ecef]">
          Config/DefaultEngine.ini Gerado em Tempo Real
        </h2>
        <p className="text-[13px] text-[#9ca8b1]">
          Copia diretamente para a pasta <span className="font-mono-tech text-[#e6ecef]">Config/</span> do
          projeto UE 5.5. Os valores refletem os ajustes acima.
        </p>
        <CodeBlock filename="Config/DefaultEngine.ini" language="INI" code={iniCode} />
      </section>
    </div>
  );
};
