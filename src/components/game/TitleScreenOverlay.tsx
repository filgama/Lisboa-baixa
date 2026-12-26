import { CHANGES, CREDITS } from '../../ue5/models/credits';
import React from 'react';
import { BookOpen, Play } from 'lucide-react';
import type { LevelId } from '../../game/levels/types';
import { CHAPTERS, type StorySave } from '../../story/core';

const LEVELS: Record<LevelId, { name: string; line: string; text: string }> = {
  preia: { name: 'História: Preia-Mar', line: 'UMA NOITE, DAS 22:17 ÀS 04:17', text: 'Tomás atravessa a Baixa debaixo de tempestade para chegar ao Carmo antes da preia-mar. Doze capítulos curtos, em lugares verdadeiros de Lisboa.' },
  baixa: { name: 'Baixa de Lisboa', line: 'DO ROSSIO AO CAIS DAS COLUNAS', text: 'Lisboa está vazia há meses. Devolve a luz à Baixa, encontra a insulina e chega ao barco no Cais das Colunas. As ruas são as verdadeiras.' },
  hospital: { name: 'Hospital São Lázaro', line: 'A ALA INUNDADA', text: 'Atravessa o hospital inundado, restaura a energia e regressa ao refúgio com a insulina para a Sofia.' },
};

interface TitleScreenOverlayProps {
  level: LevelId;
  onLevel: (id: LevelId) => void;
  onStart: () => void;
  story: StorySave | null;
  onChapter: (chapter: number, part?: number) => void;
  onStoryOption: (k: 'help' | 'softFlash', on: boolean) => void;
  onOpenStudio: () => void;
}

export const TitleScreenOverlay: React.FC<TitleScreenOverlayProps> = ({
  level,
  onLevel,
  onStart,
  story,
  onChapter,
  onStoryOption,
  onOpenStudio,
}) => {
  const going = level === 'preia' && !!story && story.chapter + story.part > 0;
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10 [@media(max-height:520px)]:p-4">
      {/* Subtle right-side atmospheric scrim so typography stays crisp over the 3D corridor */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(10,13,15,0.12) 0%, rgba(10,13,15,0.42) 48%, rgba(10,13,15,0.86) 100%)',
        }}
      />

      <div />
      {/* Right-third Negative-Space Title Lockup & Primary Start CTA */}
      <div className="relative z-10 flex justify-end items-center my-auto">
        <div className="pointer-events-auto w-full max-w-[460px] flex flex-col items-start gap-6 [@media(max-height:520px)]:gap-2.5">
          {/* Custom inline SVG weathered hospital-stencil title emblem */}
          <svg
            viewBox="0 0 420 118"
            className="w-full max-w-[400px] [@media(max-height:520px)]:max-w-[290px] h-auto overflow-visible"
            role="img"
            aria-label="Baixa sem luz"
          >
            {/* Diegetic weathered hospital cross insignia */}
            <g transform="translate(2, 16)">
              <rect x="0" y="14" width="38" height="10" fill="#d99b38" />
              <rect x="14" y="0" width="10" height="38" fill="#d99b38" />
              <rect x="2" y="16" width="34" height="6" fill="#14181b" fillOpacity="0.22" />
            </g>

            {/* Primary stencil title */}
            <text
              x="54"
              y="52"
              fill="#eef3f5"
              stroke="#0a0d0f"
              strokeWidth="4"
              paintOrder="stroke fill"
              fontFamily="Manrope, sans-serif"
              fontWeight="800"
              fontSize="43"
              letterSpacing="1"
            >
              BAIXA SEM LUZ
            </text>

            {/* Hairline rule & distressed subtitle */}
            <line x1="54" y1="68" x2="392" y2="68" stroke="#d99b38" strokeOpacity="0.65" strokeWidth="1.5" />
            <text
              x="54"
              y="92"
              fill="#c2cfd6"
              fontFamily="JetBrains Mono, monospace"
              fontSize="13"
              letterSpacing="2.4"
            >
              {LEVELS[level].line}
            </text>
          </svg>

          <p className="text-[15px] leading-relaxed [@media(max-height:520px)]:text-[14px] [@media(max-height:520px)]:leading-snug text-[#cfd9df] max-w-[40ch]">
            {LEVELS[level].text}
          </p>

          <div role="radiogroup" aria-label="Cenário" className="flex flex-wrap gap-2">
            {(Object.keys(LEVELS) as LevelId[]).map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={id === level}
                onClick={() => onLevel(id)}
                className={`px-3.5 py-2.5 rounded-sm border text-[14px] cursor-pointer transition-colors ${
                  id === level ? 'border-[#d99b38] bg-[#241e15] text-[#f5e7c8]' : 'border-[#3a454d] bg-[#14191d]/95 text-[#c2ced6] hover:border-[#8c9ca6]'
                }`}
              >
                {LEVELS[id].name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="px-7 py-3.5 rounded-sm bg-[#d99b38] hover:bg-[#e7aa48] active:bg-[#c58a2c] text-[#0d1012] font-display font-bold text-[15px] tracking-wide inline-flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap shadow-[0_6px_22px_rgba(0,0,0,0.45)]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{going ? `Continuar, capítulo ${(story?.chapter ?? 0) + 1}` : level === 'preia' ? 'Começar a história' : 'Jogar Agora'}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenStudio();
              }}
              className="px-4 py-3.5 rounded-sm border border-[#3a454d] bg-[#14191d]/95 hover:border-[#d99b38] text-[#dce5ea] font-medium text-[14px] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[#d99b38]" />
              <span>GDD & Estúdio</span>
            </button>
            <a
              href="passeio.html"
              className="px-2 py-3.5 text-[14px] text-[#dce5ea] underline underline-offset-4 decoration-[#d99b38] hover:text-white"
            >
              Passear sem infetados
            </a>
          </div>
          {level === 'preia' && story && (
            <div className="w-full text-[14px] text-[#d3dde3] space-y-1.5 [@media(max-height:520px)]:text-[13px]">
              <p>Contém relâmpagos e clarões.</p>
              {([['softFlash', 'Suavizar relâmpagos'], ['help', 'Ajudas no ecrã: vida, balas e objetivo']] as const).map(([k, t]) => (
                <label key={k} className="flex items-center gap-2.5 cursor-pointer w-fit">
                  <input type="checkbox" checked={story[k]} onChange={(e) => onStoryOption(k, e.target.checked)} className="w-4 h-4 accent-[#d99b38]" />
                  {t}
                </label>
              ))}
              {story.reached > 0 && (
                <details>
                  <summary className="cursor-pointer py-1 hover:text-white">Escolher capítulo</summary>
                  <ol className="mt-1 max-h-[24vh] overflow-y-auto pr-2">
                    {CHAPTERS.slice(0, story.reached + 1).map((c, i) => (
                      <li key={c.n}>
                        <button type="button" onClick={() => onChapter(i)} className="w-full py-1.5 flex gap-4 text-left cursor-pointer hover:text-white">
                          <span className="font-mono-tech text-[#e9b04f]">{c.hour}</span>{c.title}
                        </button>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          )}
          <details className="text-[13px] text-[#c2ced6]">
            <summary className="cursor-pointer py-1 hover:text-white">Créditos dos modelos 3D</summary>
            <ul className="mt-2 max-h-[26vh] overflow-y-auto space-y-1 pr-2">
              {CREDITS.map((c) => (
                <li key={c.url}>
                  {c.use}: <a href={c.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{c.title}</a>, {c.author} ({c.licence})
                </li>
              ))}
              <li>{CHANGES}</li>
            </ul>
          </details>
        </div>
      </div>

      {/* Single flat borderless bottom control strip */}
      <div className="relative z-10 flex items-center justify-center text-center pointer-coarse:hidden [@media(max-height:520px)]:hidden">
        <p className="font-mono-tech text-[12px] text-[#c2ced6] tracking-wide">
          WASD Andar · Shift Correr · C Agachar · Rato ou Setas Mirar · Clique ou Espaço Disparar ·
          1-6 Armas · V Golpe rápido · R Recarregar · E Interagir · H Curar · F Lanterna
        </p>
      </div>
    </div>
  );
};
