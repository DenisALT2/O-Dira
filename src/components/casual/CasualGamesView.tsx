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
  Loader2,
  MessageCircle,
  Music,
  ScanEye,
  Shield,
  Sparkles,
  Target,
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
import { generateAiJson, useAiAvailability } from '../../services/aiService';
import { parseDailyChallengeJson, type ParsedDailyChallenge } from '../../utils/aiJsonLogic';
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
const RagdollPlaygroundGame = lazy(() =>
  import('./RagdollPlaygroundGame').then((m) => ({ default: m.RagdollPlaygroundGame }))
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
const GarticGamePanel = lazy(() =>
  import('../../modules/casual/games/GarticGame').then((m) => ({
    default: m.GarticGamePanel,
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
    id: 'playground',
    label: 'Sandbox Ragdoll',
    tier: 'arcade',
    desc: 'Laboratório físico 2D com bonecos articulados, objetos e explosões.',
    accent: '#06B6D4',
    icon: FlaskConical,
    getRecordLabel: (d) => `${d.highScores.playgroundInteractions || 0} interações`,
  },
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
  {
    id: 'gartic',
    label: 'Gartic · Desenho',
    tier: 'arcade',
    desc: 'Desenho rápido de 45s com palpite ao vivo da IA ou Modo Amigos.',
    accent: '#38BDF8',
    icon: Brush,
    getRecordLabel: (d) => `${d.highScores.garticWins || 0} vitórias`,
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
  const { available: aiAvailable } = useAiAvailability();
  const [dailyChallenge, setDailyChallenge] = useState<ParsedDailyChallenge | null>(null);
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const activeGameMeta = GAME_LIST.find((g) => g.id === activeGame) || GAME_LIST[0];
  const destaques = GAME_LIST.filter((g) => g.tier === 'destaque');
  const arcadeGames = GAME_LIST.filter((g) => g.tier === 'arcade');

  const openGame = (gid: CasualGameId) => {
    onSelectGame(gid);
    setShowHub(false);
  };

  const handleGenerateDailyChallenge = async () => {
    if (!aiAvailable || challengeLoading) return;
    setChallengeLoading(true);
    setChallengeError(null);
    try {
      const catalog = GAME_LIST.map((g) => `${g.id} (${g.label})`).join(', ');
      const prompt = [
        `Crie 1 Desafio do Dia criativo e curto para a Sala de Jogos.`,
        `Escolha um gameId exatamente desta lista: ${catalog}.`,
        `Responda APENAS JSON válido: {"gameId":"...","title":"título curto","goal":"meta clara em 1 frase","twist":"restrição divertida em 1 frase"}`,
      ].join('\n');
      const res = await generateAiJson(
        {
          prompt,
          systemPrompt: 'Você cria missões curtas e divertidas para jogos casuais em português.',
          temperature: 0.75,
          maxOutputTokens: 200,
        },
        (raw) => parseDailyChallengeJson(raw, GAME_LIST.map((g) => g.id))
      );
      if (!res.data) {
        setChallengeError('Não foi possível gerar o desafio agora.');
      } else {
        setDailyChallenge(res.data);
      }
    } catch (err) {
      setChallengeError(err instanceof Error ? err.message : 'Erro ao gerar desafio.');
    } finally {
      setChallengeLoading(false);
    }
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
              <span>Sala de Jogos (18)</span>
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
                        ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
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
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-xs text-[#38BDF8] hover:border-[var(--cg-accent)] shrink-0 transition-colors cursor-pointer"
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
          <div className="max-w-6xl mx-auto p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="text-lg font-bold text-[var(--cg-ink)] font-editorial">
                Sala de Jogos · Casual
              </h2>
              <div className="flex items-center gap-2 flex-wrap">
                <AccessibleTooltip
                  title="Desafio do Dia (IA)"
                  content={
                    aiAvailable
                      ? 'Gera uma meta personalizada pré-jogo com Gemma 3.'
                      : 'Requer GEMINI_API_KEY configurada nos Segredos do servidor.'
                  }
                  side="bottom"
                >
                  <button
                    type="button"
                    disabled={!aiAvailable || challengeLoading}
                    onClick={() => void handleGenerateDailyChallenge()}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                      !aiAvailable
                        ? 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] opacity-55 cursor-not-allowed'
                        : 'border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 cursor-pointer'
                    }`}
                  >
                    {challengeLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Target className="w-3.5 h-3.5" />
                    )}
                    <span>Desafio do Dia (IA)</span>
                  </button>
                </AccessibleTooltip>
                <button
                  type="button"
                  onClick={() => setShowHub(false)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Continuar: {activeGameMeta.label}
                </button>
              </div>
            </div>

            {challengeError && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200">
                <span>{challengeError}</span>
                <button
                  type="button"
                  onClick={() => setChallengeError(null)}
                  className="p-1 text-rose-300 hover:text-white cursor-pointer"
                  aria-label="Fechar aviso"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {dailyChallenge && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-amber-400/40 bg-[var(--cg-surface)]">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{dailyChallenge.title}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200">
                      {GAME_LIST.find((g) => g.id === dailyChallenge.gameId)?.label ?? dailyChallenge.gameId}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--cg-ink)]">{dailyChallenge.goal}</p>
                  <p className="text-[11px] text-[var(--cg-ink-muted)]">{dailyChallenge.twist}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openGame(dailyChallenge.gameId as CasualGameId)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Jogar Agora
                  </button>
                  <button
                    type="button"
                    onClick={() => setDailyChallenge(null)}
                    className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
                    aria-label="Fechar desafio"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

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
                        className={`group text-left p-3 rounded-xl border transition-all cursor-pointer bg-[var(--cg-surface)] hover:border-[var(--cg-accent)] ${
                          isCurrent ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)]' : 'border-[var(--cg-border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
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
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                <Gamepad2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Arcade, Estratégia &amp; Tabuleiro (5–18)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {arcadeGames.map((g) => {
                  const Icon = g.icon;
                  const isCurrent = g.id === activeGame;
                  return (
                    <AccessibleTooltip key={g.id} title={g.label} content={g.desc} side="top">
                      <button
                        type="button"
                        onClick={() => openGame(g.id)}
                        className={`group text-left p-3 rounded-xl border transition-all cursor-pointer bg-[var(--cg-surface)] hover:border-[var(--cg-accent)] ${
                          isCurrent ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)]' : 'border-[var(--cg-border)]'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1.5">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${g.accent}22`, color: g.accent }}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="text-xs font-semibold text-[var(--cg-ink)] group-hover:text-[var(--cg-accent-text)] truncate">
                            {g.label}
                          </div>
                        </div>
                        <div className="text-[10px] font-mono text-[var(--cg-ink-muted)] truncate">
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
            {dailyChallenge && dailyChallenge.gameId === activeGame && (
              <div className="flex items-center justify-between gap-2 px-3 py-1 bg-amber-500/10 border-b border-amber-400/25 text-[11px] text-amber-200 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Target className="w-3 h-3 text-amber-300 shrink-0" />
                  <span className="font-semibold truncate">{dailyChallenge.title}:</span>
                  <span className="truncate">{dailyChallenge.goal}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDailyChallenge(null)}
                  className="p-0.5 text-amber-300 hover:text-white shrink-0 cursor-pointer"
                  aria-label="Dispensar desafio"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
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
            {activeGame === 'playground' && (
              <RagdollPlaygroundGame
                bestInteractions={data.highScores.playgroundInteractions || 0}
                onRecordInteractions={(count) =>
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      playgroundInteractions: Math.max(
                        prev.highScores.playgroundInteractions || 0,
                        count
                      ),
                    },
                  }))
                }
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
            {activeGame === 'gartic' && (
              <GarticGamePanel
                wins={data.highScores.garticWins || 0}
                onWin={() =>
                  onUpdateCasual((prev) => ({
                    ...prev,
                    highScores: {
                      ...prev.highScores,
                      garticWins: (prev.highScores.garticWins || 0) + 1,
                    },
                  }))
                }
                onInviteFriend={onInviteFriend ? () => onInviteFriend('gartic') : undefined}
                onNotify={onNotify}
              />
            )}
                </Suspense>
              </ModuleErrorBoundary>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
