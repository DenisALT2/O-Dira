# Arquitetura do O-DIRÃ

O **O-DIRÃ** é um ecossistema criativo **local-first com sincronização em nuvem**, construído com **React 19**, **TypeScript** (tipagem estrita, zero `any`), **Vite 8**, **Tailwind CSS 4**, **Three.js** e **Firebase** (Auth + Firestore).

---

## 1. Árvore de Pastas

```text
O-Dira/
├── firestore.rules               # Regras de segurança Firestore (cofre, espaços, chat, convites e book_chunks)
├── firebase-blueprint.json       # Esquema de referência das coleções Firebase
├── package.json                  # Dependências enxutas (Vite ^8.3.0, esbuild ^0.28.0)
├── public/                       # Assets públicos (favicon.ico)
└── src/
    ├── App.tsx                   # Shell enxuto com hierarquia isolada de 4 camadas de fundo e carregamento lazy
    ├── main.tsx                  # Ponto de entrada React + ErrorBoundary
    ├── index.css                 # Tokens de tema (--cg-*), translucidez glassmorphism e estilos Tailwind 4
    ├── types/
    │   ├── index.ts              # Barrel de tipagem centralizada
    │   └── vault.ts              # VaultDatabase, AppSettings, Espaços, Módulos, Ativos, Grafo, Livros, Jogos, VFX
    ├── hooks/
    │   └── useVaultApp.ts        # Estado global do cofre, hidratação, sync Firebase/Pasta Local e CRUD
    ├── services/
    │   ├── firebaseService.ts    # Auth Google, Firestore sync, Chat Global e upload/download em chunks de livros
    │   ├── storageService.ts     # IndexedDB, Pasta Local (FS Access API), backup .json, órfãos e sanitizeAssetUrl
    │   └── crossModuleService.ts # Ativos intermodulares, Wiki-links [[...]], Backlinks e envio para a Galeria
    ├── store/
    │   ├── vaultDb.ts            # IndexedDB estruturado (cosmografo_local_vault) + migrações
    │   ├── blobDb.ts             # IndexedDB de mídias/áudios/livros (tugura_blobs_v1) com cache LRU
    │   └── localFolderDb.ts      # File System Access API (odira-cofre.json + arquivos/)
    ├── components/
    │   ├── ui/index.tsx          # Design System unificado (UiButton, UiInput, UiSelect, UiBadge, UiCard, UiTabs, UiModal)
    │   ├── ContextMenu.tsx       # Menu de contexto global flutuante (Shift + Botão Direito preserva menu nativo)
    │   ├── CommandPalette.tsx    # Paleta global Ctrl+K (espaços, 6 módulos, notas, livros, galeria, faixas, 14 jogos)
    │   ├── ThematicBackground.tsx# 10 fundos vetoriais em SVG puro (Camada 2 z-[2])
    │   ├── CustomizationProvider.tsx # Inspetor Alt+Clique (borderStyle, borderGlow, reset individual, fontes/glass)
    │   ├── SettingsView.tsx      # 8 abas + 6 Temas Prontos Curados + Exportar/Importar Tema .json
    │   ├── ConfirmDialog.tsx     # Diálogo de confirmação reutilizável
    │   └── <subpastas de UI>/    # Views especializadas (visual, avatar, studio, wordcraft, library, universe, music, arkanyamon, casual, calendar, chat)
    ├── modules/
    │   ├── visual/index.tsx      # Entry point lazy do Módulo Visual
    │   ├── literario/index.tsx   # Roteador lazy do Módulo Literário
    │   ├── musico/index.tsx      # Entry point lazy do Módulo Músico
    │   ├── cinematico/index.tsx  # Entry point lazy do Módulo Cinemático
    │   ├── casual/
    │   │   ├── index.tsx         # Entry point lazy do Módulo Casual (Hub + 14 jogos)
    │   │   └── games/            # Jogos clássicos/arcade modularizados (Chess, TicTacToe, Memory, Snake, DinoRun, TowerDefense)
    │   └── pontual/index.tsx     # Roteador do Módulo Pontual
    ├── data/                     # Defaults, 6 Temas Curados (CURATED_THEMES), formatos de espaço e bibliotecas base
    └── utils/                    # Lógica pura testável (assetUrlSanitizer, musicLogic, fireWaterLogic, etc.) + 17 arquivos *.test.ts
```

---

## 2. Hierarquia de Camadas da Área de Trabalho & Persistência Híbrida

### 2.1 Camadas de Fundo (`<main className="relative isolate bg-[var(--cg-bg)]">`)
- **Camada 0 (Base):** Cor base do tema (`--cg-bg`).
- **Camada 1 (`z-[1]`, `pointer-events-none`):** Fundo personalizado do espaço/módulo (cor sólida, gradiente ou imagem + blur + scrim).
- **Camada 2 (`z-[2]`, `pointer-events-none`):** `ThematicBackground.tsx` em SVG puro acima da cor/gradiente/imagem base com contraste calibrado.
- **Camada 3 (`z-10`, `bg-transparent`):** Conteúdo interativo dos 6 módulos, com painéis translúcidos (`backdrop-blur`) quando há fundo personalizado ativo.

### 2.2 Persistência Híbrida e Segurança de Mídia
- **IndexedDB Estruturado** (`cosmografo_local_vault`, debounce 120ms) + **IndexedDB de Blobs** (`tugura_blobs_v1`, LRU).
- **Pasta Local no PC** (File System Access API: `odira-cofre.json` + `arquivos/`, debounce 1200ms).
- **Firebase Cloud Sync** (`users/{uid}/vault/meta`, `spaces/{id}`, `book_chunks/{bookId}_p_NNN` em partes de 520 KB, e `global_chat/*`).
- **Sanitização de URLs (`sanitizeAssetUrl`):** bloqueia `file://`, caminhos Windows (`C:\`, UNC) e POSIX (`/Users/`, `/home/`) exibindo aviso amigável global via evento `odira:blocked-asset-url`.

---

## 3. Sistema Global de UI, Personalização & Menu de Contexto

- **Design System (`src/components/ui/index.tsx`):** `UiButton`, `UiInput`, `UiSelect`, `UiBadge`, `UiCard`, `UiTabs`, `UiModal` com alturas e estados padronizados.
- **Temas Prontos Curados (1 clique):** *Obsidian Padrão, Cosmos Roxo, Pergaminho Quente, Cyber Neon, Estúdio Claro* e *Alto Contraste*, além de fontes separadas (Títulos vs Interface), escala global de espaçamento (`Compacto / Padrão / Confortável`), slider de desfoque *glassmorphism* (0–24px) e **Exportar / Importar Tema `.json`**.
- **Inspetor `Alt + Clique`:** inclui `borderStyle` (`solid / dashed / double`), brilho externo na borda (`borderGlow`) e botão de reset individual por elemento.
- **Menu de Contexto Global (`ContextMenu.tsx`):** menu flutuante sensível ao contexto em Sidebar, Visual, Literário, Músico, Cinemático e Pontual (segure **`Shift + Botão Direito`** para acessar o menu nativo do navegador).

---

## 4. Arquitetura dos 6 Módulos

### 4.1 Módulo Visual (`src/modules/visual`)
- **MoodBoard, PhotoCraft & VectorCraft:** zoom centrado na posição do cursor (`onWheel`), histórico visual navegável (`Ctrl+Z/Y`), guias magnéticas, seleção por marquee, modos de mesclagem, estabilizador, simetria, edição Bézier/booleanas e menus de contexto.
- **Estúdio 3D (`Visual3DView.tsx`):** Manequim Escultórico Articulado procedural otimizado — arraste de ossos/gizmos desacoplado do React `setState` via `useRef` (`jointPivotMapRef`), `pixelRatio` adaptativo (`<= 1.5`, `0.85` durante movimento), *contact shadow* leve no chão, malhas de 12–16 segmentos com normais suavizadas, `dispose()` completo no unmount, `OrbitControls` responsivo (`dampingFactor = 0.12`), 3 luzes Kelvin, espelhar pose e mapas Render PNG / OpenPose / Depth / Normal / Canny.
- **Criador de Avatar (`AvatarSvg.tsx` / `CharacterStudioView.tsx`):** desenho cartunesco proporcional sobre âncoras anatômicas rígidas (`AVATAR_ANCHORS`), *line-art* uniforme, *cel-shading* suave, brilhos duplos nos olhos, UI compacta com miniaturas SVG e gerador harmônico.

### 4.2 Módulo Literário (`src/modules/literario`)
- **WordCraft:** menu `/`, atalhos Markdown, `[[wiki-links]]` com **popover de pré-visualização no hover**, **meta diária de palavras** com barra de progresso, **templates de 1 clique** (Capítulo, Ficha, Cena/Roteiro, Pesquisa), Modo Foco e menu de contexto.
- **Biblioteca:** leitor PDF/EPUB/TXT/MD com worker Vite (`?url`), anotações, **busca interna por texto com destaque e salto de página**, progresso automático, marcadores coloridos, extração de trechos e sync em chunks no Firestore.
- **Worldbuilding, Personagens & Grafo:** Mapas com régua/camadas/popover, Cronologia paralela, Backlinks e Grafo Local (1–2 graus).

### 4.3 Módulo Músico (`src/modules/musico`)
- **Estúdio separado em 3 abas dedicadas:**
  1. **Sequenciador:** matriz de 16 passos, BPM, Swing, Escalas musicais, **5 presets** (*Lo-fi, House, Trap, Synthwave, Chiptune*), volume/pan por canal, exportação `.WAV` e envio direto para SoundCraft ou DAW.
  2. **SoundCraft (Estúdio de Áudio):** importação MP3/WAV/OGG, gravação WebM, forma de onda interativa, aparar, fade-in/out, normalização PCM, EQ de 3 bandas e salvamento em Álbum Vinil ou Pasta de SFX.
  3. **DAW Multipista & Piano-Roll:** régua de compassos com snap, Solo (`S`), Mute (`M`), automação de volume e importação direta do Sequenciador/SoundCraft/Álbuns.
- **Menu de contexto** em canais, faixas, SoundCraft, DAW e discos de vinil (com braço animado `VinylTonearmSvg`).

### 4.4 Módulo Cinemático (`src/modules/cinematico`)
- **FilmCraft:** *scrubbing* contínuo via `requestAnimationFrame` + pointer capture, snapping magnético, lâmina (`B`), velocidade `0.5x–4x`, **4 presets de títulos animados**, transições entre clipes (*Corte seco, Fade, Dissolve, Wipe*), **VU meter estéreo animado**, curvas de easing nos keyframes, alças no canvas, pilha de VFX/LUTs, menu de contexto nos clipes e exportação WebM.

### 4.5 Módulo Casual (`src/modules/casual` — 14 Jogos)
1. **Arkanyamon TCG:** molduras por raridade + holográfico 3D no cursor, partículas elementais na Arena 2P, histórico visual de turnos e Bot tático.
2. **Pocket Routes (Kanto 151):** cenários ilustrados em SVG por bioma, animação em 3 estágios de Pokébola/captura, barras de HP/XP suaves, efetividade de tipo, Shiny, equipe 6 + Box PC.
3. **Fogo & Água:** **8 fases** (incluindo portais elementais, botões temporizados e plataformas móveis), física com *coyote time*/*jump buffering*, brilho dinâmico e ranking de 1–3 estrelas.
4. **Minecraft 3D:** texturas procedurais `CanvasTexture`, **4 biomas**, névoa `THREE.FogExp2` sincronizada com dia/noite, partículas ao quebrar/colocar blocos, hotbar `1–9` e múltiplos slots salvos.
5. **Sandbox Ragdoll:** 3 cenários temáticos, ondas de choque + screen shake, molas/turbinas, rastros e **Bullet Time `0.35x`**.
6. **Portaria D.D.D.:** selo D.D.D. SVG, validades, anomalias sob a Lupa, comparação lado a lado de moradores e carimbos físicos animados.
7. **Xadrez:** 3 temas de tabuleiro (*Madeira Nobre, Mármore, Neon*), relógio opcional (*Blitz 5+0 / Rápido 10+0 / Livre*), notação algébrica e 3 níveis de IA.
8. **Snake:** cobra articulada mirando a fruta, rastro luminoso, fruta dourada cronometrada e 3 modos (*Clássico, Sem Paredes, Progressivo*).
9. **Dino Run:** paralaxe multicamada com ciclo dia/noite e estrelas, power-ups (*Escudo* e *Ímã*) e loja de skins.
10. **Jogo da Velha:** traços neon animados, indicador `SUMIRÁ` no Modo Infinito, tabuleiro `3×3` ou `4×4` e 3 níveis de IA.
11. **Jogo da Memória:** virada 3D (`rotateY`), 4 baralhos ilustrados, multiplicador de combo e modo *Contra o Relógio*.
12. **Tower Defense:** caminhos texturizados, 4 torres evoluíveis (*Arqueira, Canhão, Criogênica, Tesla*), raio de alcance, rastros e chefes.
13. **FNAF UCN + Pizzaria:** estática CCTV em `<canvas>`, iluminação dramática, IA `0–20` com recorde UCN e clientes animados + 6 decorações no *Crie sua Pizzaria*.
14. **Campo Minado:** relevo 3D, bandeiras animadas, explosão em cadeia radial, *Zero Guess* no 1º clique e recordes por dificuldade.

### 4.6 Módulo Pontual (`src/modules/pontual`)
- **Calendário:** visões Mensal/Semanal/Agenda, **arrastar e soltar (Drag & Drop)** compromissos entre dias/horários, contagem regressiva e menu de contexto.
- **Afazeres:** Timer Pomodoro integrado (`25/5 min`), **Resumo Semanal** de tarefas/foco com gráfico de 7 dias, subtarefas recolhíveis e menu de contexto.
- **Hub de Estudos & Lousa:** Lousa infinita estilo Excalidraw com exportação para Galeria/Estudos, modo de revisão rápida (**Flashcards** gerados dos materiais) e destaque da aula atual/próxima.

---

## 5. Atalhos de Teclado

| Contexto | Atalho | Ação |
| --- | --- | --- |
| **Global** | `Ctrl + K` / `Cmd + K` | Paleta de Comandos global |
| **Global** | `Ctrl + Shift + N` | Novo documento / nota rápida |
| **Global** | `Alt + Clique` | Inspetor visual de customização |
| **Global** | `Botão Direito` / `Shift + Botão Direito` | Menu de contexto O-DIRÃ / Menu nativo do navegador |
| **Estúdio 3D (Visual)** | `R` / `G` / `M` | Centralizar câmera / Alternar gizmo / Espelhar pose |
| **PhotoCraft (Visual)** | `B` / `E` / `G` / `I` / `Ctrl+Z/Y` | Pincel / Borracha / Balde / Conta-gotas / Desfazer-Refazer |
| **WordCraft (Literário)** | `/` · `[[` · `# - > []` | Menu de blocos · Wiki-links · Atalhos Markdown |
| **FilmCraft (Cinemático)** | `B` | Ferramenta Lâmina (dividir clipe no playhead) |
| **Minecraft 3D (Casual)** | `1` – `9` | Selecionar slot da hotbar |
| **FNAF UCN (Casual)** | `A` / `D` / `W` / `F` / `Espaço` | Porta E / Porta D / Duto / Máscara / Câmeras |
| **Lousa (Pontual)** | `Espaço + Arrastar` / `Roda` | Pan e Zoom no quadro infinito |

---

## 6. Hardening P0–P3 (Segurança, Vite 8 Rolldown, Firefox & QoL)

- **Error Boundaries em 3 Camadas (`src/components/ModuleErrorBoundary.tsx`):** Shell principal, painéis Split-View/PiP, widgets Bento da Base e os 18 jogos do Casual isolados com `resetKeys` e recuperação assíncrona (`pdf`, `webgl`, `webrtc`, `drive`).
- **Cofre & Multi-Aba (`storageService.ts`, `vaultDb.ts`, `driveService.ts`):** `schemaVersion` com normalização aditiva, tratamento de `QuotaExceededError` com confirmação pós-commit, `navigator.storage.persist()` + `estimate()`, `BroadcastChannel('odira-vault-sync')`, `navigator.locks('odira-drive-sync')`, preflight `GET ?fields=modifiedTime,headRevisionId,md5Checksum` + `DriveConflictModal`, e pílula GIS no Firefox.
- **Fallbacks Firefox:** OPFS via `createSyncAccessHandle()` em `vaultWorker.ts` + ZIP (`JSZip`), Web MIDI sob clique com guia Site Permission Add-On + alerta de latência BT (10–30 ms), e TTS (`ttsEngine.ts`) com divisão em frases e pausa/retomada por índice + `cancel()`.
- **Vite 8 Rolldown & Memória:** `build.rolldownOptions.output.codeSplitting.groups` (`react-core`, `three-engine`, `pdf-engine`, `firebase-sdk`), `server.forwardConsole: true`, `useObjectUrl`, `audioEngineSingleton.ts` (idle `suspend()`, LRU `AudioBuffer`), e `forceContextLoss()` + `webglcontextrestored` + `import.meta.hot.dispose` no WebGL.
- **Segurança XSS (`xssSanitizer.ts`):** `DOMPurify` para SVGs inline (bloqueando `foreignObject`, `script`, `animate`, `set`) e `contentEditable` (com `Element.setHTML()` progressivo), além de escape `<`, `>`, `&`, `\u2028`, `\u2029` + CSP restritiva no export `.html` do Story Engine.
- **Atalhos, WebRTC & Firestore:** `ShortcutManagerContext.tsx` (escopos + `Mod+Shift+E`), `/api/turn-credentials.ts` (Cloudflare TURN + fallback STUN), chunking binário de 16 KiB com backpressure (`bufferedAmountLowThreshold`), `limit(50)` no Chat Global e `expireAt` (+2h) para política nativa de TTL no Firestore.
- **Estado Seletivo & QoL:** `externalStores.ts` (`useSyncExternalStore`), `visibility2d.ts` (Polígono de Visibilidade 2D + portas clicáveis), `dirtyRectUndo.ts` (Undo por Dirty-Rectangle), `tokenBudget.ts` (<15.000 TPM + cascata `gemma-3-27b-it` → `gemini-3.1-flash-lite` → `gemini-2.5-flash`), `mediaRecorderNegotiation.ts`, `GameShell.tsx`, `fsrsEngine.ts` (FSRS DSR + SM-2) e guarda `npm run check:no-ai-media`.

