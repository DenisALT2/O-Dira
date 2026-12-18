import {
  KANTO_151,
  TYPE_COLORS,
  type MonsterMove,
  type MonsterSpecies,
  type MonsterType,
} from '../../core/data/kanto151';
import type { QuimePocketMonsterSave, QuimePocketSave } from '../../core/types/vault';

export { KANTO_151, TYPE_COLORS };
export type { MonsterMove, MonsterSpecies, MonsterType, QuimePocketMonsterSave, QuimePocketSave };

export type StatusCondition = 'none' | 'par' | 'brn' | 'psn' | 'slp' | 'frz';

export type MoveCategory = 'physical' | 'special' | 'status';

export type PocketBagItemId =
  | 'pokeball'
  | 'superball'
  | 'ultraball'
  | 'potion'
  | 'super_potion'
  | 'hyper_potion'
  | 'antidote'
  | 'revive';

export interface PokeredDamageResult {
  damage: number;
  effectiveness: number;
  isCrit: boolean;
  missed: boolean;
  healed: number;
  appliedStatus: StatusCondition | null;
}

export interface PokeredCatchResult {
  caught: boolean;
  shakes: number;
}

export interface PokeredXpResult {
  monster: QuimePocketMonsterSave;
  leveledUp: boolean;
  evolvedFrom?: string;
  evolvedTo?: string;
}

export interface ShopCatalogItem {
  id: PocketBagItemId;
  name: string;
  description: string;
  price: number;
}

/**
 * Complete 15-type Gen-1 (pret/pokered) effectiveness matrix including true immunities (0x).
 */
export const TYPE_CHART_GEN1: Record<MonsterType, Partial<Record<MonsterType, number>>> = {
  Normal: {
    Pedra: 0.5,
    Fantasma: 0,
  },
  Fogo: {
    Fogo: 0.5,
    Água: 0.5,
    Planta: 2,
    Gelo: 2,
    Inseto: 2,
    Pedra: 0.5,
    Dragão: 0.5,
  },
  Água: {
    Fogo: 2,
    Água: 0.5,
    Planta: 0.5,
    Terra: 2,
    Pedra: 2,
    Dragão: 0.5,
  },
  Planta: {
    Fogo: 0.5,
    Água: 2,
    Planta: 0.5,
    Venenoso: 0.5,
    Terra: 2,
    Voador: 0.5,
    Inseto: 0.5,
    Pedra: 2,
    Dragão: 0.5,
  },
  Elétrico: {
    Água: 2,
    Planta: 0.5,
    Elétrico: 0.5,
    Terra: 0,
    Voador: 2,
    Dragão: 0.5,
  },
  Gelo: {
    Água: 0.5,
    Planta: 2,
    Gelo: 0.5,
    Terra: 2,
    Voador: 2,
    Dragão: 2,
  },
  Lutador: {
    Normal: 2,
    Gelo: 2,
    Venenoso: 0.5,
    Voador: 0.5,
    Psíquico: 0.5,
    Inseto: 0.5,
    Pedra: 2,
    Fantasma: 0,
  },
  Venenoso: {
    Planta: 2,
    Venenoso: 0.5,
    Terra: 0.5,
    Inseto: 2,
    Pedra: 0.5,
    Fantasma: 0.5,
  },
  Terra: {
    Fogo: 2,
    Planta: 0.5,
    Elétrico: 2,
    Venenoso: 2,
    Voador: 0,
    Inseto: 0.5,
    Pedra: 2,
  },
  Voador: {
    Planta: 2,
    Elétrico: 0.5,
    Lutador: 2,
    Inseto: 2,
    Pedra: 0.5,
  },
  Psíquico: {
    Lutador: 2,
    Venenoso: 2,
    Psíquico: 0.5,
  },
  Inseto: {
    Fogo: 0.5,
    Planta: 2,
    Lutador: 0.5,
    Venenoso: 2,
    Voador: 0.5,
    Psíquico: 2,
    Fantasma: 0.5,
  },
  Pedra: {
    Fogo: 2,
    Gelo: 2,
    Lutador: 0.5,
    Terra: 0.5,
    Voador: 2,
    Inseto: 2,
  },
  Fantasma: {
    Normal: 0,
    Psíquico: 2,
    Fantasma: 2,
  },
  Dragão: {
    Dragão: 2,
  },
};

export const SHOP_ITEMS: ShopCatalogItem[] = [
  { id: 'pokeball', name: 'Pokébola', description: 'Captura Pokémon selvagens (1x).', price: 100 },
  { id: 'superball', name: 'Superbola', description: 'Chance de captura aprimorada (1.5x).', price: 300 },
  { id: 'ultraball', name: 'Ultrabola', description: 'Alta taxa de captura (2x).', price: 600 },
  { id: 'potion', name: 'Poção', description: 'Restaura 20 de HP de um Pokémon.', price: 120 },
  { id: 'super_potion', name: 'Super Poção', description: 'Restaura 50 de HP de um Pokémon.', price: 350 },
  { id: 'hyper_potion', name: 'Hiper Poção', description: 'Restaura 200 de HP de um Pokémon.', price: 650 },
  { id: 'antidote', name: 'Antídoto', description: 'Cura envenenamento (PSN).', price: 100 },
  { id: 'revive', name: 'Reviver', description: 'Reanima um Pokémon desmaiado com 50% de HP.', price: 750 },
];

const PHYSICAL_TYPES = new Set<MonsterType>([
  'Normal',
  'Lutador',
  'Voador',
  'Venenoso',
  'Terra',
  'Pedra',
  'Inseto',
  'Fantasma',
]);

const SPECIES_BY_ID = new Map<string, MonsterSpecies>(KANTO_151.map((sp) => [sp.id, sp]));

function getSpeciesOrDefault(speciesId: string): MonsterSpecies {
  return SPECIES_BY_ID.get(speciesId) ?? KANTO_151[0];
}

function calcGen1Stats(species: MonsterSpecies, level: number) {
  const safeLevel = Math.max(1, Math.min(100, Math.floor(level)));
  const maxHp = Math.floor(((species.baseHp * 2) * safeLevel) / 100) + safeLevel + 10;
  const atk = Math.floor(((species.baseAtk * 2) * safeLevel) / 100) + 5;
  const def = Math.floor(((species.baseDef * 2) * safeLevel) / 100) + 5;
  const spd = Math.floor(((species.baseSpd * 2) * safeLevel) / 100) + 5;
  return { maxHp, atk, def, spd };
}

function getXpToNext(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.max(25, (safeLevel + 1) ** 3 - safeLevel ** 3);
}

/**
 * Computes Gen-1 type effectiveness multiplier against single or dual-type defenders.
 */
export function getTypeEffectiveness(
  atkType: MonsterType,
  defType: MonsterType,
  defType2?: MonsterType
): number {
  const chart = TYPE_CHART_GEN1[atkType];
  const mult1 = chart[defType] ?? 1;
  const mult2 = defType2 ? (chart[defType2] ?? 1) : 1;
  return mult1 * mult2;
}

/**
 * Returns Gen-1 move category determined purely by move type (or status for heal moves).
 */
export function getMoveCategory(move: MonsterMove): MoveCategory {
  if (move.kind === 'heal') return 'status';
  return PHYSICAL_TYPES.has(move.type) ? 'physical' : 'special';
}

/**
 * Returns the maximum PP for a move based on its kind and base power.
 */
export function getMoveMaxPp(move: MonsterMove): number {
  if (move.kind === 'heal') return 10;
  if (move.power >= 90) return 5;
  if (move.power >= 85) return 10;
  if (move.power >= 65) return 15;
  if (move.power >= 50) return 25;
  return 35;
}

/**
 * Returns secondary status condition and trigger probability for a move, if any.
 */
export function getMoveStatusEffect(
  move: MonsterMove
): { status: Exclude<StatusCondition, 'none'>; chance: number } | null {
  switch (move.id) {
    case 'brasas':
    case 'lanca_chamas':
    case 'rajada_fogo':
      return { status: 'brn', chance: 0.12 };
    case 'choque_trovao':
    case 'raio_trovao':
    case 'trovao_supremo':
      return { status: 'par', chance: 0.15 };
    case 'acido':
    case 'bomba_lodo':
      return { status: 'psn', chance: 0.2 };
    case 'raio_gelo':
    case 'nevasca':
      return { status: 'frz', chance: 0.1 };
    case 'confusao':
    case 'psiquico':
      return { status: 'slp', chance: 0.1 };
    default:
      return null;
  }
}

/**
 * Instantiates a Kanto Pokémon save object with Gen-1-scaled stats and initialized PP.
 */
export function createPocketMonster(
  speciesId: string,
  level: number,
  isShiny = false
): QuimePocketMonsterSave {
  const species = getSpeciesOrDefault(speciesId);
  const safeLevel = Math.max(1, Math.min(100, Math.floor(level)));
  const stats = calcGen1Stats(species, safeLevel);
  const uid = `mon_${species.id}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  return {
    uid,
    speciesId: species.id,
    nickname: species.name,
    level: safeLevel,
    xp: 0,
    xpToNext: getXpToNext(safeLevel),
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    atk: stats.atk,
    def: stats.def,
    spd: stats.spd,
    status: 'none',
    movePps: species.moves.map((move) => getMoveMaxPp(move)),
    isShiny,
  };
}

/**
 * Creates a fresh QuimePocketSave with starter supplies and 300 coins.
 */
export function createInitialQuimePocketSave(): QuimePocketSave {
  return {
    starterChosen: false,
    party: [],
    storage: [],
    seenIds: [],
    caughtIds: [],
    defeatedTrainers: [],
    collectedPickups: [],
    badges: 0,
    badgeNames: [],
    inventory: {
      pokeball: 5,
      superball: 2,
      ultraball: 0,
      potion: 3,
      super_potion: 0,
      hyper_potion: 0,
      antidote: 1,
      revive: 0,
      coins: 300,
    },
  };
}

/**
 * Adds the chosen Lv 5 starter to the player's party and marks Pokédex flags.
 */
export function chooseQuimeStarter(save: QuimePocketSave, speciesId: string): QuimePocketSave {
  const species = getSpeciesOrDefault(speciesId);
  const starter = createPocketMonster(species.id, 5);
  const seenIds = save.seenIds.includes(species.id) ? save.seenIds : [...save.seenIds, species.id];
  const caughtIds = save.caughtIds.includes(species.id)
    ? save.caughtIds
    : [...save.caughtIds, species.id];

  return {
    ...save,
    starterChosen: true,
    party: [starter, ...save.party].slice(0, 6),
    seenIds,
    caughtIds,
  };
}

function isImmuneToStatus(species: MonsterSpecies, status: Exclude<StatusCondition, 'none'>): boolean {
  const types = [species.type, species.secondaryType];
  if (status === 'brn' && types.includes('Fogo')) return true;
  if (status === 'par' && types.includes('Elétrico')) return true;
  if (status === 'frz' && types.includes('Gelo')) return true;
  if (status === 'psn' && types.includes('Venenoso')) return true;
  return false;
}

/**
 * Calculates Gen-1 battle damage, crits, STAB, burn physical halving, and secondary status.
 */
export function calcPokeredDamage(
  attacker: QuimePocketMonsterSave,
  defender: QuimePocketMonsterSave,
  move: MonsterMove
): PokeredDamageResult {
  if (move.kind === 'heal') {
    const healed = Math.max(1, Math.floor(attacker.maxHp * 0.5));
    return {
      damage: 0,
      effectiveness: 1,
      isCrit: false,
      missed: false,
      healed,
      appliedStatus: null,
    };
  }

  if (Math.random() * 100 > move.accuracy) {
    return {
      damage: 0,
      effectiveness: 1,
      isCrit: false,
      missed: true,
      healed: 0,
      appliedStatus: null,
    };
  }

  const atkSpecies = getSpeciesOrDefault(attacker.speciesId);
  const defSpecies = getSpeciesOrDefault(defender.speciesId);
  const effectiveness = getTypeEffectiveness(move.type, defSpecies.type, defSpecies.secondaryType);

  if (effectiveness === 0) {
    return {
      damage: 0,
      effectiveness: 0,
      isCrit: false,
      missed: false,
      healed: 0,
      appliedStatus: null,
    };
  }

  const critChance = Math.min(0.25, atkSpecies.baseSpd / 512);
  const isCrit = Math.random() < critChance;
  const effectiveLevel = isCrit ? attacker.level * 2 : attacker.level;

  const category = getMoveCategory(move);
  const atkStat =
    category === 'physical' && attacker.status === 'brn' && !isCrit
      ? Math.max(1, Math.floor(attacker.atk / 2))
      : Math.max(1, attacker.atk);
  const defStat = Math.max(1, defender.def);

  const levelFactor = Math.floor((2 * effectiveLevel) / 5) + 2;
  const baseDamage = Math.floor((levelFactor * move.power * atkStat) / defStat / 50) + 2;

  const hasStab = atkSpecies.type === move.type || atkSpecies.secondaryType === move.type;
  const stabMult = hasStab ? 1.5 : 1;
  const randomRoll = (217 + Math.floor(Math.random() * 39)) / 255;

  const damage = Math.max(1, Math.floor(baseDamage * stabMult * effectiveness * randomRoll));

  let appliedStatus: StatusCondition | null = null;
  if (defender.status === 'none') {
    const effect = getMoveStatusEffect(move);
    if (effect && !isImmuneToStatus(defSpecies, effect.status) && Math.random() < effect.chance) {
      appliedStatus = effect.status;
    }
  }

  return {
    damage,
    effectiveness,
    isCrit,
    missed: false,
    healed: 0,
    appliedStatus,
  };
}

/**
 * Evaluates a Gen-1 capture attempt using HP ratio, species catchRate, ball tier, and status.
 */
export function attemptPokeredCatch(
  target: QuimePocketMonsterSave,
  ballType: 'pokeball' | 'superball' | 'ultraball'
): PokeredCatchResult {
  const species = getSpeciesOrDefault(target.speciesId);
  const ballMultiplier = ballType === 'ultraball' ? 2 : ballType === 'superball' ? 1.5 : 1;
  const statusBonus =
    target.status === 'slp' || target.status === 'frz'
      ? 2
      : target.status === 'par' || target.status === 'brn' || target.status === 'psn'
        ? 1.5
        : 1;

  const safeMaxHp = Math.max(1, target.maxHp);
  const hpFactor = Math.max(0.25, (safeMaxHp * 3 - target.hp * 2) / (safeMaxHp * 3));
  const baseCatchRate = species.catchRate > 1 ? species.catchRate / 255 : species.catchRate;
  const catchProb = Math.min(
    0.98,
    Math.max(0.06, baseCatchRate * hpFactor * ballMultiplier * statusBonus)
  );

  const caught = Math.random() < catchProb;
  const shakes = caught ? 3 : Math.min(2, Math.floor(Math.random() * 3 * catchProb * 1.6));

  return { caught, shakes };
}

/**
 * Applies end-of-turn Burn ('brn') or Poison ('psn') residual damage (1/16 maxHp, min 1).
 */
export function applyStatusTick(
  monster: QuimePocketMonsterSave
): { monster: QuimePocketMonsterSave; damage: number } {
  if (monster.hp <= 0 || (monster.status !== 'brn' && monster.status !== 'psn')) {
    return { monster, damage: 0 };
  }

  const damage = Math.max(1, Math.floor(monster.maxHp / 16));
  const hp = Math.max(0, monster.hp - damage);
  return {
    monster: { ...monster, hp },
    damage,
  };
}

/**
 * Checks whether a Pokémon can act this turn under Sleep, Freeze, or Paralysis.
 */
export function checkCanActStatus(monster: QuimePocketMonsterSave): {
  canAct: boolean;
  nextStatus: StatusCondition;
  reason: 'slp_wake' | 'slp' | 'frz_thaw' | 'frz' | 'par' | 'ok';
} {
  if (monster.status === 'slp') {
    if (Math.random() < 0.35) {
      return { canAct: true, nextStatus: 'none', reason: 'slp_wake' };
    }
    return { canAct: false, nextStatus: 'slp', reason: 'slp' };
  }

  if (monster.status === 'frz') {
    if (Math.random() < 0.2) {
      return { canAct: true, nextStatus: 'none', reason: 'frz_thaw' };
    }
    return { canAct: false, nextStatus: 'frz', reason: 'frz' };
  }

  if (monster.status === 'par') {
    if (Math.random() < 0.25) {
      return { canAct: false, nextStatus: 'par', reason: 'par' };
    }
    return { canAct: true, nextStatus: 'par', reason: 'ok' };
  }

  return { canAct: true, nextStatus: monster.status, reason: 'ok' };
}

/**
 * Awards XP from defeating an opponent, handling multi-level-ups, stat growth, and evolution.
 */
export function awardPokeredXp(
  monster: QuimePocketMonsterSave,
  defeatedLevel: number,
  isTrainer: boolean
): PokeredXpResult {
  const gainedXp = Math.max(12, Math.floor(defeatedLevel * 28 * (isTrainer ? 1.5 : 1)));
  let level = monster.level;
  let xp = monster.xp + gainedXp;
  let xpToNext = monster.xpToNext;
  let leveledUp = false;

  while (xp >= xpToNext && level < 100) {
    xp -= xpToNext;
    level += 1;
    xpToNext = getXpToNext(level);
    leveledUp = true;
  }

  if (level >= 100) {
    xp = 0;
  }

  const initialSpecies = getSpeciesOrDefault(monster.speciesId);
  let currentSpecies = initialSpecies;
  let evolvedFrom: string | undefined;
  let evolvedTo: string | undefined;
  let nickname = monster.nickname;
  let movePps = [...monster.movePps];

  if (
    leveledUp &&
    currentSpecies.evolvesTo &&
    currentSpecies.evolveLevel &&
    level >= currentSpecies.evolveLevel
  ) {
    const nextSpecies = SPECIES_BY_ID.get(currentSpecies.evolvesTo);
    if (nextSpecies) {
      evolvedFrom = currentSpecies.name;
      evolvedTo = nextSpecies.name;
      if (nickname === currentSpecies.name) {
        nickname = nextSpecies.name;
      }
      currentSpecies = nextSpecies;
      movePps = currentSpecies.moves.map((move, idx) => movePps[idx] ?? getMoveMaxPp(move));
    }
  }

  const stats = calcGen1Stats(currentSpecies, level);
  const hpGain = Math.max(0, stats.maxHp - monster.maxHp);
  const hp = monster.hp > 0 ? Math.min(stats.maxHp, monster.hp + hpGain) : 0;

  return {
    monster: {
      ...monster,
      speciesId: currentSpecies.id,
      nickname,
      level,
      xp,
      xpToNext,
      hp,
      maxHp: stats.maxHp,
      atk: stats.atk,
      def: stats.def,
      spd: stats.spd,
      movePps,
    },
    leveledUp,
    evolvedFrom,
    evolvedTo,
  };
}

/**
 * Applies a healing or recovery bag item to a party Pokémon.
 */
export function usePocketItemOnMonster(
  monster: QuimePocketMonsterSave,
  itemId: PocketBagItemId
): { monster: QuimePocketMonsterSave; applied: boolean; message: string } {
  if (itemId === 'pokeball' || itemId === 'superball' || itemId === 'ultraball') {
    return {
      monster,
      applied: false,
      message: 'Use Pokébolas apenas contra Pokémon selvagens.',
    };
  }

  if (itemId === 'revive') {
    if (monster.hp > 0) {
      return { monster, applied: false, message: `${monster.nickname} ainda está consciente.` };
    }
    const revivedHp = Math.max(1, Math.floor(monster.maxHp / 2));
    return {
      monster: { ...monster, hp: revivedHp, status: 'none' },
      applied: true,
      message: `${monster.nickname} foi reanimado com ${revivedHp} de HP!`,
    };
  }

  if (itemId === 'antidote') {
    if (monster.status !== 'psn') {
      return { monster, applied: false, message: `${monster.nickname} não está envenenado.` };
    }
    return {
      monster: { ...monster, status: 'none' },
      applied: true,
      message: `${monster.nickname} foi curado do envenenamento!`,
    };
  }

  if (monster.hp <= 0) {
    return { monster, applied: false, message: `${monster.nickname} está desmaiado. Use um Reviver.` };
  }

  if (monster.hp >= monster.maxHp) {
    return { monster, applied: false, message: `${monster.nickname} já está com o HP cheio.` };
  }

  const healAmount = itemId === 'hyper_potion' ? 200 : itemId === 'super_potion' ? 50 : 20;
  const nextHp = Math.min(monster.maxHp, monster.hp + healAmount);
  const restored = nextHp - monster.hp;

  return {
    monster: { ...monster, hp: nextHp },
    applied: true,
    message: `${monster.nickname} recuperou ${restored} de HP!`,
  };
}

/**
 * Fully restores HP, clears status conditions, and refills move PPs for the entire party.
 */
export function healAllPartyAtCenter(party: QuimePocketMonsterSave[]): QuimePocketMonsterSave[] {
  return party.map((monster) => {
    const species = getSpeciesOrDefault(monster.speciesId);
    return {
      ...monster,
      hp: monster.maxHp,
      status: 'none',
      movePps: species.moves.map((move) => getMoveMaxPp(move)),
    };
  });
}
