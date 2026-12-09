import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
} from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDown,
  ArrowUp,
  Circle,
  Cloud,
  Copy,
  Download,
  Eye,
  EyeOff,
  Frame,
  GitBranch,
  Grid,
  Hand,
  ImagePlus,
  Layers,
  Lock,
  Magnet,
  Maximize2,
  Minus,
  MousePointer2,
  Pencil,
  Play,
  Plus,
  RectangleHorizontal,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FigNode, FigNodeKind, FigWorkspaceData } from '../../types/vault';
import {
  applyFigAutoLayout,
  getFigFrameChildIds,
  serializeFigNodesToSvg,
} from '../../utils/craftLogic';
import {
  computeAlignedDeltas,
  computeDistributeDeltas,
  computeSnapGuides,
  reorderById,
  resizeRectByHandle,
  type AlignMode,
  type ResizeHandle,
  type SnapGuide,
} from '../../utils/studioLogic';
import { triggerFileDownload } from '../../store/vaultDb';
import { triggerBlobDownload } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu } from '../ContextMenu';
import { MediaImportModal } from '../MediaImportModal';

interface FigCraftViewProps {
  data: FigWorkspaceData;
  onUpdateData: (updater: (prev: FigWorkspaceData) => FigWorkspaceData) => void;
  onNotify: (msg: string) => void;
  onRequestGoogleSignIn?: () => void;
}

type ToolId = 'select' | 'pan' | FigNodeKind;

const FRAME_PRESETS: Array<{ label: string; w: number; h: number }> = [
  { label: 'Mobile', w: 390, h: 680 },
  { label: 'Desktop', w: 1080, h: 680 },
  { label: 'Tablet', w: 740, h: 960 },
  { label: 'Card', w: 320, h: 220 },
];

const RESIZE_HANDLES: Array<{
  id: ResizeHandle;
  cls: string;
  cursor: string;
}> = [
  { id: 'nw', cls: '-left-1.5 -top-1.5', cursor: 'cursor-nwse-resize' },
  { id: 'n', cls: 'left-1/2 -translate-x-1/2 -top-1.5', cursor: 'cursor-ns-resize' },
  { id: 'ne', cls: '-right-1.5 -top-1.5', cursor: 'cursor-nesw-resize' },
  { id: 'e', cls: '-right-1.5 top-1/2 -translate-y-1/2', cursor: 'cursor-ew-resize' },
  { id: 'se', cls: '-right-1.5 -bottom-1.5', cursor: 'cursor-nwse-resize' },
  { id: 's', cls: 'left-1/2 -translate-x-1/2 -bottom-1.5', cursor: 'cursor-ns-resize' },
  { id: 'sw', cls: '-left-1.5 -bottom-1.5', cursor: 'cursor-nesw-resize' },
  { id: 'w', cls: '-left-1.5 top-1/2 -translate-y-1/2', cursor: 'cursor-ew-resize' },
];

export function FigCraftView({
  data,
  onUpdateData,
  onNotify,
  onRequestGoogleSignIn,
}: FigCraftViewProps) {
  const { openMenu } = useContextMenu();
  const [mediaOpen, setMediaOpen] = useState(false);
  const activePage = useMemo(
    () => data.pages.find((p) => p.id === data.activePageId) || data.pages[0],
    [data.pages, data.activePageId]
  );

  const [tool, setTool] = useState<ToolId>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [renamingPage, setRenamingPage] = useState(false);
  const [pageDraftName, setPageDraftName] = useState('');
  const [pan, setPan] = useState({ x: 80, y: 40 });
  const [zoom, setZoom] = useState(0.85);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [gridSnap, setGridSnap] = useState(false);
  const [spacePan, setSpacePan] = useState(false);
  const [showProto, setShowProto] = useState(false);
  const [playFrameId, setPlayFrameId] = useState<string | null>(null);
  const [framePresetOpen, setFramePresetOpen] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [history, setHistory] = useState<FigNode[][]>([]);
  const [future, setFuture] = useState<FigNode[][]>([]);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [drawDraft, setDrawDraft] = useState<{
    kind: FigNodeKind;
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [dragLayerId, setDragLayerId] = useState<string | null>(null);
  const [dropLayerId, setDropLayerId] = useState<string | null>(null);

  const clipboardRef = useRef<FigNode[]>([]);
  const canvasRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    mode: 'pan' | 'move' | 'resize' | 'marquee' | 'draw';
    startX: number;
    startY: number;
    startCanvasX: number;
    startCanvasY: number;
    origPan: { x: number; y: number };
    nodeId?: string;
    handle?: ResizeHandle;
    drawKind?: FigNodeKind;
    startNodes?: Record<string, { x: number; y: number; w: number; h: number }>;
    moved?: boolean;
  } | null>(null);

  const nodes = activePage?.nodes || [];
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const selectedId = selectedIds.length > 0 ? selectedIds[selectedIds.length - 1] : null;
  const selectedNodes = useMemo(
    () => nodes.filter((n) => selectedIds.includes(n.id)),
    [nodes, selectedIds]
  );
  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) || null,
    [nodes, selectedId]
  );
  const frames = useMemo(() => nodes.filter((n) => n.kind === 'frame'), [nodes]);

  const setSelectedId = useCallback((id: string | null) => {
    setSelectedIds(id ? [id] : []);
  }, []);

  const setNodes = useCallback(
    (nextOrFn: FigNode[] | ((prev: FigNode[]) => FigNode[]), recordHistory = true) => {
      if (recordHistory) {
        const snapshot = nodesRef.current;
        setHistory((h) => [...h.slice(-29), snapshot]);
        setFuture([]);
      }
      onUpdateData((prev) => {
        const page = prev.pages.find((p) => p.id === prev.activePageId) || prev.pages[0];
        if (!page) return prev;
        const next = typeof nextOrFn === 'function' ? nextOrFn(page.nodes) : nextOrFn;
        return {
          ...prev,
          pages: prev.pages.map((p) => (p.id === page.id ? { ...p, nodes: next } : p)),
        };
      });
    },
    [onUpdateData]
  );

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const prevNodes = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [nodes, ...f.slice(0, 29)]);
    setNodes(prevNodes, false);
  }, [history, nodes, setNodes]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const nextNodes = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h.slice(-29), nodes]);
    setNodes(nextNodes, false);
  }, [future, nodes, setNodes]);

  const createNodeAt = useCallback(
    (
      kind: FigNodeKind,
      x: number,
      y: number,
      overrides?: Partial<FigNode>
    ): FigNode => {
      const defaults: Record<FigNodeKind, Partial<FigNode>> = {
        frame: {
          name: `Frame ${frames.length + 1}`,
          width: 390,
          height: 680,
          fill: '#141923',
          stroke: '#2A3342',
          strokeWidth: 1,
          radius: 18,
          autoLayout: 'none',
          gap: 12,
          padding: 20,
        },
        rect: {
          name: 'Retângulo',
          width: 160,
          height: 100,
          fill: '#232C3B',
          stroke: '#3B475C',
          strokeWidth: 1,
          radius: 12,
        },
        ellipse: {
          name: 'Elipse',
          width: 110,
          height: 110,
          fill: '#3B82F6',
          stroke: 'transparent',
          strokeWidth: 0,
          radius: 999,
        },
        text: {
          name: 'Texto',
          width: 200,
          height: 36,
          fill: 'transparent',
          stroke: 'transparent',
          strokeWidth: 0,
          radius: 0,
          text: 'Título',
          fontSize: 22,
          fontWeight: 600,
          textColor: '#F8FAFC',
          textAlign: 'left',
        },
        button: {
          name: 'Botão',
          width: 160,
          height: 44,
          fill: '#3B82F6',
          stroke: 'transparent',
          strokeWidth: 0,
          radius: 10,
          text: 'Continuar',
          fontSize: 14,
          fontWeight: 600,
          textColor: '#FFFFFF',
          textAlign: 'center',
        },
        line: {
          name: 'Linha',
          width: 180,
          height: 16,
          fill: 'transparent',
          stroke: '#64748B',
          strokeWidth: 2,
          radius: 0,
        },
        image: {
          name: 'Imagem',
          width: 240,
          height: 160,
          fill: '#1B222E',
          stroke: '#2F3A4D',
          strokeWidth: 1,
          radius: 12,
        },
      };
      const base = defaults[kind];
      const created: FigNode = {
        id: generateId('fig'),
        name: base.name || 'Camada',
        kind,
        x: Math.round(x),
        y: Math.round(y),
        width: base.width || 120,
        height: base.height || 80,
        fill: base.fill ?? '#232C3B',
        stroke: base.stroke ?? 'transparent',
        strokeWidth: base.strokeWidth ?? 0,
        radius: base.radius ?? 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        ...base,
        ...overrides,
      };
      setNodes((prev) =>
        kind === 'frame' ? [created, ...prev] : [...prev, created]
      );
      setSelectedId(created.id);
      setTool('select');
      return created;
    },
    [frames.length, setNodes]
  );

  const updateNode = (id: string, patch: Partial<FigNode>, record = false) => {
    setNodes(
      (prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      record
    );
  };

  const updateSelectedNodes = useCallback(
    (patch: Partial<FigNode>, record = false) => {
      if (selectedIds.length === 0) return;
      const set = new Set(selectedIds);
      setNodes((prev) => prev.map((n) => (set.has(n.id) ? { ...n, ...patch } : n)), record);
    },
    [selectedIds, setNodes]
  );

  const duplicateNodes = useCallback(
    (targets: FigNode[]) => {
      if (targets.length === 0) return;
      const copies: FigNode[] = targets.map((node) => ({
        ...node,
        id: generateId('fig'),
        name: `${node.name} cópia`,
        x: node.x + 28,
        y: node.y + 28,
      }));
      setNodes((prev) => [...prev, ...copies]);
      setSelectedIds(copies.map((c) => c.id));
    },
    [setNodes]
  );

  const duplicateNode = useCallback(
    (node: FigNode) => duplicateNodes([node]),
    [duplicateNodes]
  );

  const deleteNodesByIds = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const kill = new Set(ids);
      setNodes((prev) => prev.filter((n) => !kill.has(n.id)));
      setSelectedIds((prev) => prev.filter((id) => !kill.has(id)));
    },
    [setNodes]
  );

  const deleteNode = useCallback(
    (id: string) => deleteNodesByIds([id]),
    [deleteNodesByIds]
  );

  const reorderNode = useCallback(
    (id: string, mode: -1 | 1 | 'top' | 'bottom') => {
      setNodes((prev) => {
        const idx = prev.findIndex((n) => n.id === id);
        if (idx < 0) return prev;
        const copy = [...prev];
        const [item] = copy.splice(idx, 1);
        if (mode === 'top') copy.push(item);
        else if (mode === 'bottom') copy.unshift(item);
        else {
          const target = Math.max(0, Math.min(copy.length, idx + mode));
          copy.splice(target, 0, item);
        }
        return copy;
      });
    },
    [setNodes]
  );

  const alignSelection = useCallback(
    (mode: AlignMode) => {
      const movable = selectedNodes.filter((n) => !n.locked);
      if (movable.length === 0) return;
      let container: { x: number; y: number; width: number; height: number } | undefined;
      if (movable.length === 1 && movable[0].kind !== 'frame') {
        const item = movable[0];
        const cx = item.x + item.width / 2;
        const cy = item.y + item.height / 2;
        const parent = frames.find(
          (f) => cx >= f.x && cx <= f.x + f.width && cy >= f.y && cy <= f.y + f.height
        );
        if (parent) {
          container = { x: parent.x, y: parent.y, width: parent.width, height: parent.height };
        }
      }
      const deltas = computeAlignedDeltas(
        movable.map((n) => ({ id: n.id, x: n.x, y: n.y, width: n.width, height: n.height })),
        mode,
        container
      );
      setNodes((prev) =>
        prev.map((n) => {
          const d = deltas[n.id];
          return d ? { ...n, x: n.x + d.dx, y: n.y + d.dy } : n;
        })
      );
    },
    [frames, selectedNodes, setNodes]
  );

  const distributeSelection = useCallback(
    (axis: 'x' | 'y') => {
      const movable = selectedNodes.filter((n) => !n.locked);
      if (movable.length < 3) return;
      const deltas = computeDistributeDeltas(
        movable.map((n) => ({ id: n.id, x: n.x, y: n.y, width: n.width, height: n.height })),
        axis
      );
      setNodes((prev) =>
        prev.map((n) => {
          const d = deltas[n.id];
          return d ? { ...n, x: n.x + d.dx, y: n.y + d.dy } : n;
        })
      );
    },
    [selectedNodes, setNodes]
  );

  const fitToContent = useCallback(() => {
    const visible = nodes.filter((n) => n.visible);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || visible.length === 0) {
      setPan({ x: 80, y: 40 });
      setZoom(0.85);
      return;
    }
    const minX = Math.min(...visible.map((n) => n.x));
    const minY = Math.min(...visible.map((n) => n.y));
    const maxX = Math.max(...visible.map((n) => n.x + n.width));
    const maxY = Math.max(...visible.map((n) => n.y + n.height));
    const bw = Math.max(120, maxX - minX);
    const bh = Math.max(120, maxY - minY);
    const pad = 80;
    const nextZoom = Math.max(
      0.25,
      Math.min(1.6, +Math.min((rect.width - pad) / bw, (rect.height - pad) / bh).toFixed(2))
    );
    setZoom(nextZoom);
    setPan({
      x: Math.round((rect.width - bw * nextZoom) / 2 - minX * nextZoom),
      y: Math.round((rect.height - bh * nextZoom) / 2 - minY * nextZoom),
    });
  }, [nodes]);

  // Shortcuts + Spacebar temporary pan
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpacePan(true);
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      const lower = e.key.toLowerCase();
      if (mod && lower === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && lower === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && lower === 'd' && selectedNodes.length > 0) {
        e.preventDefault();
        duplicateNodes(selectedNodes);
        return;
      }
      if (mod && lower === 'c' && selectedNodes.length > 0) {
        e.preventDefault();
        clipboardRef.current = selectedNodes.map((n) => ({ ...n }));
        onNotify(`${selectedNodes.length} camada(s) copiada(s).`);
        return;
      }
      if (mod && lower === 'v' && clipboardRef.current.length > 0) {
        e.preventDefault();
        duplicateNodes(clipboardRef.current);
        return;
      }
      if (mod && lower === 'a') {
        e.preventDefault();
        setSelectedIds(nodes.filter((n) => n.visible && !n.locked).map((n) => n.id));
        return;
      }
      if (mod && (e.key === ']' || e.key === '[') && selectedNode) {
        e.preventDefault();
        if (e.key === ']') reorderNode(selectedNode.id, e.shiftKey ? 'top' : 1);
        else reorderNode(selectedNode.id, e.shiftKey ? 'bottom' : -1);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0 && !editingTextId) {
        e.preventDefault();
        deleteNodesByIds(selectedIds);
        return;
      }
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) &&
        selectedIds.length > 0 &&
        !editingTextId
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const moving = new Set<string>();
        for (const n of selectedNodes) {
          if (n.locked) continue;
          moving.add(n.id);
          if (n.kind === 'frame') {
            for (const cid of getFigFrameChildIds(nodes, n.id)) moving.add(cid);
          }
        }
        if (moving.size > 0) {
          setNodes((prev) =>
            prev.map((n) => (moving.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n))
          );
        }
        return;
      }
      if (e.key === 'Escape') {
        setPlayFrameId(null);
        setEditingTextId(null);
        setRenamingLayerId(null);
        setRenamingPage(false);
        setFramePresetOpen(false);
        setTool('select');
      } else if (!mod && lower === '0') {
        setPan({ x: 80, y: 40 });
        setZoom(0.85);
      } else if (!mod && lower === '1') {
        fitToContent();
      } else if (!mod && lower === 'v') setTool('select');
      else if (!mod && lower === 'h') setTool('pan');
      else if (!mod && lower === 'f') setTool('frame');
      else if (!mod && lower === 'r') setTool('rect');
      else if (!mod && lower === 'o') setTool('ellipse');
      else if (!mod && lower === 't') setTool('text');
      else if (!mod && lower === 'b') setTool('button');
      else if (!mod && lower === 'l') setTool('line');
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePan(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    deleteNodesByIds,
    duplicateNodes,
    editingTextId,
    fitToContent,
    nodes,
    onNotify,
    redo,
    reorderNode,
    selectedIds,
    selectedNode,
    selectedNodes,
    setNodes,
    undo,
  ]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 200, y: 160 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const handleCanvasPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) return;
    setFramePresetOpen(false);
    setEditingTextId(null);
    const pt = toCanvasCoords(e.clientX, e.clientY);

    if (tool === 'pan' || spacePan || e.button === 1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        startCanvasX: pt.x,
        startCanvasY: pt.y,
        origPan: { ...pan },
      };
      return;
    }

    if (tool !== 'select') {
      if (tool === 'image') {
        imageInputRef.current?.click();
        setTool('select');
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        mode: 'draw',
        drawKind: tool,
        startX: e.clientX,
        startY: e.clientY,
        startCanvasX: Math.round(pt.x),
        startCanvasY: Math.round(pt.y),
        origPan: { ...pan },
        moved: false,
      };
      setDrawDraft({ kind: tool, x: Math.round(pt.x), y: Math.round(pt.y), w: 0, h: 0 });
      return;
    }

    // Marquee selection box
    if (!e.shiftKey) setSelectedIds([]);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode: 'marquee',
      startX: e.clientX,
      startY: e.clientY,
      startCanvasX: pt.x,
      startCanvasY: pt.y,
      origPan: { ...pan },
      moved: false,
    };
  };

  const handleNodePointerDown = (e: PointerEvent<HTMLDivElement>, node: FigNode) => {
    if (e.button === 2 || tool === 'pan' || spacePan || e.button === 1) return;
    if (tool !== 'select') return;
    e.stopPropagation();
    setFramePresetOpen(false);

    let nextSel: string[];
    if (e.shiftKey) {
      nextSel = selectedIds.includes(node.id)
        ? selectedIds.filter((id) => id !== node.id)
        : [...selectedIds, node.id];
      setSelectedIds(nextSel);
      if (!nextSel.includes(node.id)) return;
    } else if (selectedIds.includes(node.id)) {
      nextSel = selectedIds;
    } else {
      nextSel = [node.id];
      setSelectedIds(nextSel);
    }

    if (node.locked) return;
    canvasRef.current?.setPointerCapture(e.pointerId);

    // Dragging a frame automatically drags contained children
    const movingSet = new Set<string>();
    for (const id of nextSel) {
      const target = nodes.find((n) => n.id === id);
      if (!target || target.locked) continue;
      movingSet.add(target.id);
      if (target.kind === 'frame') {
        for (const cid of getFigFrameChildIds(nodes, target.id)) movingSet.add(cid);
      }
    }
    const startNodes: Record<string, { x: number; y: number; w: number; h: number }> = {};
    for (const n of nodes) {
      if (movingSet.has(n.id)) {
        startNodes[n.id] = { x: n.x, y: n.y, w: n.width, h: n.height };
      }
    }
    const pt = toCanvasCoords(e.clientX, e.clientY);
    setHistory((h) => [...h.slice(-29), nodes]);
    setFuture([]);
    dragRef.current = {
      mode: 'move',
      startX: e.clientX,
      startY: e.clientY,
      startCanvasX: pt.x,
      startCanvasY: pt.y,
      origPan: { ...pan },
      nodeId: node.id,
      startNodes,
    };
  };

  const handleResizePointerDown = (
    e: PointerEvent<HTMLDivElement>,
    node: FigNode,
    handle: ResizeHandle
  ) => {
    e.stopPropagation();
    if (node.locked) return;
    canvasRef.current?.setPointerCapture(e.pointerId);
    const pt = toCanvasCoords(e.clientX, e.clientY);
    setHistory((h) => [...h.slice(-29), nodes]);
    setFuture([]);
    dragRef.current = {
      mode: 'resize',
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startCanvasX: pt.x,
      startCanvasY: pt.y,
      origPan: { ...pan },
      nodeId: node.id,
      startNodes: { [node.id]: { x: node.x, y: node.y, w: node.width, h: node.height } },
    };
  };

  const handleCanvasPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.mode === 'pan') {
      setPan({
        x: drag.origPan.x + (e.clientX - drag.startX),
        y: drag.origPan.y + (e.clientY - drag.startY),
      });
      return;
    }

    const pt = toCanvasCoords(e.clientX, e.clientY);
    if (drag.mode === 'marquee') {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4) {
        drag.moved = true;
      }
      const x = Math.min(drag.startCanvasX, pt.x);
      const y = Math.min(drag.startCanvasY, pt.y);
      const w = Math.abs(pt.x - drag.startCanvasX);
      const h = Math.abs(pt.y - drag.startCanvasY);
      setMarquee({ x, y, w, h });
      return;
    }

    if (drag.mode === 'draw' && drag.drawKind) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6) {
        drag.moved = true;
      }
      let rawW = pt.x - drag.startCanvasX;
      let rawH = pt.y - drag.startCanvasY;
      if (e.shiftKey) {
        const s = Math.max(Math.abs(rawW), Math.abs(rawH));
        rawW = Math.sign(rawW || 1) * s;
        rawH = Math.sign(rawH || 1) * s;
      }
      const x = Math.round(rawW < 0 ? drag.startCanvasX + rawW : drag.startCanvasX);
      const y = Math.round(rawH < 0 ? drag.startCanvasY + rawH : drag.startCanvasY);
      setDrawDraft({
        kind: drag.drawKind,
        x,
        y,
        w: Math.round(Math.abs(rawW)),
        h: Math.round(Math.abs(rawH)),
      });
      return;
    }

    const dx = (e.clientX - drag.startX) / zoom;
    const dy = (e.clientY - drag.startY) / zoom;

    if (drag.mode === 'move' && drag.startNodes && drag.nodeId) {
      const snap = drag.startNodes;
      const primary = snap[drag.nodeId];
      let adjDx = dx;
      let adjDy = dy;

      if (primary && !e.altKey) {
        let candidateX = Math.round(primary.x + dx);
        let candidateY = Math.round(primary.y + dy);
        if (gridSnap) {
          candidateX = Math.round(candidateX / 8) * 8;
          candidateY = Math.round(candidateY / 8) * 8;
        }
        if (snapEnabled) {
          const targets = nodes
            .filter((n) => n.visible && !snap[n.id])
            .map((n) => ({ x: n.x, y: n.y, width: n.width, height: n.height }));
          const snapped = computeSnapGuides(
            { x: candidateX, y: candidateY, width: primary.w, height: primary.h },
            targets,
            Math.max(4, Math.round(6 / zoom))
          );
          candidateX = snapped.x;
          candidateY = snapped.y;
          setSnapGuides(snapped.guides);
        } else {
          setSnapGuides([]);
        }
        adjDx = candidateX - primary.x;
        adjDy = candidateY - primary.y;
      } else {
        setSnapGuides([]);
      }

      setNodes(
        (prev) =>
          prev.map((n) => {
            const orig = snap[n.id];
            if (!orig) return n;
            return { ...n, x: Math.round(orig.x + adjDx), y: Math.round(orig.y + adjDy) };
          }),
        false
      );
    } else if (drag.mode === 'resize' && drag.nodeId && drag.startNodes && drag.handle) {
      const orig = drag.startNodes[drag.nodeId];
      if (!orig) return;
      const next = resizeRectByHandle(
        { x: orig.x, y: orig.y, width: orig.w, height: orig.h },
        drag.handle,
        dx,
        dy,
        { minW: 16, minH: 10, lockAspect: e.shiftKey }
      );
      if (gridSnap && !e.altKey) {
        next.x = Math.round(next.x / 8) * 8;
        next.y = Math.round(next.y / 8) * 8;
        next.width = Math.max(16, Math.round(next.width / 8) * 8);
        next.height = Math.max(10, Math.round(next.height / 8) * 8);
      }
      updateNode(drag.nodeId, next, false);
    }
  };

  const handleCanvasPointerUp = () => {
    const drag = dragRef.current;
    if (drag?.mode === 'marquee' && drag.moved && marquee) {
      const hits = nodes
        .filter((n) => {
          if (!n.visible || n.locked) return false;
          return (
            n.x < marquee.x + marquee.w &&
            n.x + n.width > marquee.x &&
            n.y < marquee.y + marquee.h &&
            n.y + n.height > marquee.y
          );
        })
        .map((n) => n.id);
      if (hits.length > 0) {
        setSelectedIds(hits);
      }
    } else if (drag?.mode === 'draw' && drag.drawKind) {
      if (drag.moved && drawDraft && (drawDraft.w >= 14 || drawDraft.h >= 14)) {
        createNodeAt(drag.drawKind, drawDraft.x, drawDraft.y, {
          width: Math.max(20, drawDraft.w),
          height: drag.drawKind === 'line' ? Math.max(12, drawDraft.h) : Math.max(16, drawDraft.h),
        });
      } else {
        createNodeAt(drag.drawKind, drag.startCanvasX - 60, drag.startCanvasY - 30);
      }
    }
    setMarquee(null);
    setDrawDraft(null);
    setSnapGuides([]);
    dragRef.current = null;
  };

  const handleExportSvg = () => {
    const svg = serializeFigNodesToSvg(nodes);
    triggerFileDownload(`${activePage?.name || 'figcraft'}.svg`, svg, 'image/svg+xml;charset=utf-8');
    onNotify('SVG exportado.');
  };

  const handleExportPng = () => {
    const svg = serializeFigNodesToSvg(nodes);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = Math.max(1, img.width * 2);
      c.height = Math.max(1, img.height * 2);
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0E1116';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0);
        c.toBlob((png) => {
          if (png) triggerBlobDownload(`${activePage?.name || 'figcraft'}.png`, png);
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
      onNotify('PNG exportado.');
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const addPage = () => {
    const id = generateId('fpage');
    const name = `Página ${data.pages.length + 1}`;
    onUpdateData((prev) => ({
      activePageId: id,
      pages: [...prev.pages, { id, name, nodes: [] }],
    }));
    setSelectedIds([]);
  };

  const commitPageRename = () => {
    const trimmed = pageDraftName.trim();
    if (trimmed && activePage) {
      onUpdateData((prev) => ({
        ...prev,
        pages: prev.pages.map((p) => (p.id === activePage.id ? { ...p, name: trimmed } : p)),
      }));
    }
    setRenamingPage(false);
  };

  const deleteActivePage = () => {
    if (!activePage || data.pages.length <= 1) return;
    onUpdateData((prev) => {
      const remaining = prev.pages.filter((p) => p.id !== activePage.id);
      return {
        activePageId: remaining[0]?.id || '',
        pages: remaining,
      };
    });
    setSelectedIds([]);
    onNotify('Página removida.');
  };

  const handleLayerDrop = (e: DragEvent<HTMLDivElement>, targetId: string) => {
    e.preventDefault();
    const srcId = dragLayerId || e.dataTransfer.getData('text/plain');
    setDragLayerId(null);
    setDropLayerId(null);
    if (!srcId || srcId === targetId) return;
    // Layers list is rendered reversed (top z-index at top of panel)
    setNodes((prev) => {
      const reversed = [...prev].reverse();
      const reordered = reorderById(reversed, srcId, targetId, 'before');
      return reordered.reverse();
    });
  };

  const protoEdges = useMemo(() => {
    if (!showProto) return [];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    return nodes
      .filter((n) => n.visible && n.linkToFrameId && byId.has(n.linkToFrameId))
      .map((from) => ({ from, to: byId.get(from.linkToFrameId!)! }));
  }, [nodes, showProto]);

  const playFrame = useMemo(
    () => (playFrameId ? frames.find((f) => f.id === playFrameId) || null : null),
    [frames, playFrameId]
  );

  const TOOLS: Array<{ id: ToolId; icon: typeof MousePointer2; title: string }> = [
    { id: 'select', icon: MousePointer2, title: 'Selecionar (V)' },
    { id: 'pan', icon: Hand, title: 'Mover canvas (H)' },
    { id: 'frame', icon: Frame, title: 'Frame (F)' },
    { id: 'rect', icon: Square, title: 'Retângulo (R)' },
    { id: 'ellipse', icon: Circle, title: 'Elipse (O)' },
    { id: 'text', icon: Type, title: 'Texto (T)' },
    { id: 'button', icon: RectangleHorizontal, title: 'Botão (B)' },
    { id: 'line', icon: Minus, title: 'Linha (L)' },
    { id: 'image', icon: ImagePlus, title: 'Imagem' },
  ];

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#0B0E13] select-none">
      {/* Hidden image upload */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              createNodeAt('image', 180, 140, { imageUrl: reader.result, name: f.name.slice(0, 28) });
            }
          };
          reader.readAsDataURL(f);
          e.target.value = '';
        }}
      />

      {/* Top Toolbar */}
      <div className="h-11 px-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2 shrink-0">
        {/* Page switcher + left panel toggle */}
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => setLeftOpen((v) => !v)}
            title="Camadas"
            aria-label="Alternar camadas"
            className={`p-1.5 rounded-lg ${
              leftOpen ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]' : 'text-[var(--cg-ink-muted)] hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
          </button>
          {renamingPage ? (
            <input
              autoFocus
              type="text"
              value={pageDraftName}
              onChange={(e) => setPageDraftName(e.target.value)}
              onBlur={commitPageRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitPageRename();
                if (e.key === 'Escape') setRenamingPage(false);
              }}
              aria-label="Renomear página"
              className="px-2 py-1 text-xs rounded-lg bg-[#0E1116] border border-[var(--cg-accent)] text-[var(--cg-ink)] w-[130px] focus:outline-none"
            />
          ) : (
            <select
              value={activePage?.id || ''}
              onChange={(e) => {
                onUpdateData((prev) => ({ ...prev, activePageId: e.target.value }));
                setSelectedIds([]);
              }}
              aria-label="Página"
              className="px-2 py-1 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] max-w-[125px]"
            >
              {data.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => {
              if (!activePage) return;
              setPageDraftName(activePage.name);
              setRenamingPage(true);
            }}
            title="Renomear página"
            aria-label="Renomear página"
            className="hidden sm:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white"
          >
            <Pencil className="w-3 h-3" />
          </button>
          {data.pages.length > 1 && (
            <button
              type="button"
              onClick={deleteActivePage}
              title="Excluir página"
              aria-label="Excluir página"
              className="hidden sm:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={addPage}
            title="Nova página"
            aria-label="Nova página"
            className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Center Tool Dock */}
        <div className="relative flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] overflow-x-auto">
          {TOOLS.map(({ id, icon: Icon, title }) => (
            <button
              key={id}
              type="button"
              title={title}
              aria-label={title}
              onClick={() => {
                if (id === 'image') {
                  imageInputRef.current?.click();
                } else if (id === 'frame') {
                  setTool('frame');
                  setFramePresetOpen((v) => !v);
                } else {
                  setTool(id);
                  setFramePresetOpen(false);
                }
              }}
              className={`p-1.5 rounded-md transition-colors ${
                tool === id
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
          <button
            type="button"
            title="Importar imagem (Google Fotos / Pinterest)"
            aria-label="Importar imagem do Google Fotos ou Pinterest"
            onClick={() => setMediaOpen(true)}
            className="p-1.5 rounded-md transition-colors text-[var(--cg-ink-muted)] hover:text-white hover:bg-white/[0.05]"
          >
            <Cloud className="w-3.5 h-3.5" />
          </button>

          {framePresetOpen && (
            <div className="absolute left-12 top-full mt-1.5 z-40 p-1.5 rounded-xl bg-[#161B22] border border-[#2A313D] shadow-xl flex gap-1">
              {FRAME_PRESETS.map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => {
                    createNodeAt('frame', 140 + frames.length * 440, 90, {
                      name: `${pr.label} ${frames.length + 1}`,
                      width: pr.w,
                      height: pr.h,
                    });
                    setFramePresetOpen(false);
                  }}
                  className="px-2.5 py-1.5 text-[11px] rounded-lg bg-[#0E1116] hover:bg-[var(--cg-accent-soft)] hover:text-[var(--cg-accent-text)] text-[#CBD5E1] whitespace-nowrap"
                >
                  {pr.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={undo}
            disabled={history.length === 0}
            title="Desfazer (Ctrl+Z)"
            aria-label="Desfazer"
            className="hidden sm:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white disabled:opacity-30"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            title="Refazer (Ctrl+Shift+Z)"
            aria-label="Refazer"
            className="hidden sm:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white disabled:opacity-30"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled((v) => !v)}
            title="Guias inteligentes (segure Alt para ignorar)"
            aria-label="Guias inteligentes"
            className={`hidden md:inline-flex p-1.5 rounded ${
              snapEnabled
                ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'text-[var(--cg-ink-muted)] hover:text-white'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setGridSnap((v) => !v)}
            title="Alinhar à grade (8px)"
            aria-label="Alinhar à grade"
            className={`hidden md:inline-flex p-1.5 rounded ${
              gridSnap
                ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'text-[var(--cg-ink-muted)] hover:text-white'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.1).toFixed(2)))}
            title="Diminuir zoom"
            aria-label="Diminuir zoom"
            className="hidden md:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={fitToContent}
            title="Enquadrar conteúdo (1) · Reset (0)"
            aria-label="Enquadrar conteúdo"
            className="hidden lg:inline-flex items-center justify-center text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)] hover:text-white w-11 py-1 rounded hover:bg-white/[0.05]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.1).toFixed(2)))}
            title="Aumentar zoom"
            aria-label="Aumentar zoom"
            className="hidden md:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowProto((v) => !v)}
            title="Fluxos de protótipo"
            aria-label="Exibir fluxos"
            className={`p-1.5 rounded ${
              showProto ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]' : 'text-[var(--cg-ink-muted)] hover:text-white'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (frames.length === 0) {
                onNotify('Crie ao menos um Frame para apresentar.');
                return;
              }
              const target = selectedNode?.kind === 'frame' ? selectedNode.id : frames[0].id;
              setPlayFrameId(target);
            }}
            title="Executar protótipo"
            aria-label="Executar protótipo"
            className="p-1.5 rounded text-[#4ADE80] hover:bg-white/[0.05]"
          >
            <Play className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleExportSvg}
            title="Exportar SVG"
            aria-label="Exportar SVG"
            className="hidden sm:inline-flex px-1.5 py-1 text-[10px] font-mono rounded text-[var(--cg-ink-muted)] hover:text-white hover:bg-white/[0.05]"
          >
            SVG
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            title="Exportar PNG"
            aria-label="Exportar PNG"
            className="hidden sm:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setRightOpen((v) => !v)}
            title="Inspetor"
            aria-label="Alternar inspetor"
            className={`p-1.5 rounded-lg ${
              rightOpen ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]' : 'text-[var(--cg-ink-muted)] hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Workspace Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Left Layers */}
        {leftOpen && (
          <aside className="hidden sm:flex w-52 shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-surface)] flex-col overflow-hidden">
            <div className="px-3 py-2 border-b border-[var(--cg-border)] flex items-center justify-between text-[11px] font-medium text-[var(--cg-ink-muted)]">
              <span>Camadas</span>
              <span className="font-mono tabular-nums">{nodes.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
              {[...nodes].reverse().map((n) => {
                const active = selectedIds.includes(n.id);
                const isRenaming = renamingLayerId === n.id;
                const isDropTarget = dropLayerId === n.id && dragLayerId !== n.id;
                return (
                  <div
                    key={n.id}
                    draggable={!isRenaming}
                    onDragStart={(e) => {
                      setDragLayerId(n.id);
                      e.dataTransfer.setData('text/plain', n.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dropLayerId !== n.id) setDropLayerId(n.id);
                    }}
                    onDragLeave={() => {
                      if (dropLayerId === n.id) setDropLayerId(null);
                    }}
                    onDrop={(e) => handleLayerDrop(e, n.id)}
                    onDragEnd={() => {
                      setDragLayerId(null);
                      setDropLayerId(null);
                    }}
                    onClick={(e) => {
                      if (e.shiftKey) {
                        setSelectedIds((prev) =>
                          prev.includes(n.id) ? prev.filter((id) => id !== n.id) : [...prev, n.id]
                        );
                      } else {
                        setSelectedId(n.id);
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setRenamingLayerId(n.id);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!selectedIds.includes(n.id)) setSelectedId(n.id);
                      openMenu(
                        e,
                        [
                          {
                            id: 'ren',
                            label: 'Renomear',
                            icon: <Pencil className="w-3.5 h-3.5" />,
                            onSelect: () => setRenamingLayerId(n.id),
                          },
                          {
                            id: 'dup',
                            label: 'Duplicar',
                            icon: <Copy className="w-3.5 h-3.5" />,
                            shortcut: 'Ctrl+D',
                            onSelect: () => duplicateNode(n),
                          },
                          {
                            id: 'top',
                            label: 'Trazer ao topo',
                            icon: <ArrowUp className="w-3.5 h-3.5" />,
                            shortcut: 'Ctrl+Shift+]',
                            onSelect: () => reorderNode(n.id, 'top'),
                          },
                          {
                            id: 'bottom',
                            label: 'Enviar ao fundo',
                            icon: <ArrowDown className="w-3.5 h-3.5" />,
                            shortcut: 'Ctrl+Shift+[',
                            onSelect: () => reorderNode(n.id, 'bottom'),
                          },
                          {
                            id: 'vis',
                            label: n.visible ? 'Ocultar' : 'Mostrar',
                            icon: n.visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />,
                            onSelect: () => updateNode(n.id, { visible: !n.visible }, true),
                          },
                          {
                            id: 'lock',
                            label: n.locked ? 'Destravar' : 'Travar',
                            icon: n.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />,
                            onSelect: () => updateNode(n.id, { locked: !n.locked }, true),
                          },
                          { type: 'divider', id: 'd_del' },
                          {
                            id: 'del',
                            label: 'Excluir',
                            icon: <Trash2 className="w-3.5 h-3.5" />,
                            danger: true,
                            onSelect: () => deleteNode(n.id),
                          },
                        ],
                        n.name
                      );
                    }}
                    className={`group flex items-center gap-1.5 px-2 py-1 text-xs rounded-md cursor-pointer transition-colors ${
                      isDropTarget ? 'border-t-2 border-[var(--cg-accent)]' : 'border-t-2 border-transparent'
                    } ${
                      active
                        ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]'
                    }`}
                  >
                    {n.kind === 'frame' ? (
                      <Frame className="w-3 h-3 shrink-0 opacity-80" />
                    ) : n.kind === 'text' ? (
                      <Type className="w-3 h-3 shrink-0 opacity-70" />
                    ) : n.kind === 'ellipse' ? (
                      <Circle className="w-3 h-3 shrink-0 opacity-70" />
                    ) : n.kind === 'line' ? (
                      <Minus className="w-3 h-3 shrink-0 opacity-70" />
                    ) : (
                      <Square className="w-3 h-3 shrink-0 opacity-70" />
                    )}
                    {isRenaming ? (
                      <input
                        autoFocus
                        type="text"
                        value={n.name}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => updateNode(n.id, { name: e.target.value })}
                        onBlur={() => setRenamingLayerId(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === 'Escape') setRenamingLayerId(null);
                        }}
                        className="flex-1 min-w-0 bg-[#0E1116] px-1 rounded text-xs text-[var(--cg-ink)] focus:outline-none ring-1 ring-[var(--cg-accent)]"
                      />
                    ) : (
                      <span className={`truncate flex-1 ${!n.visible ? 'opacity-40 line-through' : ''}`}>
                        {n.name}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateNode(n.id, { visible: !n.visible }, true);
                      }}
                      title={n.visible ? 'Ocultar' : 'Mostrar'}
                      aria-label="Visibilidade"
                      className={`${n.visible ? 'opacity-0 group-hover:opacity-100' : 'opacity-80'} p-0.5 hover:text-white`}
                    >
                      {n.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateNode(n.id, { locked: !n.locked }, true);
                      }}
                      title={n.locked ? 'Destravar' : 'Travar'}
                      aria-label="Travar"
                      className={`${n.locked ? 'opacity-90 text-amber-400' : 'opacity-0 group-hover:opacity-100'} p-0.5 hover:text-white`}
                    >
                      {n.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        {/* Center Infinite Canvas */}
        <div
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              const rect = canvasRef.current?.getBoundingClientRect();
              const nextZoom = Math.max(
                0.25,
                Math.min(2.5, +(zoom * Math.exp(-e.deltaY * 0.002)).toFixed(2))
              );
              if (rect && nextZoom !== zoom) {
                const mx = e.clientX - rect.left;
                const my = e.clientY - rect.top;
                const ratio = nextZoom / zoom;
                setPan({
                  x: Math.round(mx - (mx - pan.x) * ratio),
                  y: Math.round(my - (my - pan.y) * ratio),
                });
              }
              setZoom(nextZoom);
            } else {
              setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
            }
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const pt = toCanvasCoords(e.clientX, e.clientY);
            openMenu(
              e,
              [
                {
                  id: 'add_frame',
                  label: 'Novo Frame',
                  icon: <Frame className="w-3.5 h-3.5" />,
                  onSelect: () => createNodeAt('frame', pt.x, pt.y),
                },
                {
                  id: 'add_rect',
                  label: 'Retângulo',
                  icon: <Square className="w-3.5 h-3.5" />,
                  onSelect: () => createNodeAt('rect', pt.x, pt.y),
                },
                {
                  id: 'add_text',
                  label: 'Texto',
                  icon: <Type className="w-3.5 h-3.5" />,
                  onSelect: () => createNodeAt('text', pt.x, pt.y),
                },
                {
                  id: 'add_btn',
                  label: 'Botão',
                  icon: <RectangleHorizontal className="w-3.5 h-3.5" />,
                  onSelect: () => createNodeAt('button', pt.x, pt.y),
                },
                { type: 'divider', id: 'd1' },
                ...(clipboardRef.current.length > 0
                  ? [
                      {
                        id: 'paste',
                        label: 'Colar',
                        shortcut: 'Ctrl+V',
                        icon: <Copy className="w-3.5 h-3.5" />,
                        onSelect: () => duplicateNodes(clipboardRef.current),
                      },
                    ]
                  : []),
                {
                  id: 'fit_view',
                  label: 'Enquadrar conteúdo',
                  shortcut: '1',
                  icon: <Maximize2 className="w-3.5 h-3.5" />,
                  onSelect: fitToContent,
                },
                {
                  id: 'reset_view',
                  label: 'Centralizar visualização',
                  shortcut: '0',
                  icon: <RotateCcw className="w-3.5 h-3.5" />,
                  onSelect: () => {
                    setPan({ x: 80, y: 40 });
                    setZoom(0.85);
                  },
                },
                {
                  id: 'exp_svg',
                  label: 'Exportar SVG',
                  icon: <Download className="w-3.5 h-3.5" />,
                  onSelect: handleExportSvg,
                },
              ],
              'FigCraft'
            );
          }}
          className={`flex-1 relative overflow-hidden touch-none ${
            tool === 'pan' || spacePan
              ? 'cursor-grab active:cursor-grabbing'
              : tool === 'select'
              ? 'cursor-default'
              : 'cursor-crosshair'
          }`}
          style={{
            backgroundImage: 'radial-gradient(rgba(148,163,184,0.16) 1px, transparent 1px)',
            backgroundSize: `${Math.round(24 * zoom)}px ${Math.round(24 * zoom)}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        >
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute inset-0"
          >
            {nodes.map((node) => {
              if (!node.visible) return null;
              const isSelected = selectedIds.includes(node.id);
              const isSingleSelected = isSelected && selectedIds.length === 1;
              const isEditing = editingTextId === node.id;

              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (node.kind === 'text' || node.kind === 'button') {
                      setEditingTextId(node.id);
                    }
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const multi = selectedIds.includes(node.id) && selectedIds.length > 1;
                    if (!multi) setSelectedId(node.id);
                    openMenu(
                      e,
                      [
                        {
                          id: 'dup',
                          label: multi ? `Duplicar (${selectedIds.length})` : 'Duplicar',
                          icon: <Copy className="w-3.5 h-3.5" />,
                          shortcut: 'Ctrl+D',
                          onSelect: () => (multi ? duplicateNodes(selectedNodes) : duplicateNode(node)),
                        },
                        {
                          id: 'up',
                          label: 'Trazer para frente',
                          icon: <ArrowUp className="w-3.5 h-3.5" />,
                          shortcut: 'Ctrl+]',
                          onSelect: () => reorderNode(node.id, 1),
                        },
                        {
                          id: 'down',
                          label: 'Enviar para trás',
                          icon: <ArrowDown className="w-3.5 h-3.5" />,
                          shortcut: 'Ctrl+[',
                          onSelect: () => reorderNode(node.id, -1),
                        },
                        ...(node.kind === 'frame' && node.autoLayout && node.autoLayout !== 'none'
                          ? [
                              {
                                id: 'al',
                                label: 'Organizar Auto-Layout',
                                onSelect: () =>
                                  setNodes((prev) => applyFigAutoLayout(prev, node.id)),
                              },
                            ]
                          : []),
                        {
                          id: 'lock',
                          label: node.locked ? 'Destravar' : 'Travar',
                          icon: node.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />,
                          onSelect: () => updateNode(node.id, { locked: !node.locked }, true),
                        },
                        { type: 'divider', id: 'd_del' },
                        {
                          id: 'del',
                          label: multi ? `Excluir (${selectedIds.length})` : 'Excluir',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          danger: true,
                          shortcut: 'Del',
                          onSelect: () => (multi ? deleteNodesByIds(selectedIds) : deleteNode(node.id)),
                        },
                      ],
                      multi ? `${selectedIds.length} camadas` : node.name
                    );
                  }}
                  style={{
                    position: 'absolute',
                    left: `${node.x}px`,
                    top: `${node.y}px`,
                    width: `${node.width}px`,
                    height: `${node.height}px`,
                    opacity: node.opacity,
                    transform: node.rotation ? `rotate(${node.rotation}deg)` : undefined,
                  }}
                  className={isSelected ? 'ring-2 ring-[#3B82F6] ring-offset-1 ring-offset-transparent' : ''}
                >
                  {/* Frame label above top edge */}
                  {node.kind === 'frame' && (
                    <div className="absolute -top-6 left-0 text-[11px] font-mono text-[#94A3B8] whitespace-nowrap pointer-events-none">
                      {node.name} · {node.width}×{node.height}
                    </div>
                  )}

                  {node.kind === 'line' ? (
                    <div className="w-full h-full flex items-center">
                      <div
                        className="w-full rounded-full"
                        style={{
                          height: `${Math.max(1, node.strokeWidth)}px`,
                          backgroundColor: node.stroke || '#64748B',
                        }}
                      />
                    </div>
                  ) : node.kind === 'image' ? (
                    <div
                      className="w-full h-full overflow-hidden flex items-center justify-center"
                      style={{
                        backgroundColor: node.fill,
                        border: node.strokeWidth ? `${node.strokeWidth}px solid ${node.stroke}` : undefined,
                        borderRadius: `${node.radius}px`,
                      }}
                    >
                      {node.imageUrl ? (
                        <img
                          src={node.imageUrl}
                          alt={node.name}
                          draggable={false}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImagePlus className="w-6 h-6 text-[#64748B]" />
                      )}
                    </div>
                  ) : node.kind === 'text' ? (
                    isEditing ? (
                      <input
                        autoFocus
                        type="text"
                        value={node.text || ''}
                        onChange={(e) => updateNode(node.id, { text: e.target.value })}
                        onBlur={() => setEditingTextId(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setEditingTextId(null);
                        }}
                        style={{
                          fontSize: `${node.fontSize || 20}px`,
                          fontWeight: node.fontWeight || 600,
                          color: node.textColor || '#F8FAFC',
                          textAlign: node.textAlign || 'left',
                        }}
                        className="w-full h-full bg-transparent focus:outline-none"
                      />
                    ) : (
                      <div
                        style={{
                          fontSize: `${node.fontSize || 20}px`,
                          fontWeight: node.fontWeight || 600,
                          color: node.textColor || '#F8FAFC',
                          textAlign: node.textAlign || 'left',
                        }}
                        className="w-full h-full flex items-center overflow-hidden whitespace-pre-wrap"
                      >
                        <span className="w-full">{node.text || 'Texto'}</span>
                      </div>
                    )
                  ) : node.kind === 'button' ? (
                    <div
                      style={{
                        backgroundColor: node.fill,
                        border: node.strokeWidth ? `${node.strokeWidth}px solid ${node.stroke}` : undefined,
                        borderRadius: `${node.radius}px`,
                        boxShadow: node.shadow ? '0 10px 24px rgba(0,0,0,0.45)' : undefined,
                      }}
                      className="w-full h-full flex items-center justify-center px-3"
                    >
                      {isEditing ? (
                        <input
                          autoFocus
                          type="text"
                          value={node.text || ''}
                          onChange={(e) => updateNode(node.id, { text: e.target.value })}
                          onBlur={() => setEditingTextId(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') setEditingTextId(null);
                          }}
                          style={{
                            fontSize: `${node.fontSize || 14}px`,
                            fontWeight: node.fontWeight || 600,
                            color: node.textColor || '#FFFFFF',
                          }}
                          className="w-full text-center bg-transparent focus:outline-none"
                        />
                      ) : (
                        <span
                          style={{
                            fontSize: `${node.fontSize || 14}px`,
                            fontWeight: node.fontWeight || 600,
                            color: node.textColor || '#FFFFFF',
                          }}
                          className="truncate"
                        >
                          {node.text || 'Botão'}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div
                      className="w-full h-full"
                      style={{
                        backgroundColor: node.fill,
                        border: node.strokeWidth ? `${node.strokeWidth}px solid ${node.stroke}` : undefined,
                        borderRadius: node.kind === 'ellipse' ? '9999px' : `${node.radius}px`,
                        boxShadow: node.shadow ? '0 14px 32px rgba(0,0,0,0.45)' : undefined,
                      }}
                    />
                  )}

                  {/* 8-point resize handles (single unlocked selection) */}
                  {isSingleSelected && !node.locked && (
                    <>
                      {RESIZE_HANDLES.map((h) => (
                        <div
                          key={h.id}
                          onPointerDown={(e) => handleResizePointerDown(e, node, h.id)}
                          className={`absolute ${h.cls} w-2.5 h-2.5 rounded-[2px] bg-white border-[1.5px] border-[#3B82F6] shadow ${h.cursor}`}
                        />
                      ))}
                      <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#3B82F6] text-[9px] font-mono text-white whitespace-nowrap pointer-events-none shadow">
                        {node.width} × {node.height}
                      </div>
                    </>
                  )}
                </div>
              );
            })}

            {/* Click-and-drag ghost draft */}
            {drawDraft && (drawDraft.w > 2 || drawDraft.h > 2) && (
              <div
                className="pointer-events-none absolute border-2 border-dashed border-[#60A5FA] bg-[#3B82F6]/15"
                style={{
                  left: `${drawDraft.x}px`,
                  top: `${drawDraft.y}px`,
                  width: `${drawDraft.w}px`,
                  height: `${drawDraft.h}px`,
                  borderRadius: drawDraft.kind === 'ellipse' ? '9999px' : '6px',
                }}
              >
                <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#1D4ED8] text-[9px] font-mono text-white whitespace-nowrap">
                  {drawDraft.w} × {drawDraft.h}
                </div>
              </div>
            )}

            {/* Marquee selection box */}
            {marquee && (marquee.w > 3 || marquee.h > 3) && (
              <div
                className="pointer-events-none absolute border border-[#60A5FA] bg-[#3B82F6]/15"
                style={{
                  left: `${marquee.x}px`,
                  top: `${marquee.y}px`,
                  width: `${marquee.w}px`,
                  height: `${marquee.h}px`,
                }}
              />
            )}

            {/* Smart alignment snap guides */}
            {snapGuides.map((g, idx) =>
              g.axis === 'x' ? (
                <div
                  key={`gx_${idx}`}
                  className="pointer-events-none absolute top-[-4000px] h-[8000px] border-l border-dashed"
                  style={{
                    left: `${g.pos}px`,
                    borderColor: g.kind === 'center' ? '#F472B6' : '#38BDF8',
                  }}
                />
              ) : (
                <div
                  key={`gy_${idx}`}
                  className="pointer-events-none absolute left-[-4000px] w-[8000px] border-t border-dashed"
                  style={{
                    top: `${g.pos}px`,
                    borderColor: g.kind === 'center' ? '#F472B6' : '#38BDF8',
                  }}
                />
              )
            )}

            {/* Prototype connection overlay */}
            {showProto && protoEdges.length > 0 && (
              <svg
                className="pointer-events-none overflow-visible absolute top-0 left-0"
                width="1"
                height="1"
              >
                {protoEdges.map(({ from, to }) => {
                  const x1 = from.x + from.width;
                  const y1 = from.y + from.height / 2;
                  const x2 = to.x;
                  const y2 = to.y + to.height / 2;
                  const cx = (x1 + x2) / 2;
                  return (
                    <g key={`${from.id}_${to.id}`}>
                      <path
                        d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                        fill="none"
                        stroke="#60A5FA"
                        strokeWidth={2}
                        strokeDasharray="6 4"
                      />
                      <circle cx={x1} cy={y1} r={4} fill="#3B82F6" />
                      <circle cx={x2} cy={y2} r={4} fill="#4ADE80" />
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </div>

        {/* Right Inspector */}
        {rightOpen && (
          <aside className="hidden md:flex w-60 shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-surface)] flex-col overflow-y-auto p-3 space-y-4 text-xs">
            {selectedNodes.length > 0 ? (
              <>
                {/* Alignment & Distribute strip */}
                <div className="space-y-1.5 pb-2 border-b border-[var(--cg-border)]">
                  <div className="grid grid-cols-6 gap-0.5">
                    {(
                      [
                        ['left', AlignStartVertical, 'Alinhar à esquerda'],
                        ['centerX', AlignCenterVertical, 'Centralizar horizontal'],
                        ['right', AlignEndVertical, 'Alinhar à direita'],
                        ['top', AlignStartHorizontal, 'Alinhar ao topo'],
                        ['centerY', AlignCenterHorizontal, 'Centralizar vertical'],
                        ['bottom', AlignEndHorizontal, 'Alinhar à base'],
                      ] as const
                    ).map(([mode, Icon, lbl]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => alignSelection(mode)}
                        title={lbl}
                        aria-label={lbl}
                        className="p-1.5 rounded bg-[var(--cg-surface-soft)] hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-white flex justify-center"
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>
                  {selectedNodes.length >= 3 && (
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => distributeSelection('x')}
                        title="Distribuir horizontalmente"
                        aria-label="Distribuir horizontalmente"
                        className="py-1 rounded bg-[var(--cg-surface-soft)] hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-white flex items-center justify-center gap-1 text-[10px]"
                      >
                        <AlignHorizontalSpaceAround className="w-3 h-3" />
                        <span>Dist. H</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => distributeSelection('y')}
                        title="Distribuir verticalmente"
                        aria-label="Distribuir verticalmente"
                        className="py-1 rounded bg-[var(--cg-surface-soft)] hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-white flex items-center justify-center gap-1 text-[10px]"
                      >
                        <AlignVerticalSpaceAround className="w-3 h-3" />
                        <span>Dist. V</span>
                      </button>
                    </div>
                  )}
                </div>

                {selectedNodes.length > 1 ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--cg-ink-muted)]">
                      <span>{selectedNodes.length} selecionadas</span>
                      <button
                        type="button"
                        onClick={() => setSelectedIds([])}
                        className="hover:text-white"
                      >
                        Limpar
                      </button>
                    </div>
                    <label className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
                      <span>Fundo (lote)</span>
                      <input
                        type="color"
                        value={selectedNode?.fill.startsWith('#') ? selectedNode.fill : '#232C3B'}
                        onChange={(e) => updateSelectedNodes({ fill: e.target.value }, true)}
                        className="w-7 h-5 rounded cursor-pointer bg-transparent border-0"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--cg-ink-muted)]">
                      <span>Opacidade</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round((selectedNode?.opacity ?? 1) * 100)}
                        onChange={(e) =>
                          updateSelectedNodes({ opacity: Number(e.target.value) / 100 })
                        }
                        className="w-28 accent-[var(--cg-accent)]"
                      />
                    </label>
                    <div className="flex items-center gap-1 border-t border-[var(--cg-border)] pt-3">
                      <button
                        type="button"
                        onClick={() => duplicateNodes(selectedNodes)}
                        title="Duplicar seleção"
                        aria-label="Duplicar seleção"
                        className="flex-1 py-1.5 rounded bg-[var(--cg-surface-soft)] hover:bg-white/[0.06] flex justify-center"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNodesByIds(selectedIds)}
                        title="Excluir seleção"
                        aria-label="Excluir seleção"
                        className="flex-1 py-1.5 rounded bg-[var(--cg-surface-soft)] hover:text-[#FCA5A5] flex justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : selectedNode ? (
                  <>
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={selectedNode.name}
                    onChange={(e) => updateNode(selectedNode.id, { name: e.target.value })}
                    aria-label="Nome da camada"
                    className="w-full px-2 py-1 text-xs font-medium rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  />
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                    {(
                      [
                        ['X', 'x'],
                        ['Y', 'y'],
                        ['L', 'width'],
                        ['A', 'height'],
                      ] as const
                    ).map(([label, key]) => (
                      <label
                        key={key}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]"
                      >
                        <span className="text-[var(--cg-ink-muted)]">{label}</span>
                        <input
                          type="number"
                          value={selectedNode[key]}
                          onChange={(e) =>
                            updateNode(selectedNode.id, { [key]: Number(e.target.value) || 0 })
                          }
                          className="w-full bg-transparent text-right text-[var(--cg-ink)] focus:outline-none"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-[var(--cg-border)] pt-3">
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                    <label className="flex items-center gap-1 px-2 py-1 rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
                      <span className="text-[var(--cg-ink-muted)]">R</span>
                      <input
                        type="number"
                        min={0}
                        value={selectedNode.radius}
                        onChange={(e) =>
                          updateNode(selectedNode.id, { radius: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full bg-transparent text-right focus:outline-none"
                      />
                    </label>
                    <label className="flex items-center gap-1 px-2 py-1 rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
                      <span className="text-[var(--cg-ink-muted)]">°</span>
                      <input
                        type="number"
                        value={selectedNode.rotation}
                        onChange={(e) =>
                          updateNode(selectedNode.id, { rotation: Number(e.target.value) || 0 })
                        }
                        className="w-full bg-transparent text-right focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--cg-ink-muted)]">
                    <span>Opacidade</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(selectedNode.opacity * 100)}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { opacity: Number(e.target.value) / 100 })
                      }
                      className="w-28 accent-[var(--cg-accent)]"
                    />
                  </label>
                </div>

                {/* Fill & Stroke */}
                <div className="space-y-2 border-t border-[var(--cg-border)] pt-3">
                  <label className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
                    <span>Fundo</span>
                    <input
                      type="color"
                      value={selectedNode.fill.startsWith('#') ? selectedNode.fill : '#1E2430'}
                      onChange={(e) => updateNode(selectedNode.id, { fill: e.target.value })}
                      className="w-7 h-5 rounded cursor-pointer bg-transparent border-0"
                    />
                  </label>
                  <div className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
                    <span>Borda</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={selectedNode.stroke.startsWith('#') ? selectedNode.stroke : '#3B475C'}
                        onChange={(e) => updateNode(selectedNode.id, { stroke: e.target.value })}
                        className="w-7 h-5 rounded cursor-pointer bg-transparent border-0"
                      />
                      <input
                        type="number"
                        min={0}
                        max={24}
                        value={selectedNode.strokeWidth}
                        onChange={(e) =>
                          updateNode(selectedNode.id, {
                            strokeWidth: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-11 px-1.5 py-0.5 text-right font-mono rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                      />
                    </div>
                  </div>
                  <label className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
                    <span>Sombra</span>
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.shadow)}
                      onChange={(e) => updateNode(selectedNode.id, { shadow: e.target.checked })}
                      className="accent-[var(--cg-accent)]"
                    />
                  </label>
                </div>

                {/* Text options */}
                {(selectedNode.kind === 'text' || selectedNode.kind === 'button') && (
                  <div className="space-y-2 border-t border-[var(--cg-border)] pt-3">
                    <input
                      type="text"
                      value={selectedNode.text || ''}
                      onChange={(e) => updateNode(selectedNode.id, { text: e.target.value })}
                      placeholder="Texto"
                      className="w-full px-2 py-1 text-xs rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]"
                    />
                    <div className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
                      <span>Fonte</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={selectedNode.textColor || '#F8FAFC'}
                          onChange={(e) => updateNode(selectedNode.id, { textColor: e.target.value })}
                          className="w-6 h-5 bg-transparent border-0"
                        />
                        <input
                          type="number"
                          min={8}
                          max={96}
                          value={selectedNode.fontSize || 16}
                          onChange={(e) =>
                            updateNode(selectedNode.id, { fontSize: Number(e.target.value) || 14 })
                          }
                          className="w-12 px-1.5 py-0.5 text-right font-mono rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Frame Auto-Layout */}
                {selectedNode.kind === 'frame' && (
                  <div className="space-y-2 border-t border-[var(--cg-border)] pt-3">
                    <div className="text-[11px] text-[var(--cg-ink-muted)]">Auto-Layout</div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['none', 'Livre'],
                          ['column', 'Coluna'],
                          ['row', 'Linha'],
                        ] as const
                      ).map(([mode, lbl]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => updateNode(selectedNode.id, { autoLayout: mode }, true)}
                          className={`py-1 text-[10px] rounded border ${
                            (selectedNode.autoLayout || 'none') === mode
                              ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                              : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    {selectedNode.autoLayout && selectedNode.autoLayout !== 'none' && (
                      <>
                        <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                          <label className="flex items-center gap-1 px-1.5 py-1 rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
                            <span className="text-[var(--cg-ink-muted)]">Gap</span>
                            <input
                              type="number"
                              min={0}
                              value={selectedNode.gap ?? 12}
                              onChange={(e) =>
                                updateNode(selectedNode.id, { gap: Number(e.target.value) || 0 })
                              }
                              className="w-full bg-transparent text-right focus:outline-none"
                            />
                          </label>
                          <label className="flex items-center gap-1 px-1.5 py-1 rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
                            <span className="text-[var(--cg-ink-muted)]">Pad</span>
                            <input
                              type="number"
                              min={0}
                              value={selectedNode.padding ?? 16}
                              onChange={(e) =>
                                updateNode(selectedNode.id, { padding: Number(e.target.value) || 0 })
                              }
                              className="w-full bg-transparent text-right focus:outline-none"
                            />
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setNodes((prev) => applyFigAutoLayout(prev, selectedNode.id))
                          }
                          className="w-full py-1 text-[11px] rounded bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] hover:bg-[var(--cg-accent)] hover:text-white transition-colors"
                        >
                          Aplicar
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Prototype link */}
                {selectedNode.kind !== 'frame' && frames.length > 0 && (
                  <div className="space-y-1.5 border-t border-[var(--cg-border)] pt-3">
                    <div className="text-[11px] text-[var(--cg-ink-muted)]">Protótipo</div>
                    <select
                      value={selectedNode.linkToFrameId || ''}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { linkToFrameId: e.target.value || undefined }, true)
                      }
                      aria-label="Destino do protótipo"
                      className="w-full px-2 py-1 text-[11px] rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]"
                    >
                      <option value="">Sem link</option>
                      {frames.map((f) => (
                        <option key={f.id} value={f.id}>
                          → {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-1 border-t border-[var(--cg-border)] pt-3">
                  <button
                    type="button"
                    onClick={() => duplicateNode(selectedNode)}
                    title="Duplicar"
                    aria-label="Duplicar camada"
                    className="flex-1 py-1.5 rounded bg-[var(--cg-surface-soft)] hover:bg-white/[0.06] flex justify-center"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNode(selectedNode.id)}
                    title="Excluir"
                    aria-label="Excluir camada"
                    className="flex-1 py-1.5 rounded bg-[var(--cg-surface-soft)] hover:text-[#FCA5A5] flex justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                  </>
                ) : null}
              </>
            ) : (
              <div className="m-auto text-[11px] text-[var(--cg-ink-muted)] font-mono">—</div>
            )}
          </aside>
        )}
      </div>

      {/* Interactive Prototype Player Overlay */}
      {playFrame && (
        <div className="fixed inset-0 z-50 bg-[#07090D]/95 flex flex-col items-center justify-center p-4">
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <select
              value={playFrame.id}
              onChange={(e) => setPlayFrameId(e.target.value)}
              className="px-2.5 py-1 text-xs rounded-lg bg-[#161B22] border border-[#2A313D] text-[#F1F5F9]"
            >
              {frames.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setPlayFrameId(null)}
              title="Fechar protótipo"
              aria-label="Fechar protótipo"
              className="p-2 rounded-lg bg-[#161B22] border border-[#2A313D] text-[#F1F5F9]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="relative overflow-hidden shadow-2xl border border-white/10"
            style={{
              width: `${Math.min(playFrame.width, window.innerWidth - 48)}px`,
              height: `${Math.min(playFrame.height, window.innerHeight - 100)}px`,
              backgroundColor: playFrame.fill,
              borderRadius: `${playFrame.radius}px`,
            }}
          >
            {getFigFrameChildIds(nodes, playFrame.id).map((cid) => {
              const child = nodes.find((n) => n.id === cid);
              if (!child || !child.visible) return null;
              const clickable = Boolean(child.linkToFrameId);
              return (
                <div
                  key={child.id}
                  onClick={() => {
                    if (child.linkToFrameId) setPlayFrameId(child.linkToFrameId);
                  }}
                  style={{
                    position: 'absolute',
                    left: `${child.x - playFrame.x}px`,
                    top: `${child.y - playFrame.y}px`,
                    width: `${child.width}px`,
                    height: `${child.height}px`,
                    opacity: child.opacity,
                    backgroundColor: child.kind === 'text' || child.kind === 'line' ? 'transparent' : child.fill,
                    borderRadius: child.kind === 'ellipse' ? '9999px' : `${child.radius}px`,
                    border: child.strokeWidth && child.kind !== 'line' ? `${child.strokeWidth}px solid ${child.stroke}` : undefined,
                  }}
                  className={clickable ? 'cursor-pointer hover:brightness-110 transition' : ''}
                >
                  {(child.kind === 'text' || child.kind === 'button') && (
                    <div
                      style={{
                        fontSize: `${child.fontSize || 16}px`,
                        fontWeight: child.fontWeight || 600,
                        color: child.textColor || '#FFFFFF',
                        textAlign: child.textAlign || (child.kind === 'button' ? 'center' : 'left'),
                      }}
                      className="w-full h-full flex items-center justify-center px-2"
                    >
                      <span className="w-full">{child.text}</span>
                    </div>
                  )}
                  {child.kind === 'image' && child.imageUrl && (
                    <img src={child.imageUrl} alt="" className="w-full h-full object-cover rounded-[inherit]" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      <MediaImportModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        multiple
        title="FigCraft — Importar imagem / Pinterest"
        onImport={(items) => {
          items.forEach((item, idx) => {
            createNodeAt('image', 180 + idx * 36, 140 + idx * 36, {
              imageUrl: item.dataUrl,
              name: item.name.slice(0, 28) || 'Imagem',
            });
          });
          if (items.length > 0) {
            onNotify(
              items.length === 1
                ? 'Imagem adicionada ao canvas.'
                : `${items.length} imagens adicionadas ao canvas.`
            );
          }
        }}
      />
    </div>
  );
}
