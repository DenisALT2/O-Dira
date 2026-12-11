import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
  Dices,
  Download,
  FilePlus,
  Film,
  Gamepad2,
  GitFork,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Map as MapIcon,
  Maximize2,
  MessageSquare,
  Music2,
  Network,
  Palette,
  Pause,
  PenTool,
  Play,
  Search,
  Sliders,
  Sun,
  Swords,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ActiveSection,
  AppSettings,
  ArtModuleId,
  CasualGameId,
  GalleryMediaItem,
  GenealogyTree,
  LibraryBook,
  MusicTrack,
  TimelineEvent,
  Universe,
  VaultNote,
  WorldMap,
} from '../types/vault';
import type { RpgDiceRollResult } from '../types/rpg';
import { ENTITY_TYPE_LABELS } from '../types/vault';
import { getEntitySingular, getSectionLabel } from '../data/settingsDefaults';
import { ART_MODULES } from '../data/workspaceFormats';
import { fuzzySearchNotes, normalizeText } from '../utils/vaultLogic';
import { rollDiceFormula } from '../utils/diceRoller';
import { playUiSound, toggleUiSound } from '../services/uiSoundService';
import { useGlobalAudio } from '../contexts/GlobalAudioContext';

const ALL_CASUAL_GAMES: Array<{ id: CasualGameId; label: string; meta: string }> = [
  { id: 'arkanyamon', label: 'Arkanyamon TCG', meta: 'Cartas, baralhos e Arena 2P' },
  { id: 'pocket_monsters', label: 'Pocket Routes (Kanto 151)', meta: 'Rotas, capturas e evoluções' },
  { id: 'fogo_agua', label: 'Fogo & Água', meta: 'Templo Elemental cooperativo' },
  { id: 'minecraft', label: 'Minecraft 3D', meta: 'Sandbox voxel 3D' },
  { id: 'playground', label: 'Sandbox Ragdoll', meta: 'Física 2D com bonecos' },
  { id: 'vizinho', label: 'Portaria D.D.D.', meta: 'Inspeção de doppelgängers' },
  { id: 'xadrez', label: 'Xadrez', meta: 'Partida clássica completa' },
  { id: 'snake', label: 'Snake Game', meta: 'Arcade 60 FPS' },
  { id: 'dino', label: 'Dino Run', meta: 'Corrida infinita com skins' },
  { id: 'velha', label: 'Jogo da Velha', meta: 'Clássico & Infinito' },
  { id: 'memoria', label: 'Jogo da Memória', meta: 'Pares cronometrado' },
  { id: 'tower_defense', label: 'Tower Defense', meta: 'Defesa estratégica por ondas' },
  { id: 'fnaf1', label: 'FNAF UCN & Pizzaria', meta: '12 animatrônicos + construtor' },
  { id: 'campo_minado', label: 'Campo Minado', meta: 'Dedução lógica' },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  universes?: Universe[];
  activeUniverseId?: string;
  notes: VaultNote[];
  books?: LibraryBook[];
  galleryItems?: GalleryMediaItem[];
  tracks?: MusicTrack[];
  events: TimelineEvent[];
  maps: WorldMap[];
  trees: GenealogyTree[];
  settings?: AppSettings;
  onToggleFocus: () => void;
  onSwitchUniverse?: (id: string) => void;
  onSelectModule?: (mod: ArtModuleId) => void;
  onSelectGame?: (gameId: CasualGameId) => void;
  onSelectBook?: (bookId: string) => void;
  onSelectNote: (noteId: string) => void;
  onNavigate: (section: ActiveSection) => void;
  onOpenNewNote: () => void;
  onOpenQuickCapture: () => void;
  onExportJson: () => void;
  onToggleTheme?: () => void;
}

interface PaletteEntry {
  id: string;
  group: string;
  label: string;
  meta: string;
  icon:
    | 'note'
    | 'action'
    | 'event'
    | 'map'
    | 'member'
    | 'space'
    | 'module'
    | 'book'
    | 'gallery'
    | 'music'
    | 'game'
    | 'chat'
    | 'dice';
  onRun: () => void;
}

export function CommandPalette({
  open,
  onClose,
  universes = [],
  activeUniverseId,
  notes,
  books = [],
  galleryItems = [],
  tracks = [],
  events,
  maps,
  trees,
  settings,
  onToggleFocus,
  onSwitchUniverse,
  onSelectModule,
  onSelectGame,
  onSelectBook,
  onSelectNote,
  onNavigate,
  onOpenNewNote,
  onOpenQuickCapture,
  onExportJson,
  onToggleTheme,
}: CommandPaletteProps) {
  const audio = useGlobalAudio();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [diceResult, setDiceResult] = useState<RpgDiceRollResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    playUiSound('palette');
    setQuery('');
    setDiceResult(null);
    setActiveIndex(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    const onWinKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onWinKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onWinKey);
    };
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = normalizeText(query);
    const list: PaletteEntry[] = [];

    // 1. Espaços
    if (onSwitchUniverse && universes.length > 0) {
      for (const u of universes) {
        if (!q || normalizeText(`${u.name} ${u.genre || ''} ${u.tagline || ''}`).includes(q)) {
          list.push({
            id: `space_${u.id}`,
            group: 'Espaços',
            label: u.name,
            meta: u.id === activeUniverseId ? 'Espaço ativo' : u.genre || 'Alternar espaço',
            icon: 'space',
            onRun: () => {
              onSwitchUniverse(u.id);
              onClose();
            },
          });
        }
      }
    }

    // 2. Os 6 Módulos
    if (onSelectModule) {
      for (const mod of ART_MODULES) {
        if (!q || normalizeText(`${mod.label} ${mod.subtitle}`).includes(q)) {
          list.push({
            id: `mod_${mod.id}`,
            group: 'Módulos',
            label: `Módulo ${mod.label}`,
            meta: mod.subtitle,
            icon: 'module',
            onRun: () => {
              onSelectModule(mod.id);
              onClose();
            },
          });
        }
      }
    }

    // 3. Documentos & Personagens (fuzzy weighted BM25)
    const noteHits = fuzzySearchNotes(query, notes).slice(0, q ? 8 : 4);
    for (const hit of noteHits) {
      list.push({
        id: `note_${hit.note.id}`,
        group: 'Documentos & Fichas',
        label: hit.note.title,
        meta: `${settings ? getEntitySingular(settings, hit.note.type) : ENTITY_TYPE_LABELS[hit.note.type]}${hit.note.aliases?.length ? ` · ${hit.note.aliases[0]}` : ''}`,
        icon: 'note',
        onRun: () => {
          onSelectNote(hit.note.id);
          onClose();
        },
      });
    }

    // 4. Livros da Biblioteca
    if (books.length > 0 && onSelectBook) {
      for (const b of books) {
        if (q && normalizeText(`${b.title} ${b.author || ''}`).includes(q)) {
          list.push({
            id: `book_${b.id}`,
            group: 'Biblioteca',
            label: b.title,
            meta: b.author || b.format.toUpperCase(),
            icon: 'book',
            onRun: () => {
              onSelectBook(b.id);
              onClose();
            },
          });
        }
      }
    }

    // 5. Galeria, Faixas Musicais e Jogos (quando pesquisando)
    if (q) {
      for (const item of galleryItems) {
        if (normalizeText(`${item.name} ${item.kind} ${(item.tags || []).join(' ')}`).includes(q)) {
          list.push({
            id: `gal_${item.id}`,
            group: 'Galeria Visual',
            label: item.name,
            meta: item.kind,
            icon: 'gallery',
            onRun: () => {
              onSelectModule?.('visual');
              onClose();
            },
          });
        }
      }
      for (const tr of tracks) {
        if (normalizeText(tr.title).includes(q)) {
          list.push({
            id: `trk_${tr.id}`,
            group: 'Músico',
            label: tr.title,
            meta: 'Faixa de áudio',
            icon: 'music',
            onRun: () => {
              onSelectModule?.('musico');
              onClose();
            },
          });
        }
      }
      if (onSelectGame) {
        for (const g of ALL_CASUAL_GAMES) {
          if (normalizeText(`${g.label} ${g.meta} jogo casual`).includes(q)) {
            list.push({
              id: `game_${g.id}`,
              group: 'Jogos Casual (14)',
              label: g.label,
              meta: g.meta,
              icon: 'game',
              onRun: () => {
                onSelectGame(g.id);
                onClose();
              },
            });
          }
        }
      }
      for (const ev of events) {
        if (normalizeText(`${ev.title} ${ev.dateLabel} ${ev.track}`).includes(q)) {
          list.push({
            id: `ev_${ev.id}`,
            group: 'Cronologia',
            label: ev.title,
            meta: `${ev.dateLabel} · ${ev.track}`,
            icon: 'event',
            onRun: () => {
              onNavigate('cronologia');
              onClose();
            },
          });
        }
      }
      for (const m of maps) {
        for (const pin of m.pins || []) {
          if (normalizeText(`${pin.label} ${pin.region}`).includes(q)) {
            list.push({
              id: `pin_${pin.id}`,
              group: 'Atlas e pinos',
              label: pin.label,
              meta: `${m.name} · ${pin.region}`,
              icon: 'map',
              onRun: () => {
                onNavigate('mapas');
                onClose();
              },
            });
          }
        }
      }
      for (const t of trees) {
        for (const member of t.members) {
          if (normalizeText(`${member.name} ${member.house} ${member.epithet}`).includes(q)) {
            list.push({
              id: `gm_${member.id}`,
              group: 'Genealogia',
              label: member.name,
              meta: `${member.house}${member.epithet ? ` · ${member.epithet}` : ''}`,
              icon: 'member',
              onRun: () => {
                if (member.linkedNoteId) onSelectNote(member.linkedNoteId);
                else onNavigate('genealogia');
                onClose();
              },
            });
          }
        }
      }
    }

    // 6. Ações rápidas & Navegação
    const actions: PaletteEntry[] = [
      {
        id: 'act_new_note',
        group: 'Ações rápidas',
        label: 'Criar novo documento ou ficha por modelo',
        meta: 'Mundo, personagem, história, lugar',
        icon: 'action',
        onRun: () => {
          onClose();
          onOpenNewNote();
        },
      },
      {
        id: 'act_capture',
        group: 'Ações rápidas',
        label: 'Captura rápida',
        meta: 'Ctrl+Shift+N',
        icon: 'action',
        onRun: () => {
          onClose();
          onOpenQuickCapture();
        },
      },
      {
        id: 'act_chat',
        group: 'Ações rápidas',
        label: 'Abrir Chat Global em Tempo Real',
        meta: 'Mensagens, anexos e convites de partida',
        icon: 'chat',
        onRun: () => {
          onNavigate('chat');
          onClose();
        },
      },
      {
        id: 'act_settings',
        group: 'Ações rápidas',
        label: 'Abrir Configurações (8 abas)',
        meta: 'Aparência, Ícones, Módulos, Editor, Estúdios, Nuvem e Cofre',
        icon: 'action',
        onRun: () => {
          onNavigate('configuracoes');
          onClose();
        },
      },
      {
        id: 'act_export',
        group: 'Ações rápidas',
        label: 'Exportar backup completo do cofre (.json)',
        meta: 'Cópia local completa',
        icon: 'action',
        onRun: () => {
          onExportJson();
          onClose();
        },
      },
      {
        id: 'act_focus',
        group: 'Ações rápidas',
        label: 'Alternar modo foco',
        meta: 'Escrita sem distrações',
        icon: 'action',
        onRun: () => {
          onToggleFocus();
          onClose();
        },
      },
      ...(
        [
          { id: 'cronologia', meta: 'Linha temporal e eras', icon: 'event' },
          { id: 'mapas', meta: 'Atlas interativo e desenho', icon: 'map' },
          { id: 'diario', meta: 'Calendário e afazeres', icon: 'action' },
          { id: 'grafo', meta: 'Conexões intermodulares e auditoria', icon: 'action' },
        ] as const
      ).map((s) => ({
        id: `nav_${s.id}`,
        group: 'Ferramentas',
        label: `Ir para ${settings ? getSectionLabel(settings, s.id) : s.id}`,
        meta: s.meta,
        icon: s.icon,
        onRun: () => {
          onNavigate(s.id);
          onClose();
        },
      })),
    ];

    for (const act of actions) {
      if (!q || normalizeText(`${act.label} ${act.meta}`).includes(q)) {
        list.push(act);
      }
    }

    return list.slice(0, 18);
  }, [
    query,
    universes,
    activeUniverseId,
    notes,
    books,
    galleryItems,
    tracks,
    events,
    maps,
    trees,
    settings,
    onClose,
    onExportJson,
    onNavigate,
    onOpenNewNote,
    onOpenQuickCapture,
    onSelectBook,
    onSelectGame,
    onSelectModule,
    onSelectNote,
    onSwitchUniverse,
    onToggleFocus,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const renderIcon = (entry: PaletteEntry) => {
    if (entry.id === 'act_new_note') return <FilePlus className="w-4 h-4" />;
    if (entry.id === 'act_focus') return <Maximize2 className="w-4 h-4" />;
    if (entry.id === 'act_settings') return <Sliders className="w-4 h-4" />;
    if (entry.id === 'act_export') return <Download className="w-4 h-4" />;
    if (entry.id === 'act_audio') return audio.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />;
    if (entry.id === 'act_theme') return <Sun className="w-4 h-4" />;
    if (entry.id === 'act_ui_sound') return <Volume2 className="w-4 h-4" />;
    if (entry.id === 'nav_diario') return <Calendar className="w-4 h-4" />;
    if (entry.id === 'nav_grafo') return <Network className="w-4 h-4" />;
    if (entry.id === 'mod_base') return <Home className="w-4 h-4" />;
    if (entry.id === 'mod_rpg') return <Swords className="w-4 h-4" />;
    if (entry.id === 'mod_visual') return <Palette className="w-4 h-4" />;
    if (entry.id === 'mod_musico') return <Music2 className="w-4 h-4" />;
    if (entry.id === 'mod_cinematico') return <Film className="w-4 h-4" />;
    if (entry.id === 'mod_casual') return <Gamepad2 className="w-4 h-4" />;
    if (entry.id === 'mod_pontual') return <Calendar className="w-4 h-4" />;
    if (entry.icon === 'dice') return <Dices className="w-4 h-4 text-rose-400" />;
    if (entry.icon === 'space') return <Layers className="w-4 h-4" />;
    if (entry.icon === 'module') return <LayoutGrid className="w-4 h-4" />;
    if (entry.icon === 'gallery') return <ImageIcon className="w-4 h-4" />;
    if (entry.icon === 'music') return <Music2 className="w-4 h-4" />;
    if (entry.icon === 'game') return <Gamepad2 className="w-4 h-4" />;
    if (entry.icon === 'chat') return <MessageSquare className="w-4 h-4" />;
    if (entry.icon === 'event') return <Clock className="w-4 h-4" />;
    if (entry.icon === 'map') return <MapIcon className="w-4 h-4" />;
    if (entry.icon === 'member') return <GitFork className="w-4 h-4" />;
    if (entry.icon === 'action') return <PenTool className="w-4 h-4" />;
    return <BookOpen className="w-4 h-4" />;
  };

  const isDiceQuery = /^\/(r|roll|gmroll|gmr)\b/i.test(query.trim());

  const handleRunDice = () => {
    const res = rollDiceFormula(query.trim());
    setDiceResult(res);
    if (res.isCrit) playUiSound('crit');
    else if (res.isFumble) playUiSound('fumble');
    else playUiSound('dice');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/45 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de comandos e busca global"
        className="w-full max-w-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--cg-border)]">
          {isDiceQuery ? (
            <Dices className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Search className="w-4 h-4 text-[var(--cg-ink-muted)] shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'Enter' && isDiceQuery) {
                e.preventDefault();
                handleRunDice();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (entries.length ? (prev + 1) % entries.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) =>
                  entries.length ? (prev - 1 + entries.length) % entries.length : 0
                );
              } else if (e.key === 'Enter' && entries[activeIndex]) {
                e.preventDefault();
                playUiSound('click');
                entries[activeIndex].onRun();
              }
            }}
            placeholder="Buscar módulos, docs, jogos ou rolar dados (ex: /r 1d20+5)..."
            className="w-full bg-transparent text-sm text-[var(--cg-ink)] placeholder:text-[var(--cg-ink-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca"
            className="p-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Controls Strip */}
        <div className="px-4 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-bg)]/40 flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => {
              playUiSound('click');
              void audio.togglePlayPause();
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[var(--cg-ink)]"
          >
            {audio.isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{audio.isPlaying ? 'Pausar Vitrola' : 'Tocar Vitrola'}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleUiSound()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[var(--cg-ink)]"
          >
            <Volume2 className="w-3 h-3" />
            <span>Sons UI</span>
          </button>
          {onToggleTheme && (
            <button
              type="button"
              onClick={() => {
                playUiSound('toggle');
                onToggleTheme();
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[var(--cg-ink)]"
            >
              <Sun className="w-3 h-3" />
              <span>Alternar Tema</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setQuery('/r 1d20+5');
              const res = rollDiceFormula('/r 1d20+5');
              setDiceResult(res);
              playUiSound(res.isCrit ? 'crit' : res.isFumble ? 'fumble' : 'dice');
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 hover:bg-rose-500/25 text-rose-300"
          >
            <Dices className="w-3 h-3" />
            <span>/r 1d20+5</span>
          </button>
        </div>

        {/* Instant Dice Result Banner */}
        {diceResult && (
          <div
            className={`px-4 py-2.5 border-b border-[var(--cg-border)] flex items-center justify-between ${
              diceResult.isCrit
                ? 'bg-emerald-500/15 text-emerald-200'
                : diceResult.isFumble
                  ? 'bg-rose-500/15 text-rose-200'
                  : 'bg-[var(--cg-accent)]/10 text-[var(--cg-ink)]'
            }`}
          >
            <div className="flex items-center gap-2 text-xs">
              <Dices className="w-4 h-4 shrink-0" />
              <span className="font-mono font-semibold">{diceResult.formula}</span>
              <span className="opacity-75">= {diceResult.breakdown}</span>
              {diceResult.isCrit && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/30 text-[10px] font-bold">
                  CRÍTICO!
                </span>
              )}
              {diceResult.isFumble && (
                <span className="px-1.5 py-0.5 rounded bg-rose-500/30 text-[10px] font-bold">
                  DESASTRE!
                </span>
              )}
            </div>
            <span className="text-lg font-extrabold font-mono">{diceResult.total}</span>
          </div>
        )}

        <div className="max-h-[58vh] overflow-y-auto py-2">
          {entries.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[var(--cg-ink-muted)]">
              Nenhum resultado encontrado para “{query}”.
            </div>
          ) : (
            entries.map((entry, idx) => {
              const showGroup = idx === 0 || entries[idx - 1].group !== entry.group;
              const isActive = idx === activeIndex;
              return (
                <div key={entry.id}>
                  {showGroup && (
                    <div className="px-4 pt-2.5 pb-1 text-[11px] font-medium text-[var(--cg-ink-muted)]">
                      {entry.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={entry.onRun}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-2 text-left text-sm transition-colors ${
                      isActive
                        ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                        : 'text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="opacity-75 shrink-0">{renderIcon(entry)}</span>
                      <span className="truncate font-medium">{entry.label}</span>
                    </span>
                    <span className="text-xs text-[var(--cg-ink-muted)] truncate max-w-[200px] shrink-0">
                      {entry.meta}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-[var(--cg-border)] text-[11px] text-[var(--cg-ink-muted)]">
          <span>Use ↑ ↓ para navegar e Enter para abrir</span>
          <span className="font-mono">Ctrl+K · Esc</span>
        </div>
      </div>
    </div>
  );
}
