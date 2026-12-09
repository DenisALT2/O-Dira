import { useRef, useState, type FormEvent, type MouseEvent } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  ArrowUpToLine,
  BookOpen,
  Circle,
  Copy,
  Eraser,
  FileOutput,
  Frame,
  Hand,
  Layers,
  Maximize,
  MousePointer2,
  Pen,
  Plus,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AppSettings,
  BoardConnector,
  BoardItem,
  BoardStroke,
  StickyTone,
  VaultNote,
  Whiteboard,
} from '../types/vault';
import { ENTITY_TYPE_LABELS } from '../types/vault';
import {
  generateId,
  getItemsInsideFrame,
  getStrokesInsideFrame,
  snapCoord,
} from '../utils/vaultLogic';
import { getEntitySingular } from '../data/settingsDefaults';
import { useContextMenu, type ContextMenuEntry } from './ContextMenu';

interface WhiteboardViewProps {
  universeId: string;
  boards: Whiteboard[];
  notes: VaultNote[];
  settings?: AppSettings;
  onUpdateBoard: (boardId: string, updater: (board: Whiteboard) => Whiteboard) => void;
  onCreateBoard: (board: Whiteboard) => void;
  onSelectNote: (noteId: string) => void;
  onPromoteStickyToNote: (text: string) => string;
}

type BoardTool = 'select' | 'pan' | 'pen' | 'eraser' | 'connect';

const STICKY_STYLES: Record<StickyTone, string> = {
  ivory: 'bg-[#FEFCE8] border-[#E5DEC3] text-[#292524] dark:bg-[#2B281B] dark:border-[#4A442C] dark:text-[#FEF9C3]',
  ice: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A] dark:bg-[#192336] dark:border-[#2E4263] dark:text-[#DBEAFE]',
  sage: 'bg-[#F0FDF4] border-[#BBF7D0] text-[#14532D] dark:bg-[#172820] dark:border-[#2B4A3A] dark:text-[#DCFCE7]',
  ochre: 'bg-[#FFFBEB] border-[#FDE68A] text-[#78350F] dark:bg-[#2E2516] dark:border-[#544224] dark:text-[#FEF3C7]',
  rose: 'bg-[#FFF1F2] border-[#FECDD3] text-[#881337] dark:bg-[#2E1A20] dark:border-[#522D38] dark:text-[#FFE4E6]',
};

const TONE_SWATCH_HEX: Record<StickyTone, string> = {
  ivory: '#E5DEC3',
  ice: '#93C5FD',
  sage: '#86EFAC',
  ochre: '#FCD34D',
  rose: '#FDA4AF',
};

const TONE_LABELS: Record<StickyTone, string> = {
  ivory: 'Marfim',
  ice: 'Azul-gelo',
  sage: 'Sálvia',
  ochre: 'Ocre',
  rose: 'Rosa',
};

const PEN_COLORS = ['#1D4ED8', '#111827', '#B91C1C', '#15803D', '#B45309', '#6D28D9'];

interface DragState {
  id: string;
  isFrame: boolean;
  sx: number;
  sy: number;
  ox: number;
  oy: number;
  childOffsets: Array<{ id: string; ox: number; oy: number }>;
  strokeOffsets: Array<{ id: string; points: Array<{ x: number; y: number }> }>;
  initialBoard: Whiteboard;
  pushedUndo: boolean;
}

interface ResizeState {
  id: string;
  sx: number;
  sy: number;
  ow: number;
  oh: number;
  initialBoard: Whiteboard;
  pushedUndo: boolean;
}

export function WhiteboardView({
  universeId,
  boards,
  notes,
  settings,
  onUpdateBoard,
  onCreateBoard,
  onSelectNote,
  onPromoteStickyToNote,
}: WhiteboardViewProps) {
  const { openMenu } = useContextMenu();
  const [activeBoardId, setActiveBoardId] = useState(boards[0]?.id || '');
  const [tool, setTool] = useState<BoardTool>('select');
  const [zoom, setZoom] = useState(0.88);
  const [pan, setPan] = useState({ x: 36, y: 24 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [penColor, setPenColor] = useState('#1D4ED8');
  const [penWidth, setPenWidth] = useState(2.4);
  const [liveStroke, setLiveStroke] = useState<Array<{ x: number; y: number }> | null>(null);
  const [undoStack, setUndoStack] = useState<Whiteboard[]>([]);

  const [panning, setPanning] = useState<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const [dragging, setDragging] = useState<DragState | null>(null);
  const [resizing, setResizing] = useState<ResizeState | null>(null);

  const [notePickerOpen, setNotePickerOpen] = useState(false);
  const [notePickerPos, setNotePickerPos] = useState<{ x: number; y: number } | null>(null);
  const [newBoardOpen, setNewBoardOpen] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [boardError, setBoardError] = useState('');

  const viewportRef = useRef<HTMLDivElement>(null);
  const activeBoard = boards.find((b) => b.id === activeBoardId) || boards[0] || null;
  const selectedItem = activeBoard?.items.find((i) => i.id === selectedId) || null;

  const dragGroupMovesChildren = settings?.whiteboard.dragGroupMovesChildren !== false;
  const snapEnabled = Boolean(settings?.whiteboard.snapToGrid);
  const gridSize = settings?.whiteboard.gridSize || 20;
  const showFloatingDock = settings?.whiteboard.showFloatingDock !== false;
  const showCounts = settings?.whiteboard.showCounts !== false;
  const enableFreehand = settings?.whiteboard.enableFreehand !== false;
  const enableConnectorLabels = settings?.whiteboard.enableConnectorLabels !== false;

  const commitChange = (updater: (b: Whiteboard) => Whiteboard) => {
    if (!activeBoard) return;
    setUndoStack((prev) => [...prev.slice(-19), activeBoard]);
    onUpdateBoard(activeBoard.id, updater);
  };

  const handleUndo = () => {
    if (!activeBoard || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    onUpdateBoard(activeBoard.id, () => prev);
  };

  const clientToWorld = (clientX: number, clientY: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return { x: 200, y: 200 };
    return {
      x: snapCoord((clientX - rect.left - pan.x) / zoom, snapEnabled, gridSize),
      y: snapCoord((clientY - rect.top - pan.y) / zoom, snapEnabled, gridSize),
    };
  };

  const addItem = (item: Omit<BoardItem, 'id'>) => {
    if (!activeBoard) return;
    const created: BoardItem = { ...item, id: generateId('wi') };
    commitChange((b) => ({ ...b, items: [...b.items, created] }));
    setSelectedId(created.id);
    setTool('select');
  };

  const centerOffset = () => {
    const rect = viewportRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - pan.x) / zoom : 360;
    const cy = rect ? (rect.height / 2 - pan.y) / zoom : 240;
    const jitter = ((activeBoard?.items.length || 0) % 5) * 18;
    return {
      x: snapCoord(cx - 100 + jitter, snapEnabled, gridSize),
      y: snapCoord(cy - 60 + jitter, snapEnabled, gridSize),
    };
  };

  const handleClusterStickies = () => {
    if (!activeBoard) return;
    const stickies = activeBoard.items.filter((i) => i.kind === 'sticky');
    if (stickies.length === 0) return;
    const groups = new Map<StickyTone, BoardItem[]>();
    for (const s of stickies) {
      const tone = s.tone || 'ivory';
      const arr = groups.get(tone) || [];
      arr.push(s);
      groups.set(tone, arr);
    }
    const posMap = new Map<string, { x: number; y: number }>();
    let col = 0;
    for (const [, list] of groups.entries()) {
      list.forEach((item, rowIdx) => {
        posMap.set(item.id, { x: 80 + col * 245, y: 90 + rowIdx * 125 });
      });
      col++;
    }
    commitChange((b) => ({
      ...b,
      items: b.items.map((item) => {
        const p = posMap.get(item.id);
        return p ? { ...item, x: p.x, y: p.y } : item;
      }),
    }));
  };

  const duplicateItem = (item: BoardItem, withChildren = false) => {
    if (!activeBoard) return;
    const offset = 36;
    if (item.kind === 'frame' && withChildren) {
      const childIds = new Set(getItemsInsideFrame(item, activeBoard.items));
      const strokeIds = new Set(getStrokesInsideFrame(item, activeBoard.strokes));
      const newFrame: BoardItem = {
        ...item,
        id: generateId('wi'),
        x: item.x + offset,
        y: item.y + offset,
        title: item.title ? `${item.title} (cópia)` : 'Grupo (cópia)',
      };
      const newChildren: BoardItem[] = activeBoard.items
        .filter((it) => childIds.has(it.id))
        .map((it) => ({
          ...it,
          id: generateId('wi'),
          x: it.x + offset,
          y: it.y + offset,
        }));
      const newStrokes: BoardStroke[] = activeBoard.strokes
        .filter((st) => strokeIds.has(st.id))
        .map((st) => ({
          ...st,
          id: generateId('ws'),
          points: st.points.map((p) => ({ x: p.x + offset, y: p.y + offset })),
        }));
      commitChange((b) => ({
        ...b,
        items: [...b.items, newFrame, ...newChildren],
        strokes: [...b.strokes, ...newStrokes],
      }));
      setSelectedId(newFrame.id);
      return;
    }

    const copy: BoardItem = {
      ...item,
      id: generateId('wi'),
      x: item.x + offset,
      y: item.y + offset,
    };
    commitChange((b) => ({ ...b, items: [...b.items, copy] }));
    setSelectedId(copy.id);
  };

  const reorderItem = (itemId: string, toFront: boolean) => {
    if (!activeBoard) return;
    commitChange((b) => {
      const target = b.items.find((i) => i.id === itemId);
      if (!target) return b;
      const rest = b.items.filter((i) => i.id !== itemId);
      return { ...b, items: toFront ? [...rest, target] : [target, ...rest] };
    });
  };

  const deleteItem = (itemId: string) => {
    if (!activeBoard) return;
    commitChange((b) => ({
      ...b,
      items: b.items.filter((i) => i.id !== itemId),
      connectors: b.connectors.filter((c) => c.fromId !== itemId && c.toId !== itemId),
    }));
    if (selectedId === itemId) setSelectedId(null);
  };

  const promoteSticky = (item: BoardItem) => {
    const nid = onPromoteStickyToNote(item.text);
    commitChange((b) => ({
      ...b,
      items: b.items.map((it) =>
        it.id === item.id
          ? { ...it, kind: 'note', linkedNoteId: nid, width: 225, height: 150 }
          : it
      ),
    }));
  };

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (!activeBoard || e.button !== 0) return;
    const isBg = e.target === e.currentTarget || (e.target as HTMLElement).dataset.boardBg === 'true';

    if (tool === 'pen' && enableFreehand) {
      const pt = clientToWorld(e.clientX, e.clientY);
      setLiveStroke([pt]);
      return;
    }

    if (tool === 'pan' || (tool === 'select' && isBg)) {
      if (isBg) setSelectedId(null);
      setPanning({ sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y });
    }
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (liveStroke && tool === 'pen' && enableFreehand) {
      const pt = clientToWorld(e.clientX, e.clientY);
      setLiveStroke((prev) => (prev ? [...prev, pt] : [pt]));
      return;
    }

    if (resizing && activeBoard) {
      const dw = (e.clientX - resizing.sx) / zoom;
      const dh = (e.clientY - resizing.sy) / zoom;
      if (!resizing.pushedUndo && (Math.abs(dw) > 1 || Math.abs(dh) > 1)) {
        setUndoStack((prev) => [...prev.slice(-19), resizing.initialBoard]);
        setResizing((prev) => (prev ? { ...prev, pushedUndo: true } : null));
      }
      const nextW = Math.max(200, snapCoord(resizing.ow + dw, snapEnabled, gridSize));
      const nextH = Math.max(140, snapCoord(resizing.oh + dh, snapEnabled, gridSize));
      onUpdateBoard(activeBoard.id, (b) => ({
        ...b,
        items: b.items.map((it) =>
          it.id === resizing.id ? { ...it, width: nextW, height: nextH } : it
        ),
      }));
      return;
    }

    if (dragging && activeBoard) {
      const rawX = dragging.ox + (e.clientX - dragging.sx) / zoom;
      const rawY = dragging.oy + (e.clientY - dragging.sy) / zoom;
      const nextX = snapCoord(rawX, snapEnabled, gridSize);
      const nextY = snapCoord(rawY, snapEnabled, gridSize);
      const dx = nextX - dragging.ox;
      const dy = nextY - dragging.oy;

      if (!dragging.pushedUndo && (dx !== 0 || dy !== 0)) {
        setUndoStack((prev) => [...prev.slice(-19), dragging.initialBoard]);
        setDragging((prev) => (prev ? { ...prev, pushedUndo: true } : null));
      }

      const childMap = new Map(dragging.childOffsets.map((c) => [c.id, c]));
      const strokeMap = new Map(dragging.strokeOffsets.map((s) => [s.id, s]));

      onUpdateBoard(activeBoard.id, (b) => ({
        ...b,
        items: b.items.map((it) => {
          if (it.id === dragging.id) {
            return { ...it, x: nextX, y: nextY };
          }
          const child = childMap.get(it.id);
          if (child) {
            return { ...it, x: Math.round(child.ox + dx), y: Math.round(child.oy + dy) };
          }
          return it;
        }),
        strokes:
          strokeMap.size > 0
            ? b.strokes.map((st) => {
                const orig = strokeMap.get(st.id);
                if (!orig) return st;
                return {
                  ...st,
                  points: orig.points.map((p) => ({
                    x: Math.round(p.x + dx),
                    y: Math.round(p.y + dy),
                  })),
                };
              })
            : b.strokes,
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

  const handleMouseUp = () => {
    if (liveStroke && liveStroke.length > 1 && activeBoard) {
      const stroke: BoardStroke = {
        id: generateId('ws'),
        color: penColor,
        width: penWidth,
        points: liveStroke,
      };
      commitChange((b) => ({ ...b, strokes: [...b.strokes, stroke] }));
    }
    setLiveStroke(null);
    setDragging(null);
    setResizing(null);
    setPanning(null);
  };

  const handleItemClickForConnect = (itemId: string) => {
    if (!activeBoard || tool !== 'connect') return;
    if (!connectFromId) {
      setConnectFromId(itemId);
      return;
    }
    if (connectFromId !== itemId) {
      const conn: BoardConnector = {
        id: generateId('wc'),
        fromId: connectFromId,
        toId: itemId,
        label: '',
      };
      commitChange((b) => ({ ...b, connectors: [...b.connectors, conn] }));
    }
    setConnectFromId(null);
    setTool('select');
  };

  const updateItem = (id: string, patch: Partial<BoardItem>) => {
    if (!activeBoard) return;
    onUpdateBoard(activeBoard.id, (b) => ({
      ...b,
      items: b.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const openCanvasContextMenu = (e: MouseEvent<HTMLDivElement>) => {
    if (!activeBoard) return;
    const pt = clientToWorld(e.clientX, e.clientY);
    openMenu(
      e,
      [
        {
          id: 'wb_add_sticky',
          label: 'Novo post-it aqui',
          icon: <StickyNote className="w-3.5 h-3.5" />,
          onSelect: () =>
            addItem({
              kind: 'sticky',
              x: pt.x,
              y: pt.y,
              width: 210,
              height: 105,
              tone: 'ochre',
              text: 'Nova anotação...',
            }),
        },
        {
          id: 'wb_add_note',
          label: 'Inserir nota viva aqui',
          icon: <BookOpen className="w-3.5 h-3.5" />,
          onSelect: () => {
            setNotePickerPos(pt);
            setNotePickerOpen(true);
          },
        },
        {
          id: 'wb_add_frame',
          label: 'Nova moldura / grupo aqui',
          icon: <Frame className="w-3.5 h-3.5" />,
          onSelect: () =>
            addItem({
              kind: 'frame',
              x: pt.x,
              y: pt.y,
              width: 380,
              height: 260,
              title: 'Novo grupo',
              text: '',
            }),
        },
        {
          id: 'wb_add_rect',
          label: 'Novo retângulo aqui',
          icon: <Square className="w-3.5 h-3.5" />,
          onSelect: () =>
            addItem({
              kind: 'shape',
              shapeType: 'rect',
              x: pt.x,
              y: pt.y,
              width: 170,
              height: 88,
              text: 'Bloco',
            }),
        },
        {
          id: 'wb_add_ellipse',
          label: 'Nova elipse aqui',
          icon: <Circle className="w-3.5 h-3.5" />,
          onSelect: () =>
            addItem({
              kind: 'shape',
              shapeType: 'ellipse',
              x: pt.x,
              y: pt.y,
              width: 150,
              height: 92,
              text: 'Núcleo',
            }),
        },
        {
          id: 'wb_add_text',
          label: 'Novo texto livre aqui',
          icon: <Type className="w-3.5 h-3.5" />,
          onSelect: () =>
            addItem({
              kind: 'text',
              x: pt.x,
              y: pt.y,
              width: 220,
              height: 44,
              text: 'Título livre',
            }),
        },
        { type: 'divider', id: 'wb_div1' },
        {
          id: 'wb_cluster',
          label: 'Agrupar post-its por cor',
          icon: <Layers className="w-3.5 h-3.5" />,
          onSelect: handleClusterStickies,
        },
        {
          id: 'wb_undo',
          label: 'Desfazer',
          icon: <Undo2 className="w-3.5 h-3.5" />,
          disabled: undoStack.length === 0,
          onSelect: handleUndo,
        },
        {
          id: 'wb_center',
          label: 'Centralizar quadro',
          icon: <Maximize className="w-3.5 h-3.5" />,
          onSelect: () => {
            setZoom(0.88);
            setPan({ x: 36, y: 24 });
          },
        },
      ],
      activeBoard.name
    );
  };

  const openItemContextMenu = (e: MouseEvent, item: BoardItem) => {
    setSelectedId(item.id);
    const entries: ContextMenuEntry[] = [];

    if (item.kind === 'sticky') {
      entries.push(
        {
          type: 'swatches',
          id: `wb_tone_${item.id}`,
          label: 'Cor do post-it',
          swatches: (Object.keys(TONE_SWATCH_HEX) as StickyTone[]).map((tone) => ({
            id: tone,
            title: TONE_LABELS[tone],
            color: TONE_SWATCH_HEX[tone],
            active: (item.tone || 'ivory') === tone,
            onSelect: () => updateItem(item.id, { tone }),
          })),
        },
        {
          id: `wb_promote_${item.id}`,
          label: 'Virar nota real no cofre',
          icon: <FileOutput className="w-3.5 h-3.5" />,
          onSelect: () => promoteSticky(item),
        },
        { type: 'divider', id: `wb_sdiv_${item.id}` }
      );
    }

    if (item.kind === 'note' && item.linkedNoteId) {
      entries.push(
        {
          id: `wb_open_note_${item.id}`,
          label: 'Abrir nota completa',
          icon: <ArrowUpRight className="w-3.5 h-3.5" />,
          onSelect: () => onSelectNote(item.linkedNoteId!),
        },
        { type: 'divider', id: `wb_ndiv_${item.id}` }
      );
    }

    if (item.kind === 'frame') {
      const childCount = activeBoard
        ? getItemsInsideFrame(item, activeBoard.items).length +
          getStrokesInsideFrame(item, activeBoard.strokes).length
        : 0;
      entries.push(
        {
          id: `wb_frame_dup_${item.id}`,
          label:
            childCount > 0
              ? `Duplicar grupo com itens (${childCount})`
              : 'Duplicar grupo',
          icon: <Copy className="w-3.5 h-3.5" />,
          onSelect: () => duplicateItem(item, true),
        },
        {
          id: `wb_frame_widen_${item.id}`,
          label: 'Ampliar moldura (+100px)',
          icon: <Maximize className="w-3.5 h-3.5" />,
          onSelect: () =>
            commitChange((b) => ({
              ...b,
              items: b.items.map((it) =>
                it.id === item.id
                  ? { ...it, width: it.width + 100, height: it.height + 60 }
                  : it
              ),
            })),
        },
        { type: 'divider', id: `wb_fdiv_${item.id}` }
      );
    }

    entries.push(
      {
        id: `wb_conn_${item.id}`,
        label: 'Ligar seta a partir daqui',
        icon: <ArrowRight className="w-3.5 h-3.5" />,
        onSelect: () => {
          setTool('connect');
          setConnectFromId(item.id);
        },
      },
      {
        id: `wb_dup_${item.id}`,
        label: item.kind === 'frame' ? 'Duplicar só a moldura' : 'Duplicar',
        icon: <Copy className="w-3.5 h-3.5" />,
        onSelect: () => duplicateItem(item, false),
      },
      {
        id: `wb_front_${item.id}`,
        label: 'Trazer para frente',
        icon: <ArrowUpToLine className="w-3.5 h-3.5" />,
        onSelect: () => reorderItem(item.id, true),
      },
      {
        id: `wb_back_${item.id}`,
        label: 'Enviar para trás',
        icon: <ArrowDownToLine className="w-3.5 h-3.5" />,
        onSelect: () => reorderItem(item.id, false),
      },
      { type: 'divider', id: `wb_deldiv_${item.id}` },
      {
        id: `wb_del_${item.id}`,
        label: 'Excluir',
        icon: <Trash2 className="w-3.5 h-3.5" />,
        danger: true,
        onSelect: () => deleteItem(item.id),
      }
    );

    const title =
      item.kind === 'frame'
        ? item.title || 'Moldura / Grupo'
        : item.kind === 'sticky'
        ? 'Post-it'
        : item.kind === 'note'
        ? 'Nota viva'
        : item.kind === 'shape'
        ? 'Forma'
        : 'Texto livre';

    openMenu(e, entries, title);
  };

  const handleCreateBoardSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newBoardName.trim()) {
      setBoardError('Informe o nome do quadro.');
      return;
    }
    const created: Whiteboard = {
      id: generateId('wb'),
      universeId,
      name: newBoardName.trim(),
      description: '',
      items: [],
      connectors: [],
      strokes: [],
      updatedAt: new Date().toISOString(),
    };
    onCreateBoard(created);
    setActiveBoardId(created.id);
    setSelectedId(null);
    setNewBoardName('');
    setBoardError('');
    setNewBoardOpen(false);
  };

  const renderStrokePath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return '';
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  };

  // Order larger frames behind smaller nested frames, and all frames behind cards
  const orderedItems = activeBoard
    ? [
        ...activeBoard.items
          .filter((i) => i.kind === 'frame')
          .sort((a, b) => b.width * b.height - a.width * a.height),
        ...activeBoard.items.filter((i) => i.kind !== 'frame'),
      ]
    : [];

  const dockTools = (
    [
      { id: 'select', label: 'Selecionar', icon: MousePointer2 },
      { id: 'pan', label: 'Mover tela', icon: Hand },
      { id: 'connect', label: 'Seta', icon: ArrowRight },
      ...(enableFreehand
        ? [
            { id: 'pen' as const, label: 'Desenho', icon: Pen },
            { id: 'eraser' as const, label: 'Apagar traço', icon: Eraser },
          ]
        : [{ id: 'eraser' as const, label: 'Apagar seta', icon: Eraser }]),
    ] as const
  );

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header Toolbar */}
      <div className="px-5 py-3 border-b border-[#E2E5EA] dark:border-[#242A35] bg-white dark:bg-[#141820] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {boards.length > 0 ? (
            <select
              value={activeBoard?.id || ''}
              aria-label="Selecionar quadro branco"
              onChange={(e) => {
                setActiveBoardId(e.target.value);
                setSelectedId(null);
                setUndoStack([]);
              }}
              className="font-editorial text-xl font-semibold bg-transparent text-[#111827] dark:text-[#F8FAFC] focus:outline-none cursor-pointer max-w-full"
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id} className="bg-white dark:bg-[#161B22] text-sm font-sans">
                  {b.name}
                </option>
              ))}
            </select>
          ) : (
            <h1 className="font-editorial text-xl font-semibold text-[#111827] dark:text-[#F8FAFC]">
              Quadro Branco
            </h1>
          )}
          {activeBoard && showCounts && (
            <p className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
              {activeBoard.items.length === 0 &&
              activeBoard.connectors.length === 0 &&
              activeBoard.strokes.length === 0
                ? 'Quadro vazio'
                : [
                    activeBoard.items.length > 0 &&
                      `${activeBoard.items.length} ${
                        activeBoard.items.length === 1 ? 'item' : 'itens'
                      }`,
                    activeBoard.connectors.length > 0 &&
                      `${activeBoard.connectors.length} ${
                        activeBoard.connectors.length === 1 ? 'conexão' : 'conexões'
                      }`,
                    activeBoard.strokes.length > 0 &&
                      `${activeBoard.strokes.length} ${
                        activeBoard.strokes.length === 1 ? 'traço' : 'traços'
                      }`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeBoard && (
            <>
              <button
                type="button"
                onClick={() => {
                  const c = centerOffset();
                  addItem({
                    kind: 'sticky',
                    x: c.x,
                    y: c.y,
                    width: 210,
                    height: 105,
                    tone: 'ochre',
                    text: '',
                  });
                }}
                title="Novo post-it"
                aria-label="Novo post-it"
                className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] transition-colors"
              >
                <StickyNote className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setNotePickerPos(null);
                  setNotePickerOpen(true);
                }}
                title="Inserir nota viva"
                aria-label="Inserir nota viva"
                className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const c = centerOffset();
                  addItem({
                    kind: 'frame',
                    x: c.x - 80,
                    y: c.y - 60,
                    width: 380,
                    height: 260,
                    title: 'Grupo',
                    text: '',
                  });
                }}
                title="Nova moldura / grupo"
                aria-label="Nova moldura"
                className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] transition-colors"
              >
                <Frame className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const c = centerOffset();
                  addItem({
                    kind: 'shape',
                    shapeType: 'rect',
                    x: c.x,
                    y: c.y,
                    width: 170,
                    height: 88,
                    text: '',
                  });
                }}
                title="Inserir retângulo"
                aria-label="Inserir retângulo"
                className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] transition-colors"
              >
                <Square className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const c = centerOffset();
                  addItem({
                    kind: 'shape',
                    shapeType: 'ellipse',
                    x: c.x,
                    y: c.y,
                    width: 150,
                    height: 92,
                    text: '',
                  });
                }}
                title="Inserir elipse"
                aria-label="Inserir elipse"
                className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] transition-colors"
              >
                <Circle className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const c = centerOffset();
                  addItem({
                    kind: 'text',
                    x: c.x,
                    y: c.y,
                    width: 220,
                    height: 44,
                    text: '',
                  });
                }}
                title="Inserir texto livre"
                aria-label="Inserir texto livre"
                className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] transition-colors"
              >
                <Type className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleClusterStickies}
                title="Agrupar post-its por cor"
                aria-label="Agrupar post-its por cor"
                className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                aria-label="Desfazer ação no quadro"
                title="Desfazer"
                className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] disabled:opacity-35 transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setNewBoardOpen(true)}
            title="Novo quadro"
            aria-label="Novo quadro branco"
            className="p-2 text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Empty boards state */}
      {!activeBoard && (
        <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-3 bg-[#0E1116]">
          <Frame className="w-8 h-8 text-[#94A3B8] opacity-50" />
          <button
            type="button"
            onClick={() => setNewBoardOpen(true)}
            title="Novo quadro"
            aria-label="Criar primeiro quadro"
            className="w-10 h-10 inline-flex items-center justify-center text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Infinite Spatial Canvas */}
      {activeBoard && (
        <div
          ref={viewportRef}
          data-testid="whiteboard-canvas"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onContextMenu={openCanvasContextMenu}
          onWheel={(e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.08 : -0.08;
            setZoom((z) => Math.max(0.4, Math.min(2, +(z + delta).toFixed(2))));
          }}
          className={`relative flex-1 overflow-hidden bg-[#F5F6F8] dark:bg-[#0D1117] board-grid-light dark:board-grid-dark [background-size:22px_22px] ${
            tool === 'pen'
              ? 'cursor-crosshair'
              : tool === 'pan' || panning
              ? 'cursor-grabbing'
              : tool === 'connect'
              ? 'cursor-pointer'
              : 'cursor-default'
          }`}
        >
          {/* Floating Center Mode Dock */}
          {showFloatingDock && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 p-1 bg-white/95 dark:bg-[#161B22]/95 border border-[#DDE1E7] dark:border-[#2A313D] rounded-xl shadow-md">
              {dockTools.map((t) => {
                const Icon = t.icon;
                const active = tool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTool(t.id);
                      setConnectFromId(null);
                    }}
                    title={t.label}
                    aria-label={t.label}
                    className={`p-2 rounded-lg transition-colors ${
                      active
                        ? 'bg-[#1D4ED8] text-white'
                        : 'text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#242B37]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}

              {tool === 'pen' && enableFreehand && (
                <div className="flex items-center gap-1 pl-2 ml-1 border-l border-[#E2E5EA] dark:border-[#2A313D]">
                  {PEN_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Cor de traço ${c}`}
                      onClick={() => setPenColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-4 h-4 rounded-full border ${
                        penColor === c ? 'ring-2 ring-offset-1 ring-[#1D4ED8]' : 'border-black/20'
                      }`}
                    />
                  ))}
                  <select
                    value={penWidth}
                    aria-label="Espessura do traço"
                    onChange={(e) => setPenWidth(Number(e.target.value))}
                    className="ml-1 text-[11px] bg-transparent font-mono focus:outline-none"
                  >
                    <option value={1.6}>Fino</option>
                    <option value={2.4}>Médio</option>
                    <option value={4.5}>Grosso</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Contextual bar for Selected Item */}
          {selectedItem && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 bg-white/95 dark:bg-[#161B22]/95 border border-[#DDE1E7] dark:border-[#2A313D] rounded-xl shadow-lg text-xs">
              {selectedItem.kind === 'sticky' && (
                <>
                  <div className="flex items-center gap-1">
                    {(Object.keys(STICKY_STYLES) as StickyTone[]).map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => updateItem(selectedItem.id, { tone })}
                        title={TONE_LABELS[tone]}
                        aria-label={`Mudar cor para ${TONE_LABELS[tone]}`}
                        className={`px-1.5 py-0.5 text-[10px] rounded border ${STICKY_STYLES[tone]} ${
                          selectedItem.tone === tone ? 'ring-1 ring-[#1D4ED8]' : ''
                        }`}
                      >
                        {TONE_LABELS[tone][0]}
                      </button>
                    ))}
                  </div>
                  <span className="h-4 w-px bg-[#E2E5EA] dark:bg-[#2A313D]" />
                  <button
                    type="button"
                    onClick={() => promoteSticky(selectedItem)}
                    className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                  >
                    <FileOutput className="w-3.5 h-3.5" />
                    Virar nota real
                  </button>
                </>
              )}
              {selectedItem.kind === 'frame' && (
                <>
                  <span className="text-[11px] text-[#525B6B] dark:text-[#94A3B8] whitespace-nowrap">
                    {(() => {
                      const n =
                        getItemsInsideFrame(selectedItem, activeBoard.items).length +
                        getStrokesInsideFrame(selectedItem, activeBoard.strokes).length;
                      return n === 0
                        ? 'Grupo vazio'
                        : `${n} ${n === 1 ? 'item dentro' : 'itens dentro'}`;
                    })()}
                  </span>
                  <span className="h-4 w-px bg-[#E2E5EA] dark:bg-[#2A313D]" />
                  <button
                    type="button"
                    onClick={() => duplicateItem(selectedItem, true)}
                    className="inline-flex items-center gap-1 text-[#374151] dark:text-[#CBD5E1] hover:text-[#1D4ED8] whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Duplicar grupo
                  </button>
                </>
              )}
              {selectedItem.kind === 'note' && selectedItem.linkedNoteId && (
                <button
                  type="button"
                  onClick={() => onSelectNote(selectedItem.linkedNoteId!)}
                  className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                >
                  Abrir nota completa
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => deleteItem(selectedItem.id)}
                aria-label="Excluir item selecionado"
                className="inline-flex items-center gap-1 text-[#B91C1C] dark:text-[#FCA5A5] hover:underline whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
            </div>
          )}

          {/* World Layer */}
          <div
            data-board-bg="true"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
              width: '2400px',
              height: '1600px',
            }}
            className="relative"
          >
            {/* Connectors & Freehand Strokes SVG */}
            <svg
              width="2400"
              height="1600"
              className="absolute inset-0 overflow-visible"
              style={{ pointerEvents: tool === 'eraser' ? 'auto' : 'none' }}
            >
              <defs>
                <marker
                  id="boardArrow"
                  markerWidth="9"
                  markerHeight="7"
                  refX="8"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 9 3.5, 0 7" fill="#64748B" />
                </marker>
              </defs>

              {activeBoard.connectors.map((c) => {
                const a = activeBoard.items.find((i) => i.id === c.fromId);
                const b = activeBoard.items.find((i) => i.id === c.toId);
                if (!a || !b) return null;
                const ax = a.x + a.width / 2;
                const ay = a.y + a.height / 2;
                const bx = b.x + b.width / 2;
                const by = b.y + b.height / 2;
                const mx = (ax + bx) / 2;
                const my = (ay + by) / 2;
                return (
                  <g
                    key={c.id}
                    className={tool === 'eraser' ? 'cursor-pointer' : ''}
                    onClick={() => {
                      if (tool === 'eraser') {
                        commitChange((bd) => ({
                          ...bd,
                          connectors: bd.connectors.filter((x) => x.id !== c.id),
                        }));
                      }
                    }}
                  >
                    <line
                      x1={ax}
                      y1={ay}
                      x2={bx}
                      y2={by}
                      stroke="#64748B"
                      strokeWidth="1.8"
                      strokeDasharray={c.dashed ? '6 4' : undefined}
                      markerEnd="url(#boardArrow)"
                    />
                    {c.label && enableConnectorLabels && (
                      <text
                        x={mx}
                        y={my - 7}
                        textAnchor="middle"
                        fontSize="11"
                        style={{ paintOrder: 'stroke' }}
                        strokeWidth={4}
                        strokeLinejoin="round"
                        className="fill-[#475569] dark:fill-[#CBD5E1] stroke-[#F5F6F8] dark:stroke-[#0D1117] font-medium"
                      >
                        {c.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {activeBoard.strokes.map((st) => (
                <path
                  key={st.id}
                  d={renderStrokePath(st.points)}
                  fill="none"
                  stroke={st.color}
                  strokeWidth={st.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.88"
                  className={tool === 'eraser' ? 'cursor-pointer hover:opacity-30' : ''}
                  onClick={() => {
                    if (tool === 'eraser') {
                      commitChange((bd) => ({
                        ...bd,
                        strokes: bd.strokes.filter((x) => x.id !== st.id),
                      }));
                    }
                  }}
                />
              ))}

              {liveStroke && liveStroke.length > 1 && (
                <path
                  d={renderStrokePath(liveStroke)}
                  fill="none"
                  stroke={penColor}
                  strokeWidth={penWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>

            {/* Board Items */}
            {orderedItems.map((item) => {
              const isSelected = item.id === selectedId || item.id === connectFromId;
              const startDrag = (e: MouseEvent) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                if (tool === 'pen' || tool === 'pan') return;
                if (tool === 'connect') {
                  handleItemClickForConnect(item.id);
                  return;
                }
                setSelectedId(item.id);

                let childOffsets: DragState['childOffsets'] = [];
                let strokeOffsets: DragState['strokeOffsets'] = [];
                if (item.kind === 'frame' && dragGroupMovesChildren) {
                  const childIds = new Set(getItemsInsideFrame(item, activeBoard.items));
                  const strokeIds = new Set(getStrokesInsideFrame(item, activeBoard.strokes));
                  childOffsets = activeBoard.items
                    .filter((it) => childIds.has(it.id))
                    .map((it) => ({ id: it.id, ox: it.x, oy: it.y }));
                  strokeOffsets = activeBoard.strokes
                    .filter((st) => strokeIds.has(st.id))
                    .map((st) => ({
                      id: st.id,
                      points: st.points.map((p) => ({ x: p.x, y: p.y })),
                    }));
                }

                setDragging({
                  id: item.id,
                  isFrame: item.kind === 'frame',
                  sx: e.clientX,
                  sy: e.clientY,
                  ox: item.x,
                  oy: item.y,
                  childOffsets,
                  strokeOffsets,
                  initialBoard: activeBoard,
                  pushedUndo: false,
                });
              };

              if (item.kind === 'frame') {
                const insideCount =
                  getItemsInsideFrame(item, activeBoard.items).length +
                  getStrokesInsideFrame(item, activeBoard.strokes).length;
                const isDraggingThis = dragging?.id === item.id;
                return (
                  <div
                    key={item.id}
                    data-item-id={item.id}
                    data-item-kind="frame"
                    onMouseDown={startDrag}
                    onContextMenu={(e) => openItemContextMenu(e, item)}
                    style={{
                      left: `${item.x}px`,
                      top: `${item.y}px`,
                      width: `${item.width}px`,
                      height: `${item.height}px`,
                    }}
                    className={`group absolute rounded-2xl border-2 border-dashed bg-white/45 dark:bg-white/[0.025] p-3 cursor-grab active:cursor-grabbing ${
                      isSelected || isDraggingThis
                        ? 'border-[#1D4ED8] dark:border-[#60A5FA] bg-[var(--cg-accent-soft)]/25'
                        : 'border-[#CBD5E1] dark:border-[#2B3444]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={item.title || ''}
                        aria-label="Título da moldura"
                        onMouseDown={(e) => e.stopPropagation()}
                        onChange={(e) => updateItem(item.id, { title: e.target.value })}
                        className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] bg-transparent focus:outline-none flex-1 min-w-0"
                      />
                      {insideCount > 0 && (
                        <span
                          className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded text-[#525B6B] dark:text-[#94A3B8] bg-white/80 dark:bg-[#161B22]/80 border border-[#E2E5EA] dark:border-[#2A313D] shrink-0 transition-opacity ${
                            isSelected || isDraggingThis
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {insideCount} {insideCount === 1 ? 'item' : 'itens'}
                        </span>
                      )}
                    </div>

                    {/* Subtle resize handle bottom-right */}
                    <div
                      role="presentation"
                      title="Arrastar para redimensionar moldura"
                      onMouseDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        setSelectedId(item.id);
                        setResizing({
                          id: item.id,
                          sx: e.clientX,
                          sy: e.clientY,
                          ow: item.width,
                          oh: item.height,
                          initialBoard: activeBoard,
                          pushedUndo: false,
                        });
                      }}
                      className={`absolute right-1.5 bottom-1.5 w-3.5 h-3.5 cursor-nwse-resize rounded-sm border-r-2 border-b-2 transition-opacity ${
                        isSelected
                          ? 'border-[#1D4ED8] dark:border-[#60A5FA] opacity-100'
                          : 'border-[#94A3B8] opacity-0 group-hover:opacity-80'
                      }`}
                    />
                  </div>
                );
              }

              if (item.kind === 'note') {
                const linked = notes.find((n) => n.id === item.linkedNoteId);
                return (
                  <div
                    key={item.id}
                    data-item-id={item.id}
                    data-item-kind="note"
                    onMouseDown={startDrag}
                    onContextMenu={(e) => openItemContextMenu(e, item)}
                    style={{
                      left: `${item.x}px`,
                      top: `${item.y}px`,
                      width: `${item.width}px`,
                      minHeight: `${item.height}px`,
                    }}
                    className={`absolute rounded-xl bg-white dark:bg-[#161B22] border p-3.5 shadow-sm flex flex-col justify-between gap-2 cursor-grab active:cursor-grabbing ${
                      isSelected
                        ? 'border-[#1D4ED8] dark:border-[#60A5FA] ring-2 ring-[#1D4ED8]/20'
                        : 'border-[#DDE1E7] dark:border-[#2A313D]'
                    }`}
                  >
                    {linked ? (
                      <>
                        <div className="space-y-1">
                          <div className="text-[10px] text-[#6B7280] dark:text-[#94A3B8]">
                            {settings
                              ? getEntitySingular(settings, linked.type)
                              : ENTITY_TYPE_LABELS[linked.type]}{' '}
                            · Nota vinculada
                          </div>
                          <div className="font-editorial text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] leading-snug">
                            {linked.title}
                          </div>
                          <p className="text-[11px] text-[#525B6B] dark:text-[#94A3B8] line-clamp-3 leading-relaxed">
                            {linked.summary || linked.blocks[0]?.content || 'Sem resumo.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={() => onSelectNote(linked.id)}
                          className="self-start inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
                        >
                          Abrir <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </>
                    ) : (
                      <div className="text-xs text-[#6B7280]">Nota removida do cofre.</div>
                    )}
                  </div>
                );
              }

              if (item.kind === 'sticky') {
                const toneCls = STICKY_STYLES[item.tone || 'ivory'];
                return (
                  <div
                    key={item.id}
                    data-item-id={item.id}
                    data-item-kind="sticky"
                    onMouseDown={startDrag}
                    onContextMenu={(e) => openItemContextMenu(e, item)}
                    style={{
                      left: `${item.x}px`,
                      top: `${item.y}px`,
                      width: `${item.width}px`,
                      minHeight: `${item.height}px`,
                    }}
                    className={`absolute rounded-lg border p-3 shadow-sm cursor-grab active:cursor-grabbing ${toneCls} ${
                      isSelected ? 'ring-2 ring-[#1D4ED8]' : ''
                    }`}
                  >
                    <textarea
                      rows={3}
                      value={item.text}
                      aria-label="Texto do post-it"
                      onMouseDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        setSelectedId(item.id);
                      }}
                      onChange={(e) => updateItem(item.id, { text: e.target.value })}
                      className="w-full h-full bg-transparent text-xs leading-relaxed resize-none focus:outline-none"
                    />
                  </div>
                );
              }

              if (item.kind === 'shape') {
                return (
                  <div
                    key={item.id}
                    data-item-id={item.id}
                    data-item-kind="shape"
                    onMouseDown={startDrag}
                    onContextMenu={(e) => openItemContextMenu(e, item)}
                    style={{
                      left: `${item.x}px`,
                      top: `${item.y}px`,
                      width: `${item.width}px`,
                      height: `${item.height}px`,
                    }}
                    className={`absolute flex items-center justify-center p-3 bg-white dark:bg-[#1B212C] border-2 cursor-grab active:cursor-grabbing ${
                      item.shapeType === 'ellipse' ? 'rounded-full' : 'rounded-lg'
                    } ${
                      isSelected
                        ? 'border-[#1D4ED8] dark:border-[#60A5FA]'
                        : 'border-[#64748B] dark:border-[#475569]'
                    }`}
                  >
                    <input
                      type="text"
                      value={item.text}
                      onMouseDown={(e) => e.stopPropagation()}
                      onChange={(e) => updateItem(item.id, { text: e.target.value })}
                      className="w-full text-center text-xs font-medium bg-transparent focus:outline-none"
                    />
                  </div>
                );
              }

              return (
                <div
                  key={item.id}
                  data-item-id={item.id}
                  data-item-kind="text"
                  onMouseDown={startDrag}
                  onContextMenu={(e) => openItemContextMenu(e, item)}
                  style={{ left: `${item.x}px`, top: `${item.y}px`, width: `${item.width}px` }}
                  className={`absolute p-1 cursor-grab ${
                    isSelected ? 'ring-1 ring-[#1D4ED8] rounded' : ''
                  }`}
                >
                  <input
                    type="text"
                    value={item.text}
                    onMouseDown={(e) => e.stopPropagation()}
                    onChange={(e) => updateItem(item.id, { text: e.target.value })}
                    className="w-full font-editorial text-lg font-semibold bg-transparent text-[#111827] dark:text-[#F8FAFC] focus:outline-none"
                  />
                </div>
              );
            })}
          </div>

          {/* Bottom-left Zoom Controls */}
          <div className="absolute bottom-4 left-4 z-20 flex items-center gap-1 p-1 bg-white/95 dark:bg-[#161B22]/95 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg shadow-md">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.12).toFixed(2)))}
              aria-label="Afastar quadro"
              className="p-1.5 hover:bg-[#F3F4F6] dark:hover:bg-[#242B37] rounded"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono tabular-nums px-1.5">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, +(z + 0.12).toFixed(2)))}
              aria-label="Aproximar quadro"
              className="p-1.5 hover:bg-[#F3F4F6] dark:hover:bg-[#242B37] rounded"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(0.88);
                setPan({ x: 36, y: 24 });
              }}
              aria-label="Ajustar quadro"
              className="p-1.5 hover:bg-[#F3F4F6] dark:hover:bg-[#242B37] rounded"
            >
              <Maximize className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Insert Live Note Picker Modal */}
      {notePickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/40 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setNotePickerOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Inserir nota do cofre no quadro"
            className="w-full max-w-md bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#2A313D] rounded-xl shadow-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Inserir nota viva no quadro</h2>
              <button
                type="button"
                onClick={() => setNotePickerOpen(false)}
                aria-label="Fechar"
                className="p-1 text-[#525B6B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {notes.length === 0 ? (
              <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] py-4 text-center">
                Ainda não há notas neste universo. Crie uma nota primeiro ou promova um post-it!
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-[#EEF0F3] dark:divide-[#242A35]">
                {notes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      const c = notePickerPos || centerOffset();
                      addItem({
                        kind: 'note',
                        x: c.x,
                        y: c.y,
                        width: 225,
                        height: 145,
                        text: '',
                        linkedNoteId: n.id,
                      });
                      setNotePickerOpen(false);
                      setNotePickerPos(null);
                    }}
                    className="w-full text-left py-2.5 px-2 hover:bg-[#F6F7F8] dark:hover:bg-[#1E242E] flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium truncate">{n.title}</span>
                    <span className="text-[#6B7280] shrink-0">
                      {settings ? getEntitySingular(settings, n.type) : ENTITY_TYPE_LABELS[n.type]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Board Modal */}
      {newBoardOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/40 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setNewBoardOpen(false);
          }}
        >
          <form
            onSubmit={handleCreateBoardSubmit}
            role="dialog"
            aria-modal="true"
            aria-label="Criar novo quadro branco"
            className="w-full max-w-sm bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#2A313D] rounded-xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Novo quadro branco</h2>
              <button
                type="button"
                onClick={() => setNewBoardOpen(false)}
                aria-label="Fechar"
                className="p-1 text-[#525B6B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="nb-name" className="block text-xs font-medium mb-1">
                Nome do quadro
              </label>
              <input
                id="nb-name"
                type="text"
                autoFocus
                value={newBoardName}
                onChange={(e) => {
                  setNewBoardName(e.target.value);
                  setBoardError('');
                }}
                placeholder="Ex.: Sistema de Magia / Livro II"
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
              />
              {boardError && <p className="text-xs text-[#B91C1C] mt-1">{boardError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewBoardOpen(false)}
                className="px-3.5 py-2 text-xs text-[#525B6B]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
              >
                Criar quadro
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
