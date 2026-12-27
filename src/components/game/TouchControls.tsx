import React, { useRef, useState } from 'react';
import type { SurvivalHorrorSandbox } from '../../ue5/SurvivalHorrorSandbox';
import { WEAPON_ORDER, type GameHudSnapshot } from '../../game/gameRules';

const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** Manípulo e botões para ecrãs táteis; a vista roda ao arrastar no resto do ecrã. */
export const TouchControls: React.FC<{ engine: React.RefObject<SurvivalHorrorSandbox | null>; hud: GameHudSnapshot }> = ({ engine, hud }) => {
  const pad = useRef<HTMLDivElement | null>(null);
  /** o dedo que dispara também aponta */
  const aim = useRef<[number, number]>([0, 0]);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  if (!touch) return null;
  const move = (e: React.PointerEvent) => {
    const r = pad.current?.getBoundingClientRect();
    if (!r) return;
    let x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
    const l = Math.max(1, Math.hypot(x, y));
    x /= l;
    y /= l;
    setKnob({ x, y });
    engine.current?.setStick(x, -y);
  };
  const stop = () => {
    setKnob({ x: 0, y: 0 });
    engine.current?.setStick(0, 0);
  };
  const next = hud.owned[(hud.owned.indexOf(hud.activeWeapon) + 1) % hud.owned.length] ?? WEAPON_ORDER[0];
  // de mãos vazias não há o que apontar nem carregar
  const armed = hud.story?.armed ?? true;
  const btn = 'pointer-events-auto touch-none select-none rounded-full border border-white/35 bg-[#101417]/75 text-[12px] text-white grid place-items-center active:bg-[#d99b38] active:text-black';
  return (
    <div className="fixed inset-0 z-20 pointer-events-none">
      <div
        ref={pad}
        className="pointer-events-auto touch-none absolute left-5 bottom-[136px] portrait:bottom-36 w-28 h-28 rounded-full border border-white/35 bg-[#101417]/45"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        <div className="absolute left-1/2 top-1/2 w-12 h-12 -ml-6 -mt-6 rounded-full bg-white/55" style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
      </div>
      <div className="absolute right-3 bottom-[68px] portrait:bottom-36 grid grid-cols-3 gap-2">
        {armed && <button type="button" aria-pressed={hud.aiming} className={`${btn} w-15 h-15 ${hud.aiming ? 'ring-2 ring-[#e9c27a]' : ''}`} onPointerDown={() => engine.current?.toggleAim()}>Mira</button>}
        {armed && <button type="button" className={`${btn} w-15 h-15 font-bold`} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); engine.current?.setFire(true); aim.current = [e.clientX, e.clientY]; }} onPointerMove={(e) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; engine.current?.drag(e.clientX - aim.current[0], e.clientY - aim.current[1]); aim.current = [e.clientX, e.clientY]; }} onPointerUp={() => engine.current?.setFire(false)} onPointerCancel={() => engine.current?.setFire(false)}>Fogo</button>}
        {armed && <button type="button" className={`${btn} w-15 h-15`} onPointerDown={() => engine.current?.triggerReload()}>Carregar</button>}
        <button type="button" className={`${btn} w-15 h-15`} onPointerDown={() => engine.current?.triggerInteract()}>Ação</button>
        <button type="button" className={`${btn} w-15 h-15`} onPointerDown={() => engine.current?.toggleCrouch()}>Agachar</button>
        <button type="button" className={`${btn} w-15 h-15`} onPointerDown={() => engine.current?.triggerJump()}>Saltar</button>
        {armed && <button type="button" className={`${btn} w-15 h-15`} onPointerDown={() => engine.current?.equipWeapon(next)}>Arma</button>}
      </div>
    </div>
  );
};
