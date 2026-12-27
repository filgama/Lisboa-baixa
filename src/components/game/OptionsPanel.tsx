import React, { useState } from 'react';
import { controls, setControls } from '../../game/controls';
import { LEVE, setFast } from '../../ue5/render/leve';

interface Props { help?: boolean; softFlash?: boolean; onStoryOption?: (k: 'help' | 'softFlash', on: boolean) => void }
const row = 'flex items-center justify-between gap-6 py-2 text-[15px] text-[#d9e0e2]';

/** Opções partilhadas pelo ecrã inicial e pela pausa */
export const OptionsPanel: React.FC<Props> = ({ help, softFlash, onStoryOption }) => {
  const [, again] = useState(0), set = (p: Parameters<typeof setControls>[0]) => { setControls(p); again((n) => n + 1); };
  const slide = (t: string, k: 'sens' | 'padSens' | 'bright', min = 0.3, max = 2.5) => (
    <label className={row}>
      <span>{t}</span>
      <span className="flex items-center gap-3">
        <input type="range" min={min} max={max} step="0.1" value={controls[k]} onChange={(e) => set({ [k]: Number(e.target.value) })} className="w-32 accent-[#e9c27a]" />
        <output className="w-8 text-right tabular-nums text-[14px]">{controls[k].toFixed(1).replace('.', ',')}</output>
      </span>
    </label>
  );
  const tick = (t: string, on: boolean, f: (v: boolean) => void) => (
    <label className={`${row} cursor-pointer`}><span>{t}</span><input type="checkbox" checked={on} onChange={(e) => f(e.target.checked)} className="w-5 h-5 accent-[#e9c27a]" /></label>
  );
  return (
    <div className="divide-y divide-white/10">
      {slide('Brilho da imagem', 'bright', 0.7, 2.2)}
      {LEVE > 0 && tick('Modo rápido (menos sombras e detalhe; recarrega o jogo)', LEVE === 2, setFast)}
      {slide(LEVE > 0 ? 'Sensibilidade a olhar' : 'Sensibilidade do rato', 'sens')}
      {slide('Sensibilidade do comando', 'padSens')}
      {tick('Inverter eixo vertical', controls.invertY, (v) => set({ invertY: v }))}
      {onStoryOption && tick('Suavizar relâmpagos e clarões', !!softFlash, (v) => onStoryOption('softFlash', v))}
      {onStoryOption && tick('Mostrar vida, balas e objetivo', !!help, (v) => onStoryOption('help', v))}
    </div>
  );
};

const KEYS: Array<[string, string, string]> = [
  ['Andar e correr', 'W A S D, Shift', 'Analógico esquerdo, premir'],
  ['Olhar e apontar', 'Rato, botão direito', 'Analógico direito, LT'],
  ['Disparar', 'Botão esquerdo', 'RT'],
  ['Golpe rápido', 'V', 'RB'],
  ['Recarregar ou ver as balas', 'R', 'X'],
  ['Usar', 'E', 'A'],
  ['Lanterna e horas', 'F, T', 'LB, para baixo'],
  ['Trocar de arma', '1 a 5, roda', 'Esquerda, direita'],
  ['Saltar', 'X', 'Y'],
  ['Agachar', 'C', 'B'],
  ['Curar', 'H', 'Para cima'],
];
export const ControlsTable: React.FC = () => (
  <table className="w-full text-left text-[14px] text-[#d9e0e2]">
    <thead className="text-[#9fadb2]"><tr><th className="font-normal py-1.5">Ação</th><th className="font-normal">Teclado e rato</th><th className="font-normal">Comando</th></tr></thead>
    <tbody>{KEYS.map(([a, k, p]) => <tr key={a} className="border-t border-white/10"><td className="py-1.5 pr-3">{a}</td><td className="pr-3">{k}</td><td>{p}</td></tr>)}</tbody>
  </table>
);
