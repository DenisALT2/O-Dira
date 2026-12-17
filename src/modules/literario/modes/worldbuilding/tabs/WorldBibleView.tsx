import { useEffect, useMemo, useRef, useState } from 'react';
import { useCustomization } from '../../../../../core/contexts/CustomizationProvider';
import {
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Flame,
  Folder,
  Gem,
  ImagePlus,
  Languages,
  Link2,
  Map as MapIcon,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  VaultNote,
  WorldBibleCategory,
  WorldBibleEntry,
  WorldBibleField,
  WorldBibleLocationMeta,
  WorldLocation,
  WorldMap,
} from '../../../../../core/types/vault';
import { generateId } from '../../../../../shared/utils/vaultLogic';
import {
  organizeBibleEntries,
  type BibleOrganizeMode,
} from '../../../../../shared/utils/literaryLogic';
import { AccessibleTooltip, Button, IconButton, SearchInput } from '../../../../../shared/ui';
import {
  BIBLE_CATEGORY_LIST,
  getBibleCategorySchema,
  type BibleIconName,
} from '../bibleSchemas';
import { BibleDossierView } from './DossierReaderOverlay';

interface WorldBibleViewProps {
  universeId: string;
  entries: WorldBibleEntry[];
  notes: VaultNote[];
  maps?: WorldMap[];
  locations?: WorldLocation[];
  selectedEntryId?: string | null;
  onSelectEntryId?: (id: string) => void;
  onSaveEntry: (entry: WorldBibleEntry) => void;
  onDeleteEntry: (id: string) => void;
  onNotify?: (msg: string) => void;
}

const ICON_BY_NAME: Record<BibleIconName, typeof Sparkles> = {
  User,
  MapPin,
  Shield,
  Gem,
  CalendarClock,
  Sparkles,
  Flame,
  Skull,
  Languages,
  BookOpen,
};

const LOCATION_META_KEYS = new Set<keyof WorldBibleLocationMeta>([
  'kind',
  'region',
  'climate',
  'population',
  'government',
]);

export function WorldBibleView({
  universeId,
  entries,
  notes,
  maps = [],
  locations: _legacyLocations = [],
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
  const custom = useCustomization();
  const defaultOrganize = custom?.settings.literary?.bibleDefaultSort || 'alfabetica';
  const [organizeBy, setOrganizeBy] = useState<BibleOrganizeMode>(defaultOrganize);
  useEffect(() => {
    setOrganizeBy(defaultOrganize);
  }, [defaultOrganize]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [customFieldsOpen, setCustomFieldsOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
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

  const localEntries = useMemo(
    () =>
      entries
        .filter((e) => e.category === 'local')
        .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')),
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
    BIBLE_CATEGORY_LIST.forEach((c) => {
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

  const activeSchema = useMemo(
    () => getBibleCategorySchema(active?.category || 'cosmologia'),
    [active?.category]
  );

  const schemaFieldLabelSet = useMemo(() => {
    const set = new Set<string>();
    activeSchema.sections.forEach((sec) => {
      sec.fields.forEach((f) => set.add(f.label.trim().toLowerCase()));
    });
    return set;
  }, [activeSchema]);

  const customFields = useMemo(() => {
    if (!active) return [];
    return (active.fields || []).filter(
      (f) => !schemaFieldLabelSet.has(f.label.trim().toLowerCase())
    );
  }, [active, schemaFieldLabelSet]);

  const childLocations = useMemo(() => {
    if (!active || active.category !== 'local') return [];
    return localEntries.filter((l) => l.locationMeta?.parentLocationId === active.id);
  }, [active, localEntries]);

  const entitySuggestions = useMemo(() => {
    const items: Array<{ label: string; kind: string }> = [];
    notes.forEach((n) => items.push({ label: n.title, kind: n.type }));
    entries.forEach((e) => {
      if (e.id !== active?.id) items.push({ label: e.title, kind: getBibleCategorySchema(e.category).shortLabel });
    });
    return items.filter((i) => i.label.trim().length > 0).slice(0, 40);
  }, [notes, entries, active?.id]);

  const handleCreate = (
    category: WorldBibleCategory = catFilter === 'all' ? 'cosmologia' : catFilter
  ) => {
    const now = new Date().toISOString();
    const schema = getBibleCategorySchema(category);
    const created: WorldBibleEntry = {
      id: generateId('wb'),
      universeId,
      category,
      title: `Novo verbete (${schema.shortLabel})`,
      subtitle: '',
      summary: '',
      lore: '',
      tags: [],
      fields: [],
      linkedNoteIds: [],
      linkedEntryIds: [],
      ...(category === 'local' ? { locationMeta: { parentLocationId: null } } : {}),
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

  const getSchemaFieldValue = (key: string, label: string): string => {
    if (!active) return '';
    const norm = label.trim().toLowerCase();
    const found = (active.fields || []).find((f) => f.label.trim().toLowerCase() === norm);
    if (found) return found.value;
    if (active.category === 'local' && LOCATION_META_KEYS.has(key as keyof WorldBibleLocationMeta)) {
      const metaVal = active.locationMeta?.[key as keyof WorldBibleLocationMeta];
      return typeof metaVal === 'string' ? metaVal : '';
    }
    return '';
  };

  const updateSchemaFieldValue = (key: string, label: string, value: string) => {
    if (!active) return;
    const norm = label.trim().toLowerCase();
    const currentFields = active.fields || [];
    const existingIndex = currentFields.findIndex((f) => f.label.trim().toLowerCase() === norm);

    let nextFields: WorldBibleField[];
    if (existingIndex >= 0) {
      nextFields = currentFields.map((f, idx) => (idx === existingIndex ? { ...f, value } : f));
    } else {
      nextFields = [...currentFields, { id: generateId('fld'), label, value }];
    }

    const patch: Partial<WorldBibleEntry> = { fields: nextFields };
    if (active.category === 'local' && LOCATION_META_KEYS.has(key as keyof WorldBibleLocationMeta)) {
      patch.locationMeta = {
        ...active.locationMeta,
        [key]: value.trim() || undefined,
      };
    }

    updateActive(patch);
  };

  const handleAddCustomField = () => {
    if (!active) return;
    const next: WorldBibleField = { id: generateId('fld'), label: 'Atributo extra', value: '' };
    updateActive({ fields: [...(active.fields || []), next] });
    setCustomFieldsOpen(true);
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

  const handleToggleLinkedNote = (noteId: string) => {
    if (!active) return;
    const current = active.linkedNoteIds || [];
    const next = current.includes(noteId)
      ? current.filter((id) => id !== noteId)
      : [...current, noteId];
    updateActive({ linkedNoteIds: next });
  };

  const handleToggleLinkedEntry = (entryId: string) => {
    if (!active) return;
    const current = active.linkedEntryIds || [];
    const next = current.includes(entryId)
      ? current.filter((id) => id !== entryId)
      : [...current, entryId];
    updateActive({ linkedEntryIds: next });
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

  const linkedNotesList = useMemo(() => {
    if (!active?.linkedNoteIds?.length) return [];
    const set = new Set(active.linkedNoteIds);
    return notes.filter((n) => set.has(n.id));
  }, [active?.linkedNoteIds, notes]);

  const linkedEntriesList = useMemo(() => {
    if (!active?.linkedEntryIds?.length) return [];
    const set = new Set(active.linkedEntryIds);
    return entries.filter((e) => set.has(e.id));
  }, [active?.linkedEntryIds, entries]);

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
        className={`fixed inset-y-0 left-0 z-40 md:static shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col min-h-0 transition-all duration-200 ${
          mobileDrawerOpen ? 'translate-x-0 w-72 shadow-2xl' : '-translate-x-full md:translate-x-0'
        } ${sidebarCollapsed ? 'md:w-11' : 'md:w-72'}`}
      >
        {sidebarCollapsed && (
          <div className="hidden md:flex flex-col items-center py-2.5">
            <IconButton
              label="Expandir barra da Bíblia"
              tooltip="Expandir Bíblia"
              onClick={() => setSidebarCollapsed(false)}
            >
              <PanelLeftOpen className="w-4 h-4" />
            </IconButton>
          </div>
        )}
        <div className={`p-2.5 border-b border-[var(--border-subtle)] space-y-2 ${sidebarCollapsed ? 'md:hidden' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
              Bíblia ({entries.length})
            </span>
            <div className="flex items-center gap-1">
              <AccessibleTooltip content="Criar novo verbete de lore" side="bottom">
                <Button
                  variant="primary"
                  size="xs"
                  onClick={() => handleCreate()}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Verbete</span>
                </Button>
              </AccessibleTooltip>
              <IconButton
                label="Recolher barra da Bíblia"
                tooltip="Recolher barra"
                size="xs"
                className="hidden md:inline-flex"
                onClick={() => setSidebarCollapsed(true)}
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </IconButton>
              <IconButton
                label="Fechar barra da Bíblia"
                size="xs"
                className="md:hidden"
                onClick={() => setMobileDrawerOpen(false)}
              >
                <X className="w-3.5 h-3.5" />
              </IconButton>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <SearchInput
              uiSize="sm"
              value={query}
              onValueChange={setQuery}
              placeholder="Buscar lore, locais, tags..."
              containerClassName="flex-1 min-w-0"
            />
            <IconButton
              label="Filtros e pastas"
              tooltip="Filtros e pastas"
              size="sm"
              variant="secondary"
              active={filtersOpen || catFilter !== 'all' || folderFilter !== 'all'}
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((v) => !v)}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </IconButton>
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
              <Button
                key={opt.id}
                variant="secondary"
                size="xs"
                active={organizeBy === opt.id}
                aria-pressed={organizeBy === opt.id}
                onClick={() => setOrganizeBy(opt.id)}
                className="flex-1"
              >
                {opt.label}
              </Button>
            ))}
          </div>

          {filtersOpen && (
            <div className="space-y-2 pt-1">
              <select
                aria-label="Filtrar por pasta"
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
                className="w-full px-2 py-1 text-xs rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-secondary)] focus:outline-none"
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
                  <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)]" />
                  <input
                    type="text"
                    list="bible-folder-list"
                    value={active.folder || ''}
                    onChange={(e) => updateActive({ folder: e.target.value.trim() || undefined })}
                    placeholder="Pasta do verbete..."
                    aria-label="Pasta do verbete selecionado"
                    className="w-full px-2 py-1 text-[11px] rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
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
                  className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                    catFilter === 'all'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                      : 'bg-[var(--bg-app)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                  }`}
                >
                  Tudo
                </button>
                {BIBLE_CATEGORY_LIST.map((cat) => (
                  <AccessibleTooltip key={cat.id} content={cat.label} side="bottom">
                    <button
                      type="button"
                      onClick={() => setCatFilter(cat.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                        catFilter === cat.id
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                          : 'bg-[var(--bg-app)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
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

        <div className={`flex-1 overflow-y-auto p-1.5 space-y-2 odira-scroll ${sidebarCollapsed ? 'md:hidden' : ''}`}>
          {organizedGroups.map((group) => (
            <div key={group.key} className="space-y-1">
              {organizeBy !== 'alfabetica' && (
                <div className="px-2 pt-1.5 pb-0.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  <span className="truncate">{group.label}</span>
                  <span className="font-mono tabular-nums opacity-70">{group.items.length}</span>
                </div>
              )}
              {group.items.map((entry) => {
                const schema = getBibleCategorySchema(entry.category);
                const Icon = ICON_BY_NAME[schema.iconName];
                const sel = active?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      selectId(entry.id);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-left transition-colors border cursor-pointer ${
                      sel
                        ? 'bg-[var(--cg-accent-soft)] border-[var(--accent-primary)]/40 text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--hover-tint)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {entry.coverImage ? (
                      <img
                        src={entry.coverImage}
                        alt={entry.title}
                        className="w-8 h-8 rounded-lg object-cover shrink-0 border border-[var(--border-subtle)]"
                      />
                    ) : (
                      <span
                        className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center border border-white/5"
                        style={{ backgroundColor: `${schema.accent}18` }}
                      >
                        <Icon className="w-4 h-4" style={{ color: schema.accent }} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">{entry.title || 'Sem título'}</div>
                      <div className="text-[10px] opacity-65 truncate">
                        {organizeBy === 'tipo'
                          ? entry.folder || entry.subtitle || 'Sem pasta'
                          : organizeBy === 'pasta'
                            ? schema.shortLabel
                            : entry.folder
                              ? `${schema.shortLabel} · ${entry.folder}`
                              : schema.shortLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="px-3 py-6 text-center space-y-2">
              <div className="text-xs text-[var(--text-secondary)]">Nenhum verbete</div>
              <Button variant="primary" size="xs" onClick={() => handleCreate()}>
                <Plus className="w-3.5 h-3.5" />
                <span>Criar verbete</span>
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Main editor */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="md:hidden px-3 h-11 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shrink-0">
          <Button
            variant="secondary"
            size="xs"
            onClick={() => setMobileDrawerOpen(true)}
          >
            <PanelLeftOpen className="w-3.5 h-3.5" />
            <span>Bíblia</span>
          </Button>
          <span className="text-xs text-[var(--text-secondary)] truncate">
            {active?.title || 'Sem verbete'}
          </span>
        </div>
        <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-5 odira-scroll">
          {active && dossierMode ? (
            <BibleDossierView entry={active} onExitDossier={() => setDossierMode(false)} />
          ) : active ? (
            <div className="max-w-3xl mx-auto space-y-4 pb-8">
              {/* Consistent Common Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex items-start gap-3 flex-1 min-w-[220px]">
                  {(() => {
                    const CatIcon = ICON_BY_NAME[activeSchema.iconName];
                    return (
                      <span
                        className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center border mt-0.5"
                        style={{
                          backgroundColor: `${activeSchema.accent}18`,
                          borderColor: `${activeSchema.accent}35`,
                        }}
                      >
                        <CatIcon className="w-5 h-5" style={{ color: activeSchema.accent }} />
                      </span>
                    );
                  })()}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Categoria do verbete"
                        value={active.category}
                        onChange={(e) => {
                          const nextCat = e.target.value as WorldBibleCategory;
                          updateActive({
                            category: nextCat,
                            ...(nextCat === 'local' && !active.locationMeta
                              ? { locationMeta: { parentLocationId: null } }
                              : {}),
                          });
                        }}
                        className="px-2 py-1 text-[11px] font-medium rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                      >
                        {BIBLE_CATEGORY_LIST.map((c) => (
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
                        className="flex-1 min-w-[160px] px-2.5 py-1 text-xs rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                      />
                    </div>
                    <input
                      type="text"
                      value={active.title}
                      onChange={(e) => updateActive({ title: e.target.value })}
                      placeholder="Título do verbete..."
                      className="w-full bg-transparent text-2xl font-bold text-[var(--text-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <AccessibleTooltip content="Visualização editorial estilo enciclopédia" side="bottom">
                    <Button variant="secondary" size="sm" onClick={() => setDossierMode(true)}>
                      <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>Modo Dossiê</span>
                    </Button>
                  </AccessibleTooltip>
                  <AccessibleTooltip content="Imagem ilustrativa do verbete" side="bottom">
                    <Button variant="secondary" size="sm" onClick={() => coverRef.current?.click()}>
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Imagem</span>
                    </Button>
                  </AccessibleTooltip>
                  <IconButton
                    label="Excluir verbete"
                    tooltip="Excluir verbete"
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      onDeleteEntry(active.id);
                      selectId('');
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </IconButton>
                </div>
              </div>

              {active.coverImage && (
                <div className="relative rounded-xl overflow-hidden border border-[var(--border-subtle)]">
                  <img src={active.coverImage} alt={active.title} className="w-full max-h-48 object-cover" />
                  <button
                    type="button"
                    onClick={() => updateActive({ coverImage: undefined })}
                    aria-label="Remover imagem"
                    className="absolute top-2 right-2 p-1 rounded-md bg-black/70 text-white hover:bg-black cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Tags */}
              <div className="flex flex-wrap items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                {active.tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  >
                    #{t}
                    <button
                      type="button"
                      onClick={() => updateActive({ tags: active.tags.filter((x) => x !== t) })}
                      className="text-[var(--text-secondary)] hover:text-rose-400 cursor-pointer"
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
                  className="w-24 px-2 py-0.5 text-[11px] rounded-md bg-transparent border border-dashed border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              {/* Links & Hierarchy (Notas, Verbetes, e Local Pai / Mapa Vinculado quando Local) */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setLinksOpen((v) => !v)}
                    aria-expanded={linksOpen}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {linksOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    <span>
                      Vínculos ({linkedNotesList.length + linkedEntriesList.length}
                      {active.category === 'local' && active.locationMeta?.linkedMapId ? ' + mapa' : ''})
                    </span>
                  </button>
                </div>

                {linksOpen && (
                  <div className="px-3 pb-3 pt-2 border-t border-[var(--border-subtle)] space-y-3">
                    {active.category === 'local' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-medium text-[var(--text-secondary)] flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> Local Pai (Hierarquia)
                          </span>
                          <select
                            aria-label="Local Pai"
                            value={active.locationMeta?.parentLocationId || ''}
                            onChange={(e) =>
                              updateActive({
                                locationMeta: {
                                  ...active.locationMeta,
                                  parentLocationId: e.target.value || null,
                                },
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                          >
                            <option value="">Nenhum (raiz)</option>
                            {localEntries
                              .filter((l) => l.id !== active.id)
                              .map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.title}
                                </option>
                              ))}
                          </select>
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] font-medium text-[var(--text-secondary)] flex items-center gap-1">
                            <MapIcon className="w-3 h-3" /> Mapa Vinculado
                          </span>
                          <select
                            aria-label="Mapa Vinculado"
                            value={active.locationMeta?.linkedMapId || ''}
                            onChange={(e) =>
                              updateActive({
                                locationMeta: {
                                  ...active.locationMeta,
                                  linkedMapId: e.target.value || undefined,
                                },
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                          >
                            <option value="">Nenhum mapa vinculado</option>
                            {maps.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Notas & Documentos Vinculados
                        </span>
                        <select
                          aria-label="Adicionar nota vinculada"
                          value=""
                          onChange={(e) => {
                            if (e.target.value) handleToggleLinkedNote(e.target.value);
                          }}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none"
                        >
                          <option value="">+ Vincular nota...</option>
                          {notes
                            .filter((n) => !(active.linkedNoteIds || []).includes(n.id))
                            .map((n) => (
                              <option key={n.id} value={n.id}>
                                {n.title || 'Sem título'} ({n.type})
                              </option>
                            ))}
                        </select>
                        {linkedNotesList.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {linkedNotesList.map((n) => (
                              <span
                                key={n.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                              >
                                <span className="truncate max-w-[140px]">{n.title || 'Sem título'}</span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleLinkedNote(n.id)}
                                  aria-label={`Desvincular nota ${n.title}`}
                                  className="text-[var(--text-secondary)] hover:text-rose-400 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Verbetes Relacionados
                        </span>
                        <select
                          aria-label="Adicionar verbete vinculado"
                          value=""
                          onChange={(e) => {
                            if (e.target.value) handleToggleLinkedEntry(e.target.value);
                          }}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none"
                        >
                          <option value="">+ Vincular verbete...</option>
                          {entries
                            .filter(
                              (e) => e.id !== active.id && !(active.linkedEntryIds || []).includes(e.id)
                            )
                            .map((e) => (
                              <option key={e.id} value={e.id}>
                                {e.title} ({getBibleCategorySchema(e.category).shortLabel})
                              </option>
                            ))}
                        </select>
                        {linkedEntriesList.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {linkedEntriesList.map((e) => (
                              <span
                                key={e.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                              >
                                <button
                                  type="button"
                                  onClick={() => selectId(e.id)}
                                  className="truncate max-w-[140px] hover:underline cursor-pointer"
                                >
                                  {e.title}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleLinkedEntry(e.id)}
                                  aria-label={`Desvincular verbete ${e.title}`}
                                  className="text-[var(--text-secondary)] hover:text-rose-400 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {childLocations.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Sub-locais contidos aqui ({childLocations.length})
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {childLocations.map((child) => (
                            <Button
                              key={child.id}
                              variant="secondary"
                              size="xs"
                              onClick={() => selectId(child.id)}
                            >
                              <MapPin className="w-3 h-3 text-emerald-500" />
                              <span>{child.title}</span>
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Dynamic Schema Sections */}
              <div className="space-y-3">
                {activeSchema.sections.map((section) => (
                  <section
                    key={section.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-2.5"
                  >
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      {section.title}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {section.fields.map((field) => {
                        const val = getSchemaFieldValue(field.key, field.label);
                        return (
                          <label
                            key={field.key}
                            className={`block space-y-1 ${field.multiline ? 'sm:col-span-2' : ''}`}
                          >
                            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                              {field.label}
                            </span>
                            {field.multiline ? (
                              <textarea
                                rows={2}
                                value={val}
                                onChange={(e) => updateSchemaFieldValue(field.key, field.label, e.target.value)}
                                placeholder={field.placeholder}
                                className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] resize-y"
                              />
                            ) : (
                              <input
                                type="text"
                                value={val}
                                onChange={(e) => updateSchemaFieldValue(field.key, field.label, e.target.value)}
                                placeholder={field.placeholder}
                                className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                              />
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>

              {/* Extra Custom Fields */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setCustomFieldsOpen((v) => !v)}
                    aria-expanded={customFieldsOpen}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {customFieldsOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    <span>Campos Extras ({customFields.length})</span>
                  </button>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={handleAddCustomField}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Campo</span>
                  </Button>
                </div>
                {customFieldsOpen && (
                  <div className="px-3 pb-3 pt-1 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {customFields.length === 0 ? (
                      <div className="sm:col-span-2 text-[11px] text-[var(--text-secondary)] py-1">
                        Nenhum campo extra. Use "+ Campo" para adicionar atributos livres.
                      </div>
                    ) : (
                      customFields.map((field) => (
                        <div
                          key={field.id}
                          className="flex items-center gap-1.5 bg-[var(--bg-app)] px-2 py-1.5 rounded-lg border border-[var(--border-subtle)]"
                        >
                          <input
                            type="text"
                            value={field.label}
                            onChange={(e) => handleUpdateField(field.id, { label: e.target.value })}
                            placeholder="Rótulo"
                            className="w-28 text-[11px] font-medium bg-transparent text-[var(--text-secondary)] focus:text-[var(--text-primary)] focus:outline-none border-r border-[var(--border-subtle)] pr-1.5"
                          />
                          <input
                            type="text"
                            value={field.value}
                            onChange={(e) => handleUpdateField(field.id, { value: e.target.value })}
                            placeholder="Valor..."
                            className="flex-1 min-w-0 text-xs bg-transparent text-[var(--text-primary)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleDeleteField(field.id)}
                            aria-label="Remover campo"
                            className="text-[var(--text-secondary)] hover:text-rose-400 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Summary */}
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">Resumo</span>
                <textarea
                  rows={2}
                  value={active.summary}
                  onChange={(e) => updateActive({ summary: e.target.value })}
                  placeholder={activeSchema.summaryPlaceholder}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] resize-y"
                />
              </label>

              {/* Lore + Wiki-link inserter */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                    {activeSchema.loreLabel}
                  </span>
                  <div className="relative">
                    <AccessibleTooltip content="Inserir vínculo [[entidade]]" side="left">
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => setWikiOpen((v) => !v)}
                      >
                        <Link2 className="w-3 h-3" />
                        <span>[[Link]]</span>
                      </Button>
                    </AccessibleTooltip>
                    {wikiOpen && (
                      <div className="absolute right-0 mt-1 z-30 w-60 max-h-56 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl p-1 space-y-0.5 odira-scroll">
                        {entitySuggestions.length === 0 ? (
                          <div className="px-2 py-2 text-[11px] text-[var(--text-secondary)]">
                            Nenhuma entidade encontrada
                          </div>
                        ) : (
                          entitySuggestions.map((item, idx) => (
                            <button
                              key={`${item.kind}-${idx}`}
                              type="button"
                              onClick={() => insertWikiLink(item.label)}
                              className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded text-left text-xs hover:bg-[var(--cg-accent-soft)] text-[var(--text-primary)] cursor-pointer"
                            >
                              <span className="truncate">{item.label}</span>
                              <span className="text-[10px] text-[var(--text-secondary)] shrink-0">
                                {item.kind}
                              </span>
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
                  placeholder={activeSchema.lorePlaceholder}
                  className="w-full px-3 py-2.5 text-sm leading-relaxed rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] resize-y"
                />
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
              <BookOpen className="w-10 h-10 text-[var(--text-secondary)] opacity-35" />
              <div className="text-sm font-semibold text-[var(--text-primary)]">Bíblia do Mundo</div>
              <div className="flex flex-wrap justify-center gap-1.5 max-w-md">
                {BIBLE_CATEGORY_LIST.map((c) => (
                  <Button
                    key={c.id}
                    variant="secondary"
                    size="sm"
                    onClick={() => handleCreate(c.id)}
                  >
                    <Plus className="w-3.5 h-3.5" style={{ color: c.accent }} />
                    <span>{c.shortLabel}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
