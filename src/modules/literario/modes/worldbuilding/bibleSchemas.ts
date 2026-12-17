import type { WorldBibleCategory } from '../../../../core/types/vault';

export type BibleIconName =
  | 'User'
  | 'MapPin'
  | 'Shield'
  | 'Gem'
  | 'CalendarClock'
  | 'Sparkles'
  | 'Flame'
  | 'Skull'
  | 'Languages'
  | 'BookOpen';

export interface BibleSchemaField {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
}

export interface BibleSchemaSection {
  id: string;
  title: string;
  fields: BibleSchemaField[];
}

export interface BibleCategorySchema {
  id: WorldBibleCategory;
  label: string;
  shortLabel: string;
  accent: string;
  iconName: BibleIconName;
  summaryPlaceholder: string;
  loreLabel: string;
  lorePlaceholder: string;
  sections: BibleSchemaSection[];
}

export const BIBLE_CATEGORY_SCHEMAS: Record<WorldBibleCategory, BibleCategorySchema> = {
  personagem: {
    id: 'personagem',
    label: 'Personagens & Figuras Históricas',
    shortLabel: 'Personagens',
    accent: '#F59E0B',
    iconName: 'User',
    summaryPlaceholder: 'Papel na história, importância no mundo e síntese biográfica...',
    loreLabel: 'Biografia & Cânone (suporta [[wiki-links]])',
    lorePlaceholder: 'Trajetória, relações políticas, feitos marcantes, segredos e legado...',
    sections: [
      {
        id: 'identidade',
        title: 'Identidade & Origem',
        fields: [
          { key: 'fullName', label: 'Nome Completo', placeholder: 'Nome de nascimento ou título completo' },
          { key: 'species', label: 'Espécie / Linhagem', placeholder: 'Ex.: Humano, Elfo, Casa Solari' },
          { key: 'origin', label: 'Origem / Terra Natal', placeholder: 'Cidade, reino ou plano de origem' },
          { key: 'occupation', label: 'Ocupação / Papel', placeholder: 'Ex.: Chanceler, Mercenário, Oráculo' },
        ],
      },
      {
        id: 'psicologia',
        title: 'Motivação & Conflito',
        fields: [
          { key: 'status', label: 'Estado Atual', placeholder: 'Ex.: Vivo, Desaparecido, Lendário' },
          { key: 'allegiance', label: 'Afiliação / Facção', placeholder: 'Ordem, reino ou guilda principal' },
          { key: 'goal', label: 'Objetivo Central', placeholder: 'O que move esta figura no mundo', multiline: true },
        ],
      },
    ],
  },

  local: {
    id: 'local',
    label: 'Locais & Geografia',
    shortLabel: 'Locais',
    accent: '#10B981',
    iconName: 'MapPin',
    summaryPlaceholder: 'Síntese geográfica, atmosfera do lugar e relevância narrativa...',
    loreLabel: 'História, Cultura & Pontos de Interesse (suporta [[wiki-links]])',
    lorePlaceholder: 'Fundação, arquitetura, rotas comerciais, lendas locais e segredos...',
    sections: [
      {
        id: 'geografia',
        title: 'Geografia & Ambiente',
        fields: [
          { key: 'kind', label: 'Tipo / Escala', placeholder: 'Ex.: Cidade, Reino, Continente, Ruína' },
          { key: 'region', label: 'Região / Continente', placeholder: 'Onde o local está situado' },
          { key: 'climate', label: 'Clima', placeholder: 'Ex.: Temperado costeiro, Árido, Glacial' },
        ],
      },
      {
        id: 'sociedade',
        title: 'Sociedade & Poder',
        fields: [
          { key: 'population', label: 'População', placeholder: 'Estimativa demográfica e povos predominantes' },
          { key: 'government', label: 'Governo / Controle', placeholder: 'Ex.: Conselho Mercante, Monarquia, Sem lei' },
          { key: 'economy', label: 'Economia & Recursos', placeholder: 'Principais exportações, minerais ou rotas', multiline: true },
        ],
      },
    ],
  },

  faccoes: {
    id: 'faccoes',
    label: 'Facções & Organizações',
    shortLabel: 'Facções',
    accent: '#3B82F6',
    iconName: 'Shield',
    summaryPlaceholder: 'Propósito da organização, alcance político e reputação...',
    loreLabel: 'Doutrina, História & Operações (suporta [[wiki-links]])',
    lorePlaceholder: 'Origem, hierarquia interna, rituais de entrada, aliados e rivais...',
    sections: [
      {
        id: 'estrutura',
        title: 'Estrutura & Liderança',
        fields: [
          { key: 'leader', label: 'Liderança', placeholder: 'Líder atual ou conselho dirigente' },
          { key: 'headquarters', label: 'Sede / Território', placeholder: 'Fortaleza, cidade ou região de atuação' },
          { key: 'hierarchy', label: 'Hierarquia / Patentes', placeholder: 'Como os membros são organizados' },
        ],
      },
      {
        id: 'diplomacia',
        title: 'Agenda & Relações',
        fields: [
          { key: 'motto', label: 'Lema / Símbolo', placeholder: 'Insígnia, brasão ou frase-chave' },
          { key: 'allies', label: 'Aliados', placeholder: 'Facções ou reinos cooperantes' },
          { key: 'enemies', label: 'Rivais & Oposição', placeholder: 'Inimigos declarados ou disputas internas', multiline: true },
        ],
      },
    ],
  },

  artefato: {
    id: 'artefato',
    label: 'Artefatos & Relíquias',
    shortLabel: 'Artefatos',
    accent: '#06B6D4',
    iconName: 'Gem',
    summaryPlaceholder: 'Natureza do objeto, aparência e por que é cobiçado ou temido...',
    loreLabel: 'Forja, Poderes & Linhagem de Portadores (suporta [[wiki-links]])',
    lorePlaceholder: 'Quem criou, como funciona, eventos históricos ligados e paradeiro atual...',
    sections: [
      {
        id: 'origem',
        title: 'Origem & Materialidade',
        fields: [
          { key: 'creator', label: 'Criador / Era de Forja', placeholder: 'Artesão, divindade ou civilização' },
          { key: 'material', label: 'Material & Aparência', placeholder: 'Metais, runas, inscrições, dimensões' },
          { key: 'currentHolder', label: 'Portador / Paradeiro', placeholder: 'Quem detém ou onde está guardado' },
        ],
      },
      {
        id: 'propriedades',
        title: 'Efeitos & Limitações',
        fields: [
          { key: 'abilities', label: 'Capacidades / Efeitos', placeholder: 'Poderes ativos ou passivos concedidos', multiline: true },
          { key: 'cost', label: 'Custo / Maldição', placeholder: 'Preço de uso, restrições ou riscos', multiline: true },
        ],
      },
    ],
  },

  evento: {
    id: 'evento',
    label: 'Eventos & Marcos Históricos',
    shortLabel: 'Eventos',
    accent: '#F97316',
    iconName: 'CalendarClock',
    summaryPlaceholder: 'O que aconteceu, quando ocorreu e qual foi a virada histórica...',
    loreLabel: 'Crônica Detalhada & Consequências (suporta [[wiki-links]])',
    lorePlaceholder: 'Antecedentes, desenrolar, batalhas ou tratados e impacto nas eras seguintes...',
    sections: [
      {
        id: 'contexto',
        title: 'Datação & Cenário',
        fields: [
          { key: 'date', label: 'Data / Era', placeholder: 'Ex.: Ano 412 da Segunda Era' },
          { key: 'location', label: 'Local do Evento', placeholder: 'Onde o acontecimento ocorreu' },
          { key: 'participants', label: 'Envolvidos Principais', placeholder: 'Facções, líderes ou povos participantes' },
        ],
      },
      {
        id: 'impacto',
        title: 'Causas & Desdobramentos',
        fields: [
          { key: 'catalyst', label: 'Estopim / Causa', placeholder: 'O que desencadeou o evento', multiline: true },
          { key: 'aftermath', label: 'Consequências', placeholder: 'Mudanças políticas, geográficas ou culturais', multiline: true },
        ],
      },
    ],
  },

  cosmologia: {
    id: 'cosmologia',
    label: 'Cosmologia & Panteões',
    shortLabel: 'Cosmologia',
    accent: '#A855F7',
    iconName: 'Sparkles',
    summaryPlaceholder: 'Visão geral do cosmos, plano de existência ou entidade primordial...',
    loreLabel: 'Mitos de Criação & Estrutura Planar (suporta [[wiki-links]])',
    lorePlaceholder: 'Leis cósmicas, criação do universo, astros, ciclos e entidades...',
    sections: [
      {
        id: 'estrutura_cosmica',
        title: 'Estrutura Cósmica',
        fields: [
          { key: 'era', label: 'Origem / Era', placeholder: 'Era primordial ou ciclo cósmico' },
          { key: 'planes', label: 'Planos / Esferas', placeholder: 'Dimensões, céus, abismos ou reinos' },
          { key: 'celestial', label: 'Astros & Fenômenos', placeholder: 'Luas, constelações, eclipses ou marés' },
        ],
      },
      {
        id: 'leis_cosmicas',
        title: 'Princípios & Entidades',
        fields: [
          { key: 'principle', label: 'Regra / Princípio', placeholder: 'Lei fundamental que rege a realidade' },
          { key: 'entities', label: 'Entidades Regentes', placeholder: 'Deuses primordiais ou forças abstratas', multiline: true },
        ],
      },
    ],
  },

  magia: {
    id: 'magia',
    label: 'Sistemas de Magia / Física',
    shortLabel: 'Magia/Física',
    accent: '#F59E0B',
    iconName: 'Flame',
    summaryPlaceholder: 'Conceito central do sistema arcano, tecnológico ou natural...',
    loreLabel: 'Regras, Limites & Aplicações (suporta [[wiki-links]])',
    lorePlaceholder: 'Como é canalizada, escolas, proibições, impacto social e evolução...',
    sections: [
      {
        id: 'mecanica',
        title: 'Fonte & Canalização',
        fields: [
          { key: 'source', label: 'Fonte de Energia', placeholder: 'Éter, sangue, runas, astros, tecnologia' },
          { key: 'conduit', label: 'Meio / Catalisador', placeholder: 'Gestos, palavras, focos ou implantes' },
          { key: 'schools', label: 'Escolas / Ramos', placeholder: 'Divisões tradicionais ou disciplinas' },
        ],
      },
      {
        id: 'limites',
        title: 'Custos & Restrições',
        fields: [
          { key: 'cost', label: 'Custo / Desgaste', placeholder: 'Fadiga, corrupção, sacrifício ou recurso' },
          { key: 'limits', label: 'Limites Absolutos', placeholder: 'O que este sistema não pode fazer', multiline: true },
        ],
      },
    ],
  },

  bestiario: {
    id: 'bestiario',
    label: 'Bestiário & Criaturas',
    shortLabel: 'Bestiário',
    accent: '#EF4444',
    iconName: 'Skull',
    summaryPlaceholder: 'Classificação da criatura, nicho ecológico e nível de perigo...',
    loreLabel: 'Comportamento, Anatomia & Folclore (suporta [[wiki-links]])',
    lorePlaceholder: 'Ciclo de vida, táticas de caça, domesticação, lendas e utilidade de partes...',
    sections: [
      {
        id: 'biologia',
        title: 'Habitat & Morfologia',
        fields: [
          { key: 'habitat', label: 'Habitat Natural', placeholder: 'Florestas, abismos, desertos, ruínas' },
          { key: 'threat', label: 'Nível de Ameaça', placeholder: 'Ex.: Inofensivo, Territorial, Calamidade' },
          { key: 'anatomy', label: 'Traços Físicos', placeholder: 'Tamanho, couraça, sentidos ou metamorfose' },
        ],
      },
      {
        id: 'ecologia',
        title: 'Comportamento & Combate',
        fields: [
          { key: 'diet', label: 'Dieta / Ecologia', placeholder: 'O que consome e papel no ecossistema' },
          { key: 'weakness', label: 'Vulnerabilidades', placeholder: 'Fraquezas conhecidas ou formas de contenção', multiline: true },
        ],
      },
    ],
  },

  idiomas: {
    id: 'idiomas',
    label: 'Idiomas & Escritas',
    shortLabel: 'Idiomas',
    accent: '#10B981',
    iconName: 'Languages',
    summaryPlaceholder: 'Família linguística, povos falantes e prestígio cultural...',
    loreLabel: 'Fonologia, Gramática & Tradição Escrita (suporta [[wiki-links]])',
    lorePlaceholder: 'Evolução histórica, dialetos regionais, tabus linguísticos e amostras...',
    sections: [
      {
        id: 'perfil_linguistico',
        title: 'Perfil Linguístico',
        fields: [
          { key: 'family', label: 'Família / Raiz', placeholder: 'Tronco linguístico ou idioma ancestral' },
          { key: 'speakers', label: 'Falantes / Regiões', placeholder: 'Povos, classes sociais ou territórios' },
          { key: 'script', label: 'Sistema de Escrita', placeholder: 'Alfabeto, silabário, runas ou ideogramas' },
        ],
      },
      {
        id: 'estrutura_idioma',
        title: 'Estrutura & Expressões',
        fields: [
          { key: 'phonology', label: 'Sonoridade / Fonética', placeholder: 'Consoantes marcantes, tons ou cadência' },
          { key: 'samples', label: 'Expressões Típicas', placeholder: 'Saudações, provérbios ou termos intraduzíveis', multiline: true },
        ],
      },
    ],
  },

  religioes: {
    id: 'religioes',
    label: 'Religiões & Cultos',
    shortLabel: 'Religiões',
    accent: '#EC4899',
    iconName: 'BookOpen',
    summaryPlaceholder: 'Crença central, divindades veneradas e papel na sociedade...',
    loreLabel: 'Dogmas, Liturgia & História da Fé (suporta [[wiki-links]])',
    lorePlaceholder: 'Textos sagrados, cismas, festividades, clero e influência política...',
    sections: [
      {
        id: 'doutrina',
        title: 'Crença & Divindades',
        fields: [
          { key: 'deities', label: 'Divindades / Foco', placeholder: 'Panteão, espírito ou princípio adorado' },
          { key: 'clergy', label: 'Clero / Estrutura', placeholder: 'Sacerdotes, ordens monásticas ou xamãs' },
          { key: 'sacredSites', label: 'Locais Sagrados', placeholder: 'Templos, santuários ou rotas de peregrinação' },
        ],
      },
      {
        id: 'praticas',
        title: 'Ritos & Preceitos',
        fields: [
          { key: 'tenets', label: 'Dogmas & Tabus', placeholder: 'Mandamentos centrais e proibições', multiline: true },
          { key: 'rituals', label: 'Rituais & Festivais', placeholder: 'Cerimônias, oferendas e calendário sagrado', multiline: true },
        ],
      },
    ],
  },
};

export const BIBLE_CATEGORY_LIST: BibleCategorySchema[] = [
  BIBLE_CATEGORY_SCHEMAS.local,
  BIBLE_CATEGORY_SCHEMAS.personagem,
  BIBLE_CATEGORY_SCHEMAS.faccoes,
  BIBLE_CATEGORY_SCHEMAS.artefato,
  BIBLE_CATEGORY_SCHEMAS.evento,
  BIBLE_CATEGORY_SCHEMAS.cosmologia,
  BIBLE_CATEGORY_SCHEMAS.magia,
  BIBLE_CATEGORY_SCHEMAS.bestiario,
  BIBLE_CATEGORY_SCHEMAS.idiomas,
  BIBLE_CATEGORY_SCHEMAS.religioes,
];

export function getBibleCategorySchema(category: WorldBibleCategory | string): BibleCategorySchema {
  if (category in BIBLE_CATEGORY_SCHEMAS) {
    return BIBLE_CATEGORY_SCHEMAS[category as WorldBibleCategory];
  }
  return BIBLE_CATEGORY_SCHEMAS.cosmologia;
}
