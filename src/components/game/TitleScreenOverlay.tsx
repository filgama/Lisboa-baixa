import React, { useState } from 'react';
import { CHANGES, CREDITS } from '../../ue5/models/credits';
import type { LevelId } from '../../game/levels/types';
import { CHAPTERS, type StorySave } from '../../story/core';
import { ControlsTable, OptionsPanel } from './OptionsPanel';

const LEVELS: Record<LevelId, { name: string; line: string; text: string }> = {
  preia: { name: 'Preia-Mar', line: 'Lisboa, das 22:17 às 04:17', text: 'O barco larga do Cais das Colunas às quatro e quinze. A Inês está no Carmo. Pelo meio, a Baixa debaixo de água.' },
  baixa: { name: 'Baixa de Lisboa', line: 'Do Rossio ao Cais das Colunas', text: 'Lisboa está vazia há meses. Devolve a luz à Baixa, encontra a insulina e chega ao barco.' },
  hospital: { name: 'Hospital São Lázaro', line: 'A ala inundada', text: 'Restaura a energia e regressa ao refúgio com a insulina para a Sofia.' },
};
const lapide = { fontFamily: "'Marcellus', 'Times New Roman', serif" };
type Tab = 'capitulos' | 'opcoes' | 'comandos' | 'cenarios' | 'creditos';

interface TitleScreenOverlayProps {
  level: LevelId;
  onLevel: (id: LevelId) => void;
  onStart: () => void;
  story: StorySave | null;
  onChapter: (chapter: number, part?: number) => void;
  onStoryOption: (k: 'help' | 'softFlash', on: boolean) => void;
  onOpenStudio: () => void;
}

export const TitleScreenOverlay: React.FC<TitleScreenOverlayProps> = ({ level, onLevel, onStart, story, onChapter, onStoryOption, onOpenStudio }) => {
  const [tab, setTab] = useState<Tab | null>(null), L = LEVELS[level], going = level === 'preia' && !!story && story.chapter + story.part > 0;
  const tabs: Array<[Tab, string]> = [...(level === 'preia' && story && story.reached > 0 ? [['capitulos', 'Capítulos'] as [Tab, string]] : []), ['opcoes', 'Opções'], ['comandos', 'Comandos'], ['cenarios', 'Outros cenários'], ['creditos', 'Créditos']];
  const item = 'w-full py-2.5 text-left text-[16px] text-[#e4e9ea] hover:text-[#f3d08a] focus-visible:text-[#f3d08a] cursor-pointer';
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-end sm:flex-row sm:items-end sm:justify-between gap-6 px-6 py-7 sm:px-14 sm:py-12 [@media(max-height:520px)]:py-4 overflow-y-auto">
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(0deg, rgba(4,8,10,.9) 0%, rgba(4,8,10,.45) 38%, rgba(4,8,10,0) 68%)' }} />
      <div className="relative z-10 max-w-[560px]">
        <h1 style={{ ...lapide, textShadow: '0 2px 30px rgba(0,0,0,.8)' }} className="text-[min(clamp(52px,9vw,112px),20vh)] whitespace-nowrap leading-[.95] text-[#f3efe4] text-balance">{L.name}</h1>
        <p style={lapide} className="mt-3 text-[19px] sm:text-[22px] text-[#e9c27a]">{L.line}</p>
        <p className="mt-3 max-w-[44ch] text-[16px] leading-relaxed text-[#cdd6d8] [@media(max-height:520px)]:hidden">{L.text}</p>
        <button
          type="button" data-start="true" onClick={(e) => { e.currentTarget.blur(); onStart(); }}
          className="mt-6 [@media(max-height:520px)]:mt-3 px-9 py-3.5 rounded-sm bg-[#f0dfb8] hover:bg-white text-[#0c1113] text-[18px] cursor-pointer whitespace-nowrap" style={lapide}
        >
          {going ? `Continuar, ${CHAPTERS[story!.chapter].hour}` : 'Começar'}
        </button>
        <nav aria-label="Menu" className="mt-5 [@media(max-height:520px)]:mt-2 flex flex-wrap gap-x-6 gap-y-1">
          {tabs.map(([k, t]) => (
            <button key={k} type="button" aria-expanded={tab === k} onClick={() => setTab(tab === k ? null : k)} className={`py-2 text-[15px] cursor-pointer underline-offset-8 decoration-[#e9c27a] ${tab === k ? 'text-white underline' : 'text-[#c3ced1] hover:text-white'}`}>{t}</button>
          ))}
        </nav>
        {level === 'preia' && <p className="mt-2 text-[13px] text-[#9fadb2]">Contém relâmpagos e clarões. Podem suavizar-se nas opções. Joga-se melhor com auscultadores.</p>}
      </div>
      {tab && (
        <section aria-label={tabs.find(([k]) => k === tab)?.[1]} className="relative z-10 w-full sm:max-w-[440px] max-h-[58vh] overflow-y-auto bg-[#070c0e]/88 px-6 py-5">
          {tab === 'opcoes' && <OptionsPanel help={story?.help} softFlash={story?.softFlash} onStoryOption={level === 'preia' ? onStoryOption : undefined} />}
          {tab === 'comandos' && <ControlsTable />}
          {tab === 'capitulos' && story && (
            <ol className="divide-y divide-white/10">
              {CHAPTERS.slice(0, story.reached + 1).map((c, i) => (
                <li key={c.n}><button type="button" onClick={() => onChapter(i)} className={`${item} flex gap-5`}><span className="tabular-nums text-[#e9c27a]">{c.hour}</span>{c.title}</button></li>
              ))}
            </ol>
          )}
          {tab === 'cenarios' && (
            <ul className="divide-y divide-white/10">
              {(Object.keys(LEVELS) as LevelId[]).filter((id) => id !== level).map((id) => (
                <li key={id}><button type="button" onClick={() => onLevel(id)} className={item}>{LEVELS[id].name}<span className="block text-[14px] text-[#9fadb2]">{LEVELS[id].line}</span></button></li>
              ))}
              <li><a href="passeio.html" className={`${item} block`}>Passear pela Baixa<span className="block text-[14px] text-[#9fadb2]">Só a cidade, sem infetados</span></a></li>
            </ul>
          )}
          {tab === 'creditos' && (
            <ul className="space-y-1.5 text-[13px] text-[#c3ced1]">
              {CREDITS.map((c) => (
                <li key={c.url + c.use + c.title}>{c.use}: <a href={c.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{c.title}</a>, {c.author} ({c.licence})</li>
              ))}
              <li>{CHANGES}</li>
              <li><button type="button" onClick={onOpenStudio} className="underline underline-offset-2 cursor-pointer">Notas de produção</button></li>
            </ul>
          )}
        </section>
      )}
    </div>
  );
};
