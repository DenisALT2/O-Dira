import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
  Download,
  FilePlus,
  GitFork,
  LayoutGrid,
  Map as MapIcon,
  Maximize2,
  Network,
  PenTool,
  Search,
  Sliders,
  Table2,
  X,
} from 'lucide-react';
import type {
  ActiveSection,
  AppSettings,
  GenealogyTree,
  TimelineEvent,
  VaultNote,
  WorldMap,
} from '../types/vault';
import { ENTITY_TYPE_LABELS } from '../types/vault';
import { getEntitySingular, getSectionLabel } from '../data/settingsDefaults';
import { fuzzySearchNotes, normalizeText } from '../utils/vaultLogic';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  notes: VaultNote[];
  events: TimelineEvent[];
  maps: WorldMap[];
  trees: GenealogyTree[];
  settings?: AppSettings;
  onToggleFocus: () => void;
  onSelectNote: (noteId: string) => void;
  onNavigate: (section: ActiveSection) => void;
  onOpenNewNote: () => void;
  onOpenQuickCapture: () => void;
  onExportJson: () => void;
}

interface PaletteEntry {
  id: string;
  group: string;
  label: string;
  meta: string;
  icon: 'note' | 'action' | 'event' | 'map' | 'member';
  onRun: () => void;
}

export function CommandPalette({
  open,
  onClose,
  notes,
  events,
  maps,
  trees,
  settings,
  onToggleFocus,
  onSelectNote,
  onNavigate,
  onOpenNewNote,
  onOpenQuickCapture,
  onExportJson,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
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

    // 1. Notes (fuzzy weighted BM25)
    const noteHits = fuzzySearchNotes(query, notes).slice(0, q ? 8 : 5);
    for (const hit of noteHits) {
      list.push({
        id: `note_${hit.note.id}`,
        group: 'Notas do cofre',
        label: hit.note.title,
        meta: `${settings ? getEntitySingular(settings, hit.note.type) : ENTITY_TYPE_LABELS[hit.note.type]}${hit.note.aliases.length ? ` · ${hit.note.aliases[0]}` : ''}`,
        icon: 'note',
        onRun: () => {
          onSelectNote(hit.note.id);
          onClose();
        },
      });
    }

    // 2. Timeline events & map pins & genealogy members when searching
    if (q) {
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
        for (const pin of m.pins) {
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
                if (member.linkedNoteId) {
                  onSelectNote(member.linkedNoteId);
                } else {
                  onNavigate('genealogia');
                }
                onClose();
              },
            });
          }
        }
      }
    }

    // 3. Actions & sections
    const actions: PaletteEntry[] = [
      {
        id: 'act_new_note',
        group: 'Ações rápidas',
        label: 'Criar nova nota ou ficha por modelo',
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
      {
        id: 'act_settings',
        group: 'Ações rápidas',
        label: 'Abrir Configurações, temas e ícones',
        meta: 'Personalizar aparência, seções e atalhos',
        icon: 'action',
        onRun: () => {
          onNavigate('configuracoes');
          onClose();
        },
      },
      {
        id: 'act_export',
        group: 'Ações rápidas',
        label: 'Exportar cópia de segurança (JSON)',
        meta: 'Cofre local completo',
        icon: 'action',
        onRun: () => {
          onExportJson();
          onClose();
        },
      },
      ...(
        [
          { id: 'inicio', meta: 'Visão geral do universo', icon: 'action' },
          { id: 'bases', meta: 'Tabela, Kanban e Galeria', icon: 'action' },
          { id: 'cronologia', meta: 'Linha temporal e eras', icon: 'event' },
          { id: 'mapas', meta: 'Atlas interativo e desenho', icon: 'map' },
          { id: 'genealogia', meta: 'Árvores familiares interativas', icon: 'member' },
          { id: 'quadro', meta: 'Canvas infinito e grupos', icon: 'action' },
          { id: 'diario', meta: 'Calendário e pendências', icon: 'action' },
          { id: 'grafo', meta: 'Conexões, links quebrados e backup', icon: 'action' },
        ] as const
      )
        .filter((s) => !settings || settings.modules[s.id])
        .map((s) => ({
          id: `nav_${s.id}`,
          group: 'Navegação',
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

    return list.slice(0, 14);
  }, [
    query,
    notes,
    events,
    maps,
    trees,
    settings,
    onClose,
    onExportJson,
    onNavigate,
    onOpenNewNote,
    onOpenQuickCapture,
    onSelectNote,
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
    if (entry.id === 'nav_inicio') return <LayoutGrid className="w-4 h-4" />;
    if (entry.id === 'nav_bases') return <Table2 className="w-4 h-4" />;
    if (entry.id === 'nav_quadro') return <PenTool className="w-4 h-4" />;
    if (entry.id === 'nav_diario') return <Calendar className="w-4 h-4" />;
    if (entry.id === 'nav_grafo') return <Network className="w-4 h-4" />;
    if (entry.icon === 'event') return <Clock className="w-4 h-4" />;
    if (entry.icon === 'map') return <MapIcon className="w-4 h-4" />;
    if (entry.icon === 'member') return <GitFork className="w-4 h-4" />;
    return <BookOpen className="w-4 h-4" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de comandos e busca rápida"
        className="w-full max-w-xl bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#2A313D] rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E2E5EA] dark:border-[#2A313D]">
          <Search className="w-4 h-4 text-[#525B6B] dark:text-[#94A3B8] shrink-0" />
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
                entries[activeIndex].onRun();
              }
            }}
            placeholder="Buscar notas, personagens, pinos, marcos ou ações..."
            className="w-full bg-transparent text-sm text-[#111827] dark:text-[#F1F5F9] placeholder:text-[#6B7280] dark:placeholder:text-[#64748B] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca"
            className="p-1 text-[#525B6B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto py-2">
          {entries.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[#525B6B] dark:text-[#94A3B8]">
              Nenhum resultado encontrado para “{query}”.
            </div>
          ) : (
            entries.map((entry, idx) => {
              const showGroup = idx === 0 || entries[idx - 1].group !== entry.group;
              const isActive = idx === activeIndex;
              return (
                <div key={entry.id}>
                  {showGroup && (
                    <div className="px-4 pt-2.5 pb-1 text-[11px] font-medium text-[#6B7280] dark:text-[#94A3B8]">
                      {entry.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={entry.onRun}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-2 text-left text-sm transition-colors ${
                      isActive
                        ? 'bg-[#EEF2FF] text-[#1D4ED8] dark:bg-[#1E293B] dark:text-[#93C5FD]'
                        : 'text-[#111827] dark:text-[#E2E8F0] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="opacity-75 shrink-0">{renderIcon(entry)}</span>
                      <span className="truncate font-medium">{entry.label}</span>
                    </span>
                    <span className="text-xs text-[#6B7280] dark:text-[#94A3B8] truncate max-w-[200px] shrink-0">
                      {entry.meta}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-[#E2E5EA] dark:border-[#2A313D] text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
          <span>Use ↑ ↓ para navegar e Enter para abrir</span>
          <span className="font-mono">Esc</span>
        </div>
      </div>
    </div>
  );
}
