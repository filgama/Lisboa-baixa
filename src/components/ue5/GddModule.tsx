import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type { Ue5SceneParams } from '../../ue5/types';
import {
  CORE_LOOP_PHASES,
  CRAFTING_RECIPES,
  DIEGETIC_CUES,
  GDD_META,
  MVP_ZONES,
  buildOccupancyGrid,
  computeInventoryStats,
  createInitialInventory,
  executeCraftingRecipe,
  generateGddMarkdown,
  getItemDimensions,
  loadSavedInventory,
  moveInventoryItem,
  rotateInventoryItem,
  saveInventory,
  tryPickupInsulinCooler,
  type CoreLoopPhaseId,
  type DiegeticAudioCueId,
  type DiegeticChannel,
  type GddSectionId,
  type InventoryItem,
} from '../../ue5/gddLogic';
import { playDiegeticAudioCue } from '../../ue5/gddAudio';
import { CoreLoopInventoryTab } from './gdd/CoreLoopInventoryTab';
import { DiegesisArtTab } from './gdd/DiegesisArtTab';
import { MvpFloorplanTab } from './gdd/MvpFloorplanTab';

interface GddModuleProps {
  onUpdateParams: (patch: Partial<Ue5SceneParams>) => void;
}

export const GddModule: React.FC<GddModuleProps> = ({ onUpdateParams }) => {
  const [section, setSection] = useState<GddSectionId>('loop');
  const [activePhaseId, setActivePhaseId] = useState<CoreLoopPhaseId>('explore');

  // Playable 6x4 Inventory + Real-Time Crafting Simulator State
  const [items, setItems] = useState<InventoryItem[]>(() => loadSavedInventory());
  const [selectedItemId, setSelectedItemId] = useState<string | null>('item-pistol');
  const [inventoryFeedback, setInventoryFeedback] = useState<string>(
    'Seleciona um item e clica numa célula livre para reorganizar, ou combina componentes em tempo real.'
  );

  // Diegetic Art & 3D Audio Lab State
  const [channelFilter, setChannelFilter] = useState<'all' | DiegeticChannel>('all');
  const [audioPan, setAudioPan] = useState<-1 | 0 | 1>(-1);
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [appliedSceneLabel, setAppliedSceneLabel] = useState<string | null>(null);

  // 10-Min MVP Floorplan & Lightbox State
  const [activeZoneId, setActiveZoneId] = useState<string>('corridor');
  const [copiedMd, setCopiedMd] = useState(false);
  const [sheetLightboxOpen, setSheetLightboxOpen] = useState(false);

  // Tracked timers so rapid re-clicks and unmounts never leak or stomp newer states
  const audioTimerRef = useRef<number | null>(null);
  const sceneTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const downloadTimerRef = useRef<number | null>(null);
  const closeLightboxBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioTimerRef.current !== null) window.clearTimeout(audioTimerRef.current);
      if (sceneTimerRef.current !== null) window.clearTimeout(sceneTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (downloadTimerRef.current !== null) window.clearTimeout(downloadTimerRef.current);
    };
  }, []);

  useEffect(() => {
    saveInventory(items);
  }, [items]);

  // Keyboard shortcut: Escape closes turnaround lightbox & restores focus cleanly
  useEffect(() => {
    if (!sheetLightboxOpen) return;
    closeLightboxBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSheetLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheetLightboxOpen]);

  // Keyboard shortcut: press R to rotate selected item when viewing Core Loop / Inventory
  useEffect(() => {
    if (section !== 'loop' || sheetLightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyR' && selectedItemId) {
        setItems((prev) => {
          const res = rotateInventoryItem(prev, selectedItemId);
          setInventoryFeedback(
            res.rotated
              ? 'Item rodado 90° na grelha 6×4.'
              : res.reason ?? 'Não foi possível rodar o item.'
          );
          return res.items;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [section, selectedItemId, sheetLightboxOpen]);

  const occupancy = useMemo(() => buildOccupancyGrid(items), [items]);
  const stats = useMemo(() => computeInventoryStats(items), [items]);
  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? null,
    [items, selectedItemId]
  );

  const activePhase = useMemo(
    () => CORE_LOOP_PHASES.find((p) => p.id === activePhaseId) ?? CORE_LOOP_PHASES[0],
    [activePhaseId]
  );

  const activeZone = useMemo(
    () => MVP_ZONES.find((z) => z.id === activeZoneId) ?? MVP_ZONES[0],
    [activeZoneId]
  );

  const filteredCues = useMemo(
    () =>
      channelFilter === 'all'
        ? DIEGETIC_CUES
        : DIEGETIC_CUES.filter((c) => c.channel === channelFilter),
    [channelFilter]
  );

  const handleCellClick = (cx: number, cy: number) => {
    const occupantId = occupancy[cy][cx];
    if (occupantId) {
      setSelectedItemId(occupantId);
      const found = items.find((i) => i.id === occupantId);
      if (found) {
        const dims = getItemDimensions(found);
        setInventoryFeedback(
          `${found.name} (${dims.w}×${dims.h}) selecionado — clica numa célula vazia para mover ou prime Rodar 90°.`
        );
      }
      return;
    }

    if (!selectedItemId) return;
    const res = moveInventoryItem(items, selectedItemId, cx, cy);
    setItems(res.items);
    setInventoryFeedback(
      res.moved ? `Item movido para [${cx + 1}, ${cy + 1}].` : res.reason ?? 'Posição bloqueada.'
    );
  };

  const handleRotateSelected = () => {
    if (!selectedItemId) return;
    const res = rotateInventoryItem(items, selectedItemId);
    setItems(res.items);
    setInventoryFeedback(
      res.rotated ? 'Item rodado 90° na grelha.' : res.reason ?? 'Rotação bloqueada.'
    );
  };

  const handleDiscardSelected = () => {
    if (!selectedItem) return;
    if (selectedItem.templateId === 'pistol' || selectedItem.templateId === 'keycard') {
      setInventoryFeedback('Item essencial da demo — não pode ser descartado.');
      return;
    }
    const next = items.filter((i) => i.id !== selectedItem.id);
    setItems(next);
    setSelectedItemId(next[0]?.id ?? null);
    setInventoryFeedback(
      `${selectedItem.name} abandonado no corredor para abrir ${selectedItem.w * selectedItem.h} células.`
    );
  };

  const handleCraft = (recipeId: 'bandage' | 'molotov' | 'shiv') => {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    const res = executeCraftingRecipe(items, recipe);
    setItems(res.items);
    setInventoryFeedback(res.message);
    if (res.crafted) {
      const newest = res.items[res.items.length - 1];
      if (newest) setSelectedItemId(newest.id);
    }
  };

  const handlePickupInsulin = () => {
    const res = tryPickupInsulinCooler(items);
    setItems(res.items);
    setInventoryFeedback(res.message);
    if (res.pickedUp) {
      setSelectedItemId('item-insulin-cooler');
    }
  };

  const handleResetInventory = () => {
    const fresh = createInitialInventory();
    setItems(fresh);
    setSelectedItemId('item-pistol');
    setInventoryFeedback('Mochila inicial da Sala de Triagem reposta (18/24 células ocupadas).');
  };

  const handlePlayCue = (cueId: DiegeticAudioCueId) => {
    playDiegeticAudioCue(cueId, audioPan);
    if (audioTimerRef.current !== null) window.clearTimeout(audioTimerRef.current);
    setActiveAudioId(cueId);
    audioTimerRef.current = window.setTimeout(() => {
      setActiveAudioId((cur) => (cur === cueId ? null : cur));
      audioTimerRef.current = null;
    }, 950);
  };

  const handleApplyScene = (patch: Partial<Ue5SceneParams>, label: string) => {
    onUpdateParams(patch);
    if (sceneTimerRef.current !== null) window.clearTimeout(sceneTimerRef.current);
    setAppliedSceneLabel(label);
    sceneTimerRef.current = window.setTimeout(() => {
      setAppliedSceneLabel((cur) => (cur === label ? null : cur));
      sceneTimerRef.current = null;
    }, 1800);
  };

  const handleCopyMarkdown = async () => {
    const md = generateGddMarkdown(items);
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      // fallback ignored in restricted clipboard contexts
    }
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    setCopiedMd(true);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedMd(false);
      copyTimerRef.current = null;
    }, 1800);
  };

  const handleDownloadMarkdown = () => {
    const md = generateGddMarkdown(items);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'GDD_Silencio_Humido_MVP_10min.md';
    a.click();
    if (downloadTimerRef.current !== null) window.clearTimeout(downloadTimerRef.current);
    downloadTimerRef.current = window.setTimeout(() => {
      URL.revokeObjectURL(url);
      downloadTimerRef.current = null;
    }, 250);
  };

  return (
    <div className="space-y-6">
      {/* Header & Creative Hook */}
      <header className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono text-[#d99b38] tracking-wide">
            Pilar 05 · Creative Direction · {GDD_META.workingTitle}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#181d21] border border-[#242b30] hover:border-[#3c4850] text-[11px] font-medium text-[#e6ecef] whitespace-nowrap transition-colors"
            >
              {copiedMd ? <Check className="w-3.5 h-3.5 text-[#5aa469]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedMd ? 'GDD Copiado' : 'Copiar GDD (.md)'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#181d21] border border-[#242b30] hover:border-[#3c4850] text-[11px] font-medium text-[#e6ecef] whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar .md</span>
            </button>
          </div>
        </div>

        <h1 className="font-display text-2xl font-bold tracking-tight text-[#e6ecef] text-balance">
          Game Design Document: Survival Horror Claustrofóbico
        </h1>
        <p className="text-[13.5px] leading-relaxed text-[#9ca8b0]">{GDD_META.emotionalHook}</p>

        {/* Sub-section Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Secções do GDD"
          className="grid grid-cols-3 gap-1 p-1 bg-[#14181b] border border-[#242b30] rounded-lg pt-1"
        >
          {(
            [
              { id: 'loop', label: 'Core Loop & Mala' },
              { id: 'diegesis', label: 'Arte, Som 3D & HUD' },
              { id: 'mvp', label: 'Planta MVP 10 Min' },
            ] as const
          ).map((tab) => {
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSection(tab.id)}
                className={`px-2.5 py-2 text-[12px] font-medium rounded-md whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#20272c] text-[#e6ecef] border border-[#3a454d]'
                    : 'text-[#8e9ba4] hover:text-[#e6ecef] border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {section === 'loop' && (
        <CoreLoopInventoryTab
          activePhase={activePhase}
          onSelectPhase={setActivePhaseId}
          items={items}
          occupancy={occupancy}
          stats={stats}
          selectedItem={selectedItem}
          selectedItemId={selectedItemId}
          inventoryFeedback={inventoryFeedback}
          onCellClick={handleCellClick}
          onRotateSelected={handleRotateSelected}
          onDiscardSelected={handleDiscardSelected}
          onPickupInsulin={handlePickupInsulin}
          onResetInventory={handleResetInventory}
          onCraft={handleCraft}
        />
      )}

      {section === 'diegesis' && (
        <DiegesisArtTab
          channelFilter={channelFilter}
          onSelectChannel={setChannelFilter}
          audioPan={audioPan}
          onSelectAudioPan={setAudioPan}
          filteredCues={filteredCues}
          activeAudioId={activeAudioId}
          appliedSceneLabel={appliedSceneLabel}
          onPlayCue={handlePlayCue}
          onApplyScene={handleApplyScene}
          onOpenSheetLightbox={() => setSheetLightboxOpen(true)}
        />
      )}

      {section === 'mvp' && (
        <MvpFloorplanTab
          activeZone={activeZone}
          onSelectZone={setActiveZoneId}
          appliedSceneLabel={appliedSceneLabel}
          onApplyScene={handleApplyScene}
        />
      )}

      {/* Full-Screen Production Turnaround Lightbox */}
      {sheetLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ficha de Produção do Protagonista Tomás"
          onClick={() => setSheetLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0d0f]/95 p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-6xl w-full bg-[#14181b] border border-[#2e3840] rounded-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#242b30]">
              <span className="font-mono text-[12px] text-[#d99b38]">
                Ficha de Produção · Tomás (Frente · Perfis · Costas)
              </span>
              <button
                ref={closeLightboxBtnRef}
                type="button"
                onClick={() => setSheetLightboxOpen(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1d2328] border border-[#2c363e] hover:border-[#d99b38] text-[12px] text-[#e6ecef] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Fechar (Esc)</span>
              </button>
            </div>
            <div className="p-2 bg-[#0e1113]">
              <img
                src="./assets/aistudio/C00FA201-EC06-4FF6-BC73-9A6D17A21737_8937d9ed.jpeg"
                alt="Ficha de produção da personagem principal Tomás em quatro vistas"
                referrerPolicy="no-referrer"
                className="w-full max-h-[82vh] object-contain mx-auto block"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
