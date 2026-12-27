import React from 'react';

interface Props { aiming: boolean; sprinting?: boolean; hit: 'none' | 'hit' | 'headshot' | 'kill' }
/** Mira ao centro: aberta a andar, fechada a apontar. O contorno escuro lê-se tanto na rua clara como no túnel. */
export const Reticle: React.FC<Props> = ({ aiming, sprinting, hit }) => {
  const g = aiming ? 6 : sprinting ? 15 : 10, l = aiming ? 8 : 7, d = `M28 ${28 - g}v${-l}M28 ${28 + g}v${l}M${28 - g} 28h${-l}M${28 + g} 28h${l}`, x = 'M19 19l5 5M37 19l-5 5M19 37l5-5M37 37l-5-5';
  return (
    <svg data-testid="mira" width="56" height="56" viewBox="0 0 56 56" className="absolute left-1/2 top-1/2 -ml-7 -mt-7 overflow-visible" style={{ opacity: aiming ? 1 : 0.8 }} aria-hidden="true">
      <path d={d} stroke="#000" strokeOpacity=".7" strokeWidth="4" /><path d={d} stroke="#f3f6f8" strokeWidth="1.8" />
      <circle cx="28" cy="28" r="2" fill="#f3f6f8" stroke="#000" strokeOpacity=".7" />
      {hit !== 'none' && <><path d={x} stroke="#000" strokeOpacity=".7" strokeWidth="4.4" /><path d={x} stroke={hit === 'hit' ? '#fff' : '#ff7a4a'} strokeWidth="2.2" /></>}
    </svg>
  );
};
