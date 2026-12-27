import { Reticle } from './Reticle';
import React from 'react';
import { Pause } from 'lucide-react';
import type { GameHudSnapshot } from '../../game/gameRules';
import type { StoryHud } from '../../story/director';
import { clockHands } from '../../story/core';

const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const lapide = { fontFamily: "'Marcellus', 'Times New Roman', serif" };
const sombra = '0 1px 3px rgba(0,0,0,.95), 0 0 18px rgba(0,0,0,.75)';
const TINT = { agua: '#b9d3c8', subsolo: '#e3bd78', ferro: '#f0c871', nave: '#f2e6cf' } as const;

/** O relógio de pulso: o único contador do jogo. O de Inês tem o vidro partido. */
const Watch: React.FC<{ s: StoryHud }> = ({ s }) => {
  const h = clockHands(s.minute), deg = (r: number) => (r * 180) / Math.PI;
  return (
    <div className="absolute left-6 bottom-6 pointer-coarse:bottom-auto pointer-coarse:top-20 w-32 sm:w-36" role="img" aria-label={s.timer !== null ? `Faltam ${Math.ceil(s.timer)} segundos` : `São ${s.clock}`}>
      <svg viewBox="0 0 120 150">
        <path d="M34 0h52l-5 36H39zM39 114h42l5 36H34z" fill="#3b2a1d" /><path d="M36 6h48M37 12h46M38 138h44M37 144h46" stroke="#241910" strokeWidth="1.4" />
        <circle cx="60" cy="75" r="45" fill="#8e9293" /><circle cx="60" cy="75" r="41" fill="#23211c" /><circle cx="60" cy="75" r="38" fill="#e6dec6" />
        {Array.from({ length: 12 }, (_, i) => <line key={i} x1="60" y1="39" x2="60" y2="42.4" stroke="#241f17" strokeWidth="1.3" transform={`rotate(${i * 30} 60 75)`} />)}
        {Array.from({ length: 12 }, (_, i) => <text key={i} x={60 + Math.sin(((i + 1) * Math.PI) / 6) * 26.5} y={75.5 - Math.cos(((i + 1) * Math.PI) / 6) * 26.5} fontSize="9.5" fontWeight="600" fontFamily="Georgia, 'Times New Roman', serif" textAnchor="middle" dominantBaseline="central" fill="#1d1912">{i + 1}</text>)}
        {s.timer !== null && <circle cx="60" cy="75" r="35" fill="none" stroke="#b5321c" strokeWidth="4" pathLength="90" strokeDasharray={`${s.timer} 90`} transform="rotate(-90 60 75)" />}
        <line x1="60" y1="79" x2="60" y2="54" stroke="#17130d" strokeWidth="4.4" strokeLinecap="round" transform={`rotate(${deg(h.hour)} 60 75)`} />
        <line x1="60" y1="81" x2="60" y2="44" stroke="#17130d" strokeWidth="2.8" strokeLinecap="round" transform={`rotate(${deg(h.minute)} 60 75)`} />
        <circle cx="60" cy="75" r="3" fill="#17130d" />
        {s.broken && <path d="M73 62L52 40M73 62L97 52M73 62l12 31M73 62l-30 14M73 62l-9 42M62 51l9-12M58 69l-5 14M82 84l-13 5" stroke="#fff" strokeOpacity=".85" strokeWidth="1.1" fill="none" />}
      </svg>
    </div>
  );
};

/** Balas à vista: Tomás tira o carregador e olha. */
const Magazine: React.FC<{ m: NonNullable<StoryHud['mag']> }> = ({ m }) => {
  const n = Math.min(m.size, 10), full = Math.round((m.left / m.size) * n);
  return (
    <div className="absolute right-8 bottom-8 pointer-coarse:bottom-auto pointer-coarse:top-20 flex items-end gap-3" role="img" aria-label={`${m.left} no carregador, ${m.reserve} de reserva`}>
      <svg viewBox="0 0 40 96" className="h-28">
        <path d="M5 4h28l3 84H8z" fill="#1b1f21" stroke="#7f8a8e" strokeWidth="1.6" /><path d="M12 10h14l2 70H15z" fill="#090b0c" />
        {Array.from({ length: n }, (_, i) => <rect key={i} x={13 + i * 0.12} y={74 - (i * 64) / n} width="13" height={Math.max(3, 50 / n)} rx="2" fill={i < full ? '#d0a04a' : '#1c2022'} />)}
      </svg>
      <div className="flex gap-1 pb-1" aria-hidden="true">{Array.from({ length: Math.min(6, Math.ceil(m.reserve / m.size)) }, (_, i) => <span key={i} className="block w-2 h-9 bg-[#1b1f21] border border-[#7f8a8e]" />)}</div>
    </div>
  );
};

interface Props { hud: GameHudSnapshot; story: StoryHud; onPause: () => void; onSkip: () => void; onWatch: () => void }
export const StoryOverlay: React.FC<Props> = ({ hud, story: s, onPause, onSkip, onWatch }) => {
  // depois de um corte seco a imagem volta sem transição
  const last = React.useRef(s.fade), dry = s.fade === 'cut' || last.current === 'cut';
  React.useEffect(() => { last.current = s.fade; }, [s.fade]);
  const hurt = Math.max(0, 1 - hud.hp / hud.maxHp);
  return (
    <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden text-white">
      {/* saúde: a vista fecha e avermelha */}
      <div className="absolute inset-0 transition-opacity duration-500" style={{ opacity: hurt * 0.95, background: 'radial-gradient(ellipse at center, transparent 38%, rgba(70,8,4,.5) 78%, rgba(24,2,1,.92) 100%)' }} />
      {hud.damageFlash > 0 && <div className="absolute inset-0" style={{ opacity: hud.damageFlash * 0.5, background: 'radial-gradient(ellipse at center, transparent 45%, #6d0f08 120%)' }} />}
      {/* máscara: aro de borracha e vidro embaciado */}
      {s.mask && (
        <div className="absolute inset-0" data-testid="mascara">
          <div className="absolute inset-0 historia-bafo" style={{ background: 'radial-gradient(ellipse 60% 55% at 50% 100%, rgba(205,222,214,.36), transparent 75%), radial-gradient(ellipse at center, transparent 52%, rgba(190,210,202,.2) 86%)' }} />
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 76% 88% at 50% 47%, transparent 74%, rgba(8,9,8,.75) 83%, #050605 94%)' }} />
        </div>
      )}
      {s.swim && <div className="absolute inset-x-0 bottom-0 h-1/3" style={{ background: 'linear-gradient(transparent, rgba(10,34,30,.75))' }} />}

      {!s.film && s.armed && (s.clean ? hud.aiming || touch : !s.help) && <Reticle aiming={hud.aiming} sprinting={hud.sprinting} hit={hud.hitMarker} />}
      {(s.watch || s.timer !== null) && !s.film && <Watch s={s} />}
      {s.mag && !s.help && <Magazine m={s.mag} />}

      {!s.help && !s.film && !s.clean && (
        <div className="absolute inset-x-0 top-6 text-center px-16 text-[15px] text-[#dfe6e0]" style={{ textShadow: sombra }} role="status">{hud.statusBanner}</div>
      )}
      {!s.film && !s.help && hud.nearbyPrompt && s.hold === 0 && (
        <div className="absolute left-1/2 top-[60%] -translate-x-1/2 whitespace-nowrap text-[16px] pointer-coarse:text-[14px]" style={{ textShadow: sombra }}>{hud.nearbyPrompt.replace('[E]', 'E ·')}</div>
      )}
      {s.hold > 0 && (
        <svg viewBox="0 0 40 40" className="absolute left-1/2 top-[60%] w-11 h-11 -ml-[22px] -mt-3" role="progressbar" aria-valuenow={Math.round(s.hold * 100)}>
          <circle cx="20" cy="20" r="15" fill="rgba(0,0,0,.45)" stroke="rgba(255,255,255,.25)" strokeWidth="3" /><circle cx="20" cy="20" r="15" fill="none" stroke={TINT[s.line]} strokeWidth="3" pathLength="1" strokeDasharray={`${s.hold} 1`} transform="rotate(-90 20 20)" />
        </svg>
      )}
      {s.choice && !s.film && (
        <div className="absolute inset-x-0 bottom-[22%] flex justify-center gap-10 text-[19px]" style={{ ...lapide, textShadow: sombra }}>
          <span>{s.choice.b}</span><span aria-hidden="true" className="opacity-50">ou</span><span>{s.choice.a}</span>
        </div>
      )}

      {/* cinema */}
      <div className="absolute inset-x-0 top-0 bg-black transition-[height] duration-700" style={{ height: s.film && !s.clean ? '9%' : 0 }} />
      <div className="absolute inset-x-0 bottom-0 bg-black transition-[height] duration-700" style={{ height: s.film && !s.clean ? '9%' : 0 }} />
      {s.card && (
        <div className="absolute left-[7vw] top-[20vh] historia-cartao" style={{ ...lapide, color: TINT[s.line], textShadow: sombra }}>
          <div className="text-[clamp(64px,13vw,150px)] leading-none">{s.card.hour}</div>
          <div className="mt-3 text-[clamp(19px,2.6vw,30px)]">{s.card.title}</div>
          <div className="mt-1 text-[clamp(14px,1.7vw,19px)] text-white/75">{s.card.line}</div>
        </div>
      )}
      {s.subtitle && (
        <div className="absolute inset-x-0 bottom-[12%] pointer-coarse:bottom-[6%] flex justify-center px-6 pointer-coarse:px-40 portrait:px-6 portrait:bottom-[42%] pointer-coarse:portrait:px-6 pointer-coarse:portrait:bottom-[36%]">
          <p className="max-w-[46ch] text-center text-[clamp(15px,1.75vw,20px)] leading-snug text-white" style={{ textShadow: sombra }} aria-live="polite">
            <span className="mr-2 text-[0.8em]" style={{ color: TINT[s.line] }}>{s.subtitle.who}</span>{s.subtitle.text}
          </p>
        </div>
      )}

      <div className="absolute right-3 top-3 flex gap-2 pointer-events-auto">
        {s.film && <button type="button" onClick={onSkip} className="h-10 px-4 text-[13px] rounded-sm bg-black/55 text-white/85 hover:text-white cursor-pointer">Saltar</button>}
        {!s.film && !s.help && !s.clean && <button type="button" onClick={onWatch} className="h-10 px-3 text-[13px] rounded-sm bg-black/45 text-white/80 hover:text-white cursor-pointer">Horas</button>}
        {!s.help && <button type="button" onClick={onPause} aria-label="Pausa" className="w-10 h-10 grid place-items-center rounded-sm bg-black/45 text-white/80 hover:text-white cursor-pointer"><Pause className="w-4 h-4" /></button>}
      </div>
      <div className="absolute inset-0" style={{ background: s.fade === 'white' ? '#dfe9ee' : '#000', opacity: s.fade === 'none' ? 0 : 1, transition: dry ? 'none' : `opacity ${s.fade === 'none' ? 900 : s.fade === 'white' ? 90 : 220}ms` }} />
      {s.fade === 'black' && <div className="absolute inset-x-0 bottom-[12%] text-center text-[17px] text-white/85 historia-espera">A preparar a cena…</div>}
      {s.plate && <div className="absolute inset-0 grid place-items-center text-[clamp(17px,2.2vw,26px)] tracking-[.18em] text-white" style={lapide}>{s.plate}</div>}
      {s.banner && <div className="absolute inset-x-0 top-[34%] text-center text-[clamp(44px,8vw,96px)] leading-none text-white/90 historia-cartao" style={{ ...lapide, textShadow: sombra }}>{s.banner}</div>}
      {s.fade === 'cut' && <button type="button" onClick={onSkip} className="absolute right-3 top-3 h-10 px-4 text-[13px] text-white/45 hover:text-white pointer-events-auto cursor-pointer">Saltar</button>}
    </div>
  );
};
