import type { CharacterAvatarConfig } from '../../../core/types/vault';
import type { AvatarOption } from '../avatarCatalog';

export const AVATAR_TORSO_SHAPES: AvatarOption[] = [
  { id: 'padrao', label: 'Padrão' },
  { id: 'ampulheta', label: 'Ampulheta' },
  { id: 'triangulo_inv', label: 'Triângulo Invertido' },
  { id: 'retangular', label: 'Retangular' },
  { id: 'chibi_compacto', label: 'Chibi Compacto' },
  { id: 'atletico_largo', label: 'Atlético Largo' },
];

export const AVATAR_PELVIS_SHAPES: AvatarOption[] = [
  { id: 'padrao', label: 'Padrão' },
  { id: 'estreita', label: 'Estreita' },
  { id: 'larga', label: 'Larga' },
  { id: 'arredondada', label: 'Arredondada' },
];

export const AVATAR_FOOT_STYLES: AvatarOption[] = [
  // Botas (8 estilos dedicados)
  { id: 'coturno', label: 'Coturno Militar' },
  { id: 'bota_plataforma', label: 'Bota Plataforma' },
  { id: 'bota_alta', label: 'Bota Cano Longo' },
  { id: 'bota_aventura', label: 'Bota Aventura RPG' },
  { id: 'bota_curta', label: 'Bota Chelsea' },
  { id: 'bota_vitoriana', label: 'Bota Vitoriana' },
  { id: 'bota_pele', label: 'Bota c/ Pele' },
  { id: 'bota_blindada', label: 'Bota Blindada' },
  // Outros calçados essenciais (6 estilos)
  { id: 'tenis', label: 'Tênis Cano Alto' },
  { id: 'tenis_chunky', label: 'Tênis Chunky' },
  { id: 'sapato_social', label: 'Mary Jane / Social' },
  { id: 'sandalia', label: 'Sandália Tiras' },
  { id: 'sapatilha', label: 'Sapatilha' },
  { id: 'descalco', label: 'Descalço' },
  { id: 'meia', label: 'Meias', culture: 'moderno' },
  { id: 'pata_animal', label: 'Pata Animal', culture: 'fantasia' },
  // Expansão Cultural & Estilosa
  { id: 'geta_tabi', label: 'Geta / Zori c/ Tabi', culture: 'asia' },
  { id: 'babouche_jutti', label: 'Babouche / Jutti', culture: 'sul_oriente' },
  { id: 'mocassim_franjas', label: 'Mocassim c/ Franjas', culture: 'indigena_latino' },
  { id: 'sandalia_gladiadora', label: 'Sandália Gladiadora', culture: 'fantasia' },
  { id: 'alpargata_huarache', label: 'Alpargata / Huarache', culture: 'indigena_latino' },
  { id: 'bota_western', label: 'Bota Western', culture: 'indigena_latino' },
  { id: 'bota_gotica_correntes', label: 'Bota Gótica Correntes', culture: 'alt_gotico' },
  { id: 'sapatilha_fitas', label: 'Sapatilha c/ Fitas', culture: 'fantasia' },
];

export const AVATAR_OUTERWEAR: AvatarOption[] = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'jaqueta_couro', label: 'Jaqueta Couro' },
  { id: 'jaqueta_jeans', label: 'Jaqueta Jeans' },
  { id: 'bomber', label: 'Bomber Street' },
  { id: 'sobretudo', label: 'Sobretudo / Trench' },
  { id: 'blazer_fraque', label: 'Blazer / Fraque' },
  { id: 'colete', label: 'Colete Aberto' },
  { id: 'cardiga', label: 'Cardigã Longo' },
  { id: 'moletom_aberto', label: 'Moletom Aberto' },
  { id: 'kimono_haori', label: 'Haori / Kimono' },
  { id: 'capa_curta', label: 'Capa Curta' },
  { id: 'capa_longa', label: 'Capa / Manto' },
  { id: 'armadura_leve', label: 'Armadura Leve', culture: 'fantasia' },
  // Expansão Subculturas & Fantasia
  { id: 'jaqueta_tatica_modular', label: 'Jaqueta Tática Cyber', culture: 'alt_gotico' },
  { id: 'colete_patches', label: 'Colete Punk Patches', culture: 'alt_gotico' },
  { id: 'casaco_vitoriano', label: 'Casaco Vitoriano', culture: 'alt_gotico' },
  { id: 'jaqueta_varsity', label: 'Jaqueta Varsity', culture: 'moderno' },
  { id: 'casaco_steampunk', label: 'Casaco Steampunk', culture: 'fantasia' },
  { id: 'armadura_couro_ombreiras', label: 'Armadura Couro RPG', culture: 'fantasia' },
];

export const AVATAR_BOTTOM_OUTFITS: AvatarOption[] = [
  { id: 'nenhum', label: 'Nenhuma' },
  { id: 'calca_reta', label: 'Calça Reta / Jeans' },
  { id: 'calca_cargo', label: 'Calça Cargo / Baggy' },
  { id: 'calca_larga', label: 'Calça Wide-Leg' },
  { id: 'jeans_skinny', label: 'Calça Skinny' },
  { id: 'legging', label: 'Legging Justa' },
  { id: 'calca_alfaiataria', label: 'Alfaiataria Alta' },
  { id: 'short_casual', label: 'Shorts Casual' },
  { id: 'bermuda', label: 'Shorts Cargo' },
  { id: 'saia_pregas', label: 'Saia Plissada' },
  { id: 'saia_longa', label: 'Saia Longa Fluida' },
  { id: 'saia_assim', label: 'Saia Assimétrica' },
  { id: 'jardineira', label: 'Jardineira c/ Alças', culture: 'moderno' },
  // Expansão Cultural & Subculturas
  { id: 'saia_rodada_afro', label: 'Saia Rodada Afro', culture: 'afro' },
  { id: 'saia_chima_hanbok', label: 'Saia Chima Hanbok', culture: 'asia' },
  { id: 'saia_folk_camadas', label: 'Saia Folk Camadas', culture: 'indigena_latino' },
  { id: 'calca_cargo_fitas', label: 'Calça Cargo Techwear', culture: 'alt_gotico' },
  { id: 'saia_xadrez_correntes', label: 'Saia Xadrez Correntes', culture: 'alt_gotico' },
  { id: 'calca_parachute', label: 'Calça Parachute', culture: 'moderno' },
];

export const AVATAR_PROSTHETIC_STYLES: AvatarOption[] = [
  { id: 'nenhuma', label: 'Nenhuma' },
  { id: 'mecanica', label: 'Mecânica / Cyber' },
  { id: 'esportiva', label: 'Esportiva / Fibra' },
  { id: 'steampunk', label: 'Steampunk Latão' },
];

export const AVATAR_LEG_DETAILS: AvatarOption[] = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'meia_calca_lisa', label: 'Meia-calça Lisa' },
  { id: 'meia_arrastao', label: 'Meia Arrastão' },
  { id: 'meia_rasgada', label: 'Meia Rasgada' },
  { id: 'meia_alta', label: 'Meião Joelho' },
  { id: 'meia_acima_joelho', label: 'Meião Listrado' },
  { id: 'cinto_coxa', label: 'Leg Belt / Coxa' },
  { id: 'joelheira', label: 'Joelheira' },
  { id: 'faixas_atleta', label: 'Faixas Atléticas' },
  { id: 'tatuagem_perna', label: 'Tatuagem Perna' },
];

export const AVATAR_BELTS: AvatarOption[] = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'cinto_classico', label: 'Cinto Clássico' },
  { id: 'cinto_tachas', label: 'Cinto Tachas / Duplo' },
  { id: 'arnes_peitoral', label: 'Arnês / Harness' },
];

export const AVATAR_GLOVES_OPTIONS: AvatarOption[] = [
  { id: 'nenhuma', label: 'Sem Luvas' },
  { id: 'sem_dedos', label: 'Sem Dedos' },
  { id: 'curtas', label: 'Luvas Sociais' },
  { id: 'longas', label: 'Luvas Longas' },
];

export const AVATAR_HYBRID_TAILS: AvatarOption[] = [
  { id: 'nenhum', label: 'Nenhuma' },
  { id: 'gato', label: 'Cauda de Gato' },
  { id: 'raposa', label: 'Cauda de Raposa' },
  { id: 'lobo', label: 'Cauda de Lobo' },
  { id: 'demonio', label: 'Cauda Demoníaca' },
  { id: 'dragao', label: 'Cauda de Dragão' },
  { id: 'sereia', label: 'Cauda de Sereia' },
  { id: 'coelho', label: 'Cauda de Coelho' },
];

export interface AvatarCatalogFieldRef {
  key: keyof CharacterAvatarConfig;
  label: string;
}

export interface AvatarCatalogSubcategory {
  id: string;
  label: string;
  fields: readonly AvatarCatalogFieldRef[];
}

export interface AvatarCatalogCategory {
  id: string;
  label: string;
  description: string;
  subcategories: readonly AvatarCatalogSubcategory[];
}

/** Hierarquia calma para navegação por categorias e subcategorias no Criador de Personagem. */
export const AVATAR_CATALOG_HIERARCHY: readonly AvatarCatalogCategory[] = [
  {
    id: 'corpo',
    label: 'Corpo & Anatomia',
    description: 'Estrutura corporal, proporções, pele e silhueta completa.',
    subcategories: [
      {
        id: 'estrutura',
        label: 'Silhueta & Pele',
        fields: [
          { key: 'pose', label: 'Pose' },
          { key: 'bodyType', label: 'Porte Físico' },
          { key: 'bodyScale', label: 'Escala do Corpo' },
          { key: 'headScale', label: 'Escala da Cabeça' },
          { key: 'skinColor', label: 'Tom de Pele' },
        ],
      },
      {
        id: 'tronco_quadril',
        label: 'Tronco & Quadril',
        fields: [
          { key: 'torsoShape', label: 'Formato do Tronco' },
          { key: 'torsoWidth', label: 'Largura do Tronco' },
          { key: 'pelvisShape', label: 'Formato do Quadril' },
          { key: 'hipWidth', label: 'Largura do Quadril' },
        ],
      },
      {
        id: 'membros',
        label: 'Braços, Mãos & Pernas',
        fields: [
          { key: 'armLength', label: 'Comprimento dos Braços' },
          { key: 'armThickness', label: 'Espessura dos Braços' },
          { key: 'handSize', label: 'Tamanho das Mãos' },
          { key: 'legLength', label: 'Comprimento das Pernas' },
          { key: 'legThickness', label: 'Espessura das Pernas' },
          { key: 'footStyle', label: 'Formato dos Pés' },
        ],
      },
    ],
  },
  {
    id: 'rosto',
    label: 'Rosto & Expressão',
    description: 'Traços faciais, olhar, sobrancelhas, boca e detalhes de expressão.',
    subcategories: [
      {
        id: 'formato_facial',
        label: 'Formato do Rosto',
        fields: [
          { key: 'faceShape', label: 'Contorno Facial' },
          { key: 'jawWidth', label: 'Largura da Mandíbula' },
          { key: 'faceLength', label: 'Comprimento Facial' },
          { key: 'ears', label: 'Orelhas' },
          { key: 'ageDetail', label: 'Traços de Idade' },
        ],
      },
      {
        id: 'olhos_sobrancelhas',
        label: 'Olhos & Sobrancelhas',
        fields: [
          { key: 'eyes', label: 'Formato dos Olhos' },
          { key: 'pupil', label: 'Pupila' },
          { key: 'eyeGaze', label: 'Direção do Olhar' },
          { key: 'eyebrows', label: 'Sobrancelhas' },
        ],
      },
      {
        id: 'nariz_boca',
        label: 'Nariz, Boca & Pele',
        fields: [
          { key: 'nose', label: 'Nariz' },
          { key: 'mouth', label: 'Boca' },
          { key: 'facialHair', label: 'Barba & Bigode' },
          { key: 'makeup', label: 'Maquiagem' },
          { key: 'faceMark', label: 'Marcas Faciais' },
          { key: 'faceDetail', label: 'Detalhes Faciais' },
        ],
      },
    ],
  },
  {
    id: 'cabelo',
    label: 'Cabelo',
    description: 'Camadas de cabelo, franja, laterais, topo e coloração dupla.',
    subcategories: [
      {
        id: 'camadas_cabelo',
        label: 'Camadas & Corte',
        fields: [
          { key: 'hairFront', label: 'Franja' },
          { key: 'hairSide', label: 'Laterais' },
          { key: 'hairBack', label: 'Cabelo Traseiro' },
          { key: 'hairTop', label: 'Topo / Ahoge' },
        ],
      },
      {
        id: 'cor_cabelo',
        label: 'Cores & Mechas',
        fields: [
          { key: 'hairColor', label: 'Cor Principal' },
          { key: 'hairColorMode', label: 'Modo de Coloração' },
          { key: 'hairSecondaryColor', label: 'Cor Secundária' },
          { key: 'hairStreak', label: 'Estilo de Mechas' },
          { key: 'hairShine', label: 'Brilho do Fio' },
        ],
      },
    ],
  },
  {
    id: 'hibrido',
    label: 'Híbrido & Fantasia',
    description: 'Chifres, asas, caudas, presas e marcas arcanas.',
    subcategories: [
      {
        id: 'anatomia_fantasia',
        label: 'Traços Híbridos',
        fields: [
          { key: 'hybridHorns', label: 'Chifres' },
          { key: 'hybridWings', label: 'Asas' },
          { key: 'hybridTail', label: 'Cauda' },
          { key: 'hybridFangs', label: 'Presas' },
          { key: 'hybridMark', label: 'Marca Mística' },
        ],
      },
    ],
  },
  {
    id: 'roupas',
    label: 'Vestuário & Calçados',
    description: 'Peças superiores, sobreposições, calças, saias e calçados.',
    subcategories: [
      {
        id: 'parte_superior',
        label: 'Parte Superior & Sobreposição',
        fields: [
          { key: 'outfit', label: 'Traje Superior' },
          { key: 'collar', label: 'Gola & Pescoço' },
          { key: 'outerwear', label: 'Casaco / Sobreposição' },
          { key: 'armSleeves', label: 'Mangas' },
        ],
      },
      {
        id: 'parte_inferior',
        label: 'Parte Inferior & Calçados',
        fields: [
          { key: 'bottomOutfit', label: 'Calça / Saia / Short' },
          { key: 'legDetail', label: 'Detalhes nas Pernas' },
          { key: 'footwear', label: 'Calçado' },
        ],
      },
    ],
  },
  {
    id: 'acessorios',
    label: 'Acessórios & Mãos',
    description: 'Óculos, chapéus, joias, luvas, itens de mão e costas.',
    subcategories: [
      {
        id: 'rosto_pescoco',
        label: 'Cabeça & Pescoço',
        fields: [
          { key: 'glasses', label: 'Óculos' },
          { key: 'headgear', label: 'Chapéu & Coroa' },
          { key: 'earrings', label: 'Brincos' },
          { key: 'necklace', label: 'Colar' },
        ],
      },
      {
        id: 'maos_costas',
        label: 'Mãos, Pulsos & Costas',
        fields: [
          { key: 'gloves', label: 'Luvas' },
          { key: 'wristAccessory', label: 'Acessório de Pulso' },
          { key: 'nailStyle', label: 'Unhas' },
          { key: 'armDetail', label: 'Detalhe no Braço' },
          { key: 'handProp', label: 'Item na Mão' },
          { key: 'handPropSide', label: 'Lado do Item' },
          { key: 'backAccessory', label: 'Acessório nas Costas' },
        ],
      },
    ],
  },
  {
    id: 'cena',
    label: 'Cena & Acabamento',
    description: 'Ângulo 360°, iluminação, estilo de traço, fundo e moldura.',
    subcategories: [
      {
        id: 'visao_luz',
        label: 'Traço & Luz',
        fields: [
          { key: 'renderStyle', label: 'Estilo de Traço' },
          { key: 'lightDir', label: 'Direção da Luz' },
          { key: 'rimLight', label: 'Luz de Recorte' },
        ],
      },
      {
        id: 'fundo_efeitos',
        label: 'Cenário & Moldura',
        fields: [
          { key: 'backdrop', label: 'Fundo' },
          { key: 'effect', label: 'Efeitos' },
          { key: 'frame', label: 'Moldura' },
        ],
      },
    ],
  },
] as const;
