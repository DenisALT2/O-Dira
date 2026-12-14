import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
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
  Palette,
  Pause,
  PenTool,
  Play,
  Search,
  Settings,
  Sun,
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
import { ENTITY_TYPE_LABELS } from '../types/vault';
import { getEntitySingular, getSectionLabel } from '../data/settingsDefaults';
import { ART_MODULES } from '../data/workspaceFormats';
import { fuzzySearchNotes, normalizeText } from '../utils/vaultLogic';
import { playUiSound, toggleUiSound } from '../services/uiSoundService';
import { useGlobalAudio } from '../contexts/GlobalAudioContext';
import { AccessibleTooltip } from './ui';

const ALL_CASUAL_GAMES: Array<{ id: CasualGameId; label: string; meta: string }> = [
  { id: 'arkanyamon', label: 'Arkanyamon', meta: 'Cartas, baralhos e Arena 2P' },
  { id: 'pocket_monsters', label: 'Poké Sabor', meta: 'Rotas, capturas e evoluções' },
  { id: 'fogo_agua', label: 'SharkLava e BoyGirl', meta: 'Templo Elemental cooperativo' },
  { id: 'vizinho', label: 'Três Batidinhas Na Porta', meta: 'Inspeção de doppelgängers' },
  { id: 'xadrez', label: 'Xadrez', meta: 'Partida clássica completa' },
  { id: 'snake', label: 'Lúcia, A Cobra', meta: 'Arcade 60 FPS' },
  { id: 'dino', label: 'Jurassir: Projeto Verão', meta: 'Corrida infinita com skins' },
  { id: 'velha', label: 'Asilo', meta: 'Clássico & Infinito' },
  { id: 'memoria', label: 'Alzheimer', meta: 'Pares cronometrado' },
  { id: 'fnaf1', label: 'PHP Extreme', meta: '12 animatrônicos + construtor' },
  { id: 'campo_minado', label: 'Menção Honrosa', meta: 'Dedução lógica' },
  { id: 'fnf', label: 'Five Night Fucking Slá', meta: 'Ritmo 60 FPS e Chart Editor' },
  { id: 'soul_battle', label: 'Conto de Baixo', meta: 'Turnos + bullet-hell' },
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
  const inputRef = useRef<HTMLInputElement>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    playUiSound('palette');
    setQuery('');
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
              group: `Jogos Casual (${ALL_CASUAL_GAMES.length})`,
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
        label: 'Criar novo documento',
        meta: 'Documento em branco',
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
        label: 'Abrir Configurações',
        meta: 'Aparência, temas, nuvem e cautela',
        icon: 'action',
        onRun: () => {
          onNavigate('configuracoes');
          onClose();
        },
      },
      {
        id: 'act_export',
        group: 'Ações rápidas',
        label: 'Exportar cofre (.json)',
        meta: 'Cópia local dos espaços e configurações',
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
    if (entry.id === 'act_settings') return <Settings className="w-4 h-4" />;
    if (entry.id === 'act_export') return <Download className="w-4 h-4" />;
    if (entry.id === 'act_audio') return audio.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />;
    if (entry.id === 'act_theme') return <Sun className="w-4 h-4" />;
    if (entry.id === 'act_ui_sound') return <Volume2 className="w-4 h-4" />;
    if (entry.id === 'nav_diario') return <Calendar className="w-4 h-4" />;
    if (entry.id === 'mod_base') return <Home className="w-4 h-4" />;
    if (entry.id === 'mod_visual') return <Palette className="w-4 h-4" />;
    if (entry.id === 'mod_musico') return <Music2 className="w-4 h-4" />;
    if (entry.id === 'mod_cinematico') return <Film className="w-4 h-4" />;
    if (entry.id === 'mod_casual') return <Gamepad2 className="w-4 h-4" />;
    if (entry.id === 'mod_pontual') return <Calendar className="w-4 h-4" />;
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
        aria-label="Busca global e comandos rápidos"
        className="w-full max-w-xl odira-surface-elevated odira-popover-enter border border-[var(--border-subtle)] rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-secondary)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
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
            aria-label="Buscar módulos, documentos, jogos ou comandos"
            placeholder="Buscar módulos, documentos, jogos ou atalhos..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
          />
          <AccessibleTooltip content="Fechar busca" shortcut="Esc" side="left">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar busca"
              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        </div>

        {/* Quick Controls Strip */}
        <div className="px-4 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 flex flex-wrap items-center gap-1.5 text-[11px]">
          <AccessibleTooltip content="Alternar reprodução da Vitrola" side="bottom">
            <button
              type="button"
              onClick={() => {
                playUiSound('click');
                void audio.togglePlayPause();
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] hover:bg-[var(--hover-tint)] text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              {audio.isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{audio.isPlaying ? 'Pausar Vitrola' : 'Tocar Vitrola'}</span>
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Ativar ou silenciar os efeitos sonoros da interface" side="bottom">
            <button
              type="button"
              onClick={() => toggleUiSound()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] hover:bg-[var(--hover-tint)] text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <Volume2 className="w-3 h-3" />
              <span>Sons UI</span>
            </button>
          </AccessibleTooltip>
          {onToggleTheme && (
            <AccessibleTooltip content="Alternar entre tema claro e escuro" side="bottom">
              <button
                type="button"
                onClick={() => {
                  playUiSound('toggle');
                  onToggleTheme();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] hover:bg-[var(--hover-tint)] text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Sun className="w-3 h-3" />
                <span>Alternar Tema</span>
              </button>
            </AccessibleTooltip>
          )}
        </div>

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
