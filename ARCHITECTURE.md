# Arquitetura do O-DIRÃ

O **O-DIRÃ** é um ecossistema criativo **local-first com sincronização em nuvem**, construído com **React 19**, **TypeScript** (tipagem estrita), **Vite 8**, **Tailwind CSS 4**, **Three.js** e **Firebase** (Auth + Firestore).

---

## 1. Árvore de Pastas

```text
O-Dira/
├── firestore.rules               # Regras de segurança Firestore (cofre, espaços, chat, convites e book_chunks)
├── firebase-blueprint.json       # Esquema de referência das coleções Firebase
├── package.json                  # Dependências enxutas (Vite ^8.3.0, esbuild ^0.28.0)
├── public/                       # Assets públicos (favicon.ico)
└── src/
    ├── App.tsx                   # Shell enxuto (~370 linhas) com carregamento lazy dos módulos e fundos SVG
    ├── main.tsx                  # Ponto de entrada React + ErrorBoundary
    ├── index.css                 # Tokens de tema (--cg-*) e estilos base Tailwind 4
    ├── types/
    │   ├── index.ts              # Barrel de tipagem centralizada
    │   ├── vault.ts              # VaultDatabase, Espaços, Módulos, Ativos, Grafo, Livros, Jogos, Timeline VFX
    │   └── customization.ts      # Inspetor visual Alt+Clique (cor, borda, raio, opacidade, glassmorphism)
    ├── hooks/
    │   └── useVaultApp.ts        # Estado global do cofre, hidratação, sync Firebase/Pasta Local e CRUD
    ├── services/
    │   ├── firebaseService.ts    # Facade: Auth Google, Firestore sync, Chat Global e upload/download em chunks de livros
    │   ├── firebaseClient.ts     # Inicialização singleton Firebase App/Auth/Firestore
    │   ├── firebaseAuth.ts       # Login Google e persistência de espaços/cofre na nuvem
    │   ├── chatService.ts        # Chat Global em tempo real com anexos intermodulares e convites dos 14 jogos
    │   ├── storageService.ts     # Facade: IndexedDB, Pasta Local (FS Access API), backup .json e limpeza de órfãos
    │   └── crossModuleService.ts # Ativos intermodulares, Wiki-links [[...]], Backlinks e envio para a Galeria
    ├── store/
    │   ├── vaultDb.ts            # IndexedDB do cofre estruturado (cosmografo_local_vault) + migrações
    │   ├── blobDb.ts             # IndexedDB de mídias/áudios/livros (tugura_blobs_v1) com cache LRU
    │   └── localFolderDb.ts      # File System Access API (odira-cofre.json + arquivos/)
    ├── components/
    │   ├── CommandPalette.tsx    # Paleta global Ctrl+K (espaços, 6 módulos, notas, livros, galeria, faixas, 14 jogos, ações)
    │   ├── ThematicBackground.tsx# 10 fundos vetoriais em SVG puro por contexto
    │   ├── CustomizationProvider.tsx / CustomizationInspector.tsx # Modo Edição Alt+Clique global e nos workspaces
    │   ├── ConfirmDialog.tsx     # Diálogo de confirmação reutilizável
    │   ├── GlobalChatModal.tsx   # Chat Global em tempo real com anexos e convites
    │   ├── SettingsModal.tsx     # Configurações Avançadas em 8 abas
    │   └── <subpastas de UI>/    # Componentes especializados por domínio (visual, avatar, studio, wordcraft, library, universe, music, arkanyamon, casual, calendar)
    ├── modules/
    │   ├── visual/index.tsx      # Entry point lazy do Módulo Visual
    │   ├── literario/index.tsx   # Roteador lazy do Módulo Literário (Biblioteca, Documentos, Worldbuilding, Personagens, Grafo)
    │   ├── musico/index.tsx      # Entry point lazy do Módulo Músico
    │   ├── cinematico/index.tsx  # Entry point lazy do Módulo Cinemático
    │   ├── casual/
    │   │   ├── index.tsx         # Entry point lazy do Módulo Casual (Hub + 14 jogos)
    │   │   └── games/            # Jogos clássicos/arcade modularizados (ChessGame, TicTacToeGame, MemoryGame, SnakeGame, DinoRunGame, TowerDefenseGame)
    │   └── pontual/index.tsx     # Roteador do Módulo Pontual (Hoje, Calendário, Afazeres, Hub de Estudos)
    ├── data/                     # Defaults de configuração, formatos de espaço/módulo e bibliotecas base
    └── utils/                    # Lógica pura testável + suíte de testes unitários (*.test.ts)
```

---

## 2. Fluxo Híbrido de Persistência (Local-First + Cloud Sync)

O O-DIRÃ combina **4 camadas de armazenamento** coordenadas por [`useVaultApp.ts`](src/hooks/useVaultApp.ts), [`storageService.ts`](src/services/storageService.ts) e [`firebaseService.ts`](src/services/firebaseService.ts):

```text
Estado React (useVaultApp)
   │
   ├──(debounce 120ms)──▶ IndexedDB Estruturado (`cosmografo_local_vault`)
   │                         └── Espaços, notas, timelines, mapas, cenas 3D, jogos, preferências
   │
   ├──(sob demanda)─────▶ IndexedDB de Blobs (`tugura_blobs_v1`, cache LRU)
   │                         └── Imagens da Galeria, PDFs/EPUBs, áudios WAV/WebM, modelos 3D, quadros da Lousa
   │
   ├──(debounce 1200ms)─▶ Pasta Local no PC (File System Access API)
   │                         └── `odira-cofre.json` + subpasta `arquivos/` (sincronização direta em disco)
   │
   └──(auto-sync cloud)─▶ Firebase Firestore (`users/{uid}/...`)
                             ├── `vault/meta` & `spaces/{spaceId}` (cofre e espaços)
                             ├── `book_chunks/{bookId}_p_NNN` (upload/download fragmentado em chunks base64 de 520 KB, até 120 partes)
                             └── `global_chat/*` (mensagens, anexos intermodulares e convites de jogo)
```

### Backups & Higiene
- **Exportação / Restauração `.json`:** `exportVaultBackupJson` e `parseImportedVaultJson` em `storageService.ts`.
- **Limpeza de Órfãos:** `collectReferencedBlobIds` varre galeria, livros, faixas, projetos de vídeo, mapas, personagens, cenas 3D (`externalBlobId`) e lousas; `pruneVaultOrphanBlobs` remove blobs não referenciados do IndexedDB.

---

## 3. Arquitetura dos 6 Módulos e Evoluções (Fase 5)

### 3.1 Módulo Visual (`src/modules/visual`)
- **MoodBoard (Milanote / Miro):** guias magnéticas de alinhamento (snap guides), seleção múltipla por caixa de arraste (marquee), setas conectoras com rótulos editáveis, quadros/seções redimensionáveis (`frames`) e minimapa interativo.
- **Criador de Personagens SVG (Picrew / Gacha Life 2):** ajuste fino por camada (`layerTransforms`: X/Y, escala, rotação, inclinação e espelhamento assimétrico), paletas harmônicas coordenadas, presets rápidos e aleatorizador inteligente. Exporta para a Galeria e vincula-se às fichas do Literário.
- **PhotoCraft & Pintura (Krita / Photoshop):** modos de mesclagem reais (`source-over`, `multiply`, `screen`, `overlay`), opacidade/visibilidade por camada, estabilizador de traço, espelhamento simétrico em tempo real e camadas de ajuste não-destrutivas (Brilho/Contraste, Matiz/Saturação).
- **VectorCraft (Illustrator / Inkscape):** edição de nós com alças Bézier visíveis, operações booleanas (unir/subtrair formas), alinhamento de objetos e exportação limpa em `.svg` ou `.png` transparente.
- **Estúdio 3D (PoseMy.art):** Manequim Escultórico Articulado 100% procedural em Three.js (estilos Realista, Anime, Animal e Geométrico), pose direta nos membros, FK, controle individual dos 5 dedos por mão, gizmos visuais de rotação/translação, presets de câmera + FOV, 3 luzes de estúdio (Key/Fill/Rim com temperatura em Kelvin e intensidade), botão **Espelhar Pose** (1 clique) e exportação de mapas **Render PNG, OpenPose, Depth Map, Normal Map e Canny Edges**, com `dispose` completo de geometrias/materiais/renderers.

### 3.2 Módulo Literário (`src/modules/literario`)
- **WordCraft (Notion / Obsidian / Google Docs):** menu de comandos por barra (`/`), atalhos Markdown (`#`, `-`, `>`, `[]`), Wiki-links (`[[Nome]]`) com autocompletar intermodular via `crossModuleService`, barra de status editorial (palavras, caracteres, páginas estimadas e tempo de leitura) e Modo Foco / Máquina de Escrever.
- **Biblioteca:** estantes personalizadas, leitor de PDF/EPUB/TXT/MD com anotações, progresso automático de leitura, marca-páginas coloridos, extração rápida de trechos destacados para notas do WordCraft e sincronização fragmentada em chunks no Firestore.
- **Worldbuilding (WorldAnvil):** Mapas Interativos com régua de distância entre dois pontos, camadas alternáveis (Político, Relevo, Rotas) e popover de pré-visualização no hover de alfinetes; Cronologia com eras paralelas e filtros por personagem/local.
- **Personagens & Grafo Intermodular (Obsidian):** painel de **Backlinks** no rodapé das fichas e documentos; Grafo com modo **Grafo Local** (1 ou 2 graus de conexão), agrupamento por cores de módulo e física estabilizada sem sobreposição de rótulos.

### 3.3 Módulo Músico (`src/modules/musico`)
- **Sequenciador (FL Studio):** matriz de 16 passos com controle de **Swing**, seletor de escala musical (Maior, Menor, Pentatônica, Lo-fi), volume e pan individuais por trilha, exportação `.wav` e envio direto ao SoundCraft.
- **SoundCraft (Audacity):** importação MP3/WAV/OGG e gravação via microfone, **fade-in / fade-out** arrastáveis nas pontas da onda, normalização automática de ganho (-1 dBFS), controle de pitch/velocidade, pré-escuta em loop e EQ de 3 bandas.
- **DAW Multipista & Álbuns em Vinil:** régua de compassos com snap na grade, automação de volume por faixa, controles **Solo (S)** e **Mute (M)** e braço/agulha animado (`VinylTonearmSvg`) sincronizado com play/pause no toca-discos.

### 3.4 Módulo Cinemático (`src/modules/cinematico`)
- **FilmCraft Timeline (CapCut):** snapping magnético entre cortes e playhead, ferramenta lâmina (`B`) para dividir clipes, velocidade de reprodução (`0.5x` a `4x`), estilos pré-prontos de legendas dinâmicas e exportação em WebM com liberação de `MediaRecorder`, `requestAnimationFrame` e `ObjectURL`.
- **Motion & VFX (After Effects):** curvas de interpolação nos keyframes (`Linear`, `Ease In`, `Ease Out`, `Ease In-Out`) com pré-visualização da curva, alças transformáveis diretamente sobre o canvas (escala, rotação e âncora) e pilha de filtros em tempo real (vinheta, aberração cromática, desfoque, grão de filme e LUTs de cor).

### 3.5 Módulo Casual (`src/modules/casual`)
- **Hub Sala de Jogos:** carregamento lazy dos 14 jogos divididos em **Destaques (1–4)** e **Arcade, Estratégia & Tabuleiro (5–14)**, com recordes e retorno rápido.
- **Arkanyamon TCG:** curva de essência/custo no construtor de baralhos, brilho holográfico 3D ao inclinar cartas raras, histórico compacto de jogadas na Arena 2P e oponente Bot solo.
- **Pocket Routes (Kanto 151):** indicador de efetividade de tipo em batalha, encontros Shiny raros com estrela na Pokédex, barra de progresso de captura por rota e gerenciamento de equipe ativa (até 6 Pokémon) + armazenamento no PC.
- **Fogo & Água:** física refinada em `fireWaterLogic.ts` com *coyote time* e *jump buffering*, gemas elementais com classificação por tempo/coleta e partículas de água/lava.
- **Minecraft 3D:** hotbar de 9 slots (`1`–`9`), ciclo dia/noite, contorno wireframe no bloco mirado, salvamento/carregamento de mundos no armazenamento local e `dispose` seguro do renderer Three.js.
- **Portaria D.D.D.:** carimbos físicos animados (**APROVADO** / **NEGADO**), comparação de foto lado a lado com a Pasta de Moradores e modo Lupa para pistas sutis (manchas de tinta/borrão no selo e divergências de ID).
- **FNAF UCN (+ Crie sua Pizzaria):** breakdown de drenagem de energia por sistema (Portas, Duto, Câmeras), estática visual CCTV com scanlines e burst ao trocar de câmera, seletor de IA `0–20` por animatrônico com recorde UCN e fechamento seguro do `AudioContext` no unmount.
- **Xadrez & Clássicos:** notação algébrica do histórico de lances, peças capturadas com saldo de material e destaques visuais de xeque e último movimento.

### 3.6 Módulo Pontual (`src/modules/pontual`)
- **Início & Calendário (Samsung Calendar):** alternância entre visão Mensal, Semanal e Agenda Diária, barras contínuas para eventos de múltiplos dias e contagem regressiva para próximas Provas e Entregas.
- **Afazeres (TickTick / Notion):** Timer Pomodoro integrado (`25/5 min`) vinculável a qualquer tarefa, subtarefas recolhíveis e filtros `Para Hoje / Atrasados / Sem Prazo`.
- **Hub de Estudos & Lousa (Excalidraw):** quadro infinito com pan/zoom suave, traço vetorial suavizado, formas geométricas rápidas (retângulo, círculo, seta), post-its, texto livre e exportação direta para a Galeria ou Materiais de Estudo; destaque automático da aula atual/próxima em Horários e Professores.

---

## 4. Atalhos de Teclado

| Contexto | Atalho | Ação |
| --- | --- | --- |
| **Global** | `Ctrl + K` / `Cmd + K` | Abrir Paleta de Comandos global |
| **Global** | `Ctrl + Shift + N` | Criar novo documento / nota rápida |
| **Global & Workspaces** | `Alt + Clique` | Abrir Inspetor de Customização visual do elemento |
| **WordCraft (Literário)** | `/` | Abrir menu de inserção rápida de blocos |
| **WordCraft (Literário)** | `[[` | Autocompletar Wiki-links intermodulares |
| **WordCraft (Literário)** | `#`, `-`, `>`, `[]` | Atalhos Markdown de cabeçalho, lista, citação e tarefa |
| **PhotoCraft (Visual)** | `B` / `E` / `G` / `I` | Pincel / Borracha / Balde / Conta-gotas |
| **PhotoCraft (Visual)** | `Ctrl + Z` / `Ctrl + Y` | Desfazer / Refazer traço |
| **FilmCraft (Cinemático)** | `B` | Ferramenta Lâmina (dividir clipe no playhead) |
| **Minecraft 3D (Casual)** | `1` – `9` | Selecionar slot da hotbar |
| **FNAF UCN (Casual)** | `A` / `D` / `W` / `F` / `Espaço` | Porta E / Porta D / Duto / Máscara / Câmeras |
| **Lousa (Pontual)** | `Espaço + Arrastar` / `Roda do mouse` | Pan e Zoom suave no quadro infinito |
