import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Flame,
  Folder,
  ImagePlus,
  Languages,
  Link2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type {
  VaultNote,
  WorldBibleCategory,
  WorldBibleEntry,
  WorldBibleField,
  WorldLocation,
} from '../../../../../core/types/vault';
import { generateId } from '../../../../../shared/utils/vaultLogic';
import { organizeBibleEntries, type BibleOrganizeMode } from '../../../../../shared/utils/literaryLogic';
import { AccessibleTooltip } from '../../../../../shared/ui';
import { BibleDossierView } from './DossierReaderOverlay';

interface WorldBibleViewProps {
  universeId: string;
  entries: WorldBibleEntry[];
  notes: VaultNote[];
  locations: WorldLocation[];
  selectedEntryId?: string | null;
  onSelectEntryId?: (id: string) => void;
  onSaveEntry: (entry: WorldBibleEntry) => void;
  onDeleteEntry: (id: string) => void;
  onNotify?: (msg: string) => void;
}

const CATEGORIES: Array<{
  id: WorldBibleCategory;
  label: string;
  shortLabel: string;
  icon: typeof Sparkles;
  accent: string;
}> = [
  { id: 'cosmologia', label: 'Cosmologia & Panteões', shortLabel: 'Cosmologia', icon: Sparkles, accent: '#A855F7' },
  { id: 'magia', label: 'Sistemas de Magia/Física', shortLabel: 'Magia/Física', icon: Flame, accent: '#F59E0B' },
  { id: 'faccoes', label: 'Facções & Organizações', shortLabel: 'Facções', icon: Shield, accent: '#3B82F6' },
  { id: 'bestiario', label: 'Bestiário', shortLabel: 'Bestiário', icon: Skull, accent: '#EF4444' },
  { id: 'idiomas', label: 'Idiomas', shortLabel: 'Idiomas', icon: Languages, accent: '#10B981' },
  { id: 'religioes', label: 'Religiões', shortLabel: 'Religiões', icon: BookOpen, accent: '#EC4899' },
];

export function WorldBibleView({
  universeId,
  entries,
  notes,
  locations,
  selectedEntryId,
  onSelectEntryId,
  onSaveEntry,
  onDeleteEntry,
  onNotify,
}: WorldBibleViewProps) {
  const [internalSelectedId, setInternalSelectedId] = useState<string>(entries[0]?.id || '');
  const [catFilter, setCatFilter] = useState<WorldBibleCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [wikiOpen, setWikiOpen] = useState(false);
  const [dossierMode, setDossierMode] = useState(false);
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [organizeBy, setOrganizeBy] = useState<BibleOrganizeMode>('alfabetica');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const coverRef = useRef<HTMLInputElement>(null);

  const folderNames = useMemo(
    () =>
      Array.from(new Set(entries.map((e) => (e.folder || '').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'pt-BR')
      ),
    [entries]
  );

  const activeId = selectedEntryId || internalSelectedId;
  const selectId = (id: string) => {
    setInternalSelectedId(id);
    onSelectEntryId?.(id);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (catFilter !== 'all' && e.category !== catFilter) return false;
        const ef = (e.folder || '').trim();
        if (folderFilter === 'none' && ef) return false;
        if (folderFilter !== 'all' && folderFilter !== 'none' && ef !== folderFilter) return false;
        if (q) {
          const hay = `${e.title} ${e.subtitle || ''} ${e.summary} ${e.lore} ${e.tags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  }, [entries, catFilter, folderFilter, query]);

  const categoryLabels = useMemo(() => {
    const map: Record<string, string> = {};
    CATEGORIES.forEach((c) => {
      map[c.id] = c.label;
    });
    return map;
  }, []);

  const organizedGroups = useMemo(
    () => organizeBibleEntries(filtered, organizeBy, categoryLabels),
    [filtered, organizeBy, categoryLabels]
  );

  const active = useMemo(
    () => entries.find((e) => e.id === activeId) || filtered[0] || null,
    [entries, activeId, filtered]
  );

  const entitySuggestions = useMemo(() => {
    const items: Array<{ label: string; kind: string }> = [];
    notes.forEach((n) => items.push({ label: n.title, kind: n.type }));
    locations.forEach((l) => items.push({ label: l.name, kind: 'local' }));
    entries.forEach((e) => {
      if (e.id !== active?.id) items.push({ label: e.title, kind: e.category });
    });
    return items.filter((i) => i.label.trim().length > 0).slice(0, 40);
  }, [notes, locations, entries, active?.id]);

  const handleCreate = (category: WorldBibleCategory = catFilter === 'all' ? 'cosmologia' : catFilter) => {
    const now = new Date().toISOString();
    const catMeta = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];
    const created: WorldBibleEntry = {
      id: generateId('wb'),
      universeId,
      category,
      title: `Novo verbete (${catMeta.shortLabel})`,
      subtitle: '',
      summary: '',
      lore: '',
      tags: [],
      fields: [
        { id: generateId('fld'), label: 'Origem / Era', value: '' },
        { id: generateId('fld'), label: 'Regra / Princípio', value: '' },
      ],
      createdAt: now,
      updatedAt: now,
    };
    onSaveEntry(created);
    selectId(created.id);
    onNotify?.('Verbete criado na Bíblia do Mundo.');
  };

  const updateActive = (patch: Partial<WorldBibleEntry>) => {
    if (!active) return;
    onSaveEntry({
      ...active,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddField = () => {
    if (!active) return;
    const next: WorldBibleField = { id: generateId('fld'), label: 'Atributo', value: '' };
    updateActive({ fields: [...(active.fields || []), next] });
  };

  const handleUpdateField = (fid: string, patch: Partial<WorldBibleField>) => {
    if (!active) return;
    updateActive({
      fields: (active.fields || []).map((f) => (f.id === fid ? { ...f, ...patch } : f)),
    });
  };

  const handleDeleteField = (fid: string) => {
    if (!active) return;
    updateActive({
      fields: (active.fields || []).filter((f) => f.id !== fid),
    });
  };

  const handleAddTag = () => {
    if (!active) return;
    const clean = tagInput.trim().replace(/^#/, '');
    if (!clean) return;
    if (!active.tags.includes(clean)) {
      updateActive({ tags: [...active.tags, clean] });
    }
    setTagInput('');
  };

  const handleCoverUpload = (file: File) => {
    if (!active) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateActive({ coverImage: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const insertWikiLink = (label: string) => {
    if (!active) return;
    const suffix = active.lore && !active.lore.endsWith(' ') && !active.lore.endsWith('\n') ? ' ' : '';
    updateActive({ lore: `${active.lore || ''}${suffix}[[${label}]] ` });
    setWikiOpen(false);
  };

  return (
    <div className="relative flex h-full min-h-0 bg-transparent">
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}
      <input
        ref={coverRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleCoverUpload(f);
          e.target.value = '';
        }}
      />

      {/* Left sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 md:static shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-sidebar)] flex flex-col min-h-0 transition-all duration-200 ${
          mobileDrawerOpen ? 'translate-x-0 w-72 shadow-2xl' : '-translate-x-full md:translate-x-0'
        } ${sidebarCollapsed ? 'md:w-11' : 'md:w-72'}`}
      >
        {sidebarCollapsed && (
          <div className="hidden md:flex flex-col items-center py-2.5">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expandir Bíblia"
              aria-label="Expandir barra da Bíblia"
              className="p-1.5 rounded-md text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className={`p-2.5 border-b border-[var(--cg-border)] space-y-2 ${sidebarCollapsed ? 'md:hidden' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--cg-ink)] tabular-nums">
              Bíblia ({entries.length})
            </span>
            <div className="flex items-center gap-1">
              <AccessibleTooltip content="Criar novo verbete de lore" side="bottom">
                <button
                  type="button"
                  onClick={() => handleCreate()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)] whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Verbete</span>
                </button>
              </AccessibleTooltip>
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                title="Recolher barra"
                aria-label="Recolher barra da Bíblia"
                className="hidden md:inline-flex p-1.5 rounded-md text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Fechar barra da Bíblia"
                className="md:hidden p-1.5 rounded-md text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--cg-ink-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar lore, tags..."
                className="w-full pl-8 pr-2 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              aria-label="Filtros e pastas"
              title="Filtros e pastas"
              className={`relative p-1.5 rounded-lg border transition-colors shrink-0 ${
                filtersOpen || catFilter !== 'all' || folderFilter !== 'all'
                  ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/50 text-[var(--cg-accent-text)]'
                  : 'bg-[var(--cg-bg)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Organizar verbetes */}
          <div className="flex items-center gap-1" role="group" aria-label="Organizar verbetes da Bíblia">
            {(
              [
                { id: 'alfabetica', label: 'A–Z' },
                { id: 'tipo', label: 'Tipo' },
                { id: 'pasta', label: 'Pasta' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOrganizeBy(opt.id)}
                aria-pressed={organizeBy === opt.id}
                className={`flex-1 py-1 px-2 rounded-md text-[11px] font-medium transition-colors border ${
                  organizeBy === opt.id
                    ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/50 text-[var(--cg-accent-text)]'
                    : 'bg-[var(--cg-bg)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {filtersOpen && (
            <div className="space-y-2 pt-1">
              <select
                aria-label="Filtrar por pasta"
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
                className="w-full px-2 py-1 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] focus:outline-none"
              >
                <option value="all">Todas as pastas</option>
                <option value="none">Sem pasta</option>
                {folderNames.map((f) => (
                  <option key={f} value={f}>
                    Pasta: {f}
                  </option>
                ))}
              </select>

              {active && (
                <div className="flex items-center gap-1.5">
                  <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--cg-ink-muted)]" />
                  <input
                    type="text"
                    list="bible-folder-list"
                    value={active.folder || ''}
                    onChange={(e) => updateActive({ folder: e.target.value.trim() || undefined })}
                    placeholder="Pasta do verbete..."
                    aria-label="Pasta do verbete selecionado"
                    className="w-full px-2 py-1 text-[11px] rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                  />
                  <datalist id="bible-folder-list">
                    {folderNames.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>
              )}

              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setCatFilter('all')}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                    catFilter === 'all'
                      ? 'bg-[var(--cg-accent)] text-white'
                      : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] border border-[var(--cg-border)]'
                  }`}
                >
                  Tudo
                </button>
                {CATEGORIES.map((cat) => (
                  <AccessibleTooltip key={cat.id} content={cat.label} side="bottom">
                    <button
                      type="button"
                      onClick={() => setCatFilter(cat.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                        catFilter === cat.id
                          ? 'bg-[var(--cg-accent)] text-white'
                          : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] border border-[var(--cg-border)]'
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  </AccessibleTooltip>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className={`flex-1 overflow-y-auto p-1.5 space-y-2 ${sidebarCollapsed ? 'md:hidden' : ''}`}>
          {organizedGroups.map((group) => (
            <div key={group.key} className="space-y-1">
              {organizeBy !== 'alfabetica' && (
                <div className="px-2 pt-1.5 pb-0.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                  <span className="truncate">{group.label}</span>
                  <span className="font-mono tabular-nums opacity-70">{group.items.length}</span>
                </div>
              )}
              {group.items.map((entry) => {
                const cat = CATEGORIES.find((c) => c.id === entry.category) || CATEGORIES[0];
                const Icon = cat.icon;
                const sel = active?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => selectId(entry.id)}
                    className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-left transition-colors border ${
                      sel
                        ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/40 text-[var(--cg-ink)]'
                        : 'border-transparent text-[var(--cg-ink-muted)] hover:bg-white/[0.04] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    {entry.coverImage ? (
                      <img
                        src={entry.coverImage}
                        alt={entry.title}
                        className="w-8 h-8 rounded-lg object-cover shrink-0 border border-white/10"
                      />
                    ) : (
                      <span
                        className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center border border-white/5"
                        style={{ backgroundColor: `${cat.accent}18` }}
                      >
                        <Icon className="w-4 h-4" style={{ color: cat.accent }} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">{entry.title || 'Sem título'}</div>
                      <div className="text-[10px] opacity-65 truncate">
                        {organizeBy === 'tipo'
                          ? entry.folder || entry.subtitle || 'Sem pasta'
                          : organizeBy === 'pasta'
                            ? cat.shortLabel
                            : entry.folder
                              ? `${cat.shortLabel} · ${entry.folder}`
                              : cat.shortLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="px-3 py-6 text-center space-y-2">
              <div className="text-xs text-[var(--cg-ink-muted)]">Nenhum verbete</div>
              <button
                type="button"
                onClick={() => handleCreate()}
                className="px-3 py-1 rounded-md bg-[var(--cg-accent)] text-white text-xs font-medium"
              >
                + Criar verbete
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main editor */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="md:hidden px-3 h-11 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs font-medium text-[var(--cg-ink)]"
          >
            <PanelLeftOpen className="w-3.5 h-3.5" />
            <span>Bíblia</span>
          </button>
          <span className="text-xs text-[var(--cg-ink-muted)] truncate">
            {active?.title || 'Sem verbete'}
          </span>
        </div>
        <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-5">
        {active && dossierMode ? (
          <BibleDossierView entry={active} onExitDossier={() => setDossierMode(false)} />
        ) : active ? (
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Compact header / cover */}
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--cg-border)]">
              <div className="flex items-start gap-3 flex-1 min-w-[220px]">
                {(() => {
                  const cat = CATEGORIES.find((c) => c.id === active.category) || CATEGORIES[0];
                  const CatIcon = cat.icon;
                  return (
                    <span
                      className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center border mt-0.5"
                      style={{
                        backgroundColor: `${cat.accent}18`,
                        borderColor: `${cat.accent}35`,
                      }}
                    >
                      <CatIcon className="w-5 h-5" style={{ color: cat.accent }} />
                    </span>
                  );
                })()}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Categoria do verbete"
                      value={active.category}
                      onChange={(e) => updateActive({ category: e.target.value as WorldBibleCategory })}
                      className="px-2 py-1 text-[11px] font-medium rounded-md bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      aria-label="Subtítulo e Epíteto"
                      value={active.subtitle || ''}
                      onChange={(e) => updateActive({ subtitle: e.target.value })}
                      placeholder="Subtítulo e Epíteto"
                      className="flex-1 px-2 py-1 text-xs rounded-md bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                    />
                  </div>
                  <input
                    type="text"
                    value={active.title}
                    onChange={(e) => updateActive({ title: e.target.value })}
                    placeholder="Título do verbete..."
                    className="w-full bg-transparent text-2xl font-bold text-[var(--cg-ink)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <AccessibleTooltip content="Visualização editorial estilo enciclopédia" side="bottom">
                  <button
                    type="button"
                    onClick={() => setDossierMode(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-xs text-[var(--cg-ink)] hover:border-[var(--cg-accent)] whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                    <span>Modo Dossiê</span>
                  </button>
                </AccessibleTooltip>
                <AccessibleTooltip content="Imagem ilustrativa do verbete" side="bottom">
                  <button
                    type="button"
                    onClick={() => coverRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-xs text-[var(--cg-ink)] hover:border-[var(--cg-accent)] whitespace-nowrap shrink-0"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Imagem</span>
                  </button>
                </AccessibleTooltip>
                <AccessibleTooltip content="Excluir verbete" side="bottom">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteEntry(active.id);
                      selectId('');
                    }}
                    className="p-1.5 rounded-lg border border-[var(--cg-border)] text-rose-400 hover:bg-rose-500/10"
                    aria-label="Excluir verbete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </AccessibleTooltip>
              </div>
            </div>

            {active.coverImage && (
              <div className="relative rounded-xl overflow-hidden border border-[var(--cg-border)]">
                <img src={active.coverImage} alt={active.title} className="w-full max-h-48 object-cover" />
                <button
                  type="button"
                  onClick={() => updateActive({ coverImage: undefined })}
                  aria-label="Remover imagem"
                  className="absolute top-2 right-2 p-1 rounded-md bg-black/70 text-white hover:bg-black"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Tags */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
              {active.tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() => updateActive({ tags: active.tags.filter((x) => x !== t) })}
                    className="text-[var(--cg-ink-muted)] hover:text-rose-400"
                    aria-label={`Remover tag ${t}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="+ tag"
                className="w-24 px-2 py-0.5 text-[11px] rounded-md bg-transparent border border-dashed border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
            </div>

            {/* Collapsible Custom Fields */}
            <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2">
                <button
                  type="button"
                  onClick={() => setFieldsOpen((v) => !v)}
                  aria-expanded={fieldsOpen}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                >
                  {fieldsOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>Campos Estruturados ({(active.fields || []).length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleAddField();
                    setFieldsOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-[var(--cg-accent-text)] hover:bg-[var(--cg-accent-soft)] whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>Campo</span>
                </button>
              </div>
              {fieldsOpen && (
                <div className="px-3 pb-3 pt-1 border-t border-[var(--cg-border)] grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(active.fields || []).map((field) => (
                    <div key={field.id} className="flex items-center gap-1.5 bg-[var(--cg-bg)] px-2 py-1.5 rounded-lg border border-[var(--cg-border)]">
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => handleUpdateField(field.id, { label: e.target.value })}
                        placeholder="Rótulo"
                        className="w-28 text-[11px] font-medium bg-transparent text-[var(--cg-ink-muted)] focus:text-[var(--cg-ink)] focus:outline-none border-r border-[var(--cg-border)] pr-1.5"
                      />
                      <input
                        type="text"
                        value={field.value}
                        onChange={(e) => handleUpdateField(field.id, { value: e.target.value })}
                        placeholder="Valor..."
                        className="flex-1 min-w-0 text-xs bg-transparent text-[var(--cg-ink)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteField(field.id)}
                        aria-label="Remover campo"
                        className="text-[var(--cg-ink-muted)] hover:text-rose-400"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Summary */}
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--cg-ink-muted)]">Resumo</span>
              <textarea
                rows={2}
                value={active.summary}
                onChange={(e) => updateActive({ summary: e.target.value })}
                placeholder="Síntese rápida do verbete..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-y"
              />
            </label>

            {/* Lore + Wiki-link inserter */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[var(--cg-ink-muted)]">
                  Descrição / Cânone (suporta [[wiki-links]])
                </span>
                <div className="relative">
                  <AccessibleTooltip content="Inserir vínculo [[entidade]]" side="left">
                    <button
                      type="button"
                      onClick={() => setWikiOpen((v) => !v)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                    >
                      <Link2 className="w-3 h-3" />
                      <span>[[Link]]</span>
                    </button>
                  </AccessibleTooltip>
                  {wikiOpen && (
                    <div className="absolute right-0 mt-1 z-30 w-60 max-h-56 overflow-y-auto rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-xl p-1 space-y-0.5">
                      {entitySuggestions.length === 0 ? (
                        <div className="px-2 py-2 text-[11px] text-[var(--cg-ink-muted)]">
                          Nenhuma entidade encontrada
                        </div>
                      ) : (
                        entitySuggestions.map((item, idx) => (
                          <button
                            key={`${item.kind}-${idx}`}
                            type="button"
                            onClick={() => insertWikiLink(item.label)}
                            className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded text-left text-xs hover:bg-[var(--cg-accent-soft)] text-[var(--cg-ink)]"
                          >
                            <span className="truncate">{item.label}</span>
                            <span className="text-[10px] text-[var(--cg-ink-muted)] shrink-0">{item.kind}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
              <textarea
                rows={9}
                value={active.lore}
                onChange={(e) => updateActive({ lore: e.target.value })}
                placeholder="Regras, história, hierarquias, mitos e conexões com o mundo..."
                className="w-full px-3 py-2.5 text-sm leading-relaxed rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-y"
              />
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
            <BookOpen className="w-10 h-10 text-[var(--cg-ink-muted)] opacity-35" />
            <div className="text-sm font-semibold text-[var(--cg-ink)]">Bíblia do Mundo</div>
            <div className="flex flex-wrap justify-center gap-1.5 max-w-md">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleCreate(c.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[var(--cg-accent)] text-xs text-[var(--cg-ink)]"
                >
                  <Plus className="w-3.5 h-3.5" style={{ color: c.accent }} />
                  <span>{c.shortLabel}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
