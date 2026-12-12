import { useMemo, useState, type FormEvent } from 'react';
import {
  AlignLeft,
  ArrowUpRight,
  Columns3,
  Copy,
  Edit3,
  GanttChart,
  Plus,
  Search,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AppSettings,
  TimelineCategory,
  TimelineEra,
  TimelineEvent,
  VaultNote,
} from '../types/vault';
import { TIMELINE_CATEGORY_LABELS } from '../types/vault';
import { generateId, normalizeText, sortTimelineEvents } from '../utils/vaultLogic';
import { useContextMenu } from './ContextMenu';

interface TimelineViewProps {
  universeId: string;
  eras: TimelineEra[];
  events: TimelineEvent[];
  notes: VaultNote[];
  settings?: AppSettings;
  onSaveEvent: (event: TimelineEvent) => void;
  onDeleteEvent: (eventId: string) => void;
  onUpdateEras: (eras: TimelineEra[]) => void;
  onSelectNote: (noteId: string) => void;
}

const CAT_COLORS: Record<TimelineCategory, string> = {
  politica: '#1D4ED8',
  guerra: '#B91C1C',
  descoberta: '#0F766E',
  biografia: '#6D28D9',
  catastrofe: '#C2410C',
  historia: '#B45309',
};

export function TimelineView({
  universeId,
  eras,
  events,
  notes,
  settings,
  onSaveEvent,
  onDeleteEvent,
  onUpdateEras,
  onSelectNote,
}: TimelineViewProps) {
  const { openMenu } = useContextMenu();
  const [layout, setLayout] = useState<'horizontal' | 'vertical' | 'parallel'>(
    settings?.timeline.defaultView === 'cronica' ? 'vertical' : 'horizontal'
  );
  const showImportance = settings?.timeline.showImportance !== false;
  const showCategories = settings?.timeline.showCategories !== false;
  const [eraFilter, setEraFilter] = useState<string>('todas');
  const [catFilter, setCatFilter] = useState<TimelineCategory | 'todas'>('todas');
  const [entityFilter, setEntityFilter] = useState<string>('todos');
  const [search, setSearch] = useState('');
  const [zoom, setZoom] = useState(1.1);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(events[0]?.id || null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [eraModalOpen, setEraModalOpen] = useState(false);

  // Event form state
  const [draftId, setDraftId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('0');
  const [endYear, setEndYear] = useState('');
  const [dateLabel, setDateLabel] = useState('');
  const [eraId, setEraId] = useState(eras[0]?.id || '');
  const [track, setTrack] = useState('História Principal');
  const [category, setCategory] = useState<TimelineCategory>('historia');
  const [importance, setImportance] = useState(4);
  const [description, setDescription] = useState('');
  const [linkedNoteIds, setLinkedNoteIds] = useState<string[]>([]);
  const [formError, setFormError] = useState('');

  // New era form state
  const [newEraName, setNewEraName] = useState('');
  const [newEraStart, setNewEraStart] = useState('361');
  const [newEraEnd, setNewEraEnd] = useState('500');
  const [newEraSuffix, setNewEraSuffix] = useState('DM');

  const filterableCharacters = useMemo(
    () =>
      notes
        .filter((n) => n.type === 'personagem')
        .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')),
    [notes]
  );

  const filterableLocations = useMemo(
    () =>
      notes
        .filter((n) => n.type === 'lugar' || n.type === 'mundo')
        .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')),
    [notes]
  );

  const selectedEntityNote = useMemo(
    () => (entityFilter === 'todos' ? null : notes.find((n) => n.id === entityFilter) || null),
    [entityFilter, notes]
  );

  const sortedEvents = useMemo(() => {
    const q = normalizeText(search);
    const entityTokens = selectedEntityNote
      ? [selectedEntityNote.title, ...(selectedEntityNote.aliases || [])]
          .map((s) => normalizeText(s))
          .filter((s) => s.length >= 2)
      : [];

    return sortTimelineEvents(
      events.filter((ev) => {
        if (eraFilter !== 'todas' && ev.eraId !== eraFilter) return false;
        if (catFilter !== 'todas' && ev.category !== catFilter) return false;
        if (selectedEntityNote) {
          const isLinked = ev.linkedNoteIds.includes(selectedEntityNote.id);
          const haystack = normalizeText(`${ev.title} ${ev.description} ${ev.track}`);
          const mentionsEntity = entityTokens.some((tok) => haystack.includes(tok));
          if (!isLinked && !mentionsEntity) return false;
        }
        if (
          q &&
          !normalizeText(`${ev.title} ${ev.dateLabel} ${ev.track} ${ev.description}`).includes(q)
        ) {
          return false;
        }
        return true;
      })
    );
  }, [events, eraFilter, catFilter, selectedEntityNote, search]);

  const tracks = useMemo(() => {
    const set = new Set<string>();
    for (const ev of sortedEvents) set.add(ev.track || 'Geral');
    return Array.from(set);
  }, [sortedEvents]);

  const { minYear, spanYears } = useMemo(() => {
    const allYears = [
      ...sortedEvents.map((e) => e.year),
      ...sortedEvents.filter((e) => e.endYear != null).map((e) => e.endYear!),
    ];
    if (allYears.length === 0) return { minYear: 0, spanYears: 100 };
    const lo = Math.min(...allYears) - 35;
    const hi = Math.max(...allYears) + 45;
    return { minYear: lo, spanYears: Math.max(40, hi - lo) };
  }, [sortedEvents]);

  const canvasWidth = Math.max(920, Math.round(1150 * zoom));
  const yearToX = (y: number) => ((y - minYear) / spanYears) * (canvasWidth - 180) + 90;

  const selectedEvent = events.find((e) => e.id === selectedEventId) || null;

  const openCreateModal = () => {
    setDraftId(null);
    setTitle('');
    setYear('245');
    setEndYear('');
    setDateLabel('');
    setEraId(eras[eras.length - 1]?.id || '');
    setTrack(tracks[0] || 'Livro I');
    setCategory('historia');
    setImportance(4);
    setDescription('');
    setLinkedNoteIds([]);
    setFormError('');
    setEditorOpen(true);
  };

  const openEditModal = (ev: TimelineEvent) => {
    setDraftId(ev.id);
    setTitle(ev.title);
    setYear(String(ev.year));
    setEndYear(ev.endYear != null ? String(ev.endYear) : '');
    setDateLabel(ev.dateLabel);
    setEraId(ev.eraId);
    setTrack(ev.track);
    setCategory(ev.category);
    setImportance(ev.importance);
    setDescription(ev.description);
    setLinkedNoteIds(ev.linkedNoteIds);
    setFormError('');
    setEditorOpen(true);
  };

  const handleSubmitEvent = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Informe o título do marco histórico.');
      return;
    }
    const parsedYear = Number(year);
    if (!Number.isFinite(parsedYear)) {
      setFormError('Informe um ano numérico válido (ex.: -120 ou 245).');
      return;
    }
    const parsedEnd = endYear.trim() !== '' ? Number(endYear) : null;
    if (parsedEnd !== null && (!Number.isFinite(parsedEnd) || parsedEnd < parsedYear)) {
      setFormError('O ano final deve ser maior ou igual ao ano inicial.');
      return;
    }
    const eraObj = eras.find((er) => er.id === eraId);
    const autoLabel =
      dateLabel.trim() ||
      `${Math.abs(parsedYear)}${parsedEnd !== null ? `–${Math.abs(parsedEnd)}` : ''} ${
        eraObj?.suffix || (parsedYear < 0 ? 'AC' : 'DC')
      }`;

    const record: TimelineEvent = {
      id: draftId || generateId('ev'),
      universeId,
      title: title.trim(),
      year: parsedYear,
      endYear: parsedEnd,
      dateLabel: autoLabel,
      eraId: eraId || eras[0]?.id || '',
      track: track.trim() || 'Geral',
      category,
      importance,
      description: description.trim(),
      linkedNoteIds,
    };
    onSaveEvent(record);
    setSelectedEventId(record.id);
    setEditorOpen(false);
  };

  const handleAddEra = (e: FormEvent) => {
    e.preventDefault();
    if (!newEraName.trim()) return;
    const s = Number(newEraStart);
    const en = Number(newEraEnd);
    if (!Number.isFinite(s) || !Number.isFinite(en)) return;
    const palette = ['#1D4ED8', '#0F766E', '#B45309', '#6D28D9', '#475569'];
    const created: TimelineEra = {
      id: generateId('era'),
      name: newEraName.trim(),
      startYear: Math.min(s, en),
      endYear: Math.max(s, en),
      suffix: newEraSuffix.trim() || 'DC',
      color: palette[eras.length % palette.length],
      description: '',
    };
    onUpdateEras([...eras, created].sort((a, b) => a.startYear - b.startYear));
    setNewEraName('');
  };

  const toggleLinkedNote = (id: string) => {
    setLinkedNoteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openEventMenu = (e: React.MouseEvent, ev: TimelineEvent) => {
    setSelectedEventId(ev.id);
    const firstNote = ev.linkedNoteIds.map((nid) => notes.find((n) => n.id === nid)).find(Boolean);
    openMenu(
      e,
      [
        {
          id: `tl_edit_${ev.id}`,
          label: 'Editar marco',
          icon: <Edit3 className="w-3.5 h-3.5" />,
          onSelect: () => openEditModal(ev),
        },
        ...(firstNote
          ? [
              {
                id: `tl_note_${ev.id}`,
                label: `Abrir ${firstNote.title}`,
                icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                onSelect: () => onSelectNote(firstNote.id),
              },
            ]
          : []),
        {
          id: `tl_dup_${ev.id}`,
          label: 'Duplicar marco',
          icon: <Copy className="w-3.5 h-3.5" />,
          onSelect: () =>
            onSaveEvent({
              ...ev,
              id: generateId('ev'),
              title: `${ev.title} (cópia)`,
            }),
        },
        { type: 'divider', id: `tl_div_${ev.id}` },
        {
          id: `tl_del_${ev.id}`,
          label: 'Excluir marco',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          danger: true,
          onSelect: () => {
            onDeleteEvent(ev.id);
            if (selectedEventId === ev.id) setSelectedEventId(null);
          },
        },
      ],
      ev.title
    );
  };

  const openTimelineBgMenu = (e: React.MouseEvent) => {
    openMenu(
      e,
      [
        {
          id: 'tl_bg_new',
          label: 'Novo marco histórico',
          icon: <Plus className="w-3.5 h-3.5" />,
          onSelect: openCreateModal,
        },
        {
          id: 'tl_bg_eras',
          label: 'Gerenciar eras',
          onSelect: () => setEraModalOpen(true),
        },
        {
          id: 'tl_bg_switch',
          label: layout === 'horizontal' ? 'Alternar para Crônica vertical' : 'Alternar para Trilhas',
          icon: layout === 'horizontal' ? <AlignLeft className="w-3.5 h-3.5" /> : <GanttChart className="w-3.5 h-3.5" />,
          onSelect: () => setLayout((l) => (l === 'horizontal' ? 'vertical' : 'horizontal')),
        },
      ],
      'Cronologia'
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header & Controls */}
      <div className="px-6 py-4 border-b border-[#E2E5EA] dark:border-[#242A35] bg-white dark:bg-[#141820] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-xl font-semibold text-[var(--cg-ink)]">
              Cronologia
            </h1>
            <span className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
              {sortedEvents.length} {sortedEvents.length === 1 ? 'marco' : 'marcos'} · {eras.length}{' '}
              {eras.length === 1 ? 'era' : 'eras'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <div
              role="tablist"
              aria-label="Formato da cronologia"
              className="flex items-center gap-0.5 p-0.5 bg-[#F1F2F4] dark:bg-[#0E1116] rounded-lg border border-[#242A35]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={layout === 'horizontal'}
                title="Trilhas"
                aria-label="Trilhas horizontais"
                onClick={() => setLayout('horizontal')}
                className={`p-1.5 rounded-md transition-colors ${
                  layout === 'horizontal'
                    ? 'bg-white dark:bg-[#1E2430] text-[#111827] dark:text-white shadow-xs'
                    : 'text-[#525B6B] dark:text-[#94A3B8] hover:text-white'
                }`}
              >
                <GanttChart className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={layout === 'vertical'}
                title="Crônica"
                aria-label="Crônica vertical"
                onClick={() => setLayout('vertical')}
                className={`p-1.5 rounded-md transition-colors ${
                  layout === 'vertical'
                    ? 'bg-white dark:bg-[#1E2430] text-[#111827] dark:text-white shadow-xs'
                    : 'text-[#525B6B] dark:text-[#94A3B8] hover:text-white'
                }`}
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={layout === 'parallel'}
                title="Eras Paralelas (Comparativo)"
                aria-label="Comparativo de Eras Paralelas"
                onClick={() => setLayout('parallel')}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                  layout === 'parallel'
                    ? 'bg-white dark:bg-[#1E2430] text-[#111827] dark:text-white shadow-xs'
                    : 'text-[#525B6B] dark:text-[#94A3B8] hover:text-white'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Paralelas</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setEraModalOpen(true)}
              title="Gerenciar eras"
              aria-label="Gerenciar eras"
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#DDE1E7] dark:border-[#2A313D] text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] whitespace-nowrap"
            >
              Eras
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              title="Novo marco"
              aria-label="Novo marco histórico"
              className="p-2 text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={eraFilter}
              aria-label="Filtrar por era"
              onChange={(e) => setEraFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-[#F6F7F8] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
            >
              <option value="todas">Todas as eras</option>
              {eras.map((er) => (
                <option key={er.id} value={er.id}>
                  {er.name} ({er.startYear} a {er.endYear})
                </option>
              ))}
            </select>

            {showCategories && (
              <select
                value={catFilter}
                aria-label="Filtrar por categoria"
                onChange={(e) => setCatFilter(e.target.value as TimelineCategory | 'todas')}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-[#F6F7F8] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
              >
                <option value="todas">Todas as categorias</option>
                {(Object.keys(TIMELINE_CATEGORY_LABELS) as TimelineCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {TIMELINE_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            )}

            <select
              value={entityFilter}
              aria-label="Filtrar por personagem ou local"
              onChange={(e) => setEntityFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-[#F6F7F8] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D] max-w-[210px]"
            >
              <option value="todos">Personagem / Local</option>
              {filterableCharacters.length > 0 && (
                <optgroup label="Personagens">
                  {filterableCharacters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {filterableLocations.length > 0 && (
                <optgroup label="Locais & Mundos">
                  {filterableLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            {entityFilter !== 'todos' && (
              <button
                type="button"
                onClick={() => setEntityFilter('todos')}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md bg-[#1D4ED8]/15 text-[#60A5FA] hover:bg-[#1D4ED8]/25"
              >
                <span>{selectedEntityNote?.title}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {layout === 'horizontal' && (
              <div className="flex items-center gap-1 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg px-1 py-0.5 bg-[#F6F7F8] dark:bg-[#0E1116]">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.25).toFixed(2)))}
                  aria-label="Diminuir zoom da cronologia"
                  className="p-1 text-[#525B6B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono tabular-nums px-1 text-[#525B6B] dark:text-[#94A3B8]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.25).toFixed(2)))}
                  aria-label="Aumentar zoom da cronologia"
                  className="p-1 text-[#525B6B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar evento..."
                aria-label="Buscar na cronologia"
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#F6F7F8] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D] w-44 focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Body + Detail Panel */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div onContextMenu={openTimelineBgMenu} className="flex-1 overflow-auto p-6">
          {sortedEvents.length === 0 ? (
            <div className="max-w-md mx-auto text-center py-16 space-y-3">
              <p className="text-sm text-[var(--cg-ink-muted)]">
                {events.length === 0
                  ? 'Nenhum marco registrado ainda.'
                  : 'Nenhum marco encontrado com os filtros atuais.'}
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
              >
                Adicionar primeiro marco
              </button>
            </div>
          ) : layout === 'parallel' ? (
            /* Comparative Parallel Eras Side-by-Side Columns */
            (() => {
              const displayedEras =
                eraFilter === 'todas' ? eras : eras.filter((er) => er.id === eraFilter);
              const knownEraIds = new Set(eras.map((er) => er.id));
              const unassignedEvents = sortedEvents.filter((ev) => !knownEraIds.has(ev.eraId));
              return (
                <div className="flex items-start gap-4 overflow-x-auto pb-4 min-h-full">
                  {displayedEras.map((er) => {
                    const eraEvents = sortedEvents.filter((ev) => ev.eraId === er.id);
                    return (
                      <section
                        key={er.id}
                        aria-label={`Era ${er.name}`}
                        className="w-[260px] sm:w-[310px] shrink-0 rounded-xl bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#242A35] overflow-hidden flex flex-col"
                      >
                        <div
                          className="px-4 py-3 border-b border-[#E2E5EA] dark:border-[#242A35] bg-[#F8F9FA] dark:bg-[#131720] space-y-1"
                          style={{ borderTop: `3px solid ${er.color || '#1D4ED8'}` }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                              {er.name}
                            </h2>
                            <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-[10px] font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8] shrink-0">
                              {eraEvents.length}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8]">
                            {er.startYear} → {er.endYear} {er.suffix}
                          </div>
                          {er.description && (
                            <p className="text-[11px] text-[#6B7280] dark:text-[#94A3B8] line-clamp-2">
                              {er.description}
                            </p>
                          )}
                        </div>

                        <div className="p-3 space-y-2.5 flex-1">
                          {eraEvents.length === 0 ? (
                            <div className="py-8 text-center text-xs text-[#6B7280] dark:text-[#94A3B8]">
                              Sem marcos nesta era.
                            </div>
                          ) : (
                            eraEvents.map((ev) => {
                              const isSelected = ev.id === selectedEventId;
                              const color = CAT_COLORS[ev.category];
                              return (
                                <div
                                  key={ev.id}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => setSelectedEventId(ev.id)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      setSelectedEventId(ev.id);
                                    }
                                  }}
                                  onContextMenu={(e) => openEventMenu(e, ev)}
                                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer space-y-1.5 ${
                                    isSelected
                                      ? 'bg-[#EFF6FF]/70 dark:bg-[#1B2433] border-[#1D4ED8]'
                                      : 'bg-[#F8F9FA] dark:bg-[#11151C] border-[#E2E5EA] dark:border-[#242A35] hover:border-[#1D4ED8]/60'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[10px]">
                                    <span className="font-mono font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                                      {ev.dateLabel}
                                    </span>
                                    {showCategories && (
                                      <span
                                        style={{ backgroundColor: `${color}26`, color }}
                                        className="px-1.5 py-0.5 rounded font-medium"
                                      >
                                        {TIMELINE_CATEGORY_LABELS[ev.category]}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] leading-snug">
                                    {ev.title}
                                  </div>
                                  <div className="text-[10px] text-[#6B7280] dark:text-[#94A3B8]">
                                    Trilha: {ev.track}
                                  </div>
                                  {ev.description && (
                                    <p className="text-[11px] text-[#4B5563] dark:text-[#CBD5E1] line-clamp-3 leading-relaxed">
                                      {ev.description}
                                    </p>
                                  )}
                                  {ev.linkedNoteIds.length > 0 && (
                                    <div className="flex flex-wrap gap-1 pt-1">
                                      {ev.linkedNoteIds.slice(0, 3).map((nid) => {
                                        const ln = notes.find((n) => n.id === nid);
                                        if (!ln) return null;
                                        return (
                                          <button
                                            key={nid}
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onSelectNote(nid);
                                            }}
                                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#1D4ED8]/15 text-[#60A5FA] text-[10px] hover:underline"
                                          >
                                            <span className="truncate max-w-[110px]">{ln.title}</span>
                                            <ArrowUpRight className="w-2.5 h-2.5 shrink-0" />
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </section>
                    );
                  })}

                  {unassignedEvents.length > 0 && (
                    <section className="w-[260px] sm:w-[310px] shrink-0 rounded-xl bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#242A35] overflow-hidden flex flex-col">
                      <div className="px-4 py-3 border-b border-[#E2E5EA] dark:border-[#242A35] bg-[#F8F9FA] dark:bg-[#131720] flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                          Sem Era Definida
                        </h2>
                        <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-[10px] font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8]">
                          {unassignedEvents.length}
                        </span>
                      </div>
                      <div className="p-3 space-y-2.5">
                        {unassignedEvents.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setSelectedEventId(ev.id)}
                            onContextMenu={(e) => openEventMenu(e, ev)}
                            className={`w-full p-3 rounded-lg border text-left transition-colors space-y-1 ${
                              ev.id === selectedEventId
                                ? 'bg-[#EFF6FF]/70 dark:bg-[#1B2433] border-[#1D4ED8]'
                                : 'bg-[#F8F9FA] dark:bg-[#11151C] border-[#E2E5EA] dark:border-[#242A35]'
                            }`}
                          >
                            <div className="text-[10px] font-mono text-[#60A5FA]">{ev.dateLabel}</div>
                            <div className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]">
                              {ev.title}
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              );
            })()
          ) : layout === 'horizontal' ? (
            <div className="bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#242A35] rounded-xl overflow-x-auto">
              <div style={{ width: `${canvasWidth}px` }} className="relative select-none">
                {/* Era Header Bands */}
                <div className="relative h-10 border-b border-[#E2E5EA] dark:border-[#242A35] bg-[#F8F9FA] dark:bg-[#131720]">
                  {eras.map((er) => {
                    const x1 = Math.max(0, yearToX(er.startYear));
                    const x2 = Math.min(canvasWidth, yearToX(er.endYear));
                    if (x2 <= x1) return null;
                    return (
                      <div
                        key={er.id}
                        style={{ left: `${x1}px`, width: `${x2 - x1}px` }}
                        className="absolute top-0 bottom-0 border-r border-[#DDE1E7] dark:border-[#2A313D] px-3 flex items-center justify-between overflow-hidden"
                      >
                        <span className="text-xs font-semibold text-[#1F2937] dark:text-[#E2E8F0] truncate">
                          {er.name}
                        </span>
                        <span className="text-[10px] font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8] ml-2 shrink-0">
                          {er.startYear} → {er.endYear}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Multi-Track Swimlanes */}
                <div className="divide-y divide-[#EEF0F3] dark:divide-[#212732]">
                  {tracks.map((tr) => {
                    const trackEvents = sortedEvents.filter((e) => (e.track || 'Geral') === tr);
                    return (
                      <div key={tr} className="relative h-24">
                        {/* Sticky Track Label */}
                        <div className="sticky left-0 z-10 inline-flex items-center px-3 py-1.5 text-[11px] font-semibold text-[#525B6B] dark:text-[#94A3B8] bg-white/90 dark:bg-[#161B22]/90 backdrop-blur-[2px]">
                          {tr}
                        </div>

                        {/* Center baseline */}
                        <div className="absolute left-0 right-0 top-[56px] h-px bg-[#E2E5EA] dark:bg-[#242A35]" />

                        {trackEvents.map((ev) => {
                          const x = yearToX(ev.year);
                          const xEnd = ev.endYear != null ? yearToX(ev.endYear) : x;
                          const spanW = Math.max(0, xEnd - x);
                          const isSelected = ev.id === selectedEventId;
                          const color = CAT_COLORS[ev.category];
                          return (
                            <div
                              key={ev.id}
                              style={{ left: `${x}px` }}
                              className="absolute top-[28px] -translate-x-1/2"
                            >
                              {spanW > 8 && (
                                <div
                                  style={{
                                    width: `${spanW}px`,
                                    backgroundColor: color,
                                  }}
                                  className="absolute left-1/2 top-[25px] h-1.5 rounded-full opacity-55 pointer-events-none"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedEventId(ev.id)}
                                onContextMenu={(e) => openEventMenu(e, ev)}
                                className={`group flex flex-col items-center focus:outline-none`}
                              >
                                <span
                                  className={`px-2 py-0.5 text-[11px] rounded border whitespace-nowrap max-w-[170px] truncate transition-colors ${
                                    isSelected
                                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] font-medium'
                                      : 'bg-white dark:bg-[#1E2430] text-[#111827] dark:text-[#F1F5F9] border-[#DDE1E7] dark:border-[#2E3646] group-hover:border-[#1D4ED8]'
                                  }`}
                                >
                                  {ev.title}
                                </span>
                                <span
                                  style={{ backgroundColor: color }}
                                  className={`mt-1 w-3 h-3 rounded-full border-2 border-white dark:border-[#161B22] transition-transform ${
                                    isSelected ? 'scale-125' : 'group-hover:scale-110'
                                  }`}
                                />
                                <span className="mt-0.5 text-[10px] font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8] whitespace-nowrap">
                                  {ev.dateLabel}
                                </span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#242A35] rounded-xl divide-y divide-[#EEF0F3] dark:divide-[#212732]">
              {sortedEvents.map((ev) => {
                const eraObj = eras.find((er) => er.id === ev.eraId);
                const isSelected = ev.id === selectedEventId;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEventId(ev.id)}
                    onContextMenu={(e) => openEventMenu(e, ev)}
                    className={`w-full text-left px-6 py-4 grid sm:grid-cols-[120px_1fr] gap-3 transition-colors first:rounded-t-xl last:rounded-b-xl ${
                      isSelected
                        ? 'bg-[#EFF6FF]/60 dark:bg-[#1B2433]'
                        : 'hover:bg-[#F8F9FA] dark:hover:bg-[#1B212B]'
                    }`}
                  >
                    <div className="font-mono tabular-nums text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] pt-0.5">
                      {ev.dateLabel}
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
                        {showCategories ? `${TIMELINE_CATEGORY_LABELS[ev.category]} · ` : ''}
                        {ev.track}
                        {eraObj ? ` · ${eraObj.name}` : ''}
                      </div>
                      <h3 className="font-editorial text-lg font-semibold text-[#111827] dark:text-[#F8FAFC]">
                        {ev.title}
                      </h3>
                      <p className="text-sm text-[#4B5563] dark:text-[#CBD5E1] leading-relaxed">
                        {ev.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Event Side Inspector */}
        {selectedEvent && (
          <aside
            aria-label="Detalhes do marco histórico"
            className="hidden lg:flex flex-col w-[320px] shrink-0 border-l border-[#E2E5EA] dark:border-[#242A35] bg-white dark:bg-[#141820] p-5 overflow-y-auto space-y-5"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-[#94A3B8]">
                <span className="font-mono tabular-nums text-[#1D4ED8] dark:text-[#60A5FA] font-medium">
                  {selectedEvent.dateLabel}
                </span>
                {showImportance && <span>Peso {selectedEvent.importance}/5</span>}
              </div>
              <h2 className="font-editorial text-xl font-semibold text-[#111827] dark:text-[#F8FAFC]">
                {selectedEvent.title}
              </h2>
              <div className="text-xs text-[#525B6B] dark:text-[#94A3B8]">
                {showCategories ? `${TIMELINE_CATEGORY_LABELS[selectedEvent.category]} · ` : ''}
                {selectedEvent.track}
              </div>
            </div>

            <p className="text-sm text-[#374151] dark:text-[#CBD5E1] leading-relaxed">
              {selectedEvent.description || 'Sem descrição detalhada.'}
            </p>

            {/* Linked Notes */}
            <div className="space-y-2 pt-3 border-t border-[#E9ECEF] dark:border-[#242A35]">
              <div className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Notas e fichas vinculadas
              </div>
              {selectedEvent.linkedNoteIds.length === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  Nenhuma nota vinculada a este marco.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedEvent.linkedNoteIds.map((nid) => {
                    const n = notes.find((x) => x.id === nid);
                    if (!n) return null;
                    return (
                      <button
                        key={nid}
                        type="button"
                        onClick={() => onSelectNote(nid)}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] bg-[#F8F9FA] dark:bg-[#1B202B] border border-[#E2E5EA] dark:border-[#28303E] rounded-lg hover:border-[#1D4ED8]"
                      >
                        <span className="truncate">{n.title}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-[#E9ECEF] dark:border-[#242A35]">
              <button
                type="button"
                onClick={() => openEditModal(selectedEvent)}
                className="flex-1 px-3 py-2 text-xs font-medium text-[#111827] dark:text-[#F1F5F9] border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]"
              >
                Editar marco
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteEvent(selectedEvent.id);
                  setSelectedEventId(null);
                }}
                aria-label={`Excluir marco ${selectedEvent.title}`}
                className="p-2 text-[#6B7280] hover:text-[#B91C1C] border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Add/Edit Event Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/40 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditorOpen(false);
          }}
        >
          <form
            onSubmit={handleSubmitEvent}
            role="dialog"
            aria-modal="true"
            aria-label={draftId ? 'Editar marco' : 'Novo marco histórico'}
            className="w-full max-w-lg max-h-[88vh] overflow-y-auto bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#2A313D] rounded-xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-[#111827] dark:text-[#F1F5F9]">
                {draftId ? 'Editar marco histórico' : 'Novo marco histórico'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Fechar"
                className="p-1 text-[#525B6B] hover:text-[#111827] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label htmlFor="ev-title" className="block text-xs font-medium">
                Título
              </label>
              <input
                id="ev-title"
                type="text"
                autoFocus
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFormError('');
                }}
                placeholder="Ex.: Tratado da Maré Baixa"
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="ev-year" className="block text-xs font-medium">
                  Ano numérico
                </label>
                <input
                  id="ev-year"
                  type="number"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-end" className="block text-xs font-medium">
                  Ano final (opc.)
                </label>
                <input
                  id="ev-end"
                  type="number"
                  value={endYear}
                  onChange={(e) => setEndYear(e.target.value)}
                  placeholder="—"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-label" className="block text-xs font-medium">
                  Rótulo de data
                </label>
                <input
                  id="ev-label"
                  type="text"
                  value={dateLabel}
                  onChange={(e) => setDateLabel(e.target.value)}
                  placeholder="Auto (ex: 245 DM)"
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ev-era" className="block text-xs font-medium">
                  Era
                </label>
                <select
                  id="ev-era"
                  value={eraId}
                  onChange={(e) => setEraId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                >
                  {eras.map((er) => (
                    <option key={er.id} value={er.id}>
                      {er.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-track" className="block text-xs font-medium">
                  Trilha / Arco / Mundo
                </label>
                <input
                  id="ev-track"
                  type="text"
                  value={track}
                  onChange={(e) => setTrack(e.target.value)}
                  placeholder="Ex.: Livro I, Casa Solis"
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ev-cat" className="block text-xs font-medium">
                  Categoria
                </label>
                <select
                  id="ev-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TimelineCategory)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                >
                  {(Object.keys(TIMELINE_CATEGORY_LABELS) as TimelineCategory[]).map((c) => (
                    <option key={c} value={c}>
                      {TIMELINE_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-imp" className="block text-xs font-medium">
                  Importância (1–5)
                </label>
                <select
                  id="ev-imp"
                  value={importance}
                  onChange={(e) => setImportance(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ev-desc" className="block text-xs font-medium">
                Descrição
              </label>
              <textarea
                id="ev-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium">Vincular notas</span>
              <div className="max-h-28 overflow-y-auto grid grid-cols-2 gap-1.5 p-2 rounded-lg border border-[#E2E5EA] dark:border-[#2A313D] bg-[#F8F9FA] dark:bg-[#0E1116]">
                {notes.map((n) => (
                  <label key={n.id} className="flex items-center gap-1.5 text-xs cursor-pointer truncate">
                    <input
                      type="checkbox"
                      checked={linkedNoteIds.includes(n.id)}
                      onChange={() => toggleLinkedNote(n.id)}
                      className="accent-[#1D4ED8]"
                    />
                    <span className="truncate">{n.title}</span>
                  </label>
                ))}
              </div>
            </div>

            {formError && <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{formError}</p>}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E5EA] dark:border-[#2A313D]">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#525B6B] hover:underline"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
              >
                Salvar marco
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Era Management Modal */}
      {eraModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/40 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEraModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Gerenciar eras do universo"
            className="w-full max-w-md bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#2A313D] rounded-xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Eras do calendário</h2>
              <button
                type="button"
                onClick={() => setEraModalOpen(false)}
                aria-label="Fechar"
                className="p-1 text-[#525B6B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-[#EEF0F3] dark:divide-[#242A35] border border-[#E2E5EA] dark:border-[#242A35] rounded-lg">
              {eras.map((er) => (
                <div key={er.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <div className="font-medium text-[#111827] dark:text-[#F1F5F9]">{er.name}</div>
                    <div className="font-mono tabular-nums text-[11px] text-[#6B7280]">
                      {er.startYear} a {er.endYear} ({er.suffix})
                    </div>
                  </div>
                  {eras.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onUpdateEras(eras.filter((x) => x.id !== er.id))}
                      aria-label={`Remover era ${er.name}`}
                      className="p-1 text-[#6B7280] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAddEra} className="space-y-2 pt-2 border-t border-[#E2E5EA] dark:border-[#242A35]">
              <div className="text-xs font-medium">Adicionar nova era</div>
              <input
                type="text"
                value={newEraName}
                onChange={(e) => setNewEraName(e.target.value)}
                placeholder="Nome da era"
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  value={newEraStart}
                  onChange={(e) => setNewEraStart(e.target.value)}
                  placeholder="Início"
                  aria-label="Ano inicial da era"
                  className="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                />
                <input
                  type="number"
                  value={newEraEnd}
                  onChange={(e) => setNewEraEnd(e.target.value)}
                  placeholder="Fim"
                  aria-label="Ano final da era"
                  className="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                />
                <input
                  type="text"
                  value={newEraSuffix}
                  onChange={(e) => setNewEraSuffix(e.target.value)}
                  placeholder="Sigla"
                  aria-label="Sigla da era"
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
              >
                Adicionar era
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
