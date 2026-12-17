export type FnafRoomId =
  | 'CAM_1A'
  | 'CAM_1B'
  | 'CAM_1C'
  | 'CAM_2A'
  | 'CAM_2B'
  | 'CAM_3'
  | 'CAM_4A'
  | 'CAM_4B'
  | 'CAM_5'
  | 'CAM_6'
  | 'CAM_7'
  | 'CAM_8'
  | 'CAM_VENT';

export type AnimatronicId =
  | 'freddy'
  | 'bonnie'
  | 'chica'
  | 'foxy'
  | 'golden_freddy'
  | 'puppet'
  | 'springtrap'
  | 'mangle'
  | 'balloon_boy'
  | 'toy_bonnie'
  | 'baby'
  | 'nightmare_fredbear';

export const ALL_ANIMATRONIC_IDS: AnimatronicId[] = [
  'freddy',
  'bonnie',
  'chica',
  'foxy',
  'golden_freddy',
  'puppet',
  'springtrap',
  'mangle',
  'balloon_boy',
  'toy_bonnie',
  'baby',
  'nightmare_fredbear',
];

export type AnimatronicCategory = 'door' | 'vent' | 'office' | 'music';

export interface AnimatronicMeta {
  id: AnimatronicId;
  name: string;
  shortName: string;
  accent: string;
  category: AnimatronicCategory;
  counterShort: string;
  mechanicTip: string;
}

export const ANIMATRONIC_ROSTER: AnimatronicMeta[] = [
  {
    id: 'freddy',
    name: 'Freddy Fazbear',
    shortName: 'Freddy',
    accent: '#b45309',
    category: 'door',
    counterShort: 'Câmera / Porta D',
    mechanicTip: 'Avança pelo Corredor Leste. Olhá-lo na câmera atrasa; feche a Porta D quando chegar.',
  },
  {
    id: 'bonnie',
    name: 'Bonnie',
    shortName: 'Bonnie',
    accent: '#6366f1',
    category: 'door',
    counterShort: 'Luz E / Porta E',
    mechanicTip: 'Percorre o lado Oeste. Cheque a Luz E e feche a Porta E se ele aparecer.',
  },
  {
    id: 'chica',
    name: 'Chica',
    shortName: 'Chica',
    accent: '#eab308',
    category: 'door',
    counterShort: 'Luz D / Porta D',
    mechanicTip: 'Passa pela Cozinha fazendo barulho de panelas e ataca pela Porta D.',
  },
  {
    id: 'foxy',
    name: 'Foxy',
    shortName: 'Foxy',
    accent: '#dc2626',
    category: 'door',
    counterShort: 'Monitor / Porta E',
    mechanicTip: 'Sai da Pirate Cove quando você não olha as câmeras. Feche a Porta E ao ouvi-lo correr.',
  },
  {
    id: 'golden_freddy',
    name: 'Golden Freddy',
    shortName: 'Golden F.',
    accent: '#f59e0b',
    category: 'office',
    counterShort: 'Máscara ou Monitor',
    mechanicTip: 'Materializa-se dentro do escritório! Vista a Máscara ou abra o Monitor rápido para bani-lo.',
  },
  {
    id: 'puppet',
    name: 'Puppet',
    shortName: 'Puppet',
    accent: '#a855f7',
    category: 'music',
    counterShort: 'Caixa de Música',
    mechanicTip: 'Mantenha a Caixa de Música carregada na CAM 8 (Prêmios) ou nada poderá detê-la.',
  },
  {
    id: 'springtrap',
    name: 'Springtrap',
    shortName: 'Springtrap',
    accent: '#65a30d',
    category: 'vent',
    counterShort: 'Fechar Duto',
    mechanicTip: 'Rasteja silenciosamente pelos Dutos de Ventilação. Feche o Duto superior quando estiver próximo.',
  },
  {
    id: 'mangle',
    name: 'Mangle',
    shortName: 'Mangle',
    accent: '#ec4899',
    category: 'vent',
    counterShort: 'Fechar Duto',
    mechanicTip: 'Avança pelos dutos emitindo estática de rádio. Feche o Duto antes que ela caia no escritório.',
  },
  {
    id: 'balloon_boy',
    name: 'Balloon Boy',
    shortName: 'Balloon Boy',
    accent: '#0ea5e9',
    category: 'vent',
    counterShort: 'Fechar Duto',
    mechanicTip: 'Se passar pelo Duto, ri e desativa suas luzes por 10s, deixando você vulnerável.',
  },
  {
    id: 'toy_bonnie',
    name: 'Toy Bonnie',
    shortName: 'Toy Bonnie',
    accent: '#38bdf8',
    category: 'office',
    counterShort: 'Máscara Freddy',
    mechanicTip: 'Invade o escritório com luzes piscando. Coloque a Máscara rapidamente para enganá-lo!',
  },
  {
    id: 'baby',
    name: 'Circus Baby',
    shortName: 'Circus Baby',
    accent: '#f43f5e',
    category: 'door',
    counterShort: 'Porta D',
    mechanicTip: 'Espreita no Corredor Leste. Se os olhos verdes brilharem na Luz D, feche a Porta D.',
  },
  {
    id: 'nightmare_fredbear',
    name: 'N. Fredbear',
    shortName: 'N. Fredbear',
    accent: '#ef4444',
    category: 'door',
    counterShort: 'Porta E ou D',
    mechanicTip: 'Invisível nas câmeras! Olhos vermelhos surgem na Porta E ou D — feche a porta certa rápido.',
  },
];

export type AnimatronicLocation =
  | FnafRoomId
  | 'LEFT_DOOR'
  | 'RIGHT_DOOR'
  | 'VENT_ENTRY'
  | 'OFFICE';

export type PizzeriaTileType =
  | 'empty'
  | 'stage'
  | 'dining'
  | 'pirate_cove'
  | 'prize_corner'
  | 'arcade'
  | 'kitchen'
  | 'vent'
  | 'hall_west'
  | 'hall_east'
  | 'storage'
  | 'office';

export type PizzeriaThemeId =
  | 'classic_87'
  | 'neon_mega'
  | 'fazbear_fright'
  | 'circus_underground';

export interface PizzeriaThemeMeta {
  id: PizzeriaThemeId;
  name: string;
  subtitle: string;
  wallBg: string;
  accent: string;
  floorTint: string;
  camTint: string;
}

export const PIZZERIA_THEMES: PizzeriaThemeMeta[] = [
  {
    id: 'classic_87',
    name: 'Fazbear 1987',
    subtitle: 'Piso quadriculado clássico, luz âmbar e pôsteres retrô',
    wallBg: '#1c1816',
    accent: '#f59e0b',
    floorTint: '#29221e',
    camTint: 'rgba(245, 158, 11, 0.08)',
  },
  {
    id: 'neon_mega',
    name: 'Mega Pizzaplex',
    subtitle: 'Neon ciano & magenta com fliperamas futuristas',
    wallBg: '#131124',
    accent: '#ec4899',
    floorTint: '#1f1938',
    camTint: 'rgba(236, 72, 153, 0.10)',
  },
  {
    id: 'fazbear_fright',
    name: 'Galpão Fright',
    subtitle: 'Corredores enferrujados e iluminação verde de emergência',
    wallBg: '#121a14',
    accent: '#84cc16',
    floorTint: '#1a241b',
    camTint: 'rgba(132, 204, 22, 0.10)',
  },
  {
    id: 'circus_underground',
    name: 'Circo Subterrâneo',
    subtitle: 'Aço industrial azulado e salas de controle frias',
    wallBg: '#101824',
    accent: '#38bdf8',
    floorTint: '#162233',
    camTint: 'rgba(56, 189, 248, 0.10)',
  },
];

export interface CustomPizzeriaCell {
  col: number;
  row: number;
  type: PizzeriaTileType;
  label?: string;
}

export interface CustomPizzeriaConfig {
  name: string;
  theme: PizzeriaThemeId;
  cols: number;
  rows: number;
  cells: CustomPizzeriaCell[];
}

export const CUSTOM_PIZZERIA_COLS = 6;
export const CUSTOM_PIZZERIA_ROWS = 4;
export const CUSTOM_OFFICE_COL = 2;
export const CUSTOM_OFFICE_ROW = 3;

export const PIZZERIA_TILE_PALETTE: Array<{
  type: PizzeriaTileType;
  label: string;
  short: string;
  color: string;
  fun: number;
  risk: number;
  atmosphere: number;
}> = [
  { type: 'stage', label: 'Palco Principal', short: 'Palco', color: '#b45309', fun: 25, risk: 15, atmosphere: 20 },
  { type: 'dining', label: 'Salão de Festas', short: 'Salão', color: '#475569', fun: 15, risk: 5, atmosphere: 10 },
  { type: 'pirate_cove', label: 'Pirate Cove', short: 'Cove', color: '#dc2626', fun: 22, risk: 20, atmosphere: 18 },
  { type: 'prize_corner', label: 'Sala de Prêmios', short: 'Prêmios', color: '#9333ea', fun: 20, risk: 18, atmosphere: 15 },
  { type: 'arcade', label: 'Fliperama', short: 'Arcade', color: '#ec4899', fun: 24, risk: 6, atmosphere: 12 },
  { type: 'kitchen', label: 'Cozinha', short: 'Cozinha', color: '#ca8a04', fun: 14, risk: 10, atmosphere: 12 },
  { type: 'vent', label: 'Duto de Ar', short: 'Duto', color: '#65a30d', fun: 0, risk: 22, atmosphere: 16 },
  { type: 'hall_west', label: 'Corredor Oeste', short: 'Corr. E', color: '#4f46e5', fun: 2, risk: 12, atmosphere: 14 },
  { type: 'hall_east', label: 'Corredor Leste', short: 'Corr. D', color: '#0284c7', fun: 2, risk: 12, atmosphere: 14 },
  { type: 'storage', label: 'Depósito', short: 'Depósito', color: '#52525b', fun: 0, risk: 14, atmosphere: 20 },
  { type: 'empty', label: 'Apagar Sala', short: 'Vazio', color: '#18181b', fun: 0, risk: 0, atmosphere: 0 },
];

export function createDefaultCustomPizzeria(): CustomPizzeriaConfig {
  const layout: Record<string, PizzeriaTileType> = {
    '2,0': 'stage',
    '3,0': 'arcade',
    '0,1': 'storage',
    '1,1': 'pirate_cove',
    '2,1': 'dining',
    '3,1': 'dining',
    '4,1': 'prize_corner',
    '5,1': 'kitchen',
    '1,2': 'hall_west',
    '2,2': 'vent',
    '3,2': 'hall_east',
    '4,2': 'vent',
    [`${CUSTOM_OFFICE_COL},${CUSTOM_OFFICE_ROW}`]: 'office',
  };

  const cells: CustomPizzeriaCell[] = [];
  for (let row = 0; row < CUSTOM_PIZZERIA_ROWS; row++) {
    for (let col = 0; col < CUSTOM_PIZZERIA_COLS; col++) {
      const type = layout[`${col},${row}`] ?? 'empty';
      cells.push({ col, row, type });
    }
  }

  return {
    name: 'Minha Pizzaria Fazbear',
    theme: 'classic_87',
    cols: CUSTOM_PIZZERIA_COLS,
    rows: CUSTOM_PIZZERIA_ROWS,
    cells,
  };
}

export interface PizzeriaStats {
  roomCount: number;
  cameraCount: number;
  funRating: number;
  riskRating: number;
  atmosphereRating: number;
  hasStage: boolean;
  hasPrizeCorner: boolean;
  hasVent: boolean;
  powerBonus: number;
}

export function calculatePizzeriaStats(config: CustomPizzeriaConfig): PizzeriaStats {
  let roomCount = 0;
  let funRating = 0;
  let riskRating = 0;
  let atmosphereRating = 0;
  let hasStage = false;
  let hasPrizeCorner = false;
  let hasVent = false;
  let arcadeCount = 0;

  for (const cell of config.cells) {
    if (cell.type === 'empty' || cell.type === 'office') continue;
    roomCount += 1;
    if (cell.type === 'stage') hasStage = true;
    if (cell.type === 'prize_corner') hasPrizeCorner = true;
    if (cell.type === 'vent') hasVent = true;
    if (cell.type === 'arcade') arcadeCount += 1;
    const meta = PIZZERIA_TILE_PALETTE.find((p) => p.type === cell.type);
    if (meta) {
      funRating += meta.fun;
      riskRating += meta.risk;
      atmosphereRating += meta.atmosphere;
    }
  }

  return {
    roomCount,
    cameraCount: Math.max(4, Math.min(13, roomCount)),
    funRating: Math.min(100, funRating),
    riskRating: Math.min(100, riskRating),
    atmosphereRating: Math.min(100, atmosphereRating),
    hasStage,
    hasPrizeCorner,
    hasVent,
    powerBonus: Math.min(10, arcadeCount * 3 + (hasStage ? 2 : 0)),
  };
}

export interface FnafRoomMeta {
  id: FnafRoomId;
  code: string;
  name: string;
  tileType?: PizzeriaTileType;
  audioOnly?: boolean;
  hasMusicBox?: boolean;
  isVent?: boolean;
  mapX: number; // % on map layout
  mapY: number;
}

/**
 * Classic 11 FNAF 1 security rooms (kept intact for backward compatibility & classic presets).
 */
export const FNAF_ROOMS: FnafRoomMeta[] = [
  { id: 'CAM_1A', code: '1A', name: 'Show Stage', tileType: 'stage', mapX: 46, mapY: 8 },
  { id: 'CAM_1B', code: '1B', name: 'Dining Area', tileType: 'dining', mapX: 42, mapY: 28 },
  { id: 'CAM_1C', code: '1C', name: 'Pirate Cove', tileType: 'pirate_cove', mapX: 22, mapY: 44 },
  { id: 'CAM_5', code: '5', name: 'Backstage', tileType: 'storage', mapX: 11, mapY: 26 },
  { id: 'CAM_7', code: '7', name: 'Restrooms', tileType: 'arcade', mapX: 82, mapY: 26 },
  { id: 'CAM_6', code: '6', name: 'Kitchen', tileType: 'kitchen', audioOnly: true, mapX: 80, mapY: 56 },
  { id: 'CAM_3', code: '3', name: 'Supply Closet', tileType: 'storage', mapX: 18, mapY: 66 },
  { id: 'CAM_2A', code: '2A', name: 'West Hall', tileType: 'hall_west', mapX: 36, mapY: 66 },
  { id: 'CAM_2B', code: '2B', name: 'W. Hall Corner', tileType: 'hall_west', mapX: 36, mapY: 82 },
  { id: 'CAM_4A', code: '4A', name: 'East Hall', tileType: 'hall_east', mapX: 62, mapY: 66 },
  { id: 'CAM_4B', code: '4B', name: 'E. Hall Corner', tileType: 'hall_east', mapX: 62, mapY: 82 },
];

export const FNAF_UCN_EXTRA_ROOMS: FnafRoomMeta[] = [
  { id: 'CAM_8', code: '8', name: 'Sala de Prêmios', tileType: 'prize_corner', hasMusicBox: true, mapX: 74, mapY: 12 },
  { id: 'CAM_VENT', code: 'V1', name: 'Duto Superior', tileType: 'vent', isVent: true, mapX: 49, mapY: 50 },
];

export const FNAF_UCN_ROOMS: FnafRoomMeta[] = [...FNAF_ROOMS, ...FNAF_UCN_EXTRA_ROOMS];

/**
 * Projects a user's CustomPizzeriaConfig onto the FNAF UCN camera network so
 * their custom room names, layout positions, and tile types drive the live shift monitor.
 */
export function buildRoomsFromCustomPizzeria(config: CustomPizzeriaConfig): FnafRoomMeta[] {
  const placed = config.cells.filter((c) => c.type !== 'empty' && c.type !== 'office');
  if (placed.length === 0) {
    return FNAF_UCN_ROOMS;
  }

  const slotForType: Record<PizzeriaTileType, FnafRoomId[]> = {
    stage: ['CAM_1A', 'CAM_1B'],
    dining: ['CAM_1B', 'CAM_7', 'CAM_5'],
    pirate_cove: ['CAM_1C', 'CAM_3'],
    prize_corner: ['CAM_8', 'CAM_7'],
    arcade: ['CAM_7', 'CAM_1B', 'CAM_5'],
    kitchen: ['CAM_6', 'CAM_4A'],
    vent: ['CAM_VENT'],
    hall_west: ['CAM_2A', 'CAM_2B', 'CAM_3'],
    hall_east: ['CAM_4A', 'CAM_4B'],
    storage: ['CAM_5', 'CAM_3'],
    empty: [],
    office: [],
  };

  const usedIds = new Set<FnafRoomId>();
  const customRooms: FnafRoomMeta[] = [];

  for (const cell of placed) {
    const candidates = slotForType[cell.type] ?? [];
    let chosenId: FnafRoomId | undefined = candidates.find((id) => !usedIds.has(id));
    if (!chosenId) {
      chosenId = FNAF_UCN_ROOMS.find((r) => !usedIds.has(r.id))?.id;
    }
    if (!chosenId) break;
    usedIds.add(chosenId);

    const paletteMeta = PIZZERIA_TILE_PALETTE.find((p) => p.type === cell.type);
    const mapX = Math.round(((cell.col + 0.5) / config.cols) * 84 + 8);
    const mapY = Math.round(((cell.row + 0.5) / config.rows) * 76 + 8);

    customRooms.push({
      id: chosenId,
      code: chosenId === 'CAM_VENT' ? 'V1' : chosenId.replace('CAM_', ''),
      name: cell.label?.trim() || paletteMeta?.label || chosenId,
      tileType: cell.type,
      audioOnly: cell.type === 'kitchen',
      hasMusicBox: chosenId === 'CAM_8' || cell.type === 'prize_corner',
      isVent: chosenId === 'CAM_VENT' || cell.type === 'vent',
      mapX,
      mapY,
    });
  }

  // Ensure Prize Corner & Vent cameras exist so Puppet / Vent animatronics are always counterable
  if (!customRooms.some((r) => r.hasMusicBox)) {
    const fallbackPrize = FNAF_UCN_EXTRA_ROOMS[0];
    if (!usedIds.has(fallbackPrize.id)) {
      customRooms.push({ ...fallbackPrize });
    } else {
      customRooms[0] = { ...customRooms[0], hasMusicBox: true };
    }
  }
  if (!customRooms.some((r) => r.isVent)) {
    const fallbackVent = FNAF_UCN_EXTRA_ROOMS[1];
    if (!usedIds.has(fallbackVent.id)) {
      customRooms.push({ ...fallbackVent });
    }
  }

  return customRooms;
}

export interface FnafAiLevels {
  freddy: number;
  bonnie: number;
  chica: number;
  foxy: number;
  golden_freddy: number;
  puppet: number;
  springtrap: number;
  mangle: number;
  balloon_boy: number;
  toy_bonnie: number;
  baby: number;
  nightmare_fredbear: number;
}

export type PartialFnafAiLevels = Partial<FnafAiLevels>;

export function createZeroAiLevels(): FnafAiLevels {
  return {
    freddy: 0,
    bonnie: 0,
    chica: 0,
    foxy: 0,
    golden_freddy: 0,
    puppet: 0,
    springtrap: 0,
    mangle: 0,
    balloon_boy: 0,
    toy_bonnie: 0,
    baby: 0,
    nightmare_fredbear: 0,
  };
}

export function normalizeAiLevels(ai: PartialFnafAiLevels): FnafAiLevels {
  const base = createZeroAiLevels();
  for (const id of ALL_ANIMATRONIC_IDS) {
    const raw = ai[id];
    base[id] = typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(20, Math.round(raw))) : 0;
  }
  return base;
}

export function computeUcnPointValue(ai: PartialFnafAiLevels): number {
  const norm = normalizeAiLevels(ai);
  return ALL_ANIMATRONIC_IDS.reduce((sum, id) => sum + norm[id], 0) * 100;
}

export function computeAiTotal(ai: PartialFnafAiLevels): number {
  const norm = normalizeAiLevels(ai);
  return ALL_ANIMATRONIC_IDS.reduce((sum, id) => sum + norm[id], 0);
}

export interface FnafPreset {
  id: string;
  night: number;
  label: string;
  description: string;
  ai: FnafAiLevels;
}

export const FNAF_NIGHT_PRESETS: FnafPreset[] = [
  {
    id: 'night_1',
    night: 1,
    label: 'Noite 1',
    description: 'Aquecimento clássico (Bonnie, Chica e Foxy)',
    ai: normalizeAiLevels({ bonnie: 3, chica: 2, foxy: 1 }),
  },
  {
    id: 'night_2',
    night: 2,
    label: 'Noite 2',
    description: 'Puppet e Dutos entram em cena',
    ai: normalizeAiLevels({ freddy: 1, bonnie: 4, chica: 4, foxy: 3, puppet: 4, springtrap: 2 }),
  },
  {
    id: 'night_3',
    night: 3,
    label: 'Noite 3',
    description: 'Invasores do escritório e Freddy mais ativo',
    ai: normalizeAiLevels({ freddy: 3, bonnie: 6, chica: 5, foxy: 5, puppet: 6, springtrap: 5, toy_bonnie: 5, balloon_boy: 4 }),
  },
  {
    id: 'night_4',
    night: 4,
    label: 'Noite 4',
    description: 'Pressão constante nos corredores e ventilação',
    ai: normalizeAiLevels({ freddy: 5, bonnie: 8, chica: 8, foxy: 7, puppet: 8, springtrap: 7, mangle: 6, toy_bonnie: 7, baby: 4 }),
  },
  {
    id: 'night_5',
    night: 5,
    label: 'Noite 5',
    description: 'Turno final da semana — todos alertas!',
    ai: normalizeAiLevels({ freddy: 8, bonnie: 11, chica: 10, foxy: 9, golden_freddy: 5, puppet: 10, springtrap: 9, mangle: 8, balloon_boy: 7, toy_bonnie: 9, baby: 7 }),
  },
  {
    id: 'classic_420',
    night: 6,
    label: 'Noite 6 • 4/20',
    description: 'Os 4 originais no nível 20',
    ai: normalizeAiLevels({ freddy: 20, bonnie: 20, chica: 20, foxy: 20 }),
  },
  {
    id: 'vent_chaos',
    night: 7,
    label: 'Custom • Dutos',
    description: 'Springtrap, Mangle, BB, Toy Bonnie e Golden',
    ai: normalizeAiLevels({ golden_freddy: 12, puppet: 12, springtrap: 14, mangle: 14, balloon_boy: 12, toy_bonnie: 14 }),
  },
  {
    id: 'ucn_all_20',
    night: 8,
    label: 'UCN 12/20',
    description: 'Todos os 12 animatrônicos no nível máximo!',
    ai: normalizeAiLevels({
      freddy: 20,
      bonnie: 20,
      chica: 20,
      foxy: 20,
      golden_freddy: 20,
      puppet: 20,
      springtrap: 20,
      mangle: 20,
      balloon_boy: 20,
      toy_bonnie: 20,
      baby: 20,
      nightmare_fredbear: 20,
    }),
  },
];

export interface FnafProgressionState {
  unlockedNight: number;
  completedNights: number[];
  bestCustomPoints: number;
}

export const FNAF_PROGRESSION_STORAGE_KEY = 'odira_fnaf_progression_v1';

export function loadFnafProgression(fallbackNightsCleared = 0, fallbackBestTotal = 0): FnafProgressionState {
  const baseUnlocked = Math.max(1, Math.min(7, fallbackNightsCleared + 1));
  const baseBest = Math.max(0, Math.round(fallbackBestTotal) * 100);
  try {
    if (typeof localStorage === 'undefined') {
      return { unlockedNight: baseUnlocked, completedNights: [], bestCustomPoints: baseBest };
    }
    const raw = localStorage.getItem(FNAF_PROGRESSION_STORAGE_KEY);
    if (!raw) {
      return { unlockedNight: baseUnlocked, completedNights: [], bestCustomPoints: baseBest };
    }
    const parsed = JSON.parse(raw) as Partial<FnafProgressionState>;
    const completedNights = Array.isArray(parsed.completedNights)
      ? Array.from(new Set(parsed.completedNights.filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 12))).sort((a, b) => a - b)
      : [];
    const unlockedNight =
      typeof parsed.unlockedNight === 'number' && Number.isFinite(parsed.unlockedNight)
        ? Math.max(baseUnlocked, Math.min(7, Math.floor(parsed.unlockedNight)))
        : baseUnlocked;
    const bestCustomPoints =
      typeof parsed.bestCustomPoints === 'number' && Number.isFinite(parsed.bestCustomPoints)
        ? Math.max(baseBest, Math.floor(parsed.bestCustomPoints))
        : baseBest;
    return { unlockedNight, completedNights, bestCustomPoints };
  } catch {
    return { unlockedNight: baseUnlocked, completedNights: [], bestCustomPoints: baseBest };
  }
}

export function saveFnafProgression(state: FnafProgressionState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(FNAF_PROGRESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function recordFnafNightCompletion(
  prev: FnafProgressionState,
  nightNumber: number,
  ucnPoints: number
): FnafProgressionState {
  const completedNights = prev.completedNights.includes(nightNumber)
    ? prev.completedNights
    : [...prev.completedNights, nightNumber].sort((a, b) => a - b);
  const nextUnlock = nightNumber >= 1 && nightNumber <= 6 ? Math.min(7, Math.max(prev.unlockedNight, nightNumber + 1)) : prev.unlockedNight;
  const next: FnafProgressionState = {
    unlockedNight: nextUnlock,
    completedNights,
    bestCustomPoints: Math.max(prev.bestCustomPoints, Math.max(0, Math.round(ucnPoints))),
  };
  saveFnafProgression(next);
  return next;
}

/**
 * Applies FNAF 1 (hd_fnaf) hour-based AI escalation at 2 AM, 3 AM, and 4 AM
 * to active animatronics (AI > 0), capped at 20.
 */
export function getEffectiveAiForHour(baseAi: FnafAiLevels, hour: number): FnafAiLevels {
  const bump = (val: number, delta: number) => (val > 0 ? Math.min(20, val + delta) : 0);
  const bonnieDelta = (hour >= 2 ? 1 : 0) + (hour >= 3 ? 1 : 0) + (hour >= 4 ? 1 : 0);
  const chicaFoxyDelta = (hour >= 3 ? 1 : 0) + (hour >= 4 ? 1 : 0);
  const othersDelta = hour >= 4 ? 1 : 0;

  return {
    ...baseAi,
    bonnie: bump(baseAi.bonnie, bonnieDelta),
    chica: bump(baseAi.chica, chicaFoxyDelta),
    foxy: bump(baseAi.foxy, chicaFoxyDelta),
    freddy: bump(baseAi.freddy, othersDelta),
    baby: bump(baseAi.baby, othersDelta),
    springtrap: bump(baseAi.springtrap, othersDelta),
    mangle: bump(baseAi.mangle, othersDelta),
  };
}

export type FnafPhase = 'menu' | 'playing' | 'power_outage' | 'jumpscare' | 'victory';

export type FnafSoundCue =
  | 'footstep_left'
  | 'footstep_right'
  | 'kitchen_pots'
  | 'freddy_laugh'
  | 'foxy_run'
  | 'door_bang'
  | 'breathing'
  | 'power_down'
  | 'music_box'
  | 'vent_crawl'
  | 'vent_thud'
  | 'static_burst'
  | 'bb_laugh'
  | 'golden_appear'
  | 'mask_fooled'
  | 'nightmare_laugh'
  | 'jumpscare'
  | 'chime_6am';

export interface FnafShiftState {
  phase: FnafPhase;
  nightNumber: number;
  ai: FnafAiLevels;
  ucnPoints: number;
  pizzeriaName: string;
  pizzeriaTheme: PizzeriaThemeId;
  secondsPerHour: number;
  elapsedSec: number;
  hour: number; // 0 = 12 AM, 1..5 = 1..5 AM, 6 = 6 AM victory
  powerPercent: number; // 0..110 (with optional pizzeria bonus)
  usageBars: number; // 1..5
  leftDoorClosed: boolean;
  rightDoorClosed: boolean;
  ventClosed: boolean;
  maskOn: boolean;
  leftLightOn: boolean;
  rightLightOn: boolean;
  lightsDisabledSec: number; // Balloon Boy jammer
  monitorOpen: boolean;
  activeCam: FnafRoomId;
  // Classic positions
  bonnieLoc: AnimatronicLocation;
  chicaLoc: AnimatronicLocation;
  freddyLoc: AnimatronicLocation;
  foxyStage: number; // 0..3
  foxyDoorStrikes: number;
  // UCN positions & meters
  musicBoxPercent: number; // 0..100 (Puppet)
  springtrapStage: number; // 0 (far) -> 1 (mid vent) -> 2 (vent mouth!)
  mangleStage: number; // 0 -> 1 -> 2 (vent mouth!)
  balloonBoyStage: number; // 0 -> 1 -> 2 (vent mouth!)
  babyLoc: AnimatronicLocation; // CAM_1A -> CAM_1B -> CAM_4A -> CAM_4B -> RIGHT_DOOR
  goldenThreatSec: number; // >0 means Golden Freddy is sitting in the office!
  toyBonnieThreatSec: number; // >0 means Toy Bonnie is invading office (put on mask!)
  nightmareSide: 'left' | 'right' | null;
  nightmareTimerSec: number;
  outageTimerSec: number;
  camInterferenceSec: number;
  jumpscareBy: AnimatronicId | null;
  timers: {
    bonnie: number;
    chica: number;
    freddy: number;
    foxy: number;
    vent: number;
    officeThreat: number;
    baby: number;
    nightmare: number;
  };
  lastEvents: FnafSoundCue[];
}

export function createInitialFnafState(
  aiInput: PartialFnafAiLevels,
  nightNumber = 1,
  secondsPerHour = 45,
  options?: {
    pizzeriaName?: string;
    pizzeriaTheme?: PizzeriaThemeId;
    powerBonus?: number;
  }
): FnafShiftState {
  const ai = normalizeAiLevels(aiInput);
  const powerBonus = Math.max(0, Math.min(10, Math.round(options?.powerBonus ?? 0)));

  return {
    phase: 'playing',
    nightNumber,
    ai,
    ucnPoints: computeUcnPointValue(ai),
    pizzeriaName: options?.pizzeriaName?.trim() || "Freddy Fazbear's UCN",
    pizzeriaTheme: options?.pizzeriaTheme ?? 'classic_87',
    secondsPerHour: Math.max(15, Math.min(120, Math.round(secondsPerHour))),
    elapsedSec: 0,
    hour: 0,
    powerPercent: 100 + powerBonus,
    usageBars: 1,
    leftDoorClosed: false,
    rightDoorClosed: false,
    ventClosed: false,
    maskOn: false,
    leftLightOn: false,
    rightLightOn: false,
    lightsDisabledSec: 0,
    monitorOpen: false,
    activeCam: 'CAM_1A',
    bonnieLoc: 'CAM_1A',
    chicaLoc: 'CAM_1A',
    freddyLoc: 'CAM_1A',
    foxyStage: 0,
    foxyDoorStrikes: 0,
    musicBoxPercent: 100,
    springtrapStage: 0,
    mangleStage: 0,
    balloonBoyStage: 0,
    babyLoc: 'CAM_1A',
    goldenThreatSec: 0,
    toyBonnieThreatSec: 0,
    nightmareSide: null,
    nightmareTimerSec: 0,
    outageTimerSec: 0,
    camInterferenceSec: 0,
    jumpscareBy: null,
    timers: {
      bonnie: 0,
      chica: 0,
      freddy: 0,
      foxy: 0,
      vent: 0,
      officeThreat: 0,
      baby: 0,
      nightmare: 0,
    },
    lastEvents: [],
  };
}

export function computeUsageBars(
  state: Pick<
    FnafShiftState,
    'leftDoorClosed' | 'rightDoorClosed' | 'leftLightOn' | 'rightLightOn' | 'monitorOpen'
  > & { ventClosed?: boolean }
): number {
  let bars = 1;
  if (state.leftDoorClosed) bars += 1;
  if (state.rightDoorClosed) bars += 1;
  if (state.ventClosed) bars += 1;
  if (state.leftLightOn || state.rightLightOn) bars += 1;
  if (state.monitorOpen) bars += 1;
  return Math.min(4, bars);
}

/**
 * Computes realistic 1-5 usage bars for power drain (base 1 + each active door/vent/light/monitor).
 */
export function computePowerUsageBars(
  state: Pick<
    FnafShiftState,
    'leftDoorClosed' | 'rightDoorClosed' | 'leftLightOn' | 'rightLightOn' | 'monitorOpen'
  > & { ventClosed?: boolean }
): number {
  let bars = 1;
  if (state.leftDoorClosed) bars += 1;
  if (state.rightDoorClosed) bars += 1;
  if (state.ventClosed) bars += 1;
  if (state.leftLightOn || state.rightLightOn) bars += 1;
  if (state.monitorOpen) bars += 1;
  return Math.min(5, bars);
}

export function formatFnafHour(hour: number): string {
  return hour <= 0 ? '12 AM' : `${hour} AM`;
}

export function windMusicBox(state: FnafShiftState, amount = 22): FnafShiftState {
  if (state.phase !== 'playing') return state;
  return {
    ...state,
    musicBoxPercent: Math.min(100, state.musicBoxPercent + amount),
  };
}

const BONNIE_GRAPH: Record<AnimatronicLocation, AnimatronicLocation[]> = {
  CAM_1A: ['CAM_1B', 'CAM_5'],
  CAM_1B: ['CAM_5', 'CAM_2A'],
  CAM_5: ['CAM_1B', 'CAM_2A'],
  CAM_2A: ['CAM_3', 'CAM_2B'],
  CAM_3: ['CAM_2A', 'LEFT_DOOR'],
  CAM_2B: ['CAM_3', 'LEFT_DOOR'],
  LEFT_DOOR: ['OFFICE'],
  CAM_1C: ['CAM_1B'],
  CAM_4A: ['CAM_1B'],
  CAM_4B: ['CAM_1B'],
  CAM_6: ['CAM_1B'],
  CAM_7: ['CAM_1B'],
  CAM_8: ['CAM_1B'],
  CAM_VENT: ['CAM_1B'],
  VENT_ENTRY: ['CAM_1B'],
  RIGHT_DOOR: ['CAM_1B'],
  OFFICE: ['OFFICE'],
};

const CHICA_GRAPH: Record<AnimatronicLocation, AnimatronicLocation[]> = {
  CAM_1A: ['CAM_1B'],
  CAM_1B: ['CAM_7', 'CAM_6'],
  CAM_7: ['CAM_6', 'CAM_4A'],
  CAM_6: ['CAM_7', 'CAM_4A'],
  CAM_4A: ['CAM_4B', 'CAM_6'],
  CAM_4B: ['RIGHT_DOOR'],
  RIGHT_DOOR: ['OFFICE'],
  CAM_1C: ['CAM_1B'],
  CAM_2A: ['CAM_1B'],
  CAM_2B: ['CAM_1B'],
  CAM_3: ['CAM_1B'],
  CAM_5: ['CAM_1B'],
  CAM_8: ['CAM_1B'],
  CAM_VENT: ['CAM_1B'],
  VENT_ENTRY: ['CAM_1B'],
  LEFT_DOOR: ['CAM_1B'],
  OFFICE: ['OFFICE'],
};

const FREDDY_PATH: AnimatronicLocation[] = [
  'CAM_1A',
  'CAM_1B',
  'CAM_7',
  'CAM_6',
  'CAM_4A',
  'CAM_4B',
  'RIGHT_DOOR',
  'OFFICE',
];

const BABY_PATH: AnimatronicLocation[] = [
  'CAM_1A',
  'CAM_1B',
  'CAM_8',
  'CAM_4A',
  'CAM_4B',
  'RIGHT_DOOR',
  'OFFICE',
];

function rollAiOpportunity(aiLevel: number, rng: () => number): boolean {
  if (aiLevel <= 0) return false;
  const roll = Math.floor(rng() * 20) + 1; // 1..20
  return aiLevel >= roll;
}

function makeJumpscare(
  prev: FnafShiftState,
  by: AnimatronicId,
  overrides: Partial<FnafShiftState>,
  events: FnafSoundCue[]
): FnafShiftState {
  events.push('jumpscare');
  return {
    ...prev,
    ...overrides,
    monitorOpen: false,
    maskOn: false,
    phase: 'jumpscare',
    jumpscareBy: by,
    lastEvents: events,
  };
}

/**
 * Advances the FNAF UCN shift simulation by `dt` seconds. Pure & deterministic when given an rng.
 */
export function stepFnafShift(
  prev: FnafShiftState,
  dt: number,
  rng: () => number = Math.random
): FnafShiftState {
  if (prev.phase !== 'playing' && prev.phase !== 'power_outage') {
    return { ...prev, lastEvents: [] };
  }

  const events: FnafSoundCue[] = [];
  const elapsedSec = prev.elapsedSec + dt;
  const hour = Math.min(6, Math.floor(elapsedSec / prev.secondsPerHour));

  if (hour >= 6) {
    events.push('chime_6am');
    return {
      ...prev,
      elapsedSec,
      hour: 6,
      phase: 'victory',
      monitorOpen: false,
      maskOn: false,
      lastEvents: events,
    };
  }

  // Power outage sequence: lights & doors shut off, Freddy plays Toreador music box then attacks
  if (prev.phase === 'power_outage') {
    const outageTimerSec = prev.outageTimerSec + dt;
    if ((prev.outageTimerSec < 1.5 && outageTimerSec >= 1.5) || (prev.outageTimerSec < 5 && outageTimerSec >= 5)) {
      events.push('music_box');
    }
    if (outageTimerSec >= 9) {
      return makeJumpscare(prev, 'freddy', { elapsedSec, hour, outageTimerSec }, events);
    }
    return {
      ...prev,
      elapsedSec,
      hour,
      outageTimerSec,
      camInterferenceSec: 0,
      lastEvents: events,
    };
  }

  // Power drain scaled to 1-5 usage bars
  const usageBars = computePowerUsageBars(prev);
  const drainRates = [0.14, 0.28, 0.45, 0.68, 0.94];
  const drainPerSec = drainRates[Math.max(0, Math.min(4, usageBars - 1))];
  const powerPercent = Math.max(0, prev.powerPercent - drainPerSec * dt);

  if (powerPercent <= 0) {
    events.push('power_down');
    return {
      ...prev,
      elapsedSec,
      hour,
      powerPercent: 0,
      usageBars: 0,
      leftDoorClosed: false,
      rightDoorClosed: false,
      ventClosed: false,
      maskOn: false,
      leftLightOn: false,
      rightLightOn: false,
      monitorOpen: false,
      phase: 'power_outage',
      outageTimerSec: 0,
      camInterferenceSec: 0,
      lastEvents: events,
    };
  }

  const effectiveAi = getEffectiveAiForHour(prev.ai, hour);

  const timers = {
    bonnie: prev.timers.bonnie + dt,
    chica: prev.timers.chica + dt,
    freddy: prev.timers.freddy + dt,
    foxy: prev.timers.foxy + dt,
    vent: prev.timers.vent + dt,
    officeThreat: prev.timers.officeThreat + dt,
    baby: prev.timers.baby + dt,
    nightmare: prev.timers.nightmare + dt,
  };

  let bonnieLoc = prev.bonnieLoc;
  let chicaLoc = prev.chicaLoc;
  let freddyLoc = prev.freddyLoc;
  let babyLoc = prev.babyLoc;
  let foxyStage = prev.foxyStage;
  let foxyDoorStrikes = prev.foxyDoorStrikes;
  let nextPower = powerPercent;
  let musicBoxPercent = prev.musicBoxPercent;
  let springtrapStage = prev.springtrapStage;
  let mangleStage = prev.mangleStage;
  let balloonBoyStage = prev.balloonBoyStage;
  let lightsDisabledSec = Math.max(0, prev.lightsDisabledSec - dt);
  let leftLightOn = lightsDisabledSec > 0 ? false : prev.leftLightOn;
  let rightLightOn = lightsDisabledSec > 0 ? false : prev.rightLightOn;
  let goldenThreatSec = prev.goldenThreatSec;
  let toyBonnieThreatSec = prev.toyBonnieThreatSec;
  let nightmareSide = prev.nightmareSide;
  let nightmareTimerSec = prev.nightmareTimerSec;
  let camInterferenceSec = Math.max(0, prev.camInterferenceSec - dt);

  const prevBonnieLoc = prev.bonnieLoc;
  const prevChicaLoc = prev.chicaLoc;
  const prevFreddyLoc = prev.freddyLoc;
  const prevBabyLoc = prev.babyLoc;

  // 1. Puppet — Music Box drain
  if (effectiveAi.puppet > 0) {
    const drain = (0.9 + effectiveAi.puppet * 0.24) * dt;
    musicBoxPercent = Math.max(0, musicBoxPercent - drain);
    if (musicBoxPercent <= 0) {
      return makeJumpscare(
        prev,
        'puppet',
        { elapsedSec, hour, powerPercent: nextPower, usageBars, musicBoxPercent: 0, timers },
        events
      );
    }
  }

  // 2. Active Office Threats: Golden Freddy & Toy Bonnie
  if (goldenThreatSec > 0) {
    if (prev.monitorOpen || prev.maskOn) {
      goldenThreatSec = 0;
      events.push('mask_fooled');
    } else {
      goldenThreatSec -= dt;
      if (goldenThreatSec <= 0) {
        return makeJumpscare(
          prev,
          'golden_freddy',
          { elapsedSec, hour, powerPercent: nextPower, usageBars, goldenThreatSec: 0, timers },
          events
        );
      }
    }
  }

  if (toyBonnieThreatSec > 0) {
    if (prev.maskOn && !prev.monitorOpen) {
      toyBonnieThreatSec = 0;
      events.push('mask_fooled');
    } else {
      toyBonnieThreatSec -= dt;
      if (toyBonnieThreatSec <= 0) {
        return makeJumpscare(
          prev,
          'toy_bonnie',
          { elapsedSec, hour, powerPercent: nextPower, usageBars, toyBonnieThreatSec: 0, timers },
          events
        );
      }
    }
  }

  // 3. Active Nightmare Fredbear door flash countdown
  if (nightmareSide !== null) {
    const blocked =
      (nightmareSide === 'left' && prev.leftDoorClosed) ||
      (nightmareSide === 'right' && prev.rightDoorClosed);
    if (blocked) {
      nightmareSide = null;
      nightmareTimerSec = 0;
      events.push('door_bang');
    } else {
      nightmareTimerSec -= dt;
      if (nightmareTimerSec <= 0) {
        return makeJumpscare(
          prev,
          'nightmare_fredbear',
          { elapsedSec, hour, powerPercent: nextPower, usageBars, nightmareSide: null, nightmareTimerSec: 0, timers },
          events
        );
      }
    }
  }

  // 4. Bonnie opportunity every 4.97s
  if (timers.bonnie >= 4.97) {
    timers.bonnie -= 4.97;
    if (rollAiOpportunity(effectiveAi.bonnie, rng)) {
      if (bonnieLoc === 'LEFT_DOOR') {
        if (prev.leftDoorClosed) {
          bonnieLoc = 'CAM_1B';
          events.push('footstep_left');
        } else {
          return makeJumpscare(
            prev,
            'bonnie',
            { elapsedSec, hour, powerPercent: nextPower, usageBars, bonnieLoc: 'OFFICE', timers },
            events
          );
        }
      } else {
        const options = BONNIE_GRAPH[bonnieLoc] || ['CAM_1B'];
        bonnieLoc = options[Math.floor(rng() * options.length)];
        events.push(bonnieLoc === 'LEFT_DOOR' ? 'breathing' : 'footstep_left');
      }
    }
  }

  // 5. Chica opportunity every 4.98s
  if (timers.chica >= 4.98) {
    timers.chica -= 4.98;
    if (rollAiOpportunity(effectiveAi.chica, rng)) {
      if (chicaLoc === 'RIGHT_DOOR') {
        if (prev.rightDoorClosed) {
          chicaLoc = 'CAM_1B';
          events.push('footstep_right');
        } else {
          return makeJumpscare(
            prev,
            'chica',
            { elapsedSec, hour, powerPercent: nextPower, usageBars, chicaLoc: 'OFFICE', timers },
            events
          );
        }
      } else {
        const options = CHICA_GRAPH[chicaLoc] || ['CAM_1B'];
        chicaLoc = options[Math.floor(rng() * options.length)];
        if (chicaLoc === 'CAM_6') {
          events.push('kitchen_pots');
        } else if (chicaLoc === 'RIGHT_DOOR') {
          events.push('breathing');
        } else {
          events.push('footstep_right');
        }
      }
    }
  }

  // 6. Freddy opportunity every 3.5s (stalled if watched on cam)
  if (timers.freddy >= 3.5) {
    timers.freddy -= 3.5;
    const isWatched = prev.monitorOpen && prev.activeCam === freddyLoc;
    if (!isWatched && rollAiOpportunity(effectiveAi.freddy, rng)) {
      const idx = FREDDY_PATH.indexOf(freddyLoc);
      if (freddyLoc === 'RIGHT_DOOR') {
        if (prev.rightDoorClosed) {
          freddyLoc = 'CAM_4A';
          events.push('freddy_laugh');
        } else {
          return makeJumpscare(
            prev,
            'freddy',
            { elapsedSec, hour, powerPercent: nextPower, usageBars, freddyLoc: 'OFFICE', timers },
            events
          );
        }
      } else if (idx >= 0 && idx < FREDDY_PATH.length - 1) {
        freddyLoc = FREDDY_PATH[idx + 1];
        events.push('freddy_laugh');
      }
    }
  }

  // 7. Foxy opportunity every 5.01s (stalled when camera monitor is open)
  if (timers.foxy >= 5.01) {
    timers.foxy -= 5.01;
    if (foxyStage >= 3) {
      if (prev.leftDoorClosed) {
        foxyDoorStrikes += 1;
        const drainHit = Math.min(11, 1 + foxyDoorStrikes * 5);
        nextPower = Math.max(0, nextPower - drainHit);
        foxyStage = 0;
        events.push('door_bang');
      } else {
        return makeJumpscare(
          prev,
          'foxy',
          { elapsedSec, hour, powerPercent: nextPower, usageBars, foxyStage: 3, timers },
          events
        );
      }
    } else if (!prev.monitorOpen && rollAiOpportunity(effectiveAi.foxy, rng)) {
      foxyStage = Math.min(3, foxyStage + 1);
      if (foxyStage === 3) {
        events.push('foxy_run');
      }
    }
  }

  // 8. Circus Baby opportunity every 4.4s (East Hall stalker -> Right Door)
  if (timers.baby >= 4.4) {
    timers.baby -= 4.4;
    if (rollAiOpportunity(effectiveAi.baby, rng)) {
      const idx = BABY_PATH.indexOf(babyLoc);
      if (babyLoc === 'RIGHT_DOOR') {
        if (prev.rightDoorClosed) {
          babyLoc = 'CAM_1B';
          events.push('door_bang');
        } else {
          return makeJumpscare(
            prev,
            'baby',
            { elapsedSec, hour, powerPercent: nextPower, usageBars, babyLoc: 'OFFICE', timers },
            events
          );
        }
      } else if (idx >= 0 && idx < BABY_PATH.length - 1) {
        babyLoc = BABY_PATH[idx + 1];
        events.push(babyLoc === 'RIGHT_DOOR' ? 'breathing' : 'footstep_right');
      }
    }
  }

  // 9. Vent crawlers: Springtrap, Mangle, Balloon Boy every 5.5s
  if (timers.vent >= 5.5) {
    timers.vent -= 5.5;

    // Springtrap
    if (effectiveAi.springtrap > 0 && rollAiOpportunity(effectiveAi.springtrap, rng)) {
      if (springtrapStage >= 2) {
        if (prev.ventClosed) {
          springtrapStage = 0;
          events.push('vent_thud');
        } else {
          return makeJumpscare(
            prev,
            'springtrap',
            { elapsedSec, hour, powerPercent: nextPower, usageBars, springtrapStage: 2, timers },
            events
          );
        }
      } else {
        springtrapStage += 1;
        events.push('vent_crawl');
      }
    }

    // Mangle
    if (effectiveAi.mangle > 0 && rollAiOpportunity(effectiveAi.mangle, rng)) {
      if (mangleStage >= 2) {
        if (prev.ventClosed) {
          mangleStage = 0;
          events.push('vent_thud');
        } else {
          return makeJumpscare(
            prev,
            'mangle',
            { elapsedSec, hour, powerPercent: nextPower, usageBars, mangleStage: 2, timers },
            events
          );
        }
      } else {
        mangleStage += 1;
        events.push('static_burst');
      }
    }

    // Balloon Boy (jams lights instead of killing)
    if (effectiveAi.balloon_boy > 0 && rollAiOpportunity(effectiveAi.balloon_boy, rng)) {
      if (balloonBoyStage >= 2) {
        if (prev.ventClosed) {
          balloonBoyStage = 0;
          events.push('vent_thud');
        } else {
          balloonBoyStage = 0;
          lightsDisabledSec = 10;
          leftLightOn = false;
          rightLightOn = false;
          events.push('bb_laugh');
        }
      } else {
        balloonBoyStage += 1;
        events.push('vent_crawl');
      }
    }
  }

  // 10. Office Manifestations: Golden Freddy & Toy Bonnie every 6.8s (only when idle & after 4s grace)
  if (timers.officeThreat >= 6.8) {
    timers.officeThreat -= 6.8;
    if (elapsedSec > 4 && goldenThreatSec <= 0 && toyBonnieThreatSec <= 0) {
      if (effectiveAi.golden_freddy > 0 && !prev.monitorOpen && rollAiOpportunity(effectiveAi.golden_freddy, rng)) {
        goldenThreatSec = Math.max(2.4, 4.4 - effectiveAi.golden_freddy * 0.08);
        events.push('golden_appear');
      } else if (effectiveAi.toy_bonnie > 0 && !prev.maskOn && rollAiOpportunity(effectiveAi.toy_bonnie, rng)) {
        toyBonnieThreatSec = Math.max(2.6, 4.6 - effectiveAi.toy_bonnie * 0.08);
        events.push('static_burst');
      }
    }
  }

  // 11. Nightmare Fredbear invisible door flash every 7.5s
  if (timers.nightmare >= 7.5) {
    timers.nightmare -= 7.5;
    if (elapsedSec > 5 && nightmareSide === null && effectiveAi.nightmare_fredbear > 0) {
      if (rollAiOpportunity(effectiveAi.nightmare_fredbear, rng)) {
        nightmareSide = rng() < 0.5 ? 'left' : 'right';
        nightmareTimerSec = Math.max(2.5, 4.5 - effectiveAi.nightmare_fredbear * 0.08);
        events.push('nightmare_laugh');
      }
    }
  }

  // Camera-movement static interference cue when a viewed camera changes occupancy
  if (prev.monitorOpen) {
    const cam = prev.activeCam;
    const viewedChanged =
      (prevBonnieLoc !== bonnieLoc && (prevBonnieLoc === cam || bonnieLoc === cam)) ||
      (prevChicaLoc !== chicaLoc && (prevChicaLoc === cam || chicaLoc === cam)) ||
      (prevFreddyLoc !== freddyLoc && (prevFreddyLoc === cam || freddyLoc === cam)) ||
      (prevBabyLoc !== babyLoc && (prevBabyLoc === cam || babyLoc === cam));
    if (viewedChanged) {
      camInterferenceSec = 1.25;
      if (!events.includes('static_burst')) {
        events.push('static_burst');
      }
    }
  }

  return {
    ...prev,
    elapsedSec,
    hour,
    powerPercent: nextPower,
    usageBars,
    leftLightOn,
    rightLightOn,
    lightsDisabledSec,
    bonnieLoc,
    chicaLoc,
    freddyLoc,
    babyLoc,
    foxyStage,
    foxyDoorStrikes,
    musicBoxPercent,
    springtrapStage,
    mangleStage,
    balloonBoyStage,
    goldenThreatSec,
    toyBonnieThreatSec,
    nightmareSide,
    nightmareTimerSec,
    camInterferenceSec,
    timers,
    lastEvents: events,
  };
}
