// Catálogo oficial do Arkanyamon TCG (6 essências fundamentais, 8 suportes, 8 pastas de franquias e 182 cartas canônicas).
// Adaptado para Tugu'ra O-Dirã: ZERO pontuação e ZERO níveis/requisitos de desbloqueio.

import type {
  ArkAbilityEffect,
  ArkAbilityType,
  ArkCard,
  ArkEssenceCost,
  ArkEssenceId,
  ArkFranchiseId,
  ArkSupportId,
  ArkTcgRarity,
} from '../types/vault';
import { FRANCHISE_OFFICIAL_SPECS } from './arkanyamonFranchises';

export const ARK_MAX_DECK = 6;
export const ARK_MAX_ESSENCES = 6;
export const ARK_MAX_ATTACK_COST = 8;

export const ARK_CARD_BACK_IMG = '/arkanyamon/img/Costas.png';
export const ARK_TITLE_LOGO_IMG = '/arkanyamon/img/artes/titulo.png';
export const ARK_GALAXY_BG_IMG = '/arkanyamon/img/artes/galaxia.png';

export interface ArkEssenceDef {
  id: ArkEssenceId;
  nome: string;
  sigla: string;
  elemento: string;
  cor: string;
  corFundo: string;
  img: string;
  icone: string;
}

export const ARK_ESSENCES: ArkEssenceDef[] = [
  {
    id: 'artifize',
    nome: 'Artífize',
    sigla: 'ART',
    elemento: 'Vida',
    cor: '#34d399',
    corFundo: '#064e3b',
    img: '',
    icone: '',
  },
  {
    id: 'silicia',
    nome: 'Silícia',
    sigla: 'SIL',
    elemento: 'Morte',
    cor: '#a78bfa',
    corFundo: '#3b0764',
    img: '',
    icone: '',
  },
  {
    id: 'fervor',
    nome: 'Fervor',
    sigla: 'FER',
    elemento: 'Emoção',
    cor: '#fb7185',
    corFundo: '#881337',
    img: '',
    icone: '',
  },
  {
    id: 'vetor',
    nome: 'Vetor',
    sigla: 'VET',
    elemento: 'Razão',
    cor: '#38bdf8',
    corFundo: '#0c4a6e',
    img: '',
    icone: '',
  },
  {
    id: 'distincao',
    nome: 'Distinção',
    sigla: 'DIS',
    elemento: 'Regras',
    cor: '#fbbf24',
    corFundo: '#78350f',
    img: '',
    icone: '',
  },
  {
    id: 'transicao',
    nome: 'Transição',
    sigla: 'TRA',
    elemento: 'Mudança',
    cor: '#fb923c',
    corFundo: '#7c2d12',
    img: '',
    icone: '',
  },
];

export const ARK_ESSENCE_COMBINATIONS: Array<{
  pair: [ArkEssenceId, ArkEssenceId];
  label: string;
  description: string;
}> = [
  {
    pair: ['artifize', 'silicia'],
    label: 'Ciclo da Vida',
    description: 'Artífize (Vida) + Silícia (Morte)',
  },
  {
    pair: ['fervor', 'vetor'],
    label: 'Consciência e Arte',
    description: 'Fervor (Emoção) + Vetor (Razão)',
  },
  {
    pair: ['distincao', 'transicao'],
    label: 'Ciências / História',
    description: 'Distinção (Regras) + Transição (Mudança)',
  },
];

export const ARK_ESSENCE_MAP: Record<ArkEssenceId, ArkEssenceDef> = Object.fromEntries(
  ARK_ESSENCES.map((e) => [e.id, e])
) as Record<ArkEssenceId, ArkEssenceDef>;

export const ARK_DEFAULT_ESSENCES: ArkEssenceId[] = [
  'artifize',
  'silicia',
  'fervor',
  'vetor',
  'distincao',
  'transicao',
];

export function migrateLegacyEssenceId(raw: string | null | undefined): ArkEssenceId {
  switch (raw) {
    case 'artifize':
    case 'denix':
      return 'artifize';
    case 'silicia':
    case 'amora':
    case 'trevor':
      return 'silicia';
    case 'fervor':
    case 'horus':
    case 'gris':
      return 'fervor';
    case 'vetor':
    case 'milo':
    case 'iris':
      return 'vetor';
    case 'distincao':
    case 'gg':
      return 'distincao';
    case 'transicao':
    case 'tucupi':
      return 'transicao';
    default:
      return 'distincao';
  }
}

export function normalizeEssenceCost(cost: ArkEssenceCost[] | undefined): ArkEssenceCost[] {
  if (!Array.isArray(cost) || cost.length === 0) return [];
  const merged = new Map<ArkEssenceId, number>();
  for (const item of cost) {
    const id = migrateLegacyEssenceId(item.tipo);
    const qtd = Math.max(0, Math.trunc(Number(item.qtd) || 0));
    if (qtd > 0) merged.set(id, (merged.get(id) || 0) + qtd);
  }
  return Array.from(merged.entries()).map(([tipo, qtd]) => ({ tipo, qtd }));
}

export interface ArkFranchiseDef {
  id: ArkFranchiseId;
  nome: string;
  sigla: string;
  cor: string;
}

export const ARK_FRANCHISES: ArkFranchiseDef[] = [
  { id: 'arkanis', nome: 'Arkanis', sigla: 'Arkanis', cor: '#e879f9' },
  { id: 'pokemon', nome: 'Pokémon', sigla: 'Pokémon', cor: '#facc15' },
  { id: 'fnaf', nome: "Five Nights at Freddy's", sigla: 'FNaF', cor: '#fb923c' },
  { id: 'steven_universo', nome: 'Steven Universo', sigla: 'Steven Univ.', cor: '#f472b6' },
  { id: 'my_little_pony', nome: 'My Little Pony', sigla: 'MLP', cor: '#c084fc' },
  { id: 'ordem_paranormal', nome: 'Ordem Paranormal', sigla: 'Ordem', cor: '#f87171' },
  { id: 'miraculous', nome: 'Miraculous Ladybug', sigla: 'Miraculous', cor: '#fb7185' },
  { id: 'customizadas', nome: 'Customizadas', sigla: 'Custom', cor: '#38bdf8' },
];

export const ARK_FRANCHISE_MAP: Record<ArkFranchiseId, ArkFranchiseDef> = Object.fromEntries(
  ARK_FRANCHISES.map((f) => [f.id, f])
) as Record<ArkFranchiseId, ArkFranchiseDef>;

export interface ArkSupportDef {
  id: ArkSupportId;
  nome: string;
  img: string;
  som: string;
  aura: 'essys' | 'medo' | 'hannya' | 'hugo' | 'monah';
  desc: string;
}

export const ARK_SUPPORTS: Record<ArkSupportId, ArkSupportDef> = {
  leo: {
    id: 'leo',
    nome: 'Leonardo',
    img: '/arkanyamon/img/suportes/leo.png',
    som: '/arkanyamon/sons/leo.mp3',
    aura: 'essys',
    desc: 'Rouba 30 HP do oponente (não abate se HP ≤ 30).',
  },
  MEDO: {
    id: 'MEDO',
    nome: 'MEDO',
    img: '/arkanyamon/img/suportes/MEDO.png',
    som: '/arkanyamon/sons/MEDO.mp3',
    aura: 'medo',
    desc: 'Ganha +40 HP e descarta até 4 itens da mão.',
  },
  ruth: {
    id: 'ruth',
    nome: 'Ruth',
    img: '/arkanyamon/img/suportes/ruth.png',
    som: '/arkanyamon/sons/ruth.mp3',
    aura: 'hannya',
    desc: 'Compra +4 itens aleatórios.',
  },
  hugo: {
    id: 'hugo',
    nome: 'Hugo',
    img: '/arkanyamon/img/suportes/hugo.png',
    som: '/arkanyamon/sons/hugo.mp3',
    aura: 'hugo',
    desc: 'Copia o ATK 1 e ATK 2 atuais do oponente.',
  },
  monah: {
    id: 'monah',
    nome: 'Monah',
    img: '/arkanyamon/img/suportes/monah.png',
    som: '/arkanyamon/sons/monah.mp3',
    aura: 'monah',
    desc: 'Ganha +30% do HP atual do oponente.',
  },
  hannya: {
    id: 'hannya',
    nome: 'Hannya',
    img: '/arkanyamon/img/suportes/hannya.png',
    som: '/arkanyamon/sons/hannya.mp3',
    aura: 'hannya',
    desc: 'Aumenta em +30 o ATK 1 e ATK 2.',
  },
  clara: {
    id: 'clara',
    nome: 'Clara',
    img: '/arkanyamon/img/suportes/clara.png',
    som: '/arkanyamon/sons/clara.mp3',
    aura: 'hannya',
    desc: 'Causa dano direto igual a ATK 1 + ATK 2.',
  },
  araldo: {
    id: 'araldo',
    nome: 'Araldo',
    img: '/arkanyamon/img/suportes/araldo.png',
    som: '/arkanyamon/sons/araldo.mp3',
    aura: 'essys',
    desc: 'Divide HP, ATK 1 e ATK 2 do oponente por 2.',
  },
};

export const ARK_SUPPORT_IDS: ArkSupportId[] = Object.keys(ARK_SUPPORTS) as ArkSupportId[];

export const ARK_SOUNDS = {
  carta: '/arkanyamon/sons/carta.mp3',
  deck: '/arkanyamon/sons/deck.mp3',
  entrar: '/arkanyamon/sons/entrar.mp3',
  erro: '/arkanyamon/sons/erro.mp3',
  dano: '/arkanyamon/sons/dano.mp3',
  vitoria: '/arkanyamon/sons/arkanya.mp3',
  morte: '/arkanyamon/sons/arkanyaMorte.mp3',
} as const;

export const ARK_ABILITY_TYPE_LABELS: Record<ArkAbilityType, string> = {
  ativa: 'Ativa',
  passiva: 'Passiva (auto)',
  ofensiva: 'Ofensiva (+1 ao atacar)',
  defensiva: 'Defensiva (+1 ao sofrer dano)',
};

export const ARK_ABILITY_TYPE_SHORT: Record<ArkAbilityType, string> = {
  ativa: 'Ativa',
  passiva: 'Passiva',
  ofensiva: 'Ofensiva',
  defensiva: 'Defensiva',
};

export const ARK_ABILITY_EFFECT_LABELS: Record<ArkAbilityEffect, string> = {
  cura: 'Cura',
  dano: 'Dano direto',
  escudo: 'Escudo',
  bonus_atk: 'Bônus de ATK',
  drenar: 'Drenar HP',
  comprar: 'Comprar itens',
  enfraquecer: 'Enfraquecer ATK',
  essencia: 'Ativar essências',
};

export const ARK_TRAY_DEFAULT = '#3a0842';
export const ARK_TRAY_COLORS = [
  { nome: 'Vinho original', hex: '#3a0842' },
  { nome: 'Rubi', hex: '#5c0c24' },
  { nome: 'Abissal', hex: '#0d314d' },
  { nome: 'Esmeralda', hex: '#0f3d2e' },
  { nome: 'Âmbar', hex: '#4f330a' },
  { nome: 'Obsidiana', hex: '#262335' },
] as const;

export const ARK_ARENA_COLORS = [
  { nome: 'Arkanya original', hex: '#4a042e' },
  { nome: 'Rubranya', hex: '#5e0b1f' },
  { nome: 'Índigo', hex: '#1e1b4b' },
  { nome: 'Oceano', hex: '#0c3547' },
  { nome: 'Floresta', hex: '#123b2c' },
  { nome: 'Grafite', hex: '#272736' },
] as const;

export interface OfficialSpecialistSpec {
  codigo: string;
  nome: string;
  franchise?: ArkFranchiseId;
  raridade: ArkTcgRarity;
  hp: number;
  atk1: number;
  atk2: number;
  nomeAtk1: string;
  nomeAtk2: string;
  custo1: ArkEssenceCost[];
  custo2: ArkEssenceCost[];
  corHp: string;
  habNome: string;
  habTipo: ArkAbilityType;
  habCargaMax: number;
  habEfeito: ArkAbilityEffect;
  habValor: number;
  habDesc: string;
  img: string;
  som: string;
  lore?: string;
}

// 27 Especialistas oficiais de Arkanis (migrados para as 6 essências fundamentais)
export const OFFICIAL_ARKANIS_SPECS: OfficialSpecialistSpec[] = [
  {
    codigo: 'bagi',
    nome: 'Bagi',
    franchise: 'arkanis',
    raridade: 'ENTIDADE',
    hp: 200,
    atk1: 130,
    atk2: 45,
    nomeAtk1: 'Obstinada Original',
    nomeAtk2: 'FERVOR',
    custo1: [{ tipo: 'silicia', qtd: 1 }, { tipo: 'artifize', qtd: 1 }, { tipo: 'fervor', qtd: 3 }],
    custo2: [{ tipo: 'fervor', qtd: 2 }],
    corHp: '#ff4d6d',
    habNome: 'Pulso Obstinado',
    habTipo: 'ofensiva',
    habCargaMax: 3,
    habEfeito: 'bonus_atk',
    habValor: 25,
    habDesc: 'Concede +25 de ATK nos golpes.',
    img: '/arkanyamon/img/cartas/Bagi.webp',
    som: '/arkanyamon/sons/bagi.mp3',
  },
  {
    codigo: 'beamom',
    nome: 'Beamom',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 150,
    atk1: 120,
    atk2: 25,
    nomeAtk1: 'Arkerum',
    nomeAtk2: 'DOR',
    custo1: [{ tipo: 'vetor', qtd: 2 }, { tipo: 'fervor', qtd: 3 }],
    custo2: [{ tipo: 'vetor', qtd: 1 }],
    corHp: '#ffccd5',
    habNome: 'Eco de Arkerum',
    habTipo: 'ofensiva',
    habCargaMax: 3,
    habEfeito: 'dano',
    habValor: 30,
    habDesc: 'Causa 30 de dano direto no oponente.',
    img: '/arkanyamon/img/cartas/Beamom.webp',
    som: '/arkanyamon/sons/bea.mp3',
  },
  {
    codigo: 'beatriz',
    nome: 'Beatriz',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 130,
    atk1: 40,
    atk2: 65,
    nomeAtk1: 'Fofoca',
    nomeAtk2: 'Princesa do Mestre',
    custo1: [{ tipo: 'vetor', qtd: 1 }, { tipo: 'fervor', qtd: 1 }],
    custo2: [{ tipo: 'vetor', qtd: 3 }],
    corHp: '#ffffff',
    habNome: 'Rumor Ácido',
    habTipo: 'ativa',
    habCargaMax: 3,
    habEfeito: 'enfraquecer',
    habValor: 20,
    habDesc: 'Reduz em 20 o ATK do oponente.',
    img: '/arkanyamon/img/cartas/Beatriz.webp',
    som: '/arkanyamon/sons/beatriz.mp3',
  },
  {
    codigo: 'celinett',
    nome: 'Celinett',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 130,
    atk1: 40,
    atk2: 65,
    nomeAtk1: 'Cobra',
    nomeAtk2: 'Arco de Tudo',
    custo1: [{ tipo: 'artifize', qtd: 1 }, { tipo: 'vetor', qtd: 1 }],
    custo2: [{ tipo: 'artifize', qtd: 1 }, { tipo: 'vetor', qtd: 2 }],
    corHp: '#fff8e7',
    habNome: 'Escama Protetora',
    habTipo: 'defensiva',
    habCargaMax: 3,
    habEfeito: 'escudo',
    habValor: 35,
    habDesc: 'Cria escudo que absorve 35 de dano.',
    img: '/arkanyamon/img/cartas/Celinett.webp',
    som: '/arkanyamon/sons/celine.mp3',
  },
  {
    codigo: 'choke',
    nome: 'Choke',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 150,
    atk1: 60,
    atk2: 105,
    nomeAtk1: 'Ervas "Medicinais"',
    nomeAtk2: 'Força da Natureza',
    custo1: [{ tipo: 'transicao', qtd: 1 }, { tipo: 'fervor', qtd: 1 }, { tipo: 'artifize', qtd: 1 }],
    custo2: [{ tipo: 'artifize', qtd: 2 }, { tipo: 'transicao', qtd: 2 }],
    corHp: '#d8f3dc',
    habNome: 'Chá Revigorante',
    habTipo: 'passiva',
    habCargaMax: 3,
    habEfeito: 'cura',
    habValor: 25,
    habDesc: 'Recupera 25 HP automaticamente.',
    img: '/arkanyamon/img/cartas/Choke.webp',
    som: '/arkanyamon/sons/choke.mp3',
  },
  {
    codigo: 'dante',
    nome: 'Dante',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 160,
    atk1: 180,
    atk2: 30,
    nomeAtk1: 'Teia-Total',
    nomeAtk2: 'Nulo',
    custo1: [
      { tipo: 'artifize', qtd: 1 },
      { tipo: 'silicia', qtd: 1 },
      { tipo: 'fervor', qtd: 1 },
      { tipo: 'vetor', qtd: 1 },
      { tipo: 'distincao', qtd: 1 },
      { tipo: 'transicao', qtd: 1 },
    ],
    custo2: [{ tipo: 'silicia', qtd: 1 }],
    corHp: '#f3d4ff',
    habNome: 'Fios do Vazio',
    habTipo: 'passiva',
    habCargaMax: 4,
    habEfeito: 'essencia',
    habValor: 2,
    habDesc: 'Ativa +2 essências automaticamente.',
    img: '/arkanyamon/img/cartas/Dante.webp',
    som: '/arkanyamon/sons/Dante.mp3',
  },
  {
    codigo: 'eva',
    nome: 'Eva',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 140,
    atk1: 40,
    atk2: 80,
    nomeAtk1: '"Alexa, atacar"',
    nomeAtk2: 'Máquina',
    custo1: [{ tipo: 'vetor', qtd: 2 }],
    custo2: [{ tipo: 'vetor', qtd: 3 }, { tipo: 'distincao', qtd: 1 }],
    corHp: '#a8f0ff',
    habNome: 'Sobrecarga',
    habTipo: 'ativa',
    habCargaMax: 3,
    habEfeito: 'comprar',
    habValor: 3,
    habDesc: 'Compra +3 itens aleatórios para a mão.',
    img: '/arkanyamon/img/cartas/Eva.webp',
    som: '/arkanyamon/sons/Eva.mp3',
  },
  {
    codigo: 'funb4b3',
    nome: 'FunB4B3',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 160,
    atk1: 160,
    atk2: 45,
    nomeAtk1: 'C.I.R.C.E',
    nomeAtk2: 'Essys',
    custo1: [{ tipo: 'silicia', qtd: 3 }, { tipo: 'transicao', qtd: 3 }],
    custo2: [{ tipo: 'transicao', qtd: 2 }],
    corHp: '#fff3b0',
    habNome: 'Código C.I.R.C.E',
    habTipo: 'ofensiva',
    habCargaMax: 4,
    habEfeito: 'dano',
    habValor: 45,
    habDesc: 'Dispara 45 de dano direto no oponente.',
    img: '/arkanyamon/img/cartas/FunB4B3.webp',
    som: '/arkanyamon/sons/fun.mp3',
  },
  {
    codigo: 'fusrobya',
    nome: 'FusroBya',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 135,
    atk1: 45,
    atk2: 65,
    nomeAtk1: 'Meu Romance Químico',
    nomeAtk2: 'Obstinada de sangue',
    custo1: [{ tipo: 'fervor', qtd: 2 }],
    custo2: [{ tipo: 'fervor', qtd: 1 }, { tipo: 'silicia', qtd: 2 }],
    corHp: '#ffe5ec',
    habNome: 'Sede Carmesim',
    habTipo: 'ofensiva',
    habCargaMax: 3,
    habEfeito: 'drenar',
    habValor: 25,
    habDesc: 'Drena 25 HP do oponente para si.',
    img: '/arkanyamon/img/cartas/FusroBya.webp',
    som: '/arkanyamon/sons/bya.mp3',
  },
  {
    codigo: 'gabepeixe',
    nome: 'Gabepeixe',
    franchise: 'arkanis',
    raridade: 'ENTIDADE',
    hp: 195,
    atk1: 115,
    atk2: 30,
    nomeAtk1: 'Mestre Obstinado',
    nomeAtk2: '4k',
    custo1: [{ tipo: 'artifize', qtd: 2 }, { tipo: 'fervor', qtd: 3 }],
    custo2: [{ tipo: 'artifize', qtd: 1 }],
    corHp: '#ffffff',
    habNome: 'Aura do Mestre',
    habTipo: 'defensiva',
    habCargaMax: 3,
    habEfeito: 'escudo',
    habValor: 45,
    habDesc: 'Cria escudo que absorve 45 de dano.',
    img: '/arkanyamon/img/cartas/Gabepeixe.webp',
    som: '/arkanyamon/sons/gabe.mp3',
  },
  {
    codigo: 'guaxinim',
    nome: 'Guaxinim',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 145,
    atk1: 60,
    atk2: 70,
    nomeAtk1: 'Lupus',
    nomeAtk2: 'Barganha',
    custo1: [{ tipo: 'silicia', qtd: 1 }, { tipo: 'fervor', qtd: 2 }],
    custo2: [{ tipo: 'silicia', qtd: 3 }],
    corHp: '#f3d4ff',
    habNome: 'Barganha Sombria',
    habTipo: 'ativa',
    habCargaMax: 3,
    habEfeito: 'comprar',
    habValor: 2,
    habDesc: 'Compra +2 itens aleatórios.',
    img: '/arkanyamon/img/cartas/Guaxinim.webp',
    som: '/arkanyamon/sons/guaxi.mp3',
  },
  {
    codigo: 'himaru',
    nome: 'Himaru',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 140,
    atk1: 40,
    atk2: 80,
    nomeAtk1: 'Empreendimento',
    nomeAtk2: 'Samir',
    custo1: [{ tipo: 'vetor', qtd: 1 }, { tipo: 'distincao', qtd: 1 }],
    custo2: [{ tipo: 'vetor', qtd: 2 }, { tipo: 'distincao', qtd: 2 }],
    corHp: '#ffd6f8',
    habNome: 'Lucro de Essys',
    habTipo: 'passiva',
    habCargaMax: 3,
    habEfeito: 'essencia',
    habValor: 1,
    habDesc: 'Ativa +1 essência automaticamente.',
    img: '/arkanyamon/img/cartas/Himaru.webp',
    som: '/arkanyamon/sons/himaru.mp3',
  },
  {
    codigo: 'jinki',
    nome: 'Jinki',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 140,
    atk1: 60,
    atk2: 65,
    nomeAtk1: 'Esqueça-me',
    nomeAtk2: 'Lembre-me',
    custo1: [{ tipo: 'silicia', qtd: 1 }, { tipo: 'distincao', qtd: 2 }],
    custo2: [{ tipo: 'silicia', qtd: 2 }, { tipo: 'distincao', qtd: 1 }],
    corHp: '#e9d5ff',
    habNome: 'Memória Turva',
    habTipo: 'defensiva',
    habCargaMax: 3,
    habEfeito: 'enfraquecer',
    habValor: 20,
    habDesc: 'Reduz em 20 o ATK do oponente.',
    img: '/arkanyamon/img/cartas/Jinki.webp',
    som: '/arkanyamon/sons/Jinki.mp3',
  },
  {
    codigo: 'luiz',
    nome: 'Luiz',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 135,
    atk1: 40,
    atk2: 80,
    nomeAtk1: 'Careca',
    nomeAtk2: 'Pastel',
    custo1: [{ tipo: 'vetor', qtd: 2 }],
    custo2: [{ tipo: 'vetor', qtd: 2 }, { tipo: 'artifize', qtd: 1 }],
    corHp: '#ffffff',
    habNome: 'Pastel Quentinho',
    habTipo: 'ativa',
    habCargaMax: 2,
    habEfeito: 'cura',
    habValor: 30,
    habDesc: 'Recupera 30 HP do especialista.',
    img: '/arkanyamon/img/cartas/Luiz.webp',
    som: '/arkanyamon/sons/luis.mp3',
  },
  {
    codigo: 'malena',
    nome: 'Malena',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 165,
    atk1: 45,
    atk2: 145,
    nomeAtk1: 'Única',
    nomeAtk2: 'Prólogo',
    custo1: [{ tipo: 'distincao', qtd: 2 }],
    custo2: [{ tipo: 'fervor', qtd: 2 }, { tipo: 'vetor', qtd: 1 }, { tipo: 'distincao', qtd: 2 }, { tipo: 'silicia', qtd: 1 }],
    corHp: '#ffffff',
    habNome: 'Primeiro Capítulo',
    habTipo: 'passiva',
    habCargaMax: 3,
    habEfeito: 'bonus_atk',
    habValor: 20,
    habDesc: 'Aumenta +20 de ATK automaticamente.',
    img: '/arkanyamon/img/cartas/Malena.webp',
    som: '/arkanyamon/sons/malena.mp3',
  },
  {
    codigo: 'matt',
    nome: 'Matt',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 135,
    atk1: 65,
    atk2: 40,
    nomeAtk1: 'Imaginário',
    nomeAtk2: 'Gabe...',
    custo1: [{ tipo: 'silicia', qtd: 3 }],
    custo2: [{ tipo: 'silicia', qtd: 1 }, { tipo: 'artifize', qtd: 1 }],
    corHp: '#e9d5ff',
    habNome: 'Amigo Imaginário',
    habTipo: 'defensiva',
    habCargaMax: 2,
    habEfeito: 'escudo',
    habValor: 30,
    habDesc: 'Cria escudo que absorve 30 de dano.',
    img: '/arkanyamon/img/cartas/Matt.webp',
    som: '/arkanyamon/sons/matt.mp3',
  },
  {
    codigo: 'meiaum',
    nome: 'MeiaUm',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 150,
    atk1: 75,
    atk2: 0,
    nomeAtk1: 'Bailão do 61',
    nomeAtk2: '',
    custo1: [{ tipo: 'distincao', qtd: 1 }, { tipo: 'vetor', qtd: 2 }],
    custo2: [],
    corHp: '#ffffff',
    habNome: 'Batida do 61',
    habTipo: 'ativa',
    habCargaMax: 2,
    habEfeito: 'bonus_atk',
    habValor: 25,
    habDesc: 'Concede +25 de ATK nos golpes.',
    img: '/arkanyamon/img/cartas/MeiaUm.webp',
    som: '/arkanyamon/sons/meiaum.mp3',
  },
  {
    codigo: 'miireis',
    nome: 'MiiReis',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 145,
    atk1: 60,
    atk2: 85,
    nomeAtk1: 'Covarde',
    nomeAtk2: 'Eu te amo, GG',
    custo1: [{ tipo: 'distincao', qtd: 1 }, { tipo: 'vetor', qtd: 2 }],
    custo2: [{ tipo: 'distincao', qtd: 2 }, { tipo: 'vetor', qtd: 2 }],
    corHp: '#f3d4ff',
    habNome: 'Laço Fiel',
    habTipo: 'defensiva',
    habCargaMax: 3,
    habEfeito: 'cura',
    habValor: 35,
    habDesc: 'Recupera 35 HP do especialista.',
    img: '/arkanyamon/img/cartas/MiiReis.webp',
    som: '/arkanyamon/sons/mii.mp3',
  },
  {
    codigo: 'moonkase',
    nome: 'Moonkase',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 165,
    atk1: 125,
    atk2: 45,
    nomeAtk1: 'Lohikäärme',
    nomeAtk2: 'Equilíbrio',
    custo1: [{ tipo: 'silicia', qtd: 3 }, { tipo: 'fervor', qtd: 2 }],
    custo2: [{ tipo: 'silicia', qtd: 2 }],
    corHp: '#f3d4ff',
    habNome: 'Sopro Dracônico',
    habTipo: 'ofensiva',
    habCargaMax: 3,
    habEfeito: 'dano',
    habValor: 35,
    habDesc: 'Causa 35 de dano direto.',
    img: '/arkanyamon/img/cartas/Moonkase.webp',
    som: '/arkanyamon/sons/moon.mp3',
  },
  {
    codigo: 'nicklink',
    nome: 'NickLink',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 160,
    atk1: 125,
    atk2: 45,
    nomeAtk1: 'Veja',
    nomeAtk2: 'Morra',
    custo1: [{ tipo: 'vetor', qtd: 2 }, { tipo: 'fervor', qtd: 2 }, { tipo: 'silicia', qtd: 1 }],
    custo2: [{ tipo: 'fervor', qtd: 1 }, { tipo: 'silicia', qtd: 1 }],
    corHp: '#ffccd5',
    habNome: 'Olhar Letal',
    habTipo: 'ofensiva',
    habCargaMax: 3,
    habEfeito: 'drenar',
    habValor: 30,
    habDesc: 'Drena 30 HP do oponente.',
    img: '/arkanyamon/img/cartas/NickLink.webp',
    som: '/arkanyamon/sons/nick.mp3',
  },
  {
    codigo: 'nofaxu',
    nome: 'Nofaxu',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 140,
    atk1: 40,
    atk2: 80,
    nomeAtk1: 'Tecnologia',
    nomeAtk2: 'Refinar Essys',
    custo1: [{ tipo: 'transicao', qtd: 1 }, { tipo: 'distincao', qtd: 1 }],
    custo2: [{ tipo: 'transicao', qtd: 2 }, { tipo: 'distincao', qtd: 2 }],
    corHp: '#fff3b0',
    habNome: 'Refino Rápido',
    habTipo: 'ativa',
    habCargaMax: 2,
    habEfeito: 'essencia',
    habValor: 1,
    habDesc: 'Ativa +1 essência na bandeja.',
    img: '/arkanyamon/img/cartas/Nofaxu.webp',
    som: '/arkanyamon/sons/nono.mp3',
  },
  {
    codigo: 'nogal',
    nome: 'Nogal',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 140,
    atk1: 85,
    atk2: 40,
    nomeAtk1: 'Essys em Arkanya',
    nomeAtk2: 'Ciência',
    custo1: [{ tipo: 'silicia', qtd: 2 }, { tipo: 'vetor', qtd: 2 }],
    custo2: [{ tipo: 'vetor', qtd: 2 }],
    corHp: '#f3d4ff',
    habNome: 'Fórmula Viva',
    habTipo: 'passiva',
    habCargaMax: 3,
    habEfeito: 'cura',
    habValor: 20,
    habDesc: 'Recupera 20 HP automaticamente.',
    img: '/arkanyamon/img/cartas/Nogal.webp',
    som: '/arkanyamon/sons/nogal.mp3',
  },
  {
    codigo: 'pac',
    nome: 'Pac',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 145,
    atk1: 85,
    atk2: 40,
    nomeAtk1: 'Leo',
    nomeAtk2: 'Molho de Mamãe!',
    custo1: [{ tipo: 'vetor', qtd: 3 }, { tipo: 'transicao', qtd: 1 }],
    custo2: [{ tipo: 'artifize', qtd: 1 }, { tipo: 'transicao', qtd: 1 }],
    corHp: '#ffd166',
    habNome: 'Tempero Secreto',
    habTipo: 'ativa',
    habCargaMax: 3,
    habEfeito: 'bonus_atk',
    habValor: 20,
    habDesc: 'Concede +20 de ATK nos golpes.',
    img: '/arkanyamon/img/cartas/Pac.webp',
    som: '/arkanyamon/sons/pac.mp3',
  },
  {
    codigo: 'quel',
    nome: 'Quel',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 155,
    atk1: 85,
    atk2: 45,
    nomeAtk1: 'Mestre Obstinada',
    nomeAtk2: 'ChronoCosmos',
    custo1: [{ tipo: 'artifize', qtd: 3 }, { tipo: 'fervor', qtd: 1 }],
    custo2: [{ tipo: 'fervor', qtd: 2 }],
    corHp: '#ffe599',
    habNome: 'Dobra Temporal',
    habTipo: 'defensiva',
    habCargaMax: 3,
    habEfeito: 'escudo',
    habValor: 35,
    habDesc: 'Cria escudo que absorve 35 de dano.',
    img: '/arkanyamon/img/cartas/Quel.webp',
    som: '/arkanyamon/sons/quel.mp3',
  },
  {
    codigo: 'serra',
    nome: 'Serra',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 145,
    atk1: 90,
    atk2: 40,
    nomeAtk1: 'Feyhara',
    nomeAtk2: 'Chama da Fenix',
    custo1: [{ tipo: 'fervor', qtd: 3 }, { tipo: 'vetor', qtd: 1 }],
    custo2: [{ tipo: 'fervor', qtd: 2 }],
    corHp: '#ffe5ec',
    habNome: 'Cinzas da Fênix',
    habTipo: 'passiva',
    habCargaMax: 3,
    habEfeito: 'cura',
    habValor: 25,
    habDesc: 'Recupera 25 HP automaticamente.',
    img: '/arkanyamon/img/cartas/Serra.webp',
    som: '/arkanyamon/sons/serra.mp3',
  },
  {
    codigo: 'sodtz',
    nome: 'Sodtz',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 145,
    atk1: 85,
    atk2: 40,
    nomeAtk1: 'União',
    nomeAtk2: 'Experimento',
    custo1: [{ tipo: 'transicao', qtd: 2 }, { tipo: 'fervor', qtd: 2 }],
    custo2: [{ tipo: 'transicao', qtd: 1 }, { tipo: 'vetor', qtd: 1 }],
    corHp: '#fff3b0',
    habNome: 'Catalisador',
    habTipo: 'ofensiva',
    habCargaMax: 3,
    habEfeito: 'dano',
    habValor: 25,
    habDesc: 'Causa 25 de dano direto.',
    img: '/arkanyamon/img/cartas/Sodtz.webp',
    som: '/arkanyamon/sons/Sodtz.mp3',
  },
  {
    codigo: 'yas',
    nome: 'Yas',
    franchise: 'arkanis',
    raridade: 'BASICO',
    hp: 130,
    atk1: 40,
    atk2: 65,
    nomeAtk1: 'Repetição',
    nomeAtk2: 'A ficha cai',
    custo1: [{ tipo: 'vetor', qtd: 1 }, { tipo: 'silicia', qtd: 1 }],
    custo2: [{ tipo: 'vetor', qtd: 2 }, { tipo: 'silicia', qtd: 1 }],
    corHp: '#ffd6f8',
    habNome: 'Déjà Vu',
    habTipo: 'ativa',
    habCargaMax: 2,
    habEfeito: 'comprar',
    habValor: 2,
    habDesc: 'Compra +2 itens aleatórios.',
    img: '/arkanyamon/img/cartas/Yas.webp',
    som: '/arkanyamon/sons/Yas.mp3',
  },
];

// Todos os 182 especialistas oficiais (27 Arkanis + 155 de franquias canônicas)
export const OFFICIAL_ARK_SPECIALISTS: OfficialSpecialistSpec[] = [
  ...OFFICIAL_ARKANIS_SPECS,
  ...FRANCHISE_OFFICIAL_SPECS,
];

export function resolveCardFranchise(card: ArkCard): ArkFranchiseId {
  if (card.franchise && ARK_FRANCHISE_MAP[card.franchise]) return card.franchise;
  if (card.customizada || card.tcgRarity === 'CUSTOM') return 'customizadas';
  const code = (card.tcgCode || card.id || '').toLowerCase();
  if (code.includes('pk_')) return 'pokemon';
  if (code.includes('fn_')) return 'fnaf';
  if (code.includes('su_')) return 'steven_universo';
  if (code.includes('mlp_')) return 'my_little_pony';
  if (code.includes('op_')) return 'ordem_paranormal';
  if (code.includes('mlb_')) return 'miraculous';
  return 'arkanis';
}

export function officialSpecialistToArkCard(spec: OfficialSpecialistSpec, nowIso?: string): ArkCard {
  const now = nowIso || new Date().toISOString();
  const franchise: ArkFranchiseId = spec.franchise || 'arkanis';
  const franchiseDef = ARK_FRANCHISE_MAP[franchise];
  const primaryEss = migrateLegacyEssenceId(spec.custo1[0]?.tipo);
  const essDef = ARK_ESSENCE_MAP[primaryEss];
  return {
    id: `ark_off_${spec.codigo}`,
    tcgCode: spec.codigo,
    franchise,
    name: spec.nome,
    element: essDef ? essDef.elemento : 'Regras',
    archetype: franchiseDef.nome,
    rarity: franchiseDef.sigla,
    tcgRarity: spec.raridade,
    artUrl: spec.img,
    soundUrl: spec.som,
    colorPrimary: '#28031a',
    colorSecondary: spec.corHp,
    corHp: spec.corHp,
    borderStyle: spec.raridade === 'ENTIDADE' ? 'ornamentado' : 'classico',
    foil: spec.raridade === 'ENTIDADE',
    customizada: false,
    hp: spec.hp,
    atk1: spec.atk1,
    atk2: spec.atk2,
    nomeAtk1: spec.nomeAtk1,
    nomeAtk2: spec.nomeAtk2,
    custo1: normalizeEssenceCost(spec.custo1),
    custo2: normalizeEssenceCost(spec.custo2),
    habNome: spec.habNome,
    habTipo: spec.habTipo,
    habCargaMax: spec.habCargaMax,
    habEfeito: spec.habEfeito,
    habValor: spec.habValor,
    habDesc: spec.habDesc,
    lore: spec.lore || '',
    traits: [],
    abilities: [
      {
        id: `hab_${spec.codigo}`,
        name: spec.habNome,
        description: spec.habDesc,
      },
    ],
    tags: [franchise, essDef?.nome.toLowerCase() || 'distincao'],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Substitui as antigas tags "BÁSICO / ENTIDADE" pelo nome da franquia da carta.
 */
export function getCardFranchiseBadge(card: ArkCard): {
  label: string;
  franchise: ArkFranchiseId;
  color: string;
  kind: 'entidade' | 'custom' | 'basico';
} {
  const franchise = resolveCardFranchise(card);
  const def = ARK_FRANCHISE_MAP[franchise];
  const kind =
    franchise === 'customizadas'
      ? 'custom'
      : card.tcgRarity === 'ENTIDADE'
        ? 'entidade'
        : 'basico';
  return {
    label: def.sigla,
    franchise,
    color: def.cor,
    kind,
  };
}

// Backwards-compatible alias for any callers expecting getCardRarityBadge
export const getCardRarityBadge = getCardFranchiseBadge;

export function safeHexColor(cor: string | undefined, fallback = '#ffffff'): string {
  return typeof cor === 'string' && /^#[0-9a-fA-F]{6}$/.test(cor.trim())
    ? cor.trim().toLowerCase()
    : fallback;
}

export function totalCostOrbs(cost: ArkEssenceCost[] | undefined): number {
  if (!Array.isArray(cost)) return 0;
  return cost.reduce((sum, c) => sum + Math.max(0, Math.trunc(c.qtd || 0)), 0);
}

/**
 * Sugere até 6 essências mais usadas nos custos de ataque das cartas de um deck.
 */
export function suggestEssencesForCards(cards: ArkCard[]): ArkEssenceId[] {
  const weights = new Map<ArkEssenceId, number>();
  for (const card of cards) {
    for (const c of [...normalizeEssenceCost(card.custo1), ...normalizeEssenceCost(card.custo2)]) {
      weights.set(c.tipo, (weights.get(c.tipo) || 0) + c.qtd);
    }
  }
  const ranked = Array.from(weights.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([tipo]) => tipo)
    .slice(0, ARK_MAX_ESSENCES);
  return ranked.length > 0 ? ranked : [...ARK_DEFAULT_ESSENCES];
}

/**
 * Normaliza qualquer ArkCard (inclusive cartas legadas com essências antigas) para atributos de duelo.
 */
export function resolveCardBattleStats(card: ArkCard): {
  hp: number;
  atk1: number;
  atk2: number;
  nomeAtk1: string;
  nomeAtk2: string;
  custo1: ArkEssenceCost[];
  custo2: ArkEssenceCost[];
  corHp: string;
  habNome: string;
  habTipo: ArkAbilityType;
  habCargaMax: number;
  habEfeito: ArkAbilityEffect;
  habValor: number;
  habDesc: string;
} {
  const normalizedC1 = normalizeEssenceCost(card.custo1);
  const custo1 =
    normalizedC1.length > 0
      ? normalizedC1
      : [{ tipo: 'distincao' as ArkEssenceId, qtd: 2 }];
  const atk2Raw = typeof card.atk2 === 'number' ? Math.max(0, Math.trunc(card.atk2)) : 0;
  const normalizedC2 = normalizeEssenceCost(card.custo2);
  const custo2 = atk2Raw > 0 && normalizedC2.length > 0 ? normalizedC2 : [];
  return {
    hp: typeof card.hp === 'number' && card.hp > 0 ? Math.trunc(card.hp) : 140,
    atk1: typeof card.atk1 === 'number' && card.atk1 > 0 ? Math.trunc(card.atk1) : 45,
    atk2: custo2.length > 0 ? atk2Raw : 0,
    nomeAtk1: card.nomeAtk1?.trim() || card.abilities?.[0]?.name || 'Ataque 1',
    nomeAtk2: card.nomeAtk2?.trim() || (custo2.length > 0 ? 'Ataque 2' : ''),
    custo1,
    custo2,
    corHp: safeHexColor(card.corHp || card.colorSecondary, '#ffffff'),
    habNome: card.habNome?.trim() || card.abilities?.[0]?.name || 'Pulso de Essys',
    habTipo: card.habTipo || 'ativa',
    habCargaMax: Math.max(1, Math.min(6, Math.trunc(Number(card.habCargaMax) || 3))),
    habEfeito: card.habEfeito || 'cura',
    habValor: Math.max(1, Math.min(200, Math.trunc(Number(card.habValor) || 25))),
    habDesc: card.habDesc?.trim() || card.abilities?.[0]?.description || 'Carrega a cada rodada.',
  };
}
