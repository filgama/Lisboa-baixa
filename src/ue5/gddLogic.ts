import type { Ue5SceneParams } from './types';

export type GddSectionId = 'loop' | 'diegesis' | 'mvp';

export type CoreLoopPhaseId = 'explore' | 'encounter' | 'craft' | 'relief';

export type InventoryCategory = 'weapon' | 'ammo' | 'component' | 'consumable' | 'key_item';

export interface InventoryItem {
  id: string;
  templateId: string;
  name: string;
  shortLabel: string;
  category: InventoryCategory;
  w: number;
  h: number;
  x: number;
  y: number;
  rotated: boolean;
  quantity?: number;
  noiseWeight: number; // 0..10 acoustic risk
  description: string;
}

export interface CraftingRecipe {
  id: 'bandage' | 'molotov' | 'shiv';
  name: string;
  ingredients: [string, string]; // templateIds
  result: Omit<InventoryItem, 'id' | 'x' | 'y' | 'rotated'>;
  craftSeconds: number;
  acousticAlert: string;
  tacticalNote: string;
}

export interface CoreLoopPhase {
  id: CoreLoopPhaseId;
  step: string;
  title: string;
  durationShare: string;
  tensionLevel: number; // 0..100
  tlouPillar: string;
  rePillar: string;
  playerDecision: string;
  failureConsequence: string;
}

export type DiegeticChannel = 'lighting' | 'audio' | 'decay';

export type DiegeticAudioCueId = 'water_steps' | 'cordyceps_click' | 'bottle_shatter' | 'refuge_heartbeat';

export interface DiegeticCueSpec {
  id: string;
  channel: DiegeticChannel;
  title: string;
  replacesHud: string;
  signalInWorld: string;
  playerRead: string;
  audioCueId?: DiegeticAudioCueId;
  scenePatch?: Partial<Ue5SceneParams>;
  scenePresetLabel?: string;
}

export interface MvpZoneSpec {
  id: string;
  code: string;
  name: string;
  timeWindow: string;
  durationMin: number;
  tensionPeak: number; // 0..100
  phaseType: 'refuge' | 'stealth' | 'puzzle' | 'climax' | 'escape';
  phaseLabel: string;
  emotionalBeat: string;
  enemies: string;
  environmentalPuzzle: string;
  lootBudget: string[];
  audioSignature: string;
  scenePatch: Partial<Ue5SceneParams>;
  mapRect: { x: number; y: number; w: number; h: number };
}

export interface ScopeCutItem {
  area: string;
  includedInMvp: string;
  cutFromMvp: string;
  rationale: string;
}

export const GRID_COLS = 6;
export const GRID_ROWS = 4;

export const GDD_META = {
  workingTitle: 'SILÊNCIO HÚMIDO',
  subtitle: 'Vertical Slice Survival Horror · Ala B — Hospital São Lázaro',
  emotionalHook:
    'Tomás infiltra-se na ala inundada de um hospital abandonado para recuperar insulina refrigerada para Clara, jovem diabética e ferida que aguarda trancada na sala de triagem.',
  pillars: [
    {
      label: 'Escassez & Stealth Tátil (TLOU)',
      detail: 'Cada bala conta; garrafas distraem, crafting acontece em tempo real na mochila e o combate frontal é sempre o último recurso.',
    },
    {
      label: 'Inventário Espacial & Puzzles (RE)',
      detail: 'Mala de grelha 6×4 obriga a decisões físicas ao carregar itens-chave volumosos (Caixa Térmica 2×2) e atalhos em circuito fechado.',
    },
    {
      label: 'Terror Diegético Sem HUD',
      detail: 'A luz fria, as ondas nas poças, o ruído binaural 3D e a postura do corpo comunicam perigo sem minimapas nem barras flutuantes.',
    },
  ],
};

export const CORE_LOOP_PHASES: CoreLoopPhase[] = [
  {
    id: 'explore',
    step: '01',
    title: 'Exploração & Leitura Ambiental',
    durationShare: '35% do ritmo',
    tensionLevel: 38,
    tlouPillar: 'Escuta atenta, leitura de pegadas, recolha de garrafas e componentes esparsos.',
    rePillar: 'Mapeamento mental do edifício fechado, portas trancadas por dentro e notas médicas.',
    playerDecision: 'Avançar pela água (mais curto, mas faz ruído) ou contornar pelas macas em silêncio.',
    failureConsequence: 'Passos descuidados na poça geram ondas audíveis que atraem patrulhas da enfermaria.',
  },
  {
    id: 'encounter',
    step: '02',
    title: 'Stealth / Combate Desesperado',
    durationShare: '25% do ritmo',
    tensionLevel: 88,
    tlouPillar: 'Desvio furtivo com lanterna apagada, arremesso de garrafa ou estilete silencioso.',
    rePillar: 'Tiros precisos de recuo pesado em corredores estreitos; desmembramento trava avanço.',
    playerDecision: 'Gastar 2 das últimas 5 balas 9mm ou arriscar passar a 2 metros no escuro absoluto.',
    failureConsequence: 'Disparo de arma ecoa pela abóbada do hospital e desperta o Clicker na farmácia.',
  },
  {
    id: 'craft',
    step: '03',
    title: 'Gestão Espacial 6×4 & Crafting Vulnerável',
    durationShare: '20% do ritmo',
    tensionLevel: 66,
    tlouPillar: 'Tomás ajoelha-se com a mochila aberta em tempo real (3–4s sem pausa do mundo).',
    rePillar: 'Grelha rígida 6×4: recolher a Caixa Térmica de Insulina (2×2) exige rodar ou sacrificar loot.',
    playerDecision: 'Usar o único frasco de Álcool para criar Bandagem (sobreviver) ou Molotov (limpar saída).',
    failureConsequence: 'Ficar sem espaço ou fabricar fora de cobertura deixa Tomás exposto a emboscadas.',
  },
  {
    id: 'relief',
    step: '04',
    title: 'Puzzle Ambiental & Válvula de Alívio',
    durationShare: '20% do ritmo',
    tensionLevel: 24,
    tlouPillar: 'Diálogo curto e humano com Clara no refúgio ancora o custo emocional da missão.',
    rePillar: 'Encaixar fusível industrial, restaurar energia e destrancar porta-atalho de regresso.',
    playerDecision: 'Ligar o gerador abre a Farmácia, mas o ruído elétrico altera a rota dos infetados.',
    failureConsequence: 'Ignorar o atalho obriga a regressar pelo corredor principal já inundado e alertado.',
  },
];

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'bandage',
    name: 'Bandagem Esterilizada',
    ingredients: ['alcohol', 'rag'],
    result: {
      templateId: 'bandage',
      name: 'Bandagem Esterilizada',
      shortLabel: 'Bandagem',
      category: 'consumable',
      w: 1,
      h: 1,
      quantity: 1,
      noiseWeight: 1,
      description: 'Estanca hemorragia em 3,2s (em tempo real, sem pausar ameaças próximas).',
    },
    craftSeconds: 3.2,
    acousticAlert: 'Baixo (rasgar pano — audível a 4m)',
    tacticalNote: 'Liberta 1 célula da grelha 6×4 ao fundir Álcool + Pano, mas consome o único Álcool do Molotov.',
  },
  {
    id: 'molotov',
    name: 'Cocktail Molotov',
    ingredients: ['alcohol', 'rag'],
    result: {
      templateId: 'molotov',
      name: 'Cocktail Molotov',
      shortLabel: 'Molotov',
      category: 'weapon',
      w: 1,
      h: 2,
      quantity: 1,
      noiseWeight: 9,
      description: 'Controlo de área letal contra Cordyceps; ilumina todo o corredor e alerta o piso inteiro.',
    },
    craftSeconds: 3.8,
    acousticAlert: 'Médio no fabrico · Extremo no impacto',
    tacticalNote: 'Mantém 2 células ocupadas (1×2), mas resolve o clímax da Farmácia sem gastar munição.',
  },
  {
    id: 'shiv',
    name: 'Estilete Improvisado',
    ingredients: ['blade', 'tape'],
    result: {
      templateId: 'shiv',
      name: 'Estilete Improvisado',
      shortLabel: 'Estilete',
      category: 'weapon',
      w: 1,
      h: 1,
      quantity: 1,
      noiseWeight: 0,
      description: 'Abate furtivo único ou defesa de emergência contra agarre de Clicker.',
    },
    craftSeconds: 2.6,
    acousticAlert: 'Silencioso (audível apenas a 2m)',
    tacticalNote: 'Fundir Lâmina + Fita liberta 1 célula e cria a única rede de segurança silenciosa da demo.',
  },
];

export const INSULIN_COOLER_TEMPLATE: Omit<InventoryItem, 'id' | 'x' | 'y' | 'rotated'> = {
  templateId: 'insulin_cooler',
  name: 'Caixa Térmica (Insulina)',
  shortLabel: 'Insulina 2×2',
  category: 'key_item',
  w: 2,
  h: 2,
  quantity: 1,
  noiseWeight: 3,
  description: 'Objetivo emocional da demo: ocupa 4 células fixas (2×2) e obriga a sacrificar recursos na Farmácia.',
};

export function createInitialInventory(): InventoryItem[] {
  return [
    {
      id: 'item-pistol',
      templateId: 'pistol',
      name: 'Pistola 9mm Oxidada',
      shortLabel: 'Pistola 9mm',
      category: 'weapon',
      w: 2,
      h: 1,
      x: 0,
      y: 0,
      rotated: false,
      quantity: 5,
      noiseWeight: 10,
      description: 'Carregador com 5 balas. Peso tátil e recuo forte; cada disparo ecoa na ala.',
    },
    {
      id: 'item-ammo',
      templateId: 'ammo_9mm',
      name: 'Caixa 9mm (3 un.)',
      shortLabel: '9mm ×3',
      category: 'ammo',
      w: 1,
      h: 1,
      x: 2,
      y: 0,
      rotated: false,
      quantity: 3,
      noiseWeight: 1,
      description: 'Munição escassa encontrada na gaveta de triagem.',
    },
    {
      id: 'item-fuse',
      templateId: 'fuse',
      name: 'Fusível Industrial 60A',
      shortLabel: 'Fusível',
      category: 'key_item',
      w: 1,
      h: 2,
      x: 3,
      y: 0,
      rotated: false,
      quantity: 1,
      noiseWeight: 2,
      description: 'Peça de puzzle ambiental para restaurar energia da Farmácia de Quarentena.',
    },
    {
      id: 'item-bottle',
      templateId: 'bottle',
      name: 'Garrafa de Vidro',
      shortLabel: 'Garrafa',
      category: 'consumable',
      w: 1,
      h: 2,
      x: 4,
      y: 0,
      rotated: false,
      quantity: 1,
      noiseWeight: 8,
      description: 'Ferramenta pura de stealth: atrai infetados para longe da porta ou atordoa.',
    },
    {
      id: 'item-alcohol',
      templateId: 'alcohol',
      name: 'Álcool Clínico 70%',
      shortLabel: 'Álcool',
      category: 'component',
      w: 1,
      h: 1,
      x: 0,
      y: 1,
      rotated: false,
      quantity: 1,
      noiseWeight: 1,
      description: 'Dilema clássico TLOU: fundir com Pano para Bandagem ou Molotov.',
    },
    {
      id: 'item-rag',
      templateId: 'rag',
      name: 'Pano de Gaze',
      shortLabel: 'Pano',
      category: 'component',
      w: 1,
      h: 1,
      x: 1,
      y: 1,
      rotated: false,
      quantity: 1,
      noiseWeight: 0,
      description: 'Tecido absorvente recolhido nas macas do corredor.',
    },
    {
      id: 'item-blade',
      templateId: 'blade',
      name: 'Lâmina de Bisturi',
      shortLabel: 'Lâmina',
      category: 'component',
      w: 1,
      h: 1,
      x: 2,
      y: 1,
      rotated: false,
      quantity: 1,
      noiseWeight: 0,
      description: 'Metade da receita para o Estilete Improvisado.',
    },
    {
      id: 'item-tape',
      templateId: 'tape',
      name: 'Fita Adesiva',
      shortLabel: 'Fita',
      category: 'component',
      w: 1,
      h: 1,
      x: 0,
      y: 2,
      rotated: false,
      quantity: 1,
      noiseWeight: 0,
      description: 'Fixação de campo para estilete silencioso.',
    },
    {
      id: 'item-medkit-case',
      templateId: 'splint',
      name: 'Bateria Sobresselente',
      shortLabel: 'Bateria',
      category: 'consumable',
      w: 2,
      h: 1,
      x: 1,
      y: 2,
      rotated: false,
      quantity: 1,
      noiseWeight: 1,
      description: 'Estabiliza a lanterna volumétrica quando esporos causam oscilação elétrica.',
    },
    {
      id: 'item-note',
      templateId: 'keycard',
      name: 'Chave da Triagem',
      shortLabel: 'Chave',
      category: 'key_item',
      w: 1,
      h: 1,
      x: 5,
      y: 0,
      rotated: false,
      quantity: 1,
      noiseWeight: 1,
      description: 'Garante reentrada imediata no refúgio onde Clara espera.',
    },
    {
      id: 'item-spray',
      templateId: 'spray',
      name: 'Spray Antissético',
      shortLabel: 'Spray',
      category: 'consumable',
      w: 1,
      h: 2,
      x: 4,
      y: 2,
      rotated: false,
      quantity: 1,
      noiseWeight: 2,
      description: 'Cura rápida inspirada em Resident Evil; move-o para a coluna 6 para libertar um bloco 2×2.',
    },
    {
      id: 'item-flashlight-kit',
      templateId: 'flashlight_kit',
      name: 'Lanterna Tática LED',
      shortLabel: 'Lanterna LED',
      category: 'weapon',
      w: 2,
      h: 1,
      x: 1,
      y: 3,
      rotated: false,
      quantity: 1,
      noiseWeight: 1,
      description: 'Feixe volumétrico 4800K; pode ser apagada (F) para stealth absoluto.',
    },
  ];
}

export function getItemDimensions(item: Pick<InventoryItem, 'w' | 'h' | 'rotated'>): {
  w: number;
  h: number;
} {
  return item.rotated ? { w: item.h, h: item.w } : { w: item.w, h: item.h };
}

export function buildOccupancyGrid(
  items: InventoryItem[],
  excludeItemId?: string
): Array<Array<string | null>> {
  const grid: Array<Array<string | null>> = Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => null)
  );
  for (const item of items) {
    if (item.id === excludeItemId) continue;
    const { w, h } = getItemDimensions(item);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const cx = item.x + dx;
        const cy = item.y + dy;
        if (cx >= 0 && cx < GRID_COLS && cy >= 0 && cy < GRID_ROWS) {
          grid[cy][cx] = item.id;
        }
      }
    }
  }
  return grid;
}

export function canPlaceRect(
  items: InventoryItem[],
  x: number,
  y: number,
  w: number,
  h: number,
  excludeItemId?: string
): boolean {
  if (x < 0 || y < 0 || x + w > GRID_COLS || y + h > GRID_ROWS) {
    return false;
  }
  const grid = buildOccupancyGrid(items, excludeItemId);
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (grid[y + dy][x + dx] !== null) {
        return false;
      }
    }
  }
  return true;
}

export function findFirstFreeSlot(
  items: InventoryItem[],
  w: number,
  h: number,
  excludeItemId?: string
): { x: number; y: number; rotated: boolean } | null {
  for (let y = 0; y <= GRID_ROWS - h; y++) {
    for (let x = 0; x <= GRID_COLS - w; x++) {
      if (canPlaceRect(items, x, y, w, h, excludeItemId)) {
        return { x, y, rotated: false };
      }
    }
  }
  if (w !== h) {
    for (let y = 0; y <= GRID_ROWS - w; y++) {
      for (let x = 0; x <= GRID_COLS - h; x++) {
        if (canPlaceRect(items, x, y, h, w, excludeItemId)) {
          return { x, y, rotated: true };
        }
      }
    }
  }
  return null;
}

export function moveInventoryItem(
  items: InventoryItem[],
  itemId: string,
  targetX: number,
  targetY: number
): { items: InventoryItem[]; moved: boolean; reason?: string } {
  const item = items.find((i) => i.id === itemId);
  if (!item) return { items, moved: false, reason: 'Item não encontrado.' };
  const { w, h } = getItemDimensions(item);
  if (!canPlaceRect(items, targetX, targetY, w, h, itemId)) {
    return {
      items,
      moved: false,
      reason: 'Sem espaço livre nessa posição — tenta rodar 90° ou mover outro item.',
    };
  }
  return {
    moved: true,
    items: items.map((i) => (i.id === itemId ? { ...i, x: targetX, y: targetY } : i)),
  };
}

export function rotateInventoryItem(
  items: InventoryItem[],
  itemId: string
): { items: InventoryItem[]; rotated: boolean; reason?: string } {
  const item = items.find((i) => i.id === itemId);
  if (!item) return { items, rotated: false, reason: 'Item não encontrado.' };
  if (item.w === item.h) {
    return { items, rotated: false, reason: 'Item quadrado mantém a mesma ocupação.' };
  }
  const nextRotated = !item.rotated;
  const { w, h } = getItemDimensions({ w: item.w, h: item.h, rotated: nextRotated });
  if (canPlaceRect(items, item.x, item.y, w, h, itemId)) {
    return {
      rotated: true,
      items: items.map((i) => (i.id === itemId ? { ...i, rotated: nextRotated } : i)),
    };
  }
  // Try shifting left/up by 1 cell if near grid border
  for (const [ox, oy] of [
    [-1, 0],
    [0, -1],
    [-1, -1],
  ]) {
    if (canPlaceRect(items, item.x + ox, item.y + oy, w, h, itemId)) {
      return {
        rotated: true,
        items: items.map((i) =>
          i.id === itemId ? { ...i, x: i.x + ox, y: i.y + oy, rotated: nextRotated } : i
        ),
      };
    }
  }
  return {
    items,
    rotated: false,
    reason: 'Bloqueado por itens vizinhos — move o item para uma zona aberta antes de rodar.',
  };
}

export function canCraftRecipe(items: InventoryItem[], recipe: CraftingRecipe): boolean {
  const [ingA, ingB] = recipe.ingredients;
  const idxA = items.findIndex((i) => i.templateId === ingA);
  if (idxA === -1) return false;
  const idxB = items.findIndex((i, idx) => idx !== idxA && i.templateId === ingB);
  return idxB !== -1;
}

export function executeCraftingRecipe(
  items: InventoryItem[],
  recipe: CraftingRecipe
): { items: InventoryItem[]; crafted: boolean; message: string } {
  const [ingA, ingB] = recipe.ingredients;
  const itemA = items.find((i) => i.templateId === ingA);
  const itemB = items.find((i) => i.id !== itemA?.id && i.templateId === ingB);
  if (!itemA || !itemB) {
    return {
      items,
      crafted: false,
      message: `Ingredientes em falta para ${recipe.name}.`,
    };
  }

  const remaining = items.filter((i) => i.id !== itemA.id && i.id !== itemB.id);
  const slot = findFirstFreeSlot(remaining, recipe.result.w, recipe.result.h);
  if (!slot) {
    return {
      items,
      crafted: false,
      message: `Mesmo libertando os componentes, não há espaço contíguo (${recipe.result.w}×${recipe.result.h}) para ${recipe.name}.`,
    };
  }

  const created: InventoryItem = {
    ...recipe.result,
    id: `crafted-${recipe.id}-${Date.now()}`,
    x: slot.x,
    y: slot.y,
    rotated: slot.rotated,
  };

  return {
    crafted: true,
    items: [...remaining, created],
    message: `${recipe.name} criado em ${recipe.craftSeconds.toFixed(1)}s de exposição vulnerável.`,
  };
}

export function tryPickupInsulinCooler(items: InventoryItem[]): {
  items: InventoryItem[];
  pickedUp: boolean;
  message: string;
} {
  if (items.some((i) => i.templateId === 'insulin_cooler')) {
    return {
      items,
      pickedUp: false,
      message: 'A Caixa Térmica de Insulina (2×2) já está segura na mochila.',
    };
  }
  const slot = findFirstFreeSlot(items, INSULIN_COOLER_TEMPLATE.w, INSULIN_COOLER_TEMPLATE.h);
  if (!slot) {
    return {
      items,
      pickedUp: false,
      message:
        'Mochila sem bloco livre 2×2! Reorganiza a grelha, cria uma Bandagem/Estilete ou descarta 1 item para levar a insulina.',
    };
  }
  const cooler: InventoryItem = {
    ...INSULIN_COOLER_TEMPLATE,
    id: 'item-insulin-cooler',
    x: slot.x,
    y: slot.y,
    rotated: false,
  };
  return {
    items: [...items, cooler],
    pickedUp: true,
    message: 'Insulina (2×2) acomodada! Regressa pelo atalho até à Sala de Triagem.',
  };
}

export function computeInventoryStats(items: InventoryItem[]): {
  usedCells: number;
  totalCells: number;
  occupancyPct: number;
  acousticProfile: 'Silencioso' | 'Moderado' | 'Arriscado';
  hasInsulin: boolean;
} {
  const totalCells = GRID_COLS * GRID_ROWS;
  const usedCells = items.reduce((sum, item) => sum + item.w * item.h, 0);
  const maxNoise = items.reduce((acc, i) => Math.max(acc, i.noiseWeight), 0);
  const acousticProfile =
    usedCells >= 19 || maxNoise >= 10
      ? usedCells >= 20
        ? 'Arriscado'
        : 'Moderado'
      : 'Silencioso';
  return {
    usedCells,
    totalCells,
    occupancyPct: Math.round((usedCells / totalCells) * 100),
    acousticProfile,
    hasInsulin: items.some((i) => i.templateId === 'insulin_cooler'),
  };
}

export const DIEGETIC_CUES: DiegeticCueSpec[] = [
  {
    id: 'light-refuge',
    channel: 'lighting',
    title: 'Lâmpada Âmbar vs. Claraboia Fria',
    replacesHud: 'Indicador de "Zona Segura" / Bússola',
    signalInWorld:
      'Luz quente de tungsténio (2700K) assinala a Sala de Triagem e pontos de energia ativa; luz azul-ardósia da claraboia partida expõe o corredor inundado.',
    playerRead: 'Se o chão reflete azul-frio, estás visível e vulnerável; procura calor âmbar para respirar e reorganizar a mala.',
    scenePresetLabel: 'Aplicar Silêncio de Triagem',
    scenePatch: {
      lutPreset: 'quarantine',
      ev100Locked: true,
      ev100Value: 0.75,
      fogDensity: 0.036,
      directionalLux: 1.7,
      flashlightEnabled: true,
    },
  },
  {
    id: 'light-spores',
    channel: 'lighting',
    title: 'Oscilação da Lanterna em Zona de Esporos',
    replacesHud: 'Radar de Inimigos / Barra de Ameaça',
    signalInWorld:
      'Feixe volumétrico denso recorta partículas suspensas; acima de 70% de humidade/esporos, o cone estreita e cintila brevemente quando um infetado cruza a linha de som.',
    playerRead: 'Apagar a lanterna (F) reduz deteção visual, mas obriga a navegar apenas pelos reflexos das poças.',
    scenePresetLabel: 'Aplicar Zona de Esporos',
    scenePatch: {
      lutPreset: 'raccoon',
      ev100Locked: true,
      ev100Value: 0.18,
      fogDensity: 0.068,
      volumetricScattering: 1.65,
      directionalLux: 0.72,
      flashlightEnabled: true,
    },
  },
  {
    id: 'audio-water',
    channel: 'audio',
    title: 'Passos Binaurais em Azulejo Inundado',
    replacesHud: 'Medidor de Ruído de Stealth',
    signalInWorld:
      'Salpicos de alta frequência denunciam corrida na água estagnada; andar agachado reduz o som a ondulações graves quase inaudíveis.',
    playerRead: 'O ouvido mede o próprio ruído sem barras no ecrã: se ouves o eco do teu passo na abóbada, os infetados também ouvem.',
    audioCueId: 'water_steps',
  },
  {
    id: 'audio-cordyceps',
    channel: 'audio',
    title: 'Estalidos Cordyceps em Panorâmica 3D',
    replacesHud: 'Minimapa / Setas de Direção',
    signalInWorld:
      'Cliques secos e metálicos propagam-se com oclusão pelas portas entreabertas e panorâmica L/R real conforme a cabeça da câmara roda.',
    playerRead: 'A cadência rápida dos cliques significa alerta imediato; cliques espaçados indicam patrulha cega.',
    audioCueId: 'cordyceps_click',
  },
  {
    id: 'audio-bottle',
    channel: 'audio',
    title: 'Estilhaçar de Garrafa (Isco Acústico)',
    replacesHud: 'Ícone de "Inimigo Distraído"',
    signalInWorld:
      'Impacto agudo de vidro + reverberação longa no teto partido puxam o foco auditivo dos infetados para o ponto exato do ruído.',
    playerRead: 'Abre uma janela limpa de 6 segundos para cruzar a Farmácia ou aplicar o Estilete sem disparar.',
    audioCueId: 'bottle_shatter',
  },
  {
    id: 'audio-heartbeat',
    channel: 'audio',
    title: 'Sub-Bass Cardíaco & Respiração Pesada',
    replacesHud: 'Barra de Vida (HP) Permanente',
    signalInWorld:
      'Quando Tomás está ferido, a postura inclina-se, a mão segura as costelas, o fôlego condensa no ar frio e um pulso sub-bass substitui a música.',
    playerRead: 'O corpo do protagonista e o áudio íntimo indicam urgência de aplicar Bandagem sem texto nem barras vermelhas.',
    audioCueId: 'refuge_heartbeat',
  },
  {
    id: 'decay-fungus',
    channel: 'decay',
    title: 'Placas Cordyceps & Manchas de Humidade',
    replacesHud: 'Marcador de "Área Perigosa"',
    signalInWorld:
      'A densidade de fungos âmbar-ocre nos azulejos e no corrimão aumenta exponencialmente à medida que o jogador se aproxima da Farmácia selada.',
    playerRead: 'Mais fungo nas paredes + musgo espesso nas juntas = ninho ativo logo atrás da próxima porta.',
    scenePresetLabel: 'Realçar Desgaste & Musgo',
    scenePatch: {
      lutPreset: 'overcast',
      mossCoverage: 0.92,
      puddleCoverage: 0.78,
      rainRipples: 0.95,
      fogDensity: 0.046,
    },
  },
  {
    id: 'decay-ripples',
    channel: 'decay',
    title: 'Ondas na Água & Papéis Clínicos Arrastados',
    replacesHud: 'Trails de Visão / Raio-X',
    signalInWorld:
      'Círculos concêntricos na água parada junto a esquinas e fichas clínicas rasgadas revelam movimento invisível atrás das macas.',
    playerRead: 'Olhar para o chão inundado antes de dobrar um arco evita emboscadas letais.',
  },
];

export const DIEGETIC_HUD_RULES = [
  {
    traditional: 'Barra de Vida (HP)',
    diegetic: 'Postura curvada de Tomás, respiração ofegante audível e manchas de sangue reais no casaco.',
  },
  {
    traditional: 'Contador Permanente de Balas',
    diegetic: 'Cartuchos visíveis na alça da mochila + verificação tátil rápida do carregador apenas ao apontar.',
  },
  {
    traditional: 'Minimapa / Bússola de Objetivo',
    diegetic: 'Sinalização pintada nos azulejos ("FARMÁCIA →"), cabos elétricos pendurados que guiam até ao gerador e som 3D.',
  },
  {
    traditional: 'Menu de Pausa para Crafting',
    diegetic: 'Tomás ajoelha-se e abre fisicamente a mochila verde-oliva no mundo real — a câmara mantém o corredor visível.',
  },
];

export const MVP_ZONES: MvpZoneSpec[] = [
  {
    id: 'triage',
    code: 'Z01',
    name: 'Sala de Triagem (Refúgio)',
    timeWindow: '00:00 – 01:30',
    durationMin: 1.5,
    tensionPeak: 28,
    phaseType: 'refuge',
    phaseLabel: 'Âncora Emocional & Tutorial Diegético',
    emotionalBeat:
      'Clara treme envolta num cobertor térmico; entrega a chave da triagem a Tomás e avisa que a insulina do piso ficou na Farmácia selada.',
    enemies: 'Nenhum (espaço seguro com lâmpada âmbar 2700K).',
    environmentalPuzzle: 'Verificação inicial da mochila 6×4 + tranca da porta principal.',
    lootBudget: ['Pistola 9mm (5 balas)', '3× munição 9mm', '1× Pano', 'Chave da Triagem'],
    audioSignature: 'Chuva abafada na janela, respiração frágil de Clara, zumbido suave da lâmpada.',
    scenePatch: {
      lutPreset: 'quarantine',
      ev100Value: 0.72,
      fogDensity: 0.036,
      directionalLux: 1.65,
      puddleCoverage: 0.52,
    },
    mapRect: { x: 20, y: 174, w: 132, h: 98 },
  },
  {
    id: 'corridor',
    code: 'Z02',
    name: 'Corredor Inundado Central',
    timeWindow: '01:30 – 03:30',
    durationMin: 2.0,
    tensionPeak: 64,
    phaseType: 'stealth',
    phaseLabel: 'Stealth Acústico & Leitura de Poças',
    emotionalBeat:
      'Primeiro contacto com a claraboia partida e os arcos de ferro; Tomás percebe que a ala inteira foi tomada por fungos e água.',
    enemies: '1× Runner desorientado junto à maca esquerda (contornável sem tiros).',
    environmentalPuzzle: 'Porta da Farmácia sem energia; cabo elétrico caído aponta diretamente para a Enfermaria Sul.',
    lootBudget: ['1× Garrafa de Vidro (chão)', '1× Álcool Clínico (maca)', '1× Lâmina'],
    audioSignature: 'Gotejar constante da claraboia, chapinhar binaural, gemido abafado atrás da cortina.',
    scenePatch: {
      lutPreset: 'quarantine',
      ev100Value: 0.55,
      fogDensity: 0.044,
      directionalLux: 1.55,
      puddleCoverage: 0.68,
      rainRipples: 0.82,
    },
    mapRect: { x: 172, y: 112, w: 230, h: 86 },
  },
  {
    id: 'ward',
    code: 'Z03',
    name: 'Enfermaria Sul & Quadro Elétrico',
    timeWindow: '03:30 – 05:30',
    durationMin: 2.0,
    tensionPeak: 72,
    phaseType: 'puzzle',
    phaseLabel: 'Puzzle Ambiental (Fusível 60A)',
    emotionalBeat:
      'Diário de uma enfermeira explica o protocolo de quarentena; o jogador enfrenta o primeiro dilema de espaço ao apanhar o Fusível 1×2.',
    enemies: '1× Stalker silencioso escondido atrás da cortina hospitalar (emboscada evitável pela água).',
    environmentalPuzzle:
      'Retirar o Fusível 60A do painel auxiliar e encaixá-lo no quadro da sala técnica para energizar a fechadura magnética da Farmácia.',
    lootBudget: ['Fusível Industrial 60A (1×2)', '1× Fita Adesiva', '1× Pano de Gaze'],
    audioSignature: 'Estalo seco do disjuntor + ronco elétrico que ecoa pelo corredor e desperta ameaças.',
    scenePatch: {
      lutPreset: 'overcast',
      ev100Value: 0.42,
      fogDensity: 0.052,
      directionalLux: 1.2,
      mossCoverage: 0.82,
    },
    mapRect: { x: 192, y: 222, w: 196, h: 78 },
  },
  {
    id: 'pharmacy',
    code: 'Z04',
    name: 'Farmácia de Quarentena (Clímax)',
    timeWindow: '05:30 – 08:30',
    durationMin: 3.0,
    tensionPeak: 96,
    phaseType: 'climax',
    phaseLabel: 'Clímax Combate/Stealth & Dilema 2×2',
    emotionalBeat:
      'O frigorífico de insulina ainda zune com bateria de emergência, mas a Caixa Térmica (2×2) força Tomás a sacrificar munição ou crafting em pânico.',
    enemies: '1× Clicker cego de alta letalidade + 1× Runner atraído pelo alarme da porta magnética.',
    environmentalPuzzle:
      'Abrir o frigorífico (emite bip agudo audível!), acomodar a Caixa 2×2 na grelha 6×4 e sobreviver à patrulha em espaço fechado.',
    lootBudget: ['Caixa Térmica de Insulina (2×2)', '2× munição 9mm', '1× Garrafa de Vidro'],
    audioSignature: 'Bip estridente do frigorífico, cliques rápidos do Clicker em L/R, respiração acelerada.',
    scenePatch: {
      lutPreset: 'raccoon',
      ev100Value: 0.22,
      fogDensity: 0.064,
      volumetricScattering: 1.6,
      directionalLux: 0.78,
      puddleCoverage: 0.76,
    },
    mapRect: { x: 422, y: 100, w: 158, h: 118 },
  },
  {
    id: 'shortcut',
    code: 'Z05',
    name: 'Corredor de Serviço (Atalho RE)',
    timeWindow: '08:30 – 10:00',
    durationMin: 1.5,
    tensionPeak: 82,
    phaseType: 'escape',
    phaseLabel: 'Regresso Claustrofóbico & Resolução',
    emotionalBeat:
      'Tomás destranca o ferrolho enferrujado do corredor de serviço, fecha a porta metálica a tempo de travar o perseguidor e entrega a insulina a Clara.',
    enemies: 'Perseguição final curta até ao fecho físico da porta trancável da Triagem.',
    environmentalPuzzle: 'Quebrar cadeado / puxar ferrolho unilateral que liga a Farmácia diretamente à Sala de Triagem.',
    lootBudget: ['Zero loot extra — tensão pura de fuga com a mochila pesada.'],
    audioSignature: 'Pancadas metálicas na porta, batimento sub-bass a abrandar para silêncio humano ao chegar a Clara.',
    scenePatch: {
      lutPreset: 'raccoon',
      ev100Value: 0.34,
      fogDensity: 0.056,
      directionalLux: 0.95,
      rainRipples: 0.92,
    },
    mapRect: { x: 172, y: 24, w: 230, h: 66 },
  },
];

export const MVP_SCOPE_CUTS: ScopeCutItem[] = [
  {
    area: 'Arquitetura & Cenário',
    includedInMvp: '1 único piso modular (Ala B: 5 salas interligadas em circuito fechado) com reutilização de kit PBR.',
    cutFromMvp: 'Exterior jogável, múltiplos pisos com elevador ou cidade aberta.',
    rationale: 'Garante iluminação Lumen/VSM e detalhe de desgaste AAA em cada metro quadrado.',
  },
  {
    area: 'Inimigos & IA',
    includedInMvp: '2 arquétipos distintos (Runner visual + Clicker acústico) com perceção ligada à água e luz.',
    cutFromMvp: 'Boss fights multi-fase, facções humanas armadas ou IA de esquadrão.',
    rationale: 'Dois inimigos bem afinados bastam para validar stealth, distração e combate desesperado.',
  },
  {
    area: 'Arsenal & Crafting',
    includedInMvp: '1 arma de fogo (Pistola 9mm), garrafa arremessável e 3 receitas (Bandagem, Molotov, Estilete).',
    cutFromMvp: 'Árvore de upgrades em bancada, caçadeira, arco ou fabrico de munições.',
    rationale: 'Maximiza o dilema por recurso sem diluir a escassez nos 10 minutos da demo.',
  },
  {
    area: 'Narrativa & Cinemáticas',
    includedInMvp: '2 diálogos curtos in-engine com Clara + 2 documentos ambientais no cenário.',
    cutFromMvp: 'Cutscenes pré-renderizadas longas, escolhas ramificadas ou múltiplos finais.',
    rationale: 'Mantém foco no gameplay contínuo e no impacto emocional imediato.',
  },
];

export function generateGddMarkdown(items: InventoryItem[]): string {
  const stats = computeInventoryStats(items);
  const loopMd = CORE_LOOP_PHASES.map(
    (p) =>
      `### ${p.step}. ${p.title} (${p.durationShare} · Tensão ${p.tensionLevel}/100)\n- **Pilar TLOU**: ${p.tlouPillar}\n- **Pilar Resident Evil**: ${p.rePillar}\n- **Decisão do Jogador**: ${p.playerDecision}\n- **Consequência de Falha**: ${p.failureConsequence}`
  ).join('\n\n');

  const diegeticMd = DIEGETIC_CUES.map(
    (c) => `- **${c.title}** *(substitui ${c.replacesHud})*: ${c.signalInWorld} → ${c.playerRead}`
  ).join('\n');

  const zonesMd = MVP_ZONES.map(
    (z) =>
      `### ${z.code} · ${z.name} (${z.timeWindow})\n- **Ritmo**: ${z.phaseLabel} (Pico de Tensão ${z.tensionPeak}/100)\n- **Batida Emocional**: ${z.emotionalBeat}\n- **Ameaças**: ${z.enemies}\n- **Puzzle Ambiental**: ${z.environmentalPuzzle}\n- **Orçamento de Loot**: ${z.lootBudget.join(', ')}`
  ).join('\n\n');

  const cutsMd = MVP_SCOPE_CUTS.map(
    (c) => `| ${c.area} | ${c.includedInMvp} | ${c.cutFromMvp} |`
  ).join('\n');

  return `# ${GDD_META.workingTitle} — Game Design Document (AAA Vertical Slice)

> **${GDD_META.subtitle}**  
> **Gancho Emocional**: ${GDD_META.emotionalHook}

---

## 1. Core Loop (Exploração · Combate · Inventário 6×4 · Tensão)

${loopMd}

### Estado Atual da Mala Simulada (${stats.usedCells}/${stats.totalCells} células · ${stats.occupancyPct}%)
${items.map((i) => `- ${i.name} (${i.w}×${i.h}${i.rotated ? ' rodado' : ''}) — Posição [${i.x},${i.y}]`).join('\n')}

---

## 2. Direção de Arte, Som 3D & HUD Diegético

${diegeticMd}

### Regras de HUD Minimalista
${DIEGETIC_HUD_RULES.map((r) => `- ~~${r.traditional}~~ → **${r.diegetic}**`).join('\n')}

---

## 3. Escopo Realista — MVP Jogável de 10 Minutos (Ala B — Hospital São Lázaro)

${zonesMd}

### Matriz de Cortes de Escopo (Foco Vertical Slice AAA)
| Área | Incluído no MVP (10 min) | Cortado do MVP |
| :--- | :--- | :--- |
${cutsMd}
`;
}

const GDD_INVENTORY_STORAGE_KEY = 'ue5_gdd_inventory_v1';

const VALID_INVENTORY_CATEGORIES = new Set<InventoryCategory>([
  'weapon',
  'ammo',
  'component',
  'consumable',
  'key_item',
]);

export function sanitizeInventory(raw: unknown): InventoryItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return createInitialInventory();
  }

  const occupied = new Set<string>();
  const seenIds = new Set<string>();
  const valid: InventoryItem[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return createInitialInventory();
    const item = entry as Record<string, unknown>;
    if (
      typeof item.id !== 'string' ||
      !item.id ||
      seenIds.has(item.id) ||
      typeof item.templateId !== 'string' ||
      !item.templateId ||
      typeof item.name !== 'string' ||
      typeof item.shortLabel !== 'string' ||
      typeof item.category !== 'string' ||
      !VALID_INVENTORY_CATEGORIES.has(item.category as InventoryCategory) ||
      typeof item.x !== 'number' ||
      typeof item.y !== 'number' ||
      typeof item.w !== 'number' ||
      typeof item.h !== 'number' ||
      !Number.isInteger(item.x) ||
      !Number.isInteger(item.y) ||
      !Number.isInteger(item.w) ||
      !Number.isInteger(item.h) ||
      item.w < 1 ||
      item.h < 1 ||
      item.x < 0 ||
      item.y < 0
    ) {
      return createInitialInventory();
    }

    const rotated = Boolean(item.rotated);
    const effW = rotated ? item.h : item.w;
    const effH = rotated ? item.w : item.h;
    if (item.x + effW > GRID_COLS || item.y + effH > GRID_ROWS) {
      return createInitialInventory();
    }

    for (let dy = 0; dy < effH; dy++) {
      for (let dx = 0; dx < effW; dx++) {
        const key = `${item.x + dx},${item.y + dy}`;
        if (occupied.has(key)) return createInitialInventory();
        occupied.add(key);
      }
    }

    seenIds.add(item.id);
    const noiseWeight =
      typeof item.noiseWeight === 'number' && Number.isFinite(item.noiseWeight)
        ? Math.max(0, Math.min(10, item.noiseWeight))
        : 0;
    const quantity =
      typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity >= 0
        ? Math.floor(item.quantity)
        : undefined;

    valid.push({
      id: item.id,
      templateId: item.templateId,
      name: item.name,
      shortLabel: item.shortLabel,
      category: item.category as InventoryCategory,
      x: item.x,
      y: item.y,
      w: item.w,
      h: item.h,
      rotated,
      quantity,
      noiseWeight,
      description: typeof item.description === 'string' ? item.description : '',
    });
  }

  return valid.length > 0 ? valid : createInitialInventory();
}

export function loadSavedInventory(): InventoryItem[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialInventory();
    }
    const raw = window.localStorage.getItem(GDD_INVENTORY_STORAGE_KEY);
    if (!raw) return createInitialInventory();
    return sanitizeInventory(JSON.parse(raw));
  } catch {
    return createInitialInventory();
  }
}

export function saveInventory(items: InventoryItem[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(GDD_INVENTORY_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // ignore quota errors
  }
}
