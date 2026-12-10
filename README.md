# O-DIRÃ

Aplicação web **local-first com sincronização em nuvem (Firebase)** construída com **React 19, TypeScript, Vite 8 e Tailwind CSS 4**. Combina 6 módulos criativos e organizacionais em espaços combináveis, com paleta global de comandos (`Ctrl+K`), personalização visual inline (`Alt+Clique`), fundos temáticos em SVG puro e chat global em tempo real.

## Módulos Integrados

1. **Visual** — Galeria, MoodBoard (Milanote/Miro), Pintura Pixel Art & Vetor SVG, Criador de Personagens de Corpo Inteiro em SVG, PhotoCraft (Krita/Photoshop), VectorCraft e Estúdio 3D (Manequim Escultórico Articulado Three.js com mapas OpenPose, Depth, Normal e Canny).
2. **Literário** — Biblioteca (PDF/EPUB/TXT/MD com leitor anotável e sync em chunks no Firestore), Documentos & Livros (WordCraft estilo Notion/Obsidian com `/` e `[[wiki-links]]`), Worldbuilding (Atlas com Mapas Interativos, Cronologia e Locais), Personagens e Grafo Intermodular.
3. **Músico** — Sequenciador de 16 passos (Swing, escalas musicais, exportação WAV), SoundCraft (edição de onda, fades, normalização, EQ), DAW Multipista, Banco de SFX Online, Spotify & YT Music, Álbuns em Vinil e Pastas de SFX.
4. **Cinemático** — Estúdio FilmCraft (timeline magnética, lâmina, velocidade, legendas dinâmicas, exportação WebM) e Motion & VFX (keyframes com easing, alças no canvas, pilha de filtros e LUTs).
5. **Casual** — Sala de Jogos com 14 jogos completos: Arkanyamon TCG, Pocket Routes (Kanto 151), Fogo & Água, Minecraft 3D, Sandbox Ragdoll, Portaria D.D.D., Xadrez, Snake, Dino Run, Jogo da Velha, Jogo da Memória, Tower Defense, FNAF UCN (+ Crie sua Pizzaria) e Campo Minado.
6. **Pontual** — Início (Hoje), Calendário (Mensal/Semanal/Agenda), Afazeres (Pomodoro + subtarefas) e Hub de Estudos (Horários, Professores, Materiais e Lousa infinita estilo Excalidraw).

## Executar Localmente

**Pré-requisitos:** Node.js 20+ (ou Bun 1.2+)

```bash
npm install
npm run dev
```

### Scripts disponíveis

- `npm run dev` — inicia o servidor de desenvolvimento Vite 8.
- `npm run build` — gera o build de produção em `dist/`.
- `npm run lint` — executa checagem de tipos (`tsc --noEmit`).
- `npm test` — executa a suíte de testes unitários em `src/utils/*.test.ts`.

## Arquitetura

Consulte [`ARCHITECTURE.md`](./ARCHITECTURE.md) para detalhes da estrutura de pastas, fluxo híbrido de persistência (IndexedDB + Pasta Local + Firestore) e mapa de atalhos de teclado.
