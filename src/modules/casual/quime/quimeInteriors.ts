import type { CasualGameId } from '../../../core/types/vault';
import type { QuimeInteriorId, QuimeTrainerDef } from './quimeMapData';

export type InteriorTileKind =
  | 'void'
  | 'wall'
  | 'floor_wood'
  | 'floor_checker'
  | 'floor_stone'
  | 'floor_metal'
  | 'floor_carpet_red'
  | 'floor_carpet_purple'
  | 'floor_neon'
  | 'floor_lava'
  | 'floor_water'
  | 'rug_exit'
  | 'counter'
  | 'table'
  | 'stage'
  | 'curtain_purple'
  | 'fireplace'
  | 'bookshelf'
  | 'arcade_cab'
  | 'fossil'
  | 'radar'
  | 'security_door_left'
  | 'security_door_right';

export type InteriorStationAction =
  | { type: 'game'; gameId: CasualGameId; label: string; description: string }
  | { type: 'php_free_roam'; label: string; description: string }
  | { type: 'heal_party'; label: string; description: string }
  | { type: 'open_avatar'; label: string; description: string }
  | { type: 'open_shop'; label: string; description: string }
  | { type: 'open_box'; label: string; description: string }
  | { type: 'open_arcade_shop'; label: string; description: string }
  | { type: 'open_pizzeria_shop'; label: string; description: string };

export interface InteriorStation {
  id: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  accentColor: string;
  iconLabel: string;
  action: InteriorStationAction;
}

export interface InteriorRoomLabel {
  id: string;
  name: string;
  x: number;
  y: number;
}

export interface QuimeInteriorMap {
  id: QuimeInteriorId;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  exitTiles: Array<{ x: number; y: number }>;
  ambientBg: string;
  wallColor: string;
  accentColor: string;
  grid: InteriorTileKind[][];
  stations: InteriorStation[];
  npcWaypoints: Array<{ x: number; y: number }>;
  rooms?: InteriorRoomLabel[];
  gymTrainers?: QuimeTrainerDef[];
}

const SOLID_INTERIOR_TILES = new Set<InteriorTileKind>([
  'void',
  'wall',
  'counter',
  'table',
  'curtain_purple',
  'fireplace',
  'bookshelf',
  'arcade_cab',
  'fossil',
  'radar',
  'floor_lava',
  'floor_water',
]);

function makeGrid(w: number, h: number, fill: InteriorTileKind): InteriorTileKind[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
}

function paintRect(
  grid: InteriorTileKind[][],
  x0: number,
  y0: number,
  w: number,
  h: number,
  tile: InteriorTileKind
) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) {
        grid[y][x] = tile;
      }
    }
  }
}

function addRoomWalls(grid: InteriorTileKind[][], x0: number, y0: number, w: number, h: number) {
  for (let x = x0; x < x0 + w; x++) {
    grid[y0][x] = 'wall';
    grid[y0 + h - 1][x] = 'wall';
  }
  for (let y = y0; y < y0 + h; y++) {
    grid[y][x0] = 'wall';
    grid[y][x0 + w - 1] = 'wall';
  }
}

// ============================================================================
// 1. PIZZARIA PHP EXTREME (34x24 — multi-sala para Free-Roam real!)
// ============================================================================
function buildPizzariaInterior(): QuimeInteriorMap {
  const w = 34;
  const h = 24;
  const grid = makeGrid(w, h, 'floor_checker');
  addRoomWalls(grid, 0, 0, w, h);

  // Palco com cortina roxa (Norte-Centro)
  paintRect(grid, 11, 1, 12, 1, 'curtain_purple');
  paintRect(grid, 11, 2, 12, 3, 'stage');

  // Cozinha / Bastidores (Oeste)
  paintRect(grid, 1, 1, 9, 10, 'floor_stone');
  addRoomWalls(grid, 0, 0, 10, 11);
  // Porta cozinha -> salão
  grid[6][9] = 'floor_checker';
  grid[7][9] = 'floor_checker';
  // Bancadas da cozinha
  paintRect(grid, 2, 2, 6, 1, 'counter');
  paintRect(grid, 2, 5, 3, 1, 'table');

  // Sala de Bastidores / Estoque (Leste)
  paintRect(grid, 24, 1, 9, 10, 'floor_stone');
  addRoomWalls(grid, 24, 0, 10, 11);
  grid[6][24] = 'floor_checker';
  grid[7][24] = 'floor_checker';
  paintRect(grid, 26, 2, 6, 1, 'bookshelf');
  paintRect(grid, 27, 8, 4, 1, 'table');

  // Mesas de festa no Salão Principal
  paintRect(grid, 12, 7, 3, 2, 'table');
  paintRect(grid, 19, 7, 3, 2, 'table');
  paintRect(grid, 12, 11, 3, 2, 'table');
  paintRect(grid, 19, 11, 3, 2, 'table');

  // Parede separando o Salão dos Corredores Sul (com passagens Oeste e Leste)
  paintRect(grid, 1, 14, 32, 1, 'wall');
  // Passagem Corredor Oeste
  grid[14][4] = 'floor_checker';
  grid[14][5] = 'floor_checker';
  // Passagem Corredor Leste
  grid[14][28] = 'floor_checker';
  grid[14][29] = 'floor_checker';
  // Passagem central (porta de entrada da pizzaria fica no sul do salão? Vamos pôr saída no Corredor Norte/Sul)
  // Vamos colocar o tapete de saída no Salão Sul-Centro? Melhor: corredor central para saída no fundo ou no topo!
  // Na verdade, vamos deixar a Sala de Segurança no centro-sul (x: 11..22, y: 15..22) com portas laterais pros corredores!
  paintRect(grid, 1, 15, 10, 8, 'floor_stone'); // Corredor Oeste
  paintRect(grid, 23, 15, 10, 8, 'floor_stone'); // Corredor Leste
  paintRect(grid, 11, 15, 12, 8, 'floor_metal'); // Sala de Segurança
  addRoomWalls(grid, 11, 15, 12, 8);
  // Porta Esquerda da Sala de Segurança (x=11, y=18..19)
  grid[18][11] = 'security_door_left';
  grid[19][11] = 'security_door_left';
  // Porta Direita da Sala de Segurança (x=22, y=18..19)
  grid[18][22] = 'security_door_right';
  grid[19][22] = 'security_door_right';
  // Mesa de monitoramento na Sala de Segurança
  paintRect(grid, 15, 17, 4, 1, 'counter');

  // Saída da Pizzaria no canto inferior do Corredor Oeste (perto da porta principal) + passagem livre
  grid[22][4] = 'rug_exit';
  grid[22][5] = 'rug_exit';

  return {
    id: 'fnaf1',
    name: 'Pizzaria PHP Extreme',
    subtitle: 'Salão de Festas, Palco, Corredores e Sala de Segurança',
    width: w,
    height: h,
    spawnX: 5,
    spawnY: 20,
    exitTiles: [
      { x: 4, y: 22 },
      { x: 5, y: 22 },
    ],
    ambientBg: '#120B1F',
    wallColor: '#312E81',
    accentColor: '#C084FC',
    grid,
    stations: [
      {
        id: 'php_night_shift',
        x: 16,
        y: 18,
        w: 2,
        h: 1,
        accentColor: '#C084FC',
        iconLabel: 'TURNO',
        action: {
          type: 'php_free_roam',
          label: 'Iniciar Turno Noturno (PHP Extreme)',
          description: 'Ativa o survival free-roam real dentro desta pizzaria com lanterna, animatrônicos e câmeras!',
        },
      },
      {
        id: 'balcao_cantina_pizza',
        x: 4,
        y: 6,
        w: 2,
        h: 1,
        accentColor: '#FB923C',
        iconLabel: 'PIZZA',
        action: {
          type: 'open_pizzeria_shop',
          label: 'Cantina & Caixa da Pizzaria',
          description: 'Compre Pizzas/Lanches (curam HP e PP de Pokémon) e receba o caixa da Popularidade Musical!',
        },
      },
    ],
    npcWaypoints: [
      { x: 16, y: 9 },
      { x: 16, y: 13 },
      { x: 22, y: 10 },
      { x: 11, y: 10 },
    ],
    rooms: [
      { id: 'cam_stage', name: 'CAM 1A · Palco', x: 16, y: 3 },
      { id: 'cam_dining', name: 'CAM 1B · Salão de Festas', x: 16, y: 10 },
      { id: 'cam_kitchen', name: 'CAM 2 · Cozinha', x: 5, y: 5 },
      { id: 'cam_backstage', name: 'CAM 3 · Bastidores', x: 28, y: 5 },
      { id: 'cam_west', name: 'CAM 4A · Corredor Oeste', x: 5, y: 18 },
      { id: 'cam_east', name: 'CAM 4B · Corredor Leste', x: 28, y: 18 },
      { id: 'office', name: 'Sala de Segurança', x: 16, y: 20 },
    ],
  };
}

// ============================================================================
// 2. CASA DE REPOUSO (24x16 — UNIFICA XADREZ + ASILO + ALZHEIMER!)
// ============================================================================
function buildCasaRepousoInterior(): QuimeInteriorMap {
  const w = 24;
  const h = 16;
  const grid = makeGrid(w, h, 'floor_wood');
  addRoomWalls(grid, 0, 0, w, h);

  // Tapete quente central
  paintRect(grid, 4, 4, 16, 8, 'floor_carpet_red');
  // Lareira e estantes aconchegantes ao fundo
  paintRect(grid, 10, 1, 4, 1, 'fireplace');
  paintRect(grid, 2, 1, 6, 1, 'bookshelf');
  paintRect(grid, 16, 1, 6, 1, 'bookshelf');

  // 3 Mesas interativas separadas: Xadrez (esq), Asilo/Velha (centro), Alzheimer/Memória (dir)
  paintRect(grid, 4, 6, 3, 2, 'table'); // Mesa de Xadrez
  paintRect(grid, 10, 6, 4, 2, 'table'); // Mesa de Jogo da Velha (Asilo)
  paintRect(grid, 17, 6, 3, 2, 'table'); // Mesa de Cartas (Alzheimer)

  // Aparador de chá
  paintRect(grid, 2, 11, 3, 1, 'counter');
  paintRect(grid, 19, 11, 3, 1, 'counter');

  // Tapete de saída
  grid[14][11] = 'rug_exit';
  grid[14][12] = 'rug_exit';

  return {
    id: 'casa_repouso',
    name: 'Casa de Repouso',
    subtitle: 'Chalé acolhedor · Mesas de Xadrez, Asilo e Alzheimer',
    width: w,
    height: h,
    spawnX: 11,
    spawnY: 13,
    exitTiles: [
      { x: 11, y: 14 },
      { x: 12, y: 14 },
    ],
    ambientBg: '#1C120B',
    wallColor: '#78350F',
    accentColor: '#FDE68A',
    grid,
    stations: [
      {
        id: 'mesa_xadrez',
        x: 5,
        y: 8,
        accentColor: '#FDE68A',
        iconLabel: 'XADREZ',
        action: {
          type: 'game',
          gameId: 'xadrez',
          label: 'Mesa de Xadrez',
          description: 'Jogar Xadrez pixelizado na Casa de Repouso.',
        },
      },
      {
        id: 'mesa_asilo',
        x: 11,
        y: 8,
        w: 2,
        accentColor: '#FBBF24',
        iconLabel: 'ASILO',
        action: {
          type: 'game',
          gameId: 'velha',
          label: 'Mesa de Jogo da Velha (Asilo)',
          description: 'Jogar Asilo pixelizado na mesa central.',
        },
      },
      {
        id: 'mesa_alzheimer',
        x: 18,
        y: 8,
        accentColor: '#F472B6',
        iconLabel: 'MEMÓRIA',
        action: {
          type: 'game',
          gameId: 'memoria',
          label: 'Mesa de Cartas (Alzheimer)',
          description: 'Jogar Alzheimer (Memória) pixelizado com chá quente.',
        },
      },
    ],
    npcWaypoints: [
      { x: 8, y: 10 },
      { x: 15, y: 10 },
      { x: 12, y: 4 },
    ],
  };
}

// ============================================================================
// 3. TEMPLO ELEMENTAL (SharkLava e BoyGirl)
// ============================================================================
function buildTemploElementalInterior(): QuimeInteriorMap {
  const w = 22;
  const h = 16;
  const grid = makeGrid(w, h, 'floor_stone');
  addRoomWalls(grid, 0, 0, w, h);

  // Ala de Lava/Fogo (Esquerda) e Ala de Água/Pedra (Direita)
  paintRect(grid, 2, 2, 5, 4, 'floor_lava');
  paintRect(grid, 2, 8, 4, 3, 'floor_lava');
  paintRect(grid, 15, 2, 5, 4, 'floor_water');
  paintRect(grid, 16, 8, 4, 3, 'floor_water');

  // Altar / Portal Elemental ao centro-norte
  paintRect(grid, 9, 2, 4, 3, 'stage');
  grid[14][10] = 'rug_exit';
  grid[14][11] = 'rug_exit';

  return {
    id: 'fogo_agua',
    name: 'Templo Elemental',
    subtitle: 'Alas de Lava e Água · Portal de SharkLava e BoyGirl',
    width: w,
    height: h,
    spawnX: 10,
    spawnY: 13,
    exitTiles: [
      { x: 10, y: 14 },
      { x: 11, y: 14 },
    ],
    ambientBg: '#111827',
    wallColor: '#1E3A5F',
    accentColor: '#38BDF8',
    grid,
    stations: [
      {
        id: 'portal_elemental',
        x: 10,
        y: 5,
        w: 2,
        accentColor: '#F97316',
        iconLabel: 'PORTAL',
        action: {
          type: 'game',
          gameId: 'fogo_agua',
          label: 'Portal Elemental (SharkLava & BoyGirl)',
          description: 'Escolha um Guest parceiro e encare o Templo com seu personagem!',
        },
      },
    ],
    npcWaypoints: [
      { x: 9, y: 9 },
      { x: 13, y: 9 },
    ],
  };
}

// ============================================================================
// 4. CASA MISTERIOSA (Três Batidinhas Na Porta — Hall + Quartinho de Segurança)
// ============================================================================
function buildCasaMisteriosaInterior(): QuimeInteriorMap {
  const w = 20;
  const h = 16;
  const grid = makeGrid(w, h, 'floor_wood');
  addRoomWalls(grid, 0, 0, w, h);

  // Divisória interna criando o Quartinho de Segurança no norte
  paintRect(grid, 1, 7, 18, 1, 'wall');
  grid[7][9] = 'floor_stone';
  grid[7][10] = 'floor_stone';

  // Quartinho de Segurança (norte)
  paintRect(grid, 2, 2, 16, 5, 'floor_stone');
  paintRect(grid, 7, 2, 6, 1, 'counter'); // Balcão/Olho Mágico da portaria
  paintRect(grid, 2, 2, 2, 1, 'bookshelf');
  paintRect(grid, 16, 2, 2, 1, 'bookshelf');

  // Hall sombrio (sul)
  paintRect(grid, 7, 9, 6, 4, 'floor_carpet_purple');
  grid[14][9] = 'rug_exit';
  grid[14][10] = 'rug_exit';

  return {
    id: 'vizinho',
    name: 'Casa Misteriosa',
    subtitle: 'Hall Sombrio e Quartinho de Segurança (Três Batidinhas)',
    width: w,
    height: h,
    spawnX: 9,
    spawnY: 13,
    exitTiles: [
      { x: 9, y: 14 },
      { x: 10, y: 14 },
    ],
    ambientBg: '#141418',
    wallColor: '#3F3F46',
    accentColor: '#FBBF24',
    grid,
    stations: [
      {
        id: 'quartinho_seguranca',
        x: 9,
        y: 3,
        w: 2,
        accentColor: '#FBBF24',
        iconLabel: 'VIGÍLIA',
        action: {
          type: 'game',
          gameId: 'vizinho',
          label: 'Quartinho de Segurança (Três Batidinhas)',
          description: 'Assuma a vigília na porta e inspecione quem bate lá fora.',
        },
      },
    ],
    npcWaypoints: [
      { x: 6, y: 10 },
      { x: 13, y: 10 },
    ],
  };
}

// ============================================================================
// 5. ARENA DE DUELOS (Arkanyamon)
// ============================================================================
function buildArenaArkanyamonInterior(): QuimeInteriorMap {
  const w = 22;
  const h = 16;
  const grid = makeGrid(w, h, 'floor_stone');
  addRoomWalls(grid, 0, 0, w, h);

  paintRect(grid, 5, 3, 12, 9, 'floor_carpet_red');
  paintRect(grid, 9, 5, 4, 4, 'stage'); // Círculo / Pedestal de Duelo
  paintRect(grid, 2, 2, 2, 1, 'curtain_purple');
  paintRect(grid, 18, 2, 2, 1, 'curtain_purple');

  grid[14][10] = 'rug_exit';
  grid[14][11] = 'rug_exit';

  return {
    id: 'arkanyamon',
    name: 'Arena de Duelos',
    subtitle: 'Salão Carmesim · Pedestal de Arkanyamon',
    width: w,
    height: h,
    spawnX: 10,
    spawnY: 13,
    exitTiles: [
      { x: 10, y: 14 },
      { x: 11, y: 14 },
    ],
    ambientBg: '#190910',
    wallColor: '#7F1D1D',
    accentColor: '#F43F5E',
    grid,
    stations: [
      {
        id: 'pedestal_arkanyamon',
        x: 10,
        y: 9,
        w: 2,
        accentColor: '#F43F5E',
        iconLabel: 'DUELO',
        action: {
          type: 'game',
          gameId: 'arkanyamon',
          label: 'Pedestal de Duelo (Arkanyamon)',
          description: 'Abrir o deck e iniciar um duelo de Arkanyamon.',
        },
      },
    ],
    npcWaypoints: [
      { x: 6, y: 10 },
      { x: 15, y: 10 },
    ],
  };
}

// ============================================================================
// 6. FLIPERAMA RETRÔ (Lúcia, A Cobra)
// ============================================================================
function buildFliperamaInterior(): QuimeInteriorMap {
  const w = 20;
  const h = 15;
  const grid = makeGrid(w, h, 'floor_neon');
  addRoomWalls(grid, 0, 0, w, h);

  // Gabinetes arcade neon nas laterais
  paintRect(grid, 2, 2, 2, 1, 'arcade_cab');
  paintRect(grid, 5, 2, 2, 1, 'arcade_cab');
  paintRect(grid, 13, 2, 2, 1, 'arcade_cab');
  paintRect(grid, 16, 2, 2, 1, 'arcade_cab');
  paintRect(grid, 2, 6, 1, 4, 'arcade_cab');
  paintRect(grid, 17, 6, 1, 4, 'arcade_cab');

  // Máquina central da Lúcia
  paintRect(grid, 8, 3, 4, 2, 'stage');
  // Balcão de Prêmios do Fliperama
  paintRect(grid, 13, 10, 3, 1, 'counter');
  grid[13][9] = 'rug_exit';
  grid[13][10] = 'rug_exit';

  return {
    id: 'snake',
    name: 'Fliperama Retrô',
    subtitle: 'Salão Neon · Máquina de Lúcia, A Cobra',
    width: w,
    height: h,
    spawnX: 9,
    spawnY: 12,
    exitTiles: [
      { x: 9, y: 13 },
      { x: 10, y: 13 },
    ],
    ambientBg: '#061A14',
    wallColor: '#064E3B',
    accentColor: '#4ADE80',
    grid,
    stations: [
      {
        id: 'maquina_lucia',
        x: 9,
        y: 5,
        w: 2,
        accentColor: '#4ADE80',
        iconLabel: 'LÚCIA',
        action: {
          type: 'game',
          gameId: 'snake',
          label: 'Máquina de Lúcia, A Cobra',
          description: 'Transforme seu personagem em Lúcia, A Cobra em pixel art!',
        },
      },
      {
        id: 'balcao_premios_arcade',
        x: 14,
        y: 11,
        w: 2,
        accentColor: '#38BDF8',
        iconLabel: 'PRÊMIOS',
        action: {
          type: 'open_arcade_shop',
          label: 'Balcão de Prêmios Arcade',
          description: 'Troque Fichas Arcade por TMs raros, skins exclusivas, peças da Pizzaria e relíquias!',
        },
      },
    ],
    npcWaypoints: [
      { x: 6, y: 9 },
      { x: 13, y: 9 },
    ],
  };
}

// ============================================================================
// 7. ESTAÇÃO PRÉ-HISTÓRICA (Jurassir: Projeto Verão)
// ============================================================================
function buildEstacaoDinoInterior(): QuimeInteriorMap {
  const w = 22;
  const h = 15;
  const grid = makeGrid(w, h, 'floor_wood');
  addRoomWalls(grid, 0, 0, w, h);

  // Vitrines de fósseis
  paintRect(grid, 2, 2, 3, 2, 'fossil');
  paintRect(grid, 17, 2, 3, 2, 'fossil');
  // Pista pré-histórica ao centro
  paintRect(grid, 6, 3, 10, 6, 'floor_stone');
  paintRect(grid, 9, 4, 4, 2, 'stage');

  grid[13][10] = 'rug_exit';
  grid[13][11] = 'rug_exit';

  return {
    id: 'dino',
    name: 'Estação Pré-Histórica',
    subtitle: 'Museu de Fósseis & Trilha do Jurassir',
    width: w,
    height: h,
    spawnX: 10,
    spawnY: 12,
    exitTiles: [
      { x: 10, y: 13 },
      { x: 11, y: 13 },
    ],
    ambientBg: '#0D1F14',
    wallColor: '#14532D',
    accentColor: '#86EFAC',
    grid,
    stations: [
      {
        id: 'montar_jurassir',
        x: 10,
        y: 6,
        w: 2,
        accentColor: '#86EFAC',
        iconLabel: 'MONTAR',
        action: {
          type: 'game',
          gameId: 'dino',
          label: 'Montar no Jurassir (Projeto Verão)',
          description: 'Suba no Jurassir e corra em pixel art pela trilha pré-histórica!',
        },
      },
    ],
    npcWaypoints: [
      { x: 7, y: 10 },
      { x: 14, y: 10 },
    ],
  };
}

// ============================================================================
// 8. BUNKER TÁTICO (Menção Honrosa)
// ============================================================================
function buildBunkerInterior(): QuimeInteriorMap {
  const w = 18;
  const h = 14;
  const grid = makeGrid(w, h, 'floor_metal');
  addRoomWalls(grid, 0, 0, w, h);

  paintRect(grid, 2, 2, 3, 2, 'radar');
  paintRect(grid, 13, 2, 3, 2, 'radar');
  paintRect(grid, 7, 3, 4, 2, 'counter');

  grid[12][8] = 'rug_exit';
  grid[12][9] = 'rug_exit';

  return {
    id: 'campo_minado',
    name: 'Bunker Tático',
    subtitle: 'Oficina de Radar · Painel Menção Honrosa',
    width: w,
    height: h,
    spawnX: 8,
    spawnY: 11,
    exitTiles: [
      { x: 8, y: 12 },
      { x: 9, y: 12 },
    ],
    ambientBg: '#0B1120',
    wallColor: '#1E293B',
    accentColor: '#94A3B8',
    grid,
    stations: [
      {
        id: 'painel_campo_minado',
        x: 8,
        y: 5,
        w: 2,
        accentColor: '#38BDF8',
        iconLabel: 'RADAR',
        action: {
          type: 'game',
          gameId: 'campo_minado',
          label: 'Painel Tático (Menção Honrosa)',
          description: 'Desarme o campo minado tático em pixel art.',
        },
      },
    ],
    npcWaypoints: [
      { x: 5, y: 8 },
      { x: 12, y: 8 },
    ],
  };
}

// ============================================================================
// 9-11. SERVIÇOS DA PRAÇA CENTRAL (Centro Poké, Estúdio Visual, Loja & Box)
// ============================================================================
function buildPokeCenterInterior(): QuimeInteriorMap {
  const w = 18;
  const h = 13;
  const grid = makeGrid(w, h, 'floor_stone');
  addRoomWalls(grid, 0, 0, w, h);
  paintRect(grid, 5, 2, 8, 2, 'counter');
  paintRect(grid, 4, 5, 10, 5, 'floor_carpet_red');
  grid[11][8] = 'rug_exit';
  grid[11][9] = 'rug_exit';

  return {
    id: 'poke_center',
    name: 'Centro Poké',
    subtitle: 'Recuperação completa de HP, PP e status',
    width: w,
    height: h,
    spawnX: 8,
    spawnY: 10,
    exitTiles: [
      { x: 8, y: 11 },
      { x: 9, y: 11 },
    ],
    ambientBg: '#1F0C12',
    wallColor: '#991B1B',
    accentColor: '#EF4444',
    grid,
    stations: [
      {
        id: 'balcao_cura',
        x: 8,
        y: 4,
        w: 2,
        accentColor: '#EF4444',
        iconLabel: 'CURAR',
        action: {
          type: 'heal_party',
          label: 'Balcão de Cura',
          description: 'Restaura 100% da equipe Poké Sabor.',
        },
      },
    ],
    npcWaypoints: [
      { x: 5, y: 8 },
      { x: 12, y: 8 },
    ],
  };
}

function buildAvatarStudioInterior(): QuimeInteriorMap {
  const w = 18;
  const h = 13;
  const grid = makeGrid(w, h, 'floor_wood');
  addRoomWalls(grid, 0, 0, w, h);
  paintRect(grid, 5, 4, 8, 5, 'floor_carpet_purple');
  paintRect(grid, 7, 2, 4, 1, 'counter');
  grid[11][8] = 'rug_exit';
  grid[11][9] = 'rug_exit';

  return {
    id: 'avatar_studio',
    name: 'Estúdio Visual',
    subtitle: 'Espelho e Camarim de Pixel Art',
    width: w,
    height: h,
    spawnX: 8,
    spawnY: 10,
    exitTiles: [
      { x: 8, y: 11 },
      { x: 9, y: 11 },
    ],
    ambientBg: '#1B0E24',
    wallColor: '#831843',
    accentColor: '#EC4899',
    grid,
    stations: [
      {
        id: 'espelho_avatar',
        x: 8,
        y: 3,
        w: 2,
        accentColor: '#EC4899',
        iconLabel: 'VISUAL',
        action: {
          type: 'open_avatar',
          label: 'Espelho do Estúdio Visual',
          description: 'Personalize cabelo, pele, roupa e nome do seu personagem.',
        },
      },
    ],
    npcWaypoints: [
      { x: 5, y: 7 },
      { x: 12, y: 7 },
    ],
  };
}

function buildPokeMartInterior(): QuimeInteriorMap {
  const w = 18;
  const h = 13;
  const grid = makeGrid(w, h, 'floor_checker');
  addRoomWalls(grid, 0, 0, w, h);
  paintRect(grid, 2, 2, 6, 2, 'counter');
  paintRect(grid, 12, 2, 4, 2, 'radar');
  grid[11][8] = 'rug_exit';
  grid[11][9] = 'rug_exit';

  return {
    id: 'poke_mart',
    name: 'Loja & Box',
    subtitle: 'Poké Bolas, Poções e Terminal PC Box',
    width: w,
    height: h,
    spawnX: 8,
    spawnY: 10,
    exitTiles: [
      { x: 8, y: 11 },
      { x: 9, y: 11 },
    ],
    ambientBg: '#0B172A',
    wallColor: '#1E3A8A',
    accentColor: '#3B82F6',
    grid,
    stations: [
      {
        id: 'balcao_loja',
        x: 4,
        y: 4,
        w: 2,
        accentColor: '#3B82F6',
        iconLabel: 'LOJA',
        action: {
          type: 'open_shop',
          label: 'Balcão Poké Mart',
          description: 'Compre Poké Bolas, Poções e Revives.',
        },
      },
      {
        id: 'terminal_box',
        x: 13,
        y: 4,
        w: 2,
        accentColor: '#38BDF8',
        iconLabel: 'PC BOX',
        action: {
          type: 'open_box',
          label: 'Terminal PC Box & Equipe',
          description: 'Organize sua equipe e escolha seu Pokémon Companheiro.',
        },
      },
    ],
    npcWaypoints: [
      { x: 6, y: 8 },
      { x: 11, y: 8 },
    ],
  };
}

function buildGymInterior(cfg: {
  id: QuimeInteriorId;
  name: string;
  subtitle: string;
  floor: InteriorTileKind;
  carpet: InteriorTileKind;
  obstacle: InteriorTileKind;
  ambientBg: string;
  wallColor: string;
  accentColor: string;
  trainers: QuimeTrainerDef[];
}): QuimeInteriorMap {
  const w = 20;
  const h = 18;
  const grid = makeGrid(w, h, cfg.floor);
  addRoomWalls(grid, 0, 0, w, h);

  // Center path & puzzle dividers
  paintRect(grid, 8, 3, 4, 13, cfg.carpet);
  paintRect(grid, 2, 11, 5, 1, cfg.obstacle);
  paintRect(grid, 13, 11, 5, 1, cfg.obstacle);
  paintRect(grid, 3, 7, 4, 1, cfg.obstacle);
  paintRect(grid, 13, 7, 4, 1, cfg.obstacle);
  paintRect(grid, 7, 2, 6, 2, 'stage');

  grid[16][9] = 'rug_exit';
  grid[16][10] = 'rug_exit';

  return {
    id: cfg.id,
    name: cfg.name,
    subtitle: cfg.subtitle,
    width: w,
    height: h,
    spawnX: 9,
    spawnY: 15,
    exitTiles: [
      { x: 9, y: 16 },
      { x: 10, y: 16 },
    ],
    ambientBg: cfg.ambientBg,
    wallColor: cfg.wallColor,
    accentColor: cfg.accentColor,
    grid,
    stations: [],
    npcWaypoints: [
      { x: 5, y: 14 },
      { x: 14, y: 14 },
    ],
    gymTrainers: cfg.trainers,
  };
}

export const QUIME_INTERIORS: Record<QuimeInteriorId, QuimeInteriorMap> = {
  fnaf1: buildPizzariaInterior(),
  casa_repouso: buildCasaRepousoInterior(),
  fogo_agua: buildTemploElementalInterior(),
  vizinho: buildCasaMisteriosaInterior(),
  arkanyamon: buildArenaArkanyamonInterior(),
  snake: buildFliperamaInterior(),
  dino: buildEstacaoDinoInterior(),
  campo_minado: buildBunkerInterior(),
  poke_center: buildPokeCenterInterior(),
  avatar_studio: buildAvatarStudioInterior(),
  poke_mart: buildPokeMartInterior(),
  gym_esmeralda: buildGymInterior({
    id: 'gym_esmeralda',
    name: 'Ginásio Esmeralda',
    subtitle: 'Planta & Inseto · Insígnia Broto',
    floor: 'floor_wood',
    carpet: 'floor_carpet_purple',
    obstacle: 'bookshelf',
    ambientBg: '#062012',
    wallColor: '#14532D',
    accentColor: '#4ADE80',
    trainers: [
      {
        id: 'gym1_t1',
        name: 'Jardineiro Rui',
        title: 'Discípulo Esmeralda',
        x: 7,
        y: 12,
        facing: 'right',
        shirtColor: '#22C55E',
        hairColor: '#78350F',
        rewardCoins: 140,
        sightRange: 3,
        intro: 'Antes de enfrentar Érika, passe pelas minhas plantas!',
        party: [
          { speciesId: 'oddish', level: 12 },
          { speciesId: 'weepinbell', level: 13 },
        ],
      },
      {
        id: 'gym1_t2',
        name: 'Entomóloga Bia',
        title: 'Discípula Esmeralda',
        x: 12,
        y: 8,
        facing: 'left',
        shirtColor: '#16A34A',
        hairColor: '#EC4899',
        rewardCoins: 160,
        sightRange: 3,
        intro: 'Meus insetos cortam qualquer estratégia!',
        party: [
          { speciesId: 'butterfree', level: 13 },
          { speciesId: 'scyther', level: 14 },
        ],
      },
      {
        id: 'gym1_leader',
        name: 'Líder Érika',
        title: 'Líder · Ginásio Esmeralda',
        x: 9,
        y: 4,
        facing: 'down',
        shirtColor: '#15803D',
        hairColor: '#1E293B',
        badgeName: 'Insígnia Broto',
        rewardCoins: 450,
        intro: 'Que jardim vibrante! Mostre a força do seu time pela Insígnia Broto!',
        party: [
          { speciesId: 'ivysaur', level: 14 },
          { speciesId: 'tangela', level: 15 },
          { speciesId: 'vileplume', level: 16 },
        ],
      },
    ],
  }),
  gym_safira: buildGymInterior({
    id: 'gym_safira',
    name: 'Ginásio Safira',
    subtitle: 'Água & Gelo · Insígnia Maré',
    floor: 'floor_stone',
    carpet: 'floor_checker',
    obstacle: 'floor_water',
    ambientBg: '#071B2E',
    wallColor: '#0C4A6E',
    accentColor: '#38BDF8',
    trainers: [
      {
        id: 'gym2_t1',
        name: 'Marinheiro Otto',
        title: 'Discípulo Safira',
        x: 7,
        y: 12,
        facing: 'right',
        shirtColor: '#0284C7',
        hairColor: '#334155',
        rewardCoins: 200,
        sightRange: 3,
        intro: 'As ondas do Ginásio Safira vão te derrubar!',
        party: [
          { speciesId: 'wartortle', level: 20 },
          { speciesId: 'poliwhirl', level: 21 },
        ],
      },
      {
        id: 'gym2_t2',
        name: 'Patinadora Iris',
        title: 'Discípula Safira',
        x: 12,
        y: 8,
        facing: 'left',
        shirtColor: '#38BDF8',
        hairColor: '#E2E8F0',
        rewardCoins: 220,
        sightRange: 3,
        intro: 'Meu gelo é impenetrável!',
        party: [
          { speciesId: 'cloyster', level: 22 },
          { speciesId: 'dewgong', level: 23 },
        ],
      },
      {
        id: 'gym2_leader',
        name: 'Líder Misty',
        title: 'Líder · Ginásio Safira',
        x: 9,
        y: 4,
        facing: 'down',
        shirtColor: '#F59E0B',
        hairColor: '#EA580C',
        badgeName: 'Insígnia Maré',
        rewardCoins: 600,
        intro: 'Minha ofensiva de Água e Gelo não para! Lute pela Insígnia Maré!',
        party: [
          { speciesId: 'golduck', level: 23 },
          { speciesId: 'lapras', level: 24 },
          { speciesId: 'starmie', level: 25 },
        ],
      },
    ],
  }),
  gym_rubi: buildGymInterior({
    id: 'gym_rubi',
    name: 'Ginásio Rubi',
    subtitle: 'Fogo & Pedra · Insígnia Brasa',
    floor: 'floor_stone',
    carpet: 'floor_carpet_red',
    obstacle: 'floor_lava',
    ambientBg: '#230909',
    wallColor: '#7F1D1D',
    accentColor: '#FB923C',
    trainers: [
      {
        id: 'gym3_t1',
        name: 'Ferreiro Igor',
        title: 'Discípulo Rubi',
        x: 7,
        y: 12,
        facing: 'right',
        shirtColor: '#DC2626',
        hairColor: '#1E293B',
        rewardCoins: 260,
        sightRange: 3,
        intro: 'Aguenta o calor da fornalha?',
        party: [
          { speciesId: 'charmeleon', level: 28 },
          { speciesId: 'onix', level: 29 },
        ],
      },
      {
        id: 'gym3_t2',
        name: 'Pirocêntrica Lara',
        title: 'Discípula Rubi',
        x: 12,
        y: 8,
        facing: 'left',
        shirtColor: '#F97316',
        hairColor: '#FACC15',
        rewardCoins: 280,
        sightRange: 3,
        intro: 'Chamas ardentes vão testar sua defesa!',
        party: [
          { speciesId: 'ninetales', level: 30 },
          { speciesId: 'rapidash', level: 31 },
        ],
      },
      {
        id: 'gym3_leader',
        name: 'Líder Blaine',
        title: 'Líder · Ginásio Rubi',
        x: 9,
        y: 4,
        facing: 'down',
        shirtColor: '#B91C1C',
        hairColor: '#F8FAFC',
        badgeName: 'Insígnia Brasa',
        rewardCoins: 780,
        intro: 'Hah! Espero que tenha trazido Anti-Queimadura! Pela Insígnia Brasa!',
        party: [
          { speciesId: 'magmar', level: 32 },
          { speciesId: 'rhydon', level: 33 },
          { speciesId: 'arcanine', level: 34 },
        ],
      },
    ],
  }),
  gym_volt: buildGymInterior({
    id: 'gym_volt',
    name: 'Ginásio Volt',
    subtitle: 'Elétrico & Aço · Insígnia Faísca',
    floor: 'floor_metal',
    carpet: 'floor_neon',
    obstacle: 'radar',
    ambientBg: '#091521',
    wallColor: '#1E293B',
    accentColor: '#FACC15',
    trainers: [
      {
        id: 'gym4_t1',
        name: 'Técnico Max',
        title: 'Discípulo Volt',
        x: 7,
        y: 12,
        facing: 'right',
        shirtColor: '#EAB308',
        hairColor: '#1E293B',
        rewardCoins: 320,
        sightRange: 3,
        intro: 'Alta voltagem à frente! Prepare-se!',
        party: [
          { speciesId: 'magneton', level: 36 },
          { speciesId: 'electrode', level: 37 },
        ],
      },
      {
        id: 'gym4_t2',
        name: 'Engenheira Kátia',
        title: 'Discípula Volt',
        x: 12,
        y: 8,
        facing: 'left',
        shirtColor: '#CA8A04',
        hairColor: '#38BDF8',
        rewardCoins: 350,
        sightRange: 3,
        intro: 'Velocidade elétrica pura!',
        party: [
          { speciesId: 'raichu', level: 38 },
          { speciesId: 'jolteon', level: 39 },
        ],
      },
      {
        id: 'gym4_leader',
        name: 'Líder Lt. Surge',
        title: 'Líder · Ginásio Volt',
        x: 9,
        y: 4,
        facing: 'down',
        shirtColor: '#14532D',
        hairColor: '#FACC15',
        badgeName: 'Insígnia Faísca',
        rewardCoins: 950,
        intro: 'Ei, recruta! Meus Pokémon elétricos vão te paralisar! Pela Insígnia Faísca!',
        party: [
          { speciesId: 'electabuzz', level: 40 },
          { speciesId: 'magneton', level: 41 },
          { speciesId: 'raichu', level: 42 },
        ],
      },
    ],
  }),
  gym_eclipse: buildGymInterior({
    id: 'gym_eclipse',
    name: 'Ginásio Eclipse',
    subtitle: 'Fantasma & Psíquico · Insígnia Véu',
    floor: 'floor_stone',
    carpet: 'floor_carpet_purple',
    obstacle: 'bookshelf',
    ambientBg: '#120826',
    wallColor: '#312E81',
    accentColor: '#C084FC',
    trainers: [
      {
        id: 'gym5_t1',
        name: 'Ocultista Vex',
        title: 'Discípulo Eclipse',
        x: 7,
        y: 12,
        facing: 'right',
        shirtColor: '#6D28D9',
        hairColor: '#1E1B4B',
        rewardCoins: 420,
        sightRange: 3,
        intro: 'Você ousa desafiar as sombras do Véu?',
        party: [
          { speciesId: 'haunter', level: 45 },
          { speciesId: 'hypno', level: 46 },
        ],
      },
      {
        id: 'gym5_t2',
        name: 'Clarividente Luna',
        title: 'Discípula Eclipse',
        x: 12,
        y: 8,
        facing: 'left',
        shirtColor: '#7E22CE',
        hairColor: '#E2E8F0',
        rewardCoins: 450,
        sightRange: 3,
        intro: 'Já vi sua equipe cair antes mesmo do primeiro golpe!',
        party: [
          { speciesId: 'jynx', level: 47 },
          { speciesId: 'mr_mime', level: 48 },
        ],
      },
      {
        id: 'gym5_leader',
        name: 'Líder Sabrina',
        title: 'Líder · Ginásio Eclipse',
        x: 9,
        y: 4,
        facing: 'down',
        shirtColor: '#4C1D95',
        hairColor: '#1E1B4B',
        badgeName: 'Insígnia Véu',
        rewardCoins: 1200,
        intro: 'Mente e espectro em perfeita harmonia. Conquiste a Insígnia Véu!',
        party: [
          { speciesId: 'gengar', level: 49 },
          { speciesId: 'exeggutor', level: 50 },
          { speciesId: 'alakazam', level: 52 },
        ],
      },
    ],
  }),
  gym_celestial: buildGymInterior({
    id: 'gym_celestial',
    name: 'Ginásio Celestial',
    subtitle: 'Dragão & Fada · Insígnia Coroa',
    floor: 'floor_checker',
    carpet: 'floor_carpet_red',
    obstacle: 'table',
    ambientBg: '#1D0B28',
    wallColor: '#4C1D95',
    accentColor: '#F472B6',
    trainers: [
      {
        id: 'gym6_t1',
        name: 'Cavaleiro Dário',
        title: 'Guardião Celestial',
        x: 7,
        y: 12,
        facing: 'right',
        shirtColor: '#BE185D',
        hairColor: '#FACC15',
        rewardCoins: 550,
        sightRange: 3,
        intro: 'Apenas mestres de elite passam pelo Pico Celestial!',
        party: [
          { speciesId: 'clefable', level: 56 },
          { speciesId: 'gyarados', level: 58 },
        ],
      },
      {
        id: 'gym6_t2',
        name: 'Valquíria Clara',
        title: 'Guardiã Celestial',
        x: 12,
        y: 8,
        facing: 'left',
        shirtColor: '#DB2777',
        hairColor: '#F8FAFC',
        rewardCoins: 600,
        sightRange: 3,
        intro: 'Sinta a fúria dos dragões antigos!',
        party: [
          { speciesId: 'aerodactyl', level: 59 },
          { speciesId: 'dragonair', level: 60 },
        ],
      },
      {
        id: 'gym6_leader',
        name: 'Líder Lance',
        title: 'Líder Supremo · Ginásio Celestial',
        x: 9,
        y: 4,
        facing: 'down',
        shirtColor: '#9F1239',
        hairColor: '#DC2626',
        badgeName: 'Insígnia Coroa',
        rewardCoins: 1800,
        intro: 'Parabéns por chegar tão longe! Enfrente meus Dragões pela Insígnia Coroa!',
        party: [
          { speciesId: 'gyarados', level: 61 },
          { speciesId: 'charizard', level: 63 },
          { speciesId: 'dragonite', level: 65 },
        ],
      },
    ],
  }),
};

export function isInteriorTileWalkable(
  interior: QuimeInteriorMap,
  x: number,
  y: number,
  closedSecurityDoors?: { left: boolean; right: boolean }
): boolean {
  if (x < 0 || y < 0 || x >= interior.width || y >= interior.height) return false;
  const tile = interior.grid[y][x];
  if (SOLID_INTERIOR_TILES.has(tile)) return false;
  if (tile === 'security_door_left' && closedSecurityDoors?.left) return false;
  if (tile === 'security_door_right' && closedSecurityDoors?.right) return false;
  return true;
}

export function isInteriorExitTile(interior: QuimeInteriorMap, x: number, y: number): boolean {
  return interior.exitTiles.some((t) => t.x === x && t.y === y);
}

export function getInteriorStationNear(
  interior: QuimeInteriorMap,
  x: number,
  y: number
): InteriorStation | null {
  for (const st of interior.stations) {
    const sw = st.w ?? 1;
    const sh = st.h ?? 1;
    const withinX = x >= st.x - 1 && x <= st.x + sw;
    const withinY = y >= st.y - 1 && y <= st.y + sh;
    if (withinX && withinY) return st;
  }
  return null;
}
