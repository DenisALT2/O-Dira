import type { CasualGameId, QuimeAvatarConfig, QuimeFavoriteLocation } from '../../../core/types/vault';

export const QUIME_MAP_WIDTH = 136;
export const QUIME_MAP_HEIGHT = 96;
export const QUIME_TILE_SIZE = 16;

export type QuimeTileKind =
  | 'grass'
  | 'dirt_path'
  | 'stone_path'
  | 'plaza'
  | 'water'
  | 'bridge'
  | 'tall_grass'
  | 'tall_grass_meadow'
  | 'tall_grass_coast'
  | 'tall_grass_ruins'
  | 'tall_grass_volcano'
  | 'tall_grass_neon'
  | 'tall_grass_celestial'
  | 'plateau_dirt'
  | 'ruin_stone'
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
  | 'flower'
  | 'golden_flower';

export type QuimeBuildingId =
  | 'fnaf1'
  | 'fogo_agua'
  | 'vizinho'
  | 'casa_repouso'
  | 'arkanyamon'
  | 'snake'
  | 'dino'
  | 'campo_minado'
  | 'gym_esmeralda'
  | 'gym_safira'
  | 'gym_rubi'
  | 'gym_volt'
  | 'gym_eclipse'
  | 'gym_celestial';

export type QuimeServiceId = 'poke_center' | 'poke_mart' | 'avatar_studio';

export type QuimeInteriorId = QuimeBuildingId | QuimeServiceId;

export interface QuimeBuildingDef {
  id: QuimeBuildingId;
  styleKey: QuimeBuildingId;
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
  containedGames: CasualGameId[];
}

export interface QuimeServiceSpot {
  id: QuimeServiceId;
  label: string;
  x: number;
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
  id:
    | 'bosque_esmeralda'
    | 'pradaria_dourada'
    | 'lagoa_safira'
    | 'ruinas_antigas'
    | 'canion_rubi'
    | 'distrito_neon'
    | 'pico_celestial';
  name: string;
  biomeTile:
    | 'tall_grass'
    | 'tall_grass_meadow'
    | 'tall_grass_coast'
    | 'tall_grass_ruins'
    | 'tall_grass_volcano'
    | 'tall_grass_neon'
    | 'tall_grass_celestial';
  minLv: number;
  maxLv: number;
  encounters: Array<{ speciesId: string; weight: number }>;
}

export interface QuimeLegendaryShrine {
  id: string;
  speciesId: string;
  name: string;
  title: string;
  x: number;
  y: number;
  level: number;
  requiredBadges: number;
  requiredResource?: { key: 'fireCrystals' | 'waterCrystals' | 'soulFragments' | 'mysteryKeys'; label: string };
  auraColor: string;
  rewardCoins: number;
  intro: string;
}

export interface QuimeTeleportSpot {
  id: string;
  label: string;
  x: number;
  y: number;
  color: string;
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
  sightRange?: number;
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

export interface QuimeWorldEncounter {
  id: string;
  kind: 'fnf' | 'soul_battle';
  name: string;
  subtitle: string;
  x: number;
  y: number;
  facing: 'up' | 'down' | 'left' | 'right';
  difficulty: 'easy' | 'normal' | 'hard';
  hp?: number;
  accentColor: string;
  avatar: QuimeAvatarConfig;
  locationLabel: string;
}

/**
 * 8 Prédios de Jogos (Asilo + Alzheimer + Xadrez unificados na Casa de Repouso;
 * Five Night Fucking Slá e Conto de Baixo são encontros abertos no mapa).
 */
export const QUIME_BUILDINGS: QuimeBuildingDef[] = [
  {
    id: 'fnaf1',
    styleKey: 'fnaf1',
    name: 'Pizzaria PHP Extreme',
    shortLabel: 'PHP Extreme',
    category: 'destaque',
    x: 8,
    y: 5,
    w: 7,
    h: 5,
    doorX: 11,
    doorY: 9,
    returnX: 11,
    returnY: 10,
    roofColor: '#4C1D95',
    wallColor: '#312E81',
    accentColor: '#C084FC',
    badgeText: 'PHP',
    description: 'Pizzaria explorável em free-roam noturno com animatrônicos, lanterna e câmeras.',
    containedGames: ['fnaf1'],
  },
  {
    id: 'arkanyamon',
    styleKey: 'arkanyamon',
    name: 'Arena de Duelos',
    shortLabel: 'Arkanyamon',
    category: 'destaque',
    x: 26,
    y: 5,
    w: 7,
    h: 5,
    doorX: 29,
    doorY: 9,
    returnX: 29,
    returnY: 10,
    roofColor: '#9F1239',
    wallColor: '#7F1D1D',
    accentColor: '#F43F5E',
    badgeText: 'ARK',
    description: 'Salão carmesim de duelos táticos de Arkanyamon.',
    containedGames: ['arkanyamon'],
  },
  {
    id: 'fogo_agua',
    styleKey: 'fogo_agua',
    name: 'Templo Elemental',
    shortLabel: 'SharkLava',
    category: 'destaque',
    x: 50,
    y: 5,
    w: 7,
    h: 5,
    doorX: 53,
    doorY: 9,
    returnX: 53,
    returnY: 10,
    roofColor: '#C2410C',
    wallColor: '#1E3A5F',
    accentColor: '#38BDF8',
    badgeText: 'F&A',
    description: 'Templo antigo de lava e água para você e um Guest parceiro.',
    containedGames: ['fogo_agua'],
  },
  {
    id: 'dino',
    styleKey: 'dino',
    name: 'Estação Pré-Histórica',
    shortLabel: 'Jurassir',
    category: 'arcade',
    x: 68,
    y: 5,
    w: 7,
    h: 5,
    doorX: 71,
    doorY: 9,
    returnX: 71,
    returnY: 10,
    roofColor: '#166534',
    wallColor: '#14532D',
    accentColor: '#86EFAC',
    badgeText: 'DINO',
    description: 'Museu de fósseis e trilha onde Jurassir aguarda para você montar.',
    containedGames: ['dino'],
  },
  {
    id: 'vizinho',
    styleKey: 'vizinho',
    name: 'Casa Misteriosa',
    shortLabel: '3 Batidinhas',
    category: 'destaque',
    x: 8,
    y: 16,
    w: 6,
    h: 5,
    doorX: 11,
    doorY: 20,
    returnX: 11,
    returnY: 21,
    roofColor: '#3F3F46',
    wallColor: '#27272A',
    accentColor: '#FBBF24',
    badgeText: '3x',
    description: 'Hall sombrio que leva ao Quartinho de Segurança de Três Batidinhas.',
    containedGames: ['vizinho'],
  },
  {
    id: 'casa_repouso',
    styleKey: 'casa_repouso',
    name: 'Casa de Repouso',
    shortLabel: 'Casa de Repouso',
    category: 'estrategia',
    x: 18,
    y: 16,
    w: 8,
    h: 5,
    doorX: 22,
    doorY: 20,
    returnX: 22,
    returnY: 21,
    roofColor: '#92400E',
    wallColor: '#78350F',
    accentColor: '#FDE68A',
    badgeText: 'CHÁ',
    description: 'Chalé acolhedor com 3 mesas: Xadrez, Asilo (Velha) e Alzheimer (Memória).',
    containedGames: ['xadrez', 'velha', 'memoria'],
  },
  {
    id: 'snake',
    styleKey: 'snake',
    name: 'Fliperama Retrô',
    shortLabel: 'Lúcia Cobra',
    category: 'arcade',
    x: 57,
    y: 16,
    w: 6,
    h: 5,
    doorX: 60,
    doorY: 20,
    returnX: 60,
    returnY: 21,
    roofColor: '#15803D',
    wallColor: '#064E3B',
    accentColor: '#4ADE80',
    badgeText: 'ARC',
    description: 'Salão neon arcade onde seu personagem se transforma em Lúcia, A Cobra.',
    containedGames: ['snake'],
  },
  {
    id: 'campo_minado',
    styleKey: 'campo_minado',
    name: 'Bunker Tático',
    shortLabel: 'Menção Honrosa',
    category: 'estrategia',
    x: 68,
    y: 16,
    w: 6,
    h: 5,
    doorX: 71,
    doorY: 20,
    returnX: 71,
    returnY: 21,
    roofColor: '#334155',
    wallColor: '#1E293B',
    accentColor: '#94A3B8',
    badgeText: 'MINA',
    description: 'Bunker metálico com radar e painel tático de Menção Honrosa.',
    containedGames: ['campo_minado'],
  },
  // 6 GINÁSIOS POKÉ SABOR
  {
    id: 'gym_esmeralda',
    styleKey: 'dino',
    name: 'Ginásio Esmeralda',
    shortLabel: 'Ginásio 1 · Broto',
    category: 'destaque',
    x: 93,
    y: 10,
    w: 7,
    h: 5,
    doorX: 96,
    doorY: 14,
    returnX: 96,
    returnY: 15,
    roofColor: '#15803D',
    wallColor: '#14532D',
    accentColor: '#4ADE80',
    badgeText: 'GYM1',
    description: 'Ginásio de Planta/Inseto · Líder Érika · Insígnia Broto (Nv. 12–16).',
    containedGames: ['pocket_monsters'],
  },
  {
    id: 'gym_safira',
    styleKey: 'fogo_agua',
    name: 'Ginásio Safira',
    shortLabel: 'Ginásio 2 · Maré',
    category: 'destaque',
    x: 17,
    y: 70,
    w: 7,
    h: 5,
    doorX: 20,
    doorY: 74,
    returnX: 20,
    returnY: 75,
    roofColor: '#0284C7',
    wallColor: '#0C4A6E',
    accentColor: '#38BDF8',
    badgeText: 'GYM2',
    description: 'Ginásio de Água/Gelo · Líder Misty · Insígnia Maré (Nv. 20–25).',
    containedGames: ['pocket_monsters'],
  },
  {
    id: 'gym_rubi',
    styleKey: 'arkanyamon',
    name: 'Ginásio Rubi',
    shortLabel: 'Ginásio 3 · Brasa',
    category: 'destaque',
    x: 61,
    y: 70,
    w: 7,
    h: 5,
    doorX: 64,
    doorY: 74,
    returnX: 64,
    returnY: 75,
    roofColor: '#DC2626',
    wallColor: '#7F1D1D',
    accentColor: '#FB923C',
    badgeText: 'GYM3',
    description: 'Ginásio de Fogo/Pedra · Líder Blaine · Insígnia Brasa (Nv. 28–34).',
    containedGames: ['pocket_monsters'],
  },
  {
    id: 'gym_volt',
    styleKey: 'snake',
    name: 'Ginásio Volt',
    shortLabel: 'Ginásio 4 · Faísca',
    category: 'destaque',
    x: 113,
    y: 38,
    w: 7,
    h: 5,
    doorX: 116,
    doorY: 42,
    returnX: 116,
    returnY: 43,
    roofColor: '#CA8A04',
    wallColor: '#1E293B',
    accentColor: '#FACC15',
    badgeText: 'GYM4',
    description: 'Ginásio Elétrico/Aço · Líder Lt. Surge · Insígnia Faísca (Nv. 36–42).',
    containedGames: ['pocket_monsters'],
  },
  {
    id: 'gym_eclipse',
    styleKey: 'fnaf1',
    name: 'Ginásio Eclipse',
    shortLabel: 'Ginásio 5 · Véu',
    category: 'destaque',
    x: 93,
    y: 70,
    w: 7,
    h: 5,
    doorX: 96,
    doorY: 74,
    returnX: 96,
    returnY: 75,
    roofColor: '#581C87',
    wallColor: '#312E81',
    accentColor: '#C084FC',
    badgeText: 'GYM5',
    description: 'Ginásio Fantasma/Psíquico · Líder Sabrina · Insígnia Véu (Nv. 45–52).',
    containedGames: ['pocket_monsters'],
  },
  {
    id: 'gym_celestial',
    styleKey: 'casa_repouso',
    name: 'Ginásio Celestial',
    shortLabel: 'Ginásio 6 · Coroa',
    category: 'destaque',
    x: 119,
    y: 70,
    w: 7,
    h: 5,
    doorX: 122,
    doorY: 74,
    returnX: 122,
    returnY: 75,
    roofColor: '#BE185D',
    wallColor: '#4C1D95',
    accentColor: '#F472B6',
    badgeText: 'GYM6',
    description: 'Ginásio Dragão/Fada · Líder Lance · Insígnia Coroa (Nv. 56–65).',
    containedGames: ['pocket_monsters'],
  },
];

export const QUIME_SERVICE_SPOTS: QuimeServiceSpot[] = [
  {
    id: 'poke_center',
    label: 'Centro Poké',
    x: 36,
    y: 21,
    bx: 34,
    by: 16,
    bw: 5,
    bh: 4,
    doorX: 36,
    doorY: 19,
    accentColor: '#EF4444',
    description: 'Restaura 100% do HP, PP e status da sua equipe Poké Sabor.',
  },
  {
    id: 'avatar_studio',
    label: 'Estúdio Visual',
    x: 42,
    y: 21,
    bx: 40,
    by: 16,
    bw: 5,
    bh: 4,
    doorX: 42,
    doorY: 19,
    accentColor: '#EC4899',
    description: 'Personalize o visual, cabelo, cores e nome do seu avatar.',
  },
  {
    id: 'poke_mart',
    label: 'Loja & Box',
    x: 48,
    y: 21,
    bx: 46,
    by: 16,
    bw: 5,
    bh: 4,
    doorX: 48,
    doorY: 19,
    accentColor: '#3B82F6',
    description: 'Compre Poké Bolas, Poções e organize sua Equipe e PC Box.',
  },
];

/**
 * Batalhas musicais (Five Night Fucking Slá) e encontros RPG/Bullet-Hell (Conto de Baixo)
 * espalhados organicamente pelo mundo aberto de Quimê (sem prédio próprio).
 */
export const QUIME_WORLD_ENCOUNTERS: QuimeWorldEncounter[] = [
  // Five Night Fucking Slá — 4 palcos/pontos musicais pelo mundo
  {
    id: 'fnf_praca',
    kind: 'fnf',
    name: 'MC Ritmo',
    subtitle: 'Palco de Rua · Praça Central',
    x: 42,
    y: 30,
    facing: 'up',
    difficulty: 'easy',
    accentColor: '#EC4899',
    locationLabel: 'Palco da Praça',
    avatar: {
      trainerName: 'MC Ritmo',
      skinTone: '#DDA378',
      hairStyle: 'cap',
      hairColor: '#0F172A',
      shirtColor: '#EC4899',
      pantsColor: '#1E293B',
      accentColor: '#38BDF8',
    },
  },
  {
    id: 'fnf_beco',
    kind: 'fnf',
    name: 'DJ Synth',
    subtitle: 'Beco Neon · Rua do Fliperama',
    x: 64,
    y: 25,
    facing: 'left',
    difficulty: 'normal',
    accentColor: '#A855F7',
    locationLabel: 'Beco Neon',
    avatar: {
      trainerName: 'DJ Synth',
      skinTone: '#F4C29F',
      hairStyle: 'spiky',
      hairColor: '#A855F7',
      shirtColor: '#312E81',
      pantsColor: '#0F172A',
      accentColor: '#4ADE80',
    },
  },
  {
    id: 'fnf_mirante',
    kind: 'fnf',
    name: 'Sereia Bass',
    subtitle: 'Mirante da Lagoa Safira',
    x: 47,
    y: 47,
    facing: 'up',
    difficulty: 'normal',
    accentColor: '#38BDF8',
    locationLabel: 'Mirante da Lagoa',
    avatar: {
      trainerName: 'Sereia Bass',
      skinTone: '#B87A50',
      hairStyle: 'long',
      hairColor: '#38BDF8',
      shirtColor: '#0369A1',
      pantsColor: '#1E3A8A',
      accentColor: '#FACC15',
    },
  },
  {
    id: 'fnf_bosque',
    kind: 'fnf',
    name: 'Lorde Groove',
    subtitle: 'Festival do Bosque Esmeralda',
    x: 14,
    y: 44,
    facing: 'right',
    difficulty: 'hard',
    accentColor: '#22C55E',
    locationLabel: 'Festival do Bosque',
    avatar: {
      trainerName: 'Lorde Groove',
      skinTone: '#845032',
      hairStyle: 'ponytail',
      hairColor: '#FACC15',
      shirtColor: '#15803D',
      pantsColor: '#14532D',
      accentColor: '#F43F5E',
    },
  },

  // Conto de Baixo — 4 encontros RPG/Bullet-Hell pelo mundo
  {
    id: 'soul_flores',
    kind: 'soul_battle',
    name: 'Guardião Dourado',
    subtitle: 'Clareira das Flores Douradas',
    x: 31,
    y: 41,
    facing: 'down',
    difficulty: 'easy',
    hp: 90,
    accentColor: '#FACC15',
    locationLabel: 'Clareira Dourada',
    avatar: {
      trainerName: 'Guardião Dourado',
      skinTone: '#FDE2CA',
      hairStyle: 'long',
      hairColor: '#FACC15',
      shirtColor: '#CA8A04',
      pantsColor: '#422006',
      accentColor: '#FEF08A',
    },
  },
  {
    id: 'soul_ruinas',
    kind: 'soul_battle',
    name: 'Espectro das Ruínas',
    subtitle: 'Altar das Ruínas Antigas',
    x: 62,
    y: 44,
    facing: 'down',
    difficulty: 'normal',
    hp: 115,
    accentColor: '#C084FC',
    locationLabel: 'Ruínas Antigas',
    avatar: {
      trainerName: 'Espectro das Ruínas',
      skinTone: '#E2E8F0',
      hairStyle: 'bob',
      hairColor: '#7C3AED',
      shirtColor: '#4C1D95',
      pantsColor: '#1E1B4B',
      accentColor: '#E9D5FF',
    },
  },
  {
    id: 'soul_trilha',
    kind: 'soul_battle',
    name: 'Sombra da Névoa',
    subtitle: 'Trilha Sombria do Bosque',
    x: 18,
    y: 53,
    facing: 'up',
    difficulty: 'normal',
    hp: 105,
    accentColor: '#38BDF8',
    locationLabel: 'Trilha Sombria',
    avatar: {
      trainerName: 'Sombra da Névoa',
      skinTone: '#CBD5E1',
      hairStyle: 'spiky',
      hairColor: '#0F172A',
      shirtColor: '#1E293B',
      pantsColor: '#020617',
      accentColor: '#38BDF8',
    },
  },
  {
    id: 'soul_canion',
    kind: 'soul_battle',
    name: 'Cavaleiro Rubi',
    subtitle: 'Trono do Cânion Rubi',
    x: 75,
    y: 49,
    facing: 'left',
    difficulty: 'hard',
    hp: 145,
    accentColor: '#F43F5E',
    locationLabel: 'Cânion Rubi',
    avatar: {
      trainerName: 'Cavaleiro Rubi',
      skinTone: '#DDA378',
      hairStyle: 'spiky',
      hairColor: '#DC2626',
      shirtColor: '#9F1239',
      pantsColor: '#18181B',
      accentColor: '#FBBF24',
    },
  },
];

export const QUIME_PROPS: QuimePropDef[] = [
  // Fonte central 2x2 na Praça Central
  { id: 'fountain_main', kind: 'fountain', x: 41, y: 24, solid: true },
  // Bancos da praça
  { id: 'bench_p1', kind: 'bench', x: 37, y: 24, solid: true },
  { id: 'bench_p2', kind: 'bench', x: 46, y: 24, solid: true },
  { id: 'bench_p3', kind: 'bench', x: 37, y: 28, solid: true },
  { id: 'bench_p4', kind: 'bench', x: 46, y: 28, solid: true },
  { id: 'bench_repouso', kind: 'bench', x: 16, y: 21, solid: true },
  { id: 'bench_arcade', kind: 'bench', x: 64, y: 21, solid: true },
  // Postes luminosos
  { id: 'lamp_p1', kind: 'lamp', x: 34, y: 23, solid: true, lightRadius: 4 },
  { id: 'lamp_p2', kind: 'lamp', x: 49, y: 23, solid: true, lightRadius: 4 },
  { id: 'lamp_p3', kind: 'lamp', x: 34, y: 29, solid: true, lightRadius: 4 },
  { id: 'lamp_p4', kind: 'lamp', x: 49, y: 29, solid: true, lightRadius: 4 },
  { id: 'lamp_nw', kind: 'lamp', x: 16, y: 12, solid: true, lightRadius: 4 },
  { id: 'lamp_nc', kind: 'lamp', x: 34, y: 12, solid: true, lightRadius: 4 },
  { id: 'lamp_ne', kind: 'lamp', x: 49, y: 12, solid: true, lightRadius: 4 },
  { id: 'lamp_farne', kind: 'lamp', x: 65, y: 12, solid: true, lightRadius: 4 },
  { id: 'lamp_w', kind: 'lamp', x: 27, y: 24, solid: true, lightRadius: 4 },
  { id: 'lamp_e', kind: 'lamp', x: 55, y: 24, solid: true, lightRadius: 4 },
  // Placas orientadoras
  { id: 'sign_plaza', kind: 'signpost', x: 44, y: 22, solid: true, label: 'Praça Central de Quimê' },
  { id: 'sign_wild_w', kind: 'signpost', x: 20, y: 33, solid: true, label: 'Bosque Esmeralda' },
  { id: 'sign_wild_m', kind: 'signpost', x: 32, y: 33, solid: true, label: 'Pradaria Dourada' },
  { id: 'sign_wild_l', kind: 'signpost', x: 45, y: 33, solid: true, label: 'Lagoa Safira' },
  { id: 'sign_wild_r', kind: 'signpost', x: 60, y: 33, solid: true, label: 'Ruínas Antigas' },
  { id: 'sign_wild_c', kind: 'signpost', x: 72, y: 33, solid: true, label: 'Cânion Rubi' },
  // Detalhes naturais
  { id: 'moss_1', kind: 'moss_rock', x: 7, y: 40, solid: true },
  { id: 'moss_2', kind: 'moss_rock', x: 22, y: 49, solid: true },
  { id: 'log_1', kind: 'log', x: 12, y: 50, solid: true },
  { id: 'lily_1', kind: 'lily_pad', x: 42, y: 43, solid: false },
  { id: 'lily_2', kind: 'lily_pad', x: 51, y: 44, solid: false },
  { id: 'lily_3', kind: 'lily_pad', x: 44, y: 52, solid: false },
  { id: 'autumn_l1', kind: 'autumn_lantern', x: 60, y: 40, solid: true, lightRadius: 4 },
  { id: 'autumn_l2', kind: 'autumn_lantern', x: 64, y: 40, solid: true, lightRadius: 4 },
  { id: 'autumn_l3', kind: 'autumn_lantern', x: 72, y: 42, solid: true, lightRadius: 4 },
  { id: 'crate_1', kind: 'crate', x: 67, y: 21, solid: true },
];

/**
 * 5 Zonas Selvagens expandidas com muito mais espécies oficiais de Kanto distribuídas por bioma e raridade.
 */
export const QUIME_WILD_ZONES: QuimeWildZone[] = [
  {
    id: 'bosque_esmeralda',
    name: 'Bosque Esmeralda',
    biomeTile: 'tall_grass',
    minLv: 3,
    maxLv: 9,
    encounters: [
      { speciesId: 'pidgey', weight: 14 },
      { speciesId: 'rattata', weight: 12 },
      { speciesId: 'caterpie', weight: 12 },
      { speciesId: 'weedle', weight: 10 },
      { speciesId: 'oddish', weight: 10 },
      { speciesId: 'bellsprout', weight: 9 },
      { speciesId: 'paras', weight: 8 },
      { speciesId: 'venonat', weight: 7 },
      { speciesId: 'pikachu', weight: 7 },
      { speciesId: 'eevee', weight: 5 },
      { speciesId: 'bulbasaur', weight: 3 },
      { speciesId: 'scyther', weight: 3 },
    ],
  },
  {
    id: 'pradaria_dourada',
    name: 'Pradaria Dourada',
    biomeTile: 'tall_grass_meadow',
    minLv: 7,
    maxLv: 14,
    encounters: [
      { speciesId: 'nidoran_f', weight: 12 },
      { speciesId: 'nidoran_m', weight: 12 },
      { speciesId: 'jigglypuff', weight: 10 },
      { speciesId: 'meowth', weight: 10 },
      { speciesId: 'mankey', weight: 9 },
      { speciesId: 'spearow', weight: 9 },
      { speciesId: 'doduo', weight: 8 },
      { speciesId: 'abra', weight: 8 },
      { speciesId: 'sandshrew', weight: 7 },
      { speciesId: 'farfetchd', weight: 5 },
      { speciesId: 'tauros', weight: 4 },
      { speciesId: 'kangaskhan', weight: 3 },
      { speciesId: 'chansey', weight: 3 },
    ],
  },
  {
    id: 'lagoa_safira',
    name: 'Lagoa Safira',
    biomeTile: 'tall_grass_coast',
    minLv: 10,
    maxLv: 18,
    encounters: [
      { speciesId: 'psyduck', weight: 12 },
      { speciesId: 'poliwag', weight: 11 },
      { speciesId: 'magikarp', weight: 10 },
      { speciesId: 'tentacool', weight: 10 },
      { speciesId: 'slowpoke', weight: 9 },
      { speciesId: 'krabby', weight: 9 },
      { speciesId: 'horsea', weight: 8 },
      { speciesId: 'goldeen', weight: 8 },
      { speciesId: 'staryu', weight: 8 },
      { speciesId: 'seel', weight: 6 },
      { speciesId: 'shellder', weight: 6 },
      { speciesId: 'squirtle', weight: 4 },
      { speciesId: 'dratini', weight: 4 },
      { speciesId: 'lapras', weight: 4 },
    ],
  },
  {
    id: 'ruinas_antigas',
    name: 'Ruínas Antigas',
    biomeTile: 'tall_grass_ruins',
    minLv: 14,
    maxLv: 22,
    encounters: [
      { speciesId: 'gastly', weight: 14 },
      { speciesId: 'drowzee', weight: 12 },
      { speciesId: 'cubone', weight: 11 },
      { speciesId: 'zubat', weight: 10 },
      { speciesId: 'clefairy', weight: 9 },
      { speciesId: 'koffing', weight: 8 },
      { speciesId: 'grimer', weight: 8 },
      { speciesId: 'haunter', weight: 7 },
      { speciesId: 'mr_mime', weight: 5 },
      { speciesId: 'jynx', weight: 5 },
      { speciesId: 'porygon', weight: 4 },
      { speciesId: 'omanyte', weight: 3 },
      { speciesId: 'kabuto', weight: 3 },
      { speciesId: 'aerodactyl', weight: 2 },
      { speciesId: 'mew', weight: 1 },
    ],
  },
  {
    id: 'canion_rubi',
    name: 'Cânion Rubi',
    biomeTile: 'tall_grass_volcano',
    minLv: 18,
    maxLv: 28,
    encounters: [
      { speciesId: 'growlithe', weight: 12 },
      { speciesId: 'vulpix', weight: 11 },
      { speciesId: 'ponyta', weight: 10 },
      { speciesId: 'geodude', weight: 10 },
      { speciesId: 'machop', weight: 9 },
      { speciesId: 'magnemite', weight: 9 },
      { speciesId: 'voltorb', weight: 8 },
      { speciesId: 'onix', weight: 8 },
      { speciesId: 'rhyhorn', weight: 7 },
      { speciesId: 'charmander', weight: 4 },
      { speciesId: 'electabuzz', weight: 4 },
      { speciesId: 'magmar', weight: 4 },
      { speciesId: 'pinsir', weight: 4 },
      { speciesId: 'snorlax', weight: 4 },
      { speciesId: 'charmeleon', weight: 4 },
      { speciesId: 'graveler', weight: 4 },
      { speciesId: 'rapidash', weight: 3 },
    ],
  },
  {
    id: 'distrito_neon',
    name: 'Distrito Neon & Usina',
    biomeTile: 'tall_grass_neon',
    minLv: 26,
    maxLv: 38,
    encounters: [
      { speciesId: 'magnemite', weight: 14 },
      { speciesId: 'voltorb', weight: 13 },
      { speciesId: 'pikachu', weight: 12 },
      { speciesId: 'electabuzz', weight: 9 },
      { speciesId: 'magneton', weight: 8 },
      { speciesId: 'electrode', weight: 8 },
      { speciesId: 'raichu', weight: 7 },
      { speciesId: 'jolteon', weight: 6 },
      { speciesId: 'porygon', weight: 7 },
      { speciesId: 'kadabra', weight: 6 },
      { speciesId: 'eevee', weight: 5 },
      { speciesId: 'snorlax', weight: 3 },
    ],
  },
  {
    id: 'pico_celestial',
    name: 'Pico Celestial · Rota da Vitória',
    biomeTile: 'tall_grass_celestial',
    minLv: 40,
    maxLv: 55,
    encounters: [
      { speciesId: 'dragonair', weight: 12 },
      { speciesId: 'machoke', weight: 11 },
      { speciesId: 'clefable', weight: 10 },
      { speciesId: 'wigglytuff', weight: 9 },
      { speciesId: 'gyarados', weight: 9 },
      { speciesId: 'arcanine', weight: 8 },
      { speciesId: 'lapras', weight: 8 },
      { speciesId: 'alakazam', weight: 7 },
      { speciesId: 'gengar', weight: 7 },
      { speciesId: 'dragonite', weight: 6 },
      { speciesId: 'aerodactyl', weight: 5 },
      { speciesId: 'chansey', weight: 4 },
      { speciesId: 'snorlax', weight: 4 },
    ],
  },
];

export const QUIME_LEGENDARY_SHRINES: QuimeLegendaryShrine[] = [
  {
    id: 'shrine_articuno',
    speciesId: 'articuno',
    name: 'Articuno',
    title: 'Santuário Glacial · Costa Safira',
    x: 10,
    y: 86,
    level: 42,
    requiredBadges: 2,
    requiredResource: { key: 'waterCrystals', label: '1 Cristal de Água (SharkLava)' },
    auraColor: '#38BDF8',
    rewardCoins: 900,
    intro: 'O ar congela ao redor do altar! Articuno abre suas asas cristalinas!',
  },
  {
    id: 'shrine_zapdos',
    speciesId: 'zapdos',
    name: 'Zapdos',
    title: 'Santuário da Tempestade · Usina Neon',
    x: 126,
    y: 52,
    level: 46,
    requiredBadges: 3,
    auraColor: '#FACC15',
    rewardCoins: 1000,
    intro: 'Relâmpagos cortam o céu da Usina! Zapdos desce em um estrondo!',
  },
  {
    id: 'shrine_moltres',
    speciesId: 'moltres',
    name: 'Moltres',
    title: 'Santuário Vulcânico · Cânion Rubi',
    x: 76,
    y: 86,
    level: 48,
    requiredBadges: 3,
    requiredResource: { key: 'fireCrystals', label: '1 Cristal de Fogo (SharkLava)' },
    auraColor: '#F97316',
    rewardCoins: 1100,
    intro: 'Chamas douradas irrompem da cratera! Moltres ruge para a batalha!',
  },
  {
    id: 'shrine_dragonite',
    speciesId: 'dragonite',
    name: 'Dragonite Guardião',
    title: 'Altar dos Céus · Bosque Leste',
    x: 104,
    y: 24,
    level: 52,
    requiredBadges: 4,
    auraColor: '#F59E0B',
    rewardCoins: 1250,
    intro: 'O antigo Dragonite Guardião testa sua dignidade para a Rota da Vitória!',
  },
  {
    id: 'shrine_mewtwo',
    speciesId: 'mewtwo',
    name: 'Mewtwo',
    title: 'Santuário Sombrio · Ruínas Eclipse',
    x: 96,
    y: 87,
    level: 62,
    requiredBadges: 5,
    requiredResource: { key: 'soulFragments', label: '1 Fragmento de Alma (Conto de Baixo)' },
    auraColor: '#A855F7',
    rewardCoins: 1800,
    intro: 'Uma pressão psíquica esmagadora ecoa nas ruínas... Mewtwo encara você!',
  },
  {
    id: 'shrine_mew',
    speciesId: 'mew',
    name: 'Mew',
    title: 'Altar Místico · Pico Celestial',
    x: 122,
    y: 87,
    level: 60,
    requiredBadges: 6,
    auraColor: '#F472B6',
    rewardCoins: 2000,
    intro: 'Com todas as 6 Insígnias reunidas, Mew surge brincalhão no Pico Celestial!',
  },
];

export const QUIME_TELEPORT_SPOTS: QuimeTeleportSpot[] = [
  { id: 'tp_praca', label: 'Praça Central', x: 42, y: 27, color: '#EC4899' },
  { id: 'tp_esmeralda', label: 'Bosque & Ginásio 1', x: 96, y: 16, color: '#4ADE80' },
  { id: 'tp_safira', label: 'Costa Safira & Ginásio 2', x: 20, y: 76, color: '#38BDF8' },
  { id: 'tp_rubi', label: 'Cânion Rubi & Ginásio 3', x: 64, y: 76, color: '#FB923C' },
  { id: 'tp_neon', label: 'Distrito Neon & Ginásio 4', x: 116, y: 44, color: '#FACC15' },
  { id: 'tp_eclipse', label: 'Ruínas Eclipse & Ginásio 5', x: 96, y: 76, color: '#C084FC' },
  { id: 'tp_celestial', label: 'Pico Celestial & Ginásio 6', x: 122, y: 76, color: '#F472B6' },
];

export const QUIME_TRAINERS: QuimeTrainerDef[] = [
  {
    id: 'trainer_brock',
    name: 'Brock',
    title: 'Líder do Bosque',
    x: 11,
    y: 47,
    facing: 'right',
    shirtColor: '#92400E',
    hairColor: '#1F2937',
    badgeName: 'Insígnia Rocha',
    rewardCoins: 280,
    intro: 'Minha defesa é sólida como rocha! Mostre a força da sua equipe!',
    party: [
      { speciesId: 'geodude', level: 8 },
      { speciesId: 'onix', level: 10 },
    ],
  },
  {
    id: 'trainer_misty',
    name: 'Misty',
    title: 'Guardiã da Lagoa',
    x: 47,
    y: 41,
    facing: 'down',
    shirtColor: '#F59E0B',
    hairColor: '#EA580C',
    badgeName: 'Insígnia Cascata',
    rewardCoins: 360,
    intro: 'As águas da Lagoa Safira não perdoam! Vamos batalhar!',
    party: [
      { speciesId: 'staryu', level: 13 },
      { speciesId: 'starmie', level: 16 },
    ],
  },
  {
    id: 'trainer_sabrina',
    name: 'Sabrina',
    title: 'Mestra das Ruínas',
    x: 62,
    y: 51,
    facing: 'up',
    shirtColor: '#7C3AED',
    hairColor: '#1E1B4B',
    badgeName: 'Insígnia Pântano',
    rewardCoins: 480,
    intro: 'Eu já previ sua chegada às Ruínas Antigas... Teste sua mente!',
    party: [
      { speciesId: 'kadabra', level: 18 },
      { speciesId: 'alakazam', level: 21 },
    ],
  },
  {
    id: 'trainer_red',
    name: 'Red',
    title: 'Campeão de Quimê',
    x: 75,
    y: 55,
    facing: 'left',
    shirtColor: '#DC2626',
    hairColor: '#111827',
    rewardCoins: 850,
    sightRange: 3,
    intro: '...!',
    party: [
      { speciesId: 'pikachu', level: 24 },
      { speciesId: 'charizard', level: 26 },
      { speciesId: 'snorlax', level: 27 },
    ],
  },
  // TREINADORES DE ROTA & BIOMAS (ZERO IA — DESAFIO INSTANTÂNEO)
  {
    id: 'route_bug_1',
    name: 'Caçador Léo',
    title: 'Caçador de Insetos',
    x: 86,
    y: 12,
    facing: 'left',
    shirtColor: '#22C55E',
    hairColor: '#78350F',
    rewardCoins: 110,
    sightRange: 3,
    intro: 'Meus insetos do Bosque Leste não perdem pra ninguém!',
    party: [
      { speciesId: 'butterfree', level: 9 },
      { speciesId: 'beedrill', level: 10 },
    ],
  },
  {
    id: 'route_lass_1',
    name: 'Júlia',
    title: 'Treinadora de Rota',
    x: 92,
    y: 22,
    facing: 'up',
    shirtColor: '#EC4899',
    hairColor: '#D97706',
    rewardCoins: 130,
    sightRange: 3,
    intro: 'Nossos olhares se cruzaram! Hora da batalha!',
    party: [
      { speciesId: 'clefairy', level: 11 },
      { speciesId: 'pikachu', level: 12 },
    ],
  },
  {
    id: 'route_fisher_1',
    name: 'Pescador Tito',
    title: 'Pescador da Costa',
    x: 15,
    y: 66,
    facing: 'right',
    shirtColor: '#0284C7',
    hairColor: '#334155',
    rewardCoins: 160,
    sightRange: 3,
    intro: 'Pesquei um cardume inteiro na Costa Safira! Veja só!',
    party: [
      { speciesId: 'gyarados', level: 18 },
      { speciesId: 'poliwag', level: 16 },
    ],
  },
  {
    id: 'route_swimmer_1',
    name: 'Marina',
    title: 'Nadadora',
    x: 34,
    y: 78,
    facing: 'left',
    shirtColor: '#38BDF8',
    hairColor: '#FACC15',
    rewardCoins: 180,
    sightRange: 3,
    intro: 'A água está gelada hoje, mas minha equipe está fervendo!',
    party: [
      { speciesId: 'seadra', level: 20 },
      { speciesId: 'dewgong', level: 21 },
    ],
  },
  {
    id: 'route_hiker_1',
    name: 'Montanhista Raul',
    title: 'Montanhista',
    x: 52,
    y: 68,
    facing: 'down',
    shirtColor: '#B45309',
    hairColor: '#451A03',
    rewardCoins: 220,
    sightRange: 3,
    intro: 'Subir o Cânion Rubi exige força bruta e rocha sólida!',
    party: [
      { speciesId: 'graveler', level: 24 },
      { speciesId: 'rhyhorn', level: 25 },
    ],
  },
  {
    id: 'route_firebreather_1',
    name: 'Pyro Bruno',
    title: 'Domador de Chamas',
    x: 70,
    y: 80,
    facing: 'left',
    shirtColor: '#EA580C',
    hairColor: '#DC2626',
    rewardCoins: 260,
    sightRange: 3,
    intro: 'Cuidado com o calor do vulcão! Sinta minhas chamas!',
    party: [
      { speciesId: 'magmar', level: 27 },
      { speciesId: 'arcanine', level: 29 },
    ],
  },
  {
    id: 'route_punk_1',
    name: 'Punk Sid',
    title: 'Punk do Distrito Neon',
    x: 96,
    y: 44,
    facing: 'left',
    shirtColor: '#EAB308',
    hairColor: '#EC4899',
    rewardCoins: 290,
    sightRange: 3,
    intro: 'A voltagem aqui no Distrito Neon vai te dar um choque!',
    party: [
      { speciesId: 'electrode', level: 32 },
      { speciesId: 'electabuzz', level: 34 },
    ],
  },
  {
    id: 'route_scientist_1',
    name: 'Cientista Ada',
    title: 'Engenheira da Usina',
    x: 110,
    y: 52,
    facing: 'up',
    shirtColor: '#F8FAFC',
    hairColor: '#0EA5E9',
    rewardCoins: 320,
    sightRange: 3,
    intro: 'Meus magnetos estão calibrados em 100%. Teste seu time!',
    party: [
      { speciesId: 'magneton', level: 35 },
      { speciesId: 'porygon', level: 36 },
    ],
  },
  {
    id: 'route_hex_1',
    name: 'Mística Selena',
    title: 'Medium das Ruínas',
    x: 90,
    y: 68,
    facing: 'right',
    shirtColor: '#6D28D9',
    hairColor: '#C084FC',
    rewardCoins: 380,
    sightRange: 3,
    intro: 'As sombras da Floresta Sombria sussurram sua derrota...',
    party: [
      { speciesId: 'gengar', level: 42 },
      { speciesId: 'hypno', level: 43 },
    ],
  },
  {
    id: 'route_ace_1',
    name: 'Ás Vitor',
    title: 'Treinador Ás Celestial',
    x: 116,
    y: 66,
    facing: 'left',
    shirtColor: '#BE185D',
    hairColor: '#1E293B',
    rewardCoins: 520,
    sightRange: 3,
    intro: 'Poucos chegam ao Pico Celestial. Mostre que merece o Ginásio 6!',
    party: [
      { speciesId: 'alakazam', level: 50 },
      { speciesId: 'dragonair', level: 52 },
      { speciesId: 'gyarados', level: 53 },
    ],
  },
];

export const QUIME_GROUND_ITEMS: QuimeGroundItem[] = [
  { id: 'pickup_1', x: 7, y: 38, item: 'pokeball', qty: 3, label: '3x Poké Bola' },
  { id: 'pickup_2', x: 29, y: 38, item: 'potion', qty: 2, label: '2x Poção' },
  { id: 'pickup_3', x: 40, y: 50, item: 'superball', qty: 2, label: '2x Super Bola' },
  { id: 'pickup_4', x: 54, y: 51, item: 'antidote', qty: 2, label: '2x Antídoto' },
  { id: 'pickup_5', x: 64, y: 38, item: 'ultraball', qty: 2, label: '2x Ultra Bola' },
  { id: 'pickup_6', x: 77, y: 40, item: 'super_potion', qty: 2, label: '2x Super Poção' },
];

export const QUIME_SPAWN = { x: 42, y: 27 };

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

function buildQuimeGrid(): QuimeTileKind[][] {
  const grid: QuimeTileKind[][] = Array.from({ length: QUIME_MAP_HEIGHT }, () =>
    Array.from({ length: QUIME_MAP_WIDTH }, () => 'grass' as QuimeTileKind)
  );

  const fillRect = (x0: number, y0: number, w: number, h: number, kind: QuimeTileKind) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (y >= 0 && y < QUIME_MAP_HEIGHT && x >= 0 && x < QUIME_MAP_WIDTH) {
          grid[y][x] = kind;
        }
      }
    }
  };

  // Bordas arborizadas
  for (let x = 0; x < QUIME_MAP_WIDTH; x++) {
    grid[0][x] = x % 4 === 0 ? 'tree_pine' : 'tree_oak';
    grid[1][x] = x > 54 ? 'tree_autumn' : x % 5 === 0 ? 'tree_cherry' : 'tree_oak';
    grid[QUIME_MAP_HEIGHT - 1][x] = x > 66 ? 'tree_autumn' : x > 36 && x < 56 ? 'tree_palm' : 'tree_pine';
    grid[QUIME_MAP_HEIGHT - 2][x] = x % 3 === 0 ? 'bush' : 'tree_oak';
  }
  for (let y = 0; y < QUIME_MAP_HEIGHT; y++) {
    grid[y][0] = y > 34 ? 'tree_pine' : 'tree_oak';
    grid[y][1] = y % 3 === 0 ? 'bush' : 'tree_oak';
    grid[y][QUIME_MAP_WIDTH - 1] = y > 32 ? 'tree_autumn' : 'tree_pine';
    grid[y][QUIME_MAP_WIDTH - 2] = y % 4 === 0 ? 'tree_autumn' : 'tree_oak';
  }

  // Praça Central ampla (x: 33..51, y: 21..31)
  fillRect(33, 21, 19, 11, 'plaza');

  // Avenida Norte (y: 11..13)
  fillRect(6, 11, 72, 3, 'stone_path');
  // Avenida Central Leste-Oeste (y: 22..24)
  fillRect(6, 22, 72, 3, 'stone_path');
  // Avenida Sul de transição para biomas (y: 31..32)
  fillRect(6, 31, 72, 2, 'dirt_path');

  // Avenidas verticais conectando os bairros
  fillRect(15, 11, 2, 21, 'stone_path');
  fillRect(30, 11, 3, 21, 'stone_path');
  fillRect(52, 11, 3, 21, 'stone_path');
  fillRect(65, 11, 2, 21, 'stone_path');
  fillRect(41, 11, 3, 22, 'stone_path');

  // --- ZONA 1: BOSQUE ESMERALDA (SW, x: 3..25, y: 34..58) ---
  fillRect(4, 35, 20, 22, 'tall_grass');
  // Trilhas limpas dentro do Bosque
  fillRect(11, 33, 2, 24, 'dirt_path');
  fillRect(6, 43, 18, 2, 'dirt_path');
  fillRect(15, 51, 9, 3, 'dirt_path');
  // Árvores decorativas no bosque
  const bosqueTrees: Array<[number, number, QuimeTileKind]> = [
    [5, 36, 'tree_oak'],
    [8, 39, 'tree_pine'],
    [20, 37, 'tree_cherry'],
    [16, 47, 'tree_oak'],
    [6, 54, 'tree_pine'],
    [22, 55, 'tree_oak'],
  ];
  for (const [tx, ty, tk] of bosqueTrees) grid[ty][tx] = tk;

  // --- ZONA 2: PRADARIA DOURADA (x: 26..37, y: 34..58) ---
  fillRect(26, 35, 11, 22, 'tall_grass_meadow');
  // Clareira de Flores Douradas (Conto de Baixo)
  fillRect(29, 39, 5, 5, 'grass');
  for (let fy = 39; fy <= 43; fy++) {
    for (let fx = 29; fx <= 33; fx++) {
      if ((fx + fy) % 2 === 0 && !(fx === 31 && fy === 41)) {
        grid[fy][fx] = 'golden_flower';
      }
    }
  }
  fillRect(30, 33, 3, 7, 'dirt_path');
  fillRect(30, 44, 3, 12, 'dirt_path');

  // --- ZONA 3: LAGOA SAFIRA (x: 38..56, y: 34..58) ---
  fillRect(38, 35, 18, 22, 'tall_grass_coast');
  fillRect(40, 40, 14, 14, 'water');
  // Ilha central da Lagoa (Mirante FNF + Misty)
  fillRect(45, 44, 5, 5, 'plaza');
  // Pontes cruzando a Lagoa
  fillRect(46, 39, 3, 5, 'bridge');
  fillRect(46, 49, 3, 6, 'bridge');
  fillRect(39, 46, 6, 2, 'bridge');
  fillRect(50, 46, 5, 2, 'bridge');
  // Trilha norte da lagoa
  fillRect(46, 33, 3, 7, 'dirt_path');
  grid[37][40] = 'tree_palm';
  grid[37][53] = 'tree_palm';
  grid[55][41] = 'tree_palm';
  grid[55][52] = 'tree_palm';

  // --- ZONA 4: RUÍNAS ANTIGAS (x: 57..68, y: 34..58) ---
  fillRect(57, 35, 11, 22, 'tall_grass_ruins');
  // Pátio das Ruínas Antigas (Conto de Baixo + Sabrina)
  fillRect(59, 41, 7, 7, 'ruin_stone');
  fillRect(61, 33, 3, 23, 'dirt_path');
  grid[42][60] = 'golden_flower';
  grid[42][64] = 'golden_flower';
  grid[46][60] = 'golden_flower';
  grid[46][64] = 'golden_flower';

  // --- ZONA 5: CÂNION RUBI (SE, x: 69..81, y: 34..58) ---
  fillRect(69, 35, 12, 23, 'plateau_dirt');
  fillRect(70, 36, 10, 20, 'tall_grass_volcano');
  fillRect(69, 44, 2, 3, 'stairs');
  fillRect(71, 44, 8, 2, 'plateau_dirt');
  fillRect(74, 46, 3, 11, 'plateau_dirt');

  // --- EXPANSÃO ONDA 3 (136x96) ---
  // Pontes/Estradas conectando Cidade Central -> Leste (x: 78..133) e Sul (y: 56..93)
  fillRect(76, 11, 22, 3, 'stone_path');
  fillRect(76, 22, 22, 3, 'stone_path');
  fillRect(95, 14, 3, 78, 'stone_path');
  fillRect(11, 56, 3, 22, 'dirt_path');
  fillRect(46, 56, 3, 22, 'dirt_path');
  fillRect(74, 56, 3, 22, 'dirt_path');
  fillRect(10, 75, 116, 3, 'stone_path');
  fillRect(95, 43, 30, 3, 'stone_path');

  // --- ZONA 6: ROTA 1 & BOSQUE ESMERALDA LESTE (x: 84..112, y: 4..32) ---
  fillRect(85, 5, 25, 26, 'tall_grass');
  fillRect(85, 11, 14, 3, 'dirt_path');
  fillRect(94, 15, 4, 16, 'dirt_path');
  fillRect(98, 22, 10, 4, 'plaza'); // Altar Dragonite

  // --- ZONA 7: DISTRITO NEON & USINA (x: 84..133, y: 33..61) ---
  fillRect(85, 34, 47, 26, 'tall_grass_neon');
  fillRect(85, 43, 44, 3, 'stone_path');
  fillRect(114, 43, 5, 16, 'stone_path');
  fillRect(124, 50, 5, 5, 'plaza'); // Santuário Zapdos

  // --- ZONA 8: COSTA SAFIRA & LAGOA AZUL SUL (x: 4..42, y: 62..93) ---
  fillRect(4, 63, 37, 29, 'tall_grass_coast');
  fillRect(6, 78, 14, 12, 'water');
  fillRect(8, 84, 5, 5, 'plaza'); // Ilha Santuário Articuno
  fillRect(12, 85, 9, 2, 'bridge');
  fillRect(18, 74, 4, 15, 'stone_path');

  // --- ZONA 9: CÂNION RUBI & VULCÃO SUL (x: 43..83, y: 62..93) ---
  fillRect(43, 63, 39, 29, 'plateau_dirt');
  fillRect(45, 65, 35, 25, 'tall_grass_volcano');
  fillRect(44, 75, 26, 3, 'plateau_dirt');
  fillRect(62, 74, 5, 16, 'stone_path');
  fillRect(74, 84, 5, 5, 'ruin_stone'); // Santuário Moltres

  // --- ZONA 10: RUÍNAS ECLIPSE & FLORESTA SOMBRIA (x: 84..110, y: 62..93) ---
  fillRect(84, 63, 25, 29, 'tall_grass_ruins');
  fillRect(94, 74, 5, 16, 'ruin_stone');
  fillRect(94, 85, 5, 5, 'plaza'); // Santuário Mewtwo

  // --- ZONA 11: PICO CELESTIAL / ROTA DA VITÓRIA (x: 111..133, y: 62..93) ---
  fillRect(111, 63, 22, 29, 'tall_grass_celestial');
  fillRect(120, 74, 5, 16, 'plaza');
  fillRect(120, 85, 5, 5, 'golden_flower'); // Santuário Mew
  grid[87][122] = 'plaza';

  // Flores decorativas nos bairros urbanos
  const flowerSpots: Array<[number, number]> = [
    [6, 15], [7, 15], [16, 15], [27, 15], [35, 29], [48, 29],
    [33, 21], [51, 21], [27, 19], [28, 19], [55, 19], [56, 19],
    [17, 10], [24, 10], [48, 10], [58, 10], [66, 10],
  ];
  for (const [fx, fy] of flowerSpots) {
    if (grid[fy]?.[fx] === 'grass') grid[fy][fx] = 'flower';
  }

  // Árvores urbanas de paisagismo
  const urbanTrees: Array<[number, number, QuimeTileKind]> = [
    [5, 6, 'tree_cherry'], [5, 9, 'tree_oak'],
    [17, 6, 'tree_cherry'], [23, 6, 'tree_cherry'],
    [35, 6, 'tree_oak'], [42, 6, 'tree_cherry'], [47, 6, 'tree_oak'],
    [59, 6, 'tree_autumn'], [65, 6, 'tree_pine'],
    [77, 6, 'tree_pine'], [77, 9, 'tree_autumn'],
    [5, 18, 'tree_oak'], [28, 17, 'tree_cherry'],
    [54, 17, 'tree_cherry'], [76, 18, 'tree_autumn'],
  ];
  for (const [tx, ty, tk] of urbanTrees) {
    if (grid[ty]?.[tx] === 'grass') grid[ty][tx] = tk;
  }

  // Estampar os 8 prédios de jogos
  for (const b of QUIME_BUILDINGS) {
    for (let y = b.y; y < b.y + b.h; y++) {
      for (let x = b.x; x < b.x + b.w; x++) {
        if (y === b.doorY && x === b.doorX) {
          grid[y][x] = 'door';
        } else if (y < b.y + 2) {
          grid[y][x] = 'roof';
        } else {
          grid[y][x] = 'wall';
        }
      }
    }
    if (grid[b.returnY]?.[b.returnX]) {
      grid[b.returnY][b.returnX] = 'stone_path';
    }
  }

  // Estampar os 3 prédios de serviço da Praça Central
  for (const svc of QUIME_SERVICE_SPOTS) {
    for (let y = svc.by; y < svc.by + svc.bh; y++) {
      for (let x = svc.bx; x < svc.bx + svc.bw; x++) {
        if (y === svc.doorY && x === svc.doorX) {
          grid[y][x] = 'door';
        } else if (y < svc.by + 2) {
          grid[y][x] = 'roof';
        } else {
          grid[y][x] = 'wall';
        }
      }
    }
    if (grid[svc.y]?.[svc.x]) {
      grid[svc.y][svc.x] = 'plaza';
    }
  }

  // Garantir que encontros e treinadores estejam em tiles livres
  for (const enc of QUIME_WORLD_ENCOUNTERS) {
    if (SOLID_TILES.has(grid[enc.y][enc.x])) {
      grid[enc.y][enc.x] = 'dirt_path';
    }
  }
  for (const tr of QUIME_TRAINERS) {
    if (SOLID_TILES.has(grid[tr.y][tr.x])) {
      grid[tr.y][tr.x] = 'dirt_path';
    }
  }
  for (const sh of QUIME_LEGENDARY_SHRINES) {
    if (SOLID_TILES.has(grid[sh.y][sh.x])) {
      grid[sh.y][sh.x] = 'plaza';
    }
  }

  return grid;
}

export const QUIME_MAP_GRID: QuimeTileKind[][] = buildQuimeGrid();

export function isQuimeTileWalkable(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= QUIME_MAP_WIDTH || y >= QUIME_MAP_HEIGHT) return false;
  const tile = QUIME_MAP_GRID[y][x];
  if (SOLID_TILES.has(tile)) return false;

  for (const tr of QUIME_TRAINERS) {
    if (tr.x === x && tr.y === y) return false;
  }

  for (const sh of QUIME_LEGENDARY_SHRINES) {
    if (sh.x === x && sh.y === y) return false;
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

export function getBuildingAtDoor(x: number, y: number): QuimeBuildingDef | null {
  return (
    QUIME_BUILDINGS.find(
      (b) => (b.doorX === x && b.doorY === y) || (b.returnX === x && b.returnY === y)
    ) ?? null
  );
}

export function getServiceAtPos(x: number, y: number): QuimeServiceSpot | null {
  return (
    QUIME_SERVICE_SPOTS.find(
      (s) =>
        (s.doorX === x && s.doorY === y) ||
        (s.x === x && s.y === y) ||
        (Math.abs(s.doorX - x) <= 1 && Math.abs(s.doorY - y) <= 1)
    ) ?? null
  );
}

export function getWorldEncounterNear(x: number, y: number): QuimeWorldEncounter | null {
  return (
    QUIME_WORLD_ENCOUNTERS.find(
      (e) => Math.abs(e.x - x) <= 1 && Math.abs(e.y - y) <= 1
    ) ?? null
  );
}

export function getWildZoneAt(x: number, y: number): QuimeWildZone | null {
  if (x < 0 || y < 0 || x >= QUIME_MAP_WIDTH || y >= QUIME_MAP_HEIGHT) return null;
  const tile = QUIME_MAP_GRID[y][x];
  return QUIME_WILD_ZONES.find((z) => z.biomeTile === tile) ?? null;
}

export function getLegendaryShrineNear(x: number, y: number): QuimeLegendaryShrine | null {
  return (
    QUIME_LEGENDARY_SHRINES.find((s) => Math.abs(s.x - x) <= 1 && Math.abs(s.y - y) <= 1) ?? null
  );
}

export function getTrainerInSight(
  x: number,
  y: number,
  defeatedIds: Set<string>
): QuimeTrainerDef | null {
  for (const tr of QUIME_TRAINERS) {
    if (defeatedIds.has(tr.id)) continue;
    const range = tr.sightRange ?? 0;
    if (range <= 0) continue;
    const dx = x - tr.x;
    const dy = y - tr.y;
    if (tr.facing === 'up' && dx === 0 && dy < 0 && dy >= -range) return tr;
    if (tr.facing === 'down' && dx === 0 && dy > 0 && dy <= range) return tr;
    if (tr.facing === 'left' && dy === 0 && dx < 0 && dx >= -range) return tr;
    if (tr.facing === 'right' && dy === 0 && dx > 0 && dx <= range) return tr;
  }
  return null;
}

export function getLocationLabelAt(x: number, y: number): string {
  const b = getBuildingAtDoor(x, y);
  if (b) return `Entrada: ${b.name}`;
  const svc = getServiceAtPos(x, y);
  if (svc) return svc.label;
  const sh = getLegendaryShrineNear(x, y);
  if (sh) return sh.title;
  const enc = getWorldEncounterNear(x, y);
  if (enc) return enc.locationLabel;
  const z = getWildZoneAt(x, y);
  if (z) return z.name;
  if (x >= 111 && y >= 62) return 'Pico Celestial · Rota da Vitória';
  if (x >= 84 && y >= 62) return 'Ruínas Eclipse & Floresta Sombria';
  if (x >= 84 && y >= 33 && y < 62) return 'Distrito Neon & Usina';
  if (x >= 84 && y < 33) return 'Rota 1 & Bosque Esmeralda';
  if (x < 43 && y >= 62) return 'Costa Safira & Lagoa Azul';
  if (x >= 43 && x < 84 && y >= 62) return 'Cânion Rubi & Vulcão';
  if (x >= 33 && x <= 51 && y >= 21 && y <= 31) return 'Praça Central';
  if (y < 15) return 'Avenida Norte';
  if (x < 30 && y < 32) return 'Bairro Oeste';
  if (x > 52 && y < 32) return 'Bairro Leste';
  if (y >= 33) {
    if (x < 26) return 'Bosque Esmeralda';
    if (x < 38) return 'Pradaria Dourada';
    if (x < 57) return 'Lagoa Safira';
    if (x < 69) return 'Ruínas Antigas';
    return 'Cânion Rubi';
  }
  return 'Ruas de Quimê';
}

export interface QuimeMinimapHighlight {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  color: string;
}

/**
 * Resolve qualquer ID de jogo (da busca global) para sua marcação no minimapa de Quimê.
 */
export function resolveHighlightTargetOnMap(targetId: string): QuimeMinimapHighlight | null {
  if (targetId === 'xadrez' || targetId === 'velha' || targetId === 'memoria' || targetId === 'casa_repouso') {
    const b = QUIME_BUILDINGS.find((item) => item.id === 'casa_repouso');
    if (b) {
      const subLabel =
        targetId === 'xadrez'
          ? 'Casa de Repouso · Xadrez'
          : targetId === 'velha'
            ? 'Casa de Repouso · Asilo'
            : targetId === 'memoria'
              ? 'Casa de Repouso · Alzheimer'
              : b.name;
      return { x: b.x, y: b.y, w: b.w, h: b.h, label: subLabel, color: '#FDE68A' };
    }
  }

  if (targetId === 'fnf') {
    const enc = QUIME_WORLD_ENCOUNTERS.find((e) => e.kind === 'fnf');
    if (enc) {
      return {
        x: enc.x - 2,
        y: enc.y - 2,
        w: 5,
        h: 5,
        label: 'FNF Slá · Batalhas Musicais no Mundo',
        color: '#EC4899',
      };
    }
  }

  if (targetId === 'soul_battle') {
    const enc = QUIME_WORLD_ENCOUNTERS.find((e) => e.id === 'soul_ruinas') ?? QUIME_WORLD_ENCOUNTERS.find((e) => e.kind === 'soul_battle');
    if (enc) {
      return {
        x: enc.x - 2,
        y: enc.y - 2,
        w: 5,
        h: 5,
        label: 'Conto de Baixo · Encontros no Mundo',
        color: '#C084FC',
      };
    }
  }

  if (targetId === 'pocket_monsters') {
    return {
      x: 4,
      y: 35,
      w: 20,
      h: 20,
      label: 'Poké Sabor · Zonas Selvagens',
      color: '#4ADE80',
    };
  }

  const building = QUIME_BUILDINGS.find((b) => b.id === targetId);
  if (building) {
    return {
      x: building.x,
      y: building.y,
      w: building.w,
      h: building.h,
      label: building.name,
      color: building.accentColor,
    };
  }

  const svc = QUIME_SERVICE_SPOTS.find((s) => s.id === targetId);
  if (svc) {
    return {
      x: svc.bx,
      y: svc.by,
      w: svc.bw,
      h: svc.bh,
      label: svc.label,
      color: svc.accentColor,
    };
  }

  return null;
}

/**
 * Retorna pontos de patrulha/spawn no overworld para locais favoritos de OCs.
 */
export function getFavoriteLocationWaypoints(
  loc: QuimeFavoriteLocation
): Array<{ x: number; y: number }> {
  switch (loc) {
    case 'praca_central':
      return [
        { x: 38, y: 26 },
        { x: 45, y: 26 },
        { x: 45, y: 29 },
        { x: 38, y: 29 },
      ];
    case 'ruas_cidade':
      return [
        { x: 24, y: 23 },
        { x: 35, y: 23 },
        { x: 54, y: 23 },
        { x: 54, y: 12 },
        { x: 30, y: 12 },
      ];
    case 'bosque_esmeralda':
      return [
        { x: 11, y: 39 },
        { x: 11, y: 44 },
        { x: 18, y: 44 },
        { x: 11, y: 50 },
      ];
    case 'pradaria_dourada':
      return [
        { x: 31, y: 36 },
        { x: 31, y: 46 },
        { x: 31, y: 52 },
      ];
    case 'lagoa_safira':
      return [
        { x: 47, y: 37 },
        { x: 47, y: 45 },
        { x: 52, y: 46 },
        { x: 42, y: 46 },
      ];
    case 'ruinas_antigas':
      return [
        { x: 62, y: 37 },
        { x: 62, y: 42 },
        { x: 62, y: 48 },
      ];
    case 'canion_rubi':
      return [
        { x: 72, y: 45 },
        { x: 75, y: 45 },
        { x: 75, y: 52 },
      ];
    default:
      // Interior favorite locations are handled inside quimeInteriors.ts
      return [
        { x: 40, y: 26 },
        { x: 44, y: 26 },
      ];
  }
}
