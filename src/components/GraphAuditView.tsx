import { useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Link2,
  Plus,
  Search,
  Tag,
  Trash2,
} from 'lucide-react';
import type {
  ArtModuleId,
  CrossModuleLink,
  EntityType,
  GalleryMediaItem,
  LibraryBook,
  MoodBoard,
  MusicAlbum,
  SfxAudioItem,
  StudioProject,
  VaultDatabase,
  VaultNote,
} from '../types/vault';
import { ENTITY_TYPE_LABELS } from '../types/vault';
import {
  auditVault,
  computeGlobalGraph,
  normalizeText,
} from '../utils/vaultLogic';
import { generateId } from '../utils/vaultLogic';

interface GraphAuditViewProps {
  vault: VaultDatabase;
  universeId: string;
  universeName: string;
  notes: VaultNote[];
  onSelectNote: (noteId: string) => void;
  onCreateLinkedNote: (title: string) => string;
  onRenameSupertag: (oldTag: string, newTag: string) => void;
  onImportNote: (note: VaultNote) => void;
  onImportVaultJson: (db: VaultDatabase) => void;
  onClearVault: () => void;
  onNotify: (msg: string) => void;
  // Cross-module graph integrations
  galleryItems?: GalleryMediaItem[];
  moodboards?: MoodBoard[];
  books?: LibraryBook[];
  albums?: MusicAlbum[];
  sfxItems?: SfxAudioItem[];
  studioProjects?: StudioProject[];
  crossLinks?: CrossModuleLink[];
  onAddCrossLink?: (link: CrossModuleLink) => void;
  onRemoveCrossLink?: (linkId: string) => void;
  onJumpToModuleItem?: (mod: ArtModuleId) => void;
}

const NODE_COLORS: Record<EntityType, string> = {
  mundo: '#3B82F6',
  personagem: '#14B8A6',
  historia: '#D97706',
  lugar: '#6366F1',
  faccao: '#E11D48',
  artefato: '#8B5CF6',
  diario: '#64748B',
  nota: '#94A3B8',
};

const MODULE_COLORS: Record<ArtModuleId, string> = {
  visual: '#3B82F6',
  literario: '#10B981',
  musico: '#EC4899',
  cinematico: '#8B5CF6',
  casual: '#F59E0B',
  pontual: '#06B6D4',
};

const MODULE_LABELS: Record<ArtModuleId, string> = {
  visual: 'Visual',
  literario: 'Literário',
  musico: 'Músico',
  cinematico: 'Cinemático',
  casual: 'Casual',
  pontual: 'Pontual',
};

export function GraphAuditView({
  notes,
  onSelectNote,
  onCreateLinkedNote,
  onRenameSupertag,
  onNotify,
  galleryItems = [],
  moodboards = [],
  books = [],
  albums = [],
  sfxItems = [],
  studioProjects = [],
  crossLinks = [],
  onAddCrossLink,
  onRemoveCrossLink,
  onJumpToModuleItem,
}: GraphAuditViewProps) {
  const [tab, setTab] = useState<'grafo' | 'auditoria' | 'conexoes'>('grafo');
  const [typeFilter, setTypeFilter] = useState<EntityType | 'todos'>('todos');
  const [showOrphans, setShowOrphans] = useState(true);
  const [includeCrossModules, setIncludeCrossModules] = useState(true);
  const [graphQuery, setGraphQuery] = useState('');
  const [customPos, setCustomPos] = useState<Record<string, { x: number; y: number }>>({});
  const [dragNodeId, setDragNodeId] = useState<string | null>(null);
  const [editingTag, setEditingTag] = useState<{ oldTag: string; draft: string } | null>(null);

  // Cross-module link builder
  const [fromKey, setFromKey] = useState('');
  const [toKey, setToKey] = useState('');
  const [relationLabel, setRelationLabel] = useState('inspira');

  const svgRef = useRef<SVGSVGElement>(null);

  const audit = useMemo(() => auditVault(notes), [notes]);
  const globalGraph = useMemo(() => computeGlobalGraph(notes), [notes]);

  const allCrossModuleItems = useMemo(() => {
    const list: Array<{ key: string; module: ArtModuleId; id: string; label: string }> = [];
    notes.forEach((n) =>
      list.push({ key: `literario:${n.id}`, module: 'literario', id: n.id, label: `[Nota] ${n.title}` })
    );
    books.forEach((b) =>
      list.push({ key: `literario:book_${b.id}`, module: 'literario', id: b.id, label: `[Livro] ${b.title}` })
    );
    galleryItems.forEach((g) =>
      list.push({ key: `visual:${g.id}`, module: 'visual', id: g.id, label: `[Galeria] ${g.name}` })
    );
    moodboards.forEach((m) =>
      list.push({ key: `visual:mb_${m.id}`, module: 'visual', id: m.id, label: `[MoodBoard] ${m.name}` })
    );
    albums.forEach((a) =>
      list.push({ key: `musico:${a.id}`, module: 'musico', id: a.id, label: `[Vinil] ${a.title}` })
    );
    sfxItems.forEach((s) =>
      list.push({ key: `musico:sfx_${s.id}`, module: 'musico', id: s.id, label: `[SFX] ${s.name}` })
    );
    studioProjects.forEach((p) =>
      list.push({ key: `cinematico:${p.id}`, module: 'cinematico', id: p.id, label: `[Vídeo] ${p.name}` })
    );
    return list;
  }, [notes, books, galleryItems, moodboards, albums, sfxItems, studioProjects]);

  const combinedNodes = useMemo(() => {
    const orphanSet = new Set(globalGraph.orphanIds);
    const noteNodes = globalGraph.nodes
      .filter((n) => {
        if (typeFilter !== 'todos' && n.type !== typeFilter) return false;
        if (!showOrphans && orphanSet.has(n.id)) return false;
        return true;
      })
      .map((n) => ({
        id: n.id,
        title: n.title,
        degree: n.degree,
        color: NODE_COLORS[n.type],
        module: 'literario' as ArtModuleId,
        isNote: true,
      }));

    if (!includeCrossModules || typeFilter !== 'todos') return noteNodes;

    const extras = allCrossModuleItems
      .filter((it) => !it.key.startsWith('literario:') || it.id.startsWith('book_') || books.some((b) => b.id === it.id))
      .filter((it) => !notes.some((n) => n.id === it.id))
      .map((it) => {
        const degree = crossLinks.filter(
          (cl) => cl.fromId === it.id || cl.toId === it.id
        ).length;
        return {
          id: it.id,
          title: it.label,
          degree,
          color: MODULE_COLORS[it.module],
          module: it.module,
          isNote: false,
        };
      })
      .filter((n) => showOrphans || n.degree > 0);

    return [...noteNodes, ...extras.slice(0, 32)];
  }, [
    globalGraph,
    typeFilter,
    showOrphans,
    includeCrossModules,
    allCrossModuleItems,
    crossLinks,
    notes,
    books,
  ]);

  const visibleIdSet = useMemo(() => new Set(combinedNodes.map((n) => n.id)), [combinedNodes]);

  const visibleEdges = useMemo(() => {
    const base = globalGraph.edges
      .filter((e) => visibleIdSet.has(e.source) && visibleIdSet.has(e.target))
      .map((e) => ({ source: e.source, target: e.target, dashed: false }));
    if (!includeCrossModules) return base;
    const cross = crossLinks
      .filter((cl) => visibleIdSet.has(cl.fromId) && visibleIdSet.has(cl.toId))
      .map((cl) => ({ source: cl.fromId, target: cl.toId, dashed: true }));
    return [...base, ...cross];
  }, [globalGraph.edges, visibleIdSet, includeCrossModules, crossLinks]);

  const nodePositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const cx = 480;
    const cy = 270;
    const sorted = combinedNodes.slice().sort((a, b) => b.degree - a.degree);
    sorted.forEach((n, idx) => {
      if (customPos[n.id]) {
        map.set(n.id, customPos[n.id]);
        return;
      }
      if (idx === 0 && n.degree > 0) {
        map.set(n.id, { x: cx, y: cy });
        return;
      }
      const ring = n.degree >= 4 ? 1 : n.degree >= 1 ? 2 : 3;
      const rx = ring === 1 ? 155 : ring === 2 ? 290 : 410;
      const ry = ring === 1 ? 105 : ring === 2 ? 190 : 230;
      const angle = (idx * 2.39996) % (Math.PI * 2);
      map.set(n.id, {
        x: Math.round(cx + Math.cos(angle) * rx),
        y: Math.round(cy + Math.sin(angle) * ry),
      });
    });
    return map;
  }, [combinedNodes, customPos]);

  const handleSvgMouseMove = (e: MouseEvent<SVGSVGElement>) => {
    if (!dragNodeId || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.max(40, Math.min(920, ((e.clientX - rect.left) / rect.width) * 960));
    const y = Math.max(30, Math.min(510, ((e.clientY - rect.top) / rect.height) * 540));
    setCustomPos((prev) => ({ ...prev, [dragNodeId]: { x, y } }));
  };

  const normQ = normalizeText(graphQuery);

  const summaryParts = [
    `${audit.totalNotes} ${audit.totalNotes === 1 ? 'nota' : 'notas'}`,
    `${audit.totalLinks + crossLinks.length} ligações`,
  ];
  if (audit.brokenLinks.length > 0) {
    summaryParts.push(`${audit.brokenLinks.length} pendentes`);
  }

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--cg-bg)]">
      {/* Header + Segmented Tabs */}
      <div className="px-6 py-4 border-b border-[var(--cg-border)] bg-[var(--cg-sidebar)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h1 className="text-xl font-semibold text-[var(--cg-ink)]">Grafo Intermodular</h1>
          <p className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
            {summaryParts.join(' · ')}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Seções do grafo"
          className="flex items-center gap-0.5 p-0.5 bg-[var(--cg-bg)] border border-[var(--cg-border)] rounded-lg"
        >
          {(
            [
              { id: 'grafo', label: 'Grafo' },
              { id: 'conexoes', label: `Conexões entre Módulos (${crossLinks.length})` },
              {
                id: 'auditoria',
                label:
                  audit.brokenLinks.length > 0
                    ? `Links e tags (${audit.brokenLinks.length})`
                    : 'Links e tags',
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink)]'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-6">
        {tab === 'grafo' && (
          <div className="max-w-[1160px] mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={typeFilter}
                  aria-label="Filtrar nós por tipo"
                  onChange={(e) => setTypeFilter(e.target.value as EntityType | 'todos')}
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                >
                  <option value="todos">Todos os tipos</option>
                  {(Object.keys(ENTITY_TYPE_LABELS) as EntityType[]).map((t) => (
                    <option key={t} value={t}>
                      {ENTITY_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-1.5 text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer px-2">
                  <input
                    type="checkbox"
                    checked={showOrphans}
                    onChange={(e) => setShowOrphans(e.target.checked)}
                    className="accent-[var(--cg-accent)]"
                  />
                  <span>Incluir isolados</span>
                </label>

                <label className="inline-flex items-center gap-1.5 text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer px-2">
                  <input
                    type="checkbox"
                    checked={includeCrossModules}
                    onChange={(e) => setIncludeCrossModules(e.target.checked)}
                    className="accent-[var(--cg-accent)]"
                  />
                  <span>Outros módulos (Visual, Músico, Vídeo)</span>
                </label>

                {Object.keys(customPos).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCustomPos({})}
                    className="text-xs text-[var(--cg-accent-text)] hover:underline"
                  >
                    Reorganizar nós
                  </button>
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--cg-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={graphQuery}
                  onChange={(e) => setGraphQuery(e.target.value)}
                  placeholder="Destacar nó..."
                  aria-label="Destacar nó no grafo"
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] placeholder:text-[var(--cg-ink-muted)] w-48 focus:outline-none focus:border-[var(--cg-accent)]"
                />
              </div>
            </div>

            <div className="bg-[var(--cg-sidebar)] border border-[var(--cg-border)] rounded-xl overflow-hidden">
              {combinedNodes.length === 0 ? (
                <div className="h-[420px] flex items-center justify-center text-sm text-[var(--cg-ink-muted)] px-6 text-center">
                  Nenhum item para exibir com os filtros atuais.
                </div>
              ) : (
                <svg
                  ref={svgRef}
                  viewBox="0 0 960 540"
                  onMouseMove={handleSvgMouseMove}
                  onMouseUp={() => setDragNodeId(null)}
                  onMouseLeave={() => setDragNodeId(null)}
                  className="w-full h-[500px] block select-none"
                  role="img"
                  aria-label={`Grafo global com ${combinedNodes.length} nós e ${visibleEdges.length} ligações`}
                >
                  {visibleEdges.map((e, i) => {
                    const s = nodePositions.get(e.source);
                    const t = nodePositions.get(e.target);
                    if (!s || !t) return null;
                    return (
                      <line
                        key={`${e.source}-${e.target}-${i}`}
                        x1={s.x}
                        y1={s.y}
                        x2={t.x}
                        y2={t.y}
                        stroke={e.dashed ? '#EC4899' : 'var(--cg-border)'}
                        strokeWidth={e.dashed ? '1.8' : '1.4'}
                        strokeDasharray={e.dashed ? '5 4' : undefined}
                      />
                    );
                  })}

                  {combinedNodes.map((node) => {
                    const pos = nodePositions.get(node.id);
                    if (!pos) return null;
                    const r = Math.min(13, 5.5 + node.degree * 1.15);
                    const matches = !normQ || normalizeText(node.title).includes(normQ);
                    return (
                      <g
                        key={node.id}
                        opacity={matches ? 1 : 0.2}
                        className="cursor-pointer group"
                        onMouseDown={() => setDragNodeId(node.id)}
                        onDoubleClick={() => {
                          if (node.isNote) onSelectNote(node.id);
                          else onJumpToModuleItem?.(node.module);
                        }}
                      >
                        <circle cx={pos.x} cy={pos.y} r={r + 5} fill="transparent" />
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={r}
                          fill={node.color}
                          stroke="var(--cg-bg)"
                          strokeWidth="1.5"
                        />
                        <text
                          x={pos.x}
                          y={pos.y + r + 14}
                          textAnchor="middle"
                          className="text-[11px] fill-[var(--cg-ink)] group-hover:fill-[var(--cg-accent-text)]"
                        >
                          {node.title.length > 22 ? `${node.title.slice(0, 21)}…` : node.title}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}
              <div className="px-4 py-2.5 border-t border-[var(--cg-border)] flex flex-wrap items-center justify-between gap-3 text-[11px] text-[var(--cg-ink-muted)]">
                <div className="flex flex-wrap items-center gap-3">
                  {(['mundo', 'personagem', 'historia', 'lugar'] as EntityType[]).map((t) => (
                    <span key={t} className="inline-flex items-center gap-1.5">
                      <span style={{ backgroundColor: NODE_COLORS[t] }} className="w-2.5 h-2.5 rounded-full" />
                      {ENTITY_TYPE_LABELS[t]}
                    </span>
                  ))}
                  {(['visual', 'musico', 'cinematico'] as ArtModuleId[]).map((m) => (
                    <span key={m} className="inline-flex items-center gap-1.5">
                      <span style={{ backgroundColor: MODULE_COLORS[m] }} className="w-2.5 h-2.5 rounded-full" />
                      {MODULE_LABELS[m]}
                    </span>
                  ))}
                </div>
                <span>Arraste para mover · clique duplo para abrir</span>
              </div>
            </div>
          </div>
        )}

        {tab === 'conexoes' && (
          <div className="max-w-4xl mx-auto space-y-5">
            <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#EC4899]" />
                <h2 className="text-base font-semibold text-[var(--cg-ink)]">
                  Interligar arquivos entre módulos
                </h2>
              </div>
              <p className="text-xs text-[var(--cg-ink-muted)]">
                Conecte uma nota literária a uma imagem da Galeria, um MoodBoard, uma música do Músico ou um projeto de Vídeo — tudo aparece no grafo global.
              </p>

              <div className="grid sm:grid-cols-3 gap-2.5">
                <select
                  value={fromKey}
                  onChange={(e) => setFromKey(e.target.value)}
                  aria-label="Item de origem"
                  className="px-2.5 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                >
                  <option value="">Selecionar origem...</option>
                  {allCrossModuleItems.map((it) => (
                    <option key={it.key} value={it.key}>
                      {it.label}
                    </option>
                  ))}
                </select>
                <select
                  value={toKey}
                  onChange={(e) => setToKey(e.target.value)}
                  aria-label="Item de destino"
                  className="px-2.5 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                >
                  <option value="">Selecionar destino...</option>
                  {allCrossModuleItems.map((it) => (
                    <option key={it.key} value={it.key}>
                      {it.label}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={relationLabel}
                    onChange={(e) => setRelationLabel(e.target.value)}
                    placeholder="Relação (ex: trilha de)"
                    className="flex-1 min-w-0 px-2.5 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const a = allCrossModuleItems.find((i) => i.key === fromKey);
                      const b = allCrossModuleItems.find((i) => i.key === toKey);
                      if (!a || !b || a.id === b.id) {
                        onNotify('Escolha dois itens diferentes para interligar.');
                        return;
                      }
                      onAddCrossLink?.({
                        id: generateId('cl'),
                        fromModule: a.module,
                        fromId: a.id,
                        fromLabel: a.label,
                        toModule: b.module,
                        toId: b.id,
                        toLabel: b.label,
                        relation: relationLabel.trim() || 'conectado',
                        createdAt: new Date().toISOString(),
                      });
                      onNotify('Ligação intermodular criada!');
                    }}
                    className="px-3 py-2 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white shrink-0"
                  >
                    Conectar
                  </button>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-[var(--cg-ink)]">
                Ligações ativas ({crossLinks.length})
              </h3>
              {crossLinks.length === 0 ? (
                <p className="text-xs text-[var(--cg-ink-muted)]">
                  Nenhuma conexão intermodular criada ainda.
                </p>
              ) : (
                <div className="divide-y divide-[var(--cg-border)]">
                  {crossLinks.map((cl) => (
                    <div key={cl.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0 flex flex-wrap items-center gap-2">
                        <span className="font-medium text-[var(--cg-ink)]">{cl.fromLabel}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--cg-surface-soft)] text-[#F472B6]">
                          {cl.relation || 'ligado a'}
                        </span>
                        <span className="font-medium text-[var(--cg-ink)]">{cl.toLabel}</span>
                      </div>
                      {onRemoveCrossLink && (
                        <button
                          type="button"
                          onClick={() => onRemoveCrossLink(cl.id)}
                          className="p-1 text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                          aria-label="Remover conexão"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'auditoria' && (
          <div className="max-w-[1000px] mx-auto grid md:grid-cols-2 gap-6 items-start">
            <section className="bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[var(--cg-ink)] flex items-center gap-2 tabular-nums">
                  {audit.brokenLinks.length > 0 ? (
                    <AlertTriangle className="w-4 h-4 text-[#FBBF24]" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[#4ADE80]" />
                  )}
                  Links pendentes ({audit.brokenLinks.length})
                </h2>
              </div>
              {audit.brokenLinks.length === 0 ? (
                <p className="text-xs text-[var(--cg-ink-muted)]">
                  Nenhum link quebrado encontrado.
                </p>
              ) : (
                <div className="divide-y divide-[var(--cg-border)]">
                  {audit.brokenLinks.map((bl) => (
                    <div
                      key={`${bl.sourceNoteId}_${bl.targetTitle}`}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#FBBF24] truncate">
                          [[{bl.targetTitle}]]
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectNote(bl.sourceNoteId)}
                          className="text-[11px] text-[var(--cg-ink-muted)] hover:underline truncate block"
                        >
                          citado em {bl.sourceNoteTitle}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const id = onCreateLinkedNote(bl.targetTitle);
                          onNotify(`Nota "${bl.targetTitle}" criada.`);
                          onSelectNote(id);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[var(--cg-accent-text)] border border-[var(--cg-accent)]/40 rounded-md hover:bg-[var(--cg-accent-soft)] shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        Criar nota
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-xl p-5 space-y-3">
              <h2 className="text-base font-semibold text-[var(--cg-ink)] tabular-nums">
                Notas isoladas ({audit.orphanNotes.length})
              </h2>
              {audit.orphanNotes.length === 0 ? (
                <p className="text-xs text-[var(--cg-ink-muted)]">
                  Todas as notas estão conectadas por links.
                </p>
              ) : (
                <div className="divide-y divide-[var(--cg-border)]">
                  {audit.orphanNotes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => onSelectNote(n.id)}
                      className="w-full py-2 flex items-center justify-between text-xs text-[var(--cg-ink)] hover:text-[var(--cg-accent-text)]"
                    >
                      <span className="truncate font-medium">{n.title}</span>
                      <span className="inline-flex items-center gap-1 text-[var(--cg-ink-muted)] shrink-0">
                        {ENTITY_TYPE_LABELS[n.type]}
                        <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="md:col-span-2 bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-[var(--cg-accent-text)]" />
                <h2 className="text-base font-semibold text-[var(--cg-ink)] tabular-nums">
                  Tags ({audit.supertagCounts.length})
                </h2>
              </div>
              {audit.supertagCounts.length === 0 ? (
                <p className="text-xs text-[var(--cg-ink-muted)]">
                  Nenhuma tag cadastrada ainda.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                  {audit.supertagCounts.map(({ tag, count }) => (
                    <div
                      key={tag}
                      className="flex items-center justify-between gap-2 px-3 py-2 border border-[var(--cg-border)] rounded-lg text-xs"
                    >
                      {editingTag?.oldTag === tag ? (
                        <div className="flex items-center gap-1.5 flex-1">
                          <input
                            type="text"
                            autoFocus
                            value={editingTag.draft}
                            onChange={(e) =>
                              setEditingTag({ oldTag: tag, draft: e.target.value })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && editingTag.draft.trim()) {
                                onRenameSupertag(tag, editingTag.draft.trim());
                                setEditingTag(null);
                              } else if (e.key === 'Escape') {
                                setEditingTag(null);
                              }
                            }}
                            className="flex-1 min-w-0 px-1.5 py-0.5 bg-[var(--cg-bg)] text-[var(--cg-ink)] border border-[var(--cg-accent)] rounded focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (editingTag.draft.trim()) {
                                onRenameSupertag(tag, editingTag.draft.trim());
                              }
                              setEditingTag(null);
                            }}
                            className="text-[var(--cg-accent-text)] font-medium"
                          >
                            OK
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="font-medium text-[var(--cg-ink)] truncate">
                            {tag}{' '}
                            <span className="font-mono tabular-nums text-[var(--cg-ink-muted)]">
                              ({count})
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingTag({ oldTag: tag, draft: tag })}
                            className="text-[11px] text-[var(--cg-accent-text)] hover:underline shrink-0"
                          >
                            Renomear
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
