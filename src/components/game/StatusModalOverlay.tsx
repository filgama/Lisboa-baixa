import React from 'react';
import { BookOpen, Play, RotateCcw } from 'lucide-react';
import type { GameHudSnapshot } from '../../game/gameRules';
import type { LevelId } from '../../game/levels/types';
import victoryArt from '../../assets/images/victory_lisboa_art_1797194964495.jpg';
import defeatArt from '../../assets/images/defeat_terreiro_art_1797194964181.jpg';

interface StatusModalOverlayProps {
  hud: GameHudSnapshot;
  level: LevelId;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenStudio: () => void;
  onStoryOption?: (k: 'help' | 'softFlash', on: boolean) => void;
  softFlash?: boolean;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const StatusModalOverlay: React.FC<StatusModalOverlayProps> = ({
  hud,
  level,
  onResume,
  onRestart,
  onReturnTitle,
  onOpenStudio,
  onStoryOption,
  softFlash,
}) => {
  if (hud.phase !== 'paused' && hud.phase !== 'victory' && hud.phase !== 'gameover') {
    return null;
  }

  const isVictory = hud.phase === 'victory';
  const isGameOver = hud.phase === 'gameover';
  const accuracy =
    hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Missão Concluída' : isGameOver ? 'Fim de Jogo' : 'Jogo em Pausa'}
      className="fixed inset-0 z-30 bg-[#080b0d]/82 flex items-center justify-center p-6"
    >
      <div className="w-full max-w-[460px] bg-[#13181c] border border-[#2f3a42] p-6 sm:p-7 shadow-[0_18px_48px_rgba(0,0,0,0.7)] space-y-5 max-h-full overflow-y-auto">
        {level === 'baixa' && hud.phase !== 'paused' && (
          <img src={isVictory ? victoryArt : defeatArt} alt="" className="w-full h-36 object-cover" />
        )}
        <div>
          <div
            className={`font-mono-tech text-[11px] uppercase tracking-[0.2em] ${
              isVictory
                ? 'text-[#4ade80]'
                : isGameOver
                  ? 'text-[#ef4444]'
                  : 'text-[#d99b38]'
            }`}
          >
            {isVictory
              ? level === 'preia' ? 'Fim' : 'Missão cumprida'
              : isGameOver
                ? 'Fim de jogo'
                : 'Jogo parado'}
          </div>
          <h2 className="font-display font-bold text-[26px] text-[#eff4f7] mt-1">
            {isVictory
              ? level === 'preia' ? 'Preia-mar, 04:17' : 'A insulina chegou a tempo'
              : isGameOver
                ? level === 'preia' ? 'A maré não esperou' : level === 'baixa' ? 'A Baixa ficou às escuras' : 'O hospital venceu'
                : 'Pausa'}
          </h2>
          <p className="text-[14px] text-[#aebcc5] mt-1.5 leading-relaxed">
            {isVictory
              ? level === 'preia'
                ? 'Os relógios marcavam todos a mesma noite. A válvula tem outro final.'
                : level === 'baixa'
                ? 'Atravessaste a Baixa, derrotaste a Quimera e largaste do Cais das Colunas com a insulina para a Sofia.'
                : 'Regressaste ao refúgio a tempo com a caixa térmica de insulina para a Sofia.'
              : isGameOver
                ? level === 'preia' ? 'Recomeças no início desta parte.' : `Caíste na etapa ${hud.mission.stepNumber}/${hud.mission.totalSteps}: ${hud.mission.title}.`
                : level === 'preia' ? hud.mission.title : `Etapa atual (${hud.mission.stepNumber}/${hud.mission.totalSteps}): ${hud.mission.title}`}
          </p>
        </div>

        {/* 3 Tabular Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div className="bg-[#0e1215] border border-[#242e35] p-3">
            <div className="font-mono-tech text-[10px] uppercase text-[#889aa5]">Tempo</div>
            <div className="font-mono-tech font-bold text-[19px] text-[#eef3f5] mt-1 tabular-nums">
              {formatTime(hud.elapsedSec)}
            </div>
          </div>
          <div className="bg-[#0e1215] border border-[#242e35] p-3">
            <div className="font-mono-tech text-[10px] uppercase text-[#889aa5]">Abatidos</div>
            <div className="font-mono-tech font-bold text-[19px] text-[#eef3f5] mt-1 tabular-nums">
              {hud.kills}
            </div>
          </div>
          <div className="bg-[#0e1215] border border-[#242e35] p-3">
            <div className="font-mono-tech text-[10px] uppercase text-[#889aa5]">
              {isVictory ? 'Precisão' : 'Críticos'}
            </div>
            <div className="font-mono-tech font-bold text-[19px] text-[#eef3f5] mt-1 tabular-nums">
              {isVictory ? `${accuracy}%` : hud.headshots}
            </div>
          </div>
        </div>

        {/* Controls quick reference when paused */}
        {hud.phase === 'paused' && (
          <div className="bg-[#0e1215] border border-[#242e35] p-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono-tech text-[11px] text-[#a5b4be]">
            <div>
              <span className="text-[#d99b38]">WASD / Setas</span> · Andar & Rodar
            </div>
            <div>
              <span className="text-[#d99b38]">Clique / Espaço</span> · Disparar
            </div>
            <div>
              <span className="text-[#d99b38]">Shift / C</span> · Correr / Agachar
            </div>
            <div>
              <span className="text-[#d99b38]">Clique Dir.</span> · Mirar (Zoom)
            </div>
            <div>
              <span className="text-[#d99b38]">1 a 5 / V</span> · Armas / Faca
            </div>
            <div>
              <span className="text-[#d99b38]">R / E / H / F</span> · Recarregar / Ação / Curar
            </div>
          </div>
        )}

        {hud.phase === 'paused' && hud.story && onStoryOption && (
          <div className="text-[14px] text-[#d3dde3] space-y-2">
            {([['help', 'Ajudas no ecrã', hud.story.help], ['softFlash', 'Suavizar relâmpagos', !!softFlash]] as const).map(([k, t, on]) => (
              <label key={k} className="flex items-center gap-2.5 cursor-pointer w-fit">
                <input type="checkbox" checked={on} onChange={(e) => onStoryOption(k, e.target.checked)} className="w-4 h-4 accent-[#d99b38]" />
                {t}
              </label>
            ))}
            <p className="text-[#a5b4be]">F acende a lanterna e mostra as horas, T mostra só as horas. R com a arma cheia mostra o carregador.</p>
          </div>
        )}

        {/* Primary CTA + clean balanced secondary action row */}
        <div className="space-y-2.5 pt-1">
          {hud.phase === 'paused' ? (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResume();
              }}
              className="w-full px-5 py-2.5 rounded-sm bg-[#d99b38] hover:bg-[#e7aa48] text-[#0d1012] font-display font-bold text-[14px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Continuar</span>
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-full px-5 py-2.5 rounded-sm bg-[#d99b38] hover:bg-[#e7aa48] text-[#0d1012] font-display font-bold text-[14px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isVictory ? 'Jogar Novamente' : 'Tentar Novamente'}</span>
            </button>
          )}

          <div className={`grid gap-2 ${hud.phase === 'paused' ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {hud.phase === 'paused' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="px-3 py-2 rounded-sm border border-[#2f3a42] bg-[#181f24] hover:border-[#d99b38] text-[#dce5ea] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reiniciar</span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenStudio();
              }}
              className="px-3 py-2 rounded-sm border border-[#2f3a42] bg-[#181f24] hover:border-[#d99b38] text-[#dce5ea] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#d99b38]" />
              <span>GDD & UE5</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnTitle();
              }}
              className="px-3 py-2 rounded-sm border border-[#2f3a42] bg-[#181f24] hover:border-[#8c9ca6] text-[#aebcc5] text-[12px] inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap"
            >
              Ecrã Inicial
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
