import { useMemo, useState, type ReactNode } from 'react';
import {
  AudioLines,
  Book,
  BookOpen,
  Box,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Disc,
  FileText,
  Film,
  Gamepad,
  Globe,
  Grid2x2,
  Image as ImageIcon,
  Map as MapIcon,
  Music,
  Pause,
  Pencil,
  PenLine,
  Pin,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  StickyNote,
  Trash2,
  Trophy,
  User,
  Check,
  X,
} from 'lucide-react';
import type {
  ArtModuleId,
  CalendarSection,
  CalendarWorkspaceData,
  CasualGameId,
  CasualWorkspaceData,
  CharacterAvatar,
  GalleryWorkspaceData,
  LibraryWorkspaceData,
  LiterarySubTool,
  MusicSubTool,
  MusicWorkspaceData,
  QuickNoteItem,
  StudioWorkspaceData,
  TimelineEvent,
  Universe,
  VaultNote,
  VisualSubTool,
  VisualWorkspaceData,
  WorldBibleEntry,
  WorldMap,
} from '../../types/vault';
import {
  ART_MODULES,
  getArtModuleMeta,
  getModuleAccentCss,
  getUniverseModules,
} from '../../data/workspaceFormats';
import { useGlobalAudio } from '../../contexts/GlobalAudioContext';
import { AccessibleTooltip } from '../../components/ui';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { useCustomization } from '../../components/CustomizationProvider';
import { ReorderableItem } from '../../components/common/Reorderable';
import { extractGreetingFirstName } from '../../utils/mediaConvert';
import { sortAndFilterQuickNotes } from '../../utils/reorderLogic';
import { playUiSound } from '../../services/uiSoundService';

type ContentModuleId = Exclude<ArtModuleId, 'base'>;

type WidgetId =
  | 'base_notas_rapidas'
  | 'vis_galeria'
  | 'vis_moodboard'
  | 'vis_criacao'
  | 'lit_documentos'
  | 'lit_biblioteca'
  | 'lit_personagens'
  | 'lit_worldbuilding'
  | 'mus_albuns'
  | 'mus_sfx'
  | 'cin_projetos'
  | 'cas_ultimo'
  | 'cas_recordes'
  | 'pon_afazeres'
  | 'pon_agenda'
  | 'pon_estudos';

interface WidgetMeta {
  id: WidgetId;
  module: ArtModuleId;
  label: string;
}

const ALL_WIDGETS: WidgetMeta[] = [
  // Base / Universal
  { id: 'base_notas_rapidas', module: 'base', label: 'Notas Rápidas' },
  // Visual
  { id: 'vis_galeria', module: 'visual', label: 'Galeria' },
  { id: 'vis_moodboard', module: 'visual', label: 'MoodBoard' },
  { id: 'vis_criacao', module: 'visual', label: 'Desenho & 3D' },
  // Literário
  { id: 'lit_documentos', module: 'literario', label: 'Documentos & Livros' },
  { id: 'lit_biblioteca', module: 'literario', label: 'Biblioteca' },
  { id: 'lit_personagens', module: 'literario', label: 'Personagens' },
  { id: 'lit_worldbuilding', module: 'literario', label: 'WorldBuilding' },
  // Músico
  { id: 'mus_albuns', module: 'musico', label: 'Álbuns (Vinil)' },
  { id: 'mus_sfx', module: 'musico', label: 'Estúdio & SFX' },
  // Cinemático
  { id: 'cin_projetos', module: 'cinematico', label: 'Estúdio de Vídeo' },
  // Casual
  { id: 'cas_ultimo', module: 'casual', label: 'Sala de Jogos' },
  { id: 'cas_recordes', module: 'casual', label: 'Recordes' },
  // Pontual
  { id: 'pon_afazeres', module: 'pontual', label: 'Afazeres' },
  { id: 'pon_agenda', module: 'pontual', label: 'Agenda' },
  { id: 'pon_estudos', module: 'pontual', label: 'Estudos' },
];

const CASUAL_GAME_LABELS: Record<CasualGameId, string> = {
  arkanyamon: 'Arkanyamon',
  fogo_agua: 'SharkLava e BoyGirl',
  vizinho: 'Três Batidinhas Na Porta',
  pocket_monsters: 'Poké Sabor',
  xadrez: 'Xadrez',
  snake: 'Lúcia, A Cobra',
  dino: 'Jurassir: Projeto Verão',
  velha: 'Asilo',
  memoria: 'Alzheimer',
  fnaf1: 'PHP Extreme',
  campo_minado: 'Menção Honrosa',
  fnf: 'Five Night Fucking Slá',
  soul_battle: 'Conto de Baixo',
};

const WEEKDAYS_PT = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const MONTHS_PT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

const STORAGE_KEY = 'odira_inicio_widgets_v2';

function loadVisibleWidgets(): Record<WidgetId, boolean> {
  const defaults = Object.fromEntries(
    ALL_WIDGETS.map((w) => [w.id, true])
  ) as Record<WidgetId, boolean>;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<WidgetId, boolean>>;
      for (const w of ALL_WIDGETS) {
        if (typeof parsed[w.id] === 'boolean') {
          defaults[w.id] = parsed[w.id]!;
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

function extractFirstName(rawName?: string | null): string {
  return extractGreetingFirstName(rawName);
}

function formatShortDate(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

/**
 * Compact circular SVG progress ring used in phone-style widgets
 */
function ProgressRing({
  percent,
  color,
  size = 44,
  stroke = 4,
  label,
}: {
  percent: number;
  color: string;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const safePct = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (safePct / 100) * circ;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--cg-border)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-300"
        />
      </svg>
      <span className="absolute text-[10px] font-mono font-semibold tabular-nums text-[var(--cg-ink)]">
        {label ?? `${safePct}%`}
      </span>
    </div>
  );
}

/**
 * Clickable widget header where the title itself navigates to the tool
 */
function WidgetHeader({
  icon,
  title,
  tooltip,
  onClick,
  trailing,
}: {
  icon: ReactNode;
  title: string;
  tooltip: string;
  onClick: () => void;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="flex-1 min-w-0">
        <AccessibleTooltip content={tooltip} side="top">
          <button
            type="button"
            onClick={() => {
              playUiSound('switch');
              onClick();
            }}
            aria-label={tooltip}
            className="group/title inline-flex items-center gap-2 min-w-0 max-w-full rounded-lg py-0.5 -ml-1 px-1 text-left transition-colors hover:bg-[var(--hover-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] cursor-pointer"
          >
            <span className="shrink-0">{icon}</span>
            <span className="text-xs font-semibold text-[var(--cg-ink)] group-hover/title:text-[var(--cg-accent-text)] transition-colors truncate">
              {title}
            </span>
          </button>
        </AccessibleTooltip>
      </h3>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}

export interface BaseHubViewProps {
  universe: Universe;
  userDisplayName?: string | null;
  customDisplayName?: string;
  onUpdateCustomDisplayName?: (name: string) => void;
  quickNotes?: QuickNoteItem[];
  onAddQuickNote?: (text: string, options?: { moduleTag?: ArtModuleId; color?: string }) => void;
  onUpdateQuickNote?: (
    id: string,
    patch: Partial<Pick<QuickNoteItem, 'text' | 'moduleTag' | 'color' | 'pinned'>>
  ) => void;
  onDeleteQuickNote?: (id: string) => void;
  notes: VaultNote[];
  avatars: CharacterAvatar[];
  events: TimelineEvent[];
  maps: WorldMap[];
  bibleEntries: WorldBibleEntry[];
  visualData: VisualWorkspaceData;
  galleryData: GalleryWorkspaceData;
  libraryData: LibraryWorkspaceData;
  musicData: MusicWorkspaceData;
  studioData: StudioWorkspaceData;
  calendarData: CalendarWorkspaceData;
  casualData: CasualWorkspaceData;
  activeCasualGame: CasualGameId;
  onJumpToModule: (mod: ArtModuleId) => void;
  onOpenVisualTool: (tool: VisualSubTool) => void;
  onOpenLiteraryTool: (tool: LiterarySubTool) => void;
  onOpenBook: (bookId: string | null) => void;
  onOpenNote: (noteId: string) => void;
  onCreateNewChapter: () => void;
  onOpenMusicTool: (tool: MusicSubTool) => void;
  onOpenCasualGame: (gameId: CasualGameId) => void;
  onOpenCalendarSection: (sec: CalendarSection) => void;
  onToggleTodo: (todoId: string) => void;
}

export function BaseHubView({
  universe,
  userDisplayName,
  customDisplayName,
  onUpdateCustomDisplayName,
  quickNotes = [],
  onAddQuickNote,
  onUpdateQuickNote,
  onDeleteQuickNote,
  notes,
  avatars,
  events,
  maps,
  bibleEntries,
  visualData,
  galleryData,
  libraryData,
  musicData,
  studioData,
  calendarData,
  casualData,
  activeCasualGame,
  onJumpToModule,
  onOpenVisualTool,
  onOpenLiteraryTool,
  onOpenBook,
  onOpenNote,
  onCreateNewChapter,
  onOpenMusicTool,
  onOpenCasualGame,
  onOpenCalendarSection,
  onToggleTodo,
}: BaseHubViewProps) {
  const audio = useGlobalAudio();
  const customization = useCustomization();
  const [widgets, setWidgets] = useState<Record<WidgetId, boolean>>(loadVisibleWidgets);
  const [customizing, setCustomizing] = useState(false);

  // Inline custom display name editor state
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(customDisplayName || '');

  // Quick Notes state
  const [quickNoteDraft, setQuickNoteDraft] = useState('');
  const [quickNoteTag, setQuickNoteTag] = useState<ArtModuleId>('base');
  const [quickNoteFilter, setQuickNoteFilter] = useState<ArtModuleId | 'all'>('all');

  const firstName = useMemo(() => extractFirstName(userDisplayName), [userDisplayName]);

  const todayMeta = useMemo(() => {
    const now = new Date();
    return {
      weekday: WEEKDAYS_PT[now.getDay()],
      day: now.getDate(),
      month: MONTHS_PT[now.getMonth()],
    };
  }, []);

  // Only show module-specific widgets for modules actually enabled in this space, PLUS universal Base quick notes
  const enabledContentModules = useMemo<ContentModuleId[]>(() => {
    const mods = getUniverseModules(universe);
    return mods.filter((m): m is ContentModuleId => m !== 'base');
  }, [universe]);

  const availableWidgetsByCategory = useMemo(() => {
    const baseCategory = {
      moduleId: 'base' as ArtModuleId,
      meta: getArtModuleMeta('base'),
      color: getModuleAccentCss('base'),
      items: ALL_WIDGETS.filter((w) => w.module === 'base'),
    };
    const modCategories = enabledContentModules.map((modId) => ({
      moduleId: modId as ArtModuleId,
      meta: getArtModuleMeta(modId),
      color: getModuleAccentCss(modId),
      items: ALL_WIDGETS.filter((w) => w.module === modId),
    }));
    return [baseCategory, ...modCategories];
  }, [enabledContentModules]);

  const filteredQuickNotes = useMemo(
    () => sortAndFilterQuickNotes(quickNotes, universe.id, quickNoteFilter),
    [quickNotes, universe.id, quickNoteFilter]
  );

  const toggleWidget = (id: WidgetId) => {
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

  // --- Visual data ---
  const recentGallery = useMemo(
    () =>
      (galleryData.items || [])
        .filter((i) => i.kind === 'image' && Boolean(i.thumbDataUrl))
        .slice(0, 4),
    [galleryData.items]
  );

  const activeMoodboard = useMemo(() => {
    const boards = visualData.moodboards || [];
    return boards.find((b) => b.id === visualData.activeMoodboardId) || boards[0] || null;
  }, [visualData.moodboards, visualData.activeMoodboardId]);

  // --- Literary data ---
  const latestDoc = useMemo(() => {
    const docs = notes.filter((n) => n.type !== 'personagem');
    const sorted = [...docs].sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || '')
    );
    return sorted[0] || null;
  }, [notes]);

  const latestDocExcerpt = useMemo(() => {
    if (!latestDoc) return '';
    if (latestDoc.summary?.trim()) return latestDoc.summary.trim();
    const firstBlock = latestDoc.blocks.find((b) => b.content?.trim());
    return firstBlock?.content?.trim() || '';
  }, [latestDoc]);

  const latestDocWords = useMemo(() => {
    if (!latestDoc) return 0;
    const txt = latestDoc.blocks.map((b) => b.content).join(' ').trim();
    return txt ? txt.split(/\s+/).length : 0;
  }, [latestDoc]);

  const featuredBook = useMemo(() => {
    const books = libraryData.books || [];
    const reading = books.find((b) => b.status === 'lendo');
    if (reading) return reading;
    return (
      [...books].sort((a, b) =>
        (b.lastReadAt || b.addedAt || '').localeCompare(a.lastReadAt || a.addedAt || '')
      )[0] || null
    );
  }, [libraryData.books]);

  const characterNotes = useMemo(
    () => notes.filter((n) => n.type === 'personagem'),
    [notes]
  );

  const featuredCharacter = characterNotes[0] || null;

  const featuredCharAvatar = useMemo(() => {
    if (!featuredCharacter) return null;
    if (featuredCharacter.coverImage) return featuredCharacter.coverImage;
    const match = avatars.find(
      (a) => a.name.toLowerCase() === featuredCharacter.title.toLowerCase()
    );
    return match?.previewDataUrl || null;
  }, [featuredCharacter, avatars]);

  // --- Music data ---
  const featuredTrack = useMemo(() => {
    if (audio.currentTrack) return audio.currentTrack;
    return musicData.tracks[0] || null;
  }, [audio.currentTrack, musicData.tracks]);

  const featuredAlbum = useMemo(() => {
    if (featuredTrack) {
      const byTrack = musicData.albums.find((a) => a.id === featuredTrack.albumId);
      if (byTrack) return byTrack;
    }
    return musicData.albums[0] || null;
  }, [featuredTrack, musicData.albums]);

  // --- Cinematic data ---
  const cinemaProjects = useMemo(
    () =>
      [...(studioData.projects || [])].sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      ),
    [studioData.projects]
  );

  // --- Casual data ---
  const casualRecords = useMemo(() => {
    const hs = casualData.highScores;
    if (!hs) return [];
    const entries: Array<{ label: string; value: string; score: number }> = [];
    if (hs.snake > 0) entries.push({ label: 'Lúcia, A Cobra', value: `${hs.snake} pts`, score: hs.snake });
    if (hs.dino > 0) entries.push({ label: 'Jurassir: Projeto Verão', value: `${hs.dino} pts`, score: hs.dino });
    if (hs.chessWins > 0)
      entries.push({ label: 'Xadrez', value: `${hs.chessWins} vit.`, score: hs.chessWins * 40 });
    if ((hs.fnafNightsCleared || 0) > 0)
      entries.push({
        label: 'PHP Extreme',
        value: `Noite ${hs.fnafNightsCleared}`,
        score: (hs.fnafNightsCleared || 0) * 50,
      });
    if ((hs.fireWaterLevelsCleared || 0) > 0)
      entries.push({
        label: 'SharkLava e BoyGirl',
        value: `${hs.fireWaterLevelsCleared} fases`,
        score: (hs.fireWaterLevelsCleared || 0) * 35,
      });
    if ((hs.neighborShiftsCleared || 0) > 0)
      entries.push({
        label: 'Três Batidinhas Na Porta',
        value: `${hs.neighborShiftsCleared} turnos`,
        score: (hs.neighborShiftsCleared || 0) * 40,
      });
    if ((hs.fnfBestScore || 0) > 0)
      entries.push({
        label: 'Five Night Fucking Slá',
        value: `${hs.fnfBestScore} pts`,
        score: hs.fnfBestScore || 0,
      });
    if ((hs.soulBattleWins || 0) > 0)
      entries.push({
        label: 'Conto de Baixo',
        value: `${hs.soulBattleWins} vit.`,
        score: (hs.soulBattleWins || 0) * 50,
      });
    return entries.slice(0, 3);
  }, [casualData.highScores]);

  // --- Pontual data ---
  const upcomingTodos = useMemo(() => {
    const all = calendarData.todos || [];
    const pending = all.filter((t) => !t.checked);
    const done = all.filter((t) => t.checked);
    return [...pending, ...done].slice(0, 4);
  }, [calendarData.todos]);

  const completedTodosCount = useMemo(
    () => (calendarData.todos || []).filter((t) => t.checked).length,
    [calendarData.todos]
  );

  const upcomingEvents = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    return [...(calendarData.events || [])]
      .filter((ev) => ev.date >= todayIso)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3);
  }, [calendarData.events]);

  const featuredStudyDoc = useMemo(() => {
    const docs = calendarData.studyDocs || [];
    const pinned = docs.find((d) => d.pinned);
    if (pinned) return pinned;
    return (
      [...docs].sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      )[0] || null
    );
  }, [calendarData.studyDocs]);

  const cardShellCls =
    'p-3 rounded-2xl odira-surface-card border border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-col gap-2.5 transition-all hover:border-[var(--cg-accent)]/40';

  const renderWidget = (id: WidgetId) => {
    switch (id) {
      /* ---------------- NOTAS RÁPIDAS (UNIVERSAL) ---------------- */
      case 'base_notas_rapidas':
        return (
          <section className={`${cardShellCls} h-full`}>
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 min-w-0">
                <StickyNote className="w-4 h-4 text-[var(--cg-accent)] shrink-0" strokeWidth={1.7} />
                <h3 className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                  Notas Rápidas
                </h3>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <select
                  aria-label="Filtrar notas rápidas por módulo"
                  value={quickNoteFilter}
                  onChange={(e) => setQuickNoteFilter(e.target.value as ArtModuleId | 'all')}
                  className="text-[10px] px-1.5 py-0.5 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] outline-none cursor-pointer"
                >
                  <option value="all">Todos</option>
                  {ART_MODULES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)] pl-0.5">
                  {filteredQuickNotes.length}
                </span>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!quickNoteDraft.trim() || !onAddQuickNote) return;
                playUiSound('click');
                onAddQuickNote(quickNoteDraft, { moduleTag: quickNoteTag });
                setQuickNoteDraft('');
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={quickNoteDraft}
                onChange={(e) => setQuickNoteDraft(e.target.value)}
                placeholder="Anotar ideia rápida..."
                aria-label="Nova nota rápida"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs text-[var(--cg-ink)] placeholder:text-[var(--cg-ink-muted)] focus:border-[var(--cg-accent)] outline-none"
              />
              <select
                aria-label="Módulo da nota"
                value={quickNoteTag}
                onChange={(e) => setQuickNoteTag(e.target.value as ArtModuleId)}
                className="w-[74px] px-1.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[10px] text-[var(--cg-ink-muted)] outline-none cursor-pointer shrink-0"
              >
                {ART_MODULES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <AccessibleTooltip content="Adicionar nota rápida" side="top">
                <button
                  type="submit"
                  disabled={!quickNoteDraft.trim()}
                  aria-label="Salvar nota rápida"
                  className="p-1.5 rounded-lg bg-[var(--cg-accent)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-40 cursor-pointer shrink-0 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>
            </form>

            <div className="h-[74px] rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-1.5 overflow-y-auto space-y-1">
              {filteredQuickNotes.length === 0 ? (
                <div className="w-full h-full flex items-center justify-center text-[11px] text-[var(--cg-ink-muted)] text-center px-2">
                  Compatível com todos os módulos — escreva acima para fixar ideias.
                </div>
              ) : (
                filteredQuickNotes.map((qn) => {
                  const tagMeta = getArtModuleMeta(qn.moduleTag || 'base');
                  const tagColor = getModuleAccentCss(qn.moduleTag || 'base');
                  return (
                    <div
                      key={qn.id}
                      className="group/qn flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-[var(--hover-tint)] transition text-xs"
                    >
                      <span
                        title={tagMeta.label}
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: tagColor }}
                      />
                      <span className="flex-1 min-w-0 truncate text-[var(--cg-ink)]">
                        {qn.text}
                      </span>
                      <span className="text-[9px] font-medium text-[var(--cg-ink-muted)] shrink-0 hidden sm:inline">
                        {tagMeta.label}
                      </span>
                      {onUpdateQuickNote && (
                        <button
                          type="button"
                          onClick={() => {
                            playUiSound('click');
                            onUpdateQuickNote(qn.id, { pinned: !qn.pinned });
                          }}
                          aria-label={qn.pinned ? 'Desafixar nota' : 'Fixar nota'}
                          className={`p-0.5 rounded cursor-pointer transition ${
                            qn.pinned
                              ? 'text-[var(--cg-accent-text)] opacity-100'
                              : 'text-[var(--cg-ink-muted)] opacity-0 group-hover/qn:opacity-80 hover:opacity-100'
                          }`}
                        >
                          <Pin className="w-3 h-3" />
                        </button>
                      )}
                      {onDeleteQuickNote && (
                        <button
                          type="button"
                          onClick={() => {
                            playUiSound('click');
                            onDeleteQuickNote(qn.id);
                          }}
                          aria-label="Excluir nota rápida"
                          className="p-0.5 rounded text-[var(--cg-ink-muted)] hover:text-rose-400 opacity-0 group-hover/qn:opacity-80 hover:opacity-100 cursor-pointer transition"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        );

      /* ---------------- VISUAL ---------------- */
      case 'vis_galeria':
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<ImageIcon className="w-4 h-4 text-[#EF4444]" strokeWidth={1.7} />}
              title="Galeria"
              tooltip="Abrir Galeria"
              onClick={() => onOpenVisualTool('galeria')}
              trailing={
                <span className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                  {galleryData.items.length}
                </span>
              }
            />

            {recentGallery.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  playUiSound('switch');
                  onOpenVisualTool('galeria');
                }}
                aria-label="Abrir Galeria com suas imagens recentes"
                className={`grid gap-1.5 rounded-xl overflow-hidden cursor-pointer group ${
                  recentGallery.length === 1
                    ? 'grid-cols-1 h-[112px]'
                    : recentGallery.length === 2
                    ? 'grid-cols-2 h-[112px]'
                    : 'grid-cols-2 grid-rows-2 h-[112px]'
                }`}
              >
                {recentGallery.map((img) => (
                  <div
                    key={img.id}
                    className="relative overflow-hidden bg-[var(--cg-surface-soft)]"
                  >
                    <img
                      src={img.thumbDataUrl}
                      alt={img.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                ))}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playUiSound('switch');
                  onOpenVisualTool('galeria');
                }}
                aria-label="Abrir Galeria para adicionar imagens"
                className="h-[112px] rounded-xl border border-dashed border-[var(--cg-border)] bg-[var(--cg-surface-soft)]/70 hover:bg-[var(--hover-tint)] flex flex-col items-center justify-center gap-2 transition cursor-pointer"
              >
                <svg
                  viewBox="0 0 88 52"
                  className="w-16 h-10 text-[#EF4444]/75"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect x="4" y="4" width="80" height="44" rx="8" stroke="currentColor" strokeWidth="1.5" />
                  <circle cx="24" cy="19" r="5" fill="currentColor" opacity="0.35" />
                  <path
                    d="M12 42 L34 22 L50 36 L62 25 L76 42"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="text-[11px] text-[var(--cg-ink-muted)]">
                  Toque para guardar imagens
                </span>
              </button>
            )}
          </section>
        );

      case 'vis_moodboard':
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<Grid2x2 className="w-4 h-4 text-[#EF4444]" strokeWidth={1.7} />}
              title="MoodBoard"
              tooltip="Abrir MoodBoard"
              onClick={() => onOpenVisualTool('moodboard')}
              trailing={
                <span className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                  {activeMoodboard ? activeMoodboard.cards.length : visualData.moodboards.length}
                </span>
              }
            />

            <button
              type="button"
              onClick={() => {
                playUiSound('switch');
                onOpenVisualTool('moodboard');
              }}
              aria-label={`Abrir MoodBoard ${activeMoodboard?.name || ''}`}
              className="relative h-[112px] w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] overflow-hidden p-3 text-left transition hover:border-[#EF4444]/50 cursor-pointer group"
            >
              {/* Tactile pinboard preview */}
              <svg
                viewBox="0 0 220 90"
                className="w-full h-full opacity-90 group-hover:scale-[1.02] transition-transform duration-300"
                fill="none"
                aria-hidden="true"
              >
                {/* Connecting string */}
                <path
                  d="M46 28 C86 12, 118 58, 168 34"
                  stroke="#EF4444"
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                  opacity="0.7"
                />
                {/* Mini pinned card 1 */}
                <g transform="rotate(-4 42 36)">
                  <rect
                    x="14"
                    y="16"
                    width="54"
                    height="38"
                    rx="6"
                    fill="var(--cg-surface)"
                    stroke="var(--cg-border)"
                    strokeWidth="1.2"
                  />
                  <rect x="20" y="22" width="42" height="18" rx="3" fill="#EF4444" opacity="0.22" />
                  <line x1="20" y1="46" x2="46" y2="46" stroke="var(--cg-ink-muted)" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
                  <circle cx="41" cy="18" r="2.8" fill="#EF4444" />
                </g>
                {/* Mini pinned card 2 */}
                <g transform="rotate(3 114 54)">
                  <rect
                    x="86"
                    y="34"
                    width="54"
                    height="36"
                    rx="6"
                    fill="var(--cg-surface)"
                    stroke="var(--cg-border)"
                    strokeWidth="1.2"
                  />
                  <line x1="94" y1="46" x2="128" y2="46" stroke="var(--cg-ink)" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
                  <line x1="94" y1="54" x2="120" y2="54" stroke="var(--cg-ink-muted)" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
                  <circle cx="113" cy="36" r="2.8" fill="#EF4444" />
                </g>
                {/* Mini pinned card 3 */}
                <g transform="rotate(-2 178 36)">
                  <rect
                    x="152"
                    y="18"
                    width="52"
                    height="36"
                    rx="6"
                    fill="var(--cg-surface)"
                    stroke="var(--cg-border)"
                    strokeWidth="1.2"
                  />
                  <circle cx="170" cy="36" r="8" fill="#EF4444" opacity="0.25" />
                  <circle cx="186" cy="36" r="8" fill="#F87171" opacity="0.25" />
                  <circle cx="178" cy="20" r="2.8" fill="#EF4444" />
                </g>
              </svg>

              <div className="absolute inset-x-3 bottom-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                  {activeMoodboard?.name || 'Quadro de Referências'}
                </span>
                {activeMoodboard && (
                  <span className="text-[10px] font-mono tabular-nums text-[var(--cg-ink-muted)] shrink-0">
                    {activeMoodboard.connectors.length} links
                  </span>
                )}
              </div>
            </button>
          </section>
        );

      case 'vis_criacao':
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<PenLine className="w-4 h-4 text-[#EF4444]" strokeWidth={1.7} />}
              title="Desenho & 3D"
              tooltip="Abrir ferramentas de criação visual"
              onClick={() => onOpenVisualTool('novo')}
            />

            <div className="grid grid-cols-2 gap-2.5 h-[112px]">
              <button
                type="button"
                onClick={() => {
                  playUiSound('switch');
                  onOpenVisualTool('novo');
                }}
                aria-label="Abrir Desenho"
                className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#EF4444]/60 hover:bg-[var(--hover-tint)] p-3 flex flex-col items-start justify-between transition cursor-pointer group"
              >
                <svg
                  viewBox="0 0 64 36"
                  className="w-14 h-8 text-[#EF4444] group-hover:scale-105 transition-transform"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M6 28 C18 6, 34 32, 58 10"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <circle cx="58" cy="10" r="3" fill="currentColor" />
                </svg>
                <div className="w-full flex items-baseline justify-between gap-1">
                  <span className="text-xs font-semibold text-[var(--cg-ink)]">Desenho</span>
                  <span className="text-xs font-mono tabular-nums text-[var(--cg-ink-muted)]">
                    {visualData.paintProjects.length}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  playUiSound('switch');
                  onOpenVisualTool('3d');
                }}
                aria-label="Abrir Estúdio 3D"
                className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#EF4444]/60 hover:bg-[var(--hover-tint)] p-3 flex flex-col items-start justify-between transition cursor-pointer group"
              >
                <Box
                  className="w-8 h-8 text-[#EF4444] group-hover:rotate-6 transition-transform"
                  strokeWidth={1.5}
                />
                <div className="w-full flex items-baseline justify-between gap-1">
                  <span className="text-xs font-semibold text-[var(--cg-ink)]">3D</span>
                  <span className="text-xs font-mono tabular-nums text-[var(--cg-ink-muted)]">
                    {visualData.scenes3d.length}
                  </span>
                </div>
              </button>
            </div>
          </section>
        );

      /* ---------------- LITERÁRIO ---------------- */
      case 'lit_documentos':
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<FileText className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.7} />}
              title="Documentos & Livros"
              tooltip={latestDoc ? `Abrir ${latestDoc.title}` : 'Criar novo documento'}
              onClick={() => {
                if (latestDoc) onOpenNote(latestDoc.id);
                else onCreateNewChapter();
              }}
              trailing={
                latestDocWords > 0 ? (
                  <span className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                    {latestDocWords} pal.
                  </span>
                ) : undefined
              }
            />

            <button
              type="button"
              onClick={() => {
                playUiSound('switch');
                if (latestDoc) onOpenNote(latestDoc.id);
                else onCreateNewChapter();
              }}
              aria-label={latestDoc ? `Continuar ${latestDoc.title}` : 'Começar novo texto'}
              className="relative h-[112px] w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#F59E0B]/55 p-3.5 pl-5 text-left overflow-hidden transition cursor-pointer"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, transparent 0px, transparent 22px, color-mix(in srgb, var(--cg-border) 55%, transparent) 22px, color-mix(in srgb, var(--cg-border) 55%, transparent) 23px)',
              }}
            >
              <span
                aria-hidden="true"
                className="absolute left-3 top-2.5 bottom-2.5 w-px bg-[#F59E0B]/50"
              />
              <div className="font-editorial text-sm font-semibold text-[var(--cg-ink)] truncate">
                {latestDoc?.title || 'Folha em branco'}
              </div>
              <p className="text-xs text-[var(--cg-ink-muted)] line-clamp-3 mt-1.5 leading-[1.55]">
                {latestDocExcerpt || 'Toque aqui para abrir o editor e começar um novo capítulo.'}
              </p>
            </button>
          </section>
        );

      case 'lit_biblioteca': {
        const progressPct =
          featuredBook && featuredBook.totalUnits > 0
            ? Math.min(100, Math.round((featuredBook.currentUnit / featuredBook.totalUnits) * 100))
            : 0;
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<Book className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.7} />}
              title="Biblioteca"
              tooltip={featuredBook ? `Continuar leitura de ${featuredBook.title}` : 'Abrir Biblioteca'}
              onClick={() => onOpenBook(featuredBook ? featuredBook.id : null)}
              trailing={
                <span className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                  {libraryData.books.length}
                </span>
              }
            />

            <button
              type="button"
              onClick={() => {
                playUiSound('switch');
                onOpenBook(featuredBook ? featuredBook.id : null);
              }}
              aria-label={featuredBook ? `Continuar lendo ${featuredBook.title}` : 'Abrir Biblioteca'}
              className="h-[112px] w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#F59E0B]/55 p-3 flex items-center gap-3 text-left transition cursor-pointer"
            >
              {/* Miniature book cover */}
              <div
                className="w-16 h-24 rounded-lg border border-black/15 shrink-0 overflow-hidden flex flex-col justify-between p-1.5 shadow-sm relative"
                style={{
                  backgroundColor: featuredBook?.coverColor || '#B45309',
                }}
              >
                {featuredBook?.coverDataUrl ? (
                  <img
                    src={featuredBook.coverDataUrl}
                    alt={featuredBook.title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute left-1 top-0 bottom-0 w-px bg-white/25"
                    />
                    <Book className="w-4 h-4 text-white/90 ml-auto" strokeWidth={1.7} />
                    <span className="text-[9px] font-semibold text-white/95 line-clamp-2 leading-tight pl-1">
                      {featuredBook?.title || 'Estante'}
                    </span>
                  </>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-sm font-semibold text-[var(--cg-ink)] line-clamp-2 leading-snug">
                  {featuredBook?.title || 'Sua estante'}
                </div>
                <div className="text-xs text-[var(--cg-ink-muted)] truncate">
                  {featuredBook
                    ? featuredBook.author || featuredBook.format.toUpperCase()
                    : 'Adicione PDFs, EPUBs ou livros'}
                </div>
              </div>

              {featuredBook && (
                <ProgressRing percent={progressPct} color="#F59E0B" size={46} stroke={4} />
              )}
            </button>
          </section>
        );
      }

      case 'lit_personagens':
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<User className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.7} />}
              title="Personagens"
              tooltip={featuredCharacter ? `Abrir ficha de ${featuredCharacter.title}` : 'Abrir Personagens'}
              onClick={() => {
                if (featuredCharacter) onOpenNote(featuredCharacter.id);
                else onOpenLiteraryTool('personagens');
              }}
              trailing={
                <span className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                  {characterNotes.length}
                </span>
              }
            />

            <button
              type="button"
              onClick={() => {
                playUiSound('switch');
                if (featuredCharacter) onOpenNote(featuredCharacter.id);
                else onOpenLiteraryTool('personagens');
              }}
              aria-label={featuredCharacter ? `Abrir ${featuredCharacter.title}` : 'Criar personagem'}
              className="h-[112px] w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#F59E0B]/55 p-3 flex items-center gap-3.5 text-left transition cursor-pointer"
            >
              <div className="w-16 h-16 rounded-2xl bg-[var(--cg-surface)] border border-[#F59E0B]/35 overflow-hidden shrink-0 flex items-center justify-center">
                {featuredCharAvatar ? (
                  <img
                    src={featuredCharAvatar}
                    alt={featuredCharacter?.title || 'Personagem'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-7 h-7 text-[#F59E0B]" strokeWidth={1.5} />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                  {featuredCharacter?.title || 'Elenco vazio'}
                </div>
                <p className="text-xs italic text-[var(--cg-ink-muted)] line-clamp-2 leading-relaxed">
                  {featuredCharacter
                    ? `“${
                        featuredCharacter.characterProfile?.roleplayGreeting ||
                        featuredCharacter.summary ||
                        'Ficha pronta para edição.'
                      }”`
                    : 'Crie fichas de personagens para acompanhar seu elenco.'}
                </p>
              </div>
            </button>
          </section>
        );

      case 'lit_worldbuilding':
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<Globe className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.7} />}
              title="WorldBuilding"
              tooltip="Abrir WorldBuilding"
              onClick={() => onOpenLiteraryTool('worldbuilding')}
            />

            <button
              type="button"
              onClick={() => {
                playUiSound('switch');
                onOpenLiteraryTool('worldbuilding');
              }}
              aria-label="Abrir ferramentas de WorldBuilding"
              className="grid grid-cols-3 gap-2 h-[112px] w-full text-left cursor-pointer"
            >
              {[
                { label: 'Eventos', count: events.length, icon: Clock },
                { label: 'Mapas', count: maps.length, icon: MapIcon },
                { label: 'Verbetes', count: bibleEntries.length, icon: BookOpen },
              ].map((tile) => {
                const TileIcon = tile.icon;
                return (
                  <div
                    key={tile.label}
                    className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#F59E0B]/55 p-2.5 flex flex-col items-center justify-center gap-1.5 transition"
                  >
                    <TileIcon className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.7} />
                    <span className="text-lg font-bold font-mono tabular-nums text-[var(--cg-ink)] leading-none">
                      {tile.count}
                    </span>
                    <span className="text-[10px] text-[var(--cg-ink-muted)] truncate max-w-full">
                      {tile.label}
                    </span>
                  </div>
                );
              })}
            </button>
          </section>
        );

      /* ---------------- MÚSICO ---------------- */
      case 'mus_albuns': {
        const vinylBg = featuredAlbum?.vinylColor || '#14171F';
        const labelBg = featuredAlbum?.labelColor || '#34D399';
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={
                <Disc
                  className={`w-4 h-4 text-[#34D399] ${audio.isPlaying ? 'odira-vinyl-spin' : ''}`}
                  strokeWidth={1.7}
                />
              }
              title="Álbuns (Vinil)"
              tooltip="Abrir Álbuns e Vitrola"
              onClick={() => onOpenMusicTool('albuns')}
              trailing={
                <span className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                  {musicData.albums.length}
                </span>
              }
            />

            <div className="h-[112px] rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-3 flex items-center gap-3.5">
              {/* Spinning tactile miniature vinyl record */}
              <button
                type="button"
                onClick={() => {
                  playUiSound('switch');
                  onOpenMusicTool('albuns');
                }}
                aria-label="Abrir Vitrola"
                className={`relative w-20 h-20 rounded-full shrink-0 border border-white/15 shadow-md flex items-center justify-center cursor-pointer ${
                  audio.isPlaying ? 'odira-vinyl-spin' : ''
                }`}
                style={{
                  background: `radial-gradient(circle, ${vinylBg} 46%, rgba(255,255,255,0.08) 54%, ${vinylBg} 64%, rgba(255,255,255,0.06) 76%, ${vinylBg} 100%)`,
                }}
              >
                <span
                  className="w-7 h-7 rounded-full border border-black/30 flex items-center justify-center"
                  style={{ backgroundColor: labelBg }}
                >
                  <span className="w-2 h-2 rounded-full bg-[var(--cg-surface)]" />
                </span>
              </button>

              <div className="min-w-0 flex-1 flex flex-col justify-between h-full py-0.5">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                    {featuredTrack?.title || featuredAlbum?.title || 'Sem faixas'}
                  </div>
                  <div className="text-xs text-[var(--cg-ink-muted)] truncate">
                    {featuredTrack?.artist || featuredAlbum?.artist || 'Importe álbuns no Músico'}
                  </div>
                </div>

                {featuredTrack ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void audio.playPrev()}
                      aria-label="Faixa anterior"
                      className="w-8 h-8 rounded-full border border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-center text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--hover-tint)] cursor-pointer transition"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (audio.currentTrack) {
                          void audio.togglePlayPause();
                        } else if (featuredAlbum) {
                          const idx = Math.max(0, featuredAlbum.trackIds.indexOf(featuredTrack.id));
                          void audio.togglePlayPause(featuredAlbum.id, idx);
                        }
                      }}
                      aria-label={audio.isPlaying ? 'Pausar música' : 'Tocar música'}
                      className="w-9 h-9 rounded-full bg-[#34D399] text-[#052E16] flex items-center justify-center hover:brightness-110 active:scale-95 cursor-pointer transition shadow-xs"
                    >
                      {audio.isPlaying ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void audio.playNext()}
                      aria-label="Próxima faixa"
                      className="w-8 h-8 rounded-full border border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-center text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--hover-tint)] cursor-pointer transition"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-[#34D399] font-medium">
                    Toque no vinil para começar
                  </span>
                )}
              </div>
            </div>
          </section>
        );
      }

      case 'mus_sfx':
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<AudioLines className="w-4 h-4 text-[#34D399]" strokeWidth={1.7} />}
              title="Estúdio & SFX"
              tooltip="Abrir Estúdio de Áudio"
              onClick={() => onOpenMusicTool('estudio')}
            />

            <div className="h-[112px] flex flex-col justify-between gap-2">
              {/* Visual waveform / EQ bar strip */}
              <div className="flex items-end justify-between gap-1 h-10 px-3 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)]">
                {[38, 72, 54, 92, 66, 84, 44, 78, 56, 88, 48, 62].map((pct, i) => (
                  <span
                    key={i}
                    className={`flex-1 rounded-full bg-[#34D399]/75 ${
                      audio.isPlaying ? 'odira-eq-bar' : ''
                    }`}
                    style={{
                      height: `${pct}%`,
                      animationDelay: audio.isPlaying ? `${i * 70}ms` : undefined,
                    }}
                  />
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 flex-1">
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('switch');
                    onOpenMusicTool('estudio');
                  }}
                  aria-label="Abrir Estúdio de áudio"
                  className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#34D399]/60 hover:bg-[var(--hover-tint)] px-3 py-2 flex items-center justify-between gap-1.5 transition cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cg-ink)]">
                    <Music className="w-3.5 h-3.5 text-[#34D399]" />
                    Estúdio
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[var(--cg-ink-muted)]">
                    {musicData.tracks.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('switch');
                    onOpenMusicTool('banco_sfx');
                  }}
                  aria-label="Abrir Banco e Pastas SFX"
                  className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#34D399]/60 hover:bg-[var(--hover-tint)] px-3 py-2 flex items-center justify-between gap-1.5 transition cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cg-ink)]">
                    <AudioLines className="w-3.5 h-3.5 text-[#34D399]" />
                    SFX
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[var(--cg-ink-muted)]">
                    {musicData.sfxItems.length}
                  </span>
                </button>
              </div>
            </div>
          </section>
        );

      /* ---------------- CINEMÁTICO ---------------- */
      case 'cin_projetos': {
        const latestProj = cinemaProjects[0] || null;
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<Film className="w-4 h-4 text-[#F472B6]" strokeWidth={1.7} />}
              title="Estúdio de Vídeo"
              tooltip="Abrir Estúdio de Vídeo"
              onClick={() => onJumpToModule('cinematico')}
              trailing={
                <span className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                  {cinemaProjects.length}
                </span>
              }
            />

            <button
              type="button"
              onClick={() => {
                playUiSound('switch');
                onJumpToModule('cinematico');
              }}
              aria-label={latestProj ? `Abrir projeto ${latestProj.name}` : 'Abrir Estúdio de Vídeo'}
              className="relative h-[112px] w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#F472B6]/60 overflow-hidden p-3 flex flex-col justify-between text-left transition cursor-pointer group"
            >
              {/* Sprocket notches */}
              <div className="flex items-center justify-between gap-1.5 opacity-35" aria-hidden="true">
                {Array.from({ length: 8 }).map((_, i) => (
                  <span key={i} className="w-3.5 h-1.5 rounded-[2px] bg-[var(--cg-ink)]" />
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 px-1">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                    {latestProj?.name || 'Nova produção'}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)] mt-0.5">
                    {latestProj
                      ? `${latestProj.aspect} · ${latestProj.filmClips.length} clipes`
                      : 'Timeline, cortes e efeitos'}
                  </div>
                </div>
                <span className="w-9 h-9 rounded-full bg-[#F472B6]/20 border border-[#F472B6]/40 text-[#F472B6] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
              </div>

              {/* Miniature timeline bar */}
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-[var(--cg-border)] overflow-hidden flex gap-0.5 p-px">
                  <span className="h-full w-2/5 rounded-full bg-[#F472B6]/80" />
                  <span className="h-full w-1/4 rounded-full bg-[#F472B6]/45" />
                </div>
              </div>
            </button>
          </section>
        );
      }

      /* ---------------- CASUAL ---------------- */
      case 'cas_ultimo':
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<Gamepad className="w-4 h-4 text-[#A78BFA]" strokeWidth={1.7} />}
              title="Sala de Jogos"
              tooltip={`Jogar ${CASUAL_GAME_LABELS[activeCasualGame] || activeCasualGame}`}
              onClick={() => onOpenCasualGame(activeCasualGame)}
            />

            <button
              type="button"
              onClick={() => {
                playUiSound('switch');
                onOpenCasualGame(activeCasualGame);
              }}
              aria-label={`Jogar ${CASUAL_GAME_LABELS[activeCasualGame] || activeCasualGame}`}
              className="relative h-[112px] w-full rounded-xl border border-[#A78BFA]/30 p-3.5 flex items-center justify-between gap-3 text-left overflow-hidden transition hover:border-[#A78BFA]/70 cursor-pointer group"
              style={{
                background:
                  'linear-gradient(135deg, color-mix(in srgb, #A78BFA 18%, var(--cg-surface-soft)) 0%, var(--cg-surface-soft) 100%)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-[#A78BFA]/20 border border-[#A78BFA]/35 flex items-center justify-center shrink-0">
                  <Gamepad
                    className="w-6 h-6 text-[#A78BFA] group-hover:-rotate-6 transition-transform"
                    strokeWidth={1.6}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider font-semibold text-[#A78BFA]">
                    Em destaque
                  </div>
                  <div className="text-sm font-bold text-[var(--cg-ink)] truncate mt-0.5">
                    {CASUAL_GAME_LABELS[activeCasualGame] || activeCasualGame}
                  </div>
                </div>
              </div>

              <span className="w-10 h-10 rounded-full bg-[#A78BFA] text-[#1E1038] flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 active:scale-95 transition-transform">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </span>
            </button>
          </section>
        );

      case 'cas_recordes': {
        const maxScore = Math.max(1, ...casualRecords.map((r) => r.score));
        const rankColors = ['#F59E0B', '#94A3B8', '#D97706'];
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<Trophy className="w-4 h-4 text-[#A78BFA]" strokeWidth={1.7} />}
              title="Recordes"
              tooltip="Ver jogos e placares"
              onClick={() => onJumpToModule('casual')}
            />

            <button
              type="button"
              onClick={() => {
                playUiSound('switch');
                onJumpToModule('casual');
              }}
              aria-label="Abrir Sala de Jogos para ver recordes"
              className="h-[112px] w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#A78BFA]/55 p-3 flex flex-col justify-center gap-2 text-left transition cursor-pointer"
            >
              {casualRecords.length > 0 ? (
                casualRecords.map((rec, idx) => (
                  <div key={rec.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="inline-flex items-center gap-1.5 min-w-0 text-[var(--cg-ink)] font-medium">
                        <span
                          className="w-4 text-[10px] font-mono font-bold shrink-0"
                          style={{ color: rankColors[idx] || '#A78BFA' }}
                        >
                          #{idx + 1}
                        </span>
                        <span className="truncate">{rec.label}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--cg-ink-muted)] shrink-0">
                        {rec.value}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-[var(--cg-border)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#A78BFA]"
                        style={{ width: `${Math.max(18, Math.round((rec.score / maxScore) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center gap-1.5 text-center">
                  <Trophy className="w-6 h-6 text-[#A78BFA]/70" strokeWidth={1.5} />
                  <span className="text-[11px] text-[var(--cg-ink-muted)]">
                    Jogue para registrar seus recordes
                  </span>
                </div>
              )}
            </button>
          </section>
        );
      }

      /* ---------------- PONTUAL ---------------- */
      case 'pon_afazeres': {
        const totalTodos = calendarData.todos.length;
        const donePct = totalTodos > 0 ? Math.round((completedTodosCount / totalTodos) * 100) : 0;
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<CheckCircle2 className="w-4 h-4 text-[#38BDF8]" strokeWidth={1.7} />}
              title="Afazeres"
              tooltip="Abrir lista de Afazeres"
              onClick={() => onOpenCalendarSection('cal_tarefas')}
              trailing={
                <ProgressRing
                  percent={donePct}
                  color="#38BDF8"
                  size={30}
                  stroke={3}
                  label={`${completedTodosCount}`}
                />
              }
            />

            <div className="h-[112px] rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-2 overflow-y-auto space-y-0.5">
              {upcomingTodos.length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('switch');
                    onOpenCalendarSection('cal_tarefas');
                  }}
                  className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
                >
                  <CheckCircle2 className="w-6 h-6 text-[#38BDF8]/70" strokeWidth={1.5} />
                  <span className="text-[11px] text-[var(--cg-ink-muted)]">
                    Tudo em dia por aqui
                  </span>
                </button>
              ) : (
                upcomingTodos.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playUiSound('click');
                      onToggleTodo(t.id);
                    }}
                    className="w-full flex items-center gap-2 text-left text-xs py-1.5 px-2 rounded-lg hover:bg-[var(--hover-tint)] transition cursor-pointer"
                  >
                    {t.checked ? (
                      <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-[var(--cg-ink-muted)] shrink-0" />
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
          </section>
        );
      }

      case 'pon_agenda':
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<Calendar className="w-4 h-4 text-[#38BDF8]" strokeWidth={1.7} />}
              title="Agenda"
              tooltip="Abrir Agenda"
              onClick={() => onOpenCalendarSection('cal_agenda')}
            />

            <button
              type="button"
              onClick={() => {
                playUiSound('switch');
                onOpenCalendarSection('cal_agenda');
              }}
              aria-label="Abrir Agenda"
              className="h-[112px] w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#38BDF8]/55 p-3 flex items-center gap-3.5 text-left transition cursor-pointer"
            >
              {/* Smartphone Calendar Day Tile */}
              <div className="w-20 h-24 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-col items-center justify-center shrink-0">
                <span className="text-[10px] font-bold tracking-widest text-[#38BDF8]">
                  {todayMeta.weekday}
                </span>
                <span className="text-3xl font-extrabold font-mono tabular-nums text-[var(--cg-ink)] leading-none my-0.5">
                  {todayMeta.day}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)]">
                  {todayMeta.month}
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                {upcomingEvents.length > 0 ? (
                  upcomingEvents.map((ev) => (
                    <div key={ev.id} className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-1 h-5 rounded-full bg-[#38BDF8] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[var(--cg-ink)] truncate leading-tight">
                          {ev.title}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                          {formatShortDate(ev.date)}
                          {ev.startTime ? ` · ${ev.startTime}` : ''}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-[var(--cg-ink-muted)]">
                    Sem eventos nos próximos dias
                  </div>
                )}
              </div>
            </button>
          </section>
        );

      case 'pon_estudos':
        return (
          <section className={cardShellCls}>
            <WidgetHeader
              icon={<BookOpen className="w-4 h-4 text-[#38BDF8]" strokeWidth={1.7} />}
              title="Estudos"
              tooltip="Abrir Estudos"
              onClick={() => onOpenCalendarSection('cal_estudos')}
              trailing={
                <span className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                  {calendarData.studyDocs.length}
                </span>
              }
            />

            <button
              type="button"
              onClick={() => {
                playUiSound('switch');
                onOpenCalendarSection('cal_estudos');
              }}
              aria-label="Abrir caderno de Estudos"
              className="relative h-[112px] w-full text-left cursor-pointer group pt-1.5"
            >
              {/* Stacked flashcard back layer */}
              <div
                aria-hidden="true"
                className="absolute top-0 inset-x-3 h-4 rounded-t-xl border border-b-0 border-[var(--cg-border)] bg-[var(--cg-surface-soft)]/60"
              />
              <div className="relative h-full w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] group-hover:border-[#38BDF8]/55 p-3.5 flex flex-col justify-between transition">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8] truncate">
                    {featuredStudyDoc?.subject || 'Caderno de Estudos'}
                  </div>
                  <div className="text-sm font-semibold text-[var(--cg-ink)] line-clamp-2 mt-1 leading-snug">
                    {featuredStudyDoc?.title || 'Organize horários, matérias e lousas'}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                  <span>{calendarData.studyDocs.length} materiais</span>
                  <span>{calendarData.professors.length} prof.</span>
                </div>
              </div>
            </button>
          </section>
        );
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-transparent px-5 py-6 md:px-8 md:py-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header limpa e transparente no mesmo padrão editorial da Base */}
        <header className="odira-plain-header space-y-1.5 bg-transparent">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-editorial tracking-tight leading-[1.02] bg-transparent">
              <span className="block text-4xl sm:text-5xl md:text-6xl lg:text-[4.25rem] font-extrabold text-[var(--cg-ink)]">
                Oi, <span className="odira-brand-shimmer">{firstName}</span>!
              </span>
            </h1>
            {onUpdateCustomDisplayName && !editingName && (
              <AccessibleTooltip content="Definir nome de exibição personalizado" side="right">
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(customDisplayName || '');
                    setEditingName(true);
                  }}
                  aria-label="Editar nome de exibição"
                  className="mt-2 p-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)]/50 transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>
            )}
          </div>
          {editingName && onUpdateCustomDisplayName && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateCustomDisplayName(nameDraft.trim());
                setEditingName(false);
              }}
              className="flex flex-wrap items-center gap-2 pt-1 max-w-md"
            >
              <input
                type="text"
                autoFocus
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Seu nome personalizado (ou vazio para usar a conta)"
                aria-label="Nome de exibição personalizado"
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] text-xs text-[var(--cg-ink)] focus:border-[var(--cg-accent)] outline-none"
              />
              <button
                type="submit"
                aria-label="Salvar nome de exibição"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--cg-accent)] text-[var(--accent-contrast)] text-xs font-semibold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Salvar
              </button>
              <button
                type="button"
                onClick={() => setEditingName(false)}
                aria-label="Cancelar edição do nome"
                className="p-1.5 rounded-xl border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
          <span className="block text-xl sm:text-2xl md:text-3xl font-medium text-[var(--cg-ink-muted)] mt-1">
            Bora Resenhar?!
          </span>
        </header>

        {/* Seção de Widgets agrupados em grade contínua, com Personalizar Widgets no canto superior direito */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-[var(--cg-border)]">
            <div className="flex items-baseline gap-2 min-w-0">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                Widgets
              </h2>
              <span className="text-xs text-[var(--cg-ink-muted)]/75 truncate">
                · {universe.name}
              </span>
            </div>

            <AccessibleTooltip content="Escolher quais widgets aparecem neste painel" side="left">
              <button
                type="button"
                aria-pressed={customizing}
                aria-label="Personalizar Widgets"
                onClick={() => {
                  playUiSound('click');
                  setCustomizing((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
                  customizing
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'odira-surface-card border-[var(--cg-border)] bg-[var(--cg-surface)] hover:bg-[var(--hover-tint)] text-[var(--cg-ink)]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.7} />
                <span>Personalizar Widgets</span>
              </button>
            </AccessibleTooltip>
          </div>

          {/* Painel de personalização filtrado apenas pelos módulos ativos neste espaço */}
          {customizing && (
            <div className="p-4 rounded-2xl odira-surface-card border border-[var(--cg-border)] bg-[var(--cg-surface)] space-y-3 odira-popover-enter">
              {availableWidgetsByCategory.map((cat) => {
                const CatIcon = cat.meta.icon;
                return (
                  <div key={cat.moduleId} className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cg-ink)] w-28 shrink-0">
                      <CatIcon
                        className="w-3.5 h-3.5 shrink-0"
                        strokeWidth={1.7}
                        style={{ color: cat.color }}
                      />
                      <span>{cat.meta.label}</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {cat.items.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          aria-pressed={widgets[w.id]}
                          onClick={() => toggleWidget(w.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                            widgets[w.id]
                              ? 'border-[var(--cg-accent)]/60 bg-[var(--cg-accent-soft)] text-[var(--cg-ink)]'
                              : 'border-[var(--cg-border)] bg-transparent text-[var(--cg-ink-muted)] opacity-60 hover:opacity-90'
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Widgets ativos em grade contínua, com ordenação persistente via Drag & Drop */}
          {(() => {
            const rawVisible = availableWidgetsByCategory.flatMap((cat) =>
              cat.items.filter((w) => widgets[w.id])
            );
            const visibleWidgets = customization
              ? customization.orderItems('base_home_widgets', rawVisible, (w) => w.id)
              : rawVisible;
            const orderedIds = visibleWidgets.map((w) => w.id);
            if (visibleWidgets.length === 0) {
              return (
                <div className="p-5 rounded-2xl odira-surface-card border border-[var(--cg-border)] bg-[var(--cg-surface)] text-center text-xs text-[var(--cg-ink-muted)]">
                  Nenhum widget visível. Use <strong className="text-[var(--cg-ink)]">Personalizar Widgets</strong> para ativar os que desejar.
                </div>
              );
            }
            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {visibleWidgets.map((w) => (
                  <ReorderableItem
                    key={w.id}
                    groupKey="base_home_widgets"
                    itemId={w.id}
                    orderedIds={orderedIds}
                    label={w.label}
                    className="h-full"
                  >
                    <ModuleErrorBoundary
                      moduleName={w.label}
                      layer="widget"
                      compact
                      resetKeys={[universe.id, w.id]}
                    >
                      {renderWidget(w.id)}
                    </ModuleErrorBoundary>
                  </ReorderableItem>
                ))}
              </div>
            );
          })()}
        </section>
      </div>
    </div>
  );
}

export default BaseHubView;
