import React from 'react';
import { Eye } from 'lucide-react';
import type { Ue5SceneParams } from '../../../ue5/types';
import { MVP_SCOPE_CUTS, MVP_ZONES, type MvpZoneSpec } from '../../../ue5/gddLogic';

const PHASE_COLOR: Record<string, string> = {
  refuge: '#4e7a52',
  stealth: '#568599',
  puzzle: '#d99b38',
  climax: '#c2544a',
  escape: '#b87240',
};

export interface MvpFloorplanTabProps {
  activeZone: MvpZoneSpec;
  onSelectZone: (zoneId: string) => void;
  appliedSceneLabel: string | null;
  onApplyScene: (patch: Partial<Ue5SceneParams>, label: string) => void;
}

export const MvpFloorplanTab: React.FC<MvpFloorplanTabProps> = ({
  activeZone,
  onSelectZone,
  appliedSceneLabel,
  onApplyScene,
}) => {
  return (
    <div className="space-y-6">
      {/* Interactive SVG Architectural Floorplan — Ala B Hospital São Lázaro */}
      <section className="bg-[#14181b] border border-[#242b30] rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-[15px] font-semibold text-[#e6ecef]">
            03. Escopo MVP (10 Minutos) · Planta da Ala B — Hospital São Lázaro
          </h2>
          <span className="text-[11px] font-mono tabular-nums text-[#8e9ba4]">
            1 edifício · 5 zonas em loop fechado RE
          </span>
        </div>

        {/* Interactive Blueprint SVG */}
        <div className="bg-[#0d1012] border border-[#22292f] rounded-md p-2 overflow-x-auto">
          <svg
            viewBox="0 0 600 318"
            className="w-full min-w-[460px] h-auto select-none"
            role="img"
            aria-label="Planta arquitetónica interativa da demo de 10 minutos no Hospital São Lázaro"
          >
            <defs>
              <pattern id="gdd-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#171d21" strokeWidth="1" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="600" height="318" fill="url(#gdd-grid)" />

            {/* Connection paths between rooms (Resident Evil Loop) */}
            <path
              d="M 152 214 L 162 214 L 162 155 L 172 155"
              fill="none"
              stroke="#568599"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
            <path d="M 288 198 L 288 222" fill="none" stroke="#d99b38" strokeWidth="2.5" />
            <path d="M 402 155 L 422 155" fill="none" stroke="#c2544a" strokeWidth="2.5" />
            <path
              d="M 488 100 L 488 57 L 402 57"
              fill="none"
              stroke="#b87240"
              strokeWidth="2.5"
            />
            <path
              d="M 172 57 L 86 57 L 86 174"
              fill="none"
              stroke="#4e7a52"
              strokeWidth="2.5"
              strokeDasharray="5 3"
            />

            {/* Clickable Room Rectangles */}
            {MVP_ZONES.map((zone) => {
              const selected = zone.id === activeZone.id;
              const strokeCol = selected ? '#d99b38' : PHASE_COLOR[zone.phaseType];
              return (
                <g
                  key={zone.id}
                  onClick={() => onSelectZone(zone.id)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${zone.code} ${zone.name} (${zone.timeWindow})`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectZone(zone.id);
                    }
                  }}
                >
                  <rect
                    x={zone.mapRect.x}
                    y={zone.mapRect.y}
                    width={zone.mapRect.w}
                    height={zone.mapRect.h}
                    rx="4"
                    fill={selected ? '#1e262b' : '#13181c'}
                    stroke={strokeCol}
                    strokeWidth={selected ? 2.2 : 1.2}
                  />
                  <text
                    x={zone.mapRect.x + 10}
                    y={zone.mapRect.y + 18}
                    fill={selected ? '#f4ce85' : '#8e9ba4'}
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {zone.code} · {zone.timeWindow}
                  </text>
                  <text
                    x={zone.mapRect.x + 10}
                    y={zone.mapRect.y + 37}
                    fill="#e6ecef"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {zone.name.split('(')[0].trim()}
                  </text>
                  <text
                    x={zone.mapRect.x + 10}
                    y={zone.mapRect.y + zone.mapRect.h - 10}
                    fill={PHASE_COLOR[zone.phaseType]}
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    Tensão {zone.tensionPeak}%
                  </text>
                </g>
              );
            })}

            <text x="20" y="45" fill="#6eb87c" fontSize="9" fontFamily="monospace">
              ATALHO → REGRESSO
            </text>
          </svg>
        </div>

        {/* 10-Minute Pacing Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8e9ba4]">
            <span>00:00 Início (Triagem)</span>
            <span>05:30 Energia Restaurada</span>
            <span>10:00 Corte Final</span>
          </div>
          <div className="flex h-3 w-full rounded overflow-hidden border border-[#242b30] bg-[#0e1113]">
            {MVP_ZONES.map((zone) => {
              const selected = zone.id === activeZone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  title={`${zone.name} (${zone.timeWindow})`}
                  aria-label={`Selecionar zona ${zone.name}`}
                  onClick={() => onSelectZone(zone.id)}
                  style={{
                    width: `${(zone.durationMin / 10) * 100}%`,
                    backgroundColor: PHASE_COLOR[zone.phaseType],
                    opacity: selected ? 1 : 0.48,
                  }}
                  className="h-full border-r border-[#0e1113] transition-opacity hover:opacity-90"
                />
              );
            })}
          </div>
        </div>

        {/* Active Zone Detail Card */}
        <div className="bg-[#101417] border border-[#242b30] rounded p-3.5 space-y-3 text-[12.5px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20272c] pb-2.5">
            <div>
              <div className="text-[11px] font-mono tabular-nums text-[#d99b38]">
                {activeZone.code} · {activeZone.timeWindow} · {activeZone.phaseLabel}
              </div>
              <h3 className="text-[14.5px] font-semibold text-[#e6ecef] mt-0.5">
                {activeZone.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onApplyScene(activeZone.scenePatch, activeZone.name)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#181d21] border border-[#2d373f] hover:border-[#d99b38] text-[11.5px] font-medium text-[#e6ecef] whitespace-nowrap transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>
                {appliedSceneLabel === activeZone.name
                  ? 'Luz Aplicada no 3D'
                  : 'Pré-visualizar Luz no 3D'}
              </span>
            </button>
          </div>

          <p className="text-[#c5d0d8] leading-relaxed">{activeZone.emotionalBeat}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <div className="text-[11px] font-mono text-[#c2544a] mb-0.5">Ameaças</div>
              <p className="text-[#b8c4cc] leading-relaxed">{activeZone.enemies}</p>
            </div>
            <div>
              <div className="text-[11px] font-mono text-[#d99b38] mb-0.5">
                Puzzle Ambiental / Fluxo
              </div>
              <p className="text-[#b8c4cc] leading-relaxed">{activeZone.environmentalPuzzle}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#20272c]">
            <div>
              <div className="text-[11px] font-mono text-[#6eb87c] mb-0.5">
                Orçamento Exato de Loot
              </div>
              <div className="text-[#d6e0e6] leading-relaxed">
                {activeZone.lootBudget.join(' · ')}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-mono text-[#76a5b8] mb-0.5">
                Assinatura Sonora 3D
              </div>
              <p className="text-[#b8c4cc] leading-relaxed">{activeZone.audioSignature}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Realistic Production Cut-List */}
      <section className="bg-[#14181b] border border-[#242b30] rounded-lg p-4 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[15px] font-semibold text-[#e6ecef]">
            Disciplina de Escopo (Como Entregar Qualidade AAA em 10 Minutos)
          </h2>
          <span className="text-[11px] font-mono text-[#8e9ba4]">Incluído vs. Cortado</span>
        </div>

        <div className="divide-y divide-[#20272c]">
          {MVP_SCOPE_CUTS.map((cut) => (
            <div key={cut.area} className="py-3 space-y-1.5 text-[12.5px]">
              <div className="font-semibold text-[#e6ecef]">{cut.area}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[11px] font-mono text-[#6eb87c]">Incluído: </span>
                  <span className="text-[#c5d0d8]">{cut.includedInMvp}</span>
                </div>
                <div>
                  <span className="text-[11px] font-mono text-[#c2544a]">Cortado: </span>
                  <span className="text-[#96a3ac]">{cut.cutFromMvp}</span>
                </div>
              </div>
              <div className="text-[11.5px] text-[#83919b]">{cut.rationale}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
