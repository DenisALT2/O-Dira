import type { CasualGameId } from '../../../core/types/vault';

export const QUIME_MAP_WIDTH = 48;
export const QUIME_MAP_HEIGHT = 36;
export const QUIME_TILE_SIZE = 32;

export type QuimeTileKind =
  | 'grass'
  | 'path'
  | 'plaza'
  | 'water'
  | 'tall_grass'
  | 'tall_grass_coast'
  | 'tall_grass_volcano'
  | 'tree'
  | 'wall'
  | 'roof'
  | 'door'
  | 'flower'
  | 'heal_pad'
  | 'mart_pad'
  | 'studio_pad';

export interface QuimeBuildingDef {
  id: CasualGameId;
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
  x: number;
  y: number;
  accentColor: string;
  description: string;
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
 * All 14 non-Pokémon Casual games mapped as physical buildings with doors in Quimê.
 * `pocket_monsters` (Poké Sabor) is embedded directly in the overworld (tall grass, trainers, center, items).
 */
export const QUIME_BUILDINGS: QuimeBuildingDef[] = [
  {
    id: 'arkanyamon',
    name: 'Guilda Arkanyamon',
    shortLabel: 'Arkanyamon',
    category: 'destaque',
    x: 4,
    y: 4,
    w: 5,
    h: 4,
    doorX: 6,
    doorY: 7,
    returnX: 6,
    returnY: 8,
    roofColor: '#BE185D',
    wallColor: '#3B1D36',
    accentColor: '#EC4899',
    badgeText: 'TCG',
    description: 'Coleção por franquias, baralhos e Arena 2P / Bot.',
  },
  {
    id: 'fogo_agua',
    name: 'Templo SharkLava & BoyGirl',
    shortLabel: 'SharkLava',
    category: 'destaque',
    x: 11,
    y: 4,
    w: 5,
    h: 4,
    doorX: 13,
    doorY: 7,
    returnX: 13,
    returnY: 8,
    roofColor: '#C2410C',
    wallColor: '#292524',
    accentColor: '#F97316',
    badgeText: 'COOP',
    description: '5 fases elementais no templo + fase aleatória.',
  },
  {
    id: 'fnaf1',
    name: 'Pizzaria PHP Extreme',
    shortLabel: 'PHP Extreme',
    category: 'destaque',
    x: 18,
    y: 4,
    w: 5,
    h: 4,
    doorX: 20,
    doorY: 7,
    returnX: 20,
    returnY: 8,
    roofColor: '#7E22CE',
    wallColor: '#1E1B2E',
    accentColor: '#A855F7',
    badgeText: '6AM',
    description: '12 animatrônicos (IA 0–20) + Crie sua Pizzaria.',
  },
  {
    id: 'vizinho',
    name: 'Portaria Três Batidinhas',
    shortLabel: '3 Batidinhas',
    category: 'estrategia',
    x: 25,
    y: 4,
    w: 5,
    h: 4,
    doorX: 27,
    doorY: 7,
    returnX: 27,
    returnY: 8,
    roofColor: '#0F766E',
    wallColor: '#1E293B',
    accentColor: '#14B8A6',
    badgeText: 'D.D.D',
    description: 'Inspeção de documentos para detectar doppelgängers.',
  },
  {
    id: 'fnf',
    name: 'Palco FNF Slá',
    shortLabel: 'FNF Slá',
    category: 'arcade',
    x: 32,
    y: 4,
    w: 5,
    h: 4,
    doorX: 34,
    doorY: 7,
    returnX: 34,
    returnY: 8,
    roofColor: '#DB2777',
    wallColor: '#1F1630',
    accentColor: '#F472B6',
    badgeText: 'RITMO',
    description: 'Ritmo 60 FPS com 4 pistas e Chart Editor.',
  },
  {
    id: 'soul_battle',
    name: 'Ruínas Conto de Baixo',
    shortLabel: 'Conto Baixo',
    category: 'arcade',
    x: 39,
    y: 4,
    w: 5,
    h: 4,
    doorX: 41,
    doorY: 7,
    returnX: 41,
    returnY: 8,
    roofColor: '#991B1B',
    wallColor: '#18181B',
    accentColor: '#EF4444',
    badgeText: 'ALMA',
    description: 'Turnos + bullet-hell com Lutar, Agir (IA), Item e Poupar.',
  },
  {
    id: 'xadrez',
    name: 'Clube de Xadrez',
    shortLabel: 'Xadrez',
    category: 'estrategia',
    x: 4,
    y: 12,
    w: 5,
    h: 4,
    doorX: 6,
    doorY: 15,
    returnX: 6,
    returnY: 16,
    roofColor: '#334155',
    wallColor: '#1E293B',
    accentColor: '#94A3B8',
    badgeText: 'REI',
    description: 'Partida clássica completa com notação algébrica.',
  },
  {
    id: 'velha',
    name: 'Varanda do Asilo',
    shortLabel: 'Asilo (Velha)',
    category: 'estrategia',
    x: 11,
    y: 12,
    w: 5,
    h: 4,
    doorX: 13,
    doorY: 15,
    returnX: 13,
    returnY: 16,
    roofColor: '#0369A1',
    wallColor: '#172554',
    accentColor: '#38BDF8',
    badgeText: 'X/O',
    description: 'Jogo da velha clássico e Modo Infinito (Bolt).',
  },
  {
    id: 'memoria',
    name: 'Galeria Alzheimer',
    shortLabel: 'Alzheimer',
    category: 'estrategia',
    x: 4,
    y: 20,
    w: 5,
    h: 4,
    doorX: 6,
    doorY: 23,
    returnX: 6,
    returnY: 24,
    roofColor: '#4F46E5',
    wallColor: '#1E1B4B',
    accentColor: '#818CF8',
    badgeText: 'PAR',
    description: 'Desafio de pares cronometrado em 3 tamanhos.',
  },
  {
    id: 'campo_minado',
    name: 'Bunker Menção Honrosa',
    shortLabel: 'Minado',
    category: 'estrategia',
    x: 11,
    y: 20,
    w: 5,
    h: 4,
    doorX: 13,
    doorY: 23,
    returnX: 13,
    returnY: 24,
    roofColor: '#B45309',
    wallColor: '#292524',
    accentColor: '#F59E0B',
    badgeText: 'BOMB',
    description: 'Dedução lógica clássica em 3 dificuldades.',
  },
  {
    id: 'snake',
    name: 'Toca da Lúcia',
    shortLabel: 'Lúcia Cobra',
    category: 'arcade',
    x: 32,
    y: 12,
    w: 5,
    h: 4,
    doorX: 34,
    doorY: 15,
    returnX: 34,
    returnY: 16,
    roofColor: '#15803D',
    wallColor: '#14532D',
    accentColor: '#22C55E',
    badgeText: '60FPS',
    description: 'Arcade retrô 60 FPS com maçãs douradas e 3 modos.',
  },
  {
    id: 'dino',
    name: 'Deserto Jurassir',
    shortLabel: 'Jurassir',
    category: 'arcade',
    x: 39,
    y: 12,
    w: 5,
    h: 4,
    doorX: 41,
    doorY: 15,
    returnX: 41,
    returnY: 16,
    roofColor: '#A16207',
    wallColor: '#292524',
    accentColor: '#FACC15',
    badgeText: 'RUN',
    description: 'Corrida infinita com pulo duplo e skins.',
  },
  {
    id: 'gartic',
    name: 'Ateliê Gartic IA',
    shortLabel: 'Gartic IA',
    category: 'criativo',
    x: 32,
    y: 20,
    w: 5,
    h: 4,
    doorX: 34,
    doorY: 23,
    returnX: 34,
    returnY: 24,
    roofColor: '#0284C7',
    wallColor: '#0F172A',
    accentColor: '#38BDF8',
    badgeText: 'ARTE',
    description: 'Desenhe e desafie a IA ou amigos a adivinhar.',
  },
  {
    id: 'ragdoll',
    name: 'Lab Ragdoll',
    shortLabel: 'Ragdoll',
    category: 'criativo',
    x: 39,
    y: 20,
    w: 5,
    h: 4,
    doorX: 41,
    doorY: 23,
    returnX: 41,
    returnY: 24,
    roofColor: '#6D28D9',
    wallColor: '#1E1B4B',
    accentColor: '#C084FC',
    badgeText: 'FÍSICA',
    description: 'Playground de física com bonecos, molas e bombas.',
  },
];

export const QUIME_SERVICE_SPOTS: QuimeServiceSpot[] = [
  {
    id: 'poke_center',
    label: 'Centro Poké',
    x: 20,
    y: 15,
    accentColor: '#EF4444',
    description: 'Cura 100% da equipe, status e PP gratuitamente.',
  },
  {
    id: 'avatar_studio',
    label: 'Estúdio Visual',
    x: 24,
    y: 15,
    accentColor: '#EC4899',
    description: 'Personalize cabelo, pele, roupas e nome do avatar.',
  },
  {
    id: 'poke_mart',
    label: 'Loja & Box',
    x: 28,
    y: 15,
    accentColor: '#38BDF8',
    description: 'Compre Poké Bolas, poções e gerencie equipe/Box.',
  },
];

export const QUIME_WILD_ZONES: QuimeWildZone[] = [
  {
    id: 'bosque_inicial',
    name: 'Bosque de Quimê',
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
    name: 'Margem Azul',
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
    name: 'Cratera Carmesim',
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
    y: 28,
    facing: 'right',
    shirtColor: '#D97706',
    hairColor: '#292524',
    badgeName: 'Insígnia Rocha',
    rewardCoins: 280,
    intro: 'Brock: "Minhas rochas de Quimê são indestrutíveis! Vamos batalhar!"',
    party: [
      { speciesId: 'geodude', level: 8 },
      { speciesId: 'onix', level: 10 },
    ],
  },
  {
    id: 'trainer_misty',
    name: 'Misty',
    title: 'Líder Cascata',
    x: 24,
    y: 27,
    facing: 'down',
    shirtColor: '#FACC15',
    hairColor: '#EA580C',
    badgeName: 'Insígnia Cascata',
    rewardCoins: 360,
    intro: 'Misty: "A maré da Margem Azul está a meu favor. Prepare-se!"',
    party: [
      { speciesId: 'staryu', level: 12 },
      { speciesId: 'starmie', level: 15 },
    ],
  },
  {
    id: 'trainer_sabrina',
    name: 'Sabrina',
    title: 'Mestra Psíquica',
    x: 36,
    y: 27,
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
    x: 41,
    y: 31,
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
  { id: 'item_bosque_2', x: 14, y: 32, item: 'potion', qty: 2, label: '2x Poção' },
  { id: 'item_coast_1', x: 22, y: 32, item: 'superball', qty: 2, label: '2x Great Ball' },
  { id: 'item_coast_2', x: 28, y: 29, item: 'antidote', qty: 2, label: '2x Antídoto' },
  { id: 'item_volcano_1', x: 35, y: 33, item: 'ultraball', qty: 2, label: '2x Ultra Ball' },
  { id: 'item_volcano_2', x: 44, y: 28, item: 'super_potion', qty: 2, label: '2x Super Poção' },
];

export const QUIME_SPAWN = { x: 24, y: 18 };

function buildQuimeGrid(): QuimeTileKind[][] {
  const grid: QuimeTileKind[][] = Array.from({ length: QUIME_MAP_HEIGHT }, () =>
    Array.from({ length: QUIME_MAP_WIDTH }, () => 'grass' as QuimeTileKind)
  );

  // Outer tree border
  for (let x = 0; x < QUIME_MAP_WIDTH; x++) {
    grid[0][x] = 'tree';
    grid[1][x] = 'tree';
    grid[QUIME_MAP_HEIGHT - 1][x] = 'tree';
  }
  for (let y = 0; y < QUIME_MAP_HEIGHT; y++) {
    grid[y][0] = 'tree';
    grid[y][QUIME_MAP_WIDTH - 1] = 'tree';
  }

  // Main avenues (horizontal & vertical paths)
  for (let x = 3; x <= 44; x++) {
    grid[9][x] = 'path';
    grid[17][x] = 'path';
    grid[25][x] = 'path';
  }
  for (let y = 8; y <= 26; y++) {
    grid[y][17] = 'path';
    grid[y][30] = 'path';
  }

  // Central Plaza (x: 18..29, y: 13..22)
  for (let y = 13; y <= 22; y++) {
    for (let x = 18; x <= 29; x++) {
      grid[y][x] = 'plaza';
    }
  }
  // Fountain in plaza center
  for (let y = 19; y <= 20; y++) {
    for (let x = 23; x <= 24; x++) {
      grid[y][x] = 'water';
    }
  }

  // Service pads in Plaza
  grid[15][20] = 'heal_pad';
  grid[15][24] = 'studio_pad';
  grid[15][28] = 'mart_pad';

  // Decorative flower beds near plaza & avenues
  const flowerCoords: Array<[number, number]> = [
    [19, 14], [21, 14], [23, 14], [25, 14], [27, 14], [29, 14],
    [19, 21], [28, 21], [9, 10], [22, 10], [36, 10],
  ];
  for (const [fx, fy] of flowerCoords) {
    if (grid[fy]?.[fx]) grid[fy][fx] = 'flower';
  }

  // Wild Tall Grass Zones (south region y: 27..33)
  // 1) Bosque Inicial (x: 3..15, y: 27..33)
  for (let y = 27; y <= 33; y++) {
    for (let x = 3; x <= 15; x++) {
      if ((x === 11 && y === 28) || (x === 5 && y === 31) || (x === 14 && y === 32)) continue;
      if (x === 9 || y === 30) continue; // walkable clearing
      grid[y][x] = 'tall_grass';
    }
  }

  // 2) Margem Azul (x: 18..29, y: 27..33) + pond
  for (let y = 27; y <= 33; y++) {
    for (let x = 18; x <= 29; x++) {
      if (x >= 20 && x <= 22 && y >= 29 && y <= 30) {
        grid[y][x] = 'water';
      } else if (y === 27 || x === 24) {
        grid[y][x] = 'path';
      } else {
        grid[y][x] = 'tall_grass_coast';
      }
    }
  }

  // 3) Cratera Carmesim (x: 32..45, y: 27..33)
  for (let y = 27; y <= 33; y++) {
    for (let x = 32; x <= 45; x++) {
      if ((x === 36 && y === 27) || (x === 41 && y === 31)) continue;
      if (x === 38 || y === 30) {
        grid[y][x] = 'path';
      } else {
        grid[y][x] = 'tall_grass_volcano';
      }
    }
  }

  // Stamp all 14 buildings onto the tilemap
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
    // Path step right in front of door
    if (grid[b.returnY]?.[b.returnX]) {
      grid[b.returnY][b.returnX] = 'path';
    }
  }

  return grid;
}

export const QUIME_GRID: QuimeTileKind[][] = buildQuimeGrid();

export function isQuimeTileWalkable(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= QUIME_MAP_WIDTH || y >= QUIME_MAP_HEIGHT) return false;
  const tile = QUIME_GRID[y][x];
  if (tile === 'tree' || tile === 'wall' || tile === 'roof' || tile === 'water') {
    return false;
  }
  for (const tr of QUIME_TRAINERS) {
    if (tr.x === x && tr.y === y) return false;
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
  if (x >= 18 && x <= 29 && y >= 13 && y <= 22) return 'Praça Central de Quimê';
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
