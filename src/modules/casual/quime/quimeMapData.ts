import type { CasualGameId } from '../../../core/types/vault';

export const QUIME_MAP_WIDTH = 52;
export const QUIME_MAP_HEIGHT = 40;
export const QUIME_TILE_SIZE = 16;

export type QuimeTileKind =
  | 'grass'
  | 'dirt_path'
  | 'stone_path'
  | 'plaza'
  | 'water'
  | 'bridge'
  | 'tall_grass'
  | 'tall_grass_coast'
  | 'tall_grass_volcano'
  | 'plateau_dirt'
  | 'stairs'
  | 'tree_oak'
  | 'tree_pine'
  | 'tree_cherry'
  | 'tree_autumn'
  | 'tree_palm'
  | 'bush'
  | 'wall'
  | 'roof'
  | 'door'
  | 'flower';

export interface QuimeBuildingDef {
  id: CasualGameId;
  styleKey: CasualGameId;
  name: string;
  shortLabel: string;
  category: 'destaque' | 'arcade' | 'estrategia' | 'criativo';
  x: number;
  y: number;
  w: number;
  h: number;
  doorX: number;
  doorY: number;
  returnX: number;
  returnY: number;
  roofColor: string;
  wallColor: string;
  accentColor: string;
  badgeText: string;
  description: string;
}

export interface QuimeServiceSpot {
  id: 'poke_center' | 'poke_mart' | 'avatar_studio';
  label: string;
  x: number; // interact/return tile in front of door
  y: number;
  bx: number;
  by: number;
  bw: number;
  bh: number;
  doorX: number;
  doorY: number;
  accentColor: string;
  description: string;
}

export type QuimePropKind =
  | 'fountain'
  | 'bench'
  | 'lamp'
  | 'fence_h'
  | 'signpost'
  | 'crate'
  | 'moss_rock'
  | 'log'
  | 'lily_pad'
  | 'autumn_lantern';

export interface QuimePropDef {
  id: string;
  kind: QuimePropKind;
  x: number;
  y: number;
  solid?: boolean;
  lightRadius?: number;
  label?: string;
}

export interface QuimeWildZone {
  id: 'bosque_inicial' | 'margem_azul' | 'cratera_carmesim';
  name: string;
  biomeTile: 'tall_grass' | 'tall_grass_coast' | 'tall_grass_volcano';
  minLv: number;
  maxLv: number;
  encounters: Array<{ speciesId: string; weight: number }>;
}

export interface QuimeTrainerDef {
  id: string;
  name: string;
  title: string;
  x: number;
  y: number;
  facing: 'up' | 'down' | 'left' | 'right';
  shirtColor: string;
  hairColor: string;
  badgeName?: string;
  rewardCoins: number;
  intro: string;
  party: Array<{ speciesId: string; level: number }>;
}

export interface QuimeGroundItem {
  id: string;
  x: number;
  y: number;
  item: 'pokeball' | 'superball' | 'ultraball' | 'potion' | 'super_potion' | 'antidote';
  qty: number;
  label: string;
}

/**
 * All 12 non-Pokémon Casual games mapped as unique themed buildings in Quimê.
 * `pocket_monsters` (Poké Sabor) is embedded directly in the overworld.
 */
export const QUIME_BUILDINGS: QuimeBuildingDef[] = [
  {
    id: 'arkanyamon',
    styleKey: 'arkanyamon',
    name: 'Guilda Arkanyamon',
    shortLabel: 'Arkanyamon',
    category: 'destaque',
    x: 5,
    y: 4,
    w: 6,
    h: 4,
    doorX: 8,
    doorY: 7,
    returnX: 8,
    returnY: 8,
    roofColor: '#9F1239',
    wallColor: '#3B1D36',
    accentColor: '#F43F5E',
    badgeText: 'TCG',
    description: 'Arena & Coliseu de cartas com estandartes carmesim.',
  },
  {
    id: 'fogo_agua',
    styleKey: 'fogo_agua',
    name: 'Templo SharkLava & BoyGirl',
    shortLabel: 'SharkLava',
    category: 'destaque',
    x: 13,
    y: 4,
    w: 5,
    h: 4,
    doorX: 15,
    doorY: 7,
    returnX: 15,
    returnY: 8,
    roofColor: '#C2410C',
    wallColor: '#292524',
    accentColor: '#38BDF8',
    badgeText: 'COOP',
    description: '5 fases elementais no templo + fase aleatória.',
  },
  {
    id: 'fnaf1',
    styleKey: 'fnaf1',
    name: 'Pizzaria PHP Extreme',
    shortLabel: 'PHP Extreme',
    category: 'destaque',
    x: 20,
    y: 4,
    w: 5,
    h: 4,
    doorX: 22,
    doorY: 7,
    returnX: 22,
    returnY: 8,
    roofColor: '#6B21A8',
    wallColor: '#1E1B2E',
    accentColor: '#C084FC',
    badgeText: '6AM',
    description: '12 animatrônicos (IA 0–20) + Crie sua Pizzaria.',
  },
  {
    id: 'vizinho',
    styleKey: 'vizinho',
    name: 'Portaria Três Batidinhas',
    shortLabel: '3 Batidinhas',
    category: 'estrategia',
    x: 27,
    y: 4,
    w: 5,
    h: 4,
    doorX: 29,
    doorY: 7,
    returnX: 29,
    returnY: 8,
    roofColor: '#0F766E',
    wallColor: '#1E293B',
    accentColor: '#2DD4BF',
    badgeText: 'D.D.D',
    description: 'Inspeção de documentos para detectar doppelgängers.',
  },
  {
    id: 'fnf',
    styleKey: 'fnf',
    name: 'Clube FNF Slá',
    shortLabel: 'FNF Slá',
    category: 'arcade',
    x: 34,
    y: 4,
    w: 5,
    h: 4,
    doorX: 36,
    doorY: 7,
    returnX: 36,
    returnY: 8,
    roofColor: '#BE185D',
    wallColor: '#1F1630',
    accentColor: '#F472B6',
    badgeText: 'RITMO',
    description: 'Ritmo 60 FPS com 4 pistas e Chart Editor.',
  },
  {
    id: 'soul_battle',
    styleKey: 'soul_battle',
    name: 'Ruínas Conto de Baixo',
    shortLabel: 'Conto Baixo',
    category: 'arcade',
    x: 41,
    y: 4,
    w: 6,
    h: 4,
    doorX: 44,
    doorY: 7,
    returnX: 44,
    returnY: 8,
    roofColor: '#991B1B',
    wallColor: '#2A1A1F',
    accentColor: '#FACC15',
    badgeText: 'ALMA',
    description: 'Turnos + bullet-hell com Lutar, Agir (IA), Item e Poupar.',
  },
  {
    id: 'xadrez',
    styleKey: 'xadrez',
    name: 'Pavilhão de Xadrez',
    shortLabel: 'Xadrez',
    category: 'estrategia',
    x: 5,
    y: 12,
    w: 5,
    h: 4,
    doorX: 7,
    doorY: 15,
    returnX: 7,
    returnY: 16,
    roofColor: '#475569',
    wallColor: '#E2E8F0',
    accentColor: '#94A3B8',
    badgeText: 'REI',
    description: 'Partida clássica completa com notação algébrica.',
  },
  {
    id: 'velha',
    styleKey: 'velha',
    name: 'Chalé do Asilo',
    shortLabel: 'Asilo (Velha)',
    category: 'estrategia',
    x: 12,
    y: 13,
    w: 5,
    h: 4,
    doorX: 14,
    doorY: 16,
    returnX: 14,
    returnY: 17,
    roofColor: '#0369A1',
    wallColor: '#E0F2FE',
    accentColor: '#38BDF8',
    badgeText: 'X/O',
    description: 'Jogo da velha clássico e Modo Infinito (Bolt).',
  },
  {
    id: 'memoria',
    styleKey: 'memoria',
    name: 'Casa Alzheimer',
    shortLabel: 'Alzheimer',
    category: 'estrategia',
    x: 6,
    y: 20,
    w: 5,
    h: 4,
    doorX: 8,
    doorY: 23,
    returnX: 8,
    returnY: 24,
    roofColor: '#4338CA',
    wallColor: '#1E1B4B',
    accentColor: '#818CF8',
    badgeText: 'PAR',
    description: 'Desafio de pares cronometrado em 3 tamanhos.',
  },
  {
    id: 'campo_minado',
    styleKey: 'campo_minado',
    name: 'Oficina Menção Honrosa',
    shortLabel: 'Minado',
    category: 'estrategia',
    x: 13,
    y: 20,
    w: 5,
    h: 4,
    doorX: 15,
    doorY: 23,
    returnX: 15,
    returnY: 24,
    roofColor: '#B45309',
    wallColor: '#292524',
    accentColor: '#F59E0B',
    badgeText: 'BOMB',
    description: 'Dedução lógica clássica em 3 dificuldades.',
  },
  {
    id: 'snake',
    styleKey: 'snake',
    name: 'Arcade Lúcia Cobra',
    shortLabel: 'Lúcia Cobra',
    category: 'arcade',
    x: 35,
    y: 13,
    w: 5,
    h: 4,
    doorX: 37,
    doorY: 16,
    returnX: 37,
    returnY: 17,
    roofColor: '#15803D',
    wallColor: '#14532D',
    accentColor: '#4ADE80',
    badgeText: '60FPS',
    description: 'Arcade retrô 60 FPS com maçãs douradas e 3 modos.',
  },
  {
    id: 'dino',
    styleKey: 'dino',
    name: 'Museu Jurassir',
    shortLabel: 'Jurassir',
    category: 'arcade',
    x: 42,
    y: 12,
    w: 5,
    h: 4,
    doorX: 44,
    doorY: 15,
    returnX: 44,
    returnY: 16,
    roofColor: '#A16207',
    wallColor: '#FEF3C7',
    accentColor: '#FACC15',
    badgeText: 'RUN',
    description: 'Corrida infinita com pulo duplo e skins.',
  },
];

export const QUIME_SERVICE_SPOTS: QuimeServiceSpot[] = [
  {
    id: 'poke_center',
    label: 'Centro Poké',
    x: 21,
    y: 15,
    bx: 19,
    by: 11,
    bw: 4,
    bh: 4,
    doorX: 21,
    doorY: 14,
    accentColor: '#EF4444',
    description: 'Cura 100% da equipe, status e PP gratuitamente.',
  },
  {
    id: 'avatar_studio',
    label: 'Estúdio Visual',
    x: 26,
    y: 15,
    bx: 24,
    by: 11,
    bw: 4,
    bh: 4,
    doorX: 26,
    doorY: 14,
    accentColor: '#EC4899',
    description: 'Personalize cabelo, pele, roupas e nome do avatar.',
  },
  {
    id: 'poke_mart',
    label: 'Loja & Box',
    x: 31,
    y: 15,
    bx: 29,
    by: 11,
    bw: 4,
    bh: 4,
    doorX: 31,
    doorY: 14,
    accentColor: '#38BDF8',
    description: 'Compre Poké Bolas, poções e gerencie equipe/Box.',
  },
];

export const QUIME_PROPS: QuimePropDef[] = [
  { id: 'fountain_center', kind: 'fountain', x: 25, y: 17, solid: true, label: 'Fonte de Quimê' },
  // Plaza benches & lamps
  { id: 'bench_p1', kind: 'bench', x: 22, y: 17, solid: true },
  { id: 'bench_p2', kind: 'bench', x: 29, y: 17, solid: true },
  { id: 'bench_p3', kind: 'bench', x: 22, y: 20, solid: true },
  { id: 'bench_p4', kind: 'bench', x: 29, y: 20, solid: true },
  { id: 'lamp_p1', kind: 'lamp', x: 19, y: 15, solid: true, lightRadius: 4.5 },
  { id: 'lamp_p2', kind: 'lamp', x: 33, y: 15, solid: true, lightRadius: 4.5 },
  { id: 'lamp_p3', kind: 'lamp', x: 19, y: 22, solid: true, lightRadius: 4.5 },
  { id: 'lamp_p4', kind: 'lamp', x: 33, y: 22, solid: true, lightRadius: 4.5 },
  // Neighborhood street lamps
  { id: 'lamp_nw', kind: 'lamp', x: 11, y: 8, solid: true, lightRadius: 4.2 },
  { id: 'lamp_n', kind: 'lamp', x: 25, y: 8, solid: true, lightRadius: 4.2 },
  { id: 'lamp_ne', kind: 'lamp', x: 39, y: 8, solid: true, lightRadius: 4.2 },
  { id: 'lamp_sw', kind: 'lamp', x: 11, y: 18, solid: true, lightRadius: 4.2 },
  { id: 'lamp_se', kind: 'lamp', x: 40, y: 18, solid: true, lightRadius: 4.2 },
  // Signposts & fences
  { id: 'sign_plaza_s', kind: 'signpost', x: 24, y: 23, solid: true, label: 'Sul: Zonas Selvagens' },
  { id: 'sign_west', kind: 'signpost', x: 18, y: 16, solid: true, label: 'Oeste: Estratégia' },
  { id: 'sign_east', kind: 'signpost', x: 34, y: 16, solid: true, label: 'Leste: Arcades' },
  { id: 'fence_velha_1', kind: 'fence_h', x: 12, y: 17, solid: true },
  { id: 'fence_velha_2', kind: 'fence_h', x: 16, y: 17, solid: true },
  { id: 'crate_mart_1', kind: 'crate', x: 33, y: 13, solid: true },
  // Bosque Esmeralda props
  { id: 'log_bosque_1', kind: 'log', x: 7, y: 29, solid: true },
  { id: 'rock_bosque_1', kind: 'moss_rock', x: 14, y: 28, solid: true },
  { id: 'rock_bosque_2', kind: 'moss_rock', x: 6, y: 34, solid: true },
  // Lagoa Safira lily pads
  { id: 'lily_1', kind: 'lily_pad', x: 21, y: 31, solid: false },
  { id: 'lily_2', kind: 'lily_pad', x: 29, y: 32, solid: false },
  { id: 'lily_3', kind: 'lily_pad', x: 24, y: 34, solid: false },
  // Cânion Rubi autumn lanterns
  { id: 'lantern_r1', kind: 'autumn_lantern', x: 36, y: 27, solid: true, lightRadius: 4.5 },
  { id: 'lantern_r2', kind: 'autumn_lantern', x: 42, y: 30, solid: true, lightRadius: 4.5 },
  { id: 'lantern_r3', kind: 'autumn_lantern', x: 45, y: 34, solid: true, lightRadius: 4.5 },
];

export const QUIME_WILD_ZONES: QuimeWildZone[] = [
  {
    id: 'bosque_inicial',
    name: 'Bosque Esmeralda',
    biomeTile: 'tall_grass',
    minLv: 3,
    maxLv: 7,
    encounters: [
      { speciesId: 'pidgey', weight: 22 },
      { speciesId: 'rattata', weight: 20 },
      { speciesId: 'caterpie', weight: 16 },
      { speciesId: 'weedle', weight: 14 },
      { speciesId: 'pikachu', weight: 10 },
      { speciesId: 'oddish', weight: 10 },
      { speciesId: 'eevee', weight: 8 },
    ],
  },
  {
    id: 'margem_azul',
    name: 'Lagoa Safira',
    biomeTile: 'tall_grass_coast',
    minLv: 9,
    maxLv: 15,
    encounters: [
      { speciesId: 'psyduck', weight: 20 },
      { speciesId: 'poliwag', weight: 18 },
      { speciesId: 'magikarp', weight: 16 },
      { speciesId: 'staryu', weight: 14 },
      { speciesId: 'abra', weight: 12 },
      { speciesId: 'dratini', weight: 10 },
      { speciesId: 'lapras', weight: 10 },
    ],
  },
  {
    id: 'cratera_carmesim',
    name: 'Cânion Rubi',
    biomeTile: 'tall_grass_volcano',
    minLv: 16,
    maxLv: 25,
    encounters: [
      { speciesId: 'growlithe', weight: 18 },
      { speciesId: 'vulpix', weight: 16 },
      { speciesId: 'gastly', weight: 16 },
      { speciesId: 'machop', weight: 14 },
      { speciesId: 'onix', weight: 12 },
      { speciesId: 'scyther', weight: 10 },
      { speciesId: 'snorlax', weight: 8 },
      { speciesId: 'articuno', weight: 3 },
      { speciesId: 'mewtwo', weight: 3 },
    ],
  },
];

export const QUIME_TRAINERS: QuimeTrainerDef[] = [
  {
    id: 'trainer_brock',
    name: 'Brock',
    title: 'Líder Rocha',
    x: 11,
    y: 30,
    facing: 'right',
    shirtColor: '#D97706',
    hairColor: '#292524',
    badgeName: 'Insígnia Rocha',
    rewardCoins: 280,
    intro: 'Brock: "As rochas do Bosque Esmeralda são indestrutíveis! Vamos batalhar!"',
    party: [
      { speciesId: 'geodude', level: 8 },
      { speciesId: 'onix', level: 10 },
    ],
  },
  {
    id: 'trainer_misty',
    name: 'Misty',
    title: 'Líder Cascata',
    x: 26,
    y: 28,
    facing: 'down',
    shirtColor: '#FACC15',
    hairColor: '#EA580C',
    badgeName: 'Insígnia Cascata',
    rewardCoins: 360,
    intro: 'Misty: "A maré da Lagoa Safira está a meu favor. Prepare-se!"',
    party: [
      { speciesId: 'staryu', level: 12 },
      { speciesId: 'starmie', level: 15 },
    ],
  },
  {
    id: 'trainer_sabrina',
    name: 'Sabrina',
    title: 'Mestra Psíquica',
    x: 38,
    y: 29,
    facing: 'left',
    shirtColor: '#DB2777',
    hairColor: '#1E293B',
    badgeName: 'Insígnia Pântano',
    rewardCoins: 480,
    intro: 'Sabrina: "Eu já previ sua derrota... a menos que me surpreenda."',
    party: [
      { speciesId: 'kadabra', level: 17 },
      { speciesId: 'alakazam', level: 20 },
    ],
  },
  {
    id: 'trainer_campeao',
    name: 'Red',
    title: 'Lenda de Kanto',
    x: 44,
    y: 33,
    facing: 'left',
    shirtColor: '#DC2626',
    hairColor: '#0F172A',
    badgeName: 'Coroa de Quimê',
    rewardCoins: 800,
    intro: 'Red: "..." (Ele ajusta o boné e saca sua Poké Bola!)',
    party: [
      { speciesId: 'pikachu', level: 22 },
      { speciesId: 'charizard', level: 24 },
      { speciesId: 'snorlax', level: 25 },
    ],
  },
];

export const QUIME_GROUND_ITEMS: QuimeGroundItem[] = [
  { id: 'item_bosque_1', x: 5, y: 31, item: 'pokeball', qty: 3, label: '3x Poké Bola' },
  { id: 'item_bosque_2', x: 15, y: 34, item: 'potion', qty: 2, label: '2x Poção' },
  { id: 'item_coast_1', x: 26, y: 32, item: 'superball', qty: 2, label: '2x Great Ball' },
  { id: 'item_coast_2', x: 31, y: 29, item: 'antidote', qty: 2, label: '2x Antídoto' },
  { id: 'item_volcano_1', x: 37, y: 35, item: 'ultraball', qty: 2, label: '2x Ultra Ball' },
  { id: 'item_volcano_2', x: 46, y: 29, item: 'super_potion', qty: 2, label: '2x Super Poção' },
];

export const QUIME_SPAWN = { x: 26, y: 20 };

function pickForestTree(x: number, y: number): QuimeTileKind {
  const hash = (x * 37 + y * 17) % 10;
  if (hash < 4) return 'tree_oak';
  if (hash < 7) return 'tree_pine';
  if (hash < 9) return 'tree_cherry';
  return 'bush';
}

function carvePath(
  grid: QuimeTileKind[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  kind: QuimeTileKind,
  width = 2
): void {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      for (let w = 0; w < width; w++) {
        const ty = y + (x0 === x1 ? 0 : w);
        const tx = x + (y0 === y1 ? 0 : w);
        if (grid[ty]?.[tx]) grid[ty][tx] = kind;
      }
    }
  }
}

function buildQuimeGrid(): QuimeTileKind[][] {
  const grid: QuimeTileKind[][] = Array.from({ length: QUIME_MAP_HEIGHT }, () =>
    Array.from({ length: QUIME_MAP_WIDTH }, () => 'grass' as QuimeTileKind)
  );

  // 1) Organic layered forest border (irregular depth 2..3)
  for (let y = 0; y < QUIME_MAP_HEIGHT; y++) {
    for (let x = 0; x < QUIME_MAP_WIDTH; x++) {
      const waveTop = 2 + ((x * 7) % 3 === 0 ? 1 : 0);
      const waveBot = QUIME_MAP_HEIGHT - 2 - ((x * 5) % 2);
      const waveLeft = 2 + ((y * 3) % 2);
      const waveRight = QUIME_MAP_WIDTH - 2 - ((y * 11) % 2);
      if (x < waveLeft || x >= waveRight || y < waveTop || y >= waveBot) {
        grid[y][x] = pickForestTree(x, y);
      }
    }
  }

  // Scattered decorative trees inside city edges
  const cityTrees: Array<[number, number, QuimeTileKind]> = [
    [3, 9, 'tree_cherry'], [18, 9, 'tree_cherry'], [33, 9, 'tree_cherry'],
    [48, 9, 'tree_oak'], [3, 18, 'tree_oak'], [18, 23, 'tree_pine'],
    [34, 23, 'tree_pine'], [48, 19, 'tree_palm'], [47, 15, 'tree_palm'],
    [40, 14, 'tree_palm'], [11, 11, 'bush'], [18, 12, 'bush'], [34, 12, 'bush'],
  ];
  for (const [tx, ty, kind] of cityTrees) {
    if (grid[ty]?.[tx]) grid[ty][tx] = kind;
  }

  // 2) Winding stone & dirt neighborhood avenues
  // North avenue (y: 8..9)
  carvePath(grid, 6, 8, 45, 8, 'stone_path', 2);
  // Central connector north -> plaza
  carvePath(grid, 25, 8, 25, 14, 'stone_path', 2);
  // West neighborhood loop
  carvePath(grid, 7, 16, 18, 16, 'stone_path', 2);
  carvePath(grid, 11, 8, 11, 24, 'dirt_path', 2);
  carvePath(grid, 7, 24, 18, 24, 'dirt_path', 2);
  // East neighborhood loop
  carvePath(grid, 34, 16, 45, 16, 'stone_path', 2);
  carvePath(grid, 33, 8, 33, 24, 'dirt_path', 2);
  carvePath(grid, 34, 21, 45, 21, 'dirt_path', 2);
  // South avenue connecting plaza to the 3 wild zones (y: 23..25)
  carvePath(grid, 25, 22, 25, 26, 'stone_path', 2);
  carvePath(grid, 9, 25, 42, 25, 'dirt_path', 1);

  // 3) Central Plaza (x: 19..33, y: 14..22)
  for (let y = 14; y <= 22; y++) {
    for (let x = 19; x <= 33; x++) {
      grid[y][x] = 'plaza';
    }
  }
  // Fountain basin at plaza center (25..26, 17..18)
  for (let y = 17; y <= 18; y++) {
    for (let x = 25; x <= 26; x++) {
      grid[y][x] = 'water';
    }
  }

  // Flower beds around plaza & cottages
  const flowers: Array<[number, number]> = [
    [19, 14], [23, 14], [28, 14], [33, 14],
    [20, 21], [21, 21], [31, 21], [32, 21],
    [13, 17], [15, 17], [36, 17], [43, 16],
    [9, 10], [21, 10], [31, 10], [43, 10],
  ];
  for (const [fx, fy] of flowers) {
    if (grid[fy]?.[fx]) grid[fy][fx] = 'flower';
  }

  // 4) Organic Wild Zone 1: Bosque Esmeralda (south-west)
  for (let y = 26; y <= 36; y++) {
    for (let x = 4; x <= 17; x++) {
      const dist = Math.hypot((x - 10.5) / 6.8, (y - 31) / 5.2);
      if (dist <= 1.05) {
        grid[y][x] = 'tall_grass';
      }
    }
  }
  // Winding dirt trail through Bosque Esmeralda
  const bosqueTrail: Array<[number, number]> = [
    [10, 26], [10, 27], [11, 27], [11, 28], [12, 28], [12, 29],
    [11, 30], [10, 30], [9, 30], [9, 31], [8, 31], [7, 31], [6, 31], [5, 31],
    [10, 31], [10, 32], [11, 32], [12, 32], [13, 33], [14, 33], [15, 34],
  ];
  for (const [tx, ty] of bosqueTrail) {
    grid[ty][tx] = 'dirt_path';
  }
  grid[28][8] = 'tree_oak';
  grid[33][6] = 'tree_pine';
  grid[34][12] = 'tree_oak';

  // 5) Organic Wild Zone 2: Lagoa Safira (south-center)
  for (let y = 26; y <= 36; y++) {
    for (let x = 19; x <= 33; x++) {
      const outer = Math.hypot((x - 26) / 7.2, (y - 31) / 5.2);
      if (outer <= 1.05) {
        grid[y][x] = 'tall_grass_coast';
      }
      const lake = Math.hypot((x - 26) / 4.8, (y - 31.5) / 3.4);
      if (lake <= 1.0) {
        grid[y][x] = 'water';
      }
    }
  }
  // Central islet in Lagoa Safira + wooden bridge/pier
  for (let y = 31; y <= 32; y++) {
    for (let x = 25; x <= 27; x++) {
      grid[y][x] = 'dirt_path';
    }
  }
  for (let y = 26; y <= 30; y++) {
    grid[y][26] = y >= 29 ? 'bridge' : 'dirt_path';
  }
  grid[31][24] = 'bridge';
  grid[31][23] = 'bridge';
  grid[31][28] = 'bridge';
  grid[31][29] = 'bridge';
  grid[29][31] = 'dirt_path';

  // 6) Organic Wild Zone 3: Cânion Rubi / Trilha de Outono (south-east)
  for (let y = 26; y <= 36; y++) {
    for (let x = 35; x <= 47; x++) {
      const dist = Math.hypot((x - 41) / 6.2, (y - 31) / 5.2);
      if (dist <= 1.05) {
        grid[y][x] = y >= 31 ? 'plateau_dirt' : 'tall_grass_volcano';
      }
    }
  }
  // Ruby tall-grass patches on plateau
  const rubyPatches: Array<[number, number]> = [
    [36, 32], [37, 32], [38, 32], [36, 33], [37, 33], [37, 34], [38, 34],
    [40, 33], [41, 33], [42, 34], [43, 34], [45, 31], [46, 31], [46, 32],
  ];
  for (const [rx, ry] of rubyPatches) {
    grid[ry][rx] = 'tall_grass_volcano';
  }
  // Stone stairs & trail
  grid[26][39] = 'dirt_path';
  grid[27][39] = 'dirt_path';
  grid[28][39] = 'stairs';
  grid[29][39] = 'stairs';
  grid[29][38] = 'plateau_dirt';
  grid[30][39] = 'plateau_dirt';
  grid[31][40] = 'plateau_dirt';
  grid[32][41] = 'plateau_dirt';
  grid[32][42] = 'stairs';
  grid[33][43] = 'plateau_dirt';
  grid[33][44] = 'plateau_dirt';
  grid[29][46] = 'plateau_dirt';
  grid[35][37] = 'plateau_dirt';
  // Autumn trees
  grid[27][44] = 'tree_autumn';
  grid[34][46] = 'tree_autumn';
  grid[35][35] = 'tree_autumn';

  // 7) Stamp 3 Plaza Service Buildings
  for (const s of QUIME_SERVICE_SPOTS) {
    for (let dy = 0; dy < s.bh; dy++) {
      for (let dx = 0; dx < s.bw; dx++) {
        const tx = s.bx + dx;
        const ty = s.by + dy;
        if (tx === s.doorX && ty === s.doorY) {
          grid[ty][tx] = 'door';
        } else if (dy < 2) {
          grid[ty][tx] = 'roof';
        } else {
          grid[ty][tx] = 'wall';
        }
      }
    }
    if (grid[s.y]?.[s.x]) grid[s.y][s.x] = 'plaza';
  }

  // 8) Stamp all 12 Game Buildings
  for (const b of QUIME_BUILDINGS) {
    for (let dy = 0; dy < b.h; dy++) {
      for (let dx = 0; dx < b.w; dx++) {
        const tx = b.x + dx;
        const ty = b.y + dy;
        if (tx === b.doorX && ty === b.doorY) {
          grid[ty][tx] = 'door';
        } else if (dy < 2) {
          grid[ty][tx] = 'roof';
        } else {
          grid[ty][tx] = 'wall';
        }
      }
    }
    if (grid[b.returnY]?.[b.returnX]) {
      grid[b.returnY][b.returnX] = 'stone_path';
    }
  }

  return grid;
}

export const QUIME_GRID: QuimeTileKind[][] = buildQuimeGrid();

const SOLID_TILES = new Set<QuimeTileKind>([
  'tree_oak',
  'tree_pine',
  'tree_cherry',
  'tree_autumn',
  'tree_palm',
  'bush',
  'wall',
  'roof',
  'water',
]);

export function isQuimeTileWalkable(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= QUIME_MAP_WIDTH || y >= QUIME_MAP_HEIGHT) return false;
  const tile = QUIME_GRID[y][x];
  if (SOLID_TILES.has(tile)) return false;

  for (const tr of QUIME_TRAINERS) {
    if (tr.x === x && tr.y === y) return false;
  }
  for (const prop of QUIME_PROPS) {
    if (!prop.solid) continue;
    if (prop.kind === 'fountain') {
      if (x >= prop.x && x <= prop.x + 1 && y >= prop.y && y <= prop.y + 1) return false;
    } else if (prop.x === x && prop.y === y) {
      return false;
    }
  }
  return true;
}

export function getBuildingAtDoor(x: number, y: number): QuimeBuildingDef | undefined {
  return QUIME_BUILDINGS.find(
    (b) => (b.doorX === x && b.doorY === y) || (b.returnX === x && b.returnY === y)
  );
}

export function getWildZoneAt(x: number, y: number): QuimeWildZone | undefined {
  const tile = QUIME_GRID[y]?.[x];
  if (!tile) return undefined;
  return QUIME_WILD_ZONES.find((z) => z.biomeTile === tile);
}

export function getLocationLabelAt(x: number, y: number): string {
  const zone = getWildZoneAt(x, y);
  if (zone) return zone.name;
  if (x >= 19 && x <= 33 && y >= 14 && y <= 22) return 'Praça Central de Quimê';
  let nearest: QuimeBuildingDef | null = null;
  let bestDist = 999;
  for (const b of QUIME_BUILDINGS) {
    const d = Math.abs(b.doorX - x) + Math.abs(b.doorY - y);
    if (d < bestDist) {
      bestDist = d;
      nearest = b;
    }
  }
  if (nearest && bestDist <= 6) return `Perto de ${nearest.name}`;
  return 'Cidade de Quimê';
}
