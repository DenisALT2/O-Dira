import { useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  ArrowLeft,
  CheckSquare,
  ChevronRight,
  Columns,
  FolderKanban,
  Hand,
  Heading2,
  ImagePlus,
  Link2,
  MousePointer2,
  PenTool,
  Plus,
  Spline,
  StickyNote,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ArtModuleId,
  GalleryMediaItem,
  MoodBoard,
  MoodCard,
  MoodCardKind,
  MoodConnector,
} from '../../types/vault';
import { ART_MODULES } from '../../data/workspaceFormats';
import { findMoodBoardPath } from '../../utils/visualLogic';
import { generateId } from '../../utils/vaultLogic';
import { MediaImportModal } from '../MediaImportModal';

interface MoodBoardViewProps {
  boards: MoodBoard[];
  activeBoardId: string;
  galleryItems: GalleryMediaItem[];
  onSelectBoard: (id: string) => void;
  onCreateBoard: (name: string, parentBoardId?: string | null) => string;
  onUpdateBoard: (boardId: string, updater: (b: MoodBoard) => MoodBoard) => void;
  onDeleteBoard: (boardId: string) => void;
  onJumpToModule?: (mod: ArtModuleId) => void;
  onNotify: (msg: string) => void;
}

const CARD_TONES = [
  { id: '#1A202C', label: 'Obsidiana' },
  { id: '#2B2518', label: 'Creme Escuro' },
  { id: '#162B24', label: 'Bosque' },
  { id: '#1A263D', label: 'Cobalto' },
  { id: '#331C24', label: 'Rosa Sombrio' },
  { id: '#2A1E3B', label: 'Ameixa' },
];

type ToolMode = 'select' | 'pan' | 'connect' | 'draw';

export function MoodBoardView({
  boards,
  activeBoardId,
  galleryItems,
  onSelectBoard,
  onCreateBoard,
  onUpdateBoard,
  onDeleteBoard,
  onJumpToModule,
  onNotify,
}: MoodBoardViewProps) {
  const activeBoard = useMemo(
    () => boards.find((b) => b.id === activeBoardId) || boards[0],
    [boards, activeBoardId]
  );

  const breadcrumbs = useMemo(
    () => (activeBoard ? findMoodBoardPath(boards, activeBoard.id) : []),
    [boards, activeBoard]
  );

  const [tool, setTool] = useState<ToolMode>('select');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [galleryPickerOpen, setGalleryPickerOpen] = useState(false);
  const [drawColor, setDrawColor] = useState('#60A5FA');
  const [liveStroke, setLiveStroke] = useState<Array<{ x: number; y: number }> | null>(null);
  const [newBoardName, setNewBoardName] = useState('');

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<
    | { kind: 'pan'; startX: number; startY: number; origX: number; origY: number }
    | { kind: 'card'; cardId: string; startX: number; startY: number; origX: number; origY: number }
    | null
  >(null);

  if (!activeBoard) return null;

  const selectedCard = activeBoard.cards.find((c) => c.id === selectedCardId) || null;

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 100, y: 100 };
    return {
      x: Math.round((clientX - rect.left - pan.x) / zoom),
      y: Math.round((clientY - rect.top - pan.y) / zoom),
    };
  };

  const addCard = (kind: MoodCardKind, extra?: Partial<MoodCard>) => {
    const count = activeBoard.cards.length;
    const baseX = Math.round((160 - pan.x) / zoom + (count % 4) * 28);
    const baseY = Math.round((120 - pan.y) / zoom + (count % 4) * 28);

    let nestedBoardId: string | undefined;
    if (kind === 'board') {
      nestedBoardId = onCreateBoard(extra?.title || 'Sub-quadro', activeBoard.id);
    }

    const card: MoodCard = {
      id: generateId('mc'),
      kind,
      x: baseX,
      y: baseY,
      width: kind === 'column' ? 290 : kind === 'heading' ? 320 : 240,
      height: kind === 'column' ? 380 : undefined,
      title:
        extra?.title ??
        (kind === 'note'
          ? 'Nova nota'
          : kind === 'column'
          ? 'Coluna de ideias'
          : kind === 'image'
          ? 'Referência visual'
          : kind === 'link'
          ? 'Link / Módulo'
          : kind === 'todo'
          ? 'Checklist'
          : kind === 'board'
          ? 'Sub-quadro'
          : 'Título da seção'),
      content: extra?.content ?? (kind === 'note' ? 'Escreva ideias, paleta ou composição...' : ''),
      color: extra?.color ?? '#1A202C',
      imageUrl: extra?.imageUrl,
      linkUrl: extra?.linkUrl,
      todos:
        kind === 'todo'
          ? [
              { id: generateId('td'), text: 'Explorar silhuetas', done: false },
              { id: generateId('td'), text: 'Definir iluminação', done: false },
            ]
          : undefined,
      nestedBoardId,
      order: count,
    };

    onUpdateBoard(activeBoard.id, (b) => ({
      ...b,
      cards: [...b.cards, card],
      updatedAt: new Date().toISOString(),
    }));
    setSelectedCardId(card.id);
  };

  const updateCard = (cardId: string, updater: (c: MoodCard) => MoodCard) => {
    onUpdateBoard(activeBoard.id, (b) => ({
      ...b,
      cards: b.cards.map((c) => (c.id === cardId ? updater(c) : c)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const removeCard = (cardId: string) => {
    onUpdateBoard(activeBoard.id, (b) => ({
      ...b,
      cards: b.cards.filter((c) => c.id !== cardId),
      connectors: b.connectors.filter((cn) => cn.fromId !== cardId && cn.toId !== cardId),
      updatedAt: new Date().toISOString(),
    }));
    if (selectedCardId === cardId) setSelectedCardId(null);
  };

  const handleStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-mood-card]') && tool !== 'pan') return;

    if (tool === 'draw') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setLiveStroke([pt]);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (tool === 'pan' || e.button === 1 || !target.closest('[data-mood-card]')) {
      setSelectedCardId(null);
      setConnectFromId(null);
      dragRef.current = {
        kind: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (tool === 'draw' && liveStroke) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setLiveStroke((prev) => (prev ? [...prev, pt] : [pt]));
      return;
    }
    const dr = dragRef.current;
    if (!dr) return;
    if (dr.kind === 'pan') {
      setPan({
        x: dr.origX + (e.clientX - dr.startX),
        y: dr.origY + (e.clientY - dr.startY),
      });
    } else if (dr.kind === 'card') {
      const dx = (e.clientX - dr.startX) / zoom;
      const dy = (e.clientY - dr.startY) / zoom;
      updateCard(dr.cardId, (c) => ({
        ...c,
        x: Math.round(dr.origX + dx),
        y: Math.round(dr.origY + dy),
      }));
    }
  };

  const handleStagePointerUp = () => {
    if (tool === 'draw' && liveStroke && liveStroke.length >= 2) {
      const stroke = { id: generateId('st'), color: drawColor, width: 3, points: liveStroke };
      onUpdateBoard(activeBoard.id, (b) => ({
        ...b,
        strokes: [...b.strokes, stroke],
        updatedAt: new Date().toISOString(),
      }));
    }
    setLiveStroke(null);
    dragRef.current = null;
  };

  const handleCardPointerDown = (e: PointerEvent<HTMLDivElement>, card: MoodCard) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
    e.stopPropagation();

    if (tool === 'connect') {
      if (!connectFromId) {
        setConnectFromId(card.id);
      } else if (connectFromId !== card.id) {
        const conn: MoodConnector = {
          id: generateId('mconn'),
          fromId: connectFromId,
          toId: card.id,
          color: '#60A5FA',
        };
        onUpdateBoard(activeBoard.id, (b) => ({
          ...b,
          connectors: [...b.connectors, conn],
          updatedAt: new Date().toISOString(),
        }));
        setConnectFromId(null);
        setTool('select');
      }
      return;
    }

    setSelectedCardId(card.id);
    dragRef.current = {
      kind: 'card',
      cardId: card.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: card.x,
      origY: card.y,
    };
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--cg-bg)]">
      {/* Top Milanote-style bar */}
      <div className="px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {breadcrumbs.length > 1 && (
            <button
              type="button"
              onClick={() => onSelectBoard(breadcrumbs[breadcrumbs.length - 2].id)}
              className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              title="Voltar ao quadro anterior"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="flex items-center gap-1 text-xs overflow-x-auto">
            {breadcrumbs.map((b, idx) => (
              <div key={b.id} className="flex items-center gap-1 shrink-0">
                {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />}
                <button
                  type="button"
                  onClick={() => onSelectBoard(b.id)}
                  className={`px-2 py-1 rounded-md font-medium ${
                    b.id === activeBoard.id
                      ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  {b.name}
                </button>
              </div>
            ))}
          </div>

          <select
            value={activeBoard.id}
            onChange={(e) => onSelectBoard(e.target.value)}
            aria-label="Selecionar quadro"
            className="ml-2 px-2 py-1 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
          >
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newBoardName.trim()) return;
              const id = onCreateBoard(newBoardName.trim(), null);
              onSelectBoard(id);
              setNewBoardName('');
            }}
            className="hidden md:flex items-center gap-1"
          >
            <input
              type="text"
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              placeholder="Novo quadro..."
              className="w-28 px-2 py-1 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
            />
            <button
              type="submit"
              title="Criar quadro"
              className="p-1.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-[var(--cg-ink)]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>

          {boards.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteBoard(activeBoard.id)}
              title="Excluir quadro atual"
              className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Tools & Zoom */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
            {[
              { id: 'select' as const, icon: MousePointer2, label: 'Selecionar e mover' },
              { id: 'pan' as const, icon: Hand, label: 'Mover quadro infinito' },
              { id: 'connect' as const, icon: Spline, label: 'Conectar cartões' },
              { id: 'draw' as const, icon: PenTool, label: 'Traço livre' },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  onClick={() => {
                    setTool(t.id);
                    setConnectFromId(null);
                  }}
                  className={`p-1.5 rounded-md transition-colors ${
                    tool === t.id
                      ? 'bg-[var(--cg-accent)] text-white'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          {tool === 'draw' && (
            <input
              type="color"
              value={drawColor}
              onChange={(e) => setDrawColor(e.target.value)}
              aria-label="Cor do traço"
              className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
            />
          )}

          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.15).toFixed(2))))}
              aria-label="Reduzir zoom"
            >
              <ZoomOut className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
            </button>
            <span className="font-mono tabular-nums w-11 text-center text-[var(--cg-ink)]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              aria-label="Aumentar zoom"
            >
              <ZoomIn className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Milanote Left Dock + Infinite Canvas + Card Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Milanote Palette Dock */}
        <aside className="w-14 sm:w-44 shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-surface)] p-2 flex flex-col gap-1.5 overflow-y-auto">
          <div className="hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)] px-2 py-1">
            Adicionar ao Quadro
          </div>
          {[
            { kind: 'note' as const, icon: StickyNote, label: 'Nota' },
            { kind: 'column' as const, icon: Columns, label: 'Coluna' },
            { kind: 'todo' as const, icon: CheckSquare, label: 'Checklist' },
            { kind: 'link' as const, icon: Link2, label: 'Link / Módulo' },
            { kind: 'board' as const, icon: FolderKanban, label: 'Sub-quadro' },
            { kind: 'heading' as const, icon: Heading2, label: 'Título' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.kind}
                type="button"
                onClick={() => addCard(item.kind)}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] text-xs text-[var(--cg-ink)] transition-colors"
                title={item.label}
              >
                <Icon className="w-4 h-4 text-[var(--cg-accent-text)] shrink-0" />
                <span className="hidden sm:inline truncate">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setGalleryPickerOpen(true)}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] text-xs text-[var(--cg-ink)] transition-colors"
            title="Imagem da Galeria"
          >
            <ImagePlus className="w-4 h-4 text-[#34D399] shrink-0" />
            <span className="hidden sm:inline truncate">Da Galeria</span>
          </button>

          <button
            type="button"
            onClick={() => setMediaOpen(true)}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] text-xs text-[var(--cg-ink)] transition-colors"
            title="Pinterest / Upload"
          >
            <ImagePlus className="w-4 h-4 text-[#FB7185] shrink-0" />
            <span className="hidden sm:inline truncate">Pinterest / Foto</span>
          </button>

          {activeBoard.strokes.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onUpdateBoard(activeBoard.id, (b) => ({
                  ...b,
                  strokes: [],
                  updatedAt: new Date().toISOString(),
                }))
              }
              className="mt-auto px-2 py-1.5 rounded-lg border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
            >
              Limpar traços
            </button>
          )}
        </aside>

        {/* Infinite Board Stage */}
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPaste={(e) => {
            const items = e.clipboardData?.items;
            if (!items) return;
            for (const it of Array.from(items)) {
              if (it.type.startsWith('image/')) {
                const file = it.getAsFile();
                if (!file) continue;
                const reader = new FileReader();
                reader.onload = () => {
                  addCard('image', {
                    title: file.name || 'Imagem colada',
                    imageUrl: String(reader.result || ''),
                  });
                  onNotify('Imagem colada no MoodBoard.');
                };
                reader.readAsDataURL(file);
              }
            }
          }}
          className={`flex-1 relative overflow-hidden select-none bg-[#0D1117] ${
            tool === 'pan' ? 'cursor-grab' : tool === 'draw' ? 'cursor-crosshair' : 'cursor-default'
          }`}
          style={{
            backgroundImage: 'radial-gradient(rgba(148,163,184,0.16) 1px, transparent 1px)',
            backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        >
          {tool === 'connect' && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[var(--cg-accent)] text-white text-xs shadow-lg">
              {connectFromId ? 'Clique no cartão de destino' : 'Clique no cartão de origem'}
            </div>
          )}

          <div
            className="absolute inset-0 origin-top-left"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          >
            {/* SVG Layer for Connectors & Freehand Strokes */}
            <svg className="overflow-visible absolute top-0 left-0 w-1 h-1 pointer-events-none">
              {activeBoard.connectors.map((conn) => {
                const from = activeBoard.cards.find((c) => c.id === conn.fromId);
                const to = activeBoard.cards.find((c) => c.id === conn.toId);
                if (!from || !to) return null;
                const x1 = from.x + from.width / 2;
                const y1 = from.y + 44;
                const x2 = to.x + to.width / 2;
                const y2 = to.y + 44;
                return (
                  <g key={conn.id}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={conn.color || '#60A5FA'}
                      strokeWidth={2}
                      strokeDasharray={conn.dashed ? '6 4' : undefined}
                    />
                    <circle cx={x2} cy={y2} r={4} fill={conn.color || '#60A5FA'} />
                  </g>
                );
              })}

              {activeBoard.strokes.map((st) => {
                const d = st.points
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                  .join(' ');
                return (
                  <path
                    key={st.id}
                    d={d}
                    fill="none"
                    stroke={st.color}
                    strokeWidth={st.width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              })}

              {liveStroke && liveStroke.length >= 2 && (
                <path
                  d={liveStroke.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')}
                  fill="none"
                  stroke={drawColor}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>

            {/* Cards */}
            {activeBoard.cards.map((card) => {
              const isSelected = selectedCardId === card.id;
              const isConnectSource = connectFromId === card.id;
              return (
                <div
                  key={card.id}
                  data-mood-card
                  onPointerDown={(e) => handleCardPointerDown(e, card)}
                  style={{
                    left: card.x,
                    top: card.y,
                    width: card.width,
                    minHeight: card.height,
                    backgroundColor: card.kind === 'heading' ? 'transparent' : card.color,
                  }}
                  className={`absolute rounded-xl transition-shadow ${
                    card.kind === 'heading'
                      ? 'px-2 py-1'
                      : 'border p-3 shadow-lg'
                  } ${
                    isConnectSource
                      ? 'border-[#F59E0B] ring-2 ring-[#F59E0B]/40'
                      : isSelected
                      ? 'border-[var(--cg-accent)] ring-2 ring-[var(--cg-accent)]/35'
                      : 'border-white/12 hover:border-white/25'
                  }`}
                >
                  {card.kind === 'heading' ? (
                    <input
                      type="text"
                      value={card.title}
                      onChange={(e) =>
                        updateCard(card.id, (c) => ({ ...c, title: e.target.value }))
                      }
                      className="w-full bg-transparent text-xl font-editorial font-semibold text-white outline-none"
                    />
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <input
                          type="text"
                          value={card.title}
                          onChange={(e) =>
                            updateCard(card.id, (c) => ({ ...c, title: e.target.value }))
                          }
                          className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => removeCard(card.id)}
                          aria-label="Remover cartão"
                          className="text-white/40 hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      {card.kind === 'image' && card.imageUrl && (
                        <img
                          src={card.imageUrl}
                          alt={card.title}
                          draggable={false}
                          className="w-full max-h-60 object-cover rounded-lg mb-2"
                        />
                      )}

                      {card.kind === 'board' && card.nestedBoardId && (
                        <button
                          type="button"
                          onClick={() => onSelectBoard(card.nestedBoardId!)}
                          className="w-full py-2 px-3 rounded-lg bg-black/30 hover:bg-black/50 border border-white/10 text-xs text-[var(--cg-accent-text)] flex items-center justify-between"
                        >
                          <span>Abrir sub-quadro</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {card.kind === 'todo' && (
                        <div className="space-y-1.5">
                          {(card.todos || []).map((td) => (
                            <label key={td.id} className="flex items-center gap-2 text-xs text-white/90">
                              <input
                                type="checkbox"
                                checked={td.done}
                                onChange={(e) =>
                                  updateCard(card.id, (c) => ({
                                    ...c,
                                    todos: (c.todos || []).map((item) =>
                                      item.id === td.id ? { ...item, done: e.target.checked } : item
                                    ),
                                  }))
                                }
                              />
                              <input
                                type="text"
                                value={td.text}
                                onChange={(e) =>
                                  updateCard(card.id, (c) => ({
                                    ...c,
                                    todos: (c.todos || []).map((item) =>
                                      item.id === td.id ? { ...item, text: e.target.value } : item
                                    ),
                                  }))
                                }
                                className={`flex-1 bg-transparent outline-none ${
                                  td.done ? 'line-through opacity-50' : ''
                                }`}
                              />
                            </label>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              updateCard(card.id, (c) => ({
                                ...c,
                                todos: [
                                  ...(c.todos || []),
                                  { id: generateId('td'), text: 'Nova tarefa', done: false },
                                ],
                              }))
                            }
                            className="text-[11px] text-[var(--cg-accent-text)] hover:underline"
                          >
                            + Adicionar item
                          </button>
                        </div>
                      )}

                      {card.kind === 'link' && (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={card.linkUrl || ''}
                            onChange={(e) =>
                              updateCard(card.id, (c) => ({ ...c, linkUrl: e.target.value }))
                            }
                            placeholder="https://..."
                            className="w-full px-2 py-1 text-[11px] rounded bg-black/30 border border-white/10 text-white/90"
                          />
                          <select
                            value={card.linkedModule || ''}
                            onChange={(e) =>
                              updateCard(card.id, (c) => ({
                                ...c,
                                linkedModule: (e.target.value || undefined) as ArtModuleId | undefined,
                              }))
                            }
                            className="w-full px-2 py-1 text-[11px] rounded bg-black/30 border border-white/10 text-white/90"
                          >
                            <option value="">Sem vínculo de módulo</option>
                            {ART_MODULES.map((m) => (
                              <option key={m.id} value={m.id}>
                                Vincular: {m.label}
                              </option>
                            ))}
                          </select>
                          {card.linkedModule && onJumpToModule && (
                            <button
                              type="button"
                              onClick={() => onJumpToModule(card.linkedModule!)}
                              className="w-full py-1 text-[11px] rounded bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]"
                            >
                              Abrir módulo vinculado
                            </button>
                          )}
                        </div>
                      )}

                      {(card.kind === 'note' || card.kind === 'column' || card.kind === 'image') && (
                        <textarea
                          rows={card.kind === 'column' ? 7 : card.kind === 'image' ? 2 : 4}
                          value={card.content}
                          onChange={(e) =>
                            updateCard(card.id, (c) => ({ ...c, content: e.target.value }))
                          }
                          placeholder={
                            card.kind === 'column'
                              ? 'Organize lista, notas ou ideias em coluna...'
                              : 'Escreva aqui...'
                          }
                          className="w-full bg-black/20 rounded-lg p-2 text-xs text-white/85 outline-none resize-y"
                        />
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Card Quick Style Inspector */}
        {selectedCard && (
          <aside className="w-60 shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-surface)] p-3.5 space-y-4 overflow-y-auto text-xs">
            <div className="font-semibold text-[var(--cg-ink)]">Propriedades do cartão</div>
            <div className="space-y-1">
              <label className="text-[11px] text-[var(--cg-ink-muted)] block">Cor do cartão</label>
              <div className="flex flex-wrap gap-1.5">
                {CARD_TONES.map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    title={tone.label}
                    onClick={() => updateCard(selectedCard.id, (c) => ({ ...c, color: tone.id }))}
                    className={`w-6 h-6 rounded-full border-2 ${
                      selectedCard.color === tone.id ? 'border-white' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: tone.id }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-[var(--cg-ink-muted)] flex justify-between">
                <span>Largura</span>
                <span className="font-mono">{selectedCard.width}px</span>
              </label>
              <input
                type="range"
                min={180}
                max={480}
                step={10}
                value={selectedCard.width}
                onChange={(e) =>
                  updateCard(selectedCard.id, (c) => ({ ...c, width: Number(e.target.value) }))
                }
                className="w-full accent-[var(--cg-accent)]"
              />
            </div>

            <button
              type="button"
              onClick={() => removeCard(selectedCard.id)}
              className="w-full py-1.5 rounded-lg border border-[#5C2327] text-[#FCA5A5] hover:bg-[#3B181C]"
            >
              Excluir cartão
            </button>
          </aside>
        )}
      </div>

      {/* Gallery Image Picker Modal */}
      {galleryPickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setGalleryPickerOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between">
              <span className="text-sm font-semibold text-[var(--cg-ink)]">
                Escolher imagem da Galeria
              </span>
              <button
                type="button"
                onClick={() => setGalleryPickerOpen(false)}
                className="text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                Fechar
              </button>
            </div>
            <div className="p-4 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {galleryItems.filter((i) => i.kind === 'image' && i.thumbDataUrl).length === 0 ? (
                <div className="col-span-full py-12 text-center text-xs text-[var(--cg-ink-muted)]">
                  Nenhuma imagem na galeria ainda.
                </div>
              ) : (
                galleryItems
                  .filter((i) => i.kind === 'image' && i.thumbDataUrl)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        addCard('image', {
                          title: item.name,
                          imageUrl: item.thumbDataUrl,
                        });
                        setGalleryPickerOpen(false);
                      }}
                      className="aspect-square rounded-xl overflow-hidden border border-[var(--cg-border)] hover:border-[var(--cg-accent)] bg-black/20"
                    >
                      <img
                        src={item.thumbDataUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      <MediaImportModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        multiple
        title="Adicionar imagens ao MoodBoard"
        onImport={(items) => {
          items.forEach((it, idx) => {
            addCard('image', {
              title: it.name,
              imageUrl: it.dataUrl,
              x: 160 + idx * 40,
            });
          });
        }}
      />
    </div>
  );
}
