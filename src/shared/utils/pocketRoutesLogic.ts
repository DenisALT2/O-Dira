import {
  KANTO_151,
  TYPE_COLORS,
  type MonsterMove,
  type MonsterSpecies,
  type MonsterType,
  type SpriteArchetype,
} from '../../core/data/kanto151';

export { KANTO_151, TYPE_COLORS };
export type { MonsterMove, MonsterSpecies, MonsterType, SpriteArchetype };

export const MONSTER_SPECIES: MonsterSpecies[] = KANTO_151;

export interface MonsterInstance {
  uid: string;
  speciesId: string;
  nickname: string;
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
}

export type RouteMapId =
  | 'pallet_town'
  | 'rota_1_viridian'
  | 'mt_moon'
  | 'cerulean_coast'
  | 'power_plant'
  | 'lavender_tower'
  | 'seafoam_cinnabar'
  | 'victory_cerulean_cave';

export type RouteBiome =
  | 'meadow'
  | 'forest'
  | 'cave'
  | 'coast'
  | 'electric'
  | 'ghost'
  | 'ice_volcano'
  | 'victory';

export interface RoutePortal {
  x: number;
  y: number;
  targetMap: RouteMapId;
  targetX: number;
  targetY: number;
  label: string;
}

export interface RouteTrainer {
  id: string;
  name: string;
  title: string;
  x: number;
  y: number;
  isBoss?: boolean;
  badgeName?: string;
  rewardCoins: number;
  intro: string;
  party: Array<{ speciesId: string; level: number }>;
}

export interface RouteItemPickup {
  id: string;
  x: number;
  y: number;
  item: 'pokeball' | 'superball' | 'ultraball' | 'potion';
  qty: number;
  label: string;
}

export interface RouteMapDef {
  id: RouteMapId;
  name: string;
  shortName: string;
  subtitle: string;
  biome: RouteBiome;
  width: number;
  height: number;
  grid: string[];
  portals: RoutePortal[];
  trainers: RouteTrainer[];
  pickups: RouteItemPickup[];
  encounters: Array<{ speciesId: string; minLv: number; maxLv: number; weight: number }>;
}

export interface PocketInventory {
  pokeball: number;
  superball: number;
  ultraball: number;
  potion: number;
  coins: number;
}

export interface PocketBattleState {
  kind: 'wild' | 'trainer';
  trainerId?: string;
  trainerName?: string;
  isBoss?: boolean;
  badgeName?: string;
  enemyParty: MonsterInstance[];
  enemyIndex: number;
  activePartyIndex: number;
  phase: 'player_turn' | 'animating' | 'catching' | 'victory' | 'caught' | 'defeat' | 'fled';
  log: string;
  ballShakes: number;
  lastPlayerAnim: number;
  lastEnemyAnim: number;
  rewardCoins: number;
}

export interface PocketGameState {
  started: boolean;
  starterChosen: boolean;
  mapId: RouteMapId;
  visitedMaps: RouteMapId[];
  playerX: number;
  playerY: number;
  facing: 'up' | 'down' | 'left' | 'right';
  stepsInGrass: number;
  party: MonsterInstance[];
  storage: MonsterInstance[];
  seenIds: string[];
  caughtIds: string[];
  defeatedTrainers: string[];
  collectedPickups: string[];
  badges: number;
  badgeNames: string[];
  inventory: PocketInventory;
  battle: PocketBattleState | null;
  toast: string;
  routeSeed?: number;
}

const SPECIES_BY_ID = new Map<string, MonsterSpecies>(
  KANTO_151.map((s) => [s.id, s])
);

export function getSpecies(speciesId: string): MonsterSpecies {
  return SPECIES_BY_ID.get(speciesId) || KANTO_151[0];
}

const TYPE_CHART: Record<MonsterType, Partial<Record<MonsterType, number>>> = {
  Normal: { Pedra: 0.5, Fantasma: 0.35 },
  Fogo: { Planta: 2, Inseto: 2, Gelo: 2, Fogo: 0.5, Água: 0.5, Pedra: 0.5, Dragão: 0.5 },
  Água: { Fogo: 2, Terra: 2, Pedra: 2, Água: 0.5, Planta: 0.5, Dragão: 0.5 },
  Planta: { Água: 2, Terra: 2, Pedra: 2, Fogo: 0.5, Planta: 0.5, Venenoso: 0.5, Voador: 0.5, Inseto: 0.5, Dragão: 0.5 },
  Elétrico: { Água: 2, Voador: 2, Planta: 0.5, Elétrico: 0.5, Dragão: 0.5, Terra: 0.35 },
  Gelo: { Planta: 2, Terra: 2, Voador: 2, Dragão: 2, Água: 0.5, Gelo: 0.5, Fogo: 0.5 },
  Lutador: { Normal: 2, Gelo: 2, Pedra: 2, Venenoso: 0.5, Voador: 0.5, Psíquico: 0.5, Inseto: 0.5, Fantasma: 0.35 },
  Venenoso: { Planta: 2, Inseto: 2, Venenoso: 0.5, Terra: 0.5, Pedra: 0.5, Fantasma: 0.5 },
  Terra: { Fogo: 2, Elétrico: 2, Venenoso: 2, Pedra: 2, Planta: 0.5, Inseto: 0.5, Voador: 0.35 },
  Voador: { Planta: 2, Lutador: 2, Inseto: 2, Elétrico: 0.5, Pedra: 0.5 },
  Psíquico: { Lutador: 2, Venenoso: 2, Psíquico: 0.5 },
  Inseto: { Planta: 2, Psíquico: 2, Venenoso: 1.5, Fogo: 0.5, Lutador: 0.5, Voador: 0.5, Fantasma: 0.5 },
  Pedra: { Fogo: 2, Gelo: 2, Voador: 2, Inseto: 2, Lutador: 0.5, Terra: 0.5 },
  Fantasma: { Fantasma: 2, Psíquico: 2, Normal: 0.35 },
  Dragão: { Dragão: 2 },
};

export function getTypeMultiplier(
  attackType: MonsterType,
  defenderType: MonsterType,
  defenderSecondaryType?: MonsterType
): number {
  const m1 = TYPE_CHART[attackType]?.[defenderType] ?? 1;
  const m2 = defenderSecondaryType ? TYPE_CHART[attackType]?.[defenderSecondaryType] ?? 1 : 1;
  return Number((m1 * m2).toFixed(2));
}

export function createMonsterInstance(
  speciesId: string,
  level: number,
  uidSuffix = `${Date.now()}_${Math.floor(Math.random() * 9999)}`
): MonsterInstance {
  const sp = getSpecies(speciesId);
  const maxHp = Math.round(sp.baseHp * 0.44 + level * 4.2 + 12);
  const atk = Math.round(sp.baseAtk * 0.36 + level * 2.1 + 5);
  const def = Math.round(sp.baseDef * 0.36 + level * 1.9 + 5);
  const spd = Math.round(sp.baseSpd * 0.36 + level * 2.0 + 5);
  return {
    uid: `${sp.id}_${uidSuffix}`,
    speciesId: sp.id,
    nickname: sp.name,
    level,
    xp: 0,
    xpToNext: level * 22 + 18,
    hp: maxHp,
    maxHp,
    atk,
    def,
    spd,
  };
}

export function calcBattleDamage(
  attacker: MonsterInstance,
  defender: MonsterInstance,
  move: MonsterMove,
  variance = 1
): { damage: number; multiplier: number } {
  const atkSp = getSpecies(attacker.speciesId);
  const defSp = getSpecies(defender.speciesId);
  const multiplier = getTypeMultiplier(move.type, defSp.type, defSp.secondaryType);
  const stab = atkSp.type === move.type || atkSp.secondaryType === move.type ? 1.25 : 1;
  const raw =
    (((2 * attacker.level) / 5 + 2) * move.power * (attacker.atk / Math.max(8, defender.def))) /
      16 +
    2;
  const damage = Math.max(1, Math.round(raw * stab * multiplier * variance));
  return { damage, multiplier };
}

export function calculateCatchChance(
  target: MonsterInstance,
  ballType: 'pokeball' | 'superball' | 'ultraball'
): number {
  const sp = getSpecies(target.speciesId);
  const hpFactor = (3 * target.maxHp - 2 * target.hp) / (3 * target.maxHp);
  const ballBonus = ballType === 'ultraball' ? 2.3 : ballType === 'superball' ? 1.65 : 1.0;
  return Math.min(0.96, Math.max(0.1, sp.catchRate * hpFactor * ballBonus));
}

export function awardXpToMonster(
  mon: MonsterInstance,
  xpGain: number
): { updated: MonsterInstance; leveledUp: boolean; evolvedFrom?: string; evolvedTo?: string } {
  let next = { ...mon, xp: mon.xp + xpGain };
  let leveledUp = false;
  let evolvedFrom: string | undefined;
  let evolvedTo: string | undefined;

  while (next.xp >= next.xpToNext && next.level < 100) {
    next.xp -= next.xpToNext;
    next.level += 1;
    leveledUp = true;

    const currentSp = getSpecies(next.speciesId);
    if (currentSp.evolvesTo && currentSp.evolveLevel && next.level >= currentSp.evolveLevel) {
      const nextSp = getSpecies(currentSp.evolvesTo);
      if (!evolvedFrom) evolvedFrom = currentSp.name;
      evolvedTo = nextSp.name;
      next.speciesId = nextSp.id;
      next.nickname = nextSp.name;
    }

    const rebuilt = createMonsterInstance(next.speciesId, next.level, next.uid);
    const hpGain = Math.max(2, rebuilt.maxHp - next.maxHp);
    next = {
      ...next,
      maxHp: rebuilt.maxHp,
      hp: Math.min(rebuilt.maxHp, next.hp + hpGain),
      atk: rebuilt.atk,
      def: rebuilt.def,
      spd: rebuilt.spd,
      xpToNext: rebuilt.xpToNext,
    };
  }
  return { updated: next, leveledUp, evolvedFrom, evolvedTo };
}

export const ROUTE_ORDER: RouteMapId[] = [
  'pallet_town',
  'rota_1_viridian',
  'mt_moon',
  'cerulean_coast',
  'power_plant',
  'lavender_tower',
  'seafoam_cinnabar',
  'victory_cerulean_cave',
];

export const ROUTE_MAPS: Record<RouteMapId, RouteMapDef> = {
  pallet_town: {
    id: 'pallet_town',
    name: 'Vila Pallet',
    shortName: 'Pallet',
    subtitle: 'Laboratório do Prof. Carvalho, Centro Pokémon & saída para Rota 1',
    biome: 'meadow',
    width: 14,
    height: 10,
    grid: [
      '######PP######',
      '#,,,,,..,,,,,#',
      '#,,H,,..,,C,,#',
      '#,,..,,..,,,,#',
      '#,,..........#',
      '#,,,,,..,,,,,#',
      '#,,~~,..,,~~,#',
      '#,,~~,..,,~~,#',
      '#,,,,,..,,,,,#',
      '##############',
    ],
    portals: [
      { x: 6, y: 0, targetMap: 'rota_1_viridian', targetX: 6, targetY: 8, label: 'Rota 1 & Viridian' },
      { x: 7, y: 0, targetMap: 'rota_1_viridian', targetX: 7, targetY: 8, label: 'Rota 1 & Viridian' },
    ],
    trainers: [],
    pickups: [
      { id: 'pallet_balls', x: 10, y: 2, item: 'pokeball', qty: 5, label: '5x Pokébolas' },
    ],
    encounters: [],
  },
  rota_1_viridian: {
    id: 'rota_1_viridian',
    name: 'Rota 1 & Floresta de Viridian',
    shortName: 'Rota 1',
    subtitle: 'Grama alta inicial Nv 2–7 · Insetos, Aves, Pikachu e Iniciais raros',
    biome: 'forest',
    width: 14,
    height: 10,
    grid: [
      '######PP######',
      '#GGGG,..,,GGG#',
      '#GGGG,..,,GGG#',
      '#,,..,,T..,,,#',
      '#,,..,,,,,C,,#',
      '#GGG,..,,GGGG#',
      '#GGG,..,,GGGG#',
      '#,,,....,,,,,#',
      '#,,,,,..,,,,,#',
      '######PP######',
    ],
    portals: [
      { x: 6, y: 9, targetMap: 'pallet_town', targetX: 6, targetY: 1, label: 'Vila Pallet' },
      { x: 7, y: 9, targetMap: 'pallet_town', targetX: 7, targetY: 1, label: 'Vila Pallet' },
      { x: 6, y: 0, targetMap: 'mt_moon', targetX: 6, targetY: 8, label: 'Monte Lua' },
      { x: 7, y: 0, targetMap: 'mt_moon', targetX: 7, targetY: 8, label: 'Monte Lua' },
    ],
    trainers: [
      {
        id: 'bug_catcher_sam',
        name: 'Caçador de Insetos Sam',
        title: 'Floresta de Viridian',
        x: 7,
        y: 3,
        rewardCoins: 160,
        intro: 'Meus insetos da Floresta de Viridian estão prontos para batalhar!',
        party: [
          { speciesId: 'caterpie', level: 5 },
          { speciesId: 'weedle', level: 5 },
          { speciesId: 'pikachu', level: 6 },
        ],
      },
    ],
    pickups: [
      { id: 'r1_pot', x: 10, y: 4, item: 'potion', qty: 3, label: '3x Poções' },
    ],
    encounters: [
      { speciesId: 'pidgey', minLv: 2, maxLv: 5, weight: 14 },
      { speciesId: 'rattata', minLv: 2, maxLv: 5, weight: 13 },
      { speciesId: 'caterpie', minLv: 2, maxLv: 5, weight: 11 },
      { speciesId: 'weedle', minLv: 2, maxLv: 5, weight: 11 },
      { speciesId: 'pikachu', minLv: 4, maxLv: 6, weight: 8 },
      { speciesId: 'spearow', minLv: 3, maxLv: 6, weight: 9 },
      { speciesId: 'nidoran_f', minLv: 3, maxLv: 6, weight: 8 },
      { speciesId: 'nidoran_m', minLv: 3, maxLv: 6, weight: 8 },
      { speciesId: 'oddish', minLv: 4, maxLv: 6, weight: 8 },
      { speciesId: 'bellsprout', minLv: 4, maxLv: 6, weight: 8 },
      { speciesId: 'ekans', minLv: 4, maxLv: 6, weight: 7 },
      { speciesId: 'sandshrew', minLv: 4, maxLv: 6, weight: 7 },
      { speciesId: 'mankey', minLv: 4, maxLv: 6, weight: 6 },
      { speciesId: 'jigglypuff', minLv: 4, maxLv: 6, weight: 6 },
      { speciesId: 'metapod', minLv: 5, maxLv: 7, weight: 5 },
      { speciesId: 'kakuna', minLv: 5, maxLv: 7, weight: 5 },
      { speciesId: 'farfetchd', minLv: 5, maxLv: 7, weight: 4 },
      { speciesId: 'bulbasaur', minLv: 5, maxLv: 7, weight: 3 },
      { speciesId: 'charmander', minLv: 5, maxLv: 7, weight: 3 },
      { speciesId: 'squirtle', minLv: 5, maxLv: 7, weight: 3 },
    ],
  },
  mt_moon: {
    id: 'mt_moon',
    name: 'Rota 3 & Monte Lua',
    shortName: 'Mt. Moon',
    subtitle: 'Cavernas Nv 7–13 · Pedra, Terra, Clefairy & Líder Brock',
    biome: 'cave',
    width: 14,
    height: 10,
    grid: [
      '######PP######',
      '#GGGG,..,,B,,#',
      '#GGGG,..,,GGG#',
      '#,,H,,..,,,GG#',
      '#,,,..,,,,C,,#',
      '#GGGG,..,,GGG#',
      '#GGGG,..,,GGG#',
      '#,,,....,,,,,#',
      '#,,,,,..,,,,,#',
      '######PP######',
    ],
    portals: [
      { x: 6, y: 9, targetMap: 'rota_1_viridian', targetX: 6, targetY: 1, label: 'Rota 1' },
      { x: 7, y: 9, targetMap: 'rota_1_viridian', targetX: 7, targetY: 1, label: 'Rota 1' },
      { x: 6, y: 0, targetMap: 'cerulean_coast', targetX: 6, targetY: 8, label: 'Costa Cerulean' },
      { x: 7, y: 0, targetMap: 'cerulean_coast', targetX: 7, targetY: 8, label: 'Costa Cerulean' },
    ],
    trainers: [
      {
        id: 'gym_brock',
        name: 'Líder Brock',
        title: 'Ginásio de Pewter',
        x: 10,
        y: 1,
        isBoss: true,
        badgeName: 'Insígnia da Rocha',
        rewardCoins: 340,
        intro: 'Minha defesa de Pedra é inabalável! Mostre sua estratégia!',
        party: [
          { speciesId: 'geodude', level: 10 },
          { speciesId: 'onix', level: 12 },
        ],
      },
    ],
    pickups: [
      { id: 'moon_super', x: 10, y: 4, item: 'superball', qty: 3, label: '3x Super Bolas' },
    ],
    encounters: [
      { speciesId: 'geodude', minLv: 7, maxLv: 11, weight: 14 },
      { speciesId: 'zubat', minLv: 7, maxLv: 11, weight: 14 },
      { speciesId: 'clefairy', minLv: 8, maxLv: 12, weight: 10 },
      { speciesId: 'paras', minLv: 7, maxLv: 11, weight: 10 },
      { speciesId: 'diglett', minLv: 8, maxLv: 12, weight: 10 },
      { speciesId: 'machop', minLv: 8, maxLv: 12, weight: 9 },
      { speciesId: 'abra', minLv: 8, maxLv: 12, weight: 8 },
      { speciesId: 'cubone', minLv: 9, maxLv: 12, weight: 8 },
      { speciesId: 'onix', minLv: 10, maxLv: 13, weight: 7 },
      { speciesId: 'rhyhorn', minLv: 10, maxLv: 13, weight: 7 },
      { speciesId: 'kangaskhan', minLv: 11, maxLv: 13, weight: 5 },
      { speciesId: 'doduo', minLv: 9, maxLv: 12, weight: 6 },
      { speciesId: 'tauros', minLv: 11, maxLv: 13, weight: 5 },
      { speciesId: 'aerodactyl', minLv: 12, maxLv: 14, weight: 3 },
      { speciesId: 'butterfree', minLv: 10, maxLv: 12, weight: 5 },
      { speciesId: 'beedrill', minLv: 10, maxLv: 12, weight: 5 },
    ],
  },
  cerulean_coast: {
    id: 'cerulean_coast',
    name: 'Rota 24 & Costa de Cerulean',
    shortName: 'Cerulean',
    subtitle: 'Lagoas & praia Nv 11–18 · Pokémon de Água & Líder Misty',
    biome: 'coast',
    width: 14,
    height: 10,
    grid: [
      '######PP######',
      '#~~GG,..,,B~#',
      '#~~GG,..,,GG~#',
      '#,,,H,..,,,GG#',
      '#GGGG,..,C,,,#',
      '#GGGG,..,,GGG#',
      '#~~,,..,,GGGG#',
      '#~~,,,..,,,,,#',
      '#,,,,,..,,,,,#',
      '######PP######',
    ],
    portals: [
      { x: 6, y: 9, targetMap: 'mt_moon', targetX: 6, targetY: 1, label: 'Monte Lua' },
      { x: 7, y: 9, targetMap: 'mt_moon', targetX: 7, targetY: 1, label: 'Monte Lua' },
      { x: 6, y: 0, targetMap: 'power_plant', targetX: 6, targetY: 8, label: 'Usina Elétrica' },
      { x: 7, y: 0, targetMap: 'power_plant', targetX: 7, targetY: 8, label: 'Usina Elétrica' },
    ],
    trainers: [
      {
        id: 'gym_misty',
        name: 'Líder Misty',
        title: 'Ginásio de Cerulean',
        x: 10,
        y: 1,
        isBoss: true,
        badgeName: 'Insígnia da Cascata',
        rewardCoins: 460,
        intro: 'A maré de Cerulean vai varrer sua equipe! Prepare-se!',
        party: [
          { speciesId: 'staryu', level: 15 },
          { speciesId: 'starmie', level: 17 },
        ],
      },
    ],
    pickups: [
      { id: 'cerulean_super', x: 9, y: 4, item: 'superball', qty: 4, label: '4x Super Bolas' },
    ],
    encounters: [
      { speciesId: 'magikarp', minLv: 10, maxLv: 15, weight: 14 },
      { speciesId: 'psyduck', minLv: 11, maxLv: 16, weight: 11 },
      { speciesId: 'poliwag', minLv: 11, maxLv: 16, weight: 11 },
      { speciesId: 'tentacool', minLv: 11, maxLv: 16, weight: 10 },
      { speciesId: 'slowpoke', minLv: 12, maxLv: 16, weight: 9 },
      { speciesId: 'seel', minLv: 12, maxLv: 16, weight: 8 },
      { speciesId: 'shellder', minLv: 12, maxLv: 16, weight: 8 },
      { speciesId: 'krabby', minLv: 12, maxLv: 16, weight: 9 },
      { speciesId: 'horsea', minLv: 12, maxLv: 16, weight: 9 },
      { speciesId: 'goldeen', minLv: 12, maxLv: 16, weight: 9 },
      { speciesId: 'staryu', minLv: 13, maxLv: 17, weight: 8 },
      { speciesId: 'poliwhirl', minLv: 15, maxLv: 18, weight: 5 },
      { speciesId: 'lapras', minLv: 15, maxLv: 18, weight: 4 },
      { speciesId: 'vaporeon', minLv: 16, maxLv: 18, weight: 3 },
      { speciesId: 'pidgeotto', minLv: 14, maxLv: 17, weight: 6 },
      { speciesId: 'nidorina', minLv: 14, maxLv: 17, weight: 5 },
      { speciesId: 'nidorino', minLv: 14, maxLv: 17, weight: 5 },
    ],
  },
  power_plant: {
    id: 'power_plant',
    name: 'Rota 10 & Usina Elétrica',
    shortName: 'Usina',
    subtitle: 'Campo Elétrico & Fogo Nv 16–24 · Eevee, Porygon & Zapdos!',
    biome: 'electric',
    width: 14,
    height: 10,
    grid: [
      '######PP######',
      '#GGGG,..,,B,,#',
      '#GGGG,..,,GGG#',
      '#,,H,,..,,,GG#',
      '#,,,..,,,,C,,#',
      '#GGGG,..,,GGG#',
      '#GGGG,..,,GGG#',
      '#,,,....,,,,,#',
      '#,,,,,..,,,,,#',
      '######PP######',
    ],
    portals: [
      { x: 6, y: 9, targetMap: 'cerulean_coast', targetX: 6, targetY: 1, label: 'Costa Cerulean' },
      { x: 7, y: 9, targetMap: 'cerulean_coast', targetX: 7, targetY: 1, label: 'Costa Cerulean' },
      { x: 6, y: 0, targetMap: 'lavender_tower', targetX: 6, targetY: 8, label: 'Torre Lavender' },
      { x: 7, y: 0, targetMap: 'lavender_tower', targetX: 7, targetY: 8, label: 'Torre Lavender' },
    ],
    trainers: [
      {
        id: 'gym_surge',
        name: 'Tenente Surge',
        title: 'Ginásio de Vermilion',
        x: 10,
        y: 1,
        isBoss: true,
        badgeName: 'Insígnia do Trovão',
        rewardCoins: 560,
        intro: 'Alta voltagem! Meus Pokémon Elétricos vão eletrizar o campo!',
        party: [
          { speciesId: 'voltorb', level: 19 },
          { speciesId: 'electabuzz', level: 21 },
          { speciesId: 'raichu', level: 23 },
        ],
      },
    ],
    pickups: [
      { id: 'pp_ultra', x: 10, y: 4, item: 'ultraball', qty: 3, label: '3x Ultra Bolas' },
    ],
    encounters: [
      { speciesId: 'voltorb', minLv: 16, maxLv: 22, weight: 12 },
      { speciesId: 'magnemite', minLv: 16, maxLv: 22, weight: 12 },
      { speciesId: 'electabuzz', minLv: 18, maxLv: 23, weight: 9 },
      { speciesId: 'meowth', minLv: 16, maxLv: 21, weight: 9 },
      { speciesId: 'growlithe', minLv: 17, maxLv: 22, weight: 10 },
      { speciesId: 'vulpix', minLv: 17, maxLv: 22, weight: 10 },
      { speciesId: 'ponyta', minLv: 17, maxLv: 22, weight: 9 },
      { speciesId: 'eevee', minLv: 18, maxLv: 22, weight: 8 },
      { speciesId: 'jolteon', minLv: 20, maxLv: 24, weight: 4 },
      { speciesId: 'flareon', minLv: 20, maxLv: 24, weight: 4 },
      { speciesId: 'porygon', minLv: 19, maxLv: 23, weight: 6 },
      { speciesId: 'raichu', minLv: 20, maxLv: 24, weight: 5 },
      { speciesId: 'electrode', minLv: 20, maxLv: 24, weight: 5 },
      { speciesId: 'magneton', minLv: 20, maxLv: 24, weight: 5 },
      { speciesId: 'raticate', minLv: 18, maxLv: 22, weight: 6 },
      { speciesId: 'fearow', minLv: 18, maxLv: 22, weight: 6 },
      { speciesId: 'arbok', minLv: 19, maxLv: 23, weight: 5 },
      { speciesId: 'sandslash', minLv: 19, maxLv: 23, weight: 5 },
      { speciesId: 'zapdos', minLv: 24, maxLv: 26, weight: 3 },
    ],
  },
  lavender_tower: {
    id: 'lavender_tower',
    name: 'Torre de Lavender & Rota 12',
    shortName: 'Lavender',
    subtitle: 'Névoa Espectral Nv 22–30 · Fantasmas, Psíquicos, Snorlax & Scyther',
    biome: 'ghost',
    width: 14,
    height: 10,
    grid: [
      '######PP######',
      '#GGGG,..,,B,,#',
      '#GGGG,..,,GGG#',
      '#,,H,,..,,,GG#',
      '#,,,..,,,,C,,#',
      '#GGGG,..,,GGG#',
      '#GGGG,..,,GGG#',
      '#,,,....,,,,,#',
      '#,,,,,..,,,,,#',
      '######PP######',
    ],
    portals: [
      { x: 6, y: 9, targetMap: 'power_plant', targetX: 6, targetY: 1, label: 'Usina Elétrica' },
      { x: 7, y: 9, targetMap: 'power_plant', targetX: 7, targetY: 1, label: 'Usina Elétrica' },
      { x: 6, y: 0, targetMap: 'seafoam_cinnabar', targetX: 6, targetY: 8, label: 'Seafoam & Cinnabar' },
      { x: 7, y: 0, targetMap: 'seafoam_cinnabar', targetX: 7, targetY: 8, label: 'Seafoam & Cinnabar' },
    ],
    trainers: [
      {
        id: 'gym_sabrina',
        name: 'Líder Sabrina',
        title: 'Ginásio de Saffron',
        x: 10,
        y: 1,
        isBoss: true,
        badgeName: 'Insígnia do Pântano',
        rewardCoins: 680,
        intro: 'Eu já previ seu próximo movimento! Enfrente meus poderes Psíquicos!',
        party: [
          { speciesId: 'mr_mime', level: 25 },
          { speciesId: 'gengar', level: 27 },
          { speciesId: 'alakazam', level: 29 },
        ],
      },
    ],
    pickups: [
      { id: 'lav_ultra', x: 10, y: 4, item: 'ultraball', qty: 4, label: '4x Ultra Bolas' },
    ],
    encounters: [
      { speciesId: 'gastly', minLv: 21, maxLv: 26, weight: 11 },
      { speciesId: 'haunter', minLv: 23, maxLv: 28, weight: 8 },
      { speciesId: 'gengar', minLv: 26, maxLv: 30, weight: 4 },
      { speciesId: 'drowzee', minLv: 21, maxLv: 26, weight: 9 },
      { speciesId: 'hypno', minLv: 24, maxLv: 28, weight: 6 },
      { speciesId: 'mr_mime', minLv: 23, maxLv: 28, weight: 7 },
      { speciesId: 'koffing', minLv: 22, maxLv: 27, weight: 8 },
      { speciesId: 'weezing', minLv: 25, maxLv: 29, weight: 5 },
      { speciesId: 'grimer', minLv: 22, maxLv: 27, weight: 8 },
      { speciesId: 'muk', minLv: 25, maxLv: 29, weight: 5 },
      { speciesId: 'venonat', minLv: 22, maxLv: 26, weight: 7 },
      { speciesId: 'venomoth', minLv: 25, maxLv: 29, weight: 5 },
      { speciesId: 'tangela', minLv: 23, maxLv: 28, weight: 6 },
      { speciesId: 'exeggcute', minLv: 22, maxLv: 27, weight: 7 },
      { speciesId: 'exeggutor', minLv: 26, maxLv: 30, weight: 4 },
      { speciesId: 'lickitung', minLv: 24, maxLv: 28, weight: 6 },
      { speciesId: 'scyther', minLv: 24, maxLv: 29, weight: 6 },
      { speciesId: 'pinsir', minLv: 24, maxLv: 29, weight: 6 },
      { speciesId: 'snorlax', minLv: 27, maxLv: 30, weight: 4 },
      { speciesId: 'golbat', minLv: 23, maxLv: 27, weight: 6 },
      { speciesId: 'gloom', minLv: 22, maxLv: 26, weight: 5 },
      { speciesId: 'weepinbell', minLv: 22, maxLv: 26, weight: 5 },
      { speciesId: 'parasect', minLv: 24, maxLv: 28, weight: 5 },
      { speciesId: 'dugtrio', minLv: 24, maxLv: 28, weight: 5 },
      { speciesId: 'persian', minLv: 24, maxLv: 28, weight: 5 },
      { speciesId: 'primeape', minLv: 25, maxLv: 29, weight: 5 },
      { speciesId: 'kadabra', minLv: 23, maxLv: 28, weight: 5 },
      { speciesId: 'machoke', minLv: 24, maxLv: 28, weight: 5 },
      { speciesId: 'graveler', minLv: 24, maxLv: 28, weight: 5 },
      { speciesId: 'marowak', minLv: 25, maxLv: 29, weight: 5 },
    ],
  },
  seafoam_cinnabar: {
    id: 'seafoam_cinnabar',
    name: 'Ilhas Seafoam & Cinnabar',
    shortName: 'Cinnabar',
    subtitle: 'Gelo & Vulcão Nv 28–36 · Fósseis, Articuno & Moltres!',
    biome: 'ice_volcano',
    width: 14,
    height: 10,
    grid: [
      '######PP######',
      '#~~GG,..,,B~#',
      '#~~GG,..,,GG~#',
      '#,,H,,..,,,GG#',
      '#GGGG,..,C,,,#',
      '#GGGG,..,,GGG#',
      '#~~,,..,,GGGG#',
      '#~~,,,..,,,,,#',
      '#,,,,,..,,,,,#',
      '######PP######',
    ],
    portals: [
      { x: 6, y: 9, targetMap: 'lavender_tower', targetX: 6, targetY: 1, label: 'Torre Lavender' },
      { x: 7, y: 9, targetMap: 'lavender_tower', targetX: 7, targetY: 1, label: 'Torre Lavender' },
      { x: 6, y: 0, targetMap: 'victory_cerulean_cave', targetX: 6, targetY: 8, label: 'Rota Vitória' },
      { x: 7, y: 0, targetMap: 'victory_cerulean_cave', targetX: 7, targetY: 8, label: 'Rota Vitória' },
    ],
    trainers: [
      {
        id: 'gym_blaine',
        name: 'Líder Blaine',
        title: 'Ginásio de Cinnabar',
        x: 10,
        y: 1,
        isBoss: true,
        badgeName: 'Insígnia do Vulcão',
        rewardCoins: 820,
        intro: 'Hah! Melhor trazer Poções de cura — minhas chamas queimam tudo!',
        party: [
          { speciesId: 'ninetales', level: 31 },
          { speciesId: 'magmar', level: 33 },
          { speciesId: 'arcanine', level: 35 },
        ],
      },
    ],
    pickups: [
      { id: 'cin_ultra', x: 9, y: 4, item: 'ultraball', qty: 5, label: '5x Ultra Bolas' },
    ],
    encounters: [
      { speciesId: 'jynx', minLv: 28, maxLv: 34, weight: 8 },
      { speciesId: 'dewgong', minLv: 29, maxLv: 34, weight: 8 },
      { speciesId: 'cloyster', minLv: 29, maxLv: 34, weight: 8 },
      { speciesId: 'magmar', minLv: 29, maxLv: 35, weight: 9 },
      { speciesId: 'ninetales', minLv: 29, maxLv: 35, weight: 7 },
      { speciesId: 'arcanine', minLv: 30, maxLv: 35, weight: 7 },
      { speciesId: 'rapidash', minLv: 29, maxLv: 34, weight: 7 },
      { speciesId: 'kabuto', minLv: 28, maxLv: 33, weight: 7 },
      { speciesId: 'kabutops', minLv: 32, maxLv: 36, weight: 4 },
      { speciesId: 'omanyte', minLv: 28, maxLv: 33, weight: 7 },
      { speciesId: 'omastar', minLv: 32, maxLv: 36, weight: 4 },
      { speciesId: 'ditto', minLv: 28, maxLv: 33, weight: 7 },
      { speciesId: 'hitmonlee', minLv: 30, maxLv: 35, weight: 6 },
      { speciesId: 'hitmonchan', minLv: 30, maxLv: 35, weight: 6 },
      { speciesId: 'chansey', minLv: 30, maxLv: 35, weight: 5 },
      { speciesId: 'golduck', minLv: 29, maxLv: 34, weight: 6 },
      { speciesId: 'tentacruel', minLv: 29, maxLv: 34, weight: 6 },
      { speciesId: 'slowbro', minLv: 30, maxLv: 35, weight: 6 },
      { speciesId: 'kingler', minLv: 29, maxLv: 34, weight: 6 },
      { speciesId: 'seadra', minLv: 29, maxLv: 34, weight: 6 },
      { speciesId: 'seaking', minLv: 29, maxLv: 34, weight: 6 },
      { speciesId: 'starmie', minLv: 30, maxLv: 35, weight: 5 },
      { speciesId: 'dodrio', minLv: 29, maxLv: 34, weight: 5 },
      { speciesId: 'clefable', minLv: 29, maxLv: 34, weight: 5 },
      { speciesId: 'wigglytuff', minLv: 29, maxLv: 34, weight: 5 },
      { speciesId: 'ivysaur', minLv: 28, maxLv: 33, weight: 4 },
      { speciesId: 'charmeleon', minLv: 28, maxLv: 33, weight: 4 },
      { speciesId: 'wartortle', minLv: 28, maxLv: 33, weight: 4 },
      { speciesId: 'articuno', minLv: 35, maxLv: 38, weight: 3 },
      { speciesId: 'moltres', minLv: 35, maxLv: 38, weight: 3 },
    ],
  },
  victory_cerulean_cave: {
    id: 'victory_cerulean_cave',
    name: 'Rota Vitória & Caverna Cerulean',
    shortName: 'Liga & Caverna',
    subtitle: 'Elite Final Nv 35–46 · Dragões, Evoluções Finais, Mewtwo #150 & Mew #151',
    biome: 'victory',
    width: 14,
    height: 10,
    grid: [
      '##############',
      '#,,,,,B,,,,,,#',
      '#,,H,,..,,C,,#',
      '#GGG,,..,,,GG#',
      '#GGG,....,,GG#',
      '#,,,..,,GGGGG#',
      '#GGGG,..,,GGG#',
      '#GGGG,..,,,,,#',
      '#,,,,,..,,,,,#',
      '######PP######',
    ],
    portals: [
      { x: 6, y: 9, targetMap: 'seafoam_cinnabar', targetX: 6, targetY: 1, label: 'Seafoam & Cinnabar' },
      { x: 7, y: 9, targetMap: 'seafoam_cinnabar', targetX: 7, targetY: 1, label: 'Seafoam & Cinnabar' },
    ],
    trainers: [
      {
        id: 'champion_blue',
        name: 'Campeão Azul',
        title: 'Liga Pokémon de Kanto',
        x: 6,
        y: 1,
        isBoss: true,
        badgeName: 'Troféu Campeão de Kanto',
        rewardCoins: 1500,
        intro: 'Você chegou ao topo de Kanto! Vamos ver se consegue vencer minha equipe campeã!',
        party: [
          { speciesId: 'pidgeot', level: 38 },
          { speciesId: 'gyarados', level: 40 },
          { speciesId: 'dragonite', level: 42 },
          { speciesId: 'charizard', level: 44 },
        ],
      },
    ],
    pickups: [
      { id: 'vic_ultra', x: 10, y: 2, item: 'ultraball', qty: 6, label: '6x Ultra Bolas' },
    ],
    encounters: [
      { speciesId: 'dratini', minLv: 34, maxLv: 38, weight: 10 },
      { speciesId: 'dragonair', minLv: 37, maxLv: 41, weight: 8 },
      { speciesId: 'dragonite', minLv: 40, maxLv: 44, weight: 5 },
      { speciesId: 'gyarados', minLv: 37, maxLv: 42, weight: 8 },
      { speciesId: 'alakazam', minLv: 37, maxLv: 42, weight: 7 },
      { speciesId: 'machamp', minLv: 37, maxLv: 42, weight: 7 },
      { speciesId: 'golem', minLv: 37, maxLv: 42, weight: 7 },
      { speciesId: 'rhydon', minLv: 37, maxLv: 42, weight: 7 },
      { speciesId: 'nidoqueen', minLv: 36, maxLv: 41, weight: 6 },
      { speciesId: 'nidoking', minLv: 36, maxLv: 41, weight: 6 },
      { speciesId: 'vileplume', minLv: 36, maxLv: 41, weight: 6 },
      { speciesId: 'victreebel', minLv: 36, maxLv: 41, weight: 6 },
      { speciesId: 'poliwrath', minLv: 36, maxLv: 41, weight: 6 },
      { speciesId: 'pidgeot', minLv: 36, maxLv: 41, weight: 6 },
      { speciesId: 'venusaur', minLv: 38, maxLv: 43, weight: 5 },
      { speciesId: 'charizard', minLv: 38, maxLv: 43, weight: 5 },
      { speciesId: 'blastoise', minLv: 38, maxLv: 43, weight: 5 },
      { speciesId: 'mewtwo', minLv: 44, maxLv: 46, weight: 4 },
      { speciesId: 'mew', minLv: 44, maxLv: 46, weight: 4 },
    ],
  },
};

export function createInitialPocketState(): PocketGameState {
  return {
    started: false,
    starterChosen: false,
    mapId: 'pallet_town',
    visitedMaps: ['pallet_town'],
    playerX: 6,
    playerY: 5,
    facing: 'up',
    stepsInGrass: 0,
    party: [],
    storage: [],
    seenIds: [],
    caughtIds: [],
    defeatedTrainers: [],
    collectedPickups: [],
    badges: 0,
    badgeNames: [],
    inventory: {
      pokeball: 10,
      superball: 4,
      ultraball: 2,
      potion: 5,
      coins: 300,
    },
    battle: null,
    toast: 'Escolha seu Pokémon inicial de Kanto com o Prof. Carvalho!',
    routeSeed: 0,
  };
}

function seededRand(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates a procedurally varied route grid for a given seed:
 * preserves all borders (#), roads (.), portals (P), water (~), healing pads (H),
 * trainers, and pickups, while organically shifting tall grass (G) & meadow (,) patches
 * so routes feel fresh each visit while staying 100% traversable.
 */
export function getEffectiveRouteGrid(mapId: RouteMapId, routeSeed = 0): string[] {
  const map = ROUTE_MAPS[mapId];
  if (!map || !routeSeed) return map.grid;

  const protectedCoords = new Set<string>();
  for (const t of map.trainers) protectedCoords.add(`${t.x},${t.y}`);
  for (const p of map.pickups) protectedCoords.add(`${p.x},${p.y}`);
  for (const pt of map.portals) protectedCoords.add(`${pt.x},${pt.y}`);

  const r = seededRand(routeSeed * 7919 + map.name.length * 131);
  const offsetX = Math.floor(r() * 5) - 2;
  const offsetY = Math.floor(r() * 3) - 1;
  const flipX = r() < 0.5;

  return map.grid.map((row, y) => {
    let out = '';
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if ((ch !== 'G' && ch !== ',') || protectedCoords.has(`${x},${y}`)) {
        out += ch;
        continue;
      }
      const sx = flipX ? map.width - 1 - x : x;
      const sampleX = Math.max(1, Math.min(map.width - 2, sx + offsetX));
      const sampleY = Math.max(1, Math.min(map.height - 2, y + offsetY));
      const sampled = map.grid[sampleY]?.[sampleX];
      if (sampled === 'G' || sampled === ',') {
        out += sampled;
      } else {
        out += r() < 0.42 ? 'G' : ',';
      }
    }
    return out;
  });
}

export function chooseStarter(
  state: PocketGameState,
  speciesId: 'bulbasaur' | 'charmander' | 'squirtle'
): PocketGameState {
  const starter = createMonsterInstance(speciesId, 5, 'starter');
  return {
    ...state,
    started: true,
    starterChosen: true,
    party: [starter],
    seenIds: [speciesId],
    caughtIds: [speciesId],
    toast: `${starter.nickname} (#${String(getSpecies(speciesId).dexNumber).padStart(3, '0')}) entrou na sua equipe! Suba ao norte para a Rota 1.`,
  };
}

export function healParty(state: PocketGameState): PocketGameState {
  return {
    ...state,
    party: state.party.map((m) => ({ ...m, hp: m.maxHp })),
    toast: 'Equipe 100% restaurada no Centro Pokémon!',
  };
}

export function travelToRoute(state: PocketGameState, targetMap: RouteMapId): PocketGameState {
  if (state.battle || !ROUTE_MAPS[targetMap]) return state;
  const dest = ROUTE_MAPS[targetMap];
  const visitedMaps = state.visitedMaps.includes(targetMap)
    ? state.visitedMaps
    : [...state.visitedMaps, targetMap];
  return {
    ...state,
    mapId: targetMap,
    visitedMaps,
    playerX: 6,
    playerY: targetMap === 'pallet_town' ? 5 : 8,
    facing: 'up',
    stepsInGrass: 0,
    routeSeed: Math.floor(Math.random() * 99999) + 1,
    toast: `Viajou para ${dest.name}!`,
  };
}

export function rollWildEncounter(
  mapId: RouteMapId,
  rand: () => number = Math.random
): MonsterInstance | null {
  const map = ROUTE_MAPS[mapId];
  if (!map || map.encounters.length === 0) return null;
  const totalWeight = map.encounters.reduce((acc, e) => acc + e.weight, 0);
  let pick = rand() * totalWeight;
  for (const enc of map.encounters) {
    pick -= enc.weight;
    if (pick <= 0) {
      const lv = enc.minLv + Math.floor(rand() * (enc.maxLv - enc.minLv + 1));
      return createMonsterInstance(enc.speciesId, lv);
    }
  }
  const fallback = map.encounters[0];
  return createMonsterInstance(fallback.speciesId, fallback.minLv);
}

export function movePlayerOnRoute(
  state: PocketGameState,
  dx: number,
  dy: number,
  rand: () => number = Math.random
): PocketGameState {
  if (!state.starterChosen || state.battle) return state;
  const map = ROUTE_MAPS[state.mapId];
  const facing: PocketGameState['facing'] =
    dy < 0 ? 'up' : dy > 0 ? 'down' : dx < 0 ? 'left' : 'right';

  const nx = state.playerX + dx;
  const ny = state.playerY + dy;

  if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) {
    return { ...state, facing };
  }

  const effectiveGrid = getEffectiveRouteGrid(state.mapId, state.routeSeed ?? 0);
  const tile = effectiveGrid[ny]?.[nx] || '#';
  if (tile === '#' || tile === '~') {
    return { ...state, facing };
  }

  if (tile === 'H') {
    return healParty({ ...state, facing });
  }

  const trainer = map.trainers.find((t) => t.x === nx && t.y === ny);
  if (trainer) {
    if (state.defeatedTrainers.includes(trainer.id)) {
      return {
        ...state,
        facing,
        toast: `${trainer.name}: "Bela batalha! Continue completando a Pokédex de Kanto."`,
      };
    }
    const enemyParty = trainer.party.map((p, idx) =>
      createMonsterInstance(p.speciesId, p.level, `${trainer.id}_${idx}`)
    );
    const firstAlive = state.party.findIndex((m) => m.hp > 0);
    const seen = Array.from(new Set([...state.seenIds, enemyParty[0].speciesId]));
    return {
      ...state,
      facing,
      seenIds: seen,
      battle: {
        kind: 'trainer',
        trainerId: trainer.id,
        trainerName: trainer.name,
        isBoss: trainer.isBoss,
        badgeName: trainer.badgeName,
        enemyParty,
        enemyIndex: 0,
        activePartyIndex: firstAlive >= 0 ? firstAlive : 0,
        phase: 'player_turn',
        log: `${trainer.name} (${trainer.title}) desafiou você! "${trainer.intro}"`,
        ballShakes: 0,
        lastPlayerAnim: 0,
        lastEnemyAnim: 0,
        rewardCoins: trainer.rewardCoins,
      },
    };
  }

  const portal = map.portals.find((p) => p.x === nx && p.y === ny);
  if (portal) {
    const destMap = ROUTE_MAPS[portal.targetMap];
    const visitedMaps = state.visitedMaps.includes(portal.targetMap)
      ? state.visitedMaps
      : [...state.visitedMaps, portal.targetMap];
    return {
      ...state,
      mapId: portal.targetMap,
      visitedMaps,
      playerX: portal.targetX,
      playerY: portal.targetY,
      facing,
      stepsInGrass: 0,
      routeSeed: Math.floor(Math.random() * 99999) + 1,
      toast: `Você chegou em ${destMap.name}!`,
    };
  }

  let nextState: PocketGameState = {
    ...state,
    playerX: nx,
    playerY: ny,
    facing,
  };
  const pickup = map.pickups.find(
    (p) => p.x === nx && p.y === ny && !state.collectedPickups.includes(p.id)
  );
  if (pickup) {
    nextState = {
      ...nextState,
      collectedPickups: [...state.collectedPickups, pickup.id],
      inventory: {
        ...state.inventory,
        [pickup.item]: state.inventory[pickup.item] + pickup.qty,
      },
      toast: `Encontrou ${pickup.label}!`,
    };
  }

  if (tile === 'G') {
    const steps = state.stepsInGrass + 1;
    const chance = steps >= 4 ? 1 : 0.3 + steps * 0.1;
    if (rand() < chance) {
      const wild = rollWildEncounter(state.mapId, rand);
      if (wild) {
        const firstAlive = nextState.party.findIndex((m) => m.hp > 0);
        const sp = getSpecies(wild.speciesId);
        return {
          ...nextState,
          stepsInGrass: 0,
          seenIds: Array.from(new Set([...nextState.seenIds, wild.speciesId])),
          battle: {
            kind: 'wild',
            enemyParty: [wild],
            enemyIndex: 0,
            activePartyIndex: firstAlive >= 0 ? firstAlive : 0,
            phase: 'player_turn',
            log: `Um ${wild.nickname} #${String(sp.dexNumber).padStart(3, '0')} selvagem (Nv.${wild.level}) surgiu na grama alta!`,
            ballShakes: 0,
            lastPlayerAnim: 0,
            lastEnemyAnim: 0,
            rewardCoins: wild.level * 14,
          },
        };
      }
    }
    return { ...nextState, stepsInGrass: steps };
  }

  return nextState;
}
