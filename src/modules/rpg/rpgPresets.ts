import type {
  RpgCampaign,
  RpgCharacterSheet,
  RpgMap,
  RpgSystem,
  RpgWorkspaceData,
} from '../../types/rpg';
import { generateId } from '../../utils/vaultLogic';

const NOW = () => new Date().toISOString();

export function createBuiltInRpgSystems(): RpgSystem[] {
  const ts = NOW();
  return [
    {
      id: 'sys_d20_fantasia',
      name: 'D20 Fantasia Clássica',
      tagline: 'Aventura heroica tática com 6 atributos, CA e testes d20.',
      accentColor: '#EF4444',
      diceDefault: '1d20',
      isBuiltIn: true,
      attributes: [
        { id: 'for', name: 'Força', abbr: 'FOR', defaultValue: 12, modifierFormula: 'floor((val - 10) / 2)' },
        { id: 'des', name: 'Destreza', abbr: 'DES', defaultValue: 14, modifierFormula: 'floor((val - 10) / 2)' },
        { id: 'con', name: 'Constituição', abbr: 'CON', defaultValue: 12, modifierFormula: 'floor((val - 10) / 2)' },
        { id: 'int', name: 'Inteligência', abbr: 'INT', defaultValue: 10, modifierFormula: 'floor((val - 10) / 2)' },
        { id: 'sab', name: 'Sabedoria', abbr: 'SAB', defaultValue: 12, modifierFormula: 'floor((val - 10) / 2)' },
        { id: 'car', name: 'Carisma', abbr: 'CAR', defaultValue: 10, modifierFormula: 'floor((val - 10) / 2)' },
      ],
      resources: [
        { id: 'pv', name: 'Pontos de Vida', abbr: 'PV', color: '#EF4444', defaultMax: 24 },
        { id: 'pm', name: 'Mana / Magia', abbr: 'PM', color: '#3B82F6', defaultMax: 12 },
        { id: 'ca', name: 'Classe de Armadura', abbr: 'CA', color: '#94A3B8', defaultMax: 14 },
      ],
      skills: [
        { id: 'atletismo', name: 'Atletismo', attributeId: 'for', formula: '1d20 + @for + @bonus' },
        { id: 'furtividade', name: 'Furtividade', attributeId: 'des', formula: '1d20 + @des + @bonus' },
        { id: 'arcanismo', name: 'Arcanismo', attributeId: 'int', formula: '1d20 + @int + @bonus' },
        { id: 'percepcao', name: 'Percepção', attributeId: 'sab', formula: '1d20 + @sab + @bonus' },
        { id: 'persuasao', name: 'Persuasão', attributeId: 'car', formula: '1d20 + @car + @bonus' },
      ],
      compendium: [
        {
          id: 'cmp_vantagem',
          title: 'Vantagem e Desvantagem',
          category: 'regra',
          summary: 'Role 2d20 e fique com o maior (2d20kh1) ou menor (2d20kl1).',
          details: 'Quando circunstâncias favorecem uma ação, role 2d20kh1. Em desvantagem, role 2d20kl1.',
          tags: ['core', 'd20'],
          formula: '2d20kh1',
        },
        {
          id: 'cmp_caido',
          title: 'Condição: Caído',
          category: 'condicao',
          summary: 'Ataques corpo-a-corpo contra o alvo têm vantagem.',
          details: 'Levantar-se consome metade do deslocamento do turno.',
          tags: ['combate', 'condicao'],
        },
        {
          id: 'cmp_bola_fogo',
          title: 'Esfera Flamejante',
          category: 'magia',
          summary: 'Explosão em raio de 6m causando 6d6 de dano ígneo.',
          details: 'Criaturas na área fazem teste de Destreza para reduzir o dano pela metade.',
          tags: ['fogo', 'area'],
          formula: '6d6',
        },
      ],
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'sys_paranormal',
      name: 'Investigação & Paranormal',
      tagline: 'Mistério, ocultismo, Sanidade e Pontos de Esforço.',
      accentColor: '#8B5CF6',
      diceDefault: '1d20',
      isBuiltIn: true,
      attributes: [
        { id: 'agi', name: 'Agilidade', abbr: 'AGI', defaultValue: 2, modifierFormula: 'val' },
        { id: 'for', name: 'Força', abbr: 'FOR', defaultValue: 1, modifierFormula: 'val' },
        { id: 'int', name: 'Intelecto', abbr: 'INT', defaultValue: 3, modifierFormula: 'val' },
        { id: 'pre', name: 'Presença', abbr: 'PRE', defaultValue: 2, modifierFormula: 'val' },
        { id: 'vig', name: 'Vigor', abbr: 'VIG', defaultValue: 2, modifierFormula: 'val' },
      ],
      resources: [
        { id: 'pv', name: 'Vida', abbr: 'PV', color: '#EF4444', defaultMax: 20 },
        { id: 'san', name: 'Sanidade', abbr: 'SAN', color: '#8B5CF6', defaultMax: 20 },
        { id: 'pe', name: 'Esforço', abbr: 'PE', color: '#F59E0B', defaultMax: 10 },
      ],
      skills: [
        { id: 'investigacao', name: 'Investigação', attributeId: 'int', formula: '1d20 + @int + @bonus' },
        { id: 'ocultismo', name: 'Ocultismo', attributeId: 'int', formula: '1d20 + @int + @bonus' },
        { id: 'vontade', name: 'Vontade', attributeId: 'pre', formula: '1d20 + @pre + @bonus' },
        { id: 'pontaria', name: 'Pontaria', attributeId: 'agi', formula: '1d20 + @agi + @bonus' },
      ],
      compendium: [
        {
          id: 'cmp_enlouquecendo',
          title: 'Perturbação & Sanidade',
          category: 'regra',
          summary: 'Ao chegar a 0 de Sanidade, o agente entra em surto.',
          details: 'Aliados podem realizar teste de Diplomacia ou Medicina para estabilizar.',
          tags: ['sanidade', 'terror'],
        },
      ],
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'sys_pbta_2d6',
      name: 'Narrativo / PbtA 2d6',
      tagline: 'Foco em ficção compartilhada: 10+ sucesso pleno, 7-9 parcial, 6- complicação.',
      accentColor: '#10B981',
      diceDefault: '2d6',
      isBuiltIn: true,
      attributes: [
        { id: 'frio', name: 'Frio', abbr: 'FRI', defaultValue: 1, modifierFormula: 'val' },
        { id: 'duro', name: 'Duro', abbr: 'DUR', defaultValue: 1, modifierFormula: 'val' },
        { id: 'afiado', name: 'Afiado', abbr: 'AFI', defaultValue: 2, modifierFormula: 'val' },
        { id: 'estranho', name: 'Estranho', abbr: 'EST', defaultValue: 0, modifierFormula: 'val' },
      ],
      resources: [
        { id: 'dano', name: 'Fôlego / Dano', abbr: 'FOL', color: '#10B981', defaultMax: 6 },
        { id: 'sorte', name: 'Sorte', abbr: 'SRT', color: '#F59E0B', defaultMax: 5 },
      ],
      skills: [
        { id: 'agir_pressao', name: 'Agir sob Pressão', attributeId: 'frio', formula: '2d6 + @frio + @bonus' },
        { id: 'ler_situacao', name: 'Ler uma Situação', attributeId: 'afiado', formula: '2d6 + @afiado + @bonus' },
        { id: 'partir_cima', name: 'Partir para Cima', attributeId: 'duro', formula: '2d6 + @duro + @bonus' },
      ],
      compendium: [
        {
          id: 'cmp_faixas',
          title: 'Faixas de Resultado 2d6',
          category: 'regra',
          summary: '10+: Sucesso total · 7-9: Sucesso com custo · 6-: O Mestre age.',
          details: 'Cada rolagem avança a narrativa com consequências claras.',
          tags: ['pbta', '2d6'],
          formula: '2d6',
        },
      ],
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'sys_homebrew',
      name: 'Sistema Livre / Homebrew',
      tagline: 'Base minimalista 100% personalizável para criar seu próprio RPG.',
      accentColor: '#38BDF8',
      diceDefault: '1d20',
      isBuiltIn: true,
      attributes: [
        { id: 'corpo', name: 'Corpo', abbr: 'COR', defaultValue: 3, modifierFormula: 'val' },
        { id: 'mente', name: 'Mente', abbr: 'MEN', defaultValue: 3, modifierFormula: 'val' },
        { id: 'espirito', name: 'Espírito', abbr: 'ESP', defaultValue: 3, modifierFormula: 'val' },
      ],
      resources: [
        { id: 'hp', name: 'Vitalidade', abbr: 'VIT', color: '#38BDF8', defaultMax: 15 },
        { id: 'en', name: 'Energia', abbr: 'ENE', color: '#F59E0B', defaultMax: 10 },
      ],
      skills: [
        { id: 'acao_geral', name: 'Teste Geral', attributeId: 'corpo', formula: '1d20 + @corpo + @bonus' },
      ],
      compendium: [],
      createdAt: ts,
      updatedAt: ts,
    },
  ];
}

export function createDefaultRpgMap(name = 'Mapa Tático Inicial'): RpgMap {
  return {
    id: generateId('rpgmap'),
    name,
    backgroundColor: '#12151f',
    width: 1600,
    height: 1000,
    gridType: 'square',
    gridSize: 48,
    gridColor: 'rgba(255,255,255,0.12)',
    metersPerCell: 1.5,
    snapToGrid: true,
    fogEnabled: false,
    fogRegions: [],
    tokens: [
      {
        id: generateId('tok'),
        name: 'Aventureiro',
        x: 240,
        y: 240,
        size: 1,
        alignment: 'ally',
        hp: 24,
        maxHp: 24,
        color: '#10B981',
        conditions: [],
        hiddenFromPlayers: false,
      },
      {
        id: generateId('tok'),
        name: 'Guardião Sombrio',
        x: 528,
        y: 288,
        size: 2,
        alignment: 'boss',
        hp: 65,
        maxHp: 65,
        color: '#EF4444',
        conditions: [],
        hiddenFromPlayers: false,
      },
    ],
    strokes: [],
    notes: [],
  };
}

export function createBlankSheet(system: RpgSystem, name = 'Novo Personagem'): RpgCharacterSheet {
  const attributes: Record<string, number> = {};
  system.attributes.forEach((a) => {
    attributes[a.id] = a.defaultValue;
  });
  const resources: Record<string, { current: number; max: number }> = {};
  system.resources.forEach((r) => {
    resources[r.id] = { current: r.defaultMax, max: r.defaultMax };
  });
  const skillBonuses: Record<string, number> = {};
  system.skills.forEach((s) => {
    skillBonuses[s.id] = 0;
  });

  return {
    id: generateId('sheet'),
    name,
    subtitle: system.name,
    ownerName: 'Jogador',
    attributes,
    resources,
    skillBonuses,
    attacks: [
      {
        id: generateId('atk'),
        name: 'Ataque Básico',
        formula: `${system.diceDefault} + @${system.attributes[0]?.id || 'for'}`,
        damageFormula: '1d8 + 2',
      },
    ],
    inventory: '',
    biography: '',
    gmNotes: '',
    updatedAt: NOW(),
  };
}

export function createDefaultRpgCampaign(system: RpgSystem, name = 'Crônicas de O-DIRÃ'): RpgCampaign {
  const map = createDefaultRpgMap();
  const sheet = createBlankSheet(system, 'Kaelen, o Viajante');
  const ts = NOW();
  return {
    id: generateId('camp'),
    name,
    description: 'Campanha inicial pronta para jogar com mesa tática e fichas conectadas.',
    systemId: system.id,
    sessionNumber: 1,
    activeMapId: map.id,
    maps: [map],
    sheets: [sheet],
    initiative: [
      {
        id: generateId('init'),
        tokenId: map.tokens[0].id,
        sheetId: sheet.id,
        name: map.tokens[0].name,
        initiative: 16,
        hp: 24,
        maxHp: 24,
        alignment: 'ally',
        conditions: [],
      },
      {
        id: generateId('init'),
        tokenId: map.tokens[1].id,
        name: map.tokens[1].name,
        initiative: 12,
        hp: 65,
        maxHp: 65,
        alignment: 'boss',
        conditions: [],
      },
    ],
    activeTurnIndex: 0,
    roundNumber: 1,
    chatLog: [
      {
        id: generateId('msg'),
        sender: 'Sistema',
        role: 'gm',
        kind: 'system',
        text: 'Mesa iniciada! Use o rolador lateral ou clique em atributos na ficha para rolar dados.',
        createdAt: ts,
      },
    ],
    handouts: [],
    gmScreenNotes: '',
    createdAt: ts,
    updatedAt: ts,
  };
}

export function createDefaultRpgWorkspaceData(): RpgWorkspaceData {
  const systems = createBuiltInRpgSystems();
  const camp = createDefaultRpgCampaign(systems[0]);
  return {
    activeCampaignId: camp.id,
    role: 'gm',
    systems,
    campaigns: [camp],
  };
}
