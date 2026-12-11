import { useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  GitFork,
  Link2,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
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
  base: '#F59E0B',
  rpg: '#EF4444',
  visual: '#3B82F6',
  literario: '#10B981',
  musico: '#EC4899',
  cinematico: '#8B5CF6',
  casual: '#F59E0B',
  pontual: '#06B6D4',
};

const MODULE_LABELS: Record<ArtModuleId, string> = {
  base: 'Início',
  rpg: 'RPG',
  visual: 'Visual',
  literario: 'Literário',
  musico: 'Músico',
  cinematico: 'Cinemático',
  casual: 'Casual',
  pontual: 'Pontual',
};

const MODULE_SECTOR_ANGLES: Record<ArtModuleId, number> = {
  base: -Math.PI / 4,
  rpg: Math.PI / 6,
  literario: -Math.PI / 2,
  visual: 0,
  musico: Math.PI / 3,
  cinematico: (2 * Math.PI) / 3,
  casual: Math.PI,
  pontual: (-5 * Math.PI) / 6,
};

interface GraphNodeItem {
  id: string;
  title: string;
  degree: number;
  color: string;
  module: ArtModuleId;
  isNote: boolean;
}

interface GraphEdgeItem {
  source: string;
  target: string;
  dashed: boolean;
}

function computeStabilizedForceLayout(
  nodes: GraphNodeItem[],
  edges: GraphEdgeItem[],
  centerNodeId: string | null,
  customPos: Record<string, { x: number; y: number }>
): Map<string, { x: number; y: number }> {
  const result = new Map<string, { x: number; y: number }>();
  if (nodes.length === 0) return result;

  const width = 960;
  const height = 540;
  const cx = width / 2;
  const cy = height / 2;
  const padX = 76;
  const padY = 44;

  // Deterministic initial placement grouped by module sectors
  const sim = nodes.map((n, idx) => {
    if (customPos[n.id]) {
      return {
        node: n,
        x: customPos[n.id].x,
        y: customPos[n.id].y,
        vx: 0,
        vy: 0,
        fixed: true,
        labelW: Math.max(82, Math.min(22, n.title.length) * 6.4 + 22),
      };
    }
    if (centerNodeId && n.id === centerNodeId) {
      return {
        node: n,
        x: cx,
        y: cy,
        vx: 0,
        vy: 0,
        fixed: false,
        labelW: Math.max(82, Math.min(22, n.title.length) * 6.4 + 22),
      };
    }
    const baseAngle = MODULE_SECTOR_ANGLES[n.module] ?? 0;
    const spread = ((idx % 7) - 3) * 0.34 + Math.floor(idx / 7) * 0.55;
    const ring = n.degree >= 4 ? 115 : n.degree >= 1 ? 185 : 245;
    const angle = baseAngle + spread + idx * 0.6180339;
    return {
      node: n,
      x: cx + Math.cos(angle) * ring * 1.25,
      y: cy + Math.sin(angle) * ring * 0.78,
      vx: 0,
      vy: 0,
      fixed: false,
      labelW: Math.max(82, Math.min(22, n.title.length) * 6.4 + 22),
    };
  });

  const indexById = new Map<string, number>();
  sim.forEach((s, i) => indexById.set(s.node.id, i));

  const iterations = Math.min(110, Math.max(55, nodes.length * 3));
  const idealEdgeLen = nodes.length <= 10 ? 155 : 125;
  const repulsionConst = nodes.length <= 12 ? 4200 : 3200;
  const minLabelH = 38;

  for (let iter = 0; iter < iterations; iter++) {
    const cooling = 1 - iter / iterations;
    const step = 0.25 + 0.55 * cooling;

    // 1. Pairwise Coulomb repulsion
    for (let i = 0; i < sim.length; i++) {
      const a = sim[i];
      for (let j = i + 1; j < sim.length; j++) {
        const b = sim[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const distSq = dx * dx + dy * dy + 25;
        const dist = Math.sqrt(distSq);
        if (dist < 0.01) {
          dx = (i - j || 1) * 0.5;
          dy = 0.5;
        }
        const force = repulsionConst / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        if (!a.fixed) {
          a.vx -= fx;
          a.vy -= fy;
        }
        if (!b.fixed) {
          b.vx += fx;
          b.vy += fy;
        }
      }
    }

    // 2. Spring attraction along edges
    for (const edge of edges) {
      const ai = indexById.get(edge.source);
      const bi = indexById.get(edge.target);
      if (ai === undefined || bi === undefined || ai === bi) continue;
      const a = sim[ai];
      const b = sim[bi];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const diff = dist - idealEdgeLen;
      const k = 0.032;
      const fx = (dx / dist) * diff * k;
      const fy = (dy / dist) * diff * k;
      if (!a.fixed) {
        a.vx += fx;
        a.vy += fy;
      }
      if (!b.fixed) {
        b.vx -= fx;
        b.vy -= fy;
      }
    }

    // 3. Gentle center gravity (pin selected node closer to center in local view)
    for (const s of sim) {
      if (s.fixed) continue;
      const pull = centerNodeId && s.node.id === centerNodeId ? 0.08 : 0.014;
      s.vx += (cx - s.x) * pull;
      s.vy += (cy - s.y) * pull;
      s.x += Math.max(-18, Math.min(18, s.vx * step));
      s.y += Math.max(-18, Math.min(18, s.vy * step));
      s.vx *= 0.62;
      s.vy *= 0.62;
    }

    // 4. Anisotropic bounding-box collision resolution so node labels never overlap
    for (let i = 0; i < sim.length; i++) {
      const a = sim[i];
      for (let j = i + 1; j < sim.length; j++) {
        const b = sim[j];
        const minW = (a.labelW + b.labelW) * 0.52;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const overlapX = minW - Math.abs(dx);
        const overlapY = minLabelH - Math.abs(dy);
        if (overlapX > 0 && overlapY > 0) {
          if (overlapY < overlapX * 0.7) {
            const pushY = (overlapY * 0.55 + 0.8) * (dy >= 0 ? 1 : -1);
            if (!a.fixed) a.y -= pushY;
            if (!b.fixed) b.y += pushY;
          } else {
            const pushX = (overlapX * 0.52 + 0.8) * (dx >= 0 ? 1 : -1);
            if (!a.fixed) a.x -= pushX;
            if (!b.fixed) b.x += pushX;
          }
        }
      }
    }

    // 5. Keep all nodes & labels inside SVG bounds
    for (const s of sim) {
      if (s.fixed) continue;
      const halfW = Math.min(92, s.labelW / 2 + 8);
      s.x = Math.max(Math.max(padX, halfW), Math.min(width - Math.max(padX, halfW), s.x));
      s.y = Math.max(padY, Math.min(height - padY, s.y));
    }
  }

  for (const s of sim) {
    result.set(s.node.id, { x: Math.round(s.x), y: Math.round(s.y) });
  }
  return result;
}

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
  const [moduleFilter, setModuleFilter] = useState<ArtModuleId | 'todos'>('todos');
  const [showOrphans, setShowOrphans] = useState(true);
  const [includeCrossModules, setIncludeCrossModules] = useState(true);
  const [graphQuery, setGraphQuery] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [localDepth, setLocalDepth] = useState<0 | 1 | 2>(0);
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

  const combinedNodes = useMemo<GraphNodeItem[]>(() => {
    const orphanSet = new Set(globalGraph.orphanIds);
    const noteNodes: GraphNodeItem[] = globalGraph.nodes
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

    if (!includeCrossModules || typeFilter !== 'todos') {
      return moduleFilter === 'todos'
        ? noteNodes
        : noteNodes.filter((n) => n.module === moduleFilter);
    }

    const extras: GraphNodeItem[] = allCrossModuleItems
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

    const merged = [...noteNodes, ...extras.slice(0, 32)];
    return moduleFilter === 'todos' ? merged : merged.filter((n) => n.module === moduleFilter);
  }, [
    globalGraph,
    typeFilter,
    moduleFilter,
    showOrphans,
    includeCrossModules,
    allCrossModuleItems,
    crossLinks,
    notes,
    books,
  ]);

  const baseVisibleIdSet = useMemo(() => new Set(combinedNodes.map((n) => n.id)), [combinedNodes]);

  const baseVisibleEdges = useMemo<GraphEdgeItem[]>(() => {
    const base = globalGraph.edges
      .filter((e) => baseVisibleIdSet.has(e.source) && baseVisibleIdSet.has(e.target))
      .map((e) => ({ source: e.source, target: e.target, dashed: false }));
    if (!includeCrossModules) return base;
    const cross = crossLinks
      .filter((cl) => baseVisibleIdSet.has(cl.fromId) && baseVisibleIdSet.has(cl.toId))
      .map((cl) => ({ source: cl.fromId, target: cl.toId, dashed: true }));
    return [...base, ...cross];
  }, [globalGraph.edges, baseVisibleIdSet, includeCrossModules, crossLinks]);

  // BFS neighborhood calculation for Grafo Local (1 or 2 degrees)
  const localNeighborhood = useMemo(() => {
    if (!selectedNodeId || !baseVisibleIdSet.has(selectedNodeId)) return null;
    const adj = new Map<string, Set<string>>();
    for (const e of baseVisibleEdges) {
      if (!adj.has(e.source)) adj.set(e.source, new Set());
      if (!adj.has(e.target)) adj.set(e.target, new Set());
      adj.get(e.source)!.add(e.target);
      adj.get(e.target)!.add(e.source);
    }

    const dist = new Map<string, number>([[selectedNodeId, 0]]);
    const queue: string[] = [selectedNodeId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const d = dist.get(curr) ?? 0;
      if (d >= 2) continue;
      const neighbors = adj.get(curr);
      if (!neighbors) continue;
      for (const next of neighbors) {
        if (!dist.has(next)) {
          dist.set(next, d + 1);
          queue.push(next);
        }
      }
    }
    return dist;
  }, [selectedNodeId, baseVisibleIdSet, baseVisibleEdges]);

  const displayedNodes = useMemo(() => {
    if (!localNeighborhood || localDepth === 0) return combinedNodes;
    return combinedNodes.filter((n) => {
      const d = localNeighborhood.get(n.id);
      return d !== undefined && d <= localDepth;
    });
  }, [combinedNodes, localNeighborhood, localDepth]);

  const displayedIdSet = useMemo(() => new Set(displayedNodes.map((n) => n.id)), [displayedNodes]);

  const visibleEdges = useMemo(
    () => baseVisibleEdges.filter((e) => displayedIdSet.has(e.source) && displayedIdSet.has(e.target)),
    [baseVisibleEdges, displayedIdSet]
  );

  const selectedNode = useMemo(
    () => combinedNodes.find((n) => n.id === selectedNodeId) || null,
    [combinedNodes, selectedNodeId]
  );

  const moduleCounts = useMemo(() => {
    const counts: Record<ArtModuleId, number> = {
      base: 0,
      rpg: 0,
      literario: 0,
      visual: 0,
      musico: 0,
      cinematico: 0,
      casual: 0,
      pontual: 0,
    };
    for (const n of displayedNodes) {
      counts[n.module] = (counts[n.module] || 0) + 1;
    }
    return counts;
  }, [displayedNodes]);

  const nodePositions = useMemo(
    () =>
      computeStabilizedForceLayout(
        displayedNodes,
        visibleEdges,
        localDepth > 0 ? selectedNodeId : null,
        customPos
      ),
    [displayedNodes, visibleEdges, localDepth, selectedNodeId, customPos]
  );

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
    <div className="h-full flex flex-col overflow-hidden bg-transparent">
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

            {/* Selected Node & Grafo Local (1 ou 2 graus) Control Bar */}
            {selectedNode && (
              <div className="px-3.5 py-2 rounded-xl border border-[var(--cg-accent)]/40 bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <GitFork className="w-3.5 h-3.5 text-[var(--cg-accent-text)] shrink-0" />
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: selectedNode.color }}
                  />
                  <span className="font-semibold text-[var(--cg-ink)] truncate max-w-[220px]">
                    {selectedNode.title}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--cg-ink-muted)]">
                    ({selectedNode.degree} {selectedNode.degree === 1 ? 'conexão' : 'conexões'})
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div
                    role="group"
                    aria-label="Profundidade do Grafo Local"
                    className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]"
                  >
                    {(
                      [
                        { depth: 0 as const, label: 'Global' },
                        { depth: 1 as const, label: 'Local · 1 grau' },
                        { depth: 2 as const, label: 'Local · 2 graus' },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.depth}
                        type="button"
                        onClick={() => setLocalDepth(opt.depth)}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                          localDepth === opt.depth
                            ? 'bg-[var(--cg-accent)] text-white'
                            : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (selectedNode.isNote) onSelectNote(selectedNode.id);
                      else onJumpToModuleItem?.(selectedNode.module);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] hover:bg-[var(--cg-accent)] hover:text-white transition-colors text-[11px] font-medium"
                  >
                    <span>Abrir</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedNodeId(null);
                      setLocalDepth(0);
                    }}
                    title="Limpar seleção"
                    aria-label="Limpar nó selecionado"
                    className="p-1 rounded text-[var(--cg-ink-muted)] hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="bg-[var(--cg-sidebar)] border border-[var(--cg-border)] rounded-xl overflow-hidden">
              {displayedNodes.length === 0 ? (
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
                  onClick={(e) => {
                    if (e.target === svgRef.current) {
                      setSelectedNodeId(null);
                      setLocalDepth(0);
                    }
                  }}
                  className="w-full h-[500px] block select-none"
                  role="img"
                  aria-label={`Grafo com ${displayedNodes.length} nós e ${visibleEdges.length} ligações`}
                >
                  {visibleEdges.map((e, i) => {
                    const s = nodePositions.get(e.source);
                    const t = nodePositions.get(e.target);
                    if (!s || !t) return null;
                    const touchesSelected =
                      selectedNodeId !== null &&
                      (e.source === selectedNodeId || e.target === selectedNodeId);
                    return (
                      <line
                        key={`${e.source}-${e.target}-${i}`}
                        x1={s.x}
                        y1={s.y}
                        x2={t.x}
                        y2={t.y}
                        stroke={
                          touchesSelected
                            ? 'var(--cg-accent)'
                            : e.dashed
                            ? '#EC4899'
                            : 'var(--cg-border)'
                        }
                        strokeWidth={touchesSelected ? '2.2' : e.dashed ? '1.8' : '1.4'}
                        strokeOpacity={selectedNodeId && !touchesSelected && localDepth === 0 ? 0.35 : 0.9}
                        strokeDasharray={e.dashed ? '5 4' : undefined}
                      />
                    );
                  })}

                  {displayedNodes.map((node) => {
                    const pos = nodePositions.get(node.id);
                    if (!pos) return null;
                    const r = Math.min(13, 5.5 + node.degree * 1.15);
                    const matches = !normQ || normalizeText(node.title).includes(normQ);
                    const isSelected = node.id === selectedNodeId;
                    const bfsDist = localNeighborhood?.get(node.id);
                    const isNeighbor = bfsDist !== undefined && bfsDist <= 1;
                    const dimBySelection =
                      selectedNodeId !== null && localDepth === 0 && !isNeighbor;
                    const labelText =
                      node.title.length > 22 ? `${node.title.slice(0, 21)}…` : node.title;
                    return (
                      <g
                        key={node.id}
                        opacity={!matches ? 0.18 : dimBySelection ? 0.45 : 1}
                        className="cursor-pointer group"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          setDragNodeId(node.id);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedNodeId(node.id);
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          if (node.isNote) onSelectNote(node.id);
                          else onJumpToModuleItem?.(node.module);
                        }}
                      >
                        <circle cx={pos.x} cy={pos.y} r={r + 6} fill="transparent" />
                        {isSelected && (
                          <circle
                            cx={pos.x}
                            cy={pos.y}
                            r={r + 5}
                            fill="none"
                            stroke="var(--cg-accent)"
                            strokeWidth="2"
                            strokeDasharray="3 2"
                          />
                        )}
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={r}
                          fill={node.color}
                          stroke={isSelected ? '#FFFFFF' : 'var(--cg-bg)'}
                          strokeWidth={isSelected ? '2' : '1.5'}
                        />
                        <text
                          x={pos.x}
                          y={pos.y + r + 14}
                          textAnchor="middle"
                          style={{
                            paintOrder: 'stroke',
                            stroke: 'var(--cg-sidebar)',
                            strokeWidth: '3.5px',
                            strokeLinejoin: 'round',
                          }}
                          className={`text-[11px] ${
                            isSelected
                              ? 'fill-white font-semibold'
                              : 'fill-[var(--cg-ink)] group-hover:fill-[var(--cg-accent-text)]'
                          }`}
                        >
                          {labelText}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}

              {/* Crisp Grouping Legend by Module Colors + Entity Subtypes */}
              <div className="px-4 py-3 border-t border-[var(--cg-border)] space-y-2 text-[11px] text-[var(--cg-ink-muted)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider mr-1 opacity-75">
                      Módulos:
                    </span>
                    <button
                      type="button"
                      onClick={() => setModuleFilter('todos')}
                      className={`px-2 py-0.5 rounded-full border transition-colors ${
                        moduleFilter === 'todos'
                          ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/50 text-[var(--cg-ink)] font-medium'
                          : 'border-[var(--cg-border)] hover:text-[var(--cg-ink)]'
                      }`}
                    >
                      Todos ({displayedNodes.length})
                    </button>
                    {(
                      ['literario', 'visual', 'musico', 'cinematico', 'casual', 'pontual'] as ArtModuleId[]
                    ).map((m) => {
                      const count = moduleCounts[m] || 0;
                      const active = moduleFilter === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setModuleFilter(active ? 'todos' : m)}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border transition-colors ${
                            active
                              ? 'bg-white/[0.08] border-white/30 text-white font-medium'
                              : 'border-[var(--cg-border)] hover:border-white/25 hover:text-[var(--cg-ink)]'
                          }`}
                        >
                          <span
                            style={{ backgroundColor: MODULE_COLORS[m] }}
                            className="w-2 h-2 rounded-full"
                          />
                          <span>{MODULE_LABELS[m]}</span>
                          <span className="font-mono text-[10px] opacity-65 tabular-nums">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[10px] opacity-75">
                    Clique para Grafo Local · arraste para mover · clique duplo para abrir
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-[var(--cg-border)]/50">
                  <span className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
                    Literário:
                  </span>
                  {(['mundo', 'personagem', 'historia', 'lugar', 'faccao', 'artefato'] as EntityType[]).map(
                    (t) => (
                      <span key={t} className="inline-flex items-center gap-1.5">
                        <span
                          style={{ backgroundColor: NODE_COLORS[t] }}
                          className="w-2 h-2 rounded-full"
                        />
                        <span>{ENTITY_TYPE_LABELS[t]}</span>
                      </span>
                    )
                  )}
                </div>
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
