import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, Crosshair, Repeat } from 'lucide-react';

interface MobileTouchControlsProps {
  onMove: (x: number, z: number, sprint: boolean) => void;
  onLook: (dx: number, dy: number) => void;
  onFire: (firing: boolean) => void;
  onJump: () => void;
  onCycleWeapon: () => void;
}

const JOYSTICK_MAX_RADIUS = 42;

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  onMove,
  onLook,
  onFire,
  onJump,
  onCycleWeapon,
}) => {
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false, sprint: false });
  const [firing, setFiring] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const firePointerId = useRef<number | null>(null);
  const fireLast = useRef({ x: 0, y: 0 });

  const resetAllTouchState = useCallback(() => {
    joyPointerId.current = null;
    lookPointerId.current = null;
    firePointerId.current = null;
    setKnob({ x: 0, y: 0, active: false, sprint: false });
    setFiring(false);
    onMove(0, 0, false);
    onFire(false);
  }, [onMove, onFire]);

  // Always clear active joystick/fire state on unmount, tab hide, or window blur so controls can never stick
  useEffect(() => {
    const onBlur = () => resetAllTouchState();
    const onVisChange = () => {
      if (document.hidden) resetAllTouchState();
    };
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisChange);
      onMove(0, 0, false);
      onFire(false);
    };
  }, [resetAllTouchState, onMove, onFire]);

  const safeCapture = (el: HTMLElement, pointerId: number) => {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic events or unsupported browsers cleanly
    }
  };

  const safeRelease = (el: HTMLElement, pointerId: number) => {
    try {
      if (el.hasPointerCapture?.(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore already-released pointer captures
    }
  };

  // --- Left Movement Joystick (Pointer Events: Multi-touch & Lost-Capture Safe) ---
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null && joyPointerId.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    safeCapture(e.currentTarget, e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateJoystick(e.clientX, e.clientY);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, JOYSTICK_MAX_RADIUS);
    const nx = dist > 0.001 ? (dx / dist) * (clamped / JOYSTICK_MAX_RADIUS) : 0;
    const ny = dist > 0.001 ? (dy / dist) * (clamped / JOYSTICK_MAX_RADIUS) : 0;
    const sprint = clamped > JOYSTICK_MAX_RADIUS * 0.85;
    setKnob({
      x: nx * JOYSTICK_MAX_RADIUS,
      y: ny * JOYSTICK_MAX_RADIUS,
      active: true,
      sprint,
    });
    // Up on screen (-ny) moves forward (+z in engine moveZ)
    onMove(nx, -ny, sprint);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.preventDefault();
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    safeRelease(e.currentTarget, e.pointerId);
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0, active: false, sprint: false });
    onMove(0, 0, false);
  };

  // --- Right-Half Touch-Look Aiming Zone ---
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null && lookPointerId.current !== e.pointerId) return;
    e.preventDefault();
    safeCapture(e.currentTarget, e.pointerId);
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    e.preventDefault();
    const dx = Math.max(-120, Math.min(120, e.clientX - lookLast.current.x));
    const dy = Math.max(-120, Math.min(120, e.clientY - lookLast.current.y));
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    safeRelease(e.currentTarget, e.pointerId);
    lookPointerId.current = null;
  };

  // --- Fire Trigger (supports simultaneous Aim-While-Firing!) ---
  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeCapture(e.currentTarget, e.pointerId);
    firePointerId.current = e.pointerId;
    fireLast.current = { x: e.clientX, y: e.clientY };
    setFiring(true);
    onFire(true);
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== firePointerId.current) return;
    e.preventDefault();
    e.stopPropagation();
    const dx = Math.max(-100, Math.min(100, e.clientX - fireLast.current.x));
    const dy = Math.max(-100, Math.min(100, e.clientY - fireLast.current.y));
    fireLast.current = { x: e.clientX, y: e.clientY };
    onLook(dx * 0.85, dy * 0.85);
  };

  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== firePointerId.current) return;
    e.stopPropagation();
    safeRelease(e.currentTarget, e.pointerId);
    firePointerId.current = null;
    setFiring(false);
    onFire(false);
  };

  return (
    <div
      className="fixed inset-0 pointer-events-none z-10 select-none"
      data-testid="mobile-touch-controls"
      style={{ touchAction: 'none' }}
    >
      {/* Right-Half Invisible Touch-Drag Aiming Pad (strictly bounded between top HUD and bottom weapon strip) */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        onLostPointerCapture={handleLookUp}
        aria-label="Zona tátil de mira"
        className="fixed right-0 top-16 bottom-24 w-1/2 pointer-events-auto"
        style={{ touchAction: 'none' }}
      />

      {/* Left Virtual Twin-Stick Movement Joystick */}
      <div
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        onLostPointerCapture={handleJoyUp}
        role="application"
        aria-label="Joystick de movimento"
        className={`fixed left-4 bottom-24 w-28 h-28 rounded-full pointer-events-auto flex items-center justify-center transition-colors ${
          knob.sprint
            ? 'bg-[#2a1710]/72 border-2 border-[#f2c464]'
            : 'bg-[#160e0c]/68 border-2 border-[#c88d3a]/60'
        }`}
        style={{ touchAction: 'none' }}
      >
        {/* Subtle cardinal direction ticks */}
        <span className="absolute top-2 text-[9px] font-mono-hud text-[#d8a75b]/75 pointer-events-none">
          ▲
        </span>
        <span className="absolute bottom-2 text-[9px] font-mono-hud text-[#d8a75b]/75 pointer-events-none">
          ▼
        </span>
        <span className="absolute left-2.5 text-[9px] font-mono-hud text-[#d8a75b]/75 pointer-events-none">
          ◀
        </span>
        <span className="absolute right-2.5 text-[9px] font-mono-hud text-[#d8a75b]/75 pointer-events-none">
          ▶
        </span>

        {/* Thumbstick Brass Puck */}
        <div
          className={`w-12 h-12 rounded-full border-2 pointer-events-none flex items-center justify-center ${
            knob.active
              ? 'bg-[#c9411e]/90 border-[#f7cf82]'
              : 'bg-[#2c1c14]/90 border-[#d8a24a]'
          }`}
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        >
          <span className="w-3 h-3 rounded-full bg-[#f5e1bd]/80" />
        </div>
      </div>

      {/* Right Thumb Action Cluster: FIRE + JUMP + SWITCH WEAPON */}
      <div className="fixed right-4 bottom-24 flex flex-col items-end gap-3 pointer-events-none z-10">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onCycleWeapon();
            }}
            aria-label="Trocar arma"
            className="pointer-events-auto w-12 h-12 rounded-full bg-[#1a110e]/85 border border-[#c88d3a]/70 text-[#f3dfb8] active:bg-[#382317] flex items-center justify-center cursor-pointer"
            style={{ touchAction: 'none' }}
          >
            <Repeat className="w-5 h-5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onJump();
            }}
            aria-label="Saltar"
            className="pointer-events-auto w-12 h-12 rounded-full bg-[#1a110e]/85 border border-[#c88d3a]/70 text-[#f3dfb8] active:bg-[#382317] flex items-center justify-center cursor-pointer"
            style={{ touchAction: 'none' }}
          >
            <ArrowUp className="w-5 h-5" />
          </button>
        </div>

        {/* Primary Tactile Doom Trigger Button */}
        <button
          type="button"
          tabIndex={-1}
          onPointerDown={handleFireDown}
          onPointerMove={handleFireMove}
          onPointerUp={handleFireUp}
          onPointerCancel={handleFireUp}
          onLostPointerCapture={handleFireUp}
          aria-label="Disparar"
          className={`pointer-events-auto w-[74px] h-[74px] rounded-full border-2 flex flex-col items-center justify-center gap-0.5 shadow-[0_6px_22px_rgba(0,0,0,0.65)] cursor-pointer ${
            firing
              ? 'bg-[#e84a22] border-[#fff0cc] text-white scale-95'
              : 'bg-[#c43a1a]/92 border-[#f2be6b] text-[#fff3dd]'
          }`}
          style={{ touchAction: 'none' }}
        >
          <Crosshair className="w-6 h-6" />
          <span className="text-[10px] font-bold tracking-[0.14em] uppercase leading-none">
            Fogo
          </span>
        </button>
      </div>
    </div>
  );
};
