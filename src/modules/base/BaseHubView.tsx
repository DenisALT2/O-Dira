import { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clapperboard,
  Disc3,
  Feather,
  Gamepad2,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Music2,
  Palette,
  Pause,
  Play,
  Shield,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Swords,
  User,
} from 'lucide-react';
import type {
  ArtModuleId,
  CalendarWorkspaceData,
  CasualGameId,
  CasualWorkspaceData,
  CharacterAvatar,
  GalleryWorkspaceData,
  Universe,
  VaultNote,
} from '../../types/vault';
import type { RpgWorkspaceData } from '../../types/rpg';
import { useGlobalAudio } from '../../contexts/GlobalAudioContext';
import { AccessibleTooltip } from '../../components/ui';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { playUiSound } from '../../services/uiSoundService';

type BentoWidgetId = 'quick_actions' | 'music' | 'literary' | 'rpg' | 'casual' | 'pontual_visual';

const WIDGET_LABELS: Record<BentoWidgetId, string> = {
  quick_actions: 'Ações Rápidas',
  music: 'Mini-Vitrola ao Vivo',
  literary: 'Literário & Personagem',
  rpg: 'Mesa de RPG Ativa',
  casual: 'Sala de Jogos Casual',
  pontual_visual: 'Pontual & Galeria',
};

const STORAGE_KEY = 'odira_base_bento_widgets_v1';

function loadVisibleWidgets(): Record<BentoWidgetId, boolean> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<BentoWidgetId, boolean>>;
      return {
        quick_actions: parsed.quick_actions ?? true,
        music: parsed.music ?? true,
        literary: parsed.literary ?? true,
        rpg: parsed.rpg ?? true,
        casual: parsed.casual ?? true,
        pontual_visual: parsed.pontual_visual ?? true,
      };
    }
  } catch {
    // ignore
  }
  return {
    quick_actions: true,
    music: true,
    literary: true,
    rpg: true,
    casual: true,
    pontual_visual: true,
  };
}

export interface BaseHubViewProps {
  universe: Universe;
  notes: VaultNote[];
  avatars: CharacterAvatar[];
  galleryData: GalleryWorkspaceData;
  calendarData: CalendarWorkspaceData;
  casualData: CasualWorkspaceData;
  activeCasualGame: CasualGameId;
  rpgData: RpgWorkspaceData;
  onJumpToModule: (mod: ArtModuleId) => void;
  onOpenNote: (noteId: string) => void;
  onOpenCharacterChat: (noteId: string) => void;
  onCreateNewChapter: () => void;
  onOpenCasualGame: (gameId: CasualGameId) => void;
  onToggleTodo: (todoId: string) => void;
  onOpenCrossSpacePicker: () => void;
  onOpenCommandPalette: () => void;
}

export function BaseHubView({
  universe,
  notes,
  avatars,
  galleryData,
  calendarData,
  casualData,
  activeCasualGame,
  rpgData,
  onJumpToModule,
  onOpenNote,
  onOpenCharacterChat,
  onCreateNewChapter,
  onOpenCasualGame,
  onToggleTodo,
  onOpenCrossSpacePicker,
  onOpenCommandPalette,
}: BaseHubViewProps) {
  const audio = useGlobalAudio();
  const [widgets, setWidgets] = useState<Record<BentoWidgetId, boolean>>(loadVisibleWidgets);
  const [customizing, setCustomizing] = useState(false);

  const toggleWidget = (id: BentoWidgetId) => {
    playUiSound('toggle');
    setWidgets((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Last edited document in WordCraft
  const latestDoc = useMemo(() => {
    const docs = notes.filter((n) => n.type !== 'personagem');
    const sorted = [...docs].sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || '')
    );
    return sorted[0] || null;
  }, [notes]);

  const latestDocWords = useMemo(() => {
    if (!latestDoc) return 0;
    const txt = latestDoc.blocks.map((b) => b.content).join(' ').trim();
    return txt ? txt.split(/\s+/).length : 0;
  }, [latestDoc]);

  // Featured character
  const featuredCharacter = useMemo(() => {
    const chars = notes.filter((n) => n.type === 'personagem');
    return chars[0] || null;
  }, [notes]);

  const featuredCharAvatar = useMemo(() => {
    if (!featuredCharacter) return null;
    if (featuredCharacter.coverImage) return featuredCharacter.coverImage;
    const match = avatars.find(
      (a) => a.name.toLowerCase() === featuredCharacter.title.toLowerCase()
    );
    return match?.previewDataUrl || null;
  }, [featuredCharacter, avatars]);

  // Active RPG campaign
  const activeCampaign = useMemo(() => {
    if (!rpgData.campaigns.length) return null;
    return (
      rpgData.campaigns.find((c) => c.id === rpgData.activeCampaignId) ||
      rpgData.campaigns[0]
    );
  }, [rpgData]);

  // Upcoming todos
  const upcomingTodos = useMemo(() => {
    return (calendarData.todos || []).slice(0, 4);
  }, [calendarData.todos]);

  // Recent gallery images
  const recentGallery = useMemo(() => {
    return (galleryData.items || [])
      .filter((i) => i.kind === 'image' && Boolean(i.thumbDataUrl))
      .slice(0, 4);
  }, [galleryData.items]);

  // Casual high score
  const casualScore = useMemo(() => {
    const hs = casualData.highScores;
    if (!hs) return 0;
    if (activeCasualGame === 'snake') return hs.snake || 0;
    if (activeCasualGame === 'dino') return hs.dino || 0;
    if (activeCasualGame === 'xadrez') return hs.chessWins || 0;
    if (activeCasualGame === 'velha') return hs.tttWins || 0;
    if (activeCasualGame === 'tower_defense') return hs.towerDefenseBestWave || 0;
    return hs.snake || hs.dino || 0;
  }, [casualData, activeCasualGame]);

  const quickActions: Array<{
    id: string;
    label: string;
    icon: typeof Swords;
    color: string;
    onClick: () => void;
  }> = [
    {
      id: 'rpg',
      label: 'Mesa de RPG',
      icon: Swords,
      color: '#EF4444',
      onClick: () => onJumpToModule('rpg'),
    },
    {
      id: 'chapter',
      label: 'Novo Capítulo',
      icon: Feather,
      color: '#F59E0B',
      onClick: onCreateNewChapter,
    },
    {
      id: 'visual',
      label: 'Nova Prancheta',
      icon: Palette,
      color: '#60A5FA',
      onClick: () => onJumpToModule('visual'),
    },
    {
      id: 'daw',
      label: 'Estúdio DAW',
      icon: Music2,
      color: '#34D399',
      onClick: () => onJumpToModule('musico'),
    },
    {
      id: 'cinema',
      label: 'Novo Projeto',
      icon: Clapperboard,
      color: '#F472B6',
      onClick: () => onJumpToModule('cinematico'),
    },
    {
      id: 'casual',
      label: 'Sala de Jogos',
      icon: Gamepad2,
      color: '#A78BFA',
      onClick: () => onJumpToModule('casual'),
    },
  ];

  return (
    <div className="h-full w-full overflow-y-auto px-5 py-5 md:px-7 md:py-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--cg-accent)]" />
              <span className="text-[11px] uppercase tracking-wider font-semibold text-[var(--cg-ink-muted)]">
                Base · {universe.name}
              </span>
            </div>
            <h1 className="text-xl font-bold text-[var(--cg-ink)] truncate">
              Painel Central O-DIRÃ
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <AccessibleTooltip content="Abrir Seletor Unificado do Cofre (Cross-Space)">
              <button
                type="button"
                onClick={() => {
                  playUiSound('click');
                  onOpenCrossSpacePicker();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80 hover:bg-white/[0.06] text-xs font-medium text-[var(--cg-ink)] transition"
              >
                <Layers className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                <span>Cofre</span>
              </button>
            </AccessibleTooltip>

            <AccessibleTooltip content="Abrir Command Palette" shortcut="Ctrl+K">
              <button
                type="button"
                onClick={() => {
                  playUiSound('palette');
                  onOpenCommandPalette();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80 hover:bg-white/[0.06] text-xs font-medium text-[var(--cg-ink)] transition"
              >
                <span>Ctrl+K</span>
              </button>
            </AccessibleTooltip>

            <AccessibleTooltip content="Mostrar ou ocultar widgets do painel Bento">
              <button
                type="button"
                onClick={() => {
                  playUiSound('click');
                  setCustomizing((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition ${
                  customizing
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent)]/15 text-[var(--cg-accent)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-surface)]/80 hover:bg-white/[0.06] text-[var(--cg-ink)]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Personalizar Widgets</span>
              </button>
            </AccessibleTooltip>
          </div>
        </div>

        {/* Widget Customizer Strip */}
        {customizing && (
          <div className="p-3 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/90 flex flex-wrap items-center gap-2">
            {(Object.keys(WIDGET_LABELS) as BentoWidgetId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => toggleWidget(id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                  widgets[id]
                    ? 'border-[var(--cg-accent)]/60 bg-[var(--cg-accent)]/15 text-[var(--cg-ink)]'
                    : 'border-[var(--cg-border)] bg-transparent text-[var(--cg-ink-muted)] opacity-60'
                }`}
              >
                {WIDGET_LABELS[id]}
              </button>
            ))}
          </div>
        )}

        {/* Quick Actions Bar */}
        {widgets.quick_actions && (
          <ModuleErrorBoundary moduleName={WIDGET_LABELS.quick_actions} layer="widget" compact resetKeys={[universe.id, "quick_actions"]}>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    playUiSound('switch');
                    act.onClick();
                  }}
                  className="group p-3 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80 hover:bg-white/[0.06] hover:border-white/20 transition flex items-center gap-2.5 text-left"
                >
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${act.color}20`, color: act.color }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                    {act.label}
                  </span>
                </button>
              );
            })}
          </div>
          </ModuleErrorBoundary>
        )}

        {/* Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Widget 1: Mini-Vitrola ao Vivo */}
          {widgets.music && (
            <ModuleErrorBoundary moduleName={WIDGET_LABELS.music} layer="widget" compact resetKeys={[universe.id, "music"]}>
            <section className="p-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/85 backdrop-blur-md flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Disc3 className="w-4 h-4 text-emerald-400" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                    Mini-Vitrola
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('switch');
                    onJumpToModule('musico');
                  }}
                  className="text-[11px] text-[var(--cg-accent)] hover:underline"
                >
                  Abrir Músico
                </button>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="relative w-16 h-16 shrink-0">
                  <div
                    className={`w-16 h-16 rounded-full border-2 border-white/15 bg-zinc-900 flex items-center justify-center overflow-hidden shadow-lg ${
                      audio.isPlaying ? 'animate-spin' : ''
                    }`}
                    style={{ animationDuration: '5s' }}
                  >
                    {audio.activeAlbum?.coverUrl ? (
                      <img
                        src={audio.activeAlbum.coverUrl}
                        alt={audio.activeAlbum.title}
                        className="w-full h-full object-cover opacity-85"
                      />
                    ) : (
                      <svg viewBox="0 0 64 64" className="w-full h-full">
                        <circle cx="32" cy="32" r="30" fill="#18181b" />
                        <circle cx="32" cy="32" r="22" fill="none" stroke="#3f3f46" strokeWidth="1" />
                        <circle cx="32" cy="32" r="14" fill="none" stroke="#3f3f46" strokeWidth="1" />
                        <circle cx="32" cy="32" r="8" fill="#10b981" />
                        <circle cx="32" cy="32" r="2.5" fill="#09090b" />
                      </svg>
                    )}
                    <div className="absolute w-3 h-3 rounded-full bg-[var(--cg-bg)] border border-white/25" />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                    {audio.currentTrack?.title || audio.activeAlbum?.title || 'Sem disco ativo'}
                  </div>
                  <div className="text-xs text-[var(--cg-ink-muted)] truncate">
                    {audio.currentTrack?.artist || audio.activeAlbum?.artist || 'Escolha um álbum no Músico'}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-[var(--cg-border)]">
                <span className="text-[10px] text-[var(--cg-ink-muted)]">
                  {audio.isPlaying ? 'Tocando agora' : 'Pausado'}
                </span>
                <div className="flex items-center gap-1">
                  <AccessibleTooltip content="Faixa anterior">
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('click');
                        void audio.playPrev();
                      }}
                      aria-label="Faixa anterior"
                      className="p-1.5 rounded-lg hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                  </AccessibleTooltip>
                  <AccessibleTooltip content={audio.isPlaying ? 'Pausar' : 'Tocar'}>
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('click');
                        void audio.togglePlayPause();
                      }}
                      aria-label={audio.isPlaying ? 'Pausar' : 'Tocar'}
                      className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 transition"
                    >
                      {audio.isPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </AccessibleTooltip>
                  <AccessibleTooltip content="Próxima faixa">
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('click');
                        void audio.playNext();
                      }}
                      aria-label="Próxima faixa"
                      className="p-1.5 rounded-lg hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  </AccessibleTooltip>
                </div>
              </div>
            </section>
            </ModuleErrorBoundary>
          )}

          {/* Widget 2: RPG Active Table */}
          {widgets.rpg && (
            <ModuleErrorBoundary moduleName={WIDGET_LABELS.rpg} layer="widget" compact resetKeys={[universe.id, "rpg"]}>
            <section className="p-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/85 backdrop-blur-md flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Swords className="w-4 h-4 text-rose-400" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                    Mesa de RPG
                  </h2>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 font-semibold">
                  {rpgData.role === 'gm' ? 'Mestre' : 'Jogador'}
                </span>
              </div>

              {activeCampaign ? (
                <div className="space-y-1.5">
                  <div className="text-sm font-bold text-[var(--cg-ink)] truncate">
                    {activeCampaign.name}
                  </div>
                  <div className="text-xs text-[var(--cg-ink-muted)] flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-rose-400" />
                    <span>
                      Sessão #{activeCampaign.sessionNumber} · {activeCampaign.maps.length} mapa(s) ·{' '}
                      {activeCampaign.sheets.length} ficha(s)
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[var(--cg-ink-muted)]">
                  Nenhuma campanha iniciada neste Espaço.
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  playUiSound('switch');
                  onJumpToModule('rpg');
                }}
                className="w-full py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-xs font-semibold text-rose-200 transition"
              >
                Entrar na Mesa
              </button>
            </section>
            </ModuleErrorBoundary>
          )}

          {/* Widget 3: Casual Games */}
          {widgets.casual && (
            <ModuleErrorBoundary moduleName={WIDGET_LABELS.casual} layer="widget" compact resetKeys={[universe.id, "casual"]}>
            <section className="p-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/85 backdrop-blur-md flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-violet-400" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                    Casual (18 Jogos)
                  </h2>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 font-semibold">
                  Recorde: {casualScore}
                </span>
              </div>

              <div>
                <div className="text-sm font-bold text-[var(--cg-ink)] capitalize">
                  {activeCasualGame.replace(/_/g, ' ')}
                </div>
                <div className="text-xs text-[var(--cg-ink-muted)]">
                  Último jogo aberto · Multiplayer P2P disponível
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playUiSound('switch');
                  onOpenCasualGame(activeCasualGame);
                }}
                className="w-full py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/30 text-xs font-semibold text-violet-200 transition"
              >
                Jogar Agora
              </button>
            </section>
            </ModuleErrorBoundary>
          )}

          {/* Widget 4: Literary + Featured Character */}
          {widgets.literary && (
            <ModuleErrorBoundary moduleName={WIDGET_LABELS.literary} layer="widget" compact resetKeys={[universe.id, "literary"]}>
            <section className="p-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/85 backdrop-blur-md md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Latest Doc */}
              <div className="flex flex-col justify-between gap-3 sm:pr-4 sm:border-r border-[var(--cg-border)]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-amber-400" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                      WordCraft
                    </h2>
                  </div>
                  <span className="text-[10px] text-[var(--cg-ink-muted)]">
                    {latestDocWords} palavras
                  </span>
                </div>

                <div>
                  <div className="text-sm font-bold text-[var(--cg-ink)] truncate">
                    {latestDoc?.title || 'Sem documentos recentes'}
                  </div>
                  <div className="text-xs text-[var(--cg-ink-muted)] line-clamp-2 mt-0.5">
                    {latestDoc?.summary || 'Crie um novo capítulo ou continue sua escrita.'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playUiSound('switch');
                    if (latestDoc) onOpenNote(latestDoc.id);
                    else onCreateNewChapter();
                  }}
                  className="w-full py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-xs font-semibold text-amber-200 transition"
                >
                  {latestDoc ? 'Continuar Escrevendo' : 'Novo Capítulo'}
                </button>
              </div>

              {/* Featured Character */}
              <div className="flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-amber-300" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                      Personagem em Destaque
                    </h2>
                  </div>
                </div>

                {featuredCharacter ? (
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-white/[0.06] border border-[var(--cg-border)] overflow-hidden shrink-0 flex items-center justify-center">
                      {featuredCharAvatar ? (
                        <img
                          src={featuredCharAvatar}
                          alt={featuredCharacter.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-5 h-5 text-amber-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-[var(--cg-ink)] truncate">
                        {featuredCharacter.title}
                      </div>
                      <div className="text-xs italic text-[var(--cg-ink-muted)] line-clamp-2">
                        “
                        {featuredCharacter.characterProfile?.roleplayGreeting ||
                          featuredCharacter.summary ||
                          'Pronto para interpretação.'}
                        ”
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[var(--cg-ink-muted)]">
                    Crie uma ficha de personagem no módulo Literário.
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    playUiSound('switch');
                    if (featuredCharacter) onOpenCharacterChat(featuredCharacter.id);
                    else onJumpToModule('literario');
                  }}
                  className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-[var(--cg-border)] text-xs font-semibold text-[var(--cg-ink)] inline-flex items-center justify-center gap-1.5 transition"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
                  <span>{featuredCharacter ? 'Interpretar Personagem' : 'Abrir Personagens'}</span>
                </button>
              </div>
            </section>
            </ModuleErrorBoundary>
          )}

          {/* Widget 5: Pontual & Visual */}
          {widgets.pontual_visual && (
            <ModuleErrorBoundary moduleName={WIDGET_LABELS.pontual_visual} layer="widget" compact resetKeys={[universe.id, "pontual_visual"]}>
            <section className="p-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/85 backdrop-blur-md flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-sky-400" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                    Pontual & Visual
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('switch');
                    onJumpToModule('pontual');
                  }}
                  className="text-[11px] text-sky-400 hover:underline"
                >
                  Agenda
                </button>
              </div>

              <div className="space-y-1.5">
                {upcomingTodos.length === 0 ? (
                  <div className="text-xs text-[var(--cg-ink-muted)]">
                    Nenhum afazer pendente hoje.
                  </div>
                ) : (
                  upcomingTodos.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        playUiSound('click');
                        onToggleTodo(t.id);
                      }}
                      className="w-full flex items-center gap-2 text-left text-xs py-1 px-1.5 rounded-lg hover:bg-white/[0.05] transition"
                    >
                      {t.checked ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-[var(--cg-ink-muted)] shrink-0" />
                      )}
                      <span
                        className={`truncate ${
                          t.checked
                            ? 'line-through text-[var(--cg-ink-muted)]'
                            : 'text-[var(--cg-ink)]'
                        }`}
                      >
                        {t.text}
                      </span>
                    </button>
                  ))
                )}
              </div>

              {recentGallery.length > 0 && (
                <div className="pt-2 border-t border-[var(--cg-border)]">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)] flex items-center gap-1">
                      <ImageIcon className="w-3 h-3" /> Galeria Recente
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToModule('visual')}
                      className="text-[10px] text-sky-400 hover:underline"
                    >
                      Ver tudo
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {recentGallery.map((img) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => onJumpToModule('visual')}
                        className="aspect-square rounded-lg overflow-hidden border border-[var(--cg-border)] bg-black/20 hover:opacity-85 transition"
                      >
                        <img
                          src={img.thumbDataUrl}
                          alt={img.name}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
            </ModuleErrorBoundary>
          )}
        </div>
      </div>
    </div>
  );
}

export default BaseHubView;
