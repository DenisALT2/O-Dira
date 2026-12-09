import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ArrowUpRight,
  Calculator,
  Copy,
  Kanban,
  LayoutGrid,
  Pin,
  Plus,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import type { AppSettings, EditorialStatus, EntityType, VaultNote } from '../types/vault';
import {
  ENTITY_TYPE_LABELS,
  ENTITY_TYPE_PLURALS,
  STATUS_LABELS,
} from '../types/vault';
import {
  getEntityPlural,
  getEntitySingular,
  getStatusLabel,
} from '../data/settingsDefaults';
import {
  countNoteWords,
  evaluateFormula,
  extractWikilinks,
  fuzzySearchNotes,
} from '../utils/vaultLogic';
import { useContextMenu } from './ContextMenu';

interface DatabaseViewProps {
  notes: VaultNote[];
  settings?: AppSettings;
  onSelectNote: (noteId: string) => void;
  onUpdateNote: (noteId: string, updater: (note: VaultNote) => VaultNote) => void;
  onOpenNewNote: (type?: EntityType) => void;
  onDuplicateNote?: (noteId: string) => void;
  onDeleteNote?: (noteId: string) => void;
}

type DbMode = 'tabela' | 'kanban' | 'galeria';
type SortKey = 'title' | 'type' | 'status' | 'ano' | 'importancia' | 'palavras' | 'links';

const FILTER_TYPES: Array<{ value: EntityType | 'todos'; label: string }> = [
  { value: 'todos', label: 'Todos' },
  { value: 'mundo', label: ENTITY_TYPE_PLURALS.mundo },
  { value: 'personagem', label: ENTITY_TYPE_PLURALS.personagem },
  { value: 'historia', label: ENTITY_TYPE_PLURALS.historia },
  { value: 'lugar', label: ENTITY_TYPE_PLURALS.lugar },
  { value: 'faccao', label: ENTITY_TYPE_PLURALS.faccao },
  { value: 'artefato', label: ENTITY_TYPE_PLURALS.artefato },
  { value: 'nota', label: 'Notas' },
];

const KANBAN_STATUSES: EditorialStatus[] = ['rascunho', 'revisao', 'canonico', 'arquivado'];

export function DatabaseView({
  notes,
  settings,
  onSelectNote,
  onUpdateNote,
  onOpenNewNote,
  onDuplicateNote,
  onDeleteNote,
}: DatabaseViewProps) {
  const { openMenu } = useContextMenu();
  const [mode, setMode] = useState<DbMode>('tabela');
  const [typeFilter, setTypeFilter] = useState<EntityType | 'todos'>('todos');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('title');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [formulaExpr, setFormulaExpr] = useState('palavras / 200');
  const [formulaLabel, setFormulaLabel] = useState('Leitura (min)');
  const [showFormulaBar, setShowFormulaBar] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const enableTable = settings?.databases.enableTable !== false;
  const enableKanban = settings?.databases.enableKanban !== false;
  const enableGallery = settings?.databases.enableGallery !== false;
  const enableFormulas = settings?.databases.enableFormulas !== false;
  const showSummaries = settings?.databases.showColumnSummaries !== false;
  const showFormulaColumn = enableFormulas && showFormulaBar;

  const availableModes = (
    [
      enableTable && { id: 'tabela' as const, label: 'Tabela', icon: Table2 },
      enableKanban && { id: 'kanban' as const, label: 'Kanban', icon: Kanban },
      enableGallery && { id: 'galeria' as const, label: 'Galeria', icon: LayoutGrid },
    ].filter(Boolean) as Array<{ id: DbMode; label: string; icon: typeof Table2 }>
  );
  const effectiveMode: DbMode = availableModes.some((m) => m.id === mode)
    ? mode
    : availableModes[0]?.id || 'tabela';

  const eLabel = (t: EntityType) =>
    settings ? getEntitySingular(settings, t) : ENTITY_TYPE_LABELS[t];
  const ePlural = (t: EntityType) =>
    settings ? getEntityPlural(settings, t) : ENTITY_TYPE_PLURALS[t];
  const sLabel = (s: EditorialStatus) =>
    settings ? getStatusLabel(settings, s) : STATUS_LABELS[s];

  const openRowMenu = (e: React.MouseEvent, note: VaultNote) => {
    openMenu(
      e,
      [
        {
          id: `db_open_${note.id}`,
          label: 'Abrir nota',
          icon: <ArrowUpRight className="w-3.5 h-3.5" />,
          onSelect: () => onSelectNote(note.id),
        },
        {
          id: `db_pin_${note.id}`,
          label: note.pinned ? 'Desafixar do Início' : 'Fixar no Início',
          icon: <Pin className="w-3.5 h-3.5" />,
          active: Boolean(note.pinned),
          onSelect: () => onUpdateNote(note.id, (n) => ({ ...n, pinned: !n.pinned })),
        },
        { type: 'divider', id: `db_d1_${note.id}` },
        { type: 'label', id: `db_sl_${note.id}`, text: 'Alterar status' },
        ...KANBAN_STATUSES.map((st) => ({
          id: `db_st_${note.id}_${st}`,
          label: sLabel(st),
          active: note.properties.status === st,
          onSelect: () =>
            onUpdateNote(note.id, (n) => ({
              ...n,
              properties: { ...n.properties, status: st },
            })),
        })),
        ...(onDuplicateNote || onDeleteNote
          ? [{ type: 'divider' as const, id: `db_d2_${note.id}` }]
          : []),
        ...(onDuplicateNote
          ? [
              {
                id: `db_dup_${note.id}`,
                label: 'Duplicar nota',
                icon: <Copy className="w-3.5 h-3.5" />,
                onSelect: () => onDuplicateNote(note.id),
              },
            ]
          : []),
        ...(onDeleteNote
          ? [
              {
                id: `db_del_${note.id}`,
                label: 'Excluir nota',
                icon: <Trash2 className="w-3.5 h-3.5" />,
                danger: true,
                onSelect: () => onDeleteNote(note.id),
              },
            ]
          : []),
      ],
      note.title
    );
  };

  const allSupertags = useMemo(() => {
    const set = new Set<string>();
    for (const n of notes) for (const t of n.supertags) set.add(t);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [notes]);

  const rows = useMemo(() => {
    const base = fuzzySearchNotes(search, notes, {
      type: typeFilter,
      supertag: tagFilter || undefined,
    }).map((r) => r.note);

    const enriched = base.map((note) => {
      const palavras = countNoteWords(note);
      const links = extractWikilinks(note.blocks).length;
      const blocos = note.blocks.length;
      const importancia = note.properties.importancia ?? 3;
      const ano = note.properties.ano ?? 0;
      const formulaValue = evaluateFormula(formulaExpr, {
        palavras,
        links,
        blocos,
        importancia,
        ano,
      });
      return { note, palavras, links, blocos, importancia, formulaValue };
    });

    return enriched.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'title':
          cmp = a.note.title.localeCompare(b.note.title, 'pt-BR');
          break;
        case 'type':
          cmp = a.note.type.localeCompare(b.note.type);
          break;
        case 'status':
          cmp = a.note.properties.status.localeCompare(b.note.properties.status);
          break;
        case 'ano':
          cmp = (a.note.properties.ano ?? -99999) - (b.note.properties.ano ?? -99999);
          break;
        case 'importancia':
          cmp = a.importancia - b.importancia;
          break;
        case 'palavras':
          cmp = a.palavras - b.palavras;
          break;
        case 'links':
          cmp = a.links - b.links;
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [notes, search, typeFilter, tagFilter, sortKey, sortDir, formulaExpr]);

  const totals = useMemo(() => {
    const palavras = rows.reduce((acc, r) => acc + r.palavras, 0);
    const links = rows.reduce((acc, r) => acc + r.links, 0);
    const formulaSum = rows.reduce((acc, r) => acc + (r.formulaValue ?? 0), 0);
    return { palavras, links, formulaSum: Math.round(formulaSum * 100) / 100 };
  }, [rows]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'title' ? 'asc' : 'desc');
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--cg-bg)]">
      {/* Toolbar */}
      <div className="px-6 py-4 border-b border-[var(--cg-border)] bg-[var(--cg-sidebar)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-xl font-semibold text-[var(--cg-ink)]">
              Catálogo
            </h1>
            <span className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
              {rows.length} {rows.length === 1 ? 'registro' : 'registros'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Segmented View Switch */}
            <div
              role="tablist"
              aria-label="Modo de visualização"
              className="flex items-center gap-0.5 p-0.5 bg-[var(--cg-bg)] rounded-lg border border-[var(--cg-border)]"
            >
              {availableModes.map((tab) => {
                const Icon = tab.icon;
                const active = effectiveMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    title={tab.label}
                    aria-label={tab.label}
                    onClick={() => setMode(tab.id)}
                    className={`p-1.5 rounded-md transition-colors ${
                      active
                        ? 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink)]'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>

            {effectiveMode === 'tabela' && enableFormulas && (
              <button
                type="button"
                onClick={() => setShowFormulaBar((v) => !v)}
                title={showFormulaBar ? 'Ocultar coluna de fórmula' : 'Adicionar coluna de fórmula'}
                aria-label="Alternar barra de fórmula"
                aria-pressed={showFormulaBar}
                className={`p-2 rounded-lg border transition-colors ${
                  showFormulaBar
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenNewNote(typeFilter === 'todos' ? undefined : typeFilter)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-lg whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova nota
            </button>
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {FILTER_TYPES.map((ft) => {
              const active = typeFilter === ft.value;
              return (
                <button
                  key={ft.value}
                  type="button"
                  onClick={() => setTypeFilter(ft.value)}
                  className={`px-2.5 py-1 text-xs rounded-md whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--cg-ink)] text-[var(--cg-bg)] font-medium'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                  }`}
                >
                  {ft.value === 'todos' ? 'Todos' : ePlural(ft.value)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {allSupertags.length > 0 && (
              <select
                value={tagFilter}
                aria-label="Filtrar por tag"
                onChange={(e) => setTagFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              >
                <option value="">Todas as tags</option>
                {allSupertags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--cg-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar..."
                aria-label="Filtrar registros do catálogo"
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] placeholder:text-[var(--cg-ink-muted)] w-44 focus:outline-none focus:border-[var(--cg-accent)]"
              />
            </div>
          </div>
        </div>

        {/* Formula Configurator */}
        {showFormulaColumn && effectiveMode === 'tabela' && (
          <div className="flex flex-wrap items-center gap-3 p-3 bg-[var(--cg-bg)] border border-[var(--cg-border)] rounded-lg text-xs">
            <label className="flex items-center gap-1.5">
              <span className="text-[var(--cg-ink-muted)]">Coluna:</span>
              <input
                type="text"
                value={formulaLabel}
                onChange={(e) => setFormulaLabel(e.target.value)}
                className="px-2 py-1 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] w-32 focus:outline-none focus:border-[var(--cg-accent)]"
              />
            </label>
            <label className="flex items-center gap-1.5 flex-1 min-w-[200px]">
              <span className="text-[var(--cg-ink-muted)]">Expressão:</span>
              <input
                type="text"
                value={formulaExpr}
                onChange={(e) => setFormulaExpr(e.target.value)}
                className="flex-1 font-mono px-2 py-1 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
            </label>
            <span className="text-[11px] text-[var(--cg-ink-muted)]">
              Variáveis: <code className="font-mono">palavras, blocos, links, importancia, ano</code>
            </span>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto p-6">
        {rows.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-16 space-y-3">
            <p className="text-sm text-[var(--cg-ink-muted)]">
              {notes.length === 0
                ? 'Nenhuma nota criada neste universo ainda.'
                : 'Nenhum registro corresponde aos filtros atuais.'}
            </p>
            <button
              type="button"
              onClick={() => onOpenNewNote(typeFilter === 'todos' ? undefined : typeFilter)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              {notes.length === 0 ? 'Criar primeira nota' : 'Criar novo registro'}
            </button>
          </div>
        ) : effectiveMode === 'tabela' ? (
          <div className="bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-[var(--cg-border)] bg-[var(--cg-sidebar)] text-[12px] font-medium text-[var(--cg-ink-muted)]">
                  <th className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-[var(--cg-ink)]"
                    >
                      Título <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('type')}
                      className="inline-flex items-center gap-1 hover:text-[var(--cg-ink)]"
                    >
                      Tipo <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('status')}
                      className="inline-flex items-center gap-1 hover:text-[var(--cg-ink)]"
                    >
                      Status <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">Era</th>
                  <th className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('ano')}
                      className="inline-flex items-center gap-1 hover:text-[var(--cg-ink)]"
                    >
                      Ano <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('palavras')}
                      className="inline-flex items-center gap-1 hover:text-[var(--cg-ink)]"
                    >
                      Palavras <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('links')}
                      className="inline-flex items-center gap-1 hover:text-[var(--cg-ink)]"
                    >
                      Links <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  {showFormulaColumn && (
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">
                      {formulaLabel || 'Fórmula'}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cg-border)] text-[13px]">
                {rows.map(({ note, palavras, links, formulaValue }) => (
                  <tr
                    key={note.id}
                    onContextMenu={(e) => openRowMenu(e, note)}
                    className="hover:bg-[var(--cg-surface-soft)] transition-colors h-[42px]"
                  >
                    <td className="px-4 py-1.5 font-medium">
                      <button
                        type="button"
                        onClick={() => onSelectNote(note.id)}
                        className="text-left text-[var(--cg-ink)] hover:text-[var(--cg-accent-text)] transition-colors"
                      >
                        {note.title}
                      </button>
                    </td>
                    <td className="px-3 py-1.5 text-xs text-[var(--cg-ink-muted)]">
                      <select
                        value={note.type}
                        aria-label={`Tipo de ${note.title}`}
                        onChange={(e) =>
                          onUpdateNote(note.id, (n) => ({
                            ...n,
                            type: e.target.value as EntityType,
                          }))
                        }
                        className="bg-transparent focus:outline-none cursor-pointer text-[var(--cg-ink)]"
                      >
                        {(Object.keys(ENTITY_TYPE_LABELS) as EntityType[]).map((t) => (
                          <option key={t} value={t} className="bg-[var(--cg-surface)] text-[var(--cg-ink)]">
                            {eLabel(t)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-1.5 text-xs">
                      <select
                        value={note.properties.status}
                        aria-label={`Status de ${note.title}`}
                        onChange={(e) =>
                          onUpdateNote(note.id, (n) => ({
                            ...n,
                            properties: {
                              ...n.properties,
                              status: e.target.value as EditorialStatus,
                            },
                          }))
                        }
                        className={`bg-transparent focus:outline-none cursor-pointer font-medium ${
                          note.properties.status === 'canonico'
                            ? 'text-[#4ADE80]'
                            : note.properties.status === 'revisao'
                            ? 'text-[#FBBF24]'
                            : 'text-[var(--cg-ink-muted)]'
                        }`}
                      >
                        {KANBAN_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-[var(--cg-surface)] text-[var(--cg-ink)]">
                            {sLabel(st)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-1.5 text-xs text-[var(--cg-ink-muted)]">
                      <input
                        type="text"
                        value={note.properties.era || ''}
                        aria-label={`Era de ${note.title}`}
                        onChange={(e) =>
                          onUpdateNote(note.id, (n) => ({
                            ...n,
                            properties: { ...n.properties, era: e.target.value },
                          }))
                        }
                        placeholder="—"
                        className="bg-transparent w-32 focus:outline-none focus:text-[var(--cg-ink)]"
                      />
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono tabular-nums text-xs text-[var(--cg-ink)]">
                      <input
                        type="number"
                        value={note.properties.ano ?? ''}
                        aria-label={`Ano de ${note.title}`}
                        onChange={(e) =>
                          onUpdateNote(note.id, (n) => ({
                            ...n,
                            properties: {
                              ...n.properties,
                              ano: e.target.value === '' ? null : Number(e.target.value),
                            },
                          }))
                        }
                        placeholder="—"
                        className="bg-transparent w-16 text-right focus:outline-none text-[var(--cg-ink-muted)] focus:text-[var(--cg-ink)]"
                      />
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono tabular-nums text-xs text-[var(--cg-ink-muted)]">
                      {palavras.toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-1.5 text-right font-mono tabular-nums text-xs text-[var(--cg-ink-muted)]">
                      {links}
                    </td>
                    {showFormulaColumn && (
                      <td className="px-4 py-1.5 text-right font-mono tabular-nums text-xs text-[var(--cg-accent-text)]">
                        {formulaValue === null ? 'Erro' : formulaValue.toLocaleString('pt-BR')}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              {showSummaries && (
                <tfoot>
                  <tr className="border-t border-[var(--cg-border)] bg-[var(--cg-sidebar)] text-xs font-mono tabular-nums text-[var(--cg-ink-muted)]">
                    <td colSpan={5} className="px-4 py-2.5 font-sans">
                      Total ({rows.length} {rows.length === 1 ? 'nota' : 'notas'})
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-[var(--cg-ink)]">
                      {totals.palavras.toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-2.5 text-right">{totals.links}</td>
                    {showFormulaColumn && (
                      <td className="px-4 py-2.5 text-right font-semibold text-[var(--cg-accent-text)]">
                        {totals.formulaSum.toLocaleString('pt-BR')}
                      </td>
                    )}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        ) : effectiveMode === 'kanban' ? (
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
            {KANBAN_STATUSES.map((status) => {
              const colRows = rows.filter((r) => r.note.properties.status === status);
              return (
                <div
                  key={status}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (!draggedId) return;
                    onUpdateNote(draggedId, (n) => ({
                      ...n,
                      properties: { ...n.properties, status },
                    }));
                    setDraggedId(null);
                  }}
                  className="bg-[var(--cg-sidebar)] border border-[var(--cg-border)] rounded-xl p-3 space-y-2.5 min-h-[260px]"
                >
                  <div className="flex items-center justify-between px-1 pb-1">
                    <h2 className="font-sans text-xs font-semibold text-[var(--cg-ink)]">
                      {sLabel(status)}
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-[var(--cg-ink-muted)]">
                      {colRows.length}
                    </span>
                  </div>

                  {colRows.map(({ note, palavras }) => (
                    <div
                      key={note.id}
                      draggable
                      onDragStart={() => setDraggedId(note.id)}
                      onDragEnd={() => setDraggedId(null)}
                      onContextMenu={(e) => openRowMenu(e, note)}
                      className="p-3.5 bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-lg space-y-2 cursor-grab active:cursor-grabbing hover:border-[var(--cg-accent)]/60 transition-colors"
                    >
                      <div className="text-[11px] text-[var(--cg-ink-muted)]">
                        {eLabel(note.type)}
                        {note.properties.papel ? ` · ${note.properties.papel}` : ''}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectNote(note.id)}
                        className="block text-left font-editorial text-sm font-semibold text-[var(--cg-ink)] hover:text-[var(--cg-accent-text)]"
                      >
                        {note.title}
                      </button>
                      {note.summary && (
                        <p className="text-xs text-[var(--cg-ink-muted)] line-clamp-2">
                          {note.summary}
                        </p>
                      )}
                      <div className="flex items-center justify-between pt-1.5 border-t border-[var(--cg-border)] text-[11px] text-[var(--cg-ink-muted)]">
                        <span className="font-mono tabular-nums">{palavras} pal.</span>
                        <select
                          value={status}
                          aria-label={`Mover ${note.title} para coluna`}
                          onChange={(e) =>
                            onUpdateNote(note.id, (n) => ({
                              ...n,
                              properties: {
                                ...n.properties,
                                status: e.target.value as EditorialStatus,
                              },
                            }))
                          }
                          className="bg-transparent text-[11px] text-[var(--cg-accent-text)] focus:outline-none cursor-pointer"
                        >
                          {KANBAN_STATUSES.map((s) => (
                            <option key={s} value={s} className="bg-[var(--cg-surface)] text-[var(--cg-ink)]">
                              Mover: {STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {rows.map(({ note, palavras, links }) => {
              const initials = note.title
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase())
                .join('');
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onSelectNote(note.id)}
                  onContextMenu={(e) => openRowMenu(e, note)}
                  className="group text-left bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-xl overflow-hidden hover:border-[var(--cg-accent)]/60 transition-colors flex flex-col"
                >
                  {note.coverImage ? (
                    <img
                      src={note.coverImage}
                      alt={note.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-36 object-cover"
                    />
                  ) : (
                    <div className="h-28 w-full bg-[var(--cg-surface-soft)] border-b border-[var(--cg-border)] px-5 flex items-end justify-between pb-3">
                      <span className="font-editorial text-3xl font-semibold text-[var(--cg-ink)]/70 tracking-tight">
                        {initials || 'N'}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--cg-ink-muted)]">
                        {note.properties.ano !== null && note.properties.ano !== undefined
                          ? `Ano ${note.properties.ano}`
                          : ENTITY_TYPE_LABELS[note.type]}
                      </span>
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="text-xs text-[var(--cg-ink-muted)]">
                        {eLabel(note.type)} · {sLabel(note.properties.status)}
                      </div>
                      <h3 className="font-editorial text-lg font-semibold text-[var(--cg-ink)] group-hover:text-[var(--cg-accent-text)] transition-colors">
                        {note.title}
                      </h3>
                      <p className="text-xs text-[var(--cg-ink-muted)] line-clamp-2 leading-relaxed">
                        {note.summary || 'Clique para abrir e editar esta ficha.'}
                      </p>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)] pt-2 border-t border-[var(--cg-border)]">
                      {palavras} palavras · {links} links
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
