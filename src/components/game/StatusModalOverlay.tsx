import React, { useState } from 'react';
import type { GameHudSnapshot } from '../../game/gameRules';
import type { LevelId } from '../../game/levels/types';
import victoryArt from '../../assets/images/victory_lisboa_art_1797194964495.jpg';
import defeatArt from '../../assets/images/defeat_terreiro_art_1797194964181.jpg';
import { ControlsTable, OptionsPanel } from './OptionsPanel';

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
const lapide = { fontFamily: "'Marcellus', 'Times New Roman', serif" };

/** Pausa, fim e derrota: uma coluna, um botão principal, o resto em texto */
export const StatusModalOverlay: React.FC<StatusModalOverlayProps> = ({ hud, level, onResume, onRestart, onReturnTitle, onStoryOption, softFlash }) => {
  const [tab, setTab] = useState<'opcoes' | 'comandos' | null>(null);
  if (hud.phase !== 'paused' && hud.phase !== 'victory' && hud.phase !== 'gameover') return null;
  const won = hud.phase === 'victory', lost = hud.phase === 'gameover', paused = hud.phase === 'paused', preia = level === 'preia';
  const title = won ? (preia ? 'Preia-mar, 04:17' : 'A insulina chegou a tempo') : lost ? (preia ? 'A maré não esperou' : level === 'baixa' ? 'A Baixa ficou às escuras' : 'O hospital venceu') : 'Pausa';
  const text = won
    ? preia ? 'Os relógios marcavam todos a mesma noite. A válvula tem outro final.' : level === 'baixa' ? 'Atravessaste a Baixa e largaste do Cais das Colunas com a insulina para a Sofia.' : 'Regressaste ao refúgio com a insulina para a Sofia.'
    : lost ? (preia ? 'Recomeças no início desta parte.' : `Caíste em: ${hud.mission.title}.`) : hud.mission.title;
  const link = 'py-2.5 text-left text-[17px] text-[#d3dcde] hover:text-white cursor-pointer';
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-30 bg-[#04080a]/80 overflow-y-auto">
      <div className="min-h-full flex flex-col sm:flex-row sm:items-center gap-8 sm:gap-20 px-6 py-8 sm:px-14">
        <div className="w-full max-w-[380px]">
          {level === 'baixa' && !paused && <img src={won ? victoryArt : defeatArt} alt="" className="w-full h-36 object-cover mb-5" />}
          <h2 style={lapide} className="text-[clamp(34px,5vw,54px)] leading-[1.05] text-[#f3efe4] text-balance">{title}</h2>
          <p className="mt-3 text-[16px] leading-relaxed text-[#c3ced1]">{text}</p>
          <div className="mt-7 flex flex-col items-start">
            <button type="button" data-start="true" style={lapide} onClick={(e) => { e.currentTarget.blur(); (paused ? onResume : onRestart)(); }} className="mb-3 px-9 py-3 rounded-sm bg-[#f0dfb8] hover:bg-white text-[#0c1113] text-[18px] cursor-pointer whitespace-nowrap">
              {paused ? 'Continuar' : won ? 'Jogar outra vez' : 'Tentar outra vez'}
            </button>
            {paused && <button type="button" className={link} aria-expanded={tab === 'opcoes'} onClick={() => setTab(tab === 'opcoes' ? null : 'opcoes')}>Opções</button>}
            {paused && <button type="button" className={link} aria-expanded={tab === 'comandos'} onClick={() => setTab(tab === 'comandos' ? null : 'comandos')}>Comandos</button>}
            {paused && <button type="button" className={link} onClick={(e) => { e.currentTarget.blur(); onRestart(); }}>{preia ? 'Recomeçar esta parte' : 'Recomeçar'}</button>}
            <button type="button" className={link} onClick={(e) => { e.currentTarget.blur(); onReturnTitle(); }}>Voltar ao início</button>
          </div>
        </div>
        {paused && tab && (
          <div className="w-full max-w-[480px]">
            {tab === 'opcoes' ? <OptionsPanel help={hud.story?.help} softFlash={softFlash} onStoryOption={hud.story ? onStoryOption : undefined} /> : <ControlsTable />}
          </div>
        )}
      </div>
    </div>
  );
};
