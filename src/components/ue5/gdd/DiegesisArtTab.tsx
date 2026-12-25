import React from 'react';
import { Eye, Maximize2, Volume2 } from 'lucide-react';
import type { Ue5SceneParams } from '../../../ue5/types';
import {
  DIEGETIC_HUD_RULES,
  type DiegeticAudioCueId,
  type DiegeticChannel,
  type DiegeticCueSpec,
} from '../../../ue5/gddLogic';

export interface DiegesisArtTabProps {
  channelFilter: 'all' | DiegeticChannel;
  onSelectChannel: (channel: 'all' | DiegeticChannel) => void;
  audioPan: -1 | 0 | 1;
  onSelectAudioPan: (pan: -1 | 0 | 1) => void;
  filteredCues: DiegeticCueSpec[];
  activeAudioId: string | null;
  appliedSceneLabel: string | null;
  onPlayCue: (cueId: DiegeticAudioCueId) => void;
  onApplyScene: (patch: Partial<Ue5SceneParams>, label: string) => void;
  onOpenSheetLightbox: () => void;
}

export const DiegesisArtTab: React.FC<DiegesisArtTabProps> = ({
  channelFilter,
  onSelectChannel,
  audioPan,
  onSelectAudioPan,
  filteredCues,
  activeAudioId,
  appliedSceneLabel,
  onPlayCue,
  onApplyScene,
  onOpenSheetLightbox,
}) => {
  return (
    <div className="space-y-6">
      {/* Official Protagonist Production Model Turnaround Sheet */}
      <section className="bg-[#14181b] border border-[#242b30] rounded-lg p-4 space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-[#e6ecef]">
              Modelo de Produção · Protagonista (Tomás)
            </h2>
            <p className="text-[12px] text-[#8e9ba4] mt-0.5">
              Folha oficial em 4 vistas aplicada ao modelo 3D interativo no viewport à esquerda (usa
              «Inspecionar 360°» na barra do sandbox).
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSheetLightbox}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#181d21] border border-[#2b343b] hover:border-[#d99b38] text-[11.5px] font-medium text-[#e6ecef] whitespace-nowrap transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#d99b38]" />
            <span>Ampliar Ficha</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenSheetLightbox}
          className="group relative block w-full overflow-hidden rounded border border-[#262e35] bg-[#0e1113] focus:outline-none focus:border-[#d99b38]"
          aria-label="Ampliar ficha de produção do protagonista Tomás em quatro vistas"
        >
          <img
            src="./assets/aistudio/C00FA201-EC06-4FF6-BC73-9A6D17A21737_8937d9ed.jpeg"
            alt="Ficha de produção da personagem principal Tomás em quatro vistas: Frente, Perfil Esquerdo, Perfil Direito e Costas"
            referrerPolicy="no-referrer"
            className="w-full h-auto block object-cover transition-transform duration-300 group-hover:scale-[1.01]"
          />
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px] pt-1">
          <div>
            <span className="font-mono text-[11px] text-[#d99b38]">Silhueta e Vestuário: </span>
            <span className="text-[#b8c4cc]">
              Jaqueta de ganga índigo aberta e suja de lama sobre Henley escuro, calças desgastadas,
              faixas de pano nos punhos e botas de trabalho.
            </span>
          </div>
          <div>
            <span className="font-mono text-[11px] text-[#76a5b8]">Equipamento Diegético: </span>
            <span className="text-[#b8c4cc]">
              Mochila de lona oliva com colchonete enrolado no topo, 6 cartuchos em latão, bainha
              lateral, lanterna tática no ombro direito e coldre de coxa em pele.
            </span>
          </div>
        </div>
      </section>

      {/* Channel Filter & 3D Panning Control */}
      <section className="bg-[#14181b] border border-[#242b30] rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-[#e6ecef]">
              02. Comunicação de Perigo Sem HUD (Arte, Som 3D e Desgaste)
            </h2>
            <p className="text-[12px] text-[#8e9ba4] mt-0.5">
              Testa pistas sonoras binaurais reais e aplica estados de luz diretamente no corredor
              3D à esquerda.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#20272c]">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'lighting', label: 'Iluminação' },
                { id: 'audio', label: 'Som 3D' },
                { id: 'decay', label: 'Desgaste' },
              ] as const
            ).map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSelectChannel(ch.id)}
                className={`px-2.5 py-1 text-[11.5px] font-medium rounded whitespace-nowrap transition-colors ${
                  channelFilter === ch.id
                    ? 'bg-[#222a30] text-[#e6ecef] border border-[#3d4a54]'
                    : 'text-[#8e9ba4] hover:text-[#e6ecef] border border-transparent'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#8e9ba4]">
            <span>Panorâmica 3D:</span>
            {(
              [
                { val: -1, label: 'Esq.' },
                { val: 0, label: 'Centro' },
                { val: 1, label: 'Dir.' },
              ] as const
            ).map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onSelectAudioPan(p.val)}
                className={`px-2 py-1 rounded border text-[11px] whitespace-nowrap transition-colors ${
                  audioPan === p.val
                    ? 'bg-[#262015] border-[#d99b38] text-[#f2ca80]'
                    : 'bg-[#101417] border-[#242b30] text-[#8e9ba4] hover:text-[#e6ecef]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Diegetic Cues List */}
        <div className="space-y-3">
          {filteredCues.map((cue) => {
            const channelLabel =
              cue.channel === 'lighting'
                ? 'Iluminação'
                : cue.channel === 'audio'
                  ? 'Som 3D'
                  : 'Desgaste Ambiental';
            const isPlaying = cue.audioCueId && activeAudioId === cue.audioCueId;
            const isApplied = cue.scenePresetLabel && appliedSceneLabel === cue.scenePresetLabel;
            return (
              <article
                key={cue.id}
                className="p-3.5 rounded bg-[#101417] border border-[#22292f] space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-[#8e9ba4]">
                      {channelLabel} · Substitui {cue.replacesHud}
                    </div>
                    <h3 className="text-[13.5px] font-semibold text-[#e6ecef] mt-0.5">
                      {cue.title}
                    </h3>
                  </div>

                  {cue.audioCueId && (
                    <button
                      type="button"
                      onClick={() => onPlayCue(cue.audioCueId!)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                        isPlaying
                          ? 'bg-[#2a2214] border-[#d99b38] text-[#f4ce85]'
                          : 'bg-[#181d21] border-[#2b343b] hover:border-[#d99b38] text-[#e6ecef]'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{isPlaying ? 'A reproduzir…' : 'Ouvir Pista 3D'}</span>
                    </button>
                  )}

                  {cue.scenePatch && cue.scenePresetLabel && (
                    <button
                      type="button"
                      onClick={() => onApplyScene(cue.scenePatch!, cue.scenePresetLabel!)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                        isApplied
                          ? 'bg-[#1c2b1f] border-[#4e7a52] text-[#a5dba9]'
                          : 'bg-[#181d21] border-[#2b343b] hover:border-[#d99b38] text-[#e6ecef]'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isApplied ? 'Aplicado na Cena 3D' : cue.scenePresetLabel}</span>
                    </button>
                  )}
                </div>

                <p className="text-[12.5px] text-[#a9b5bd] leading-relaxed">{cue.signalInWorld}</p>
                <p className="text-[12px] text-[#d6e0e6]">
                  <span className="font-mono text-[#d99b38]">Leitura do jogador:</span>{' '}
                  {cue.playerRead}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Minimalist / Diegetic HUD Rules Table */}
      <section className="bg-[#14181b] border border-[#242b30] rounded-lg p-4 space-y-3">
        <h2 className="font-display text-[15px] font-semibold text-[#e6ecef]">
          Contrato de HUD Minimalista (Zero Poluição Visual)
        </h2>
        <div className="divide-y divide-[#20272c]">
          {DIEGETIC_HUD_RULES.map((rule) => (
            <div
              key={rule.traditional}
              className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 text-[12.5px]"
            >
              <div className="sm:col-span-4 font-medium text-[#8e9ba4] line-through decoration-[#6e403c]">
                {rule.traditional}
              </div>
              <div className="sm:col-span-8 text-[#d6e0e6] leading-relaxed">{rule.diegetic}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
