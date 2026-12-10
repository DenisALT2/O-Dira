export type MonsterType =
  | 'Planta'
  | 'Venenoso'
  | 'Fogo'
  | 'Voador'
  | 'Água'
  | 'Inseto'
  | 'Normal'
  | 'Elétrico'
  | 'Terra'
  | 'Lutador'
  | 'Psíquico'
  | 'Pedra'
  | 'Gelo'
  | 'Fantasma'
  | 'Dragão';

export type SpriteArchetype =
  | 'bulb'
  | 'lizard'
  | 'dragon'
  | 'turtle'
  | 'worm'
  | 'cocoon'
  | 'winged_bug'
  | 'bird'
  | 'rodent'
  | 'snake'
  | 'fox'
  | 'round_cute'
  | 'bat'
  | 'plant'
  | 'cat'
  | 'duck'
  | 'biped'
  | 'dog'
  | 'tadpole'
  | 'psychic'
  | 'golem'
  | 'horse'
  | 'magnet'
  | 'seal'
  | 'sludge'
  | 'shell'
  | 'ghost'
  | 'serpent'
  | 'crab'
  | 'orb'
  | 'egg'
  | 'fish'
  | 'star'
  | 'fossil'
  | 'legend_bird'
  | 'mew';

export interface MonsterMove {
  id: string;
  name: string;
  type: MonsterType;
  power: number;
  accuracy: number;
  kind: 'attack' | 'heal';
}

export interface MonsterSpecies {
  id: string;
  dexNumber: number;
  name: string;
  type: MonsterType;
  secondaryType?: MonsterType;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseSpd: number;
  catchRate: number;
  primaryColor: string;
  secondaryColor: string;
  eyeColor: string;
  silhouette: SpriteArchetype;
  evolvesTo?: string;
  evolveLevel?: number;
  moves: MonsterMove[];
}

export const TYPE_COLORS: Record<MonsterType, string> = {
  Planta: '#22C55E',
  Venenoso: '#A855F7',
  Fogo: '#F97316',
  Voador: '#38BDF8',
  Água: '#3B82F6',
  Inseto: '#84CC16',
  Normal: '#CBD5E1',
  Elétrico: '#FACC15',
  Terra: '#D97706',
  Lutador: '#EF4444',
  Psíquico: '#EC4899',
  Pedra: '#A8A29E',
  Gelo: '#67E8F9',
  Fantasma: '#818CF8',
  Dragão: '#6366F1',
};

export const MOVES_DB: Record<string, MonsterMove> = {
  investida: { id: 'investida', name: 'Investida', type: 'Normal', power: 40, accuracy: 100, kind: 'attack' },
  ataque_rapido: { id: 'ataque_rapido', name: 'Ataque Rápido', type: 'Normal', power: 48, accuracy: 100, kind: 'attack' },
  hiper_raio: { id: 'hiper_raio', name: 'Hiper Raio', type: 'Normal', power: 88, accuracy: 90, kind: 'attack' },
  chicote_vinha: { id: 'chicote_vinha', name: 'Chicote de Vinha', type: 'Planta', power: 46, accuracy: 98, kind: 'attack' },
  folha_navalha: { id: 'folha_navalha', name: 'Folha Navalha', type: 'Planta', power: 60, accuracy: 95, kind: 'attack' },
  raio_solar: { id: 'raio_solar', name: 'Raio Solar', type: 'Planta', power: 86, accuracy: 90, kind: 'attack' },
  acido: { id: 'acido', name: 'Ácido', type: 'Venenoso', power: 46, accuracy: 98, kind: 'attack' },
  bomba_lodo: { id: 'bomba_lodo', name: 'Bomba de Lodo', type: 'Venenoso', power: 72, accuracy: 94, kind: 'attack' },
  brasas: { id: 'brasas', name: 'Brasas', type: 'Fogo', power: 45, accuracy: 98, kind: 'attack' },
  lanca_chamas: { id: 'lanca_chamas', name: 'Lança-Chamas', type: 'Fogo', power: 76, accuracy: 94, kind: 'attack' },
  rajada_fogo: { id: 'rajada_fogo', name: 'Rajada de Fogo', type: 'Fogo', power: 92, accuracy: 88, kind: 'attack' },
  ataque_asa: { id: 'ataque_asa', name: 'Ataque de Asa', type: 'Voador', power: 54, accuracy: 98, kind: 'attack' },
  furacao: { id: 'furacao', name: 'Ataque Aéreo', type: 'Voador', power: 78, accuracy: 92, kind: 'attack' },
  jato_agua: { id: 'jato_agua', name: 'Jato d’Água', type: 'Água', power: 46, accuracy: 98, kind: 'attack' },
  surfar: { id: 'surfar', name: 'Surfar', type: 'Água', power: 74, accuracy: 95, kind: 'attack' },
  hidro_bomba: { id: 'hidro_bomba', name: 'Hidro Bomba', type: 'Água', power: 90, accuracy: 88, kind: 'attack' },
  picada_inseto: { id: 'picada_inseto', name: 'Picada Dupla', type: 'Inseto', power: 48, accuracy: 96, kind: 'attack' },
  tesoura_x: { id: 'tesoura_x', name: 'Corte Inseto', type: 'Inseto', power: 70, accuracy: 95, kind: 'attack' },
  choque_trovao: { id: 'choque_trovao', name: 'Choque do Trovão', type: 'Elétrico', power: 46, accuracy: 98, kind: 'attack' },
  raio_trovao: { id: 'raio_trovao', name: 'Raio do Trovão', type: 'Elétrico', power: 78, accuracy: 94, kind: 'attack' },
  trovao_supremo: { id: 'trovao_supremo', name: 'Trovão', type: 'Elétrico', power: 92, accuracy: 86, kind: 'attack' },
  cavar: { id: 'cavar', name: 'Cavar', type: 'Terra', power: 58, accuracy: 96, kind: 'attack' },
  terremoto: { id: 'terremoto', name: 'Terremoto', type: 'Terra', power: 84, accuracy: 94, kind: 'attack' },
  golpe_karate: { id: 'golpe_karate', name: 'Golpe Caratê', type: 'Lutador', power: 54, accuracy: 96, kind: 'attack' },
  submissao: { id: 'submissao', name: 'Soco Dinâmico', type: 'Lutador', power: 78, accuracy: 92, kind: 'attack' },
  confusao: { id: 'confusao', name: 'Confusão', type: 'Psíquico', power: 52, accuracy: 98, kind: 'attack' },
  psiquico: { id: 'psiquico', name: 'Psíquico', type: 'Psíquico', power: 84, accuracy: 94, kind: 'attack' },
  lanca_rochas: { id: 'lanca_rochas', name: 'Lança-Rochas', type: 'Pedra', power: 52, accuracy: 95, kind: 'attack' },
  deslizamento: { id: 'deslizamento', name: 'Deslizamento', type: 'Pedra', power: 76, accuracy: 92, kind: 'attack' },
  raio_gelo: { id: 'raio_gelo', name: 'Raio de Gelo', type: 'Gelo', power: 74, accuracy: 95, kind: 'attack' },
  nevasca: { id: 'nevasca', name: 'Nevasca', type: 'Gelo', power: 90, accuracy: 88, kind: 'attack' },
  sombra_noturna: { id: 'sombra_noturna', name: 'Sombra Noturna', type: 'Fantasma', power: 58, accuracy: 96, kind: 'attack' },
  bola_sombria: { id: 'bola_sombria', name: 'Bola Sombria', type: 'Fantasma', power: 80, accuracy: 94, kind: 'attack' },
  furia_dragao: { id: 'furia_dragao', name: 'Fúria do Dragão', type: 'Dragão', power: 62, accuracy: 96, kind: 'attack' },
  meteoro_dragao: { id: 'meteoro_dragao', name: 'Garra Dragão', type: 'Dragão', power: 86, accuracy: 92, kind: 'attack' },
  recuperar: { id: 'recuperar', name: 'Recuperar', type: 'Normal', power: 40, accuracy: 100, kind: 'heal' },
};

function buildMovesFor(t1: MonsterType, t2?: MonsterType, powerTier = 1): MonsterMove[] {
  const byType: Record<MonsterType, [MonsterMove, MonsterMove]> = {
    Planta: [MOVES_DB.chicote_vinha, powerTier >= 2 ? MOVES_DB.raio_solar : MOVES_DB.folha_navalha],
    Venenoso: [MOVES_DB.acido, MOVES_DB.bomba_lodo],
    Fogo: [MOVES_DB.brasas, powerTier >= 2 ? MOVES_DB.rajada_fogo : MOVES_DB.lanca_chamas],
    Voador: [MOVES_DB.ataque_asa, MOVES_DB.furacao],
    Água: [MOVES_DB.jato_agua, powerTier >= 2 ? MOVES_DB.hidro_bomba : MOVES_DB.surfar],
    Inseto: [MOVES_DB.picada_inseto, MOVES_DB.tesoura_x],
    Normal: [MOVES_DB.investida, powerTier >= 2 ? MOVES_DB.hiper_raio : MOVES_DB.ataque_rapido],
    Elétrico: [MOVES_DB.choque_trovao, powerTier >= 2 ? MOVES_DB.trovao_supremo : MOVES_DB.raio_trovao],
    Terra: [MOVES_DB.cavar, MOVES_DB.terremoto],
    Lutador: [MOVES_DB.golpe_karate, MOVES_DB.submissao],
    Psíquico: [MOVES_DB.confusao, MOVES_DB.psiquico],
    Pedra: [MOVES_DB.lanca_rochas, MOVES_DB.deslizamento],
    Gelo: [MOVES_DB.raio_gelo, MOVES_DB.nevasca],
    Fantasma: [MOVES_DB.sombra_noturna, MOVES_DB.bola_sombria],
    Dragão: [MOVES_DB.furia_dragao, MOVES_DB.meteoro_dragao],
  };

  const primary = byType[t1];
  const third = t2 ? byType[t2][powerTier >= 2 ? 1 : 0] : MOVES_DB.ataque_rapido;
  const list = [primary[0], primary[1], third, MOVES_DB.recuperar];
  // Deduplicate by id
  const seen = new Set<string>();
  const unique: MonsterMove[] = [];
  for (const m of list) {
    if (!seen.has(m.id)) {
      seen.add(m.id);
      unique.push(m);
    }
  }
  if (unique.length < 4) unique.push(MOVES_DB.investida);
  return unique.slice(0, 4);
}

// Compact tuple for all 151 Kanto Pokémon:
// [dex, id, name, type1, type2|null, hp, atk, def, spd, catchRate, primaryColor, secondaryColor, eyeColor, silhouette, evolvesTo?, evolveLevel?]
type KantoTuple = [
  number,
  string,
  string,
  MonsterType,
  MonsterType | null,
  number,
  number,
  number,
  number,
  number,
  string,
  string,
  string,
  SpriteArchetype,
  string?,
  number?,
];

const KANTO_RAW: KantoTuple[] = [
  [1, 'bulbasaur', 'Bulbasaur', 'Planta', 'Venenoso', 45, 49, 49, 45, 0.48, '#5EC2A3', '#2E8B57', '#DC2626', 'bulb', 'ivysaur', 16],
  [2, 'ivysaur', 'Ivysaur', 'Planta', 'Venenoso', 60, 62, 63, 60, 0.36, '#4EA89E', '#E11D48', '#DC2626', 'bulb', 'venusaur', 32],
  [3, 'venusaur', 'Venusaur', 'Planta', 'Venenoso', 80, 82, 83, 80, 0.25, '#3E968F', '#EC4899', '#DC2626', 'bulb'],
  [4, 'charmander', 'Charmander', 'Fogo', null, 39, 52, 43, 65, 0.48, '#F97316', '#FDE047', '#0EA5E9', 'lizard', 'charmeleon', 16],
  [5, 'charmeleon', 'Charmeleon', 'Fogo', null, 58, 64, 58, 80, 0.36, '#DC2626', '#FACC15', '#1E3A8A', 'lizard', 'charizard', 36],
  [6, 'charizard', 'Charizard', 'Fogo', 'Voador', 78, 84, 78, 100, 0.25, '#EA580C', '#0D9488', '#0284C7', 'dragon'],
  [7, 'squirtle', 'Squirtle', 'Água', null, 44, 48, 65, 43, 0.48, '#60A5FA', '#B45309', '#7C2D12', 'turtle', 'wartortle', 16],
  [8, 'wartortle', 'Wartortle', 'Água', null, 59, 63, 80, 58, 0.36, '#3B82F6', '#92400E', '#1E293B', 'turtle', 'blastoise', 36],
  [9, 'blastoise', 'Blastoise', 'Água', null, 79, 83, 100, 78, 0.25, '#2563EB', '#78350F', '#1E293B', 'turtle'],
  [10, 'caterpie', 'Caterpie', 'Inseto', null, 45, 30, 35, 45, 0.82, '#4ADE80', '#FEF08A', '#111827', 'worm', 'metapod', 7],
  [11, 'metapod', 'Metapod', 'Inseto', null, 50, 20, 55, 30, 0.65, '#22C55E', '#15803D', '#FFFFFF', 'cocoon', 'butterfree', 10],
  [12, 'butterfree', 'Butterfree', 'Inseto', 'Voador', 60, 45, 50, 70, 0.46, '#6366F1', '#F8FAFC', '#EF4444', 'winged_bug'],
  [13, 'weedle', 'Weedle', 'Inseto', 'Venenoso', 40, 35, 30, 50, 0.82, '#D97706', '#FDE68A', '#111827', 'worm', 'kakuna', 7],
  [14, 'kakuna', 'Kakuna', 'Inseto', 'Venenoso', 45, 25, 50, 35, 0.65, '#EAB308', '#CA8A04', '#111827', 'cocoon', 'beedrill', 10],
  [15, 'beedrill', 'Beedrill', 'Inseto', 'Venenoso', 65, 80, 40, 75, 0.44, '#FACC15', '#18181B', '#DC2626', 'winged_bug'],
  [16, 'pidgey', 'Pidgey', 'Normal', 'Voador', 40, 45, 40, 56, 0.8, '#B4845C', '#FEF3C7', '#111827', 'bird', 'pidgeotto', 18],
  [17, 'pidgeotto', 'Pidgeotto', 'Normal', 'Voador', 63, 60, 55, 71, 0.52, '#A16207', '#F43F5E', '#111827', 'bird', 'pidgeot', 36],
  [18, 'pidgeot', 'Pidgeot', 'Normal', 'Voador', 83, 80, 75, 91, 0.34, '#92400E', '#FDE047', '#111827', 'bird'],
  [19, 'rattata', 'Rattata', 'Normal', null, 30, 56, 35, 72, 0.82, '#9333EA', '#FEF3C7', '#DC2626', 'rodent', 'raticate', 20],
  [20, 'raticate', 'Raticate', 'Normal', null, 55, 81, 60, 97, 0.5, '#B45309', '#FDE68A', '#111827', 'rodent'],
  [21, 'spearow', 'Spearow', 'Normal', 'Voador', 40, 60, 30, 70, 0.78, '#9A3412', '#F87171', '#111827', 'bird', 'fearow', 20],
  [22, 'fearow', 'Fearow', 'Normal', 'Voador', 65, 90, 65, 100, 0.45, '#78350F', '#FCA5A5', '#111827', 'bird'],
  [23, 'ekans', 'Ekans', 'Venenoso', null, 35, 60, 44, 55, 0.74, '#7E22CE', '#FACC15', '#FDE047', 'snake', 'arbok', 22],
  [24, 'arbok', 'Arbok', 'Venenoso', null, 60, 85, 69, 80, 0.44, '#6B21A8', '#EF4444', '#FACC15', 'snake'],
  [25, 'pikachu', 'Pikachu', 'Elétrico', null, 35, 55, 40, 90, 0.62, '#FACC15', '#EF4444', '#111827', 'rodent', 'raichu', 22],
  [26, 'raichu', 'Raichu', 'Elétrico', null, 60, 90, 55, 100, 0.38, '#F59E0B', '#FEF08A', '#111827', 'rodent'],
  [27, 'sandshrew', 'Sandshrew', 'Terra', null, 50, 75, 85, 40, 0.72, '#EAB308', '#FEF9C3', '#111827', 'rodent', 'sandslash', 22],
  [28, 'sandslash', 'Sandslash', 'Terra', null, 75, 100, 110, 65, 0.44, '#CA8A04', '#92400E', '#111827', 'rodent'],
  [29, 'nidoran_f', 'Nidoran♀', 'Venenoso', null, 55, 47, 52, 41, 0.74, '#93C5FD', '#60A5FA', '#DC2626', 'rodent', 'nidorina', 16],
  [30, 'nidorina', 'Nidorina', 'Venenoso', null, 70, 62, 67, 56, 0.5, '#60A5FA', '#3B82F6', '#DC2626', 'rodent', 'nidoqueen', 32],
  [31, 'nidoqueen', 'Nidoqueen', 'Venenoso', 'Terra', 90, 82, 87, 76, 0.3, '#2563EB', '#FEF3C7', '#111827', 'biped'],
  [32, 'nidoran_m', 'Nidoran♂', 'Venenoso', null, 46, 57, 40, 50, 0.74, '#C084FC', '#9333EA', '#DC2626', 'rodent', 'nidorino', 16],
  [33, 'nidorino', 'Nidorino', 'Venenoso', null, 61, 72, 57, 65, 0.5, '#A855F7', '#7E22CE', '#DC2626', 'rodent', 'nidoking', 32],
  [34, 'nidoking', 'Nidoking', 'Venenoso', 'Terra', 81, 92, 77, 85, 0.3, '#7E22CE', '#E2E8F0', '#111827', 'biped'],
  [35, 'clefairy', 'Clefairy', 'Normal', null, 70, 45, 48, 35, 0.56, '#F9A8D4', '#F472B6', '#111827', 'round_cute', 'clefable', 26],
  [36, 'clefable', 'Clefable', 'Normal', null, 95, 70, 73, 60, 0.34, '#F472B6', '#EC4899', '#111827', 'round_cute'],
  [37, 'vulpix', 'Vulpix', 'Fogo', null, 38, 41, 40, 65, 0.62, '#EA580C', '#FDBA74', '#7C2D12', 'fox', 'ninetales', 24],
  [38, 'ninetales', 'Ninetales', 'Fogo', null, 73, 76, 75, 100, 0.36, '#FEF3C7', '#F59E0B', '#DC2626', 'fox'],
  [39, 'jigglypuff', 'Jigglypuff', 'Normal', null, 115, 45, 20, 20, 0.6, '#FBCFE8', '#F472B6', '#0EA5E9', 'round_cute', 'wigglytuff', 24],
  [40, 'wigglytuff', 'Wigglytuff', 'Normal', null, 140, 70, 45, 45, 0.36, '#F9A8D4', '#FFFFFF', '#0284C7', 'round_cute'],
  [41, 'zubat', 'Zubat', 'Venenoso', 'Voador', 40, 45, 35, 55, 0.78, '#4F46E5', '#A855F7', '#111827', 'bat', 'golbat', 22],
  [42, 'golbat', 'Golbat', 'Venenoso', 'Voador', 75, 80, 70, 90, 0.45, '#3730A3', '#9333EA', '#EF4444', 'bat'],
  [43, 'oddish', 'Oddish', 'Planta', 'Venenoso', 45, 50, 55, 30, 0.78, '#3B82F6', '#22C55E', '#EF4444', 'plant', 'gloom', 21],
  [44, 'gloom', 'Gloom', 'Planta', 'Venenoso', 60, 65, 70, 40, 0.5, '#2563EB', '#EA580C', '#111827', 'plant', 'vileplume', 32],
  [45, 'vileplume', 'Vileplume', 'Planta', 'Venenoso', 75, 80, 85, 50, 0.32, '#1D4ED8', '#EF4444', '#DC2626', 'plant'],
  [46, 'paras', 'Paras', 'Inseto', 'Planta', 35, 70, 55, 25, 0.7, '#F97316', '#EF4444', '#111827', 'crab', 'parasect', 24],
  [47, 'parasect', 'Parasect', 'Inseto', 'Planta', 60, 95, 80, 30, 0.42, '#EF4444', '#FDE047', '#FFFFFF', 'crab'],
  [48, 'venonat', 'Venonat', 'Inseto', 'Venenoso', 60, 55, 50, 45, 0.68, '#7C3AED', '#DC2626', '#EF4444', 'round_cute', 'venomoth', 31],
  [49, 'venomoth', 'Venomoth', 'Inseto', 'Venenoso', 70, 65, 60, 90, 0.42, '#A78BFA', '#DDD6FE', '#38BDF8', 'winged_bug'],
  [50, 'diglett', 'Diglett', 'Terra', null, 10, 55, 25, 95, 0.76, '#92400E', '#F472B6', '#111827', 'worm', 'dugtrio', 26],
  [51, 'dugtrio', 'Dugtrio', 'Terra', null, 35, 80, 50, 120, 0.44, '#78350F', '#F472B6', '#111827', 'worm'],
  [52, 'meowth', 'Meowth', 'Normal', null, 40, 45, 35, 90, 0.74, '#FEF3C7', '#FACC15', '#111827', 'cat', 'persian', 28],
  [53, 'persian', 'Persian', 'Normal', null, 65, 70, 60, 115, 0.44, '#FDE68A', '#EF4444', '#111827', 'cat'],
  [54, 'psyduck', 'Psyduck', 'Água', null, 50, 52, 48, 55, 0.7, '#FACC15', '#FEF08A', '#111827', 'duck', 'golduck', 33],
  [55, 'golduck', 'Golduck', 'Água', null, 80, 82, 78, 85, 0.4, '#2563EB', '#EF4444', '#DC2626', 'duck'],
  [56, 'mankey', 'Mankey', 'Lutador', null, 40, 80, 35, 70, 0.7, '#F5DEB3', '#78350F', '#DC2626', 'biped', 'primeape', 28],
  [57, 'primeape', 'Primeape', 'Lutador', null, 65, 105, 60, 95, 0.42, '#FEF3C7', '#92400E', '#DC2626', 'biped'],
  [58, 'growlithe', 'Growlithe', 'Fogo', null, 55, 70, 45, 60, 0.66, '#F97316', '#FEF3C7', '#111827', 'dog', 'arcanine', 28],
  [59, 'arcanine', 'Arcanine', 'Fogo', null, 90, 110, 80, 95, 0.34, '#EA580C', '#FEF3C7', '#111827', 'dog'],
  [60, 'poliwag', 'Poliwag', 'Água', null, 40, 50, 40, 90, 0.78, '#3B82F6', '#FFFFFF', '#111827', 'tadpole', 'poliwhirl', 25],
  [61, 'poliwhirl', 'Poliwhirl', 'Água', null, 65, 65, 65, 90, 0.5, '#2563EB', '#FFFFFF', '#111827', 'tadpole', 'poliwrath', 35],
  [62, 'poliwrath', 'Poliwrath', 'Água', 'Lutador', 90, 85, 95, 70, 0.32, '#1D4ED8', '#FFFFFF', '#111827', 'biped'],
  [63, 'abra', 'Abra', 'Psíquico', null, 25, 20, 15, 90, 0.64, '#FACC15', '#78350F', '#111827', 'psychic', 'kadabra', 16],
  [64, 'kadabra', 'Kadabra', 'Psíquico', null, 40, 35, 30, 105, 0.46, '#EAB308', '#92400E', '#111827', 'psychic', 'alakazam', 32],
  [65, 'alakazam', 'Alakazam', 'Psíquico', null, 55, 50, 45, 120, 0.3, '#F59E0B', '#78350F', '#111827', 'psychic'],
  [66, 'machop', 'Machop', 'Lutador', null, 70, 80, 50, 35, 0.66, '#94A3B8', '#FACC15', '#DC2626', 'biped', 'machoke', 28],
  [67, 'machoke', 'Machoke', 'Lutador', null, 80, 100, 70, 45, 0.44, '#64748B', '#EF4444', '#DC2626', 'biped', 'machamp', 38],
  [68, 'machamp', 'Machamp', 'Lutador', null, 90, 130, 80, 55, 0.3, '#64748B', '#FACC15', '#DC2626', 'biped'],
  [69, 'bellsprout', 'Bellsprout', 'Planta', 'Venenoso', 50, 75, 35, 40, 0.78, '#FACC15', '#22C55E', '#111827', 'plant', 'weepinbell', 21],
  [70, 'weepinbell', 'Weepinbell', 'Planta', 'Venenoso', 65, 90, 50, 55, 0.5, '#EAB308', '#16A34A', '#111827', 'plant', 'victreebel', 32],
  [71, 'victreebel', 'Victreebel', 'Planta', 'Venenoso', 80, 105, 65, 70, 0.32, '#CA8A04', '#22C55E', '#DC2626', 'plant'],
  [72, 'tentacool', 'Tentacool', 'Água', 'Venenoso', 40, 40, 35, 70, 0.7, '#38BDF8', '#EF4444', '#111827', 'shell', 'tentacruel', 30],
  [73, 'tentacruel', 'Tentacruel', 'Água', 'Venenoso', 80, 70, 65, 100, 0.4, '#0284C7', '#DC2626', '#111827', 'shell'],
  [74, 'geodude', 'Geodude', 'Pedra', 'Terra', 40, 80, 100, 20, 0.76, '#A8A29E', '#78716C', '#111827', 'golem', 'graveler', 25],
  [75, 'graveler', 'Graveler', 'Pedra', 'Terra', 55, 95, 115, 35, 0.5, '#78716C', '#57534E', '#111827', 'golem', 'golem', 36],
  [76, 'golem', 'Golem', 'Pedra', 'Terra', 80, 110, 130, 45, 0.32, '#57534E', '#A8A29E', '#DC2626', 'golem'],
  [77, 'ponyta', 'Ponyta', 'Fogo', null, 50, 85, 55, 90, 0.66, '#FEF3C7', '#F97316', '#111827', 'horse', 'rapidash', 34],
  [78, 'rapidash', 'Rapidash', 'Fogo', null, 65, 100, 70, 105, 0.38, '#FEF9C3', '#EF4444', '#111827', 'horse'],
  [79, 'slowpoke', 'Slowpoke', 'Água', 'Psíquico', 90, 65, 65, 15, 0.68, '#F472B6', '#FEF3C7', '#111827', 'dog', 'slowbro', 32],
  [80, 'slowbro', 'Slowbro', 'Água', 'Psíquico', 95, 75, 110, 30, 0.4, '#EC4899', '#94A3B8', '#111827', 'biped'],
  [81, 'magnemite', 'Magnemite', 'Elétrico', null, 25, 35, 70, 45, 0.7, '#94A3B8', '#EF4444', '#111827', 'magnet', 'magneton', 30],
  [82, 'magneton', 'Magneton', 'Elétrico', null, 50, 60, 95, 70, 0.42, '#64748B', '#3B82F6', '#111827', 'magnet'],
  [83, 'farfetchd', "Farfetch'd", 'Normal', 'Voador', 52, 65, 55, 60, 0.48, '#A16207', '#22C55E', '#111827', 'bird'],
  [84, 'doduo', 'Doduo', 'Normal', 'Voador', 35, 85, 45, 75, 0.68, '#A16207', '#78350F', '#111827', 'bird', 'dodrio', 31],
  [85, 'dodrio', 'Dodrio', 'Normal', 'Voador', 60, 110, 70, 100, 0.4, '#92400E', '#18181B', '#111827', 'bird'],
  [86, 'seel', 'Seel', 'Água', null, 65, 45, 55, 45, 0.68, '#F1F5F9', '#CBD5E1', '#111827', 'seal', 'dewgong', 34],
  [87, 'dewgong', 'Dewgong', 'Água', 'Gelo', 90, 70, 80, 70, 0.4, '#F8FAFC', '#BAE6FD', '#111827', 'seal'],
  [88, 'grimer', 'Grimer', 'Venenoso', null, 80, 80, 50, 25, 0.68, '#7E22CE', '#A855F7', '#FFFFFF', 'sludge', 'muk', 34],
  [89, 'muk', 'Muk', 'Venenoso', null, 105, 105, 75, 50, 0.4, '#581C87', '#9333EA', '#FFFFFF', 'sludge'],
  [90, 'shellder', 'Shellder', 'Água', null, 30, 65, 100, 40, 0.68, '#6D28D9', '#F472B6', '#FFFFFF', 'shell', 'cloyster', 28],
  [91, 'cloyster', 'Cloyster', 'Água', 'Gelo', 50, 95, 180, 70, 0.4, '#5B21B6', '#CBD5E1', '#FFFFFF', 'shell'],
  [92, 'gastly', 'Gastly', 'Fantasma', 'Venenoso', 30, 35, 30, 80, 0.66, '#312E81', '#A855F7', '#FFFFFF', 'ghost', 'haunter', 25],
  [93, 'haunter', 'Haunter', 'Fantasma', 'Venenoso', 45, 50, 45, 95, 0.46, '#4C1D95', '#C084FC', '#FFFFFF', 'ghost', 'gengar', 35],
  [94, 'gengar', 'Gengar', 'Fantasma', 'Venenoso', 60, 65, 60, 110, 0.3, '#581C87', '#DC2626', '#EF4444', 'ghost'],
  [95, 'onix', 'Onix', 'Pedra', 'Terra', 35, 45, 160, 70, 0.42, '#78716C', '#A8A29E', '#111827', 'serpent'],
  [96, 'drowzee', 'Drowzee', 'Psíquico', null, 60, 48, 45, 42, 0.66, '#FACC15', '#78350F', '#111827', 'biped', 'hypno', 26],
  [97, 'hypno', 'Hypno', 'Psíquico', null, 85, 73, 70, 67, 0.42, '#EAB308', '#FFFFFF', '#111827', 'psychic'],
  [98, 'krabby', 'Krabby', 'Água', null, 30, 105, 90, 50, 0.72, '#EF4444', '#FEF3C7', '#111827', 'crab', 'kingler', 28],
  [99, 'kingler', 'Kingler', 'Água', null, 55, 130, 115, 75, 0.42, '#DC2626', '#FDE68A', '#111827', 'crab'],
  [100, 'voltorb', 'Voltorb', 'Elétrico', null, 40, 30, 50, 100, 0.7, '#EF4444', '#FFFFFF', '#111827', 'orb', 'electrode', 30],
  [101, 'electrode', 'Electrode', 'Elétrico', null, 60, 50, 70, 140, 0.42, '#FFFFFF', '#EF4444', '#111827', 'orb'],
  [102, 'exeggcute', 'Exeggcute', 'Planta', 'Psíquico', 60, 40, 80, 40, 0.56, '#FBCFE8', '#FEF3C7', '#111827', 'egg', 'exeggutor', 28],
  [103, 'exeggutor', 'Exeggutor', 'Planta', 'Psíquico', 95, 95, 85, 55, 0.34, '#D97706', '#22C55E', '#111827', 'plant'],
  [104, 'cubone', 'Cubone', 'Terra', null, 50, 50, 95, 35, 0.66, '#A16207', '#F8FAFC', '#111827', 'biped', 'marowak', 28],
  [105, 'marowak', 'Marowak', 'Terra', null, 60, 80, 110, 45, 0.42, '#92400E', '#F8FAFC', '#111827', 'biped'],
  [106, 'hitmonlee', 'Hitmonlee', 'Lutador', null, 50, 120, 53, 87, 0.38, '#A16207', '#FEF3C7', '#111827', 'biped'],
  [107, 'hitmonchan', 'Hitmonchan', 'Lutador', null, 50, 105, 79, 76, 0.38, '#B45309', '#EF4444', '#111827', 'biped'],
  [108, 'lickitung', 'Lickitung', 'Normal', null, 90, 55, 75, 30, 0.42, '#F472B6', '#FEF08A', '#111827', 'biped'],
  [109, 'koffing', 'Koffing', 'Venenoso', null, 40, 65, 95, 35, 0.68, '#7C3AED', '#FDE047', '#FFFFFF', 'orb', 'weezing', 32],
  [110, 'weezing', 'Weezing', 'Venenoso', null, 65, 90, 120, 60, 0.42, '#6D28D9', '#FEF08A', '#FFFFFF', 'orb'],
  [111, 'rhyhorn', 'Rhyhorn', 'Terra', 'Pedra', 80, 85, 95, 25, 0.54, '#94A3B8', '#64748B', '#111827', 'golem', 'rhydon', 36],
  [112, 'rhydon', 'Rhydon', 'Terra', 'Pedra', 105, 130, 120, 40, 0.34, '#64748B', '#CBD5E1', '#DC2626', 'biped'],
  [113, 'chansey', 'Chansey', 'Normal', null, 250, 5, 5, 50, 0.3, '#F9A8D4', '#FFFFFF', '#111827', 'round_cute'],
  [114, 'tangela', 'Tangela', 'Planta', null, 65, 55, 115, 60, 0.44, '#1D4ED8', '#EF4444', '#FFFFFF', 'plant'],
  [115, 'kangaskhan', 'Kangaskhan', 'Normal', null, 105, 95, 80, 90, 0.36, '#A16207', '#FEF3C7', '#111827', 'biped'],
  [116, 'horsea', 'Horsea', 'Água', null, 30, 40, 70, 60, 0.72, '#38BDF8', '#FEF3C7', '#DC2626', 'fish', 'seadra', 32],
  [117, 'seadra', 'Seadra', 'Água', null, 55, 65, 95, 85, 0.42, '#0284C7', '#FEF08A', '#DC2626', 'fish'],
  [118, 'goldeen', 'Goldeen', 'Água', null, 45, 67, 60, 63, 0.72, '#FFFFFF', '#F97316', '#111827', 'fish', 'seaking', 33],
  [119, 'seaking', 'Seaking', 'Água', null, 80, 92, 65, 68, 0.44, '#EA580C', '#FFFFFF', '#111827', 'fish'],
  [120, 'staryu', 'Staryu', 'Água', null, 30, 45, 55, 85, 0.7, '#B45309', '#EF4444', '#FACC15', 'star', 'starmie', 28],
  [121, 'starmie', 'Starmie', 'Água', 'Psíquico', 60, 75, 85, 115, 0.4, '#7C3AED', '#EF4444', '#FACC15', 'star'],
  [122, 'mr_mime', 'Mr. Mime', 'Psíquico', null, 40, 45, 65, 90, 0.42, '#F472B6', '#3B82F6', '#111827', 'psychic'],
  [123, 'scyther', 'Scyther', 'Inseto', 'Voador', 70, 110, 80, 105, 0.38, '#22C55E', '#F8FAFC', '#111827', 'winged_bug'],
  [124, 'jynx', 'Jynx', 'Gelo', 'Psíquico', 65, 50, 35, 95, 0.4, '#DC2626', '#FACC15', '#FFFFFF', 'psychic'],
  [125, 'electabuzz', 'Electabuzz', 'Elétrico', null, 65, 83, 57, 105, 0.4, '#FACC15', '#18181B', '#DC2626', 'biped'],
  [126, 'magmar', 'Magmar', 'Fogo', null, 65, 95, 57, 93, 0.4, '#EF4444', '#FACC15', '#111827', 'biped'],
  [127, 'pinsir', 'Pinsir', 'Inseto', null, 65, 125, 100, 85, 0.38, '#A16207', '#F8FAFC', '#111827', 'biped'],
  [128, 'tauros', 'Tauros', 'Normal', null, 75, 100, 95, 110, 0.38, '#92400E', '#78350F', '#111827', 'dog'],
  [129, 'magikarp', 'Magikarp', 'Água', null, 20, 10, 55, 80, 0.85, '#F97316', '#FACC15', '#111827', 'fish', 'gyarados', 20],
  [130, 'gyarados', 'Gyarados', 'Água', 'Voador', 95, 125, 79, 81, 0.28, '#2563EB', '#FEF08A', '#DC2626', 'serpent'],
  [131, 'lapras', 'Lapras', 'Água', 'Gelo', 130, 85, 80, 60, 0.34, '#38BDF8', '#94A3B8', '#111827', 'turtle'],
  [132, 'ditto', 'Ditto', 'Normal', null, 48, 48, 48, 48, 0.46, '#C084FC', '#E9D5FF', '#111827', 'sludge'],
  [133, 'eevee', 'Eevee', 'Normal', null, 55, 55, 50, 55, 0.5, '#B45309', '#FEF3C7', '#111827', 'fox', 'vaporeon', 25],
  [134, 'vaporeon', 'Vaporeon', 'Água', null, 130, 65, 60, 65, 0.34, '#38BDF8', '#FEF3C7', '#111827', 'fox'],
  [135, 'jolteon', 'Jolteon', 'Elétrico', null, 65, 65, 60, 130, 0.34, '#FACC15', '#FFFFFF', '#111827', 'fox'],
  [136, 'flareon', 'Flareon', 'Fogo', null, 65, 130, 60, 65, 0.34, '#F97316', '#FEF08A', '#111827', 'fox'],
  [137, 'porygon', 'Porygon', 'Normal', null, 65, 60, 70, 40, 0.42, '#EC4899', '#38BDF8', '#111827', 'duck'],
  [138, 'omanyte', 'Omanyte', 'Pedra', 'Água', 35, 40, 100, 35, 0.46, '#38BDF8', '#FEF3C7', '#111827', 'shell', 'omastar', 35],
  [139, 'omastar', 'Omastar', 'Pedra', 'Água', 70, 60, 125, 55, 0.34, '#0284C7', '#FDE68A', '#111827', 'shell'],
  [140, 'kabuto', 'Kabuto', 'Pedra', 'Água', 30, 80, 90, 55, 0.46, '#92400E', '#18181B', '#EF4444', 'fossil', 'kabutops', 35],
  [141, 'kabutops', 'Kabutops', 'Pedra', 'Água', 60, 115, 105, 80, 0.34, '#78350F', '#FEF3C7', '#EF4444', 'fossil'],
  [142, 'aerodactyl', 'Aerodactyl', 'Pedra', 'Voador', 80, 105, 65, 130, 0.32, '#94A3B8', '#A855F7', '#DC2626', 'dragon'],
  [143, 'snorlax', 'Snorlax', 'Normal', null, 160, 110, 65, 30, 0.3, '#0F4C5C', '#FEF3C7', '#111827', 'round_cute'],
  [144, 'articuno', 'Articuno', 'Gelo', 'Voador', 90, 85, 100, 85, 0.22, '#38BDF8', '#E0F2FE', '#DC2626', 'legend_bird'],
  [145, 'zapdos', 'Zapdos', 'Elétrico', 'Voador', 90, 90, 85, 100, 0.22, '#FACC15', '#18181B', '#111827', 'legend_bird'],
  [146, 'moltres', 'Moltres', 'Fogo', 'Voador', 90, 100, 90, 90, 0.22, '#F97316', '#FEF08A', '#111827', 'legend_bird'],
  [147, 'dratini', 'Dratini', 'Dragão', null, 41, 64, 45, 50, 0.44, '#60A5FA', '#FFFFFF', '#111827', 'serpent', 'dragonair', 30],
  [148, 'dragonair', 'Dragonair', 'Dragão', null, 61, 84, 65, 70, 0.34, '#3B82F6', '#38BDF8', '#111827', 'serpent', 'dragonite', 42],
  [149, 'dragonite', 'Dragonite', 'Dragão', 'Voador', 91, 134, 95, 80, 0.24, '#F59E0B', '#0D9488', '#111827', 'dragon'],
  [150, 'mewtwo', 'Mewtwo', 'Psíquico', null, 106, 110, 90, 130, 0.18, '#E2E8F0', '#9333EA', '#7E22CE', 'mew'],
  [151, 'mew', 'Mew', 'Psíquico', null, 100, 100, 100, 100, 0.2, '#F9A8D4', '#FBCFE8', '#38BDF8', 'mew'],
];

export const KANTO_151: MonsterSpecies[] = KANTO_RAW.map(
  ([
    dexNumber,
    id,
    name,
    type,
    secondaryType,
    baseHp,
    baseAtk,
    baseDef,
    baseSpd,
    catchRate,
    primaryColor,
    secondaryColor,
    eyeColor,
    silhouette,
    evolvesTo,
    evolveLevel,
  ]) => {
    const statSum = baseHp + baseAtk + baseDef + baseSpd;
    const tier = statSum >= 290 ? 2 : 1;
    return {
      id,
      dexNumber,
      name,
      type,
      secondaryType: secondaryType || undefined,
      baseHp,
      baseAtk,
      baseDef,
      baseSpd,
      catchRate,
      primaryColor,
      secondaryColor,
      eyeColor,
      silhouette,
      evolvesTo,
      evolveLevel,
      moves: buildMovesFor(type, secondaryType || undefined, tier),
    };
  }
);
