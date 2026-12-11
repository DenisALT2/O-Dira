import { CollapsibleInspectorPanel } from '../../components/ui';
import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Copy,
  Download,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  RpgCompendiumCategory,
  RpgCompendiumEntry,
  RpgSystem,
} from '../../types/rpg';
import type { WorldBibleEntry } from '../../types/vault';
import { generateId } from '../../utils/vaultLogic';
import { AccessibleTooltip } from '../../components/ui';
import { playUiSound } from '../../services/uiSoundService';

export interface RpgSystemsViewProps {
  systems: RpgSystem[];
  activeSystemId: string;
  bibleEntries: WorldBibleEntry[];
  onSelectSystem: (id: string) => void;
  onUpdateSystems: (updater: (prev: RpgSystem[]) => RpgSystem[]) => void;
  onNotify: (msg: string) => void;
}

const COMPENDIUM_CATS: Array<{ id: RpgCompendiumCategory; label: string }> = [
  { id: 'regra', label: 'Regra' },
  { id: 'condicao', label: 'Condição' },
  { id: 'item', label: 'Item' },
  { id: 'magia', label: 'Magia / Ritual' },
  { id: 'bestiario', label: 'Bestiário' },
  { id: 'talento', label: 'Talento' },
];

export function RpgSystemsView({
  systems,
  activeSystemId,
  bibleEntries,
  onSelectSystem,
  onUpdateSystems,
  onNotify,
}: RpgSystemsViewProps) {
  const [tab, setTab] = useState<'editor' | 'compendio'>('editor');
  const [compQuery, setCompQuery] = useState('');
  const [compCat, setCompCat] = useState<RpgCompendiumCategory | 'all'>('all');
  const fileRef = useRef<HTMLInputElement>(null);

  const activeSystem = useMemo(
    () => systems.find((s) => s.id === activeSystemId) || systems[0],
    [systems, activeSystemId]
  );

  const updateActive = (updater: (sys: RpgSystem) => RpgSystem) => {
    if (!activeSystem) return;
    onUpdateSystems((prev) =>
      prev.map((s) =>
        s.id === activeSystem.id
          ? { ...updater(s), updatedAt: new Date().toISOString() }
          : s
      )
    );
  };

  const handleDuplicate = () => {
    if (!activeSystem) return;
    playUiSound('success');
    const now = new Date().toISOString();
    const clone: RpgSystem = {
      ...JSON.parse(JSON.stringify(activeSystem)),
      id: generateId('sys'),
      name: `${activeSystem.name} (Cópia)`,
      isBuiltIn: false,
      createdAt: now,
      updatedAt: now,
    };
    onUpdateSystems((prev) => [clone, ...prev]);
    onSelectSystem(clone.id);
    onNotify(`Sistema "${clone.name}" criado!`);
  };

  const handleExportJson = () => {
    if (!activeSystem) return;
    playUiSound('click');
    const blob = new Blob([JSON.stringify(activeSystem, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSystem.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.odira-rpg.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Sistema exportado (.odira-rpg.json)!');
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as Partial<RpgSystem>;
        if (!parsed.name || !Array.isArray(parsed.attributes)) {
          onNotify('Arquivo .odira-rpg.json inválido.');
          return;
        }
        const now = new Date().toISOString();
        const imported: RpgSystem = {
          id: generateId('sys'),
          name: parsed.name,
          tagline: parsed.tagline || 'Sistema importado',
          accentColor: parsed.accentColor || '#EF4444',
          diceDefault: parsed.diceDefault || '1d20',
          attributes: parsed.attributes,
          resources: parsed.resources || [],
          skills: parsed.skills || [],
          compendium: parsed.compendium || [],
          isBuiltIn: false,
          createdAt: now,
          updatedAt: now,
        };
        onUpdateSystems((prev) => [imported, ...prev]);
        onSelectSystem(imported.id);
        playUiSound('success');
        onNotify(`Sistema "${imported.name}" importado com sucesso!`);
      } catch {
        onNotify('Erro ao ler arquivo JSON do sistema.');
      }
    };
    reader.readAsText(file);
  };

  const handleImportFromBible = (entry: WorldBibleEntry) => {
    playUiSound('success');
    const item: RpgCompendiumEntry = {
      id: generateId('cmp'),
      title: entry.title,
      category: 'regra',
      summary: entry.summary || entry.subtitle || 'Importado da Bíblia do Universo',
      details: entry.lore || '',
      tags: [...(entry.tags || []), 'biblia'],
      sourceBibleId: entry.id,
    };
    updateActive((s) => ({ ...s, compendium: [item, ...s.compendium] }));
    onNotify(`"${entry.title}" importado para o Compêndio!`);
  };

  const filteredCompendium = useMemo(() => {
    if (!activeSystem) return [];
    const q = compQuery.trim().toLowerCase();
    return activeSystem.compendium.filter((c) => {
      if (compCat !== 'all' && c.category !== compCat) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.details.toLowerCase().includes(q)
      );
    });
  }, [activeSystem, compQuery, compCat]);

  if (!activeSystem) return null;

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden">
      {/* Systems List Sidebar */}
      <CollapsibleInspectorPanel title="Sistemas RPG" side="left" widthClass="w-64" storageKey="odira_panel_rpg_systems"><div className="p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
            RPGpedia · Sistemas
          </span>
          <div className="flex items-center gap-1">
            <AccessibleTooltip content="Importar sistema (.odira-rpg.json)">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Importar sistema"
                className="p-1.5 rounded-lg hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Duplicar sistema ativo">
              <button
                type="button"
                onClick={handleDuplicate}
                aria-label="Duplicar sistema"
                className="p-1.5 rounded-lg hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.odira-rpg.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportJson(f);
              e.target.value = '';
            }}
          />
        </div>

        <div className="space-y-1.5">
          {systems.map((sys) => {
            const active = sys.id === activeSystem.id;
            return (
              <button
                key={sys.id}
                type="button"
                onClick={() => {
                  playUiSound('click');
                  onSelectSystem(sys.id);
                }}
                className={`w-full text-left p-2.5 rounded-xl border transition ${
                  active
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent)]/15 text-[var(--cg-ink)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-bg)]/50 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">{sys.name}</span>
                  <span className="text-[10px] font-mono opacity-75">{sys.diceDefault}</span>
                </div>
                <div className="text-[10px] opacity-75 truncate mt-0.5">{sys.tagline}</div>
              </button>
            );
          })}
        </div>
      </div></CollapsibleInspectorPanel>

      {/* Main Editor / Compendium */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)]/60 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('editor')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === 'editor'
                  ? 'bg-[var(--cg-accent)] text-black'
                  : 'text-[var(--cg-ink-muted)] hover:bg-white/[0.06]'
              }`}
            >
              Editor de Sistema
            </button>
            <button
              type="button"
              onClick={() => setTab('compendio')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === 'compendio'
                  ? 'bg-[var(--cg-accent)] text-black'
                  : 'text-[var(--cg-ink-muted)] hover:bg-white/[0.06]'
              }`}
            >
              Compêndio ({activeSystem.compendium.length})
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <AccessibleTooltip content="Exportar sistema completo (.odira-rpg.json)">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:bg-white/[0.06] text-xs text-[var(--cg-ink)]"
              >
                <Download className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                <span>Baixar .odira-rpg.json</span>
              </button>
            </AccessibleTooltip>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {tab === 'editor' ? (
            <div className="max-w-4xl space-y-5">
              {/* System Identity */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/70">
                <div className="sm:col-span-2">
                  <label className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)]">
                    Nome do Sistema
                  </label>
                  <input
                    type="text"
                    value={activeSystem.name}
                    onChange={(e) => updateActive((s) => ({ ...s, name: e.target.value }))}
                    className="mt-1 w-full px-3 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-sm font-semibold text-[var(--cg-ink)]"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-[var(--cg-ink-muted)]">
                    Dado Padrão
                  </label>
                  <input
                    type="text"
                    value={activeSystem.diceDefault}
                    onChange={(e) => updateActive((s) => ({ ...s, diceDefault: e.target.value }))}
                    className="mt-1 w-full px-3 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-sm font-mono text-[var(--cg-ink)]"
                  />
                </div>
              </div>

              {/* Attributes */}
              <section className="p-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/70 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink)]">
                    Atributos Base
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateActive((s) => ({
                        ...s,
                        attributes: [
                          ...s.attributes,
                          {
                            id: generateId('attr'),
                            name: 'Novo Atributo',
                            abbr: 'ATR',
                            defaultValue: 10,
                            modifierFormula: 'floor((val - 10) / 2)',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--cg-accent)]/20 text-[var(--cg-accent)] text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Atributo
                  </button>
                </div>

                <div className="space-y-2">
                  {activeSystem.attributes.map((attr) => (
                    <div
                      key={attr.id}
                      className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-[var(--cg-bg)]/70 border border-[var(--cg-border)]"
                    >
                      <input
                        type="text"
                        value={attr.name}
                        onChange={(e) =>
                          updateActive((s) => ({
                            ...s,
                            attributes: s.attributes.map((a) =>
                              a.id === attr.id ? { ...a, name: e.target.value } : a
                            ),
                          }))
                        }
                        className="col-span-4 px-2 py-1 rounded bg-transparent border border-[var(--cg-border)] text-xs text-[var(--cg-ink)]"
                        placeholder="Nome"
                      />
                      <input
                        type="text"
                        value={attr.abbr}
                        onChange={(e) =>
                          updateActive((s) => ({
                            ...s,
                            attributes: s.attributes.map((a) =>
                              a.id === attr.id ? { ...a, abbr: e.target.value.toUpperCase() } : a
                            ),
                          }))
                        }
                        className="col-span-2 px-2 py-1 rounded bg-transparent border border-[var(--cg-border)] text-xs font-mono text-[var(--cg-ink)]"
                        placeholder="Sigla"
                      />
                      <input
                        type="text"
                        value={attr.modifierFormula}
                        onChange={(e) =>
                          updateActive((s) => ({
                            ...s,
                            attributes: s.attributes.map((a) =>
                              a.id === attr.id ? { ...a, modifierFormula: e.target.value } : a
                            ),
                          }))
                        }
                        className="col-span-5 px-2 py-1 rounded bg-transparent border border-[var(--cg-border)] text-xs font-mono text-[var(--cg-ink-muted)]"
                        placeholder="floor((val - 10) / 2)"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateActive((s) => ({
                            ...s,
                            attributes: s.attributes.filter((a) => a.id !== attr.id),
                          }))
                        }
                        aria-label="Remover atributo"
                        className="col-span-1 flex justify-center text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Dynamic Resource Bars */}
              <section className="p-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/70 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink)]">
                    Barras de Recursos Dinâmicas
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateActive((s) => ({
                        ...s,
                        resources: [
                          ...s.resources,
                          {
                            id: generateId('res'),
                            name: 'Recurso',
                            abbr: 'REC',
                            color: '#10B981',
                            defaultMax: 10,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--cg-accent)]/20 text-[var(--cg-accent)] text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Recurso
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeSystem.resources.map((res) => (
                    <div
                      key={res.id}
                      className="flex items-center gap-2 p-2 rounded-xl bg-[var(--cg-bg)]/70 border border-[var(--cg-border)]"
                    >
                      <input
                        type="color"
                        value={res.color}
                        onChange={(e) =>
                          updateActive((s) => ({
                            ...s,
                            resources: s.resources.map((r) =>
                              r.id === res.id ? { ...r, color: e.target.value } : r
                            ),
                          }))
                        }
                        className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                      />
                      <input
                        type="text"
                        value={res.name}
                        onChange={(e) =>
                          updateActive((s) => ({
                            ...s,
                            resources: s.resources.map((r) =>
                              r.id === res.id ? { ...r, name: e.target.value } : r
                            ),
                          }))
                        }
                        className="flex-1 px-2 py-1 rounded bg-transparent border border-[var(--cg-border)] text-xs text-[var(--cg-ink)]"
                      />
                      <input
                        type="number"
                        value={res.defaultMax}
                        onChange={(e) =>
                          updateActive((s) => ({
                            ...s,
                            resources: s.resources.map((r) =>
                              r.id === res.id ? { ...r, defaultMax: Number(e.target.value) || 1 } : r
                            ),
                          }))
                        }
                        className="w-16 px-2 py-1 rounded bg-transparent border border-[var(--cg-border)] text-xs font-mono text-[var(--cg-ink)]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateActive((s) => ({
                            ...s,
                            resources: s.resources.filter((r) => r.id !== res.id),
                          }))
                        }
                        aria-label="Remover recurso"
                        className="text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Skills & Roll Macros */}
              <section className="p-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/70 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cg-ink)]">
                    Perícias & Macros de Rolagem
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateActive((s) => ({
                        ...s,
                        skills: [
                          ...s.skills,
                          {
                            id: generateId('skl'),
                            name: 'Nova Perícia',
                            attributeId: s.attributes[0]?.id || 'for',
                            formula: `${s.diceDefault} + @${s.attributes[0]?.id || 'for'} + @bonus`,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--cg-accent)]/20 text-[var(--cg-accent)] text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Perícia
                  </button>
                </div>

                <div className="space-y-2">
                  {activeSystem.skills.map((sk) => (
                    <div
                      key={sk.id}
                      className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-[var(--cg-bg)]/70 border border-[var(--cg-border)]"
                    >
                      <input
                        type="text"
                        value={sk.name}
                        onChange={(e) =>
                          updateActive((s) => ({
                            ...s,
                            skills: s.skills.map((k) =>
                              k.id === sk.id ? { ...k, name: e.target.value } : k
                            ),
                          }))
                        }
                        className="col-span-5 px-2 py-1 rounded bg-transparent border border-[var(--cg-border)] text-xs text-[var(--cg-ink)]"
                      />
                      <input
                        type="text"
                        value={sk.formula}
                        onChange={(e) =>
                          updateActive((s) => ({
                            ...s,
                            skills: s.skills.map((k) =>
                              k.id === sk.id ? { ...k, formula: e.target.value } : k
                            ),
                          }))
                        }
                        className="col-span-6 px-2 py-1 rounded bg-transparent border border-[var(--cg-border)] text-xs font-mono text-[var(--cg-ink-muted)]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateActive((s) => ({
                            ...s,
                            skills: s.skills.filter((k) => k.id !== sk.id),
                          }))
                        }
                        aria-label="Remover perícia"
                        className="col-span-1 flex justify-center text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : (
            <div className="max-w-4xl space-y-4">
              {/* Compendium Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-[var(--cg-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={compQuery}
                    onChange={(e) => setCompQuery(e.target.value)}
                    placeholder="Pesquisar regras, condições, itens, magias ou bestiário..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink)]"
                  />
                </div>
                <select
                  value={compCat}
                  onChange={(e) => setCompCat(e.target.value as RpgCompendiumCategory | 'all')}
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink)]"
                >
                  <option value="all">Todas Categorias</option>
                  {COMPENDIUM_CATS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    updateActive((s) => ({
                      ...s,
                      compendium: [
                        {
                          id: generateId('cmp'),
                          title: 'Nova Entrada',
                          category: 'regra',
                          summary: 'Resumo rápido...',
                          details: '',
                          tags: [],
                        },
                        ...s.compendium,
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] text-black text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Entrada
                </button>
              </div>

              {/* Import from World Bible */}
              {bibleEntries.length > 0 && (
                <div className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/60 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-amber-300 flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" /> Importar da Bíblia do Universo:
                  </span>
                  {bibleEntries.slice(0, 6).map((be) => (
                    <button
                      key={be.id}
                      type="button"
                      onClick={() => handleImportFromBible(be)}
                      className="px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-[11px] text-amber-200 transition"
                    >
                      + {be.title}
                    </button>
                  ))}
                </div>
              )}

              {/* Compendium Cards */}
              {filteredCompendium.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--cg-ink-muted)] flex flex-col items-center gap-2">
                  <Sparkles className="w-5 h-5 opacity-50" />
                  <span>Nenhuma entrada no compêndio.</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredCompendium.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/75 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={entry.title}
                          onChange={(e) =>
                            updateActive((s) => ({
                              ...s,
                              compendium: s.compendium.map((c) =>
                                c.id === entry.id ? { ...c, title: e.target.value } : c
                              ),
                            }))
                          }
                          className="flex-1 bg-transparent text-xs font-bold text-[var(--cg-ink)] focus:outline-none"
                        />
                        <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-white/[0.08] text-[var(--cg-accent)]">
                          {entry.category}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateActive((s) => ({
                              ...s,
                              compendium: s.compendium.filter((c) => c.id !== entry.id),
                            }))
                          }
                          aria-label="Excluir entrada"
                          className="text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        value={entry.summary}
                        onChange={(e) =>
                          updateActive((s) => ({
                            ...s,
                            compendium: s.compendium.map((c) =>
                              c.id === entry.id ? { ...c, summary: e.target.value } : c
                            ),
                          }))
                        }
                        rows={2}
                        className="w-full bg-[var(--cg-bg)]/60 border border-[var(--cg-border)] rounded-lg p-2 text-xs text-[var(--cg-ink-muted)] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
