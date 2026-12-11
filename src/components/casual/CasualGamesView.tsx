import { VirtualGameControls, type VirtualControlLayout } from './VirtualGameControls';
import { lazy, Suspense, useState } from 'react';
import {
  ArrowLeft,
  Bomb,
  Box,
  Brush,
  Camera,
  Compass,
  Crown,
  Flame,
  FlaskConical,
  Gamepad2,
  Grid3X3,
  Heart,
  Home,
  MessageCircle,
  Music,
  ScanEye,
  Shield,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import type {
  ArkanyamonWorkspaceData,
  CasualGameId,
  CasualWorkspaceData,
} from '../../types/vault';
import { resolveUnlockedDinoSkins } from '../../utils/casualGamesLogic';
import { AccessibleTooltip } from '../ui';
import { ModuleErrorBoundary } from '../ModuleErrorBoundary';
import { useCustomization } from '../CustomizationProvider';

const ArkanyamonView = lazy(() =>
  import('../arkanyamon/ArkanyamonView').then((m) => ({ default: m.ArkanyamonView }))
);
const FnafGame = lazy(() =>
  import('./FnafGame').then((m) => ({ default: m.FnafGame }))
);
const MinesweeperGame = lazy(() =>
  import('./MinesweeperGame').then((m) => ({ default: m.MinesweeperGame }))
);
const MinecraftGame = lazy(() =>
  import('./MinecraftGame').then((m) => ({ default: m.MinecraftGame }))
);
const FireWaterGame = lazy(() =>
  import('./FireWaterGame').then((m) => ({ default: m.FireWaterGame }))
);
const NotMyNeighborGame = lazy(() =>
  import('./NotMyNeighborGame').then((m) => ({ default: m.NotMyNeighborGame }))
);
const PocketRoutesGame = lazy(() =>
  import('./PocketRoutesGame').then((m) => ({ default: m.PocketRoutesGame }))
);
const ChessGamePanel = lazy(() =>
  import('../../modules/casual/games/ChessGame').then((m) => ({ default: m.ChessGamePanel }))
);
const TicTacToePanel = lazy(() =>
  import('../../modules/casual/games/TicTacToeGame').then((m) => ({ default: m.TicTacToePanel }))
);
const MemoryGamePanel = lazy(() =>
  import('../../modules/casual/games/MemoryGame').then((m) => ({ default: m.MemoryGamePanel }))
);
const SnakeGamePanel = lazy(() =>
  import('../../modules/casual/games/SnakeGame').then((m) => ({ default: m.SnakeGamePanel }))
);
const DinoRunPanel = lazy(() =>
  import('../../modules/casual/games/DinoRunGame').then((m) => ({ default: m.DinoRunPanel }))
);
const TowerDefensePanel = lazy(() =>
  import('../../modules/casual/games/TowerDefenseGame').then((m) => ({
    default: m.TowerDefensePanel,
  }))
);
const FnfGamePanel = lazy(() =>
  import('../../modules/casual/games/FnfGame').then((m) => ({
    default: m.FnfGamePanel,
  }))
);
const SoulBattleGamePanel = lazy(() =>
  import('../../modules/casual/games/SoulBattleGame').then((m) => ({
    default: m.SoulBattleGamePanel,
  }))
);
const AlchemyGamePanel = lazy(() =>
  import('../../modules/casual/games/AlchemyGame').then((m) => ({
    default: m.AlchemyGamePanel,
  }))
);

interface CasualGamesViewProps {
  data: CasualWorkspaceData;
  arkanyamonData: ArkanyamonWorkspaceData;
  activeGame: CasualGameId;
  onSelectGame: (game: CasualGameId) => void;
  onUpdateCasual: (updater: (prev: CasualWorkspaceData) => CasualWorkspaceData) => void;
  onUpdateArkanyamon: (updater: (prev: ArkanyamonWorkspaceData) => ArkanyamonWorkspaceData) => void;
  onInviteFriend?: (game: CasualGameId) => void;
  onNotify: (msg: string) => void;
  onRequestGoogleSignIn?: () => void;
  onMajorChange?: () => void;
}

interface CasualGameMeta {
  id: CasualGameId;
  label: string;
  tier: 'destaque' | 'arcade';
  desc: string;
  accent: string;
  icon: typeof Gamepad2;
  getRecordLabel: (data: CasualWorkspaceData, ark: ArkanyamonWorkspaceData) => string;
}

const GAME_LIST: CasualGameMeta[] = [
  // Destaques (1 a 4)
  {
    id: 'arkanyamon',
    label: 'Arkanyamon TCG',
    tier: 'destaque',
    desc: 'Coleção por franquias, construtor de baralhos e Arena 2P / Bot.',
    accent: '#A855F7',
    icon: Sparkles,
    getRecordLabel: (_d, ark) =>
      `${ark.cards?.length || 0} cartas · ${ark.decks?.length || 0} baralhos`,
  },
  {
    id: 'pocket_monsters',
    label: 'Pocket Routes (Kanto 151)',
    tier: 'destaque',
    desc: '8 rotas de Kanto, capturas, evoluções, Shiny e Pokédex 151.',
    accent: '#EF4444',
    icon: Compass,
    getRecordLabel: (d) => `Pokédex: ${d.highScores.pocketDexCaught || 0}/151`,
  },
  {
    id: 'fogo_agua',
    label: 'Fogo & Água',
    tier: 'destaque',
    desc: '5 fases no Templo Elemental + modo fase aleatória.',
    accent: '#F97316',
    icon: Flame,
    getRecordLabel: (d) => `${d.highScores.fireWaterLevelsCleared || 0}/5 fases`,
  },
  {
    id: 'minecraft',
    label: 'Minecraft 3D',
    tier: 'destaque',
    desc: 'Sandbox voxel 3D criativo com ciclo dia/noite e mundos salvos.',
    accent: '#22C55E',
    icon: Box,
    getRecordLabel: (d) => `Recorde: ${d.highScores.minecraftBlocksPlaced || 0} blocos`,
  },
  // Arcade, Estratégia & Tabuleiro (5 a 14)
  {
    id: 'vizinho',
    label: 'Portaria D.D.D.',
    tier: 'arcade',
    desc: 'Inspeção de documentos e fotos para detectar doppelgängers.',
    accent: '#EAB308',
    icon: ScanEye,
    getRecordLabel: (d) => `${d.highScores.neighborShiftsCleared || 0} turnos`,
  },
  {
    id: 'xadrez',
    label: 'Xadrez',
    tier: 'arcade',
    desc: 'Partida clássica completa com notação algébrica e saldo material.',
    accent: '#F59E0B',
    icon: Crown,
    getRecordLabel: (d) => `${d.highScores.chessWins || 0} vitórias`,
  },
  {
    id: 'snake',
    label: 'Snake Game',
    tier: 'arcade',
    desc: 'Arcade retrô 60 FPS com maçãs douradas e 3 modos.',
    accent: '#10B981',
    icon: Gamepad2,
    getRecordLabel: (d) => `Recorde: ${d.highScores.snake || 0} pts`,
  },
  {
    id: 'dino',
    label: 'Dino Run',
    tier: 'arcade',
    desc: 'Corrida infinita com pulo duplo e skins desbloqueáveis.',
    accent: '#84CC16',
    icon: Zap,
    getRecordLabel: (d) => `Recorde: ${d.highScores.dino || 0} pts`,
  },
  {
    id: 'velha',
    label: 'Jogo da Velha',
    tier: 'arcade',
    desc: 'Modo clássico imbatível e Modo Infinito (Bolt).',
    accent: '#3B82F6',
    icon: Grid3X3,
    getRecordLabel: (d) => `${d.highScores.tttWins || 0} vitórias`,
  },
  {
    id: 'memoria',
    label: 'Jogo da Memória',
    tier: 'arcade',
    desc: 'Desafio de pares cronometrado em 3 tamanhos de tabuleiro.',
    accent: '#EC4899',
    icon: Trophy,
    getRecordLabel: (d) =>
      d.highScores.memoryBestMoves > 0
        ? `Melhor: ${d.highScores.memoryBestMoves} jogadas`
        : 'Sem recorde',
  },
  {
    id: 'tower_defense',
    label: 'Tower Defense',
    tier: 'arcade',
    desc: 'Defesa estratégica por ondas com 4 torres e upgrades.',
    accent: '#6366F1',
    icon: Shield,
    getRecordLabel: (d) => `Melhor onda: ${d.highScores.towerDefenseBestWave || 0}`,
  },
  {
    id: 'fnaf1',
    label: 'FNAF UCN & Pizzaria',
    tier: 'arcade',
    desc: '12 animatrônicos (IA 0–20) até 6:00 AM + Crie sua Pizzaria.',
    accent: '#DC2626',
    icon: Camera,
    getRecordLabel: (d) =>
      `Noites: ${d.highScores.fnafNightsCleared || 0} · IA: ${d.highScores.fnafBestCustomTotal || 0}`,
  },
  {
    id: 'campo_minado',
    label: 'Campo Minado',
    tier: 'arcade',
    desc: 'Dedução lógica clássica com cronômetro e 3 dificuldades.',
    accent: '#64748B',
    icon: Bomb,
    getRecordLabel: (d) =>
      d.highScores.minesweeperIniciante != null
        ? `Melhor: ${d.highScores.minesweeperIniciante}s`
        : 'Sem recorde',
  },
  {
    id: 'fnf',
    label: "O-DIRÃ Funkin'",
    tier: 'arcade',
    desc: 'Ritmo 60 FPS com 4 pistas, notas hold/perigo, áudio próprio e Chart Editor.',
    accent: '#EC4899',
    icon: Music,
    getRecordLabel: (d) => `Recorde: ${d.highScores.fnfBestScore || 0} pts`,
  },
  {
    id: 'soul_battle',
    label: 'Batalha de Alma',
    tier: 'arcade',
    desc: 'Turnos + bullet-hell estilo Undertale com Lutar, Agir (IA), Item e Poupar.',
    accent: '#EF4444',
    icon: Heart,
    getRecordLabel: (d) => `${d.highScores.soulBattleWins || 0} vitórias`,
  },
  {
    id: 'alchemy',
    label: 'Caldeirão & Alquimia',
    tier: 'arcade',
    desc: 'Moa ervas no pilão, navegue no mapa alquímico 2D e destile poções.',
    accent: '#10B981',
    icon: FlaskConical,
    getRecordLabel: (d) => `${d.highScores.alchemyPotionsBrewed || 0} poções`,
  },
];

export function CasualGamesView({
  data,
  arkanyamonData,
  activeGame,
  onSelectGame,
  onUpdateCasual,
  onUpdateArkanyamon,
  onInviteFriend,
  onNotify,
  onRequestGoogleSignIn,
  onMajorChange,
}: CasualGamesViewProps) {
  const customization = useCustomization();
  const showDesc = Boolean(customization?.settings.chrome.showCardDescriptions);
  const [showHub, setShowHub] = useState(false);
  const [genreFilter, setGenreFilter] = useState<'todos' | 'acao' | 'estrategia' | 'rpg' | 'p2p'>('todos');
  const activeGameMeta = GAME_LIST.find((g) => g.id === activeGame) || GAME_LIST[0];
  const destaques = GAME_LIST.filter((g) => g.tier === 'destaque');
  const arcadeGames = GAME_LIST.filter((g) => g.tier === 'arcade');

  const openGame = (gid: CasualGameId) => {
    onSelectGame(gid);
    setShowHub(false);
  };


  return (
    <div className="flex flex-col h-full bg-transparent">
      {/* Unified Single Header Bar */}
      <div
        data-custom-id="cas:header"
        data-custom-label="Cabeçalho Casual"
        className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          {!showHub ? (
            <AccessibleTooltip content="Voltar à Sala de Jogos (Início)" side="bottom">
              <button
                type="button"
                onClick={() => setShowHub(true)}
                aria-label="Voltar à Sala de Jogos"
                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="cg-legend">Início · Jogos</span>
              </button>
            </AccessibleTooltip>
          ) : (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--cg-ink)]">
              <Home className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span className="tabular-nums">Sala de Jogos ({GAME_LIST.length})</span>
            </div>
          )}

          {!showHub && (
            <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-[var(--cg-ink)]">
              <activeGameMeta.icon className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>{activeGameMeta.label}</span>
            </div>
          )}

          <div className="flex lg:hidden items-center gap-1 overflow-x-auto">
            {GAME_LIST.map(({ id, label, desc, icon: Icon }) => {
              const active = !showHub && activeGame === id;
              return (
                <AccessibleTooltip key={id} title={label} content={desc} side="bottom">
                  <button
                    type="button"
                    onClick={() => openGame(id)}
                    aria-label={label}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent)]'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="cg-legend">{label}</span>
                  </button>
                </AccessibleTooltip>
              );
            })}
          </div>
        </div>

        {onInviteFriend && (
          <AccessibleTooltip content="Convidar amigo no Chat Global para jogar" side="bottom">
            <button
              type="button"
              onClick={() => onInviteFriend(activeGame)}
              aria-label="Convidar amigo no Chat"
              data-custom-id="cas:invite"
              data-custom-label="Convidar"
              data-custom-icon="message-circle"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-xs text-[#38BDF8] hover:border-[var(--cg-accent)] shrink-0 transition-colors cursor-pointer active:scale-[0.97]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline cg-legend">Desafiar no Chat</span>
            </button>
          </AccessibleTooltip>
        )}
      </div>

      {/* Hub Sala de Jogos OR Active Lazy-Loaded Game */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {showHub ? (
          <div className="max-w-6xl mx-auto p-4 space-y-4 odira-view-enter">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="text-lg font-bold text-[var(--cg-ink)] font-editorial tabular-nums">
                Sala de Jogos · Casual ({GAME_LIST.length})
              </h2>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowHub(false)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] transition-transform"
                >
                  Continuar: {activeGameMeta.label}
                </button>
              </div>
            </div>

            <section className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Destaques (1–4)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {destaques.map((g) => {
                  const Icon = g.icon;
                  const isCurrent = g.id === activeGame;
                  return (
                    <AccessibleTooltip key={g.id} title={g.label} content={g.desc} side="top">
                      <button
                        type="button"
                        onClick={() => openGame(g.id)}
                        style={{ borderTopColor: g.accent, borderTopWidth: '3px' }}
                        className={`odira-card-interactive group text-left p-3 rounded-xl border cursor-pointer bg-[var(--cg-surface)] hover:border-[var(--cg-accent)] ${
                          isCurrent ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)]' : 'border-[var(--cg-border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-110"
                            style={{ backgroundColor: `${g.accent}22`, color: g.accent }}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] truncate">
                            {g.getRecordLabel(data, arkanyamonData)}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-[var(--cg-ink)] group-hover:text-[var(--cg-accent-text)] truncate">
                          {g.label}
                        </div>
                        {showDesc && (
                          <p className="text-[11px] text-[var(--cg-ink-muted)] mt-1 line-clamp-2">
                            {g.desc}
                          </p>
                        )}
                      </button>
                    </AccessibleTooltip>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                  <Gamepad2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Arcade, Estratégia &amp; Tabuleiro</span>
                </div>
                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      { id: 'acao', label: 'Ação & Ritmo' },
                      { id: 'estrategia', label: 'Estratégia & Tabuleiro' },
                      { id: 'rpg', label: 'RPG & Cartas' },
                      { id: 'p2p', label: 'Multiplayer P2P' },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setGenreFilter(pill.id)}
                      className={`px-2 py-0.5 rounded-full border transition cursor-pointer ${
                        genreFilter === pill.id
                          ? 'border-[var(--cg-accent)] bg-[var(--cg-accent)] text-black font-bold'
                          : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {arcadeGames
                  .filter((g) => {
                    if (genreFilter === 'todos') return true;
                    if (genreFilter === 'acao') {
                      return ['fogo_agua', 'snake', 'dino', 'fnf', 'soul_battle', 'fnaf1'].includes(g.id);
                    }
                    if (genreFilter === 'estrategia') {
                      return ['xadrez', 'velha', 'memoria', 'tower_defense', 'campo_minado', 'vizinho'].includes(g.id);
                    }
                    if (genreFilter === 'rpg') {
                      return ['arkanyamon', 'pocket_monsters', 'alchemy', 'minecraft'].includes(g.id);
                    }
                    if (genreFilter === 'p2p') {
                      return ['xadrez', 'velha', 'fogo_agua', 'arkanyamon'].includes(g.id);
                    }
                    return true;
                  })
                  .map((g) => {
                    const Icon = g.icon;
                    const isCurrent = g.id === activeGame;
                    return (
                      <AccessibleTooltip key={g.id} title={g.label} content={g.desc} side="top">
                        <button
                          type="button"
                          onClick={() => openGame(g.id)}
                          style={{ borderTopColor: g.accent, borderTopWidth: '3px' }}
                          className={`odira-card-interactive group text-left p-3 rounded-xl border cursor-pointer bg-[var(--cg-surface)] hover:border-[var(--cg-accent)] ${
                            isCurrent ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)]' : 'border-[var(--cg-border)]'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1.5">
                            <span
                              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-110"
                              style={{ backgroundColor: `${g.accent}22`, color: g.accent }}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="text-xs font-semibold text-[var(--cg-ink)] group-hover:text-[var(--cg-accent)] truncate">
                              {g.label}
                            </div>
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-[var(--cg-ink-muted)] truncate">
                            {g.getRecordLabel(data, arkanyamonData)}
                          </div>
                          {showDesc && (
                            <p className="text-[10px] text-[var(--cg-ink-muted)] mt-1 line-clamp-2">
                              {g.desc}
                            </p>
                          )}
                        </button>
                      </AccessibleTooltip>
                    );
                  })}
              </div>
            </section>
          </div>
        ) : (
          <div className="h-full flex flex-col min-h-0">
            <div className="flex-1 min-h-0">
              <ModuleErrorBoundary
                moduleName={activeGameMeta.label}
                asyncScope={`casual:${activeGame}`}
                layer="module"
                resetKeys={[activeGame]}
              >
                <Suspense
                  fallback={
                    <div className="h-full flex items-center justify-center text-xs text-[var(--cg-ink-muted)]">
                      Carregando {activeGameMeta.label}...
                    </div>
                  }
                >
                {activeGame === 'arkanyamon' && (
              <ArkanyamonView
                data={arkanyamonData}
                onUpdateData={onUpdateArkanyamon}
                onInviteFriend={onInviteFriend ? () => onInviteFriend('arkanyamon') : undefined}
                onNotify={onNotify}
                onRequestGoogleSignIn={onRequestGoogleSignIn}
                onMajorChange={onMajorChange}
              />
            )}
            {activeGame === 'minecraft' && (
              <MinecraftGame
                bestBlocksPlaced={data.highScores.minecraftBlocksPlaced || 0}
                onRecordBlocksPlaced={(count) =>
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      minecraftBlocksPlaced: Math.max(
                        prev.highScores.minecraftBlocksPlaced || 0,
                        count
                      ),
                    },
                  }))
                }
              />
            )}
            {activeGame === 'fogo_agua' && (
              <FireWaterGame
                levelsCleared={data.highScores.fireWaterLevelsCleared || 0}
                onRecordLevelCleared={(cleared) => {
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      fireWaterLevelsCleared: Math.max(
                        prev.highScores.fireWaterLevelsCleared || 0,
                        cleared
                      ),
                    },
                  }));
                  onNotify(`Fase ${cleared} do Templo Fogo & Água concluída!`);
                }}
              />
            )}
            {activeGame === 'vizinho' && (
              <NotMyNeighborGame
                shiftsCleared={data.highScores.neighborShiftsCleared || 0}
                onShiftCleared={(shiftNum) => {
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      neighborShiftsCleared: Math.max(
                        prev.highScores.neighborShiftsCleared || 0,
                        shiftNum
                      ),
                    },
                  }));
                  onNotify(`Turno ${shiftNum} da Portaria D.D.D. concluído!`);
                }}
              />
            )}
            {activeGame === 'pocket_monsters' && (
              <PocketRoutesGame
                bestDexCaught={data.highScores.pocketDexCaught || 0}
                onRecordDexCaught={(caughtCount) =>
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      pocketDexCaught: Math.max(
                        prev.highScores.pocketDexCaught || 0,
                        caughtCount
                      ),
                    },
                  }))
                }
              />
            )}
            {activeGame === 'xadrez' && (
              <ChessGamePanel
                wins={data.highScores.chessWins}
                onWin={() =>
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: { ...prev.highScores, chessWins: prev.highScores.chessWins + 1 },
                  }))
                }
              />
            )}
            {activeGame === 'snake' && (
              <SnakeGamePanel
                bestScore={data.highScores.snake}
                onSaveBest={(s) => {
                  if (s > data.highScores.snake) {
                    onUpdateCasual((prev) => ({
                      ...prev,
                      highScores: { ...prev.highScores, snake: s },
                    }));
                  }
                }}
              />
            )}
            {activeGame === 'dino' && (
              <DinoRunPanel
                bestScore={data.highScores.dino}
                unlockedSkins={data.unlockedDinoSkins}
                selectedSkinId={data.selectedDinoSkin}
                onSelectSkin={(skinId) =>
                  onUpdateCasual((prev) => ({ ...prev, selectedDinoSkin: skinId }))
                }
                onRecordScore={(s) => {
                  const best = Math.max(data.highScores.dino, s);
                  const unlocked = Array.from(
                    new Set([...data.unlockedDinoSkins, ...resolveUnlockedDinoSkins(best)])
                  );
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: { ...prev.highScores, dino: best },
                    unlockedDinoSkins: unlocked,
                  }));
                }}
              />
            )}
            {activeGame === 'velha' && (
              <TicTacToePanel
                wins={data.highScores.tttWins}
                onWin={() =>
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: { ...prev.highScores, tttWins: prev.highScores.tttWins + 1 },
                  }))
                }
              />
            )}
            {activeGame === 'memoria' && (
              <MemoryGamePanel
                bestMoves={data.highScores.memoryBestMoves}
                onComplete={(moves) =>
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      memoryBestMoves:
                        prev.highScores.memoryBestMoves === 0
                          ? moves
                          : Math.min(prev.highScores.memoryBestMoves, moves),
                    },
                  }))
                }
              />
            )}
            {activeGame === 'tower_defense' && (
              <TowerDefensePanel
                bestWave={data.highScores.towerDefenseBestWave}
                onBestWave={(w) => {
                  if (w > data.highScores.towerDefenseBestWave) {
                    onUpdateCasual((prev) => ({
                      ...prev,
                      highScores: { ...prev.highScores, towerDefenseBestWave: w },
                    }));
                  }
                }}
              />
            )}
            {activeGame === 'fnaf1' && (
              <FnafGame
                nightsCleared={data.highScores.fnafNightsCleared || 0}
                bestCustomTotal={data.highScores.fnafBestCustomTotal || 0}
                onShiftVictory={(nightNum, aiTotal) => {
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      fnafNightsCleared: Math.max(
                        prev.highScores.fnafNightsCleared || 0,
                        nightNum
                      ),
                      fnafBestCustomTotal: Math.max(
                        prev.highScores.fnafBestCustomTotal || 0,
                        aiTotal
                      ),
                    },
                  }));
                  onNotify(`Você sobreviveu até as 6:00 AM na Noite ${nightNum}!`);
                }}
              />
            )}
            {activeGame === 'campo_minado' && (
              <MinesweeperGame
                records={{
                  iniciante: data.highScores.minesweeperIniciante ?? null,
                  intermediario: data.highScores.minesweeperIntermediario ?? null,
                  experiente: data.highScores.minesweeperExperiente ?? null,
                }}
                onNewRecord={(presetKey, seconds) => {
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      minesweeperIniciante:
                        presetKey === 'iniciante'
                          ? seconds
                          : prev.highScores.minesweeperIniciante ?? null,
                      minesweeperIntermediario:
                        presetKey === 'intermediario'
                          ? seconds
                          : prev.highScores.minesweeperIntermediario ?? null,
                      minesweeperExperiente:
                        presetKey === 'experiente'
                          ? seconds
                          : prev.highScores.minesweeperExperiente ?? null,
                    },
                  }));
                  onNotify(`Novo recorde no Campo Minado (${presetKey}): ${seconds}s!`);
                }}
              />
            )}
            {activeGame === 'fnf' && (
              <FnfGamePanel
                bestScore={data.highScores.fnfBestScore || 0}
                onSaveBest={(s) =>
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      fnfBestScore: Math.max(prev.highScores.fnfBestScore || 0, s),
                    },
                  }))
                }
                onNotify={onNotify}
              />
            )}
            {activeGame === 'soul_battle' && (
              <SoulBattleGamePanel
                wins={data.highScores.soulBattleWins || 0}
                onWin={() =>
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      soulBattleWins: (prev.highScores.soulBattleWins || 0) + 1,
                    },
                  }))
                }
                onNotify={onNotify}
              />
            )}
            {activeGame === 'alchemy' && (
              <AlchemyGamePanel
                potionsBrewed={data.highScores.alchemyPotionsBrewed || 0}
                onBrewPotion={(_effect, total) =>
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      alchemyPotionsBrewed: Math.max(
                        prev.highScores.alchemyPotionsBrewed || 0,
                        total
                      ),
                    },
                  }))
                }
                onNotify={onNotify}
              />
            )}
                </Suspense>
              </ModuleErrorBoundary>
            </div>
            {(() => {
              const layoutMap: Partial<Record<CasualGameId, VirtualControlLayout>> = {
                fogo_agua: 'dual',
                snake: 'dpad',
                dino: 'jump',
                fnf: 'rhythm',
                soul_battle: 'dpad_action',
                minecraft: 'dpad_action',
              };
              const layout = layoutMap[activeGame];
              return layout ? <VirtualGameControls layout={layout} /> : null;
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
