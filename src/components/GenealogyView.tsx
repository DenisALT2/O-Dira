import { useMemo, useRef, useState, type ChangeEvent, type FormEvent, type MouseEvent } from 'react';
import {
  ArrowUpRight,
  Copy,
  GitFork,
  ImagePlus,
  LayoutTemplate,
  Link2,
  Maximize,
  Plus,
  Trash2,
  UserPlus,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AppSettings,
  GenealogyMember,
  GenealogyRelation,
  GenealogyTree,
  LifeStatus,
  RelationKind,
  VaultNote,
} from '../types/vault';
import { computeGenealogyLayout, generateId } from '../utils/vaultLogic';
import { useContextMenu } from './ContextMenu';

interface GenealogyViewProps {
  universeId: string;
  trees: GenealogyTree[];
  notes: VaultNote[];
  settings?: AppSettings;
  onUpdateTree: (treeId: string, updater: (tree: GenealogyTree) => GenealogyTree) => void;
  onCreateTree: (tree: GenealogyTree) => void;
  onSelectNote: (noteId: string) => void;
  onCreateCharacterNote: (name: string, summary: string) => string;
}

const CARD_W = 196;
const CARD_H = 104;

const HOUSE_COLORS = [
  { label: 'Azul Solis', value: '#1D4ED8' },
  { label: 'Ocre Valen', value: '#B45309' },
  { label: 'Verde Musgo', value: '#15803D' },
  { label: 'Ardósia', value: '#475569' },
  { label: 'Carmesim', value: '#9F1239' },
  { label: 'Ameixa', value: '#6D28D9' },
];

const STATUS_TEXT: Record<LifeStatus, string> = {
  vivo: 'Vivo',
  falecido: 'Falecido †',
  desconhecido: 'Desconhecido ?',
};

const RELATION_LABELS: Record<RelationKind, string> = {
  filiacao: 'Filiação (pai/mãe → filho)',
  uniao: 'União / Casamento',
  adocao: 'Adoção',
  alianca: 'Tutela / Aliança',
};

export function GenealogyView({
  universeId,
  trees,
  notes,
  settings,
  onUpdateTree,
  onCreateTree,
  onSelectNote,
  onCreateCharacterNote,
}: GenealogyViewProps) {
  const { openMenu } = useContextMenu();
  const [activeTreeId, setActiveTreeId] = useState(trees[0]?.id || '');
  const [selectedId, setSelectedId] = useState<string | null>(trees[0]?.members[0]?.id || null);
  const [zoom, setZoom] = useState(0.78);
  const [pan, setPan] = useState({ x: 24, y: 28 });
  const [panning, setPanning] = useState<{ sx: number; sy: number; ox: number; oy: number } | null>(
    null
  );
  const [dragging, setDragging] = useState<{
    id: string;
    sx: number;
    sy: number;
    ox: number;
    oy: number;
  } | null>(null);
  const [highlightLineage, setHighlightLineage] = useState(
    settings?.genealogy.defaultHighlightLineage !== false
  );
  const showDates = settings?.genealogy.showDates !== false;
  const showEpithet = settings?.genealogy.showEpithet !== false;
  const showPortraits = settings?.genealogy.showPortraits !== false;
  const showLegend = settings?.genealogy.showLegend !== false;

  // Add relation inline
  const [relTargetId, setRelTargetId] = useState('');
  const [relKind, setRelKind] = useState<RelationKind>('filiacao');
  const [relLabel, setRelLabel] = useState('');

  // New tree modal
  const [newTreeOpen, setNewTreeOpen] = useState(false);
  const [newTreeName, setNewTreeName] = useState('');
  const [newTreeDesc, setNewTreeDesc] = useState('');
  const [treeError, setTreeError] = useState('');

  const portraitInputRef = useRef<HTMLInputElement>(null);

  const activeTree = trees.find((t) => t.id === activeTreeId) || trees[0] || null;
  const selectedMember = activeTree?.members.find((m) => m.id === selectedId) || null;

  // Ancestors & descendants lineage set for selected node
  const lineageIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeTree || !selectedId || !highlightLineage) return set;
    set.add(selectedId);

    // Traverse up (parents)
    const upQueue = [selectedId];
    while (upQueue.length) {
      const cur = upQueue.shift()!;
      for (const r of activeTree.relations) {
        if ((r.kind === 'filiacao' || r.kind === 'adocao') && r.toId === cur && !set.has(r.fromId)) {
          set.add(r.fromId);
          upQueue.push(r.fromId);
        }
      }
    }
    // Traverse down (children)
    const downQueue = [selectedId];
    while (downQueue.length) {
      const cur = downQueue.shift()!;
      for (const r of activeTree.relations) {
        if (
          (r.kind === 'filiacao' || r.kind === 'adocao') &&
          r.fromId === cur &&
          !set.has(r.toId)
        ) {
          set.add(r.toId);
          downQueue.push(r.toId);
        }
      }
    }
    // Include direct partner
    for (const r of activeTree.relations) {
      if (r.kind === 'uniao') {
        if (r.fromId === selectedId) set.add(r.toId);
        if (r.toId === selectedId) set.add(r.fromId);
      }
    }
    return set;
  }, [activeTree, selectedId, highlightLineage]);

  const handleViewportMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (dragging && activeTree) {
      const dx = (e.clientX - dragging.sx) / zoom;
      const dy = (e.clientY - dragging.sy) / zoom;
      onUpdateTree(activeTree.id, (t) => ({
        ...t,
        members: t.members.map((m) =>
          m.id === dragging.id
            ? { ...m, x: Math.round(dragging.ox + dx), y: Math.round(dragging.oy + dy) }
            : m
        ),
      }));
      return;
    }
    if (panning) {
      setPan({
        x: panning.ox + (e.clientX - panning.sx),
        y: panning.oy + (e.clientY - panning.sy),
      });
    }
  };

  const handleViewportMouseUp = () => {
    setDragging(null);
    setPanning(null);
  };

  const updateMember = (id: string, patch: Partial<GenealogyMember>) => {
    if (!activeTree) return;
    onUpdateTree(activeTree.id, (t) => ({
      ...t,
      members: t.members.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  };

  const addMember = (
    mode: 'standalone' | 'child' | 'spouse' | 'parent',
    anchorMember?: GenealogyMember | null,
    coords?: { x: number; y: number }
  ) => {
    if (!activeTree) return;
    const base = anchorMember !== undefined ? anchorMember : selectedMember;
    const newId = generateId('gm');
    const created: GenealogyMember = {
      id: newId,
      name:
        mode === 'child'
          ? 'Novo descendente'
          : mode === 'spouse'
          ? 'Novo cônjuge'
          : mode === 'parent'
          ? 'Novo ancestral'
          : `Membro ${activeTree.members.length + 1}`,
      epithet: '',
      house: base?.house || 'Casa a definir',
      birthYear: '',
      deathYear: '',
      status: 'vivo',
      generation: base
        ? mode === 'child'
          ? base.generation + 1
          : mode === 'parent'
          ? Math.max(0, base.generation - 1)
          : base.generation
        : 0,
      x: coords
        ? coords.x
        : base
        ? mode === 'spouse'
          ? base.x + 240
          : base.x
        : 220,
      y: coords
        ? coords.y
        : base
        ? mode === 'child'
          ? base.y + 185
          : mode === 'parent'
          ? Math.max(40, base.y - 185)
          : base.y
        : 120,
      color: base?.color || '#1D4ED8',
      notes: '',
    };

    const extraRelations: GenealogyRelation[] = [];
    if (base && mode === 'child') {
      extraRelations.push({ id: generateId('rel'), fromId: base.id, toId: newId, kind: 'filiacao' });
      // Also link direct spouse if one exists
      const spouseRel = activeTree.relations.find(
        (r) => r.kind === 'uniao' && (r.fromId === base.id || r.toId === base.id)
      );
      if (spouseRel) {
        const spouseId = spouseRel.fromId === base.id ? spouseRel.toId : spouseRel.fromId;
        extraRelations.push({ id: generateId('rel'), fromId: spouseId, toId: newId, kind: 'filiacao' });
      }
    } else if (base && mode === 'spouse') {
      extraRelations.push({ id: generateId('rel'), fromId: base.id, toId: newId, kind: 'uniao' });
    } else if (base && mode === 'parent') {
      extraRelations.push({ id: generateId('rel'), fromId: newId, toId: base.id, kind: 'filiacao' });
    }

    onUpdateTree(activeTree.id, (t) => ({
      ...t,
      members: [...t.members, created],
      relations: [...t.relations, ...extraRelations],
    }));
    setSelectedId(newId);
  };

  const handleAutoLayout = () => {
    if (!activeTree) return;
    onUpdateTree(activeTree.id, (t) => ({
      ...t,
      members: computeGenealogyLayout(t.members, t.relations),
    }));
    setPan({ x: 30, y: 20 });
  };

  const handleAddRelation = () => {
    if (!activeTree || !selectedMember || !relTargetId || relTargetId === selectedMember.id) return;
    const exists = activeTree.relations.some(
      (r) =>
        r.kind === relKind &&
        ((r.fromId === selectedMember.id && r.toId === relTargetId) ||
          (relKind === 'uniao' && r.fromId === relTargetId && r.toId === selectedMember.id))
    );
    if (exists) return;
    const created: GenealogyRelation = {
      id: generateId('rel'),
      fromId: selectedMember.id,
      toId: relTargetId,
      kind: relKind,
      label: relLabel.trim() || undefined,
    };
    onUpdateTree(activeTree.id, (t) => ({ ...t, relations: [...t.relations, created] }));
    setRelTargetId('');
    setRelLabel('');
  };

  const handlePortraitUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedMember) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateMember(selectedMember.id, { portraitUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCreateTreeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newTreeName.trim()) {
      setTreeError('Informe um nome para a árvore.');
      return;
    }
    const created: GenealogyTree = {
      id: generateId('tree'),
      universeId,
      name: newTreeName.trim(),
      description: newTreeDesc.trim() || 'Nova linhagem em construção.',
      members: [
        {
          id: generateId('gm'),
          name: 'Fundador(a)',
          epithet: 'Origem da linhagem',
          house: newTreeName.trim(),
          birthYear: '',
          deathYear: '',
          status: 'vivo',
          generation: 0,
          x: 420,
          y: 120,
          color: '#1D4ED8',
          notes: '',
        },
      ],
      relations: [],
    };
    onCreateTree(created);
    setActiveTreeId(created.id);
    setSelectedId(created.members[0].id);
    setNewTreeName('');
    setNewTreeDesc('');
    setTreeError('');
    setNewTreeOpen(false);
  };

  const memberRelations = useMemo(() => {
    if (!activeTree || !selectedMember) return [];
    return activeTree.relations.filter(
      (r) => r.fromId === selectedMember.id || r.toId === selectedMember.id
    );
  }, [activeTree, selectedMember]);

  const openMemberMenu = (e: MouseEvent, m: GenealogyMember) => {
    if (!activeTree) return;
    setSelectedId(m.id);
    openMenu(
      e,
      [
        m.linkedNoteId
          ? {
              id: `gm_open_${m.id}`,
              label: 'Abrir ficha no cofre',
              icon: <ArrowUpRight className="w-3.5 h-3.5" />,
              onSelect: () => onSelectNote(m.linkedNoteId!),
            }
          : {
              id: `gm_mk_${m.id}`,
              label: 'Criar ficha de personagem',
              icon: <Plus className="w-3.5 h-3.5" />,
              onSelect: () => {
                const nid = onCreateCharacterNote(
                  m.name,
                  m.notes || `${m.epithet} · ${m.house}`
                );
                updateMember(m.id, { linkedNoteId: nid });
              },
            },
        { type: 'divider', id: `gm_d1_${m.id}` },
        {
          id: `gm_par_${m.id}`,
          label: '+ Pai / Mãe',
          icon: <UserPlus className="w-3.5 h-3.5" />,
          onSelect: () => addMember('parent', m),
        },
        {
          id: `gm_sp_${m.id}`,
          label: '+ Cônjuge / União',
          icon: <UserPlus className="w-3.5 h-3.5" />,
          onSelect: () => addMember('spouse', m),
        },
        {
          id: `gm_ch_${m.id}`,
          label: '+ Filho(a)',
          icon: <UserPlus className="w-3.5 h-3.5" />,
          onSelect: () => addMember('child', m),
        },
        { type: 'divider', id: `gm_d2_${m.id}` },
        {
          type: 'swatches',
          id: `gm_col_${m.id}`,
          label: 'Cor da casa',
          swatches: HOUSE_COLORS.map((hc) => ({
            id: hc.value,
            title: hc.label,
            color: hc.value,
            active: m.color === hc.value,
            onSelect: () => updateMember(m.id, { color: hc.value }),
          })),
        },
        {
          id: `gm_dup_${m.id}`,
          label: 'Duplicar membro',
          icon: <Copy className="w-3.5 h-3.5" />,
          onSelect: () => {
            const copy: GenealogyMember = {
              ...m,
              id: generateId('gm'),
              name: `${m.name} (cópia)`,
              x: m.x + 40,
              y: m.y + 40,
              linkedNoteId: undefined,
            };
            onUpdateTree(activeTree.id, (t) => ({ ...t, members: [...t.members, copy] }));
            setSelectedId(copy.id);
          },
        },
        { type: 'divider', id: `gm_d3_${m.id}` },
        {
          id: `gm_del_${m.id}`,
          label: 'Remover da árvore',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          danger: true,
          onSelect: () => {
            onUpdateTree(activeTree.id, (t) => ({
              ...t,
              members: t.members.filter((x) => x.id !== m.id),
              relations: t.relations.filter((r) => r.fromId !== m.id && r.toId !== m.id),
            }));
            if (selectedId === m.id) setSelectedId(null);
          },
        },
      ],
      m.name
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header Toolbar */}
      <div className="px-6 py-3.5 border-b border-[#E2E5EA] dark:border-[#242A35] bg-white dark:bg-[#141820] flex flex-wrap items-center justify-between gap-3">
        <div>
          {trees.length > 0 ? (
            <select
              value={activeTree?.id || ''}
              aria-label="Selecionar árvore genealógica"
              onChange={(e) => {
                const next = trees.find((t) => t.id === e.target.value);
                setActiveTreeId(e.target.value);
                setSelectedId(next?.members[0]?.id || null);
              }}
              className="font-editorial text-xl font-semibold bg-transparent text-[var(--cg-ink)] focus:outline-none cursor-pointer"
            >
              {trees.map((t) => (
                <option key={t.id} value={t.id} className="bg-[var(--cg-surface)] text-[var(--cg-ink)] text-sm font-sans">
                  {t.name}
                </option>
              ))}
            </select>
          ) : (
            <h1 className="text-xl font-semibold text-[var(--cg-ink)]">Genealogia</h1>
          )}
          {activeTree && (
            <p className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
              {activeTree.members.length}{' '}
              {activeTree.members.length === 1 ? 'membro' : 'membros'} ·{' '}
              {activeTree.relations.length}{' '}
              {activeTree.relations.length === 1 ? 'ligação' : 'ligações'}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeTree && (
            <>
              <label
                title="Destacar linhagem do membro selecionado"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#CBD5E1] px-2 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={highlightLineage}
                  onChange={(e) => setHighlightLineage(e.target.checked)}
                  className="accent-[#1D4ED8]"
                />
                <span>Linhagem</span>
              </label>

              <button
                type="button"
                onClick={handleAutoLayout}
                title="Organizar gerações"
                aria-label="Organizar gerações automaticamente"
                className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] transition-colors"
              >
                <LayoutTemplate className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => addMember('standalone')}
                title="Novo membro"
                aria-label="Adicionar membro"
                className="p-2 text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setNewTreeOpen(true)}
            title="Nova árvore genealógica"
            aria-label="Nova árvore genealógica"
            className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Tree Canvas + Right Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {!activeTree && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-3 bg-[var(--cg-bg)] text-center">
            <GitFork className="w-8 h-8 text-[var(--cg-ink-muted)] opacity-50" />
            <p className="text-sm text-[var(--cg-ink-muted)]">
              Nenhuma árvore genealógica criada ainda.
            </p>
            <button
              type="button"
              onClick={() => setNewTreeOpen(true)}
              aria-label="Criar primeira árvore"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Criar primeira árvore
            </button>
          </div>
        )}

        {activeTree && (
          <div
            data-testid="genealogy-canvas"
            onMouseDown={(e) => {
              if (e.button !== 0) return;
              if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.bg === 'true') {
                setPanning({ sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y });
              }
            }}
            onContextMenu={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const wx = Math.round((e.clientX - rect.left - pan.x) / zoom);
              const wy = Math.round((e.clientY - rect.top - pan.y) / zoom);
              openMenu(
                e,
                [
                  {
                    id: 'gen_bg_add',
                    label: 'Novo membro aqui',
                    icon: <UserPlus className="w-3.5 h-3.5" />,
                    onSelect: () => addMember('standalone', null, { x: wx, y: wy }),
                  },
                  {
                    id: 'gen_bg_layout',
                    label: 'Organizar gerações',
                    icon: <LayoutTemplate className="w-3.5 h-3.5" />,
                    onSelect: handleAutoLayout,
                  },
                  {
                    id: 'gen_bg_hl',
                    label: highlightLineage ? 'Desativar destaque de linhagem' : 'Destacar linhagem',
                    active: highlightLineage,
                    onSelect: () => setHighlightLineage((v) => !v),
                  },
                  {
                    id: 'gen_bg_center',
                    label: 'Centralizar árvore',
                    icon: <Maximize className="w-3.5 h-3.5" />,
                    onSelect: () => {
                      setZoom(0.78);
                      setPan({ x: 24, y: 28 });
                    },
                  },
                ],
                activeTree.name
              );
            }}
            onMouseMove={handleViewportMouseMove}
            onMouseUp={handleViewportMouseUp}
            onMouseLeave={handleViewportMouseUp}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.1 : -0.1;
              setZoom((z) => Math.max(0.45, Math.min(1.8, +(z + delta).toFixed(2))));
            }}
            className={`relative flex-1 overflow-hidden bg-[#F4F5F7] dark:bg-[#0D1117] board-grid-light dark:board-grid-dark [background-size:24px_24px] ${
              panning ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            {/* Legend strip (bottom-right) */}
            {showLegend && (
              <div className="absolute bottom-4 right-4 z-20 hidden md:flex items-center gap-4 px-3 py-1.5 text-[11px] bg-white/95 dark:bg-[#161B22]/95 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg text-[#525B6B] dark:text-[#94A3B8]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-0.5 bg-[#475569] dark:bg-[#94A3B8]" /> Filiação
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-1 border-y border-[#1D4ED8] dark:border-[#60A5FA]" /> União
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 border-t border-dashed border-[#B45309]" /> Aliança / Adoção
                </span>
              </div>
            )}

            {/* Transformed World */}
            <div
              data-bg="true"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: '0 0',
                width: '1600px',
                height: '1000px',
              }}
              className="relative"
            >
              {/* SVG Relationship Edges */}
              <svg
                width="1600"
                height="1000"
                className="absolute inset-0 pointer-events-none overflow-visible"
              >
                {activeTree.relations.map((rel) => {
                  const a = activeTree.members.find((m) => m.id === rel.fromId);
                  const b = activeTree.members.find((m) => m.id === rel.toId);
                  if (!a || !b) return null;

                  const ax = a.x + CARD_W / 2;
                  const ay = a.y + CARD_H / 2;
                  const bx = b.x + CARD_W / 2;
                  const by = b.y + CARD_H / 2;

                  const isLit =
                    !highlightLineage ||
                    !selectedId ||
                    (lineageIds.has(a.id) && lineageIds.has(b.id));

                  if (rel.kind === 'uniao') {
                    const left = a.x < b.x ? a : b;
                    const right = a.x < b.x ? b : a;
                    const x1 = left.x + CARD_W;
                    const y1 = left.y + CARD_H / 2;
                    const x2 = right.x;
                    const y2 = right.y + CARD_H / 2;
                    const mx = (x1 + x2) / 2;
                    const my = (y1 + y2) / 2;
                    return (
                      <g key={rel.id} opacity={isLit ? 1 : 0.22}>
                        <line x1={x1} y1={y1 - 2.5} x2={x2} y2={y2 - 2.5} stroke="#1D4ED8" strokeWidth="1.6" />
                        <line x1={x1} y1={y1 + 2.5} x2={x2} y2={y2 + 2.5} stroke="#1D4ED8" strokeWidth="1.6" />
                        <polygon
                          points={`${mx},${my - 5} ${mx + 5},${my} ${mx},${my + 5} ${mx - 5},${my}`}
                          fill="#1D4ED8"
                        />
                        {rel.label && (
                          <text
                            x={mx}
                            y={my - 10}
                            textAnchor="middle"
                            fontSize="10"
                            fontFamily="IBM Plex Mono, monospace"
                            style={{ paintOrder: 'stroke' }}
                            strokeWidth={3.5}
                            strokeLinejoin="round"
                            className="fill-[#1D4ED8] dark:fill-[#93C5FD] stroke-[#F4F5F7] dark:stroke-[#0D1117]"
                          >
                            {rel.label}
                          </text>
                        )}
                      </g>
                    );
                  }

                  if (rel.kind === 'filiacao' || rel.kind === 'adocao') {
                    const startY = a.y + CARD_H;
                    const endY = b.y;
                    const midY = startY + (endY - startY) * 0.5;
                    const d = `M ${ax} ${startY} L ${ax} ${midY} L ${bx} ${midY} L ${bx} ${endY}`;
                    return (
                      <path
                        key={rel.id}
                        d={d}
                        fill="none"
                        stroke={rel.kind === 'adocao' ? '#6D28D9' : '#64748B'}
                        strokeWidth={isLit ? 1.8 : 1.2}
                        strokeDasharray={rel.kind === 'adocao' ? '5 4' : undefined}
                        opacity={isLit ? 0.85 : 0.18}
                      />
                    );
                  }

                  // Aliança / Tutela
                  const mx = (ax + bx) / 2;
                  const my = (ay + by) / 2;
                  return (
                    <g key={rel.id} opacity={isLit ? 0.85 : 0.18}>
                      <line
                        x1={ax}
                        y1={ay}
                        x2={bx}
                        y2={by}
                        stroke="#B45309"
                        strokeWidth="1.4"
                        strokeDasharray="4 4"
                      />
                      {rel.label && (
                        <text
                          x={mx}
                          y={my - 6}
                          textAnchor="middle"
                          fontSize="10"
                          className="fill-[#B45309] dark:fill-[#FBBF24]"
                        >
                          {rel.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Draggable Member Cards */}
              {activeTree.members.map((m) => {
                const isSelected = m.id === selectedId;
                const dimmed = highlightLineage && selectedId && !lineageIds.has(m.id);
                const initials = m.name
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase())
                  .join('');

                return (
                  <div
                    key={m.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Membro ${m.name}, ${m.house}, ${STATUS_TEXT[m.status]}`}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      setSelectedId(m.id);
                      setDragging({
                        id: m.id,
                        sx: e.clientX,
                        sy: e.clientY,
                        ox: m.x,
                        oy: m.y,
                      });
                    }}
                    onContextMenu={(e) => openMemberMenu(e, m)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(m.id);
                      }
                    }}
                    style={{
                      left: `${m.x}px`,
                      top: `${m.y}px`,
                      width: `${CARD_W}px`,
                      height: `${CARD_H}px`,
                    }}
                    className={`absolute select-none rounded-xl bg-white dark:bg-[#161B22] border transition-all p-3 flex flex-col justify-between cursor-grab active:cursor-grabbing ${
                      isSelected
                        ? 'border-[#1D4ED8] dark:border-[#60A5FA] ring-2 ring-[#1D4ED8]/20 shadow-md z-10'
                        : 'border-[#DDE1E7] dark:border-[#2A313D] hover:border-[#94A3B8] shadow-xs'
                    } ${dimmed ? 'opacity-35' : 'opacity-100'}`}
                  >
                    <div className="flex items-start gap-2.5">
                      {showPortraits &&
                        (m.portraitUrl ? (
                          <img
                            src={m.portraitUrl}
                            alt={m.name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover shrink-0 border border-[#E2E5EA]"
                          />
                        ) : (
                          <div
                            style={{ backgroundColor: `${m.color}18`, color: m.color }}
                            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-editorial font-semibold shrink-0 border border-current/20"
                          >
                            {initials || '?'}
                          </div>
                        ))}
                      <div className="min-w-0 flex-1">
                        <div className="font-editorial text-[14px] font-semibold text-[#111827] dark:text-[#F8FAFC] truncate leading-tight">
                          {m.name}
                        </div>
                        {showEpithet && (
                          <div className="text-[11px] text-[#525B6B] dark:text-[#94A3B8] truncate mt-0.5">
                            {m.epithet || m.house}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-[#F0F2F5] dark:border-[#222834] text-[#6B7280] dark:text-[#94A3B8]">
                      <span className="font-mono tabular-nums truncate">
                        {showDates ? (
                          <>
                            {m.birthYear || '?'}
                            {m.deathYear ? ` – ${m.deathYear}` : ''}
                          </>
                        ) : (
                          m.house
                        )}
                      </span>
                      <span
                        className={
                          m.status === 'falecido'
                            ? 'text-[#6B7280]'
                            : m.status === 'desconhecido'
                            ? 'text-[#B45309] dark:text-[#FBBF24]'
                            : 'text-[#15803D] dark:text-[#4ADE80]'
                        }
                      >
                        {STATUS_TEXT[m.status]}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Zoom Controls */}
            <div className="absolute bottom-4 left-4 z-20 flex items-center gap-1 p-1 bg-white/95 dark:bg-[#161B22]/95 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg shadow-md">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.12).toFixed(2)))}
                aria-label="Afastar árvore"
                className="p-1.5 hover:bg-[#F3F4F6] dark:hover:bg-[#242B37] rounded"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono tabular-nums px-1.5">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.12).toFixed(2)))}
                aria-label="Aproximar árvore"
                className="p-1.5 hover:bg-[#F3F4F6] dark:hover:bg-[#242B37] rounded"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(0.78);
                  setPan({ x: 24, y: 28 });
                }}
                aria-label="Centralizar árvore"
                className="p-1.5 hover:bg-[#F3F4F6] dark:hover:bg-[#242B37] rounded"
              >
                <Maximize className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Member Inspector Drawer */}
        {activeTree && selectedMember && (
          <aside
            aria-label="Detalhes do membro na árvore"
            className="hidden lg:flex flex-col w-[320px] shrink-0 border-l border-[#E2E5EA] dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-y-auto p-5 space-y-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#525B6B] dark:text-[#94A3B8]">
                Geração {selectedMember.generation + 1} · {selectedMember.house}
              </span>
              <input
                ref={portraitInputRef}
                type="file"
                accept="image/*"
                onChange={handlePortraitUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => portraitInputRef.current?.click()}
                title="Enviar retrato"
                aria-label="Enviar retrato do personagem"
                className="p-1 text-[#525B6B] hover:text-[#1D4ED8]"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Expand Family Actions */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => addMember('parent')}
                className="px-2 py-1.5 text-[11px] font-medium border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
              >
                + Pai/Mãe
              </button>
              <button
                type="button"
                onClick={() => addMember('spouse')}
                className="px-2 py-1.5 text-[11px] font-medium border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
              >
                + Cônjuge
              </button>
              <button
                type="button"
                onClick={() => addMember('child')}
                className="px-2 py-1.5 text-[11px] font-medium border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
              >
                + Filho(a)
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label htmlFor="gm-name" className="block text-[11px] text-[#6B7280] mb-1">
                  Nome completo
                </label>
                <input
                  id="gm-name"
                  type="text"
                  value={selectedMember.name}
                  onChange={(e) => updateMember(selectedMember.id, { name: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-sm font-medium rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="gm-epi" className="block text-[11px] text-[#6B7280] mb-1">
                    Epíteto / Título
                  </label>
                  <input
                    id="gm-epi"
                    type="text"
                    value={selectedMember.epithet}
                    onChange={(e) => updateMember(selectedMember.id, { epithet: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                  />
                </div>
                <div>
                  <label htmlFor="gm-house" className="block text-[11px] text-[#6B7280] mb-1">
                    Casa / Linhagem
                  </label>
                  <input
                    id="gm-house"
                    type="text"
                    value={selectedMember.house}
                    onChange={(e) => updateMember(selectedMember.id, { house: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="gm-birth" className="block text-[11px] text-[#6B7280] mb-1">
                    Nascimento
                  </label>
                  <input
                    id="gm-birth"
                    type="text"
                    value={selectedMember.birthYear}
                    onChange={(e) => updateMember(selectedMember.id, { birthYear: e.target.value })}
                    placeholder="Ex.: 214 DM"
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                  />
                </div>
                <div>
                  <label htmlFor="gm-death" className="block text-[11px] text-[#6B7280] mb-1">
                    Falecimento
                  </label>
                  <input
                    id="gm-death"
                    type="text"
                    value={selectedMember.deathYear}
                    onChange={(e) => updateMember(selectedMember.id, { deathYear: e.target.value })}
                    placeholder="—"
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="gm-status" className="block text-[11px] text-[#6B7280] mb-1">
                    Situação
                  </label>
                  <select
                    id="gm-status"
                    value={selectedMember.status}
                    onChange={(e) =>
                      updateMember(selectedMember.id, { status: e.target.value as LifeStatus })
                    }
                    className="w-full px-2 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                  >
                    <option value="vivo">Vivo</option>
                    <option value="falecido">Falecido</option>
                    <option value="desconhecido">Desconhecido</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="gm-color" className="block text-[11px] text-[#6B7280] mb-1">
                    Cor da casa
                  </label>
                  <select
                    id="gm-color"
                    value={selectedMember.color}
                    onChange={(e) => updateMember(selectedMember.id, { color: e.target.value })}
                    className="w-full px-2 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                  >
                    {HOUSE_COLORS.map((hc) => (
                      <option key={hc.value} value={hc.value}>
                        {hc.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="gm-notes" className="block text-[11px] text-[#6B7280] mb-1">
                  Anotações biográficas
                </label>
                <textarea
                  id="gm-notes"
                  rows={2}
                  value={selectedMember.notes}
                  onChange={(e) => updateMember(selectedMember.id, { notes: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                />
              </div>

              {/* Linked Character Note */}
              <div>
                <label htmlFor="gm-link" className="block text-[11px] text-[#6B7280] mb-1">
                  Ficha no cofre
                </label>
                <select
                  id="gm-link"
                  value={selectedMember.linkedNoteId || ''}
                  onChange={(e) =>
                    updateMember(selectedMember.id, {
                      linkedNoteId: e.target.value || undefined,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                >
                  <option value="">Sem ficha vinculada</option>
                  {notes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {selectedMember.linkedNoteId ? (
                  <button
                    type="button"
                    onClick={() => onSelectNote(selectedMember.linkedNoteId!)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
                  >
                    Abrir ficha
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const nid = onCreateCharacterNote(
                        selectedMember.name,
                        selectedMember.notes || `${selectedMember.epithet} · ${selectedMember.house}`
                      );
                      updateMember(selectedMember.id, { linkedNoteId: nid });
                    }}
                    className="flex-1 px-3 py-2 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] border border-[#1D4ED8]/40 rounded-lg hover:bg-[#EFF6FF] dark:hover:bg-[#1E293B]"
                  >
                    Criar ficha de personagem
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onUpdateTree(activeTree.id, (t) => ({
                      ...t,
                      members: t.members.filter((m) => m.id !== selectedMember.id),
                      relations: t.relations.filter(
                        (r) => r.fromId !== selectedMember.id && r.toId !== selectedMember.id
                      ),
                    }));
                    setSelectedId(null);
                  }}
                  aria-label={`Remover ${selectedMember.name} da árvore`}
                  className="p-2 text-[#6B7280] hover:text-[#B91C1C] border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Existing Relations & Add New */}
            <div className="space-y-2.5 pt-3 border-t border-[#E9ECEF] dark:border-[#242A35] text-xs">
              <div className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Vínculos ({memberRelations.length})
              </div>
              <div className="space-y-1">
                {memberRelations.map((r) => {
                  const otherId = r.fromId === selectedMember.id ? r.toId : r.fromId;
                  const other = activeTree.members.find((m) => m.id === otherId);
                  if (!other) return null;
                  const dirLabel =
                    r.kind === 'uniao'
                      ? 'União com'
                      : r.kind === 'alianca'
                      ? 'Aliança com'
                      : r.fromId === selectedMember.id
                      ? 'Progenitor de'
                      : 'Descendente de';
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between px-2.5 py-1.5 bg-[#F8F9FA] dark:bg-[#1A202B] rounded-md"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(other.id)}
                        className="text-left truncate hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
                      >
                        <span className="text-[#6B7280]">{dirLabel}</span>{' '}
                        <span className="font-medium">{other.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTree(activeTree.id, (t) => ({
                            ...t,
                            relations: t.relations.filter((x) => x.id !== r.id),
                          }))
                        }
                        aria-label={`Remover vínculo com ${other.name}`}
                        className="p-0.5 text-[#6B7280] hover:text-[#B91C1C]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1.5 pt-2">
                <div className="text-[11px] font-medium text-[#525B6B]">Conectar a outro membro</div>
                <select
                  value={relKind}
                  onChange={(e) => setRelKind(e.target.value as RelationKind)}
                  aria-label="Tipo de vínculo"
                  className="w-full px-2 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                >
                  {(Object.keys(RELATION_LABELS) as RelationKind[]).map((k) => (
                    <option key={k} value={k}>
                      {RELATION_LABELS[k]}
                    </option>
                  ))}
                </select>
                <select
                  value={relTargetId}
                  onChange={(e) => setRelTargetId(e.target.value)}
                  aria-label="Membro de destino"
                  className="w-full px-2 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                >
                  <option value="">Escolher membro...</option>
                  {activeTree.members
                    .filter((m) => m.id !== selectedMember.id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                </select>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={relLabel}
                    onChange={(e) => setRelLabel(e.target.value)}
                    placeholder="Rótulo opcional (ex: 204 DM)"
                    className="flex-1 min-w-0 px-2 py-1 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                  />
                  <button
                    type="button"
                    onClick={handleAddRelation}
                    disabled={!relTargetId}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg disabled:opacity-40"
                  >
                    <Link2 className="w-3 h-3" />
                    Ligar
                  </button>
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* New Tree Modal */}
      {newTreeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/40 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setNewTreeOpen(false);
          }}
        >
          <form
            onSubmit={handleCreateTreeSubmit}
            role="dialog"
            aria-modal="true"
            aria-label="Criar nova árvore genealógica"
            className="w-full max-w-md bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#2A313D] rounded-xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Nova árvore genealógica</h2>
              <button
                type="button"
                onClick={() => setNewTreeOpen(false)}
                aria-label="Fechar"
                className="p-1 text-[#525B6B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label htmlFor="nt-name" className="block text-xs font-medium">
                Nome da dinastia ou família
              </label>
              <input
                id="nt-name"
                type="text"
                autoFocus
                value={newTreeName}
                onChange={(e) => {
                  setNewTreeName(e.target.value);
                  setTreeError('');
                }}
                placeholder="Ex.: Linhagem Ferro"
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
              />
              {treeError && <p className="text-xs text-[#B91C1C]">{treeError}</p>}
            </div>
            <div className="space-y-1">
              <label htmlFor="nt-desc" className="block text-xs font-medium">
                Descrição
              </label>
              <textarea
                id="nt-desc"
                rows={2}
                value={newTreeDesc}
                onChange={(e) => setNewTreeDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E5EA] dark:border-[#2A313D]">
              <button
                type="button"
                onClick={() => setNewTreeOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#525B6B]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
              >
                Criar árvore
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
