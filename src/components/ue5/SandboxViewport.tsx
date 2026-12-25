import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Flashlight,
  Orbit,
  RotateCcw,
} from 'lucide-react';
import type { SandboxLiveState, Ue5SceneParams } from '../../ue5/types';
import { UE5_PRESETS } from '../../ue5/ue5Calculations';
import { SurvivalHorrorSandbox } from '../../ue5/SurvivalHorrorSandbox';

interface SandboxViewportProps {
  params: Ue5SceneParams;
  onUpdateParams: (patch: Partial<Ue5SceneParams>) => void;
}

export const SandboxViewport: React.FC<SandboxViewportProps> = ({ params, onUpdateParams }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SurvivalHorrorSandbox | null>(null);
  const onUpdateRef = useRef(onUpdateParams);
  onUpdateRef.current = onUpdateParams;
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [mountNonce, setMountNonce] = useState(0);
  const [dockOpen, setDockOpen] = useState(true);
  const [inspectMode, setInspectMode] = useState(false);
  const [liveState, setLiveState] = useState<SandboxLiveState>({
    playerX: 0.25,
    playerZ: 5.2,
    yawDeg: 180,
    moving: false,
    flashlightOn: params.flashlightEnabled,
    shoulderSide: params.shoulderSide,
    autoExposureDrift: 0,
  });

  // Mount Three.js engine once per recovery epoch
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    setWebglError(null);
    setContextLost(false);
    setInspectMode(false);
    let engine: SurvivalHorrorSandbox | null = null;
    try {
      engine = new SurvivalHorrorSandbox(el, paramsRef.current, {
        onLiveState: (st) => setLiveState(st),
        onActionToggle: (patch) => onUpdateRef.current(patch),
        onContextLostChange: (lost) => setContextLost(lost),
        onInspectModeChange: (inspecting) => setInspectMode(inspecting),
      });
      engineRef.current = engine;
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : 'Não foi possível inicializar o contexto WebGL para o sandbox 3D.'
      );
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, [mountNonce]);

  // Push React parameter changes into the running 3D scene without re-mounting WebGL
  useEffect(() => {
    engineRef.current?.updateParams(params);
  }, [params]);

  // Keyboard shortcut 'H' to toggle collapsible viewport dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyH' && !e.repeat) {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="relative w-full h-full bg-[#0a0d0f] overflow-hidden select-none">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {(webglError || contextLost) && (
        <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#0e1113]/95 z-10">
          <div className="max-w-md border border-[#242b30] bg-[#14181b] rounded p-5 space-y-3">
            <h2 className="font-display font-semibold text-[16px] text-[#e6ecef]">
              {contextLost ? 'Contexto WebGL Interrompido' : 'Viewport 3D Indisponível'}
            </h2>
            <p className="text-[13px] text-[#9ca8b1]">
              {webglError ??
                'O browser suspendeu temporariamente o contexto gráfico WebGL. Clica abaixo para reinicializar o viewport 3D.'}
            </p>
            <button
              type="button"
              onClick={() => setMountNonce((n) => n + 1)}
              className="px-3.5 py-1.5 rounded bg-[#d99b38] hover:bg-[#e5aa49] text-[#0e1113] font-semibold text-[13px] transition-colors"
            >
              Reinicializar Viewport 3D
            </button>
          </div>
        </div>
      )}

      {/* Discreet Top-Left Controls Legend (Solid studio chrome, zero backdrop-blur) */}
      <div className="pointer-events-none hidden sm:block absolute top-3 left-3 px-3 py-1.5 rounded border border-[#242b30] bg-[#14181b]/95 font-mono-tech text-[11px] text-[#aeb9c1]">
        {inspectMode
          ? 'Modo Inspeção 360° · Arrastar ou Setas para Rodar · WASD Voltar ao Jogo'
          : 'WASD Mover · Arrastar Mirar · F Lanterna · Q Ombro · H Dock'}
      </div>

      {/* Discreet Top-Right Live Exposure & Transform Readout */}
      <div className="pointer-events-none hidden sm:flex absolute top-3 right-3 px-3 py-1.5 rounded border border-[#242b30] bg-[#14181b]/95 font-mono-tech text-[11px] text-[#aeb9c1] items-center gap-2 tabular-nums">
        <span>EV {params.ev100Value.toFixed(2)}</span>
        <span className="text-[#56636c]">·</span>
        <span>{params.ev100Locked ? 'Manual' : `Drift +${liveState.autoExposureDrift.toFixed(2)}`}</span>
        <span className="text-[#56636c]">·</span>
        <span>Z {liveState.playerZ.toFixed(1)}m</span>
      </div>

      {/* Collapsible Bottom Viewport Dock */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-col items-start sm:items-center pointer-events-none">
        <div className="pointer-events-auto border border-[#242b30] bg-[#14181b]/95 rounded overflow-hidden max-w-full">
          <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-b border-[#242b30]">
            <span className="font-mono-tech text-[11px] text-[#8e9ba4] uppercase tracking-wider">
              Sandbox 3D · Vertical Slice
            </span>
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-mono-tech text-[#cbd5dc] hover:text-[#d99b38] transition-colors"
            >
              {dockOpen ? (
                <>
                  <span>Ocultar</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>Controlos</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>

          {dockOpen && (
            <div className="p-2 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateParams({ flashlightEnabled: !params.flashlightEnabled })}
                className={`px-2.5 py-1.5 rounded border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                  params.flashlightEnabled
                    ? 'border-[#d99b38] bg-[#241e15] text-[#e6ecef]'
                    : 'border-[#242b30] bg-[#181d21] text-[#8e9ba4]'
                }`}
              >
                <Flashlight className="w-3.5 h-3.5" />
                <span>Lanterna</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateParams({
                    shoulderSide: params.shoulderSide === 'right' ? 'left' : 'right',
                  })
                }
                className="px-2.5 py-1.5 rounded border border-[#242b30] bg-[#181d21] hover:border-[#d99b38] text-[#e6ecef] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#d99b38]" />
                <span>Ombro {params.shoulderSide === 'right' ? 'Dir.' : 'Esq.'}</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.setInspectMode(!inspectMode)}
                className={`px-2.5 py-1.5 rounded border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                  inspectMode
                    ? 'border-[#d99b38] bg-[#241e15] text-[#f5d287]'
                    : 'border-[#242b30] bg-[#181d21] hover:border-[#d99b38] text-[#e6ecef]'
                }`}
              >
                <Orbit className="w-3.5 h-3.5 text-[#d99b38]" />
                <span>{inspectMode ? 'Voltar OTS' : 'Inspecionar 360°'}</span>
              </button>

              <span className="hidden sm:inline text-[#364047] px-0.5">|</span>

              <button
                type="button"
                onClick={() => onUpdateParams(UE5_PRESETS.ps5_60fps.patch)}
                className="px-2.5 py-1.5 rounded border border-[#242b30] bg-[#181d21] hover:border-[#8e9ba4] text-[#cbd5dc] text-[12px] transition-colors"
              >
                PS5 60 FPS
              </button>
              <button
                type="button"
                onClick={() => onUpdateParams(UE5_PRESETS.raccoon_damp.patch)}
                className="px-2.5 py-1.5 rounded border border-[#242b30] bg-[#181d21] hover:border-[#3d85a8] text-[#cbd5dc] text-[12px] transition-colors"
              >
                RE Húmido
              </button>
              <button
                type="button"
                onClick={() => onUpdateParams(UE5_PRESETS.tlou_overgrown.patch)}
                className="px-2.5 py-1.5 rounded border border-[#242b30] bg-[#181d21] hover:border-[#4f8a5b] text-[#cbd5dc] text-[12px] transition-colors"
              >
                TLOU Verde
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.resetView()}
                title="Repor posição inicial"
                aria-label="Repor posição inicial"
                className="p-1.5 rounded border border-[#242b30] bg-[#181d21] hover:border-[#d99b38] text-[#cbd5dc] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
