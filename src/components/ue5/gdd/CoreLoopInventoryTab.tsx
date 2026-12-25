import React from 'react';
import { Flame, Hammer, PackagePlus, RotateCcw, RotateCw, Trash2 } from 'lucide-react';
import {
  CORE_LOOP_PHASES,
  CRAFTING_RECIPES,
  GRID_COLS,
  GRID_ROWS,
  canCraftRecipe,
  canPlaceRect,
  getItemDimensions,
  type CoreLoopPhase,
  type CoreLoopPhaseId,
  type InventoryCategory,
  type InventoryItem,
} from '../../../ue5/gddLogic';

const CATEGORY_STYLE: Record<
  InventoryCategory,
  { bg: string; border: string; text: string; label: string }
> = {
  weapon: {
    bg: 'bg-[#2a1e1a]',
    border: 'border-[#7a4b38]',
    text: 'text-[#f0c7a8]',
    label: 'Arma',
  },
  ammo: {
    bg: 'bg-[#282319]',
    border: 'border-[#7c6434]',
    text: 'text-[#ebd093]',
    label: 'Munição',
  },
  component: {
    bg: 'bg-[#1c2529]',
    border: 'border-[#3c5663]',
    text: 'text-[#b7d3e0]',
    label: 'Componente',
  },
  consumable: {
    bg: 'bg-[#1b2720]',
    border: 'border-[#3d6346]',
    text: 'text-[#b6dec0]',
    label: 'Consumível',
  },
  key_item: {
    bg: 'bg-[#2c2516]',
    border: 'border-[#d99b38]',
    text: 'text-[#f6d186]',
    label: 'Item-Chave',
  },
};

export interface CoreLoopInventoryTabProps {
  activePhase: CoreLoopPhase;
  onSelectPhase: (id: CoreLoopPhaseId) => void;
  items: InventoryItem[];
  occupancy: (string | null)[][];
  stats: {
    usedCells: number;
    totalCells: number;
    occupancyPct: number;
    acousticProfile: string;
    hasInsulin: boolean;
  };
  selectedItem: InventoryItem | null;
  selectedItemId: string | null;
  inventoryFeedback: string;
  onCellClick: (cx: number, cy: number) => void;
  onRotateSelected: () => void;
  onDiscardSelected: () => void;
  onPickupInsulin: () => void;
  onResetInventory: () => void;
  onCraft: (recipeId: 'bandage' | 'molotov' | 'shiv') => void;
}

export const CoreLoopInventoryTab: React.FC<CoreLoopInventoryTabProps> = ({
  activePhase,
  onSelectPhase,
  items,
  occupancy,
  stats,
  selectedItem,
  selectedItemId,
  inventoryFeedback,
  onCellClick,
  onRotateSelected,
  onDiscardSelected,
  onPickupInsulin,
  onResetInventory,
  onCraft,
}) => {
  return (
    <div className="space-y-6">
      {/* Interactive 4-Phase Core Loop & Tension Curve */}
      <section className="bg-[#14181b] border border-[#242b30] rounded-lg p-4 space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[15px] font-semibold text-[#e6ecef]">
            01. Core Loop e Gestão de Tensão
          </h2>
          <span className="text-[11px] font-mono tabular-nums text-[#8e9ba4]">
            4 fases cíclicas · tensão variável
          </span>
        </div>

        {/* Clickable 4-Phase Step Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {CORE_LOOP_PHASES.map((phase) => {
            const isSelected = phase.id === activePhase.id;
            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => onSelectPhase(phase.id)}
                className={`text-left p-2.5 rounded border transition-colors ${
                  isSelected
                    ? 'bg-[#1d2429] border-[#d99b38] text-[#e6ecef]'
                    : 'bg-[#111518] border-[#242b30] text-[#9ca8b0] hover:border-[#37424a]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span className={isSelected ? 'text-[#d99b38]' : 'text-[#7b8891]'}>
                    {phase.step}
                  </span>
                  <span className="text-[#8e9ba4]">{phase.tensionLevel}%</span>
                </div>
                <div className="mt-1 text-[12px] font-semibold leading-snug text-[#e6ecef]">
                  {phase.title.split('&')[0].trim()}
                </div>
                <div className="mt-1.5 h-1 w-full bg-[#20272c] rounded overflow-hidden">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${phase.tensionLevel}%`,
                      backgroundColor:
                        phase.tensionLevel >= 80
                          ? '#c2544a'
                          : phase.tensionLevel >= 55
                            ? '#d99b38'
                            : '#4e7a52',
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Phase Breakdown */}
        <div className="bg-[#101417] border border-[#242b30] rounded p-3.5 space-y-2.5 text-[12.5px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20272c] pb-2">
            <span className="font-semibold text-[#e6ecef]">
              {activePhase.step}. {activePhase.title}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[#8e9ba4]">
              {activePhase.durationShare} · Pressão {activePhase.tensionLevel}/100
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] font-mono text-[#d99b38] mb-0.5">ADN The Last of Us</div>
              <p className="text-[#b8c4cc] leading-relaxed">{activePhase.tlouPillar}</p>
            </div>
            <div>
              <div className="text-[11px] font-mono text-[#76a5b8] mb-0.5">ADN Resident Evil</div>
              <p className="text-[#b8c4cc] leading-relaxed">{activePhase.rePillar}</p>
            </div>
          </div>

          <div className="pt-2 border-t border-[#20272c] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] font-mono text-[#8e9ba4] mb-0.5">Decisão Tática</div>
              <p className="text-[#d6e0e6] leading-relaxed">{activePhase.playerDecision}</p>
            </div>
            <div>
              <div className="text-[11px] font-mono text-[#c2544a] mb-0.5">Custo de Erro</div>
              <p className="text-[#c5b5b4] leading-relaxed">{activePhase.failureConsequence}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Playable Resident Evil 6x4 Inventory + TLOU Real-Time Crafting Simulator */}
      <section className="bg-[#14181b] border border-[#242b30] rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-[15px] font-semibold text-[#e6ecef]">
            Simulador Interativo: Mochila 6×4 + Crafting em Tempo Real
          </h2>
          <div className="text-[11px] font-mono tabular-nums text-[#8e9ba4]">
            {stats.usedCells}/{stats.totalCells} células ({stats.occupancyPct}%) · Risco:{' '}
            <span
              className={
                stats.acousticProfile === 'Arriscado'
                  ? 'text-[#d9746b]'
                  : stats.acousticProfile === 'Moderado'
                    ? 'text-[#d99b38]'
                    : 'text-[#6eb87c]'
              }
            >
              {stats.acousticProfile}
            </span>
          </div>
        </div>

        {/* 6x4 Interactive Attache Case Grid */}
        <div className="space-y-3">
          <div
            className="relative grid gap-1 p-2 bg-[#0d1012] border border-[#262e34] rounded-md select-none"
            style={{
              gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${GRID_ROWS}, 48px)`,
            }}
          >
            {/* Background clickable grid cells */}
            {Array.from({ length: GRID_ROWS }).map((_, cy) =>
              Array.from({ length: GRID_COLS }).map((__, cx) => {
                const occupantId = occupancy[cy][cx];
                const canDropHere =
                  !occupantId &&
                  selectedItem !== null &&
                  canPlaceRect(
                    items,
                    cx,
                    cy,
                    getItemDimensions(selectedItem).w,
                    getItemDimensions(selectedItem).h,
                    selectedItem.id
                  );
                return (
                  <button
                    key={`cell-${cx}-${cy}`}
                    type="button"
                    aria-label={`Célula ${cx + 1},${cy + 1}${occupantId ? ' ocupada' : ' livre'}`}
                    onClick={() => onCellClick(cx, cy)}
                    style={{ gridColumn: cx + 1, gridRow: cy + 1 }}
                    className={`rounded-sm border transition-colors ${
                      canDropHere
                        ? 'bg-[#161e22] border-[#39505c] hover:border-[#d99b38] hover:bg-[#1e2629]'
                        : 'bg-[#111518] border-[#1c2227]'
                    }`}
                  />
                );
              })
            )}

            {/* Rendered Inventory Items spanning w x h cells */}
            {items.map((item) => {
              const { w, h } = getItemDimensions(item);
              const style = CATEGORY_STYLE[item.category];
              const isSelected = item.id === selectedItemId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onCellClick(item.x, item.y)}
                  style={{
                    gridColumn: `${item.x + 1} / span ${w}`,
                    gridRow: `${item.y + 1} / span ${h}`,
                  }}
                  className={`z-10 flex flex-col justify-between p-1.5 rounded border text-left transition-all ${style.bg} ${
                    isSelected
                      ? 'border-[#d99b38] ring-1 ring-[#d99b38]/60'
                      : `${style.border} hover:border-[#9eb0bc]`
                  }`}
                >
                  <div className="flex items-start justify-between gap-1 w-full">
                    <span
                      className={`text-[11px] font-semibold leading-tight truncate ${style.text}`}
                    >
                      {item.shortLabel}
                    </span>
                    <span className="text-[9.5px] font-mono tabular-nums text-[#8e9ba4] shrink-0">
                      {w}×{h}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[9.5px] font-mono tabular-nums text-[#8e9ba4]">
                    <span>{style.label}</span>
                    {item.quantity !== undefined && <span>×{item.quantity}</span>}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Item Controls + Insulin Pickup Dilemma */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRotateSelected}
              disabled={!selectedItem || selectedItem.w === selectedItem.h}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1a2025] border border-[#2c353c] hover:border-[#d99b38] disabled:opacity-40 text-[12px] font-medium text-[#e6ecef] whitespace-nowrap transition-colors"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Rodar 90° (R)</span>
            </button>
            <button
              type="button"
              onClick={onDiscardSelected}
              disabled={
                !selectedItem ||
                selectedItem.templateId === 'pistol' ||
                selectedItem.templateId === 'keycard'
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1a2025] border border-[#2c353c] hover:border-[#c2544a] disabled:opacity-40 text-[12px] font-medium text-[#e6ecef] whitespace-nowrap transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Descartar</span>
            </button>
            <button
              type="button"
              onClick={onPickupInsulin}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-semibold text-[12px] whitespace-nowrap transition-colors ${
                stats.hasInsulin
                  ? 'bg-[#213325] border border-[#4e7a52] text-[#a9dfb2]'
                  : 'bg-[#d99b38] hover:bg-[#e5aa49] text-[#0e1113]'
              }`}
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span>
                {stats.hasInsulin ? 'Insulina (2×2) Segura' : 'Recolher Insulina (2×2)'}
              </span>
            </button>
            <button
              type="button"
              onClick={onResetInventory}
              className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#181d21] border border-[#242b30] hover:border-[#3c4850] text-[12px] text-[#9ca8b0] hover:text-[#e6ecef] whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Repor</span>
            </button>
          </div>

          {/* Live Feedback Bar */}
          <div className="px-3 py-2 rounded bg-[#101417] border border-[#22292f] text-[12px] text-[#b9c6ce] leading-relaxed">
            {selectedItem ? (
              <span>
                <strong className="text-[#e6ecef]">{selectedItem.name}:</strong>{' '}
                {selectedItem.description} —{' '}
                <span className="text-[#d99b38]">{inventoryFeedback}</span>
              </span>
            ) : (
              <span>{inventoryFeedback}</span>
            )}
          </div>
        </div>

        {/* Real-Time TLOU Crafting Bar */}
        <div className="pt-3 border-t border-[#22292f] space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[12.5px] font-semibold text-[#e6ecef]">
              Crafting em Tempo Real (Sem Pausa do Mundo)
            </h3>
            <span className="text-[11px] font-mono text-[#8e9ba4]">
              Consome ingredientes e liberta espaço
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {CRAFTING_RECIPES.map((recipe) => {
              const available = canCraftRecipe(items, recipe);
              return (
                <button
                  key={recipe.id}
                  type="button"
                  disabled={!available}
                  onClick={() => onCraft(recipe.id)}
                  className={`text-left p-2.5 rounded border transition-colors ${
                    available
                      ? 'bg-[#181e23] border-[#34414a] hover:border-[#d99b38]'
                      : 'bg-[#111518] border-[#1f252a] opacity-45 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[12px] font-semibold text-[#e6ecef] inline-flex items-center gap-1.5">
                      {recipe.id === 'molotov' ? (
                        <Flame className="w-3.5 h-3.5 text-[#d99b38]" />
                      ) : (
                        <Hammer className="w-3.5 h-3.5 text-[#76a5b8]" />
                      )}
                      <span>{recipe.result.shortLabel}</span>
                    </span>
                    <span className="text-[10.5px] font-mono tabular-nums text-[#d99b38]">
                      {recipe.craftSeconds.toFixed(1)}s
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#8e9ba4]">
                    {recipe.ingredients[0] === 'alcohol' ? 'Álcool + Pano' : 'Lâmina + Fita'} ·{' '}
                    {recipe.result.w}×{recipe.result.h}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
