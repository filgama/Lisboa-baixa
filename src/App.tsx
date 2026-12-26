import { LEVE, arrancar, firme } from './ue5/render/leve';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Orbit, X } from 'lucide-react';
import type { GuideModuleId, Ue5SceneParams } from './ue5/types';
import {
  loadChecklistState,
  loadSavedParams,
  saveChecklistState,
  saveParams,
} from './ue5/ue5Calculations';
import { SurvivalHorrorSandbox, detectSoftwareWebGL } from './ue5/SurvivalHorrorSandbox';
import { creatureModel, VARIANTS } from './ue5/creatures/infected';
import { loadLibrary, releaseFiles } from './ue5/models/library';
import { loadMateria } from './ue5/render/materia';
import { loadPecas } from './ue5/models/pecas';
import { survivorGeometry } from './ue5/creatures/survivor';
import { weaponGeometry } from './ue5/creatures/weapons';
import type { BaixaData } from './game/levels/baixaPlan';
import type { LevelId } from './game/levels/types';
import type { StorySave } from './story/core';
import { BaixaMinimap } from './components/game/BaixaMinimap';
import { TouchControls } from './components/game/TouchControls';
import {
  PLAYER_SPAWN,
  WEAPON_ORDER,
  createInitialWeapons,
  getMissionInfo,
  type EnemyArchetype,
  type GameHudSnapshot,
  type WeaponId,
} from './game/gameRules';
import { TitleScreenOverlay } from './components/game/TitleScreenOverlay';
import { StoryOverlay } from './components/game/StoryOverlay';
import { PlayingHudOverlay } from './components/game/PlayingHudOverlay';
import { StatusModalOverlay } from './components/game/StatusModalOverlay';
import { RenderModule } from './components/ue5/RenderModule';
import { LightingModule } from './components/ue5/LightingModule';
import { MaterialGraphModule } from './components/ue5/MaterialGraphModule';
import { CameraCppModule } from './components/ue5/CameraCppModule';
import { GddModule } from './components/ue5/GddModule';

const INITIAL_HUD: GameHudSnapshot = {
  phase: 'title',
  hp: 100,
  maxHp: 100,
  stamina: 100,
  medkits: 1,
  crouching: false,
  sprinting: false,
  aiming: false,
  flashlightOn: true,
  pointerLocked: false,
  activeWeapon: 'pistol',
  weapons: createInitialWeapons(),
  owned: ['pistol'],
  bossHp: null,
  street: null,
  scoped: false,
  reloadProgress: 0,
  mission: getMissionInfo({
    hasFuse: false,
    generatorPowered: false,
    hasKeycard: false,
    hasInsulin: false,
    extracted: false,
  }),
  playerX: PLAYER_SPAWN.x,
  playerZ: PLAYER_SPAWN.z,
  playerYaw: PLAYER_SPAWN.yaw,
  kills: 0,
  headshots: 0,
  shotsFired: 0,
  shotsHit: 0,
  elapsedSec: 0,
  nearbyPrompt: null,
  statusBanner: null,
  hitMarker: 'none',
  damageFlash: 0,
  muted: false,
  minimapEnemies: [],
  minimapPickups: [],
  activeDoorLocked: true,
};

const STUDIO_TABS: Array<{ id: GuideModuleId; label: string }> = [
  { id: 'gdd', label: 'GDD' },
  { id: 'render', label: 'Render' },
  { id: 'lighting', label: 'Iluminação' },
  { id: 'pbr', label: 'Materiais' },
  { id: 'camera', label: 'Câmara C++' },
];

const pause = () => new Promise<void>((r) => setTimeout(r, 30));
let baixaData: BaixaData = null;

function softwareGl(): boolean {
  if (new URLSearchParams(location.search).has('imagem')) return false; // qualidade escolhida à mão: modelos completos
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return false;
  const soft = detectSoftwareWebGL(gl);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return soft;
}

/** Descarrega a cidade e esculpe os modelos por etapas, para o ecrã não congelar. */
async function prepare(level: LevelId, report: (done: number, text: string) => void): Promise<void> {
  arrancar();
  if ((level === 'baixa' || level === 'preia') && !baixaData) {
    report(0.05, 'A descarregar a planta da Baixa');
    const r = await fetch(new URL('baixa.json', document.baseURI));
    if (!r.ok) throw new Error('Não foi possível descarregar os dados da Baixa. Verifica a ligação e tenta de novo.');
    baixaData = await r.json();
  }
  const soft = softwareGl() || LEVE === 2;
  report(0.12, 'A descarregar os modelos');
  await Promise.all([loadLibrary(), loadMateria(level === 'preia' || (level === 'hospital' && ['reboco', 'azulejoBranco', 'cimento'])), loadPecas(level === 'preia' ? ['rua', 'casa', 'clinica', 'sala', 'quarto', 'patio', 'gare'] : level === 'baixa' ? ['rua', 'clinica', 'patio','gare'] : ['clinica', 'rua', 'patio', 'sala'])]);
  report(0.2, 'A preparar o sobrevivente');
  await pause();
  survivorGeometry(soft);
  if (level === 'preia') survivorGeometry(soft, 'ines');
  WEAPON_ORDER.forEach((w) => weaponGeometry(w));
  releaseFiles();
  const kinds: Array<[EnemyArchetype, string]> = [['runner', 'Espreitador'], ['clicker', 'Gritador'], ['spitter', 'Tecedor'], ['brute', 'Inchado']];
  if (level !== 'hospital') kinds.push(['chimera', 'Quimera']);
  for (const [i, [k, name]] of kinds.entries()) {
    report(0.3 + i * 0.12, `Infetados: ${name}`);
    await pause();
    for (let v = 0; v < (VARIANTS[k] ?? 1); v++) { creatureModel(k, soft, v); await pause(); }
    releaseFiles();
  }
  report(0.92, level === 'baixa' ? 'A levantar os quarteirões' : level === 'preia' ? 'A encher o Tejo' : 'A abrir o hospital');
  await pause();
}

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SurvivalHorrorSandbox | null>(null);

  const [params, setParams] = useState<Ue5SceneParams>(() => loadSavedParams());
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [checklist, setChecklist] = useState<Record<string, boolean>>(() => loadChecklistState());
  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const hudPhaseRef = useRef(hud.phase);
  hudPhaseRef.current = hud.phase;

  const [studioOpen, setStudioOpen] = useState(false);
  const [activeModule, setActiveModule] = useState<GuideModuleId>('gdd');
  const [inspectMode, setInspectMode] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [mountNonce, setMountNonce] = useState(0);
  const [level, setLevel] = useState<LevelId>(() => { const q = new URLSearchParams(window.location.search).get('level'); return q === 'hospital' || q === 'baixa' ? q : 'preia'; });
  const [save, setSave] = useState<StorySave | null>(null);
  const syncSave = useCallback(() => { const s = engineRef.current?.storySave; setSave(s ? { ...s } : null); }, []);
  const [loading, setLoading] = useState<{ done: number; text: string } | null>({ done: 0, text: 'A abrir' });
  const startWhenReady = useRef(new URLSearchParams(window.location.search).get('autostart') === '1');

  const handleUpdateParams = useCallback((patch: Partial<Ue5SceneParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  }, []);
  const onUpdateParamsRef = useRef(handleUpdateParams);
  onUpdateParamsRef.current = handleUpdateParams;

  const handleToggleChecklist = useCallback((id: string) => {
    setChecklist((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleOpenStudio = useCallback(() => {
    setStudioOpen(true);
    if (hudPhaseRef.current === 'playing') {
      engineRef.current?.setPhase('paused');
    }
  }, []);

  const handleCloseStudio = useCallback(() => {
    setStudioOpen(false);
    if (inspectMode) {
      engineRef.current?.setInspectMode(false);
    }
  }, [inspectMode]);

  const toggleStudioRef = useRef(() => {});
  toggleStudioRef.current = () => {
    setStudioOpen((open) => {
      const next = !open;
      if (next && hudPhaseRef.current === 'playing') {
        engineRef.current?.setPhase('paused');
      } else if (!next && hudPhaseRef.current === 'paused') {
        engineRef.current?.setPhase('playing');
      }
      return next;
    });
  };

  useEffect(() => {
    saveParams(params);
  }, [params]);

  useEffect(() => {
    saveChecklistState(checklist);
  }, [checklist]);

  // Mount Three.js game engine once per recovery epoch
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    setWebglError(null);
    setContextLost(false);
    setInspectMode(false);

    let engine: SurvivalHorrorSandbox | null = null;
    let gone = false;
    setHud(INITIAL_HUD);
    setLoading({ done: 0, text: 'A abrir' });
    prepare(level, (done, text) => !gone && setLoading({ done, text })).then(() => {
      if (gone) return;
      engine = new SurvivalHorrorSandbox(el, paramsRef.current, {
        onHudState: (snap) => setHud(snap),
        onActionToggle: (patch) => onUpdateParamsRef.current(patch),
        onContextLostChange: (lost) => setContextLost(lost),
        onInspectModeChange: (inspecting) => setInspectMode(inspecting),
        onToggleStudioDrawer: () => toggleStudioRef.current(),
      }, level, baixaData);
      engineRef.current = engine;
      syncSave();

      setLoading(null);
      firme();
      if (startWhenReady.current) {
        startWhenReady.current = false;
        engine.startNewGame();
      }
      if (import.meta.env.DEV) Object.assign(window, { jogo: engine });
    }).catch((err) => {
      if (gone) return;
      setLoading(null);
      setWebglError(
        err instanceof Error
          ? err.message
          : 'Não foi possível inicializar o contexto WebGL do jogo 3D.'
      );
    });

    return () => {
      gone = true;
      engine?.dispose();
      engineRef.current = null;
    };
  }, [mountNonce, level, syncSave]);

  useEffect(() => { if (hud.phase !== 'playing') syncSave(); }, [hud.phase, syncSave]);
  const handleStoryOption = useCallback((k: 'help' | 'softFlash', on: boolean) => { engineRef.current?.setStoryOption(k, on); syncSave(); }, [syncSave]);

  // Push studio lighting/PBR parameter edits into live engine without re-mounting WebGL
  useEffect(() => {
    engineRef.current?.updateParams(params);
  }, [params]);

  const handleStartGame = useCallback(() => {
    setStudioOpen(false);
    engineRef.current?.startNewGame();
  }, []);

  const handleResume = useCallback(() => {
    setStudioOpen(false);
    engineRef.current?.setPhase('playing');
  }, []);

  const handleReturnTitle = useCallback(() => {
    setStudioOpen(false);
    engineRef.current?.setPhase('title');
  }, []);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.equipWeapon(id);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0a0d0f] text-[#e6ecef]">
      {/* Dedicated isolated WebGL canvas container (never tears down on HUD updates) */}
      <div
        ref={mountRef}
        data-testid="game-viewport"
        className="w-full h-full"
      />

      {/* WebGL Error / Context-Lost Recovery Overlay */}
      {(webglError || contextLost) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#0a0d0f]/95">
          <div className="max-w-md border border-[#2c363d] bg-[#14181b] p-6 space-y-3">
            <h2 className="font-display font-semibold text-[18px] text-[#eef3f5]">
              {contextLost ? 'Contexto WebGL Interrompido' : 'Viewport 3D Indisponível'}
            </h2>
            <p className="text-[13px] text-[#9ca8b1]">
              {webglError ??
                'O browser suspendeu temporariamente o contexto gráfico WebGL. Clica abaixo para reinicializar.'}
            </p>
            <button
              type="button"
              onClick={() => setMountNonce((n) => n + 1)}
              className="px-4 py-2 rounded-sm bg-[#d99b38] hover:bg-[#e5aa49] text-[#0e1113] font-semibold text-[13px] transition-colors cursor-pointer"
            >
              Reinicializar Jogo 3D
            </button>
          </div>
        </div>
      )}

      {loading && !webglError && (
        <div role="status" className="fixed inset-0 z-40 flex items-end bg-[#0a0d0f] p-6 sm:p-10">
          <div className="w-full max-w-[420px]">
            <div className="font-display font-bold text-[22px] text-[#eef3f5]">{level === 'baixa' ? 'Baixa de Lisboa' : level === 'preia' ? 'Preia-Mar' : 'Hospital São Lázaro'}</div>
            <p className="mt-1 text-[14px] text-[#aebcc5]">{loading.text}</p>
            <div className="mt-3 h-1 bg-[#1f282d]"><div className="h-full bg-[#d99b38] transition-[width] duration-300" style={{ width: `${loading.done * 100}%` }} /></div>
          </div>
        </div>
      )}

      {/* Title Screen (Diegetic In-World Awakening) */}
      {hud.phase === 'title' && !studioOpen && !loading && !webglError && (
        <TitleScreenOverlay
          level={level}
          onLevel={setLevel}
          onStart={handleStartGame}
          story={save}
          onChapter={(c, p) => { setStudioOpen(false); engineRef.current?.playStory(c, p); }}
          onStoryOption={handleStoryOption}
          onOpenStudio={handleOpenStudio}
        />
      )}

      {/* Live Playing HUD (100% full-bleed viewport, >= 88% clear playfield) */}
      {hud.phase === 'playing' && !studioOpen && hud.story && (
        <StoryOverlay hud={hud} story={hud.story} onPause={() => engineRef.current?.setPhase('paused')} onSkip={() => engineRef.current?.skipFilm()} onWatch={() => engineRef.current?.raiseWatch()} />
      )}
      {hud.phase === 'playing' && !studioOpen && (!hud.story || (hud.story.help && !hud.story.film && !hud.story.clean)) && (
        <PlayingHudOverlay
          hud={hud}
          minimap={level === 'preia' ? <></> : level === 'baixa' && baixaData ? <BaixaMinimap data={baixaData} hud={hud} /> : null}
          onSelectWeapon={handleSelectWeapon}
          onUseMedkit={() => engineRef.current?.useMedkit()}
          onToggleFlashlight={() =>
            handleUpdateParams({ flashlightEnabled: !params.flashlightEnabled })
          }
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.setPhase('paused')}
          onLockPointer={() => engineRef.current?.requestPointerLock()}
          onOpenStudio={handleOpenStudio}
        />
      )}

      {hud.phase === 'playing' && !studioOpen && !hud.story?.film && hud.story?.fade !== 'cut' && <TouchControls engine={engineRef} hud={hud} />}

      {/* Single Focused Modal for Paused / Victory / Game Over */}
      {!studioOpen && (
        <StatusModalOverlay
          level={level}
          hud={hud}
          onResume={handleResume}
          onRestart={handleStartGame}
          onStoryOption={handleStoryOption}
          softFlash={save?.softFlash}
          onReturnTitle={handleReturnTitle}
          onOpenStudio={handleOpenStudio}
        />
      )}

      {/* Optional Slide-Over Drawer for GDD & UE5 Studio Reference */}
      {studioOpen && (
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="GDD Interativo e Estúdio UE5"
          className="fixed top-0 right-0 bottom-0 z-40 w-full max-w-[680px] bg-[#14181b] border-l border-[#2a333a] flex flex-col shadow-[-12px_0_36px_rgba(0,0,0,0.65)]"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#242b30] bg-[#101417]">
            <div className="flex items-center gap-1 overflow-x-auto">
              {STUDIO_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveModule(tab.id)}
                  className={`px-3 py-1.5 rounded-sm text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeModule === tab.id
                      ? 'bg-[#241e15] text-[#f5d287] border border-[#d99b38]'
                      : 'text-[#9eb0ba] hover:text-[#eef3f5] border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => engineRef.current?.setInspectMode(!inspectMode)}
                className={`px-2.5 py-1.5 rounded-sm border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  inspectMode
                    ? 'border-[#d99b38] bg-[#241e15] text-[#f5d287]'
                    : 'border-[#2c363d] bg-[#181e22] text-[#cbd5dc] hover:border-[#d99b38]'
                }`}
              >
                <Orbit className="w-3.5 h-3.5 text-[#d99b38]" />
                <span>{inspectMode ? 'Sair 360°' : 'Sobrevivente 360°'}</span>
              </button>

              <button
                type="button"
                onClick={handleCloseStudio}
                aria-label="Fechar painel GDD"
                className="p-1.5 rounded-sm border border-[#2c363d] bg-[#181e22] hover:border-[#d99b38] text-[#dce5ea] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto ue-scroll px-5 py-6">
            {activeModule === 'gdd' && <GddModule onUpdateParams={handleUpdateParams} />}
            {activeModule === 'render' && (
              <RenderModule
                params={params}
                onUpdate={handleUpdateParams}
                checklist={checklist}
                onToggleChecklist={handleToggleChecklist}
              />
            )}
            {activeModule === 'lighting' && (
              <LightingModule params={params} onUpdate={handleUpdateParams} />
            )}
            {activeModule === 'pbr' && (
              <MaterialGraphModule params={params} onUpdate={handleUpdateParams} />
            )}
            {activeModule === 'camera' && (
              <CameraCppModule params={params} onUpdate={handleUpdateParams} />
            )}
          </div>
        </aside>
      )}
    </main>
  );
}

export default App;
