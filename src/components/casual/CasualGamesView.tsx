import { VirtualGameControls, type VirtualControlLayout } from './VirtualGameControls';
import { lazy, Suspense, useState } from 'react';
import {
  ArrowLeft,
  Bomb,
  Camera,
  Compass,
  Crown,
  Flame,
  Gamepad2,
  Grid3X3,
  Heart,
  Home,
  MessageCircle,
  Music,
  Play,
  ScanEye,
  Sparkles,
  Trophy,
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
import { ReorderableItem } from '../common/Reorderable';

const ArkanyamonView = lazy(() =>
  import('../arkanyamon/ArkanyamonView').then((m) => ({ default: m.ArkanyamonView }))
);
const FnafGame = lazy(() =>
  import('./FnafGame').then((m) => ({ default: m.FnafGame }))
);
const MinesweeperGame = lazy(() =>
  import('./MinesweeperGame').then((m) => ({ default: m.MinesweeperGame }))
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

interface CasualGamesViewProps {
  data: CasualWorkspaceData;
  arkanyamonData: ArkanyamonWorkspaceData;
  activeGame: CasualGameId;
  showHub?: boolean;
  onShowHubChange?: (show: boolean) => void;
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
    label: 'Arkanyamon',
    tier: 'destaque',
    desc: 'Coleção por franquias, construtor de baralhos e Arena 2P / Bot.',
    accent: '#A78BFA',
    icon: Sparkles,
    getRecordLabel: (_d, ark) =>
      `${ark.cards?.length || 0} cartas · ${ark.decks?.length || 0} baralhos`,
  },
  {
    id: 'pocket_monsters',
    label: 'Poké Sabor',
    tier: 'destaque',
    desc: '8 rotas de Kanto, capturas, evoluções, Shiny e Pokédex 151.',
    accent: '#C084FC',
    icon: Compass,
    getRecordLabel: (d) => `Pokédex: ${d.highScores.pocketDexCaught || 0}/151`,
  },
  {
    id: 'fogo_agua',
    label: 'SharkLava e BoyGirl',
    tier: 'destaque',
    desc: '5 fases no Templo Elemental + modo fase aleatória.',
    accent: '#8B5CF6',
    icon: Flame,
    getRecordLabel: (d) => `${d.highScores.fireWaterLevelsCleared || 0}/5 fases`,
  },
  // Arcade, Estratégia & Tabuleiro
  {
    id: 'vizinho',
    label: 'Três Batidinhas Na Porta',
    tier: 'arcade',
    desc: 'Inspeção de documentos e fotos para detectar doppelgängers.',
    accent: '#A78BFA',
    icon: ScanEye,
    getRecordLabel: (d) => `${d.highScores.neighborShiftsCleared || 0} turnos`,
  },
  {
    id: 'xadrez',
    label: 'Xadrez',
    tier: 'arcade',
    desc: 'Partida clássica completa com notação algébrica e saldo material.',
    accent: '#C084FC',
    icon: Crown,
    getRecordLabel: (d) => `${d.highScores.chessWins || 0} vitórias`,
  },
  {
    id: 'snake',
    label: 'Lúcia, A Cobra',
    tier: 'arcade',
    desc: 'Arcade retrô 60 FPS com maçãs douradas e 3 modos.',
    accent: '#8B5CF6',
    icon: Gamepad2,
    getRecordLabel: (d) => `Recorde: ${d.highScores.snake || 0} pts`,
  },
  {
    id: 'dino',
    label: 'Jurassir: Projeto Verão',
    tier: 'arcade',
    desc: 'Corrida infinita com pulo duplo e skins desbloqueáveis.',
    accent: '#A78BFA',
    icon: Zap,
    getRecordLabel: (d) => `Recorde: ${d.highScores.dino || 0} pts`,
  },
  {
    id: 'velha',
    label: 'Asilo',
    tier: 'arcade',
    desc: 'Modo clássico imbatível e Modo Infinito (Bolt).',
    accent: '#C084FC',
    icon: Grid3X3,
    getRecordLabel: (d) => `${d.highScores.tttWins || 0} vitórias`,
  },
  {
    id: 'memoria',
    label: 'Alzheimer',
    tier: 'arcade',
    desc: 'Desafio de pares cronometrado em 3 tamanhos de tabuleiro.',
    accent: '#8B5CF6',
    icon: Trophy,
    getRecordLabel: (d) =>
      d.highScores.memoryBestMoves > 0
        ? `Melhor: ${d.highScores.memoryBestMoves} jogadas`
        : 'Sem recorde',
  },
  {
    id: 'fnaf1',
    label: 'PHP Extreme',
    tier: 'arcade',
    desc: '12 animatrônicos (IA 0–20) até 6:00 AM + Crie sua Pizzaria.',
    accent: '#A78BFA',
    icon: Camera,
    getRecordLabel: (d) =>
      `Noites: ${d.highScores.fnafNightsCleared || 0} · IA: ${d.highScores.fnafBestCustomTotal || 0}`,
  },
  {
    id: 'campo_minado',
    label: 'Menção Honrosa',
    tier: 'arcade',
    desc: 'Dedução lógica clássica com cronômetro e 3 dificuldades.',
    accent: '#C084FC',
    icon: Bomb,
    getRecordLabel: (d) =>
      d.highScores.minesweeperIniciante != null
        ? `Melhor: ${d.highScores.minesweeperIniciante}s`
        : 'Sem recorde',
  },
  {
    id: 'fnf',
    label: 'Five Night Fucking Slá',
    tier: 'arcade',
    desc: 'Ritmo 60 FPS com 4 pistas, notas hold/perigo, áudio próprio e Chart Editor.',
    accent: '#8B5CF6',
    icon: Music,
    getRecordLabel: (d) => `Recorde: ${d.highScores.fnfBestScore || 0} pts`,
  },
  {
    id: 'soul_battle',
    label: 'Conto de Baixo',
    tier: 'arcade',
    desc: 'Turnos + bullet-hell estilo Undertale com Lutar, Agir (IA), Item e Poupar.',
    accent: '#A78BFA',
    icon: Heart,
    getRecordLabel: (d) => `${d.highScores.soulBattleWins || 0} vitórias`,
  },
];

function GameCardArtwork({ gameId, accent }: { gameId: CasualGameId; accent: string }) {
  switch (gameId) {
    case 'arkanyamon':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          <rect x="44" y="14" width="36" height="50" rx="5" transform="rotate(-12 44 14)" fill={accent} opacity="0.2" stroke={accent} strokeWidth="1.4" />
          <rect x="72" y="10" width="38" height="54" rx="5" fill={accent} opacity="0.32" stroke={accent} strokeWidth="1.6" />
          <rect x="102" y="16" width="36" height="50" rx="5" transform="rotate(11 102 16)" fill={accent} opacity="0.2" stroke={accent} strokeWidth="1.4" />
          <path d="M91 25 L94 33 L102 36 L94 39 L91 47 L88 39 L80 36 L88 33 Z" fill={accent} />
        </svg>
      );
    case 'pocket_monsters':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M16 56 Q56 26 90 42 T164 24" stroke={accent} strokeWidth="1.6" strokeDasharray="4 4" opacity="0.55" />
          <circle cx="90" cy="38" r="21" stroke={accent} strokeWidth="2" fill={accent} opacity="0.14" />
          <path d="M69 38 H111" stroke={accent} strokeWidth="2" />
          <circle cx="90" cy="38" r="6" fill="var(--cg-surface)" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'fogo_agua':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M58 58 C46 46 50 30 62 18 C64 28 74 32 72 48 C71 54 65 58 58 58 Z" fill="#F97316" opacity="0.72" />
          <path d="M122 18 C134 34 136 52 122 58 C108 52 110 34 122 18 Z" fill="#38BDF8" opacity="0.72" />
          <rect x="26" y="60" width="128" height="6" rx="3" fill={accent} opacity="0.25" />
        </svg>
      );
    case 'xadrez':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((c) =>
            [0, 1, 2].map((r) =>
              (c + r) % 2 === 0 ? (
                <rect key={`${c}-${r}`} x={30 + c * 20} y={10 + r * 18} width="20" height="18" fill={accent} opacity="0.18" />
              ) : null
            )
          )}
          <path d="M74 52 L79 26 L90 36 L101 26 L106 52 Z" fill={accent} opacity="0.75" />
        </svg>
      );
    case 'snake':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M28 52 H78 V28 H122 V46" stroke={accent} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" opacity="0.78" />
          <circle cx="148" cy="46" r="6" fill="#EF4444" />
        </svg>
      );
    case 'dino':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          <line x1="18" y1="60" x2="162" y2="60" stroke={accent} strokeWidth="2" opacity="0.55" />
          <rect x="44" y="28" width="22" height="22" rx="4" fill={accent} opacity="0.75" />
          <rect x="52" y="18" width="18" height="12" rx="3" fill={accent} opacity="0.88" />
          <rect x="122" y="38" width="8" height="22" rx="2" fill={accent} opacity="0.5" />
          <rect x="115" y="44" width="6" height="8" rx="1.5" fill={accent} opacity="0.4" />
        </svg>
      );
    case 'velha':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          <line x1="76" y1="14" x2="76" y2="62" stroke={accent} strokeWidth="2" opacity="0.45" />
          <line x1="104" y1="14" x2="104" y2="62" stroke={accent} strokeWidth="2" opacity="0.45" />
          <line x1="56" y1="30" x2="124" y2="30" stroke={accent} strokeWidth="2" opacity="0.45" />
          <line x1="56" y1="46" x2="124" y2="46" stroke={accent} strokeWidth="2" opacity="0.45" />
          <circle cx="90" cy="38" r="6" stroke={accent} strokeWidth="2.2" />
          <path d="M62 18 L70 26 M70 18 L62 26" stroke="#DDD6FE" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'memoria':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          {[36, 70, 104, 138].map((x, idx) => (
            <rect
              key={x}
              x={x - 12}
              y="18"
              width="24"
              height="38"
              rx="5"
              fill={accent}
              opacity={idx === 1 || idx === 2 ? 0.36 : 0.14}
              stroke={accent}
              strokeWidth="1.4"
            />
          ))}
        </svg>
      );
    case 'fnaf1':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          <rect x="28" y="14" width="124" height="48" rx="6" stroke={accent} strokeWidth="1.5" opacity="0.55" />
          <circle cx="44" cy="26" r="4" fill={accent} />
          <line x1="34" y1="38" x2="146" y2="38" stroke={accent} strokeWidth="1" strokeDasharray="3 3" opacity="0.35" />
          <circle cx="90" cy="40" r="9" stroke={accent} strokeWidth="1.6" opacity="0.8" />
        </svg>
      );
    case 'campo_minado':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          {[0, 1, 2, 3].map((c) =>
            [0, 1, 2].map((r) => (
              <rect key={`${c}-${r}`} x={50 + c * 20} y={14 + r * 16} width="17" height="13" rx="3" fill={accent} opacity="0.2" stroke={accent} strokeWidth="1" />
            ))
          )}
          <circle cx="98" cy="36" r="5" fill="#A78BFA" />
        </svg>
      );
    case 'fnf':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          {[
            { x: 48, c: '#8B5CF6', y: 26 },
            { x: 76, c: '#A78BFA', y: 42 },
            { x: 104, c: '#C084FC', y: 20 },
            { x: 132, c: '#DDD6FE', y: 36 },
          ].map((lane) => (
            <g key={lane.x}>
              <line x1={lane.x} y1="10" x2={lane.x} y2="66" stroke={lane.c} strokeWidth="1.4" opacity="0.3" />
              <circle cx={lane.x} cy={lane.y} r="7" fill={lane.c} opacity="0.78" />
            </g>
          ))}
        </svg>
      );
    case 'soul_battle':
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          <rect x="44" y="14" width="92" height="48" rx="4" stroke={accent} strokeWidth="2" opacity="0.65" />
          <path d="M90 48 C90 48 76 39 76 31 C76 26 80 24 84 24 C87 24 89 26 90 28 C91 26 93 24 96 24 C100 24 104 26 104 31 C104 39 90 48 90 48 Z" fill={accent} />
        </svg>
      );
    case 'vizinho':
    default:
      return (
        <svg viewBox="0 0 180 76" className="w-full h-full" fill="none" aria-hidden="true">
          <rect x="46" y="14" width="88" height="48" rx="7" fill={accent} opacity="0.16" stroke={accent} strokeWidth="1.4" />
          <circle cx="68" cy="34" r="9" fill={accent} opacity="0.45" />
          <line x1="86" y1="28" x2="122" y2="28" stroke={accent} strokeWidth="2" opacity="0.65" />
          <line x1="86" y1="38" x2="116" y2="38" stroke={accent} strokeWidth="2" opacity="0.45" />
          <line x1="86" y1="48" x2="110" y2="48" stroke={accent} strokeWidth="2" opacity="0.35" />
        </svg>
      );
  }
}

export function CasualGamesView({
  data,
  arkanyamonData,
  activeGame,
  showHub: controlledShowHub,
  onShowHubChange,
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
  const [internalShowHub, setInternalShowHub] = useState(true);
  const showHub = controlledShowHub ?? internalShowHub;
  const setShowHub = (next: boolean) => {
    if (onShowHubChange) onShowHubChange(next);
    else setInternalShowHub(next);
  };
  const [genreFilter, setGenreFilter] = useState<'todos' | 'acao' | 'estrategia' | 'rpg' | 'p2p'>('todos');
  const activeGameMeta = GAME_LIST.find((g) => g.id === activeGame) || GAME_LIST[0];
  const rawDestaques = GAME_LIST.filter((g) => g.tier === 'destaque');
  const rawArcadeGames = GAME_LIST.filter((g) => g.tier === 'arcade');
  const destaques = customization
    ? customization.orderItems('casual_home_destaques', rawDestaques, (g) => g.id)
    : rawDestaques;
  const arcadeGames = customization
    ? customization.orderItems('casual_home_arcade', rawArcadeGames, (g) => g.id)
    : rawArcadeGames;
  const orderedDestaqueIds = destaques.map((g) => g.id);
  const orderedArcadeIds = arcadeGames.map((g) => g.id);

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
        className="h-11 sm:h-12 flex items-center justify-between gap-2 px-2.5 sm:px-4 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {!showHub ? (
            <AccessibleTooltip content="Voltar à Sala de Jogos (Início)" side="bottom">
              <button
                type="button"
                onClick={() => setShowHub(true)}
                aria-label="Voltar à Sala de Jogos"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[#A78BFA]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="cg-legend hidden sm:inline">Início · Jogos</span>
                <span className="cg-legend sm:hidden">Jogos</span>
              </button>
            </AccessibleTooltip>
          ) : (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--cg-ink)] whitespace-nowrap shrink-0">
              <Home className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
              <span className="tabular-nums">
                <span className="hidden sm:inline">Sala de </span>Jogos ({GAME_LIST.length})
              </span>
            </div>
          )}

          {!showHub && (
            <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-[var(--cg-ink)] whitespace-nowrap shrink-0">
              <activeGameMeta.icon className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
              <span>{activeGameMeta.label}</span>
            </div>
          )}

          <div className="flex md:hidden flex-1 min-w-0 items-center gap-1 overflow-x-auto no-scrollbar">
            {GAME_LIST.map(({ id, label, desc, icon: Icon }) => {
              const active = !showHub && activeGame === id;
              return (
                <AccessibleTooltip key={id} title={label} content={desc} side="bottom">
                  <button
                    type="button"
                    onClick={() => openGame(id)}
                    aria-label={label}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#A78BFA]/18 text-[#A78BFA]'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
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
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs font-medium text-[#A78BFA] hover:border-[#A78BFA]/60 whitespace-nowrap shrink-0 transition-colors cursor-pointer active:scale-[0.97]"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline cg-legend">Desafiar no Chat</span>
            </button>
          </AccessibleTooltip>
        )}
      </div>

      {/* Hub Sala de Jogos OR Active Lazy-Loaded Game */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {showHub ? (
          <div className="max-w-6xl mx-auto px-5 py-6 md:px-8 md:py-8 space-y-7 odira-view-enter">
            {/* Transparent Editorial Header */}
            <header className="odira-plain-header flex flex-wrap items-end justify-between gap-4 bg-transparent">
              <div className="space-y-1">
                <h1 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-[var(--cg-ink)]">
                  Sala de <span className="text-[#A78BFA]">Jogos</span>
                </h1>
                <p className="text-xs sm:text-sm text-[var(--cg-ink-muted)] font-mono tabular-nums">
                  {GAME_LIST.length} jogos prontos · offline e multiplayer P2P
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHub(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#A78BFA] text-zinc-950 hover:brightness-105 whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] transition"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Continuar: {activeGameMeta.label}</span>
              </button>
            </header>

            {/* Destaques */}
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>Destaques</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {destaques.map((g) => {
                  const Icon = g.icon;
                  const isCurrent = g.id === activeGame;
                  return (
                    <ReorderableItem
                      key={g.id}
                      groupKey="casual_home_destaques"
                      itemId={g.id}
                      orderedIds={orderedDestaqueIds}
                      label={g.label}
                      className="h-full"
                    >
                      <AccessibleTooltip title={g.label} content={g.desc} side="top">
                        <button
                          type="button"
                          onClick={() => openGame(g.id)}
                          className={`odira-surface-card group w-full h-full text-left rounded-2xl border overflow-hidden cursor-pointer bg-[var(--cg-surface)] hover:border-[#A78BFA]/60 transition-all flex flex-col ${
                            isCurrent ? 'border-[#A78BFA]/70 ring-1 ring-[#A78BFA]/40' : 'border-[var(--cg-border)]'
                          }`}
                        >
                          <div className="h-24 w-full bg-[var(--cg-surface-soft)] border-b border-[var(--cg-border)]/70 p-2.5 flex items-center justify-center overflow-hidden">
                            <div className="w-full h-full group-hover:scale-105 transition-transform duration-300">
                              <GameCardArtwork gameId={g.id} accent={g.accent} />
                            </div>
                          </div>
                          <div className="p-3.5 space-y-1.5">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                                style={{ backgroundColor: `${g.accent}20`, color: g.accent }}
                              >
                                <Icon className="w-4 h-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-[var(--cg-ink)] group-hover:text-[#A78BFA] transition-colors truncate">
                                  {g.label}
                                </div>
                                <div className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)] truncate">
                                  {g.getRecordLabel(data, arkanyamonData)}
                                </div>
                              </div>
                            </div>
                            {showDesc && (
                              <p className="text-[11px] text-[var(--cg-ink-muted)] line-clamp-2">
                                {g.desc}
                              </p>
                            )}
                          </div>
                        </button>
                      </AccessibleTooltip>
                    </ReorderableItem>
                  );
                })}
              </div>
            </section>

            {/* Arcade, Estratégia & Tabuleiro */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                  <Gamepad2 className="w-3.5 h-3.5 text-[#A78BFA]" />
                  <span>Arcade, Estratégia &amp; Tabuleiro</span>
                </div>
                <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 text-xs overflow-x-auto no-scrollbar max-w-full pb-0.5 sm:pb-0">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      { id: 'acao', label: 'Ação & Ritmo' },
                      { id: 'estrategia', label: 'Estratégia' },
                      { id: 'rpg', label: 'RPG & Cartas' },
                      { id: 'p2p', label: 'P2P' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setGenreFilter(tab.id)}
                      className={`px-3 py-1 rounded-xl border transition cursor-pointer whitespace-nowrap ${
                        genreFilter === tab.id
                          ? 'border-[#A78BFA] bg-[#A78BFA] text-zinc-950 font-semibold'
                          : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[#A78BFA]/40'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {arcadeGames
                  .filter((g) => {
                    if (genreFilter === 'todos') return true;
                    if (genreFilter === 'acao') {
                      return ['fogo_agua', 'snake', 'dino', 'fnf', 'soul_battle', 'fnaf1'].includes(g.id);
                    }
                    if (genreFilter === 'estrategia') {
                      return ['xadrez', 'velha', 'memoria', 'campo_minado', 'vizinho'].includes(g.id);
                    }
                    if (genreFilter === 'rpg') {
                      return ['arkanyamon', 'pocket_monsters'].includes(g.id);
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
                      <ReorderableItem
                        key={g.id}
                        groupKey="casual_home_arcade"
                        itemId={g.id}
                        orderedIds={orderedArcadeIds}
                        label={g.label}
                        className="h-full"
                      >
                        <AccessibleTooltip title={g.label} content={g.desc} side="top">
                          <button
                            type="button"
                            onClick={() => openGame(g.id)}
                            className={`odira-surface-card group w-full h-full text-left rounded-2xl border overflow-hidden cursor-pointer bg-[var(--cg-surface)] hover:border-[#A78BFA]/60 transition-all flex flex-col ${
                              isCurrent ? 'border-[#A78BFA]/70 ring-1 ring-[#A78BFA]/40' : 'border-[var(--cg-border)]'
                            }`}
                          >
                            <div className="h-20 w-full bg-[var(--cg-surface-soft)] border-b border-[var(--cg-border)]/70 p-2 flex items-center justify-center overflow-hidden">
                              <div className="w-full h-full group-hover:scale-105 transition-transform duration-300">
                                <GameCardArtwork gameId={g.id} accent={g.accent} />
                              </div>
                            </div>
                            <div className="p-2.5 space-y-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                                  style={{ backgroundColor: `${g.accent}20`, color: g.accent }}
                                >
                                  <Icon className="w-3.5 h-3.5" />
                                </span>
                                <div className="text-xs font-semibold text-[var(--cg-ink)] group-hover:text-[#A78BFA] transition-colors truncate">
                                  {g.label}
                                </div>
                              </div>
                              <div className="text-[10px] font-mono tabular-nums text-[var(--cg-ink-muted)] truncate">
                                {g.getRecordLabel(data, arkanyamonData)}
                              </div>
                            </div>
                          </button>
                        </AccessibleTooltip>
                      </ReorderableItem>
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
                  onNotify(`Fase ${cleared} de SharkLava e BoyGirl concluída!`);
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
                  onNotify(`Turno ${shiftNum} de Três Batidinhas Na Porta concluído!`);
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
                  onNotify(`Novo recorde em Menção Honrosa (${presetKey}): ${seconds}s!`);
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
