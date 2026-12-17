import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowLeft,
  ArrowRight,
  ArrowUpAZ,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileSpreadsheet,
  Languages,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  ConlangAffix,
  ConlangCustomColumn,
  ConlangDictionary,
  ConlangEntry,
} from '../../types/vault';
import { generateId } from '../../utils/vaultLogic';
import {
  combineAffixesToWord,
  exportConlangToCsv,
  exportConlangToMarkdownTable,
  paginateDictionaryEntries,
  parseCsvToConlangEntries,
  parseMarkdownTableToConlangEntries,
} from '../../utils/literaryLogic';
import { triggerFileDownload } from '../../store/vaultDb';
import { AccessibleTooltip } from '../ui';

interface ConlangDictionaryViewProps {
  universeId: string;
  dictionaries: ConlangDictionary[];
  onSaveDictionary: (dict: ConlangDictionary) => void;
  onDeleteDictionary: (id: string) => void;
  onNotify?: (msg: string) => void;
}

const POS_OPTIONS = [
  'Substantivo',
  'Verbo',
  'Adjetivo',
  'Advérbio',
  'Pronome',
  'Preposição',
  'Conjunção',
  'Expressão',
  'Partícula',
];

type SortField = 'word' | 'pos' | 'translation';
type BuiltinColumnId = 'word' | 'ipa' | 'pos' | 'root' | 'translation' | 'example' | 'notes';

const BUILTIN_COLUMNS: { id: BuiltinColumnId; label: string }[] = [
  { id: 'word', label: 'Palavra / Termo' },
  { id: 'ipa', label: 'IPA' },
  { id: 'pos', label: 'Classe' },
  { id: 'root', label: 'Raiz / Etimologia' },
  { id: 'translation', label: 'Tradução / Significado' },
  { id: 'example', label: 'Exemplo de Uso' },
  { id: 'notes', label: 'Notas' },
];

export function ConlangDictionaryView({
  universeId,
  dictionaries,
  onSaveDictionary,
  onDeleteDictionary,
  onNotify,
}: ConlangDictionaryViewProps) {
  const [selectedDictId, setSelectedDictId] = useState<string>(dictionaries[0]?.id || '');
  const [query, setQuery] = useState('');
  const [posFilter, setPosFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('word');
  const [sortAsc, setSortAsc] = useState(true);
  const [viewMode, setViewMode] = useState<'tabela' | 'paginas'>('tabela');
  const [dictPage, setDictPage] = useState(1);
  const [affixDrawerOpen, setAffixDrawerOpen] = useState(false);
  const [columnsDrawerOpen, setColumnsDrawerOpen] = useState(false);
  const [renamingDict, setRenamingDict] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [newColLabel, setNewColLabel] = useState('');

  // Quick combine generator state
  const [genPrefixId, setGenPrefixId] = useState('');
  const [genRootId, setGenRootId] = useState('');
  const [genSuffixId, setGenSuffixId] = useState('');
  const [genTranslation, setGenTranslation] = useState('');
  const [genPos, setGenPos] = useState('Substantivo');

  // New affix form
  const [newAffixKind, setNewAffixKind] = useState<ConlangAffix['kind']>('root');
  const [newAffixForm, setNewAffixForm] = useState('');
  const [newAffixIpa, setNewAffixIpa] = useState('');
  const [newAffixMeaning, setNewAffixMeaning] = useState('');

  const importFileRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'csv' | 'md'>('csv');

  const active = useMemo(
    () => dictionaries.find((d) => d.id === selectedDictId) || dictionaries[0] || null,
    [dictionaries, selectedDictId]
  );

  const updateActive = (updater: (cur: ConlangDictionary) => ConlangDictionary) => {
    if (!active) return;
    onSaveDictionary({
      ...updater(active),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCreateDictionary = () => {
    const now = new Date().toISOString();
    const created: ConlangDictionary = {
      id: generateId('conlang'),
      universeId,
      name: `Idioma ${dictionaries.length + 1}`,
      family: 'Tronco Geral',
      description: '',
      customColumns: [],
      affixes: [],
      entries: [],
      createdAt: now,
      updatedAt: now,
    };
    onSaveDictionary(created);
    setSelectedDictId(created.id);
    onNotify?.('Novo dicionário criado.');
  };

  const handleAddEntry = (preset?: Partial<ConlangEntry>) => {
    if (!active) return;
    const entry: ConlangEntry = {
      id: generateId('wrd'),
      word: preset?.word ?? '',
      ipa: preset?.ipa ?? '',
      pos: preset?.pos ?? 'Substantivo',
      root: preset?.root ?? '',
      translation: preset?.translation ?? '',
      example: preset?.example ?? '',
      notes: preset?.notes ?? '',
      customValues: preset?.customValues ?? {},
      createdAt: new Date().toISOString(),
    };
    updateActive((cur) => ({ ...cur, entries: [entry, ...(cur.entries || [])] }));
  };

  const handleUpdateEntry = (entryId: string, patch: Partial<ConlangEntry>) => {
    updateActive((cur) => ({
      ...cur,
      entries: (cur.entries || []).map((e) => (e.id === entryId ? { ...e, ...patch } : e)),
    }));
  };

  const handleUpdateCustomCell = (entryId: string, colId: string, value: string) => {
    updateActive((cur) => ({
      ...cur,
      entries: (cur.entries || []).map((e) =>
        e.id === entryId
          ? { ...e, customValues: { ...(e.customValues || {}), [colId]: value } }
          : e
      ),
    }));
  };

  const handleDeleteEntry = (entryId: string) => {
    updateActive((cur) => ({
      ...cur,
      entries: (cur.entries || []).filter((e) => e.id !== entryId),
    }));
  };

  const handleAddColumn = () => {
    const label = newColLabel.trim();
    if (!label || !active) return;
    const col: ConlangCustomColumn = { id: generateId('col'), label };
    updateActive((cur) => ({
      ...cur,
      customColumns: [...(cur.customColumns || []), col],
    }));
    setNewColLabel('');
  };

  const handleMoveColumn = (index: number, delta: -1 | 1) => {
    if (!active) return;
    const cols = [...(active.customColumns || [])];
    const target = index + delta;
    if (target < 0 || target >= cols.length) return;
    const [moved] = cols.splice(index, 1);
    cols.splice(target, 0, moved);
    updateActive((cur) => ({ ...cur, customColumns: cols }));
  };

  const handleRemoveColumn = (colId: string) => {
    updateActive((cur) => ({
      ...cur,
      customColumns: (cur.customColumns || []).filter((c) => c.id !== colId),
      entries: (cur.entries || []).map((entry) => {
        if (!entry.customValues || !(colId in entry.customValues)) return entry;
        const { [colId]: _, ...rest } = entry.customValues;
        return { ...entry, customValues: rest };
      }),
    }));
  };

  const hiddenCols = active?.hiddenColumns || [];
  const isBuiltinVisible = (id: BuiltinColumnId) => !hiddenCols.includes(id);

  const handleToggleBuiltinColumn = (id: BuiltinColumnId) => {
    updateActive((cur) => {
      const currentHidden = cur.hiddenColumns || [];
      const nextHidden = currentHidden.includes(id)
        ? currentHidden.filter((c) => c !== id)
        : [...currentHidden, id];
      return { ...cur, hiddenColumns: nextHidden };
    });
  };

  const handleAddAffix = () => {
    const form = newAffixForm.trim();
    if (!form || !active) return;
    const af: ConlangAffix = {
      id: generateId('afx'),
      kind: newAffixKind,
      form,
      ipa: newAffixIpa.trim(),
      meaning: newAffixMeaning.trim(),
    };
    updateActive((cur) => ({ ...cur, affixes: [...(cur.affixes || []), af] }));
    setNewAffixForm('');
    setNewAffixIpa('');
    setNewAffixMeaning('');
  };

  const prefixes = useMemo(
    () => (active?.affixes || []).filter((a) => a.kind === 'prefix'),
    [active]
  );
  const roots = useMemo(
    () => (active?.affixes || []).filter((a) => a.kind === 'root'),
    [active]
  );
  const suffixes = useMemo(
    () => (active?.affixes || []).filter((a) => a.kind === 'suffix'),
    [active]
  );

  const previewCombined = useMemo(() => {
    const pre = prefixes.find((p) => p.id === genPrefixId);
    const rt = roots.find((r) => r.id === genRootId);
    const suf = suffixes.find((s) => s.id === genSuffixId);
    if (!rt) return null;
    const combined = combineAffixesToWord({
      prefix: pre?.form,
      root: rt.form,
      suffix: suf?.form,
    });
    const ipaParts = [pre?.ipa, rt.ipa, suf?.ipa].filter(Boolean).join('');
    const autoMeaning = [pre?.meaning, rt.meaning, suf?.meaning].filter(Boolean).join(' + ');
    return {
      ...combined,
      ipa: ipaParts ? `/${ipaParts.replace(/\//g, '')}/` : '',
      autoMeaning,
    };
  }, [prefixes, roots, suffixes, genPrefixId, genRootId, genSuffixId]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (active?.entries || []).filter((e) => {
      if (posFilter !== 'all' && e.pos !== posFilter) return false;
      if (q) {
        const hay = `${e.word} ${e.ipa} ${e.root} ${e.translation} ${e.example} ${e.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const av = (a[sortField] || '').toLowerCase();
      const bv = (b[sortField] || '').toLowerCase();
      const cmp = av.localeCompare(bv, 'pt-BR');
      return sortAsc ? cmp : -cmp;
    });
  }, [active, query, posFilter, sortField, sortAsc]);

  const paginated = useMemo(
    () => paginateDictionaryEntries(filteredEntries, dictPage, 6),
    [filteredEntries, dictPage]
  );

  useEffect(() => {
    setDictPage(1);
  }, [active?.id, query, posFilter]);

  useEffect(() => {
    if (viewMode !== 'paginas') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        setDictPage((p) => Math.max(1, p - 1));
      } else if (e.key === 'ArrowRight') {
        setDictPage((p) => Math.min(paginated.totalPages, p + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, paginated.totalPages]);

  const handleExportCsv = () => {
    if (!active) return;
    const csv = exportConlangToCsv(active);
    const slug = active.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'dicionario';
    triggerFileDownload(`${slug}.csv`, csv, 'text/csv;charset=utf-8');
    onNotify?.('Dicionário exportado em CSV.');
  };

  const handleExportMarkdown = () => {
    if (!active) return;
    const md = exportConlangToMarkdownTable(active);
    const slug = active.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'dicionario';
    triggerFileDownload(`${slug}.md`, md, 'text/markdown;charset=utf-8');
    onNotify?.('Tabela Markdown exportada.');
  };

  const handleImportFile = async (file: File) => {
    if (!active) return;
    const text = await file.text();
    const imported =
      importMode === 'csv'
        ? parseCsvToConlangEntries(text, active.customColumns || [], () => generateId('wrd'))
        : parseMarkdownTableToConlangEntries(text, active.customColumns || [], () => generateId('wrd'));
    if (imported.length === 0) {
      onNotify?.('Nenhuma entrada válida encontrada no arquivo.');
      return;
    }
    updateActive((cur) => ({
      ...cur,
      entries: [...imported, ...(cur.entries || [])],
    }));
    onNotify?.(`${imported.length} palavras importadas!`);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-transparent relative">
      <input
        ref={importFileRef}
        type="file"
        accept={importMode === 'csv' ? '.csv,.txt' : '.md,.txt'}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportFile(f);
          e.target.value = '';
        }}
      />

      {/* Top Bar */}
      <div className="px-3 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Languages className="w-4 h-4 text-[var(--cg-accent-text)] shrink-0" />
          {renamingDict && active ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                autoFocus
                value={active.name}
                onChange={(e) => updateActive((cur) => ({ ...cur, name: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') setRenamingDict(false);
                }}
                aria-label="Nome do idioma"
                className="w-40 px-2 py-1 text-xs font-semibold rounded-md bg-[var(--cg-bg)] border border-[var(--cg-accent)] text-[var(--cg-ink)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setRenamingDict(false)}
                aria-label="Concluir renomeação"
                className="p-1 rounded-md bg-[var(--cg-accent)] text-white"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : dictionaries.length > 0 ? (
            <>
              <select
                aria-label="Selecionar idioma ou dialeto"
                value={active?.id || ''}
                onChange={(e) => setSelectedDictId(e.target.value)}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              >
                {dictionaries.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.entries.length})
                  </option>
                ))}
              </select>
              {active && (
                <AccessibleTooltip content="Renomear idioma" side="bottom">
                  <button
                    type="button"
                    onClick={() => setRenamingDict(true)}
                    aria-label="Renomear idioma"
                    className="p-1.5 rounded-lg border border-transparent hover:border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </AccessibleTooltip>
              )}
            </>
          ) : (
            <span className="text-xs font-semibold text-[var(--cg-ink)]">Dicionário Conlang</span>
          )}

          <AccessibleTooltip content="Criar novo idioma ou dialeto" side="bottom">
            <button
              type="button"
              onClick={handleCreateDictionary}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-[var(--cg-accent)] text-xs text-[var(--cg-ink)] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Idioma</span>
            </button>
          </AccessibleTooltip>
        </div>

        {active && (
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Alternador de modo: Tabela / Páginas */}
            <div
              role="tablist"
              aria-label="Modo de exibição do dicionário"
              className="flex items-center gap-0.5 p-0.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'tabela'}
                onClick={() => setViewMode('tabela')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'tabela'
                    ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Tabela</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'paginas'}
                onClick={() => setViewMode('paginas')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'paginas'
                    ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Páginas</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-[var(--cg-ink-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar palavra..."
                className="w-36 sm:w-40 pl-7 pr-2 py-1 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
            </div>

            <select
              aria-label="Filtrar por classe gramatical"
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value)}
              className="px-2 py-1 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
            >
              <option value="all">Todas as classes</option>
              {POS_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <AccessibleTooltip content="Gerador de Raízes e Afixos" side="bottom">
              <button
                type="button"
                onClick={() => {
                  setAffixDrawerOpen((v) => !v);
                  setColumnsDrawerOpen(false);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border whitespace-nowrap shrink-0 ${
                  affixDrawerOpen
                    ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Raízes/Afixos</span>
              </button>
            </AccessibleTooltip>

            <AccessibleTooltip content="Adicionar ou reordenar colunas" side="bottom">
              <button
                type="button"
                onClick={() => {
                  setColumnsDrawerOpen((v) => !v);
                  setAffixDrawerOpen(false);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs border whitespace-nowrap shrink-0 ${
                  columnsDrawerOpen
                    ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>Colunas</span>
              </button>
            </AccessibleTooltip>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((v) => !v)}
                aria-expanded={moreMenuOpen}
                aria-label="Importar, exportar ou gerenciar"
                className={`p-1.5 rounded-lg border transition-colors ${
                  moreMenuOpen
                    ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
              {moreMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-30 w-48 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-xl p-1 space-y-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setImportMode('csv');
                      importFileRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--cg-ink)] hover:bg-white/[0.05] text-left"
                  >
                    <Upload className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                    <span>Importar .CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleExportCsv();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--cg-ink)] hover:bg-white/[0.05] text-left"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                    <span>Exportar .CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleExportMarkdown();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--cg-ink)] hover:bg-white/[0.05] text-left"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                    <span>Exportar Markdown</span>
                  </button>
                  {dictionaries.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onDeleteDictionary(active.id);
                        setSelectedDictId('');
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 text-left"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir idioma</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <AccessibleTooltip content="Adicionar nova linha de palavra" side="bottom">
              <button
                type="button"
                onClick={() => handleAddEntry()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Palavra</span>
              </button>
            </AccessibleTooltip>
          </div>
        )}
      </div>

      {/* Main content */}
      {!active ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
          <Languages className="w-10 h-10 text-[var(--cg-ink-muted)] opacity-35" />
          <div className="text-sm font-semibold text-[var(--cg-ink)]">Dicionário de Idiomas</div>
          <button
            type="button"
            onClick={handleCreateDictionary}
            className="px-4 py-2 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium"
          >
            + Criar primeiro idioma
          </button>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex overflow-hidden relative">
          {viewMode === 'paginas' ? (
            <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 flex flex-col items-center">
              <div className="w-full max-w-3xl flex-1 flex flex-col rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-sm overflow-hidden">
                {/* Dictionary Page Header with Guide Words */}
                <div className="px-6 py-3.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)]/70 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--cg-ink-muted)]">
                      {active.name}
                    </div>
                    {paginated.items.length > 0 && (
                      <div className="text-sm font-editorial font-bold text-[var(--cg-ink)] truncate">
                        {paginated.items[0]?.word || '—'}
                        {paginated.items.length > 1
                          ? ` — ${paginated.items[paginated.items.length - 1]?.word || '—'}`
                          : ''}
                      </div>
                    )}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)] shrink-0">
                    Página {paginated.page} de {paginated.totalPages}
                  </div>
                </div>

                {/* Dictionary Entries List */}
                <div className="flex-1 p-6 sm:p-8 divide-y divide-[var(--cg-border)]/70">
                  {paginated.items.length === 0 ? (
                    <div className="py-16 text-center space-y-3">
                      <BookOpen className="w-8 h-8 mx-auto text-[var(--cg-ink-muted)] opacity-40" />
                      <p className="text-xs text-[var(--cg-ink-muted)]">
                        Nenhuma palavra encontrada para exibir nesta página.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleAddEntry()}
                        className="px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white text-xs font-medium"
                      >
                        + Adicionar palavra
                      </button>
                    </div>
                  ) : (
                    paginated.items.map((entry, idx) => {
                      const entryNumber = paginated.startIndex + idx + 1;
                      const customEntries = (active.customColumns || [])
                        .map((col) => ({
                          id: col.id,
                          label: col.label,
                          value: entry.customValues?.[col.id] || '',
                        }))
                        .filter((c) => c.value.trim().length > 0);
                      return (
                        <article key={entry.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                            <h3 className="font-editorial text-xl font-bold text-[var(--cg-ink)] tracking-tight">
                              {entry.word || '(Sem termo)'}
                            </h3>
                            {entry.ipa && (
                              <span className="font-mono text-xs text-[var(--cg-accent-text)]">
                                {entry.ipa.startsWith('/') ? entry.ipa : `/${entry.ipa}/`}
                              </span>
                            )}
                            {entry.pos && (
                              <span className="text-xs italic text-[var(--cg-ink-muted)]">
                                {entry.pos.toLowerCase()}.
                              </span>
                            )}
                            {entry.root && (
                              <span className="text-[11px] text-[var(--cg-ink-muted)]">
                                [raiz: <span className="font-mono">{entry.root}</span>]
                              </span>
                            )}
                            <span className="ml-auto text-[10px] font-mono tabular-nums text-[var(--cg-ink-muted)]/60">
                              #{entryNumber}
                            </span>
                          </div>

                          <p className="text-sm text-[var(--cg-ink)] leading-relaxed">
                            {entry.translation || (
                              <span className="italic text-[var(--cg-ink-muted)]">Sem tradução registrada.</span>
                            )}
                          </p>

                          {entry.example && (
                            <p className="text-xs italic text-[var(--cg-ink-muted)] pl-3 border-l-2 border-[var(--cg-accent)]/40">
                              “{entry.example}”
                            </p>
                          )}

                          {entry.notes && (
                            <p className="text-xs text-[var(--cg-ink-muted)] leading-relaxed">
                              <span className="font-semibold not-italic">Nota:</span> {entry.notes}
                            </p>
                          )}

                          {customEntries.length > 0 && (
                            <div className="pt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--cg-ink-muted)]">
                              {customEntries.map((cf) => (
                                <span key={cf.id}>
                                  <strong className="font-medium text-[var(--cg-ink)]">{cf.label}:</strong>{' '}
                                  {cf.value}
                                </span>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>

                {/* Page-Turning Footer */}
                <div className="px-6 py-3 border-t border-[var(--cg-border)] bg-[var(--cg-surface-soft)]/50 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={paginated.page <= 1}
                    onClick={() => setDictPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-xs font-medium text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Anterior</span>
                  </button>

                  <span className="text-xs font-mono tabular-nums text-[var(--cg-ink-muted)]">
                    {filteredEntries.length === 0
                      ? '0 verbetes'
                      : `${paginated.startIndex + 1}–${paginated.endIndex} de ${filteredEntries.length} verbetes`}
                  </span>

                  <button
                    type="button"
                    disabled={paginated.page >= paginated.totalPages}
                    onClick={() => setDictPage((p) => Math.min(paginated.totalPages, p + 1))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-xs font-medium text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  >
                    <span>Próxima</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Spreadsheet Table */
            <div className="flex-1 overflow-auto">
              <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[var(--cg-surface)] border-b border-[var(--cg-border)] text-[11px] text-[var(--cg-ink-muted)]">
                <tr>
                  {isBuiltinVisible('word') && (
                    <th className="text-left px-2.5 py-2 font-semibold min-w-[140px] group/col">
                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleSort('word')}
                          className="inline-flex items-center gap-1 hover:text-[var(--cg-ink)] truncate"
                        >
                          <span>Palavra / Termo</span>
                          {sortField === 'word' &&
                            (sortAsc ? <ArrowDownAZ className="w-3 h-3" /> : <ArrowUpAZ className="w-3 h-3" />)}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBuiltinColumn('word')}
                          aria-label="Remover coluna Palavra / Termo"
                          title="Remover coluna Palavra / Termo"
                          className="p-0.5 rounded opacity-60 group-hover/col:opacity-100 text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                  )}
                  {isBuiltinVisible('ipa') && (
                    <th className="text-left px-2.5 py-2 font-semibold min-w-[110px] group/col">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate">IPA</span>
                        <button
                          type="button"
                          onClick={() => handleToggleBuiltinColumn('ipa')}
                          aria-label="Remover coluna IPA"
                          title="Remover coluna IPA"
                          className="p-0.5 rounded opacity-60 group-hover/col:opacity-100 text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                  )}
                  {isBuiltinVisible('pos') && (
                    <th className="text-left px-2.5 py-2 font-semibold min-w-[125px] group/col">
                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleSort('pos')}
                          className="inline-flex items-center gap-1 hover:text-[var(--cg-ink)] truncate"
                        >
                          <span>Classe</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBuiltinColumn('pos')}
                          aria-label="Remover coluna Classe"
                          title="Remover coluna Classe"
                          className="p-0.5 rounded opacity-60 group-hover/col:opacity-100 text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                  )}
                  {isBuiltinVisible('root') && (
                    <th className="text-left px-2.5 py-2 font-semibold min-w-[130px] group/col">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate">Raiz / Etimologia</span>
                        <button
                          type="button"
                          onClick={() => handleToggleBuiltinColumn('root')}
                          aria-label="Remover coluna Raiz / Etimologia"
                          title="Remover coluna Raiz / Etimologia"
                          className="p-0.5 rounded opacity-60 group-hover/col:opacity-100 text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                  )}
                  {isBuiltinVisible('translation') && (
                    <th className="text-left px-2.5 py-2 font-semibold min-w-[170px] group/col">
                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleSort('translation')}
                          className="inline-flex items-center gap-1 hover:text-[var(--cg-ink)] truncate"
                        >
                          <span>Tradução / Significado</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBuiltinColumn('translation')}
                          aria-label="Remover coluna Tradução / Significado"
                          title="Remover coluna Tradução / Significado"
                          className="p-0.5 rounded opacity-60 group-hover/col:opacity-100 text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                  )}
                  {isBuiltinVisible('example') && (
                    <th className="text-left px-2.5 py-2 font-semibold min-w-[180px] group/col">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate">Exemplo de Uso</span>
                        <button
                          type="button"
                          onClick={() => handleToggleBuiltinColumn('example')}
                          aria-label="Remover coluna Exemplo de Uso"
                          title="Remover coluna Exemplo de Uso"
                          className="p-0.5 rounded opacity-60 group-hover/col:opacity-100 text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                  )}
                  {isBuiltinVisible('notes') && (
                    <th className="text-left px-2.5 py-2 font-semibold min-w-[150px] group/col">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate">Notas</span>
                        <button
                          type="button"
                          onClick={() => handleToggleBuiltinColumn('notes')}
                          aria-label="Remover coluna Notas"
                          title="Remover coluna Notas"
                          className="p-0.5 rounded opacity-60 group-hover/col:opacity-100 text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                  )}
                  {(active.customColumns || []).map((col) => (
                    <th key={col.id} className="text-left px-2.5 py-2 font-semibold min-w-[130px] group/col">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate">{col.label}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveColumn(col.id)}
                          aria-label={`Remover coluna ${col.label}`}
                          title={`Remover coluna ${col.label}`}
                          className="p-0.5 rounded opacity-60 group-hover/col:opacity-100 text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                  ))}
                  <th className="w-9 px-2 py-2" aria-label="Ações" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cg-border)]/70">
                {filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-white/[0.02] group">
                    {isBuiltinVisible('word') && (
                      <td className="p-1">
                        <input
                          type="text"
                          value={entry.word}
                          onChange={(e) => handleUpdateEntry(entry.id, { word: e.target.value })}
                          placeholder="termo"
                          className="w-full px-2 py-1 rounded bg-transparent focus:bg-[var(--cg-surface)] border border-transparent focus:border-[var(--cg-accent)] font-semibold text-[var(--cg-ink)] focus:outline-none"
                        />
                      </td>
                    )}
                    {isBuiltinVisible('ipa') && (
                      <td className="p-1">
                        <input
                          type="text"
                          value={entry.ipa}
                          onChange={(e) => handleUpdateEntry(entry.id, { ipa: e.target.value })}
                          placeholder="/.../"
                          className="w-full px-2 py-1 rounded bg-transparent focus:bg-[var(--cg-surface)] border border-transparent focus:border-[var(--cg-accent)] font-mono text-[11px] text-[var(--cg-ink-muted)] focus:text-[var(--cg-ink)] focus:outline-none"
                        />
                      </td>
                    )}
                    {isBuiltinVisible('pos') && (
                      <td className="p-1">
                        <select
                          value={entry.pos}
                          onChange={(e) => handleUpdateEntry(entry.id, { pos: e.target.value })}
                          aria-label={`Classe gramatical de ${entry.word || 'palavra'}`}
                          className="w-full px-1.5 py-1 rounded bg-transparent focus:bg-[var(--cg-surface)] border border-transparent focus:border-[var(--cg-accent)] text-[var(--cg-ink)] focus:outline-none"
                        >
                          {POS_OPTIONS.map((p) => (
                            <option key={p} value={p} className="bg-[#161B22]">
                              {p}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}
                    {isBuiltinVisible('root') && (
                      <td className="p-1">
                        <input
                          type="text"
                          value={entry.root}
                          onChange={(e) => handleUpdateEntry(entry.id, { root: e.target.value })}
                          placeholder="raiz..."
                          className="w-full px-2 py-1 rounded bg-transparent focus:bg-[var(--cg-surface)] border border-transparent focus:border-[var(--cg-accent)] text-[var(--cg-ink)] focus:outline-none"
                        />
                      </td>
                    )}
                    {isBuiltinVisible('translation') && (
                      <td className="p-1">
                        <input
                          type="text"
                          value={entry.translation}
                          onChange={(e) => handleUpdateEntry(entry.id, { translation: e.target.value })}
                          placeholder="significado..."
                          className="w-full px-2 py-1 rounded bg-transparent focus:bg-[var(--cg-surface)] border border-transparent focus:border-[var(--cg-accent)] text-[var(--cg-ink)] focus:outline-none"
                        />
                      </td>
                    )}
                    {isBuiltinVisible('example') && (
                      <td className="p-1">
                        <input
                          type="text"
                          value={entry.example}
                          onChange={(e) => handleUpdateEntry(entry.id, { example: e.target.value })}
                          placeholder="frase exemplo..."
                          className="w-full px-2 py-1 rounded bg-transparent focus:bg-[var(--cg-surface)] border border-transparent focus:border-[var(--cg-accent)] italic text-[var(--cg-ink)] focus:outline-none"
                        />
                      </td>
                    )}
                    {isBuiltinVisible('notes') && (
                      <td className="p-1">
                        <input
                          type="text"
                          value={entry.notes}
                          onChange={(e) => handleUpdateEntry(entry.id, { notes: e.target.value })}
                          placeholder="notas..."
                          className="w-full px-2 py-1 rounded bg-transparent focus:bg-[var(--cg-surface)] border border-transparent focus:border-[var(--cg-accent)] text-[var(--cg-ink-muted)] focus:text-[var(--cg-ink)] focus:outline-none"
                        />
                      </td>
                    )}
                    {(active.customColumns || []).map((col) => (
                      <td key={col.id} className="p-1">
                        <input
                          type="text"
                          value={entry.customValues?.[col.id] || ''}
                          onChange={(e) => handleUpdateCustomCell(entry.id, col.id, e.target.value)}
                          placeholder="..."
                          className="w-full px-2 py-1 rounded bg-transparent focus:bg-[var(--cg-surface)] border border-transparent focus:border-[var(--cg-accent)] text-[var(--cg-ink)] focus:outline-none"
                        />
                      </td>
                    ))}
                    <td className="p-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        aria-label={`Remover ${entry.word || 'palavra'}`}
                        className="opacity-40 group-hover:opacity-100 p-1 rounded text-[var(--cg-ink-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredEntries.length === 0 && (
                  <tr>
                    <td
                      colSpan={
                        1 +
                        BUILTIN_COLUMNS.filter((c) => isBuiltinVisible(c.id)).length +
                        (active.customColumns?.length || 0)
                      }
                      className="py-10 text-center text-xs text-[var(--cg-ink-muted)]"
                    >
                      <button
                        type="button"
                        onClick={() => handleAddEntry()}
                        className="px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white text-xs font-medium"
                      >
                        + Adicionar primeira palavra
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          )}

          {/* Slide-over Columns Customizer Drawer */}
          {columnsDrawerOpen && (
            <aside className="w-72 shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-surface)] p-3 overflow-y-auto space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--cg-ink)]">Colunas Extras</span>
                <button
                  type="button"
                  onClick={() => setColumnsDrawerOpen(false)}
                  aria-label="Fechar painel de colunas"
                  className="p-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newColLabel}
                  onChange={(e) => setNewColLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddColumn();
                  }}
                  placeholder="Ex.: Gênero, Dialeto..."
                  className="flex-1 min-w-0 px-2 py-1 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                />
                <button
                  type="button"
                  onClick={handleAddColumn}
                  className="px-2.5 py-1 rounded-md bg-[var(--cg-accent)] text-white text-xs font-medium shrink-0"
                >
                  +
                </button>
              </div>
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--cg-ink-muted)]">Colunas Padrão</span>
                {BUILTIN_COLUMNS.map((col) => {
                  const visible = isBuiltinVisible(col.id);
                  return (
                    <div
                      key={col.id}
                      className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)]"
                    >
                      <span
                        className={`text-xs truncate ${
                          visible ? 'text-[var(--cg-ink)]' : 'text-[var(--cg-ink-muted)] line-through opacity-60'
                        }`}
                      >
                        {col.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleBuiltinColumn(col.id)}
                        aria-label={visible ? `Remover coluna ${col.label}` : `Restaurar coluna ${col.label}`}
                        className={`text-[11px] px-1.5 py-0.5 rounded transition-colors ${
                          visible
                            ? 'text-rose-400 hover:text-rose-300 hover:bg-rose-500/10'
                            : 'text-[var(--cg-accent)] hover:bg-[var(--cg-accent)]/10'
                        }`}
                      >
                        {visible ? 'Remover' : 'Restaurar'}
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--cg-ink-muted)]">Colunas Extras</span>
                {(active.customColumns || []).map((col, idx) => (
                  <div
                    key={col.id}
                    className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)]"
                  >
                    <input
                      type="text"
                      value={col.label}
                      onChange={(e) =>
                        updateActive((cur) => ({
                          ...cur,
                          customColumns: (cur.customColumns || []).map((c) =>
                            c.id === col.id ? { ...c, label: e.target.value } : c
                          ),
                        }))
                      }
                      className="flex-1 min-w-0 text-xs bg-transparent text-[var(--cg-ink)] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveColumn(idx, -1)}
                      aria-label="Mover coluna à esquerda"
                      className="p-0.5 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] disabled:opacity-30"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === (active.customColumns?.length || 0) - 1}
                      onClick={() => handleMoveColumn(idx, 1)}
                      aria-label="Mover coluna à direita"
                      className="p-0.5 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] disabled:opacity-30"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveColumn(col.id)}
                      aria-label={`Remover coluna ${col.label}`}
                      className="p-0.5 text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-[var(--cg-border)]">
                <button
                  type="button"
                  onClick={() => {
                    setImportMode('md');
                    importFileRef.current?.click();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-md border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-[var(--cg-accent)] text-xs text-[var(--cg-ink)]"
                >
                  Importar Tabela Markdown (.md)
                </button>
              </div>
            </aside>
          )}

          {/* Slide-over Roots & Affixes Generator Drawer */}
          {affixDrawerOpen && (
            <aside className="w-80 shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-surface)] p-3 overflow-y-auto space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--cg-ink)] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
                  Raízes & Afixos
                </span>
                <button
                  type="button"
                  onClick={() => setAffixDrawerOpen(false)}
                  aria-label="Fechar gerador de afixos"
                  className="p-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Combiner */}
              <div className="p-2.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] space-y-2">
                <div className="text-[11px] font-semibold text-[var(--cg-ink-muted)]">
                  Combinador Morfológico
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    aria-label="Prefixo"
                    value={genPrefixId}
                    onChange={(e) => setGenPrefixId(e.target.value)}
                    className="px-1.5 py-1 text-[11px] rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  >
                    <option value="">Prefixo</option>
                    {prefixes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.form}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Raiz"
                    value={genRootId}
                    onChange={(e) => setGenRootId(e.target.value)}
                    className="px-1.5 py-1 text-[11px] rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  >
                    <option value="">Raiz*</option>
                    {roots.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.form}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Sufixo"
                    value={genSuffixId}
                    onChange={(e) => setGenSuffixId(e.target.value)}
                    className="px-1.5 py-1 text-[11px] rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  >
                    <option value="">Sufixo</option>
                    {suffixes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.form}
                      </option>
                    ))}
                  </select>
                </div>

                {previewCombined && (
                  <div className="p-2 rounded bg-[var(--cg-surface)] border border-[var(--cg-accent)]/30 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[var(--cg-ink)]">
                        {previewCombined.word}
                      </span>
                      {previewCombined.ipa && (
                        <span className="text-[11px] font-mono text-[var(--cg-ink-muted)]">
                          {previewCombined.ipa}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[var(--cg-ink-muted)]">
                      {previewCombined.etymology}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <select
                        value={genPos}
                        onChange={(e) => setGenPos(e.target.value)}
                        className="px-1.5 py-1 text-[11px] rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      >
                        {POS_OPTIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={genTranslation}
                        onChange={(e) => setGenTranslation(e.target.value)}
                        placeholder={previewCombined.autoMeaning || 'Tradução...'}
                        className="px-1.5 py-1 text-[11px] rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleAddEntry({
                          word: previewCombined.word,
                          ipa: previewCombined.ipa,
                          pos: genPos,
                          root: previewCombined.etymology,
                          translation: genTranslation.trim() || previewCombined.autoMeaning,
                        });
                        setGenTranslation('');
                        onNotify?.(`"${previewCombined.word}" inserida na tabela.`);
                      }}
                      className="w-full py-1 rounded bg-[var(--cg-accent)] text-white text-[11px] font-medium"
                    >
                      Inserir na Tabela
                    </button>
                  </div>
                )}
              </div>

              {/* Add Morpheme */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-[var(--cg-ink-muted)]">
                  Cadastrar Morfema
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['prefix', 'root', 'suffix'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setNewAffixKind(k)}
                      className={`py-1 rounded text-[10px] font-medium border ${
                        newAffixKind === k
                          ? 'bg-[var(--cg-accent)] text-white border-[var(--cg-accent)]'
                          : 'bg-[var(--cg-bg)] border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                      }`}
                    >
                      {k === 'prefix' ? 'Prefixo' : k === 'root' ? 'Raiz' : 'Sufixo'}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={newAffixForm}
                    onChange={(e) => setNewAffixForm(e.target.value)}
                    placeholder="Forma (ex: vel-)"
                    className="px-2 py-1 text-xs rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  />
                  <input
                    type="text"
                    value={newAffixIpa}
                    onChange={(e) => setNewAffixIpa(e.target.value)}
                    placeholder="IPA (ex: vel)"
                    className="px-2 py-1 text-xs font-mono rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  />
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newAffixMeaning}
                    onChange={(e) => setNewAffixMeaning(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddAffix();
                    }}
                    placeholder="Significado..."
                    className="flex-1 min-w-0 px-2 py-1 text-xs rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddAffix}
                    className="px-2.5 py-1 rounded bg-[var(--cg-accent)] text-white text-xs font-medium shrink-0"
                  >
                    Salvar
                  </button>
                </div>
              </div>

              {/* Saved Affixes List */}
              <div className="space-y-1">
                {(active.affixes || []).map((af) => (
                  <div
                    key={af.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px]"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-mono text-[9px] uppercase text-[var(--cg-accent-text)] mr-1.5">
                        {af.kind === 'prefix' ? 'PRE' : af.kind === 'root' ? 'RAIZ' : 'SUF'}
                      </span>
                      <span className="font-semibold text-[var(--cg-ink)]">{af.form}</span>
                      {af.meaning && (
                        <span className="text-[var(--cg-ink-muted)] ml-1.5">— {af.meaning}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateActive((cur) => ({
                          ...cur,
                          affixes: (cur.affixes || []).filter((x) => x.id !== af.id),
                        }))
                      }
                      aria-label={`Remover afixo ${af.form}`}
                      className="text-[var(--cg-ink-muted)] hover:text-rose-400 shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
