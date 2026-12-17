import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Compass,
  Heart,
  List,
  Network,
  Plus,
  Sparkles,
  Trash2,
  User,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CharacterAvatar,
  CharacterRelationItem,
  VaultNote,
} from '../../../../../core/types/vault';
import { AvatarSvg } from '../../../../visual/modes/novo/tabs/avatar/AvatarSvg';

const RELATION_KINDS: Array<{ label: string; color: string }> = [
  { label: 'Aliado', color: '#10B981' },
  { label: 'Família', color: '#06B6D4' },
  { label: 'Romance', color: '#EC4899' },
  { label: 'Mentor', color: '#8B5CF6' },
  { label: 'Colega', color: '#3B82F6' },
  { label: 'Rival', color: '#F59E0B' },
  { label: 'Inimigo', color: '#EF4444' },
];

export function getRelationKindColor(kind: string, affinity = 0): string {
  const match = RELATION_KINDS.find(
    (k) => k.label.toLowerCase() === (kind || '').trim().toLowerCase()
  );
  if (match) return match.color;
  if (affinity >= 35) return '#10B981';
  if (affinity <= -35) return '#EF4444';
  return '#F59E0B';
}

interface BoardNode {
  key: string;
  char?: VaultNote;
  name: string;
  subtitle?: string;
  x: number;
  y: number;
  isCenter?: boolean;
  relation?: CharacterRelationItem;
}

interface BoardEdge {
  id: string;
  sourceKey: string;
  targetKey: string;
  sourceCharId: string;
  relation: CharacterRelationItem;
}

export function CharacterRelationsBoard({
  active,
  characters,
  avatars,
  onAddRelation,
  onUpdateRelation,
  onRemoveRelation,
  onSyncReciprocal,
  onSelectCharacter,
}: {
  active: VaultNote;
  characters: VaultNote[];
  avatars: CharacterAvatar[];
  onAddRelation: () => CharacterRelationItem | void;
  onUpdateRelation: (id: string, patch: Partial<CharacterRelationItem>) => void;
  onRemoveRelation: (id: string) => void;
  onSyncReciprocal?: (rel: CharacterRelationItem) => void;
  onSelectCharacter: (charId: string) => void;
}) {
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [scopeMode, setScopeMode] = useState<'focus' | 'cast'>('focus');
  const [selectedRelId, setSelectedRelId] = useState<string | null>(
    active.characterProfile?.relations?.[0]?.id || null
  );
  const [zoom, setZoom] = useState(1);
  const [castPositions, setCastPositions] = useState<Record<string, { x: number; y: number }>>({});
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<{
    kind: 'focus_rel' | 'cast_char';
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const relations = active.characterProfile?.relations || [];

  const resolveThumb = (ch?: VaultNote) => {
    if (!ch) return { url: undefined, av: undefined };
    const av =
      avatars.find((a) => ch.avatarId && a.id === ch.avatarId) ||
      avatars.find((a) => a.linkedNoteId === ch.id);
    return {
      url: ch.customAvatarUrl || ch.coverImage || av?.previewDataUrl,
      av,
    };
  };

  // Compute spatial nodes & edges for Focus or Cast mode
  const { nodes, edges } = useMemo<{ nodes: BoardNode[]; edges: BoardEdge[] }>(() => {
    const centerX = 430;
    const centerY = 235;

    if (scopeMode === 'focus') {
      const list: BoardNode[] = [
        {
          key: `char_${active.id}`,
          char: active,
          name: active.title || 'Personagem',
          subtitle: active.properties.papel || 'Centro',
          x: centerX,
          y: centerY,
          isCenter: true,
        },
      ];
      const edg: BoardEdge[] = [];
      const count = Math.max(1, relations.length);

      relations.forEach((rel, idx) => {
        const targetChar = characters.find((c) => c.id === rel.targetNoteId);
        const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
        const radiusX = count <= 4 ? 235 : 270;
        const radiusY = count <= 4 ? 155 : 175;
        const defaultX = Math.round(centerX + Math.cos(angle) * radiusX);
        const defaultY = Math.round(centerY + Math.sin(angle) * radiusY);
        const nx = typeof rel.boardX === 'number' ? rel.boardX : defaultX;
        const ny = typeof rel.boardY === 'number' ? rel.boardY : defaultY;
        const nodeKey = `rel_${rel.id}`;

        list.push({
          key: nodeKey,
          char: targetChar,
          name: targetChar?.title || rel.targetName || 'Personagem',
          subtitle: targetChar?.properties.papel || rel.kind,
          x: nx,
          y: ny,
          relation: rel,
        });
        edg.push({
          id: rel.id,
          sourceKey: `char_${active.id}`,
          targetKey: nodeKey,
          sourceCharId: active.id,
          relation: rel,
        });
      });

      return { nodes: list, edges: edg };
    }

    // Cast Network scope: all characters + external custom targets
    const charNodes: BoardNode[] = characters.map((ch, idx) => {
      const saved = castPositions[ch.id];
      const count = Math.max(1, characters.length);
      const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
      const r = characters.length <= 5 ? 165 : 210;
      const x = saved?.x ?? Math.round(centerX + (characters.length === 1 ? 0 : Math.cos(angle) * r * 1.25));
      const y = saved?.y ?? Math.round(centerY + (characters.length === 1 ? 0 : Math.sin(angle) * r));
      return {
        key: `char_${ch.id}`,
        char: ch,
        name: ch.title || 'Sem nome',
        subtitle: ch.properties.papel,
        x,
        y,
        isCenter: ch.id === active.id,
      };
    });

    const nodeMap = new Map(charNodes.map((n) => [n.key, n]));
    const allEdges: BoardEdge[] = [];

    characters.forEach((ch) => {
      (ch.characterProfile?.relations || []).forEach((rel) => {
        let targetKey = rel.targetNoteId ? `char_${rel.targetNoteId}` : `ext_${rel.id}`;
        if (!nodeMap.has(targetKey)) {
          const src = nodeMap.get(`char_${ch.id}`);
          const extNode: BoardNode = {
            key: targetKey,
            name: rel.targetName || 'Contato',
            subtitle: rel.kind,
            x: (src?.x || centerX) + 150,
            y: (src?.y || centerY) + 70,
          };
          charNodes.push(extNode);
          nodeMap.set(targetKey, extNode);
        }
        allEdges.push({
          id: rel.id,
          sourceKey: `char_${ch.id}`,
          targetKey,
          sourceCharId: ch.id,
          relation: rel,
        });
      });
    });

    return { nodes: charNodes, edges: allEdges };
  }, [active, characters, relations, scopeMode, castPositions]);

  const nodeLookup = useMemo(() => new Map(nodes.map((n) => [n.key, n])), [nodes]);

  const selectedRelation = useMemo(
    () => relations.find((r) => r.id === selectedRelId) || null,
    [relations, selectedRelId]
  );

  const handleAutoOrganize = () => {
    if (scopeMode === 'focus') {
      const count = Math.max(1, relations.length);
      relations.forEach((rel, idx) => {
        const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
        const radiusX = count <= 4 ? 235 : 275;
        const radiusY = count <= 4 ? 155 : 175;
        onUpdateRelation(rel.id, {
          boardX: Math.round(430 + Math.cos(angle) * radiusX),
          boardY: Math.round(235 + Math.sin(angle) * radiusY),
        });
      });
    } else {
      const next: Record<string, { x: number; y: number }> = {};
      const count = Math.max(1, characters.length);
      characters.forEach((ch, idx) => {
        const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
        const r = count <= 5 ? 170 : 215;
        next[ch.id] = {
          x: Math.round(430 + (count === 1 ? 0 : Math.cos(angle) * r * 1.25)),
          y: Math.round(235 + (count === 1 ? 0 : Math.sin(angle) * r)),
        };
      });
      setCastPositions(next);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    if (!drag) return;
    const dx = (e.clientX - drag.startX) / zoom;
    const dy = (e.clientY - drag.startY) / zoom;
    const nx = Math.max(70, Math.min(820, Math.round(drag.origX + dx)));
    const ny = Math.max(55, Math.min(430, Math.round(drag.origY + dy)));
    if (drag.kind === 'focus_rel') {
      onUpdateRelation(drag.id, { boardX: nx, boardY: ny });
    } else {
      setCastPositions((prev) => ({ ...prev, [drag.id]: { x: nx, y: ny } }));
    }
  };

  const renderAvatar = (ch?: VaultNote, fallbackName = '?') => {
    const { url, av } = resolveThumb(ch);
    if (url) {
      return <img src={url} alt={fallbackName} className="w-full h-full object-cover" />;
    }
    if (av) {
      return <AvatarSvg config={av.config} name={fallbackName} className="w-full h-full" />;
    }
    return (
      <span className="text-xs font-bold text-[var(--cg-ink-muted)]">
        {(fallbackName || '?').slice(0, 2).toUpperCase()}
      </span>
    );
  };

  return (
    <div className="space-y-3">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'board'
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              <span>Quadro Visual</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'list'
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista ({relations.length})</span>
            </button>
          </div>

          {viewMode === 'board' && (
            <div className="inline-flex items-center rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] p-0.5">
              <button
                type="button"
                onClick={() => setScopeMode('focus')}
                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  scopeMode === 'focus'
                    ? 'bg-white/10 text-[var(--cg-ink)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                Foco na Ficha
              </button>
              <button
                type="button"
                onClick={() => setScopeMode('cast')}
                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  scopeMode === 'cast'
                    ? 'bg-white/10 text-[var(--cg-ink)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                Rede do Elenco
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {viewMode === 'board' && (
            <>
              <button
                type="button"
                onClick={handleAutoOrganize}
                title="Reorganizar nós em círculo"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[11px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                <Compass className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Organizar</span>
              </button>
              <div className="inline-flex items-center rounded-md border border-[var(--cg-border)] bg-[var(--cg-bg)]">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
                  aria-label="Reduzir zoom"
                  className="p-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-1.5 text-[10px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                  aria-label="Aumentar zoom"
                  className="p-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              const created = onAddRelation();
              if (created && typeof created === 'object' && 'id' in created) {
                setSelectedRelId(created.id);
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Relação</span>
          </button>
        </div>
      </div>

      {/* BOARD MODE */}
      {viewMode === 'board' && (
        <div className="space-y-3">
          <div
            ref={stageRef}
            onPointerMove={handlePointerMove}
            onPointerUp={() => {
              draggingRef.current = null;
            }}
            onPointerLeave={() => {
              draggingRef.current = null;
            }}
            className="relative w-full h-[460px] rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-bg)] overflow-auto select-none"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(148,163,184,0.16) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            }}
          >
            <div
              className="relative origin-top-left"
              style={{
                width: 880,
                height: 460,
                transform: `scale(${zoom})`,
              }}
            >
              {/* SVG Edges */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 880 460"
              >
                <defs>
                  {RELATION_KINDS.map((k) => (
                    <marker
                      key={k.label}
                      id={`arrow-${k.label}`}
                      markerWidth="8"
                      markerHeight="8"
                      refX="6"
                      refY="3"
                      orient="auto"
                    >
                      <path d="M0,0 L0,6 L7,3 z" fill={k.color} opacity="0.85" />
                    </marker>
                  ))}
                </defs>

                {edges.map((edge, idx) => {
                  const src = nodeLookup.get(edge.sourceKey);
                  const dst = nodeLookup.get(edge.targetKey);
                  if (!src || !dst) return null;

                  const color = getRelationKindColor(edge.relation.kind, edge.relation.affinity);
                  const isSelected = edge.id === selectedRelId;
                  const dx = dst.x - src.x;
                  const dy = dst.y - src.y;
                  const len = Math.hypot(dx, dy) || 1;
                  // Subtle arc offset so opposing or overlapping links separate cleanly
                  const curveSign = idx % 2 === 0 ? 1 : -1;
                  const nx = (-dy / len) * 24 * curveSign;
                  const ny = (dx / len) * 24 * curveSign;
                  const cx = (src.x + dst.x) / 2 + nx;
                  const cy = (src.y + dst.y) / 2 + ny;

                  // Trim endpoint slightly from node circle
                  const trim = 34;
                  const ex = dst.x - (dx / len) * trim;
                  const ey = dst.y - (dy / len) * trim;

                  const strokeWidth = isSelected
                    ? 3.2
                    : Math.max(1.6, 1.5 + Math.abs(edge.relation.affinity) / 70);

                  return (
                    <g key={`${edge.sourceCharId}_${edge.id}`}>
                      <path
                        d={`M ${src.x} ${src.y} Q ${cx} ${cy} ${ex} ${ey}`}
                        fill="none"
                        stroke={color}
                        strokeWidth={strokeWidth}
                        strokeOpacity={isSelected ? 0.95 : 0.65}
                        strokeDasharray={edge.relation.affinity < -25 ? '6 4' : undefined}
                      />
                      <circle cx={ex} cy={ey} r={3.5} fill={color} />
                    </g>
                  );
                })}
              </svg>

              {/* Edge Clickable Pills */}
              {edges.map((edge, idx) => {
                const src = nodeLookup.get(edge.sourceKey);
                const dst = nodeLookup.get(edge.targetKey);
                if (!src || !dst) return null;
                const dx = dst.x - src.x;
                const dy = dst.y - src.y;
                const len = Math.hypot(dx, dy) || 1;
                const curveSign = idx % 2 === 0 ? 1 : -1;
                const midX = 0.25 * src.x + 0.5 * ((src.x + dst.x) / 2 + (-dy / len) * 24 * curveSign) + 0.25 * dst.x;
                const midY = 0.25 * src.y + 0.5 * ((src.y + dst.y) / 2 + (dx / len) * 24 * curveSign) + 0.25 * dst.y;
                const color = getRelationKindColor(edge.relation.kind, edge.relation.affinity);
                const isSelected = edge.id === selectedRelId;

                return (
                  <button
                    key={`pill_${edge.sourceCharId}_${edge.id}`}
                    type="button"
                    onClick={() => {
                      if (edge.sourceCharId !== active.id) {
                        onSelectCharacter(edge.sourceCharId);
                      }
                      setSelectedRelId(edge.id);
                    }}
                    style={{
                      left: midX,
                      top: midY,
                      borderColor: isSelected ? color : undefined,
                    }}
                    className={`-translate-x-1/2 -translate-y-1/2 absolute px-2 py-0.5 rounded-full text-[10px] font-medium border bg-[var(--cg-surface)] shadow-md flex items-center gap-1 whitespace-nowrap transition-transform hover:scale-105 ${
                      isSelected
                        ? 'text-[var(--cg-ink)] ring-1 ring-white/25 z-20'
                        : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)] z-10'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
                    <span>{edge.relation.kind}</span>
                    <span className="font-mono tabular-nums" style={{ color }}>
                      {edge.relation.affinity > 0 ? `+${edge.relation.affinity}` : edge.relation.affinity}
                    </span>
                  </button>
                );
              })}

              {/* Character Portrait Nodes */}
              {nodes.map((node) => {
                const rel = node.relation;
                const color = rel
                  ? getRelationKindColor(rel.kind, rel.affinity)
                  : node.isCenter
                  ? 'var(--cg-accent)'
                  : 'var(--cg-border)';
                const isSelected = rel?.id === selectedRelId;

                return (
                  <div
                    key={node.key}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (rel) setSelectedRelId(rel.id);
                      if (scopeMode === 'focus' && rel) {
                        draggingRef.current = {
                          kind: 'focus_rel',
                          id: rel.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: node.x,
                          origY: node.y,
                        };
                      } else if (scopeMode === 'cast' && node.char) {
                        draggingRef.current = {
                          kind: 'cast_char',
                          id: node.char.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: node.x,
                          origY: node.y,
                        };
                      }
                    }}
                    onDoubleClick={() => {
                      if (node.char && node.char.id !== active.id) {
                        onSelectCharacter(node.char.id);
                      }
                    }}
                    style={{ left: node.x, top: node.y }}
                    className={`-translate-x-1/2 -translate-y-1/2 absolute flex flex-col items-center cursor-grab active:cursor-grabbing group ${
                      node.isCenter || isSelected ? 'z-20' : 'z-10'
                    }`}
                  >
                    <div
                      style={{ borderColor: color }}
                      className={`rounded-2xl overflow-hidden bg-[var(--cg-surface)] border-2 shadow-lg flex items-center justify-center transition-transform group-hover:scale-105 ${
                        node.isCenter ? 'w-16 h-16' : 'w-13 h-13'
                      } ${isSelected ? 'ring-2 ring-white/30' : ''}`}
                    >
                      {node.char ? (
                        renderAvatar(node.char, node.name)
                      ) : (
                        <User className="w-5 h-5 text-[var(--cg-ink-muted)]" />
                      )}
                    </div>
                    <div className="mt-1.5 px-2 py-0.5 rounded-md bg-[var(--cg-surface)]/95 border border-[var(--cg-border)] text-center max-w-[130px] shadow">
                      <div className="text-[11px] font-semibold text-[var(--cg-ink)] truncate">
                        {node.name}
                      </div>
                      {node.subtitle && (
                        <div className="text-[9px] text-[var(--cg-ink-muted)] truncate">
                          {node.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {relations.length === 0 && scopeMode === 'focus' && (
                <div className="absolute bottom-6 inset-x-0 flex justify-center pointer-events-none">
                  <span className="px-3 py-1.5 rounded-full bg-[var(--cg-surface)]/90 border border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)]">
                    Clique em &ldquo;+ Nova Relação&rdquo; para conectar este personagem ao elenco.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Selected Edge Inspector */}
          {selectedRelation && (
            <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
                  <Heart
                    className="w-4 h-4 shrink-0"
                    style={{
                      color: getRelationKindColor(
                        selectedRelation.kind,
                        selectedRelation.affinity
                      ),
                    }}
                  />
                  <select
                    aria-label="Personagem relacionado"
                    value={selectedRelation.targetNoteId}
                    onChange={(e) => {
                      const picked = characters.find((c) => c.id === e.target.value);
                      onUpdateRelation(selectedRelation.id, {
                        targetNoteId: e.target.value,
                        targetName: picked?.title || selectedRelation.targetName,
                      });
                    }}
                    className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  >
                    <option value="">Nome personalizado...</option>
                    {characters
                      .filter((c) => c.id !== active.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                  </select>

                  {!selectedRelation.targetNoteId && (
                    <input
                      type="text"
                      value={selectedRelation.targetName}
                      onChange={(e) =>
                        onUpdateRelation(selectedRelation.id, { targetName: e.target.value })
                      }
                      placeholder="Nome do vínculo..."
                      className="w-40 px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                    />
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {selectedRelation.targetNoteId && onSyncReciprocal && (
                    <button
                      type="button"
                      onClick={() => onSyncReciprocal(selectedRelation)}
                      title="Criar ou atualizar vínculo correspondente na outra ficha"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[11px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                    >
                      <ArrowLeftRight className="w-3 h-3 text-[var(--cg-accent-text)]" />
                      <span>Espelhar</span>
                    </button>
                  )}
                  {selectedRelation.targetNoteId && (
                    <button
                      type="button"
                      onClick={() => onSelectCharacter(selectedRelation.targetNoteId)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[11px] text-[var(--cg-accent-text)] hover:border-[var(--cg-accent)]"
                    >
                      <span>Abrir ficha</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveRelation(selectedRelation.id);
                      setSelectedRelId(null);
                    }}
                    aria-label="Remover relação selecionada"
                    className="p-1.5 rounded-md text-[var(--cg-ink-muted)] hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Kind Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {RELATION_KINDS.map((k) => {
                  const isAct =
                    selectedRelation.kind.toLowerCase() === k.label.toLowerCase();
                  return (
                    <button
                      key={k.label}
                      type="button"
                      onClick={() =>
                        onUpdateRelation(selectedRelation.id, { kind: k.label })
                      }
                      style={{
                        borderColor: isAct ? k.color : undefined,
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] transition-colors ${
                        isAct
                          ? 'bg-white/[0.08] text-[var(--cg-ink)] font-semibold'
                          : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: k.color }}
                      />
                      <span>{k.label}</span>
                    </button>
                  );
                })}
                <input
                  type="text"
                  value={selectedRelation.kind}
                  onChange={(e) =>
                    onUpdateRelation(selectedRelation.id, { kind: e.target.value })
                  }
                  placeholder="Personalizado..."
                  aria-label="Tipo de relação personalizado"
                  className="w-28 px-2 py-1 text-[11px] rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                />
              </div>

              {/* Affinity & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] text-[var(--cg-ink-muted)] shrink-0">
                    Afinidade
                  </span>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    value={selectedRelation.affinity}
                    onChange={(e) =>
                      onUpdateRelation(selectedRelation.id, {
                        affinity: Number(e.target.value),
                      })
                    }
                    className="flex-1 accent-[var(--cg-accent)]"
                  />
                  <span
                    className="w-10 text-right font-mono text-xs font-bold tabular-nums"
                    style={{
                      color: getRelationKindColor(
                        selectedRelation.kind,
                        selectedRelation.affinity
                      ),
                    }}
                  >
                    {selectedRelation.affinity > 0
                      ? `+${selectedRelation.affinity}`
                      : selectedRelation.affinity}
                  </span>
                </div>

                <input
                  type="text"
                  value={selectedRelation.notes}
                  onChange={(e) =>
                    onUpdateRelation(selectedRelation.id, { notes: e.target.value })
                  }
                  placeholder="Histórico, tensões, acordos, segredos..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* LIST MODE */}
      {viewMode === 'list' && (
        <div className="space-y-2.5">
          {relations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--cg-border)] p-8 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-[var(--cg-ink-muted)]/50 mx-auto" />
              <p className="text-xs text-[var(--cg-ink-muted)]">
                Nenhuma relação registrada nesta ficha ainda.
              </p>
            </div>
          ) : (
            relations.map((rel) => {
              const targetChar = characters.find((c) => c.id === rel.targetNoteId);
              const color = getRelationKindColor(rel.kind, rel.affinity);
              const affPct = Math.round(((rel.affinity + 100) / 200) * 100);
              return (
                <div
                  key={rel.id}
                  className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3 flex flex-col sm:flex-row gap-3 items-start sm:items-center"
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl overflow-hidden border-2 bg-[var(--cg-bg)] shrink-0 flex items-center justify-center"
                      style={{ borderColor: color }}
                    >
                      {targetChar ? (
                        renderAvatar(targetChar, targetChar.title)
                      ) : (
                        <User className="w-4 h-4 text-[var(--cg-ink-muted)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                          {targetChar?.title || rel.targetName}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                          style={{ backgroundColor: `${color}22`, color }}
                        >
                          {rel.kind}
                        </span>
                      </div>
                      {rel.notes && (
                        <p className="text-[11px] text-[var(--cg-ink-muted)] truncate mt-0.5">
                          {rel.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    <div className="flex-1 sm:w-28 h-1.5 rounded-full bg-[var(--cg-bg)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${affPct}%`, backgroundColor: color }}
                      />
                    </div>
                    <span
                      className="font-mono text-[11px] font-bold tabular-nums w-9 text-right"
                      style={{ color }}
                    >
                      {rel.affinity > 0 ? `+${rel.affinity}` : rel.affinity}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRelId(rel.id);
                        setViewMode('board');
                      }}
                      className="px-2 py-1 rounded text-[11px] border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                    >
                      Editar
                    </button>
                    {targetChar && (
                      <button
                        type="button"
                        onClick={() => onSelectCharacter(targetChar.id)}
                        title="Abrir ficha relacionada"
                        className="p-1 text-[var(--cg-accent-text)] hover:bg-white/[0.06] rounded"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveRelation(rel.id)}
                      aria-label="Remover relação"
                      className="p-1 text-[var(--cg-ink-muted)] hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
