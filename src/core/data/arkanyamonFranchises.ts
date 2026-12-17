// Catálogo canônico das franquias de Arkanyamon TCG (155 cartas oficiais + 27 Arkanis = 182).
// Imagens oficiais reais (PokeAPI Official Artwork e Fandom Wikis canônicas).
import type { OfficialSpecialistSpec } from './arkanyamonCatalog';

export const FRANCHISE_OFFICIAL_SPECS: OfficialSpecialistSpec[] = [
  {
    "codigo": "pk_0003",
    "nome": "Venusaur",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 65,
    "atk2": 115,
    "nomeAtk1": "Chicote de Vinha",
    "nomeAtk2": "Raio Solar",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#86efac",
    "habNome": "Clorofila",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 30,
    "habDesc": "Absorve luz solar e recupera 30 HP.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/3.png",
    "som": "",
    "lore": "Pokémon Semente (#0003). A flor em suas costas libera aroma relaxante e canaliza energia solar."
  },
  {
    "codigo": "pk_0006",
    "nome": "Charizard",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 170,
    "atk1": 75,
    "atk2": 130,
    "nomeAtk1": "Lança-Chamas",
    "nomeAtk2": "Explosão de Fogo",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#fdba74",
    "habNome": "Chama Ardente",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Chamas intensas concedem +25 ATK.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/6.png",
    "som": "",
    "lore": "Pokémon Chama (#0006). Suas chamas são quentes o suficiente para derreter pedregulhos."
  },
  {
    "codigo": "pk_0009",
    "nome": "Blastoise",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 65,
    "atk2": 120,
    "nomeAtk1": "Pulso de Água",
    "nomeAtk2": "Hidro Bomba",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#93c5fd",
    "habNome": "Casco Blindado",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Ergue escudo que absorve 40 de dano.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/9.png",
    "som": "",
    "lore": "Pokémon Marisco (#0009). Os canhões pressurizados em seu casco disparam jatos precisos."
  },
  {
    "codigo": "pk_0038",
    "nome": "Ninetales",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 60,
    "atk2": 105,
    "nomeAtk1": "Fogo Fátuo",
    "nomeAtk2": "Onda de Calor",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 1
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#fde68a",
    "habNome": "Maldição das Nove Caudas",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 25,
    "habDesc": "Reduz em 25 o ATK do oponente.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/38.png",
    "som": "",
    "lore": "Pokémon Raposa (#0038). Diz-se que cada uma de suas nove caudas guarda poder místico secular."
  },
  {
    "codigo": "pk_0059",
    "nome": "Arcanine",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Velocidade Extrema",
    "nomeAtk2": "Chama Blitz",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#fca5a5",
    "habNome": "Intimidação Nobre",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 20,
    "habDesc": "Reduz em 20 o ATK inimigo com sua imponência.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/59.png",
    "som": "",
    "lore": "Pokémon Lendário (#0059). Famoso pela lealdade e velocidade digna do vento."
  },
  {
    "codigo": "pk_0094",
    "nome": "Gengar",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Bola Sombria",
    "nomeAtk2": "Devorador de Sonhos",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#d8b4fe",
    "habNome": "Corpo Amaldiçoado",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 30,
    "habDesc": "Drena 30 HP das sombras do alvo.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/94.png",
    "som": "",
    "lore": "Pokémon Sombra (#0094). Esconde-se nas sombras e derruba a temperatura ao redor."
  },
  {
    "codigo": "pk_0130",
    "nome": "Gyarados",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 75,
    "atk2": 135,
    "nomeAtk1": "Cachoeira",
    "nomeAtk2": "Hiper Raio",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#7dd3fc",
    "habNome": "Fúria dos Mares",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 35,
    "habDesc": "Descarrega 35 de dano direto.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/130.png",
    "som": "",
    "lore": "Pokémon Atroz (#0130). Uma vez enfurecido, sua fúria só cessa após varrer tudo ao redor."
  },
  {
    "codigo": "pk_0134",
    "nome": "Vaporeon",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 55,
    "atk2": 100,
    "nomeAtk1": "Jato de Água",
    "nomeAtk2": "Água Barrenta",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 1
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#67e8f9",
    "habNome": "Absorção Hídrica",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 35,
    "habDesc": "Funde-se à água e restaura 35 HP.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/134.png",
    "som": "",
    "lore": "Pokémon Jato de Bolhas (#0134). Sua estrutura celular é tão similar à água que fica invisível no mar."
  },
  {
    "codigo": "pk_0135",
    "nome": "Jolteon",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 145,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Choque do Trovão",
    "nomeAtk2": "Relâmpago",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#fef08a",
    "habNome": "Absorção Voltaica",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "essencia",
    "habValor": 1,
    "habDesc": "Ativa +1 essência instantaneamente.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/135.png",
    "som": "",
    "lore": "Pokémon Relâmpago (#0135). Seus pelos eriçados disparam agulhas carregadas de 10.000 volts."
  },
  {
    "codigo": "pk_0143",
    "nome": "Snorlax",
    "franchise": "pokemon",
    "raridade": "ENTIDADE",
    "hp": 220,
    "atk1": 65,
    "atk2": 120,
    "nomeAtk1": "Pancada Corporal",
    "nomeAtk2": "Giga Impacto",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#cbd5e1",
    "habNome": "Descanso Profundo",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 50,
    "habDesc": "Tira um cochilo e recupera 50 HP.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/143.png",
    "som": "",
    "lore": "Pokémon Dorminhoco (#0143). Só acorda para comer toneladas de alimento e volta a dormir."
  },
  {
    "codigo": "pk_0149",
    "nome": "Dragonite",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Garra de Dragão",
    "nomeAtk2": "Ultraje",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#fed7aa",
    "habNome": "Multiescama",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Escamas dracônicas absorvem 40 de dano.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/149.png",
    "som": "",
    "lore": "Pokémon Dragão (#0149). Capaz de dar a volta ao globo em 16 horas e resgatar náufragos."
  },
  {
    "codigo": "pk_0196",
    "nome": "Espeon",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 145,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Psíquico",
    "nomeAtk2": "Visão do Futuro",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#f5d0fe",
    "habNome": "Espelho Mágico",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "comprar",
    "habValor": 2,
    "habDesc": "Antevê correntes de ar e compra +2 itens.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/196.png",
    "som": "",
    "lore": "Pokémon Sol (#0196). Sua gema frontal brilha quando lê pensamentos e prevê movimentos."
  },
  {
    "codigo": "pk_0197",
    "nome": "Umbreon",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 55,
    "atk2": 95,
    "nomeAtk1": "Pulso Sombrio",
    "nomeAtk2": "Jogo Sujo",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#fde047",
    "habNome": "Luar Protetor",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 35,
    "habDesc": "A luz lunar restaura 35 HP.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/197.png",
    "som": "",
    "lore": "Pokémon Luar (#0197). Seus anéis dourados brilham quando caça sob a lua cheia."
  },
  {
    "codigo": "pk_0212",
    "nome": "Scizor",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Soco Bala",
    "nomeAtk2": "Tesoura X",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#f87171",
    "habNome": "Técnico",
    "habTipo": "ofensiva",
    "habCargaMax": 2,
    "habEfeito": "bonus_atk",
    "habValor": 20,
    "habDesc": "Golpes precisos ganham +20 ATK.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/212.png",
    "som": "",
    "lore": "Pokémon Pinça (#0212). Suas pinças de aço esmagam qualquer obstáculo em alta velocidade."
  },
  {
    "codigo": "pk_0248",
    "nome": "Tyranitar",
    "franchise": "pokemon",
    "raridade": "ENTIDADE",
    "hp": 195,
    "atk1": 80,
    "atk2": 140,
    "nomeAtk1": "Triturar",
    "nomeAtk2": "Gume de Pedra",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#bef264",
    "habNome": "Tempestade de Areia",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 25,
    "habDesc": "Tempestade constante causa 25 de dano direto.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/248.png",
    "som": "",
    "lore": "Pokémon Armadura (#0248). Sua força destrutiva é capaz de derrubar montanhas e mudar mapas."
  },
  {
    "codigo": "pk_0254",
    "nome": "Sceptile",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Lâmina de Folha",
    "nomeAtk2": "Tempestade de Folhas",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#4ade80",
    "habNome": "Agilidade da Selva",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "essencia",
    "habValor": 1,
    "habDesc": "Ativa +1 essência na bandeja.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/254.png",
    "som": "",
    "lore": "Pokémon Floresta (#0254). As folhas em seus braços são afiadas como espadas na mata fechada."
  },
  {
    "codigo": "pk_0257",
    "nome": "Blaziken",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 80,
    "atk2": 130,
    "nomeAtk1": "Chute de Fogo",
    "nomeAtk2": "Chute de Alto Salto",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#fb923c",
    "habNome": "Impulso de Velocidade",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Acelera a cada golpe (+25 ATK).",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/257.png",
    "som": "",
    "lore": "Pokémon Chama (#0257). Salta edifícios de 30 andares e envolve punhos e pernas em fogo."
  },
  {
    "codigo": "pk_0260",
    "nome": "Swampert",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 70,
    "atk2": 125,
    "nomeAtk1": "Martelo d'Água",
    "nomeAtk2": "Terremoto",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 1
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#60a5fa",
    "habNome": "Maré Firme",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 35,
    "habDesc": "Ergue barreira lamacenta de 35 de escudo.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/260.png",
    "som": "",
    "lore": "Pokémon Peixe-Lama (#0260). Arrasta rochas de mais de uma tonelada com seus braços."
  },
  {
    "codigo": "pk_0282",
    "nome": "Gardevoir",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 70,
    "atk2": 125,
    "nomeAtk1": "Explosão Lunar",
    "nomeAtk2": "Buraco Negro Psíquico",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 1
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#f9a8d4",
    "habNome": "Sincronia Protetora",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 35,
    "habDesc": "Protege seu treinador e restaura 35 HP.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/282.png",
    "som": "",
    "lore": "Pokémon Abraço (#0282). Para proteger quem ama, distorce dimensões criando um pequeno buraco negro."
  },
  {
    "codigo": "pk_0330",
    "nome": "Flygon",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Sopro do Dragão",
    "nomeAtk2": "Poder da Terra",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "artifize",
        "qtd": 2
      }
    ],
    "corHp": "#86efac",
    "habNome": "Canto do Deserto",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 30,
    "habDesc": "Tempestade sonora concede 30 de escudo.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/330.png",
    "som": "",
    "lore": "Pokémon Místico (#0330). Conhecido como o espírito do deserto pelo canto gerado por suas asas."
  },
  {
    "codigo": "pk_0373",
    "nome": "Salamence",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 80,
    "atk2": 140,
    "nomeAtk1": "Pulso do Dragão",
    "nomeAtk2": "Meteoro do Dragão",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#93c5fd",
    "habNome": "Audácia",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 30,
    "habDesc": "Voo implacável concede +30 ATK.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/373.png",
    "som": "",
    "lore": "Pokémon Dragão (#0373). Realizou o sonho de voar ao desenvolver asas carmesim poderosas."
  },
  {
    "codigo": "pk_0376",
    "nome": "Metagross",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Soco Meteoro",
    "nomeAtk2": "Cabeçada Zen",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#cbd5e1",
    "habNome": "Supercomputador",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "comprar",
    "habValor": 3,
    "habDesc": "Quatro cérebros calculam jogadas (+3 itens).",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/376.png",
    "som": "",
    "lore": "Pokémon Perna de Ferro (#0376). Possui quatro cérebros interligados que superam supercomputadores."
  },
  {
    "codigo": "pk_0389",
    "nome": "Torterra",
    "franchise": "pokemon",
    "raridade": "ENTIDADE",
    "hp": 195,
    "atk1": 70,
    "atk2": 125,
    "nomeAtk1": "Martelo de Madeira",
    "nomeAtk2": "Terremoto Continental",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#86efac",
    "habNome": "Ecossistema Vivo",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 30,
    "habDesc": "A floresta em seu casco restaura 30 HP.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/389.png",
    "som": "",
    "lore": "Pokémon Continente (#0389). Pequenos Pokémon constroem ninhos na árvore em suas costas."
  },
  {
    "codigo": "pk_0392",
    "nome": "Infernape",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Combate Próximo",
    "nomeAtk2": "Roda de Fogo",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#fb923c",
    "habNome": "Punho de Ferro",
    "habTipo": "ofensiva",
    "habCargaMax": 2,
    "habEfeito": "dano",
    "habValor": 25,
    "habDesc": "Golpe marcial veloz causa 25 de dano direto.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/392.png",
    "som": "",
    "lore": "Pokémon Chama (#0392). Usa um estilo único de artes marciais com os quatro membros em chamas."
  },
  {
    "codigo": "pk_0395",
    "nome": "Empoleon",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 70,
    "atk2": 120,
    "nomeAtk1": "Canhão de Luz",
    "nomeAtk2": "Hidro Canhão",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#93c5fd",
    "habNome": "Orgulho Imperial",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Asas metálicas absorvem 40 de dano.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/395.png",
    "som": "",
    "lore": "Pokémon Imperador (#0395). As lâminas em suas asas cortam blocos de gelo sem esforço."
  },
  {
    "codigo": "pk_0405",
    "nome": "Luxray",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Presa Trovejante",
    "nomeAtk2": "Carga Selvagem",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#fde047",
    "habNome": "Olhos de Raio-X",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 20,
    "habDesc": "Enxerga pontos fracos (-20 ATK inimigo).",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/405.png",
    "som": "",
    "lore": "Pokémon Olhos Brilhantes (#0405). Enxerga através de paredes sólidas quando seus olhos brilham."
  },
  {
    "codigo": "pk_0445",
    "nome": "Garchomp",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 190,
    "atk1": 85,
    "atk2": 140,
    "nomeAtk1": "Investida do Dragão",
    "nomeAtk2": "Terremoto Supersônico",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#60a5fa",
    "habNome": "Pele Áspera",
    "habTipo": "defensiva",
    "habCargaMax": 2,
    "habEfeito": "dano",
    "habValor": 25,
    "habDesc": "Retalia atacantes com 25 de dano direto.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/445.png",
    "som": "",
    "lore": "Pokémon Mach (#0445). Dobra o corpo como um jato e cruza os céus na velocidade do som."
  },
  {
    "codigo": "pk_0448",
    "nome": "Lucario",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Esfera de Aura",
    "nomeAtk2": "Combate de Aura",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#93c5fd",
    "habNome": "Leitura de Aura",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Canaliza aura interior (+25 ATK).",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/448.png",
    "som": "",
    "lore": "Pokémon Aura (#0448). Capta ondas de aura a mais de um quilômetro e compreende a fala humana."
  },
  {
    "codigo": "pk_0571",
    "nome": "Zoroark",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Pulso Noturno",
    "nomeAtk2": "Ilusão Sombria",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#f87171",
    "habNome": "Ilusão",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 25,
    "habDesc": "Engana o oponente e reduz 25 de ATK.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/571.png",
    "som": "",
    "lore": "Pokémon Raposa Ilusória (#0571). Cria ilusões perfeitas para proteger sua matilha."
  },
  {
    "codigo": "pk_0609",
    "nome": "Chandelure",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 75,
    "atk2": 130,
    "nomeAtk1": "Feitiço",
    "nomeAtk2": "Superaquecimento",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#c084fc",
    "habNome": "Absorver Chama",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 35,
    "habDesc": "Consome energia espiritual e drena 35 HP.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/609.png",
    "som": "",
    "lore": "Pokémon Chamariz (#0609). Suas chamas púrpuras queimam o espírito em vez do corpo."
  },
  {
    "codigo": "pk_0635",
    "nome": "Hydreigon",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 80,
    "atk2": 140,
    "nomeAtk1": "Pulso Sombrio",
    "nomeAtk2": "Tri-Ataque Dracônico",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#a78bfa",
    "habNome": "Levitação Brutal",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 35,
    "habDesc": "Três cabeças disparam 35 de dano direto.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/635.png",
    "som": "",
    "lore": "Pokémon Brutal (#0635). Investe contra tudo que se move com suas três cabeças ferozes."
  },
  {
    "codigo": "pk_0655",
    "nome": "Delphox",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 70,
    "atk2": 120,
    "nomeAtk1": "Fogo Místico",
    "nomeAtk2": "Vórtice Psíquico",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 1
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#fdba74",
    "habNome": "Mago da Chama",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "comprar",
    "habValor": 2,
    "habDesc": "Prevê o futuro nas chamas (+2 itens).",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/655.png",
    "som": "",
    "lore": "Pokémon Raposa (#0655). Fita a chama na ponta do galho para entrar em transe e prever o futuro."
  },
  {
    "codigo": "pk_0658",
    "nome": "Greninja",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Shuriken de Água",
    "nomeAtk2": "Corte Noturno",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#60a5fa",
    "habNome": "Mutatipo",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "essencia",
    "habValor": 1,
    "habDesc": "Adapta-se em combate (+1 essência ativa).",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/658.png",
    "som": "",
    "lore": "Pokémon Ninja (#0658). Cria estrelas ninjas de água comprimida capazes de partir metal."
  },
  {
    "codigo": "pk_0681",
    "nome": "Aegislash",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 170,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Espada Sagrada",
    "nomeAtk2": "Escudo Real",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 3
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "corHp": "#fde047",
    "habNome": "Troca de Postura",
    "habTipo": "defensiva",
    "habCargaMax": 2,
    "habEfeito": "escudo",
    "habValor": 45,
    "habDesc": "Alterna para Forma Escudo (+45 de escudo).",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/681.png",
    "som": "",
    "lore": "Pokémon Espada Real (#0681). Diz-se que reconhece líderes natos e acompanha reis há eras."
  },
  {
    "codigo": "pk_0700",
    "nome": "Sylveon",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 170,
    "atk1": 65,
    "atk2": 110,
    "nomeAtk1": "Força Lunar",
    "nomeAtk2": "Voz Hiper",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "artifize",
        "qtd": 2
      }
    ],
    "corHp": "#fbcfe8",
    "habNome": "Fitas Calmantes",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 30,
    "habDesc": "Aura gentil restaura 30 HP.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/700.png",
    "som": "",
    "lore": "Pokémon Entrelaçado (#0700). Envolve o braço do treinador com suas fitas para sentir emoções."
  },
  {
    "codigo": "pk_0724",
    "nome": "Decidueye",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Grilhão Espiritual",
    "nomeAtk2": "Flecha de Folha",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 1
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#86efac",
    "habNome": "Tiro Silencioso",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 30,
    "habDesc": "Dispara flecha fantasma de 30 de dano direto.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/724.png",
    "som": "",
    "lore": "Pokémon Flecha Pena (#0724). Dispara penas como flechas em um décimo de segundo sem emitir som."
  },
  {
    "codigo": "pk_0745",
    "nome": "Lycanroc",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 75,
    "atk2": 115,
    "nomeAtk1": "Acelerocha",
    "nomeAtk2": "Gume de Pedra",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#fed7aa",
    "habNome": "Instinto Lupino",
    "habTipo": "ofensiva",
    "habCargaMax": 2,
    "habEfeito": "bonus_atk",
    "habValor": 20,
    "habDesc": "Investida precisa concede +20 ATK.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/745.png",
    "som": "",
    "lore": "Pokémon Lobo (#0745). Fiel ao treinador que confia em seu instinto, golpeia com presas de rocha."
  },
  {
    "codigo": "pk_0815",
    "nome": "Cinderace",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Bola Pirotécnica",
    "nomeAtk2": "Chute Flamejante",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#fb923c",
    "habNome": "Líbero",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Muda de posição tática (+25 ATK).",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/815.png",
    "som": "",
    "lore": "Pokémon Atacante (#0815). Faz embaixadinhas com uma pedra até transformá-la em bola de fogo."
  },
  {
    "codigo": "pk_0823",
    "nome": "Corviknight",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Asa de Aço",
    "nomeAtk2": "Pássaro Bravo",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#cbd5e1",
    "habNome": "Armadura Espelhada",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Plumagem de aço absorve 40 de dano.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/823.png",
    "som": "",
    "lore": "Pokémon Corvo (#0823). Domina os céus de Galar e atua como transporte aéreo seguro."
  },
  {
    "codigo": "pk_0849",
    "nome": "Toxtricity",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Overdrive",
    "nomeAtk2": "Onda de Lodo",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#e879f9",
    "habNome": "Punk Rock",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 30,
    "habDesc": "Acorde elétrico dispara 30 de dano direto.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/849.png",
    "som": "",
    "lore": "Pokémon Punk (#0849). Gera 15.000 volts dedilhando as saliências do peito como uma guitarra."
  },
  {
    "codigo": "pk_0887",
    "nome": "Dragapult",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Dardos do Dragão",
    "nomeAtk2": "Força Fantasma",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#67e8f9",
    "habNome": "Furtividade Mach",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 35,
    "habDesc": "Dispara Dreepy a Mach 1 (35 de dano direto).",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/887.png",
    "som": "",
    "lore": "Pokémon Furtivo (#0887). Abriga Dreepy em seus chifres e os lança como mísseis supersônicos."
  },
  {
    "codigo": "pk_0908",
    "nome": "Meowscarada",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Truque Floral",
    "nomeAtk2": "Corte Sombrio",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#86efac",
    "habNome": "Ilusionista",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "comprar",
    "habValor": 2,
    "habDesc": "Truque de palco compra +2 itens.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/908.png",
    "som": "",
    "lore": "Pokémon Mágico (#0908). Desvia a atenção com bombas de pólen camufladas pelo reflexo do manto."
  },
  {
    "codigo": "pk_0937",
    "nome": "Ceruledge",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 80,
    "atk2": 130,
    "nomeAtk1": "Lâmina Amarga",
    "nomeAtk2": "Corte Fantasma",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#a78bfa",
    "habNome": "Chama do Rancor",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 35,
    "habDesc": "Lâmina Amarga drena 35 HP do alvo.",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/937.png",
    "som": "",
    "lore": "Pokémon Espada de Fogo (#0937). Sua armadura antiga carrega rancor que acende lâminas espectrais."
  },
  {
    "codigo": "pk_0959",
    "nome": "Tinkaton",
    "franchise": "pokemon",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 70,
    "atk2": 135,
    "nomeAtk1": "Martelo Gigaton",
    "nomeAtk2": "Jogo Duro",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#f9a8d4",
    "habNome": "Forja de 100kg",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 30,
    "habDesc": "Balança seu martelo gigante (+30 ATK).",
    "img": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/959.png",
    "som": "",
    "lore": "Pokémon Martelo (#0959). Apesar da aparência pequena, empunha um martelo de 100 quilos com facilidade."
  },
  {
    "codigo": "fn_freddy",
    "nome": "Freddy Fazbear",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 65,
    "atk2": 115,
    "nomeAtk1": "Marcha de Toreador",
    "nomeAtk2": "Jumpscare no Escuro",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#fcd34d",
    "habNome": "Apagão da Pizzaria",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 25,
    "habDesc": "Corta a energia e reduz 25 de ATK inimigo.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/b/b5/Freddy_Fazbear_Render.png/revision/latest/scale-to-width-down/261?cb=20251105172837",
    "som": "",
    "lore": "Vocalista principal da Freddy Fazbear's Pizza (FNaF 1). Ataca quando a energia acaba tocando a Marcha de Toreador."
  },
  {
    "codigo": "fn_bonnie",
    "nome": "Bonnie",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 70,
    "atk2": 110,
    "nomeAtk1": "Acorde Distorcido",
    "nomeAtk2": "Avanço do Corredor Oeste",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 1
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#a78bfa",
    "habNome": "Presença Constante",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 25,
    "habDesc": "Aparece na porta esquerda e causa 25 de dano.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/2/2a/ClassicBonnie_Infobox.png/revision/latest/scale-to-width-down/254?cb=20260105073447",
    "som": "",
    "lore": "Guitarrista roxo da banda clássica (FNaF 1). Primeiro animatrônico a deixar o palco à noite."
  },
  {
    "codigo": "fn_chica",
    "nome": "Chica",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 60,
    "atk2": 105,
    "nomeAtk1": "Cupcake Arremessado",
    "nomeAtk2": "Barulho na Cozinha",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "corHp": "#fde047",
    "habNome": "Vamos Comer!",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 25,
    "habDesc": "Recupera 25 HP entre rondas.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/1/10/ClassicChica_Infobox.png/revision/latest/scale-to-width-down/273?cb=20260510031724",
    "som": "",
    "lore": "Animatrônica de apoio da Freddy Fazbear's Pizza (FNaF 1), sempre acompanhada de Mr. Cupcake."
  },
  {
    "codigo": "fn_foxy",
    "nome": "Foxy",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 80,
    "atk2": 125,
    "nomeAtk1": "Corrida da Enseada",
    "nomeAtk2": "Gancho Pirata",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#f87171",
    "habNome": "Fora de Serviço",
    "habTipo": "ofensiva",
    "habCargaMax": 2,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Dispara da Pirate Cove (+25 ATK).",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/a/a2/ClassicFoxy_Infobox.png/revision/latest/scale-to-width-down/231?cb=20260105105541",
    "som": "",
    "lore": "Raposa pirata da Pirate Cove (FNaF 1). Corre pelo corredor oeste quando deixa de ser vigiado."
  },
  {
    "codigo": "fn_golden",
    "nome": "Golden Freddy",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 190,
    "atk1": 85,
    "atk2": 145,
    "nomeAtk1": "IT'S ME",
    "nomeAtk2": "Alucinação Dourada",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 3
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 4
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#fde047",
    "habNome": "Espírito Vingativo",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 40,
    "habDesc": "Manifesta-se na sala causando 40 de dano direto.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/9/99/YellowBear.png/revision/latest/scale-to-width-down/420?cb=20160508161323",
    "som": "",
    "lore": "Entidade espectral amarela (FNaF 1). Surge subitamente no escritório e desafia as leis físicas."
  },
  {
    "codigo": "fn_toyfreddy",
    "nome": "Toy Freddy",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 60,
    "atk2": 105,
    "nomeAtk1": "Microfone Plástico",
    "nomeAtk2": "Avanço de Palco",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#fdba74",
    "habNome": "Reconhecimento Facial",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 30,
    "habDesc": "Carcaça polida absorve 30 de dano.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/2/21/Toy_Freddy_OfficialRender.png/revision/latest/scale-to-width-down/245?cb=20251228054725",
    "som": "",
    "lore": "Versão modernizada de Freddy (FNaF 2), equipado com sistema de reconhecimento facial."
  },
  {
    "codigo": "fn_toybonnie",
    "nome": "Toy Bonnie",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 65,
    "atk2": 105,
    "nomeAtk1": "Riff Elétrico",
    "nomeAtk2": "Duto Direito",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#7dd3fc",
    "habNome": "Passagem pelos Dutos",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "comprar",
    "habValor": 2,
    "habDesc": "Infiltra-se pelo duto e compra +2 itens.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/d/d1/Toy_Bonnie_OfficialRender.png/revision/latest/scale-to-width-down/294?cb=20251228024601",
    "som": "",
    "lore": "Guitarrista azul-celeste da linha Toy (FNaF 2), conhecido pela passagem ágil pela ventilação."
  },
  {
    "codigo": "fn_toychica",
    "nome": "Toy Chica",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 65,
    "atk2": 110,
    "nomeAtk1": "Festa Macabra",
    "nomeAtk2": "Sem Bico",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "corHp": "#fef08a",
    "habNome": "Olhos Vazios",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 20,
    "habDesc": "Intimida o alvo reduzindo 20 de ATK.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/7/77/Toy_Chica_OfficialRender.png/revision/latest/scale-to-width-down/224?cb=20260512012407",
    "som": "",
    "lore": "Versão Toy de Chica (FNaF 2). Remove o próprio bico e olhos ao sair do palco durante a madrugada."
  },
  {
    "codigo": "fn_mangle",
    "nome": "Mangle",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 70,
    "atk2": 120,
    "nomeAtk1": "Estática de Rádio",
    "nomeAtk2": "Mordida do Teto",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#f9a8d4",
    "habNome": "Corpo Desmontado",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 30,
    "habDesc": "Ataca do teto causando 30 de dano direto.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/d/d0/Mangle-Infobox.png/revision/latest?cb=20260512011009",
    "som": "",
    "lore": "Antiga Funtime/Toy Foxy remontada por crianças (FNaF 2). Escala paredes emitindo estática de rádio."
  },
  {
    "codigo": "fn_bb",
    "nome": "Balloon Boy (BB)",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 135,
    "atk1": 45,
    "atk2": 80,
    "nomeAtk1": "Hi! Hello!",
    "nomeAtk2": "Roubo de Pilhas",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 1
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#93c5fd",
    "habNome": "Lanterna Apagada",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "enfraquecer",
    "habValor": 30,
    "habDesc": "Rouba as pilhas e reduz 30 do ATK inimigo.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/e/ef/12e.png/revision/latest?cb=20190407003108",
    "som": "",
    "lore": "Animatrônico dos balões (FNaF 2). Não ataca diretamente, mas desativa a lanterna deixando o vigia vulnerável."
  },
  {
    "codigo": "fn_puppet",
    "nome": "The Puppet (Marionette)",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 170,
    "atk1": 70,
    "atk2": 125,
    "nomeAtk1": "Caixa de Música",
    "nomeAtk2": "Dar Presentes, Dar Vida",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 1
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#e2e8f0",
    "habNome": "Guardiã das Almas",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 35,
    "habDesc": "Canaliza remanescente e restaura 35 HP.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/8/89/ThePuppetFullBody.png/revision/latest/scale-to-width-down/164?cb=20160529091041",
    "som": "",
    "lore": "Marionete da Prize Corner (FNaF 2). Possuída por Charlotte Emily, protege e guia as almas perdidas."
  },
  {
    "codigo": "fn_wbonnie",
    "nome": "Withered Bonnie",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 170,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Soco Sem Rosto",
    "nomeAtk2": "Fios Expostos",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#818cf8",
    "habNome": "Rosto Perdido",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Fúria mecânica concede +25 ATK.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/2/2a/ClassicBonnie_Infobox.png/revision/latest/scale-to-width-down/254?cb=20260105073447",
    "som": "",
    "lore": "Modelo antigo danificado na sala Parts & Service (FNaF 2), sem o rosto e o braço esquerdo."
  },
  {
    "codigo": "fn_wfoxy",
    "nome": "Withered Foxy",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 80,
    "atk2": 130,
    "nomeAtk1": "Salto no Corredor",
    "nomeAtk2": "Emboscada Feroz",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#f87171",
    "habNome": "Imune à Máscara",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 30,
    "habDesc": "Ignora disfarces e causa 30 de dano direto.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/a/a2/ClassicFoxy_Infobox.png/revision/latest/scale-to-width-down/231?cb=20260105105541",
    "som": "",
    "lore": "Versão deteriorada de Foxy (FNaF 2). Não se engana pela máscara de Freddy, temendo apenas a luz intensa."
  },
  {
    "codigo": "fn_springtrap",
    "nome": "Springtrap",
    "franchise": "fnaf",
    "raridade": "ENTIDADE",
    "hp": 195,
    "atk1": 85,
    "atk2": 140,
    "nomeAtk1": "Trava de Molas",
    "nomeAtk2": "Eu Sempre Volto",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "artifize",
        "qtd": 1
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#bef264",
    "habNome": "Remanescente Imortal",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 35,
    "habDesc": "Resiste à destruição e recupera 35 HP.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/7/71/Purple_man.png/revision/latest?cb=20150723044740",
    "som": "",
    "lore": "William Afton aprisionado no traje Spring Bonnie (FNaF 3). Principal antagonista da Fazbear's Fright."
  },
  {
    "codigo": "fn_nfredbear",
    "nome": "Nightmare Fredbear",
    "franchise": "fnaf",
    "raridade": "ENTIDADE",
    "hp": 200,
    "atk1": 90,
    "atk2": 145,
    "nomeAtk1": "Mandíbula Abdominal",
    "nomeAtk2": "Pesadelo da Mordida",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#fde047",
    "habNome": "Terror Noturno",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 35,
    "habDesc": "Aterroriza o alvo com 35 de dano direto.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/f/f5/Nightmare_Fredbear.png/revision/latest/scale-to-width-down/213?cb=20150728050327",
    "som": "",
    "lore": "Versão monstruosa de Fredbear nos pesadelos de FNaF 4, com fileiras de dentes na boca e no abdômen."
  },
  {
    "codigo": "fn_nightmare",
    "nome": "Nightmare",
    "franchise": "fnaf",
    "raridade": "ENTIDADE",
    "hp": 195,
    "atk1": 90,
    "atk2": 150,
    "nomeAtk1": "Sombra Translúcida",
    "nomeAtk2": "Fim do Pesadelo",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 3
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 4
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#cbd5e1",
    "habNome": "Encarnação do Medo",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 35,
    "habDesc": "Drena 35 HP da mente do oponente.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/7/70/Nightmare_animatronic.png/revision/latest/scale-to-width-down/355?cb=20150728050511",
    "som": "",
    "lore": "Entidade sombria quase translúcida da noite final de FNaF 4, espelho obscuro de Nightmare Fredbear."
  },
  {
    "codigo": "fn_plushtrap",
    "nome": "Plushtrap",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 135,
    "atk1": 65,
    "atk2": 100,
    "nomeAtk1": "Corrida no X",
    "nomeAtk2": "Mordida de Pelúcia",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "corHp": "#bef264",
    "habNome": "Cadeira Sombria",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "essencia",
    "habValor": 1,
    "habDesc": "Move-se no escuro (+1 essência ativa).",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/9/96/Plushtrap_extras.png/revision/latest?cb=20150728050635",
    "som": "",
    "lore": "Pequeno brinquedo animatrônico de Spring Bonnie no minigame \"Fun with Plushtrap\" (FNaF 4)."
  },
  {
    "codigo": "fn_nightmarionne",
    "nome": "Nightmarionne",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Tentáculos Sombrios",
    "nomeAtk2": "Reflexo da Morte",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 3
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#e2e8f0",
    "habNome": "Presença Inevitável",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 30,
    "habDesc": "Drena 30 HP com seus braços esguios.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/1/1f/Nightmarrionette.png/revision/latest/scale-to-width-down/203?cb=20180326014101",
    "som": "",
    "lore": "Versão de pesadelo da Marionete (FNaF 4 Halloween). Declara-se o reflexo assustador da morte."
  },
  {
    "codigo": "fn_baby",
    "nome": "Circus Baby",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 75,
    "atk2": 130,
    "nomeAtk1": "Sorvete Enganador",
    "nomeAtk2": "Garra Interna",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#fda4af",
    "habNome": "Voz Persuasiva",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "comprar",
    "habValor": 3,
    "habDesc": "Manipula o plano e compra +3 itens.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/8/85/Circus_Baby_Full_Body.png/revision/latest/scale-to-width-down/335?cb=20260328135840",
    "som": "",
    "lore": "Estrela do Circus Baby's Entertainment and Rental (Sister Location), habitada pelo espírito de Elizabeth Afton."
  },
  {
    "codigo": "fn_ballora",
    "nome": "Ballora",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 65,
    "atk2": 115,
    "nomeAtk1": "Valsa no Escuro",
    "nomeAtk2": "Piruetas das Minireenas",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#93c5fd",
    "habNome": "Audição Aguçada",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 35,
    "habDesc": "Detecta cada passo e ganha 35 de escudo.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/f/f9/Ballora_Full_Body.png/revision/latest/scale-to-width-down/152?cb=20260328135839",
    "som": "",
    "lore": "Bailarina da Ballora Gallery (Sister Location). Dança de olhos fechados guiando-se apenas pelo som."
  },
  {
    "codigo": "fn_ftfreddy",
    "nome": "Funtime Freddy",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 170,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Vai Pegá-lo, Bon-Bon!",
    "nomeAtk2": "Festa de Aniversário",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#e9d5ff",
    "habNome": "Dupla Caótica",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Bon-Bon reforça os golpes (+25 ATK).",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/2/2f/Funtime_Freddy_Full_Body.png/revision/latest/scale-to-width-down/305?cb=20260328135840",
    "som": "",
    "lore": "Urso hiperativo de Sister Location com o fantoche Bon-Bon acoplado à mão direita."
  },
  {
    "codigo": "fn_ftfoxy",
    "nome": "Funtime Foxy",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Flash de Palco",
    "nomeAtk2": "Show da Hora",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#fbcfe8",
    "habNome": "Espetáculo Pontual",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "essencia",
    "habValor": 1,
    "habDesc": "Ilumina o palco (+1 essência ativa).",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/6/68/Funtime_Foxy_Full_Body.png/revision/latest/scale-to-width-down/271?cb=20260328135840",
    "som": "",
    "lore": "Animatrônico performático do Funtime Auditorium (Sister Location), sensível à luz do sinalizador."
  },
  {
    "codigo": "fn_ennard",
    "nome": "Ennard",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 190,
    "atk1": 80,
    "atk2": 140,
    "nomeAtk1": "Fios Entrelaçados",
    "nomeAtk2": "Fuga da Scooping Room",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#cbd5e1",
    "habNome": "Amálgama Funtime",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 30,
    "habDesc": "Funde sistemas e drena 30 HP.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/6/69/EnnardsActualFullBodyRender.png/revision/latest/scale-to-width-down/261?cb=20251122164202",
    "som": "",
    "lore": "Fusão dos endoesqueletos de todos os animatrônicos Funtime buscando escapar para a superfície."
  },
  {
    "codigo": "fn_lefty",
    "nome": "Lefty",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 70,
    "atk2": 120,
    "nomeAtk1": "Shhh... Silêncio",
    "nomeAtk2": "Cápsula L.E.F.T.E.",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 3
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "corHp": "#f87171",
    "habNome": "Contenção Sonora",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Blindagem de contenção absorve 40 de dano.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/0/03/Lefty.png/revision/latest/scale-to-width-down/221?cb=20171208232858",
    "som": "",
    "lore": "Construído por Henry Emily em FNaF 6 (L.E.F.T.E.) para localizar e encapsular a Marionete com segurança."
  },
  {
    "codigo": "fn_molten",
    "nome": "Molten Freddy",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Gargalhada Metálica",
    "nomeAtk2": "Massa de Cabos",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 3
      }
    ],
    "corHp": "#fdba74",
    "habNome": "Sobrevivente do Labirinto",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 30,
    "habDesc": "Cabos superaquecidos causam 30 de dano direto.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/c/cf/MoltenFreddyRender1.png/revision/latest/scale-to-width-down/241?cb=20230208083624",
    "som": "",
    "lore": "Forma remanescente de Ennard liderada por Funtime Freddy nos dutos de Freddy Fazbear's Pizzeria Simulator."
  },
  {
    "codigo": "fn_glitchtrap",
    "nome": "Glitchtrap",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 70,
    "atk2": 125,
    "nomeAtk1": "Fita Corrompida",
    "nomeAtk2": "Fusão Mental",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#c084fc",
    "habNome": "Anomalia Digital",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 25,
    "habDesc": "Corrompe comandos inimigos (-25 ATK).",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/c/c1/GlitchtrapSWRender_%28no_bg%29.png/revision/latest/scale-to-width-down/240?cb=20250618003031",
    "som": "",
    "lore": "Entidade digital aprisionada nos códigos do jogo VR em Help Wanted, ecoando a persona de Spring Bonnie."
  },
  {
    "codigo": "fn_glamfreddy",
    "nome": "Glamrock Freddy",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Superstar!",
    "nomeAtk2": "Escotilha Protetora",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#fdba74",
    "habNome": "Modo Seguro",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 45,
    "habDesc": "Protege seu aliado absorvendo 45 de dano.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/5/5e/Glamrock_Freddy_HW2_Gallery.png/revision/latest/scale-to-width-down/322?cb=20240101102101",
    "som": "",
    "lore": "Estrela do Mega Pizzaplex (Security Breach). Único animatrônico a proteger Gregory durante a noite."
  },
  {
    "codigo": "fn_roxy",
    "nome": "Roxanne Wolf (Roxy)",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Corrida Roxy Raceway",
    "nomeAtk2": "Salto da Loba",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#c084fc",
    "habNome": "Olhos de Roxy",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Visão aprimorada garante +25 ATK.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/5/51/Roxanne_Wolf_HW2_Gallery.png/revision/latest/scale-to-width-down/253?cb=20240101130217",
    "som": "",
    "lore": "Tecladista do Mega Pizzaplex (Security Breach), confiante no palco e dona de olhos capazes de ver através de paredes."
  },
  {
    "codigo": "fn_daycare",
    "nome": "Daycare Attendant (Sun / Moon)",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 170,
    "atk1": 70,
    "atk2": 125,
    "nomeAtk1": "Luz Acesa / Hora de Dormir",
    "nomeAtk2": "Eclipse da Creche",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#fde047",
    "habNome": "Alternância Solar-Lunar",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "essencia",
    "habValor": 2,
    "habDesc": "Alterna luz e sombra ativando +2 essências.",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/f/f5/Sun_HW2_Gallery.png/revision/latest/scale-to-width-down/316?cb=20240101133133",
    "som": "",
    "lore": "Guardião da Superstar Daycare (Security Breach). Sun zela pelas regras sob luz; Moon caça no escuro."
  },
  {
    "codigo": "fn_mimic",
    "nome": "The Mimic",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 190,
    "atk1": 85,
    "atk2": 140,
    "nomeAtk1": "Cópia Perfeita",
    "nomeAtk2": "Endoesqueleto Adaptativo",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#94a3b8",
    "habNome": "Protocolo de Imitação",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 30,
    "habDesc": "Adapta o estilo inimigo (+30 ATK).",
    "img": "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/6/62/Mimic_Render.png/revision/latest/scale-to-width-down/198?cb=20250504181308",
    "som": "",
    "lore": "Endoesqueleto antigo criado por Edwin Murray capaz de imitar qualquer voz, postura e violência (RUIN)."
  },
  {
    "codigo": "fn_bon",
    "nome": "Bon (TWF)",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Você Ficará Lindo",
    "nomeAtk2": "Emboscada na K-9",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#7dd3fc",
    "habNome": "Estrela da Bon's Burgers",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 30,
    "habDesc": "Ataque brutal causa 30 de dano direto.",
    "img": "https://static.wikia.nocookie.net/the-walten-files-new/images/6/63/Infobox_Prime.png/revision/latest/scale-to-width-down/163?cb=20260827103307",
    "som": "",
    "lore": "Mascote principal da Bon's Burgers em The Walten Files. Esconde uma presença implacável nos galpões K-9."
  },
  {
    "codigo": "fn_sha",
    "nome": "Sha (TWF)",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 65,
    "atk2": 110,
    "nomeAtk1": "Canção da Fazenda",
    "nomeAtk2": "Memória de Rosemary",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 1
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#e2e8f0",
    "habNome": "Lembrança Distorcida",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 30,
    "habDesc": "Eco melancólico restaura 30 HP.",
    "img": "https://static.wikia.nocookie.net/the-walten-files-new/images/c/c8/20251227_012414.jpg/revision/latest/scale-to-width-down/282?cb=20251227020027",
    "som": "",
    "lore": "Ovelha da banda Showstoppers em The Walten Files, ligada ao destino trágico de Rosemary Walten."
  },
  {
    "codigo": "fn_banny",
    "nome": "Banny (TWF)",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 65,
    "atk2": 105,
    "nomeAtk1": "Salto Desastrado",
    "nomeAtk2": "Fome Eterna",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "corHp": "#d8b4fe",
    "habNome": "Energia dos Showstoppers",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "comprar",
    "habValor": 2,
    "habDesc": "Compra +2 itens rapidamente.",
    "img": "https://static.wikia.nocookie.net/the-walten-files-new/images/c/c9/Bannyrealprimefacesofgriefpng.png/revision/latest/scale-to-width-down/420?cb=20261107210402",
    "som": "",
    "lore": "Coelha alegre e apressada dos Showstoppers em The Walten Files, vinculada a Susan Woodings."
  },
  {
    "codigo": "fn_boozoo",
    "nome": "Boozoo (TWF)",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Jogo dos Diferentes",
    "nomeAtk2": "Três Fantasmas",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#fca5a5",
    "habNome": "Teste de Atenção",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 20,
    "habDesc": "Confunde o rival e reduz 20 de ATK.",
    "img": "https://static.wikia.nocookie.net/the-walten-files-new/images/2/29/20251227_012512.jpg/revision/latest/scale-to-width-down/338?cb=20251227042922",
    "som": "",
    "lore": "Mestre de cerimônias dos Showstoppers em The Walten Files e protagonista de Boozoo's Ghosts."
  },
  {
    "codigo": "fn_pumpkin",
    "nome": "The Pumpkin Rabbit (TMH)",
    "franchise": "fnaf",
    "raridade": "BASICO",
    "hp": 190,
    "atk1": 85,
    "atk2": 140,
    "nomeAtk1": "Casa Misteriosa",
    "nomeAtk2": "Noite de Halloween",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 3
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#fb923c",
    "habNome": "Armadilha da Abóbora",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 35,
    "habDesc": "Envolto em trevas, drena 35 HP.",
    "img": "https://static.wikia.nocookie.net/the-walten-files-new/images/8/8b/1979LorenzoSureig.png/revision/latest/scale-to-width-down/260?cb=20251018064235",
    "som": "",
    "lore": "Lorenzo Waterman, o antagonista de The Mysterious House (TMH / TWF), que atrai visitantes no Halloween."
  },
  {
    "codigo": "su_steven",
    "nome": "Steven Universe",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 65,
    "atk2": 115,
    "nomeAtk1": "Escudo da Rose",
    "nomeAtk2": "Bolha Protetora",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#fda4af",
    "habNome": "Saliva Curativa",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 35,
    "habDesc": "Poder de cura híbrido restaura 35 HP.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/1/12/StevenUniverse16_-2-_By_TheOffColors.png/revision/latest/scale-to-width-down/385?cb=20260907235032",
    "som": "",
    "lore": "Híbrido humano-Gem e coração das Crystal Gems. Herdou o escudo e a empatia de Rose Quartz."
  },
  {
    "codigo": "su_garnet",
    "nome": "Garnet",
    "franchise": "steven_universo",
    "raridade": "ENTIDADE",
    "hp": 195,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Manoplas Relâmpago",
    "nomeAtk2": "Soco Foguetão",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#f472b6",
    "habNome": "Visão do Futuro",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Prevê o ataque e ergue 40 de escudo.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/2/27/Garnet_With_Rings.png/revision/latest/scale-to-width-down/241?cb=20250919034812",
    "som": "",
    "lore": "Líder das Crystal Gems e fusão permanente de amor entre Ruby e Sapphire."
  },
  {
    "codigo": "su_amethyst",
    "nome": "Amethyst",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Chicote Espinhoso",
    "nomeAtk2": "Giro Metamorfo",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#d8b4fe",
    "habNome": "Metamorfose",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Muda de forma e ganha +25 ATK.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/4/4b/Amethyst_CYM_Outfit.png/revision/latest/scale-to-width-down/305?cb=20250918195457",
    "som": "",
    "lore": "Quartzo criada no Jardim de Infância da Terra. Livre, impulsiva e mestre em metamorfose."
  },
  {
    "codigo": "su_pearl",
    "nome": "Pearl",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Lança de Luz",
    "nomeAtk2": "Holo-Pérola",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#bae6fd",
    "habNome": "Esgrima Impecável",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "comprar",
    "habValor": 3,
    "habDesc": "Estratégia minuciosa compra +3 itens.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/3/38/CYM_Pearl_Request_by_RylerGamerDBS.png/revision/latest/scale-to-width-down/256?cb=20210426225857",
    "som": "",
    "lore": "Crystal Gem estrategista, perfeccionista e exímia espadachim que lutou pela liberdade da Terra."
  },
  {
    "codigo": "su_lars",
    "nome": "Lars Barriga",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 65,
    "atk2": 110,
    "nomeAtk1": "Canhão da Sun Incinerator",
    "nomeAtk2": "Portal Dimensional",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#f9a8d4",
    "habNome": "Capitão das Estrelas",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "comprar",
    "habValor": 2,
    "habDesc": "Comanda a nave e compra +2 itens.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/5/58/Lars2Casual_1_By_TheOffColors.png/revision/latest/scale-to-width-down/124?cb=20201020210017",
    "som": "",
    "lore": "De atendente do Big Donut a capitão espacial rosa das Off Colors após ser revivido por Steven."
  },
  {
    "codigo": "su_sadie",
    "nome": "Sadie Miller",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 145,
    "atk1": 55,
    "atk2": 95,
    "nomeAtk1": "Acorde Indie",
    "nomeAtk2": "Sadie Killer and the Suspects",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "artifize",
        "qtd": 1
      }
    ],
    "corHp": "#fde68a",
    "habNome": "Coragem de Beach City",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "cura",
    "habValor": 30,
    "habDesc": "Inspira aliados e recupera 30 HP.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/5/51/Sadie_Future_byMaleLapis.png/revision/latest/scale-to-width-down/221?cb=20260609142611",
    "som": "",
    "lore": "Vocalista de Beach City que superou o medo ao enfrentar Gems corrompidas e subir nos palcos."
  },
  {
    "codigo": "su_greg",
    "nome": "Greg Universe",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 55,
    "atk2": 95,
    "nomeAtk1": "Solo de Guitarra",
    "nomeAtk2": "Lava-Rápido do Greg",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 1
      },
      {
        "tipo": "artifize",
        "qtd": 2
      }
    ],
    "corHp": "#fed7aa",
    "habNome": "Sábio da Van",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 30,
    "habDesc": "Acalma o coração e restaura 30 HP.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/3/3c/Greg_Future.PNG/revision/latest/scale-to-width-down/301?cb=20200617190422",
    "som": "",
    "lore": "Pai de Steven e ex-roqueiro Sr. Universo, sempre pronto com um conselho sincero e sua guitarra."
  },
  {
    "codigo": "su_connie",
    "nome": "Connie Maheswaran",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 75,
    "atk2": 115,
    "nomeAtk1": "Espada da Rose",
    "nomeAtk2": "Corte Coordenado",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#93c5fd",
    "habNome": "Treinamento de Pérola",
    "habTipo": "ofensiva",
    "habCargaMax": 2,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Precisão na espada garante +25 ATK.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/f/f8/Connie_%28SUF2%29.png/revision/latest/scale-to-width-down/166?cb=20260905220135",
    "som": "",
    "lore": "Melhor amiga de Steven e espadachim habilidosa treinada por Pérola para defender Beach City."
  },
  {
    "codigo": "su_lion",
    "nome": "Lion",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 70,
    "atk2": 120,
    "nomeAtk1": "Rugido Sônico",
    "nomeAtk2": "Salto pela Juba",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "artifize",
        "qtd": 2
      }
    ],
    "corHp": "#f9a8d4",
    "habNome": "Dimensão Rosa",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "essencia",
    "habValor": 2,
    "habDesc": "Abre portal dimensional (+2 essências ativas).",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/4/4d/Lion_New_Pose_Normal_Eyes.png/revision/latest/scale-to-width-down/420?cb=20201001151653",
    "som": "",
    "lore": "Leão mágico rosa ligado a Rose Quartz. Abre portais com seu rugido e guarda tesouros na juba."
  },
  {
    "codigo": "su_opal",
    "nome": "Opal",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Arco de Luz",
    "nomeAtk2": "Chuva de Flechas",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#e9d5ff",
    "habNome": "Harmonia da Fusão",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 35,
    "habDesc": "Flechas de energia causam 35 de dano direto.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/a/a3/Opal5thRegenRemastered.png/revision/latest/scale-to-width-down/241?cb=20200726224306",
    "som": "",
    "lore": "Fusão serena de Amethyst e Pearl. Combina o chicote e a lança em um poderoso arco luminoso."
  },
  {
    "codigo": "su_rose",
    "nome": "Rose Quartz",
    "franchise": "steven_universo",
    "raridade": "ENTIDADE",
    "hp": 200,
    "atk1": 75,
    "atk2": 135,
    "nomeAtk1": "Espada e Escudo",
    "nomeAtk2": "Canhão de Luz",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#fbcfe8",
    "habNome": "Fonte Curativa",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 40,
    "habDesc": "Lágrimas curativas restauram 40 HP.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/f/f9/Rose_Quartz_-_Weaponized.png/revision/latest/scale-to-width-down/350?cb=20201009211451",
    "som": "",
    "lore": "Fundadora da rebelião das Crystal Gems que protegeu toda a vida orgânica na Terra."
  },
  {
    "codigo": "su_lapis",
    "nome": "Lapis Lazuli",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 80,
    "atk2": 140,
    "nomeAtk1": "Asas de Água",
    "nomeAtk2": "Torre do Oceano",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 3
      }
    ],
    "corHp": "#60a5fa",
    "habNome": "Hidrocinese Absoluta",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 35,
    "habDesc": "Onda colossal causa 35 de dano direto.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/d/d6/Lapis_S6_correct_color_palette.png/revision/latest/scale-to-width-down/392?cb=20260411002031",
    "som": "",
    "lore": "Gem de terraforming dotada de imensa hidrocinese, capaz de erguer o oceano inteiro."
  },
  {
    "codigo": "su_stevonnie",
    "nome": "Stevonnie",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 80,
    "atk2": 130,
    "nomeAtk1": "Defesa e Espada",
    "nomeAtk2": "Golpe Sincronizado",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#fda4af",
    "habNome": "Equilíbrio em Dois",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Sincronia perfeita absorve 40 de dano.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/4/49/Stevonnie_BC.png/revision/latest/scale-to-width-down/291?cb=20201020210534",
    "som": "",
    "lore": "Fusão extraordinária de Steven e Connie, unindo o escudo curativo à esgrima impecável."
  },
  {
    "codigo": "su_peridot",
    "nome": "Peridot",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 65,
    "atk2": 110,
    "nomeAtk1": "Ferrocinese",
    "nomeAtk2": "Canhão de Sucata",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#a3e635",
    "habNome": "Técnica de Homeworld",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "essencia",
    "habValor": 1,
    "habDesc": "Recalibra sistemas (+1 essência ativa).",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/b/b4/PeridotS6Render_By_TheOffColors.png/revision/latest/scale-to-width-down/347?cb=20250909021247",
    "som": "",
    "lore": "Ex-técnica de Homeworld e Crystal Gem engenhosa que descobriu poderes de metalocinese na Terra."
  },
  {
    "codigo": "su_ruby",
    "nome": "Ruby",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 75,
    "atk2": 115,
    "nomeAtk1": "Manopla Ardente",
    "nomeAtk2": "Chama Impulsiva",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      }
    ],
    "corHp": "#f87171",
    "habNome": "Fogo da Paixão",
    "habTipo": "ofensiva",
    "habCargaMax": 2,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Calor intenso aumenta +25 ATK.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/b/b8/RubyRegen2_By_TheOffColors.png/revision/latest/scale-to-width-down/360?cb=20251002191841",
    "som": "",
    "lore": "Soldado impetuosa e dedicada cuja devoção a Sapphire deu origem a Garnet."
  },
  {
    "codigo": "su_sapphire",
    "nome": "Sapphire",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 60,
    "atk2": 105,
    "nomeAtk1": "Brisa Gélida",
    "nomeAtk2": "Futuro Previsto",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#93c5fd",
    "habNome": "Clarividência",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Antecipa o golpe e ganha 40 de escudo.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/0/04/Sapphire_render_regen.png/revision/latest/scale-to-width-down/326?cb=20260209002319",
    "som": "",
    "lore": "Aristocrata rara com visão do futuro e criocinese, metade serena de Garnet."
  },
  {
    "codigo": "su_jasper",
    "nome": "Jasper",
    "franchise": "steven_universo",
    "raridade": "ENTIDADE",
    "hp": 195,
    "atk1": 85,
    "atk2": 140,
    "nomeAtk1": "Investida de Capacete",
    "nomeAtk2": "Ataque Cometa",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#fb923c",
    "habNome": "Quartzo Perfeita",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 30,
    "habDesc": "Força bruta eleva +30 ATK.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/4/4c/Jasper3_By_TheOffColors.png/revision/latest/scale-to-width-down/254?cb=20201119180403",
    "som": "",
    "lore": "Veterana de elite do Jardim de Infância Beta, considerada o padrão máximo de força entre Quartzos."
  },
  {
    "codigo": "su_bismuth",
    "nome": "Bismuth",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 80,
    "atk2": 130,
    "nomeAtk1": "Martelo da Forja",
    "nomeAtk2": "Ponto de Ruptura",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#e879f9",
    "habNome": "Mestre Ferreira",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Aprimora armas em combate (+25 ATK).",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/d/da/BismuthMovie.png/revision/latest/scale-to-width-down/324?cb=20230910181517",
    "som": "",
    "lore": "Ferreira original das Crystal Gems, capaz de transformar as mãos em bigornas e martelos."
  },
  {
    "codigo": "su_blue",
    "nome": "Blue Diamond",
    "franchise": "steven_universo",
    "raridade": "ENTIDADE",
    "hp": 210,
    "atk1": 85,
    "atk2": 145,
    "nomeAtk1": "Onda de Luto",
    "nomeAtk2": "Esfera de Energia Azul",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 3
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#60a5fa",
    "habNome": "Aura da Tristeza",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 30,
    "habDesc": "Lágrimas empáticas reduzem 30 do ATK inimigo.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/8/8e/Blue_Diamond_Fixed.png/revision/latest/scale-to-width-down/276?cb=20261108162942",
    "som": "",
    "lore": "Matriarca da Grande Autoridade Diamante, dona de imenso poder empático e energético."
  },
  {
    "codigo": "su_spinel",
    "nome": "Spinel",
    "franchise": "steven_universo",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Rejuvenescedor",
    "nomeAtk2": "Soco Elástico Gigante",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#f472b6",
    "habNome": "Elasticidade Frenética",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 30,
    "habDesc": "Golpe acrobático causa 30 de dano direto.",
    "img": "https://static.wikia.nocookie.net/steven-universe/images/4/48/Spinel_By_RylerGamer_-No_Shading-.png/revision/latest/scale-to-width-down/337?cb=20250905130801",
    "som": "",
    "lore": "Companheira de brincadeiras de Pink Diamond, dona de extrema agilidade elástica e do Rejuvenescedor."
  },
  {
    "codigo": "mlp_twilight",
    "nome": "Twilight Sparkle",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 75,
    "atk2": 135,
    "nomeAtk1": "Raio Arcano",
    "nomeAtk2": "Elemento da Magia",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#c084fc",
    "habNome": "Princesa da Amizade",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "essencia",
    "habValor": 2,
    "habDesc": "Harmonia arcana ativa +2 essências.",
    "img": "https://static.wikia.nocookie.net/mlp/images/b/bc/Princess_Twilight_Sparkle_ID_S4E26.png/revision/latest/scale-to-width-down/416?cb=20220306181401",
    "som": "",
    "lore": "Alicórnio Princesa da Amizade e portadora do Elemento da Magia, estudiosa brilhante de Equestria."
  },
  {
    "codigo": "mlp_spike",
    "nome": "Spike",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 60,
    "atk2": 100,
    "nomeAtk1": "Fogo Mensageiro",
    "nomeAtk2": "Sopro de Esmeralda",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#86efac",
    "habNome": "Assistente Número 1",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "comprar",
    "habValor": 2,
    "habDesc": "Envia e recebe pergaminhos (+2 itens).",
    "img": "https://static.wikia.nocookie.net/mlp/images/8/87/Spike_ID_S8E11.png/revision/latest/scale-to-width-down/350?cb=20250226054536",
    "som": "",
    "lore": "Dragão assistente leal de Twilight Sparkle; seu fogo verde transporta cartas instantaneamente."
  },
  {
    "codigo": "mlp_pinkie",
    "nome": "Pinkie Pie",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 70,
    "atk2": 120,
    "nomeAtk1": "Canhão de Festas",
    "nomeAtk2": "Sentido Pinkie",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#f9a8d4",
    "habNome": "Elemento do Riso",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "comprar",
    "habValor": 2,
    "habDesc": "Surpresa festiva compra +2 itens.",
    "img": "https://static.wikia.nocookie.net/mlp/images/b/b2/Pinkie_Pie_ID_S4E11.png/revision/latest/scale-to-width-down/412?cb=20190410214815",
    "som": "",
    "lore": "Portadora do Elemento do Riso, desafia a física com seu Canhão de Festas e o Sentido Pinkie."
  },
  {
    "codigo": "mlp_applejack",
    "nome": "Applejack",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Coice de Maçã",
    "nomeAtk2": "Laço de Sweet Apple Acres",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#fdba74",
    "habNome": "Elemento da Honestidade",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Força da terra absorve 40 de dano.",
    "img": "https://static.wikia.nocookie.net/mlp/images/d/d8/Applejack_S01E13_cropped.png/revision/latest/scale-to-width-down/361?cb=20130419182236",
    "som": "",
    "lore": "Portadora do Elemento da Honestidade, trabalhadora incansável da fazenda Sweet Apple Acres."
  },
  {
    "codigo": "mlp_rainbow",
    "nome": "Rainbow Dash",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Arco-Íris Sônico",
    "nomeAtk2": "Voo dos Wonderbolts",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#38bdf8",
    "habNome": "Elemento da Lealdade",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Quebra a barreira do som (+25 ATK).",
    "img": "https://static.wikia.nocookie.net/mlp/images/4/4b/Rainbow_Dash_Wonderbolt_fantasy_cropped_S1E3.png/revision/latest/scale-to-width-down/405?cb=20210206044556",
    "som": "",
    "lore": "Pégaso mais rápida de Equestria, membro dos Wonderbolts e portadora do Elemento da Lealdade."
  },
  {
    "codigo": "mlp_rarity",
    "nome": "Rarity",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 65,
    "atk2": 115,
    "nomeAtk1": "Escudo de Cristais",
    "nomeAtk2": "Explosão de Gemas",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#e9d5ff",
    "habNome": "Elemento da Generosidade",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Diamantes conjurados absorvem 40 de dano.",
    "img": "https://static.wikia.nocookie.net/mlp/images/b/b5/Filly_Rarity_S01E23.png/revision/latest/scale-to-width-down/398?cb=20130808215003",
    "som": "",
    "lore": "Estilista visionária da Boutique Carrossel e portadora do Elemento da Generosidade."
  },
  {
    "codigo": "mlp_fluttershy",
    "nome": "Fluttershy",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 55,
    "atk2": 100,
    "nomeAtk1": "O Olhar",
    "nomeAtk2": "Chamado da Floresta",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#fef08a",
    "habNome": "Elemento da Bondade",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 35,
    "habDesc": "Cuidado gentil restaura 35 HP.",
    "img": "https://static.wikia.nocookie.net/mlp/images/d/d6/Fluttershy_ID_S1E17.png/revision/latest/scale-to-width-down/420?cb=20190410214903",
    "som": "",
    "lore": "Portadora do Elemento da Bondade. Acalma até dragões e mantícoras com sua doçura e \"O Olhar\"."
  },
  {
    "codigo": "mlp_celestia",
    "nome": "Princess Celestia",
    "franchise": "my_little_pony",
    "raridade": "ENTIDADE",
    "hp": 205,
    "atk1": 85,
    "atk2": 145,
    "nomeAtk1": "Erguer o Sol",
    "nomeAtk2": "Explosão Solar",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#fef08a",
    "habNome": "Luz de Canterlot",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 35,
    "habDesc": "Radiação solar restaura 35 HP.",
    "img": "https://static.wikia.nocookie.net/mlp/images/2/2a/Princess_Celestia_ID_S4E01.png/revision/latest/scale-to-width-down/360?cb=20140322224921",
    "som": "",
    "lore": "Co-governante ancestral de Equestria que ergue o sol há mais de mil anos."
  },
  {
    "codigo": "mlp_applebloom",
    "nome": "Apple Bloom",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 135,
    "atk1": 55,
    "atk2": 90,
    "nomeAtk1": "Poção Experimental",
    "nomeAtk2": "Crusaders Unidos!",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 1
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#fde047",
    "habNome": "Busca da Cutie Mark",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "essencia",
    "habValor": 1,
    "habDesc": "Determinação ativa +1 essência.",
    "img": "https://static.wikia.nocookie.net/mlp/images/d/d3/Apple_Bloom_infant_ID_S2E23.png/revision/latest/scale-to-width-down/420?cb=20150721214129",
    "som": "",
    "lore": "Irmã caçula de Applejack e cofundadora das Cutie Mark Crusaders."
  },
  {
    "codigo": "mlp_sweetie",
    "nome": "Sweetie Belle",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 135,
    "atk1": 55,
    "atk2": 90,
    "nomeAtk1": "Nota Encantada",
    "nomeAtk2": "Faísca Unicórnio",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 1
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#fbcfe8",
    "habNome": "Voz Harmoniosa",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "cura",
    "habValor": 25,
    "habDesc": "Canto suave recupera 25 HP.",
    "img": "https://static.wikia.nocookie.net/mlp/images/1/14/Younger_Sweetie_Belle_ID_S4E19.png/revision/latest?cb=20140325035303",
    "som": "",
    "lore": "Unicórnio criativa, cantora talentosa e irmã mais nova de Rarity nas Cutie Mark Crusaders."
  },
  {
    "codigo": "mlp_scootaloo",
    "nome": "Scootaloo",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 135,
    "atk1": 60,
    "atk2": 95,
    "nomeAtk1": "Manobra de Patinete",
    "nomeAtk2": "Turbulência de Asas",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#fdba74",
    "habNome": "Espírito Destemido",
    "habTipo": "ofensiva",
    "habCargaMax": 2,
    "habEfeito": "bonus_atk",
    "habValor": 20,
    "habDesc": "Arrancada ousada dá +20 ATK.",
    "img": "https://static.wikia.nocookie.net/mlp/images/5/5a/Scootaloo_ID_S6E4.png/revision/latest/scale-to-width-down/420?cb=20160411140522",
    "som": "",
    "lore": "Pégaso destemida das Cutie Mark Crusaders que faz acrobacias incríveis em seu patinete."
  },
  {
    "codigo": "mlp_derpy",
    "nome": "Derpy Hooves (Muffins)",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 65,
    "atk2": 105,
    "nomeAtk1": "Entrega de Muffins",
    "nomeAtk2": "Chuva de Nuvens",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "artifize",
        "qtd": 1
      }
    ],
    "corHp": "#cbd5e1",
    "habNome": "Não Sei o Que Deu Errado!",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "comprar",
    "habValor": 3,
    "habDesc": "Entrega inesperada compra +3 itens.",
    "img": "https://static.wikia.nocookie.net/mlp/images/0/05/Derpy_ID_S4E10.png/revision/latest/scale-to-width-down/331?cb=20140131033149",
    "som": "",
    "lore": "Carismática pégaso carteira de Ponyville, famosa por seu amor por muffins."
  },
  {
    "codigo": "mlp_luna",
    "nome": "Princess Luna",
    "franchise": "my_little_pony",
    "raridade": "ENTIDADE",
    "hp": 200,
    "atk1": 85,
    "atk2": 145,
    "nomeAtk1": "Erguer a Lua",
    "nomeAtk2": "Guardiã dos Sonhos",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#818cf8",
    "habNome": "Caminhante Onírica",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Manto estrelado absorve 40 de dano.",
    "img": "https://static.wikia.nocookie.net/mlp/images/1/18/Princess_Luna_ID_S5E04.png/revision/latest/scale-to-width-down/420?cb=20150422172452",
    "som": "",
    "lore": "Princesa da Noite que ergue a lua e protege os pôneis de pesadelos no reino dos sonhos."
  },
  {
    "codigo": "mlp_bigmac",
    "nome": "Big McIntosh",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 190,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Eeyup!",
    "nomeAtk2": "Força de Arado",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#f87171",
    "habNome": "Rocha da Fazenda",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 45,
    "habDesc": "Resistência inabalável dá 45 de escudo.",
    "img": "https://static.wikia.nocookie.net/mlp/images/2/2b/Big_McIntosh_id_S2E17.png/revision/latest?cb=20200816023627",
    "som": "",
    "lore": "Irmão mais velho de Applejack, de poucas palavras mas força física colossal."
  },
  {
    "codigo": "mlp_trixie",
    "nome": "Trixie Lulamoon",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 65,
    "atk2": 110,
    "nomeAtk1": "Bomba de Fumaça",
    "nomeAtk2": "Grande e Poderoso Truque",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#7dd3fc",
    "habNome": "Ilusionismo de Palco",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "enfraquecer",
    "habValor": 20,
    "habDesc": "Confunde a plateia (-20 ATK inimigo).",
    "img": "https://static.wikia.nocookie.net/mlp/images/b/b1/Trixie_ID_S6E6.png/revision/latest/scale-to-width-down/408?cb=20160501114515",
    "som": "",
    "lore": "Mágica itinerante autoproclamada \"A Grande e Poderosa Trixie\", amiga inseparável de Starlight."
  },
  {
    "codigo": "mlp_discord",
    "nome": "Discord",
    "franchise": "my_little_pony",
    "raridade": "ENTIDADE",
    "hp": 205,
    "atk1": 85,
    "atk2": 150,
    "nomeAtk1": "Estalar de Dedos",
    "nomeAtk2": "Chuva de Leite com Chocolate",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 3
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 4
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#fde047",
    "habNome": "Espírito do Caos",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "essencia",
    "habValor": 2,
    "habDesc": "Reescreve as regras (+2 essências ativas).",
    "img": "https://static.wikia.nocookie.net/mlp/images/1/1e/Discord_statue_ID_S2E01.png/revision/latest/scale-to-width-down/238?cb=20131125170233",
    "som": "",
    "lore": "Draconequus e Espírito do Caos e da Desarmonia, capaz de dobrar a realidade com um estalar de dedos."
  },
  {
    "codigo": "mlp_cadance",
    "nome": "Princess Cadance",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 70,
    "atk2": 125,
    "nomeAtk1": "Escudo de Cristal",
    "nomeAtk2": "Magia do Coração",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "artifize",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "artifize",
        "qtd": 1
      }
    ],
    "corHp": "#f9a8d4",
    "habNome": "Império de Cristal",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 35,
    "habDesc": "Poder do amor restaura 35 HP.",
    "img": "https://static.wikia.nocookie.net/mlp/images/6/6f/Princess_Cadance_ID_S4E11.png/revision/latest/scale-to-width-down/377?cb=20140128163901",
    "som": "",
    "lore": "Princesa do Império de Cristal, cuja magia espalha amor e ergue barreiras sobre toda a cidade."
  },
  {
    "codigo": "mlp_chrysalis",
    "nome": "Queen Chrysalis",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Chama Esmeralda",
    "nomeAtk2": "Dreno de Amor",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#4ade80",
    "habNome": "Rainha dos Changelings",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 35,
    "habDesc": "Absorve energia vital e drena 35 HP.",
    "img": "https://static.wikia.nocookie.net/mlp/images/a/a2/Queen_Chrysalis_ID_S9E8.png/revision/latest/scale-to-width-down/321?cb=20190520065817",
    "som": "",
    "lore": "Ex-governante dos Changelings, mestre em disfarces que se alimenta do amor de suas vítimas."
  },
  {
    "codigo": "mlp_sunset",
    "nome": "Sunset Shimmer",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Chama da Empatia",
    "nomeAtk2": "Daydream Shimmer",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#fb923c",
    "habNome": "Leitura de Memórias",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Redenção ardente concede +25 ATK.",
    "img": "https://static.wikia.nocookie.net/mlp/images/a/ab/Sunset_Shimmer_ID_EGDS2.png/revision/latest/scale-to-width-down/209?cb=20171106005307",
    "som": "",
    "lore": "Ex-aluna de Celestia que encontrou redenção e lidera a magia da amizade no mundo humano."
  },
  {
    "codigo": "mlp_starlight",
    "nome": "Starlight Glimmer",
    "franchise": "my_little_pony",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Raio de Equalização",
    "nomeAtk2": "Feitiço Temporal",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#e879f9",
    "habNome": "Prodígio Arcano",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 25,
    "habDesc": "Neutraliza vantagens (-25 ATK inimigo).",
    "img": "https://static.wikia.nocookie.net/mlp/images/d/de/Starlight_Glimmer_ID_S6E2.png/revision/latest/scale-to-width-down/325?cb=20160328141719",
    "som": "",
    "lore": "Unicórnio de talento mágico excepcional e conselheira da Escola da Amizade."
  },
  {
    "codigo": "op_liz",
    "nome": "Elizabeth \"Liz\" Webber",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Análise Forense",
    "nomeAtk2": "Disparo Preciso",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#cbd5e1",
    "habNome": "Cientista da Ordem",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "comprar",
    "habValor": 3,
    "habDesc": "Dedução investigativa compra +3 itens.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/3/34/Elizabeth_crian%C3%A7a_em_Desconjura%C3%A7%C3%A3o_-_Pt._1.png/revision/latest/scale-to-width-down/366?cb=20250910232434&path-prefix=pt-br",
    "som": "",
    "lore": "Cientista forense veterana da Ordo Realitas (Iniciação / O Segredo na Floresta), marcada pelo tempo de Santo Berço."
  },
  {
    "codigo": "op_thiago",
    "nome": "Thiago Fritz",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Tiro de Espingarda",
    "nomeAtk2": "Sacrifício em Santo Berço",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#fdba74",
    "habNome": "Coragem de Jornalista",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Determinação inabalável dá +25 ATK.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/a/a9/Thiago_Inicia%C3%A7%C3%A3o.png/revision/latest/scale-to-width-down/412?cb=20240926222111&path-prefix=pt-br",
    "som": "",
    "lore": "Jornalista investigativo e agente da Ordo Realitas que enfrentou o Parasita de Dimensões em Santo Berço."
  },
  {
    "codigo": "op_daniel",
    "nome": "Daniel Hartmann",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Conto de Terror",
    "nomeAtk2": "Escrita do Medo",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#e2e8f0",
    "habNome": "Escritor Ocultista",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 25,
    "habDesc": "Manifesta medos escritos (-25 ATK inimigo).",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/3/33/Retrato_de_Daniel_Hartmann_em_O_Espreitador_e_Outras_Hist%C3%B3rias.png/revision/latest/scale-to-width-down/315?cb=20241219002912&path-prefix=pt-br",
    "som": "",
    "lore": "Escritor de horror recrutado pela Ordo Realitas cuja imaginação deu forma a criaturas paranormais."
  },
  {
    "codigo": "op_alex",
    "nome": "Alexsander \"Alex\" Kothe",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 150,
    "atk1": 65,
    "atk2": 110,
    "nomeAtk1": "Golpe Improvisado",
    "nomeAtk2": "Memória Fragmentada",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 1
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "corHp": "#93c5fd",
    "habNome": "Sobrevivente da Escola",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 35,
    "habDesc": "Instinto de sobrevivência dá 35 de escudo.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/1/1f/Alex_Inicia%C3%A7%C3%A3o.png/revision/latest/scale-to-width-down/230?cb=20240926222238&path-prefix=pt-br",
    "som": "",
    "lore": "Professor de história envolvido no caso da Escola Nostradamus que lutou para proteger seus amigos."
  },
  {
    "codigo": "op_verissimo",
    "nome": "Veríssimo (Senhor Veríssimo)",
    "franchise": "ordem_paranormal",
    "raridade": "ENTIDADE",
    "hp": 195,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Comando da Ordem",
    "nomeAtk2": "Lâmina da Realidade",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 3
      },
      {
        "tipo": "artifize",
        "qtd": 1
      }
    ],
    "corHp": "#fcd34d",
    "habNome": "Líder da Ordo Realitas",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 45,
    "habDesc": "Experiência veterana absorve 45 de dano.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/c/c8/Arte_de_Ver%C3%ADssimo_em_Sinais_do_Outro_Lado.png/revision/latest/scale-to-width-down/191?cb=20250911160633&path-prefix=pt-br",
    "som": "",
    "lore": "Líder lendário da Ordo Realitas, mentor de gerações de agentes no combate ao Outro Lado."
  },
  {
    "codigo": "op_agatha",
    "nome": "Agatha Volkomenn",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Ritual de Sangue",
    "nomeAtk2": "Troca de Corpos",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#f87171",
    "habNome": "Ocultista da Base",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 30,
    "habDesc": "Ritual carmesim drena 30 HP.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/0/05/Antigo_corpo_de_Agatha_em_Desconjura%C3%A7%C3%A3o.png/revision/latest/scale-to-width-down/315?cb=20210516042623&path-prefix=pt-br",
    "som": "",
    "lore": "Ocultista aliada da Ordo Realitas especialista em rituais de Sangue e itens amaldiçoados."
  },
  {
    "codigo": "op_kaiser",
    "nome": "Cesar / Kaiser (Cohen)",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Hackear Sistema",
    "nomeAtk2": "Cinerária & Chama",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#a78bfa",
    "habNome": "Anjo da Noite",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 35,
    "habDesc": "Ritual destrutivo causa 35 de dano direto.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/b/b1/Cesar_crian%C3%A7a_em_Desconjura%C3%A7%C3%A3o_-_Pt._1.png/revision/latest/scale-to-width-down/185?cb=20250908215652&path-prefix=pt-br",
    "som": "",
    "lore": "Programador prodígio e agente da Ordo Realitas em OSNF e Desconjuração; deu a vida pelos companheiros."
  },
  {
    "codigo": "op_joui",
    "nome": "Joui Jouki",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 85,
    "atk2": 140,
    "nomeAtk1": "Corte de Katana",
    "nomeAtk2": "Máscara da Seita",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#f87171",
    "habNome": "Lâmina do Guerreiro",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 30,
    "habDesc": "Fúria disciplinada concede +30 ATK.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/2/27/Joui_em_Inicia%C3%A7%C3%A3o.png/revision/latest/scale-to-width-down/420?cb=20250911150321&path-prefix=pt-br",
    "som": "",
    "lore": "Ginasta e espadachim da Ordo Realitas que carregou a dor das perdas até o sacrifício final em Calamidade."
  },
  {
    "codigo": "op_arthur",
    "nome": "Arthur Cervero",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Tiro de Sniper",
    "nomeAtk2": "Líder dos Gaudérios",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#fdba74",
    "habNome": "Tiro de Cobertura",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 30,
    "habDesc": "Disparo certeiro causa 30 de dano direto.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/f/fb/Arthur_em_OSNF_-_Pt._1.png/revision/latest/scale-to-width-down/420?cb=20240904150616&path-prefix=pt-br",
    "som": "",
    "lore": "Ex-membro dos Gaudérios Abutres e líder em campo da Equipe Abutres na Ordo Realitas."
  },
  {
    "codigo": "op_deusmorte",
    "nome": "Deus da Morte",
    "franchise": "ordem_paranormal",
    "raridade": "ENTIDADE",
    "hp": 220,
    "atk1": 95,
    "atk2": 155,
    "nomeAtk1": "Lodo Eterno",
    "nomeAtk2": "Espiral do Tempo",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 3
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 4
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#cbd5e1",
    "habNome": "Relíquia da Morte",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 40,
    "habDesc": "Acelera a entropia e drena 40 HP.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/8/8d/Deus_da_Morte_OSNF_-_Pt._2.png/revision/latest/scale-to-width-down/420?cb=20250619121642&path-prefix=pt-br",
    "som": "",
    "lore": "Manifestação suprema do elemento de Morte no Outro Lado, distorcendo o tempo e consumindo vidas em lodo negro."
  },
  {
    "codigo": "op_dante",
    "nome": "Dante",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Decadência",
    "nomeAtk2": "Ritual da Morte",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#fde047",
    "habNome": "Ocultista Marcado",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "essencia",
    "habValor": 2,
    "habDesc": "Invoca sigilos do Outro Lado (+2 essências).",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/8/83/Dante_crian%C3%A7a_em_Desconjura%C3%A7%C3%A3o_-_Pt._1.png/revision/latest/scale-to-width-down/416?cb=20250908210218&path-prefix=pt-br",
    "som": "",
    "lore": "Ocultista de Morte e Conhecimento da Equipe Abutres, em busca de redenção e respostas sobre o paranormal."
  },
  {
    "codigo": "op_erin",
    "nome": "Erin Parker",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 80,
    "atk2": 130,
    "nomeAtk1": "Granada Improvisada",
    "nomeAtk2": "Detonação Caótica",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#fb923c",
    "habNome": "Engenheira de Explosivos",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 35,
    "habDesc": "Explosivo caseiro causa 35 de dano direto.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/7/7f/Erin_em_Desconjura%C3%A7%C3%A3o_-_Pt._1.png/revision/latest/scale-to-width-down/420?cb=20250908210405&path-prefix=pt-br",
    "som": "",
    "lore": "Especialista em explosivos e engenharia da Ordo Realitas em Desconjuração."
  },
  {
    "codigo": "op_beatrice",
    "nome": "Beatrice Portinari",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Memória do Orfanato",
    "nomeAtk2": "Chama da Lembrança",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#fde68a",
    "habNome": "Coragem Florista",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 30,
    "habDesc": "Laços afetivos restauram 30 HP.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/f/fa/Beatrice_crian%C3%A7a_em_Desconjura%C3%A7%C3%A3o_-_Pt._1.png/revision/latest/scale-to-width-down/420?cb=20260211230611&path-prefix=pt-br",
    "som": "",
    "lore": "Agente da Ordo Realitas em Desconjuração que descobriu o passado oculto do Orfanato Santa Menefreda."
  },
  {
    "codigo": "op_luciano",
    "nome": "Luciano / Fernando Carvalho",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 80,
    "atk2": 130,
    "nomeAtk1": "Golpe Duplo",
    "nomeAtk2": "Alma Compartilhada",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#fca5a5",
    "habNome": "Dois em Um",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Alternância de consciência dá 40 de escudo.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/7/76/Luciano_jovem_em_Desconjura%C3%A7%C3%A3o_-_Pt._1.png/revision/latest/scale-to-width-down/420?cb=20250911152535&path-prefix=pt-br",
    "som": "",
    "lore": "Corpo que abrigou simultaneamente Luciano e Fernando durante os eventos da Desconjuração."
  },
  {
    "codigo": "op_gal",
    "nome": "Gal (Gal-Sal)",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 85,
    "atk2": 140,
    "nomeAtk1": "Escriba da Lâmina",
    "nomeAtk2": "Corte da Ereshkigal",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#f87171",
    "habNome": "Líder dos Escriptas",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 30,
    "habDesc": "Lâmina amaldiçoada soma +30 ATK.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/5/50/Gal_Crian%C3%A7a_em_O_Segredo_na_Floresta_-_Pt.2.png/revision/latest/scale-to-width-down/256?cb=20260503165255&path-prefix=pt-br",
    "som": "",
    "lore": "Implacável líder de campo dos Escriptas em Desconjuração e Calamidade, movido por ódio e disciplina."
  },
  {
    "codigo": "op_kian",
    "nome": "Kian",
    "franchise": "ordem_paranormal",
    "raridade": "ENTIDADE",
    "hp": 215,
    "atk1": 95,
    "atk2": 155,
    "nomeAtk1": "Saber Tudo é Perder Tudo",
    "nomeAtk2": "Calamidade Absoluta",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 3
      },
      {
        "tipo": "silicia",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#fde047",
    "habNome": "O Primeiro Ocultista",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "essencia",
    "habValor": 2,
    "habDesc": "Domina todos os rituais (+2 essências ativas).",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/7/7f/Kian_como_Veritus_em_Hexatombe.png/revision/latest/scale-to-width-down/420?cb=20260117132043&path-prefix=pt-br",
    "som": "",
    "lore": "O primeiro ocultista da história (Kushim), que buscou a Desconjuração para erradicar o paranormal à força."
  },
  {
    "codigo": "op_anfitriao",
    "nome": "Anfitrião",
    "franchise": "ordem_paranormal",
    "raridade": "ENTIDADE",
    "hp": 210,
    "atk1": 90,
    "atk2": 150,
    "nomeAtk1": "Jogos do Caos",
    "nomeAtk2": "Coliseu de Energia",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 4
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#e879f9",
    "habNome": "Relíquia de Energia",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 40,
    "habDesc": "Descarga caótica causa 40 de dano direto.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/7/79/Anfitri%C3%A3o.png/revision/latest?cb=20250714095005&path-prefix=pt-br",
    "som": "",
    "lore": "Portador da Relíquia de Energia em Calamidade; imprevisível, teatral e obcecado por jogos mortais."
  },
  {
    "codigo": "op_rubens",
    "nome": "Rubens Naluti",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Bisturi e Ritual",
    "nomeAtk2": "Descarga de Energia",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#38bdf8",
    "habNome": "Médico de Campo",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 40,
    "habDesc": "Tratamento preciso recupera 40 HP.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/b/bf/O_Jogo_do_Anfitri%C3%A3o_-_Token_-_Rubens.png/revision/latest/scale-to-width-down/133?cb=20260519220534&path-prefix=pt-br",
    "som": "",
    "lore": "Médico brilhante e agente da Equipe Abutres em Calamidade, salvando aliados sob pressão extrema."
  },
  {
    "codigo": "op_carina",
    "nome": "Carina Leone",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 170,
    "atk1": 80,
    "atk2": 125,
    "nomeAtk1": "Adagas da Família Leone",
    "nomeAtk2": "Golpe Furtivo",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#f472b6",
    "habNome": "Herdeira Leone",
    "habTipo": "ofensiva",
    "habCargaMax": 2,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Precisão italiana adiciona +25 ATK.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/c/ca/Carina_Leone.jpg/revision/latest/scale-to-width-down/236?cb=20210831223837&path-prefix=pt-br",
    "som": "",
    "lore": "Integrante da Família Leone e agente da Ordo Realitas em Calamidade, ágil e letal com adagas."
  },
  {
    "codigo": "op_milo",
    "nome": "Milo / Miguel Castello",
    "franchise": "ordem_paranormal",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Pincelada da Ilha",
    "nomeAtk2": "Tinta do Segredo",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#7dd3fc",
    "habNome": "Duas Metades",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 30,
    "habDesc": "Equilíbrio interior restaura 30 HP.",
    "img": "https://static.wikia.nocookie.net/ordemparanormal/images/1/1d/Portrait_Milo_em_O_Segredo_na_Ilha.png/revision/latest/scale-to-width-down/181?cb=20220825023601&path-prefix=pt-br",
    "som": "",
    "lore": "Jovem habitante da Ilha de Tipora em O Segredo na Ilha, ligado ao mistério de Miguel e das pinturas."
  },
  {
    "codigo": "mlb_ladybug",
    "nome": "Marinette Dupain-Cheng (Ladybug)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 185,
    "atk1": 75,
    "atk2": 130,
    "nomeAtk1": "Ioiô Mágico",
    "nomeAtk2": "Talismã (Lucky Charm)",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#f87171",
    "habNome": "Miraculous da Criação",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "comprar",
    "habValor": 3,
    "habDesc": "Invoca o objeto exato (+3 itens).",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/8/88/MFC_Horse_Logo_%28S6%29.png/revision/latest/scale-to-width-down/420?cb=20260607215427",
    "som": "",
    "lore": "Guardiã da Caixa dos Miraculous e portadora de Tikki, o Kwami da Criação."
  },
  {
    "codigo": "mlb_catnoir",
    "nome": "Adrien Agreste (Cat Noir)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 80,
    "atk2": 140,
    "nomeAtk1": "Bastão Extensível",
    "nomeAtk2": "Cataclismo",
    "custo1": [
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#4ade80",
    "habNome": "Miraculous da Destruição",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "dano",
    "habValor": 40,
    "habDesc": "Cataclismo destrói defesas (40 de dano direto).",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/2/2a/MFC_Rabbit_Logo_%28S6%29.png/revision/latest/scale-to-width-down/420?cb=20260607215200",
    "som": "",
    "lore": "Parceiro de Ladybug e portador de Plagg, o Kwami da Destruição."
  },
  {
    "codigo": "mlb_rena",
    "nome": "Alya Césaire (Rena Rouge)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 65,
    "atk2": 115,
    "nomeAtk1": "Flauta da Raposa",
    "nomeAtk2": "Miragem",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#fb923c",
    "habNome": "Miraculous da Ilusão",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 25,
    "habDesc": "Ilusão engana o rival (-25 ATK).",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/a/ad/Rena_Rouge_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20250509183652",
    "som": "",
    "lore": "Criadora do Ladyblog e portadora de Trixx, o Kwami da Ilusão."
  },
  {
    "codigo": "mlb_carapace",
    "nome": "Nino Lahiffe (Carapace)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 65,
    "atk2": 110,
    "nomeAtk1": "Escudo Arremessado",
    "nomeAtk2": "Proteção (Shell-ter)",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 3
      },
      {
        "tipo": "artifize",
        "qtd": 1
      }
    ],
    "corHp": "#86efac",
    "habNome": "Miraculous da Proteção",
    "habTipo": "defensiva",
    "habCargaMax": 2,
    "habEfeito": "escudo",
    "habValor": 45,
    "habDesc": "Cúpula verde absorve 45 de dano.",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/a/ad/Carapace_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20261025150603",
    "som": "",
    "lore": "DJ, melhor amigo de Adrien e portador de Wayzz, o Kwami da Proteção."
  },
  {
    "codigo": "mlb_bunnyx",
    "nome": "Alix Kubdel (Bunnyx)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 175,
    "atk1": 75,
    "atk2": 135,
    "nomeAtk1": "Guarda-Chuva Temporal",
    "nomeAtk2": "Toca do Tempo (Burrow)",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#7dd3fc",
    "habNome": "Miraculous da Evolução",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "essencia",
    "habValor": 2,
    "habDesc": "Acessa a linha temporal (+2 essências ativas).",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/6/6b/Bunnyx_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20260330193333",
    "som": "",
    "lore": "Guardiã do tempo e portadora de Fluff, o Kwami da Evolução."
  },
  {
    "codigo": "mlb_viperion",
    "nome": "Luka Couffaine (Viperion)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 170,
    "atk1": 70,
    "atk2": 120,
    "nomeAtk1": "Lira Harmônica",
    "nomeAtk2": "Segunda Chance",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 1
      }
    ],
    "corHp": "#2dd4bf",
    "habNome": "Miraculous da Intuição",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 40,
    "habDesc": "Volta no tempo e restaura 40 HP.",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/5/54/Viperion_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20261114065258",
    "som": "",
    "lore": "Músico calmo e portador de Sass, o Kwami da Intuição, capaz de rebobinar o combate."
  },
  {
    "codigo": "mlb_pegasus",
    "nome": "Max Kanté (Pegasus)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Ferradura Bumerangue",
    "nomeAtk2": "Viagem (Voyage)",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 2
      }
    ],
    "corHp": "#cbd5e1",
    "habNome": "Miraculous da Teletransportação",
    "habTipo": "ativa",
    "habCargaMax": 2,
    "habEfeito": "comprar",
    "habValor": 2,
    "habDesc": "Abre portal estratégico (+2 itens).",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/b/b3/Pegasus_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20260329231610",
    "som": "",
    "lore": "Gênio da tecnologia, criador de Markov e portador de Kaalki, o Kwami da Teletransportação."
  },
  {
    "codigo": "mlb_kingmonkey",
    "nome": "Kim Lê Chiến (King Monkey)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 75,
    "atk2": 120,
    "nomeAtk1": "Bastão Ruyi",
    "nomeAtk2": "Alvoroço (Uproar)",
    "custo1": [
      {
        "tipo": "transicao",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "corHp": "#fde047",
    "habNome": "Miraculous da Zombaria",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 30,
    "habDesc": "Desorganiza poderes rivais (-30 ATK).",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/6/60/Kim_L%C3%AA_Chi%E1%BA%BFn-Ature_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20250511134228",
    "som": "",
    "lore": "Atleta competitivo e portador de Xuppu, o Kwami da Zombaria, que anula superpoderes."
  },
  {
    "codigo": "mlb_tigress",
    "nome": "Juleka Couffaine (Purple Tigress)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Boleadeira de Pantera",
    "nomeAtk2": "Colisão (Clout)",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 3
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "corHp": "#c084fc",
    "habNome": "Miraculous da Exaltação",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 30,
    "habDesc": "Soco de impacto amplifica +30 ATK.",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/e/e4/Purple_Tigress_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20260329231424",
    "som": "",
    "lore": "Irmã gêmea de Luka e portadora de Roarr, o Kwami da Exaltação, dona de um golpe explosivo."
  },
  {
    "codigo": "mlb_pigella",
    "nome": "Rose Lavillant (Pigella)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 60,
    "atk2": 105,
    "nomeAtk1": "Pandeiro Radiante",
    "nomeAtk2": "Presente (Gift)",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "artifize",
        "qtd": 2
      }
    ],
    "corHp": "#fbcfe8",
    "habNome": "Miraculous do Júbilo",
    "habTipo": "passiva",
    "habCargaMax": 3,
    "habEfeito": "cura",
    "habValor": 35,
    "habDesc": "Revela o maior desejo e cura 35 HP.",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/d/dc/Pigella_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20261115133456",
    "som": "",
    "lore": "Otimista e generosa, portadora de Daizzi, o Kwami do Júbilo."
  },
  {
    "codigo": "mlb_caprikid",
    "nome": "Nathaniel Kurtzberg (Caprikid)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 155,
    "atk1": 70,
    "atk2": 115,
    "nomeAtk1": "Pincel Mágico",
    "nomeAtk2": "Gênese (Genesis)",
    "custo1": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "fervor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 2
      }
    ],
    "corHp": "#fdba74",
    "habNome": "Miraculous da Paixão",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "comprar",
    "habValor": 2,
    "habDesc": "Cria qualquer objeto imaginado (+2 itens).",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/a/aa/Caprikid_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20260421131739",
    "som": "",
    "lore": "Ilustrador criativo e portador de Ziggy, o Kwami da Paixão."
  },
  {
    "codigo": "mlb_vesperia",
    "nome": "Zoé Lee (Vesperia)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 160,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Pião da Abelha",
    "nomeAtk2": "Ferroada (Venom)",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 3
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "corHp": "#fde047",
    "habNome": "Miraculous da Ação",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "enfraquecer",
    "habValor": 25,
    "habDesc": "Imobiliza o oponente (-25 ATK).",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/3/3a/Vesperia_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20260828142409",
    "som": "",
    "lore": "Gentil e determinada, portadora de Pollen, o Kwami da Ação."
  },
  {
    "codigo": "mlb_argos",
    "nome": "Félix Fathom (Argos)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Leque de Pavão",
    "nomeAtk2": "Amokização",
    "custo1": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "fervor",
        "qtd": 2
      },
      {
        "tipo": "artifize",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "corHp": "#818cf8",
    "habNome": "Miraculous da Emoção",
    "habTipo": "ativa",
    "habCargaMax": 3,
    "habEfeito": "essencia",
    "habValor": 2,
    "habDesc": "Conjura sentimonstro (+2 essências ativas).",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/a/a7/Argos_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20251022142351",
    "som": "",
    "lore": "Estrategista brilhante e portador de Duusu, o Kwami da Emoção."
  },
  {
    "codigo": "mlb_chrysalis",
    "nome": "Lila Rossi / Cerise Bianca (Chrysalis)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Trama de Mentiras",
    "nomeAtk2": "Ultrakumatização",
    "custo1": [
      {
        "tipo": "vetor",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "silicia",
        "qtd": 3
      },
      {
        "tipo": "fervor",
        "qtd": 2
      }
    ],
    "corHp": "#c084fc",
    "habNome": "Miraculous da Transmissão",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "drenar",
    "habValor": 35,
    "habDesc": "Manipula emoções e drena 35 HP.",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/7/75/Chrysalis_Square.png/revision/latest/scale-to-width-down/420?cb=20261114122230",
    "som": "",
    "lore": "Manipuladora astuta que assumiu o Miraculous da Borboleta (Nooroo) como nova vilã."
  },
  {
    "codigo": "mlb_nathalie",
    "nome": "Nathalie Sancoeur",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 165,
    "atk1": 75,
    "atk2": 125,
    "nomeAtk1": "Leque de Mayura",
    "nomeAtk2": "Sentimonstro Guardião",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "vetor",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "silicia",
        "qtd": 2
      }
    ],
    "corHp": "#93c5fd",
    "habNome": "Estratégia Fria",
    "habTipo": "defensiva",
    "habCargaMax": 3,
    "habEfeito": "escudo",
    "habValor": 40,
    "habDesc": "Guardião conjurado absorve 40 de dano.",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/d/de/Nathalie_Sancoeur_Square.png/revision/latest/scale-to-width-down/420?cb=20230310161252",
    "som": "",
    "lore": "Assistente leal e antiga portadora do Miraculous do Pavão como Mayura."
  },
  {
    "codigo": "mlb_ryuko",
    "nome": "Kagami Tsurugi (Ryuko)",
    "franchise": "miraculous",
    "raridade": "BASICO",
    "hp": 180,
    "atk1": 80,
    "atk2": 135,
    "nomeAtk1": "Espada Elemental",
    "nomeAtk2": "Dragão de Água, Vento e Raio",
    "custo1": [
      {
        "tipo": "distincao",
        "qtd": 2
      },
      {
        "tipo": "transicao",
        "qtd": 1
      }
    ],
    "custo2": [
      {
        "tipo": "transicao",
        "qtd": 3
      },
      {
        "tipo": "distincao",
        "qtd": 2
      }
    ],
    "corHp": "#f87171",
    "habNome": "Miraculous da Perfeição",
    "habTipo": "ofensiva",
    "habCargaMax": 3,
    "habEfeito": "bonus_atk",
    "habValor": 25,
    "habDesc": "Domínio elemental concede +25 ATK.",
    "img": "https://static.wikia.nocookie.net/lady-bug/images/a/a7/Ryuko_%28S6%29_Square.png/revision/latest/scale-to-width-down/420?cb=20260325181033",
    "som": "",
    "lore": "Campeã de esgrima e portadora de Longg, o Kwami da Perfeição."
  }
];
