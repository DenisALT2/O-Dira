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
  { id: 'descalco', label: 'Descalço' },
  { id: 'meia', label: 'Meias' },
  { id: 'bota_curta', label: 'Bota Curta' },
  { id: 'bota_alta', label: 'Bota Alta' },
  { id: 'tenis', label: 'Tênis' },
  { id: 'sapato_social', label: 'Sapato Social' },
  { id: 'sapatilha', label: 'Sapatilha' },
  { id: 'sandalia', label: 'Sandália' },
  { id: 'pata_animal', label: 'Pata Animal' },
];

export const AVATAR_OUTERWEAR: AvatarOption[] = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'jaqueta_jeans', label: 'Jaqueta Jeans' },
  { id: 'sobretudo', label: 'Sobretudo' },
  { id: 'colete', label: 'Colete' },
  { id: 'cardiga', label: 'Cardigã' },
  { id: 'capa_curta', label: 'Capa Curta' },
  { id: 'capa_longa', label: 'Capa Longa' },
  { id: 'moletom_aberto', label: 'Moletom Aberto' },
  { id: 'kimono_haori', label: 'Kimono Haori' },
  { id: 'armadura_leve', label: 'Armadura Leve' },
];

export const AVATAR_BOTTOM_OUTFITS: AvatarOption[] = [
  { id: 'calca_reta', label: 'Calça Reta' },
  { id: 'calca_larga', label: 'Calça Larga' },
  { id: 'jeans_skinny', label: 'Jeans Skinny' },
  { id: 'short_casual', label: 'Short Casual' },
  { id: 'bermuda', label: 'Bermuda' },
  { id: 'saia_pregas', label: 'Saia de Pregas' },
  { id: 'saia_longa', label: 'Saia Longa' },
  { id: 'saia_assim', label: 'Saia Assimétrica' },
  { id: 'legging', label: 'Legging' },
  { id: 'calca_cargo', label: 'Calça Cargo' },
];

export const AVATAR_LEG_DETAILS: AvatarOption[] = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'meia_alta', label: 'Meia Alta' },
  { id: 'meia_arrastao', label: 'Meia Arrastão' },
  { id: 'faixas_atleta', label: 'Faixas Atléticas' },
  { id: 'joelheira', label: 'Joelheira' },
  { id: 'cinto_coxa', label: 'Cinto de Coxa' },
  { id: 'tatuagem_perna', label: 'Tatuagem na Perna' },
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
        label: 'Ângulo 360° & Luz',
        fields: [
          { key: 'activeAngle', label: 'Ângulo Ativo' },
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
