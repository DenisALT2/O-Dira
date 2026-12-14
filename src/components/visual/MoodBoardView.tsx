import { useTouchPinchPan } from '../../hooks/useTouchPinchPan';
import { CollapsibleInspectorPanel } from '../ui';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent,
  type WheelEvent,
} from 'react';
import { sanitizeAssetUrl } from '../../services/storageService';
import { CollaborativeCursorsOverlay } from '../P2pCoopWidgets';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpToLine,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Columns,
  Copy,
  ExternalLink,
  FolderKanban,
  Frame,
  Group,
  Hand,
  Heading2,
  History,
  ImagePlus,
  Link2,
  Maximize2,
  MousePointer2,
  PenTool,
  Plus,
  Redo2,
  Spline,
  StickyNote,
  Tag,
  Trash2,
  Undo2,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ArtModuleId,
  GalleryMediaItem,
  MoodBoard,
  MoodBoardSection,
  MoodCard,
  MoodCardKind,
  MoodConnector,
} from '../../types/vault';
import { ART_MODULES } from '../../data/workspaceFormats';
import { findMoodBoardPath } from '../../utils/visualLogic';
import { generateId } from '../../utils/vaultLogic';
import { MediaImportModal } from '../MediaImportModal';
import { useContextMenu, type ContextMenuEntry } from '../ContextMenu';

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
  boardTitle?: string;
  boardIdPrefix?: string;
  inspectorStorageKey?: string;
}

const CARD_TONES = [
  { id: '#1A202C', label: 'Obsidiana' },
  { id: '#2B2518', label: 'Creme Escuro' },
  { id: '#162B24', label: 'Bosque' },
  { id: '#1A263D', label: 'Cobalto' },
  { id: '#331C24', label: 'Rosa Sombrio' },
  { id: '#2A1E3B', label: 'Ameixa' },
];

const FRAME_TONES = [
  { id: '#3B82F6', label: 'Azul' },
  { id: '#10B981', label: 'Esmeralda' },
  { id: '#F59E0B', label: 'Âmbar' },
  { id: '#EC4899', label: 'Rosa' },
  { id: '#8B5CF6', label: 'Violeta' },
  { id: '#64748B', label: 'Ardósia' },
];

type ToolMode = 'select' | 'pan' | 'connect' | 'draw';

interface SnapGuideLine {
  axis: 'x' | 'y';
  pos: number;
}

interface MoodHistoryEntry {
  id: string;
  label: string;
  timestamp: string;
  cards: MoodCard[];
  frames: MoodBoardSection[];
  connectors: MoodConnector[];
  strokes: MoodBoard['strokes'];
}

function estimateCardHeight(card: MoodCard): number {
  if (card.height) return card.height;
  if (card.kind === 'column') return 380;
  if (card.kind === 'heading') return 44;
  if (card.kind === 'image') return 220;
  if (card.kind === 'todo') return 110 + (card.todos?.length || 0) * 26;
  return 150;
}

const SNAP_THRESHOLD = 8;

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
  boardTitle = 'MoodBoard',
  boardIdPrefix = 'moodboard',
  inspectorStorageKey = 'odira_panel_moodboard',
}: MoodBoardViewProps) {
  const { openMenu } = useContextMenu();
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
  const { touchHandlers: pinchPanHandlers } = useTouchPinchPan({
    onPinchZoom: (ratio) => setZoom((z) => Math.max(0.35, Math.min(2, +(z * ratio).toFixed(3)))),
    onPan: (dx, dy) => setPan((p) => ({ x: p.x + dx, y: p.y + dy })),
  });
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null);
  const [selectedConnectorId, setSelectedConnectorId] = useState<string | null>(null);
  const [editingConnectorId, setEditingConnectorId] = useState<string | null>(null);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [galleryPickerOpen, setGalleryPickerOpen] = useState(false);
  const [drawColor, setDrawColor] = useState('#60A5FA');
  const [liveStroke, setLiveStroke] = useState<Array<{ x: number; y: number }> | null>(null);
  const [newBoardName, setNewBoardName] = useState('');
  const [snapGuides, setSnapGuides] = useState<SnapGuideLine[]>([]);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null
  );
  const [spaceDown, setSpaceDown] = useState(false);
  const [stageSize, setStageSize] = useState({ w: 960, h: 640 });
  const [historyEntries, setHistoryEntries] = useState<MoodHistoryEntry[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [pendingInsertCoords, setPendingInsertCoords] = useState<{ x: number; y: number } | null>(
    null
  );

  const stageRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const dragRef = useRef<
    | { kind: 'pan'; startX: number; startY: number; origX: number; origY: number }
    | {
        kind: 'cards';
        anchorCardId: string;
        startX: number;
        startY: number;
        origPositions: Record<string, { x: number; y: number }>;
      }
    | {
        kind: 'card_resize';
        cardId: string;
        startX: number;
        startY: number;
        origW: number;
        origH: number;
      }
    | {
        kind: 'marquee';
        startCanvasX: number;
        startCanvasY: number;
        additive: boolean;
        baseSelection: string[];
      }
    | {
        kind: 'frame_move';
        frameId: string;
        startX: number;
        startY: number;
        origX: number;
        origY: number;
        containedCards: Record<string, { x: number; y: number }>;
      }
    | {
        kind: 'frame_resize';
        frameId: string;
        startX: number;
        startY: number;
        origW: number;
        origH: number;
      }
    | null
  >(null);

  const [coopOpen, setCoopOpen] = useState(false);

  // Initialize / reset compact action history when switching boards
  useEffect(() => {
    if (!activeBoard) return;
    const initial: MoodHistoryEntry = {
      id: generateId('mh'),
      label: 'Estado inicial',
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      cards: activeBoard.cards,
      frames: activeBoard.frames || [],
      connectors: activeBoard.connectors,
      strokes: activeBoard.strokes,
    };
    setHistoryEntries([initial]);
    setHistoryCursor(0);
    setHistoryOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBoard?.id]);

  const applyBoardMutation = useCallback(
    (label: string, updater: (b: MoodBoard) => MoodBoard) => {
      if (!activeBoard) return;
      const nextBoard = updater(activeBoard);
      onUpdateBoard(activeBoard.id, () => nextBoard);
      const entry: MoodHistoryEntry = {
        id: generateId('mh'),
        label,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        cards: nextBoard.cards,
        frames: nextBoard.frames || [],
        connectors: nextBoard.connectors,
        strokes: nextBoard.strokes,
      };
      setHistoryEntries((prev) => {
        const sliced = prev.slice(0, Math.max(0, historyCursor + 1));
        return [...sliced.slice(-29), entry];
      });
      setHistoryCursor((prev) => Math.min(29, Math.max(0, prev + 1)));
    },
    [activeBoard, historyCursor, onUpdateBoard]
  );

  const jumpHistory = useCallback(
    (targetIdx: number) => {
      if (!activeBoard) return;
      if (targetIdx < 0 || targetIdx >= historyEntries.length) return;
      const target = historyEntries[targetIdx];
      onUpdateBoard(activeBoard.id, (b) => ({
        ...b,
        cards: target.cards,
        frames: target.frames,
        connectors: target.connectors,
        strokes: target.strokes,
        updatedAt: new Date().toISOString(),
      }));
      setHistoryCursor(targetIdx);
      setSelectedCardIds([]);
      setSelectedFrameId(null);
      setSelectedConnectorId(null);
    },
    [activeBoard, historyEntries, onUpdateBoard]
  );

  const undoBoard = useCallback(() => {
    if (historyCursor > 0) jumpHistory(historyCursor - 1);
  }, [historyCursor, jumpHistory]);

  const redoBoard = useCallback(() => {
    if (historyCursor < historyEntries.length - 1) jumpHistory(historyCursor + 1);
  }, [historyCursor, historyEntries.length, jumpHistory]);

  // Measure stage dimensions for accurate minimap viewport rectangle
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setStageSize({ w: r.width, h: r.height });
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Space-to-pan + Ctrl+Z / Ctrl+Y + Delete/Ctrl+D/Escape shortcuts (guarded against text inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redoBoard();
        else undoBoard();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redoBoard();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd' && activeBoard && selectedCardIds.length === 1) {
        e.preventDefault();
        const target = activeBoard.cards.find((c) => c.id === selectedCardIds[0]);
        if (target) {
          const copy: MoodCard = {
            ...target,
            id: generateId('mc'),
            x: target.x + 28,
            y: target.y + 28,
            title: target.title ? `${target.title} (cópia)` : 'Cópia',
            todos: target.todos?.map((t) => ({ ...t, id: generateId('td') })),
            order: activeBoard.cards.length,
          };
          applyBoardMutation(`Duplicar ${target.title || 'cartão'}`, (b) => ({
            ...b,
            cards: [...b.cards, copy],
            updatedAt: new Date().toISOString(),
          }));
          setSelectedCardIds([copy.id]);
        }
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && activeBoard) {
        if (selectedCardIds.length > 0) {
          e.preventDefault();
          const delSet = new Set(selectedCardIds);
          applyBoardMutation(`Excluir ${selectedCardIds.length} cartões`, (b) => ({
            ...b,
            cards: b.cards.filter((c) => !delSet.has(c.id)),
            connectors: b.connectors.filter(
              (cn) => !delSet.has(cn.fromId) && !delSet.has(cn.toId)
            ),
            updatedAt: new Date().toISOString(),
          }));
          setSelectedCardIds([]);
          return;
        }
        if (selectedConnectorId) {
          e.preventDefault();
          applyBoardMutation('Excluir conector', (b) => ({
            ...b,
            connectors: b.connectors.filter((cn) => cn.id !== selectedConnectorId),
            updatedAt: new Date().toISOString(),
          }));
          setSelectedConnectorId(null);
          setEditingConnectorId(null);
          return;
        }
        if (selectedFrameId) {
          e.preventDefault();
          applyBoardMutation('Remover seção', (b) => ({
            ...b,
            frames: (b.frames || []).filter((f) => f.id !== selectedFrameId),
            updatedAt: new Date().toISOString(),
          }));
          setSelectedFrameId(null);
          return;
        }
      }
      if (e.key === 'Escape') {
        setQuickCreateOpen(false);
        setConnectFromId(null);
        setTool('select');
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpaceDown(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    activeBoard,
    applyBoardMutation,
    redoBoard,
    selectedCardIds,
    selectedConnectorId,
    selectedFrameId,
    undoBoard,
  ]);

  if (!activeBoard) return null;

  const frames = activeBoard.frames || [];
  const selectedCard =
    selectedCardIds.length === 1
      ? activeBoard.cards.find((c) => c.id === selectedCardIds[0]) || null
      : null;
  const selectedFrame = selectedFrameId
    ? frames.find((f) => f.id === selectedFrameId) || null
    : null;
  const selectedConnector = selectedConnectorId
    ? activeBoard.connectors.find((cn) => cn.id === selectedConnectorId) || null
    : null;

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 100, y: 100 };
    return {
      x: Math.round((clientX - rect.left - pan.x) / zoom),
      y: Math.round((clientY - rect.top - pan.y) / zoom),
    };
  };

  const getViewportCenterCoords = (offsetIdx = 0) => {
    const stagger = (offsetIdx % 5) * 24;
    return {
      x: Math.round((stageSize.w / 2 - pan.x) / zoom - 120 + stagger),
      y: Math.round((stageSize.h / 2 - pan.y) / zoom - 70 + stagger),
    };
  };

  const fitBoardView = () => {
    if (activeBoard.cards.length === 0 && frames.length === 0) {
      setZoom(1);
      setPan({ x: 40, y: 40 });
      return;
    }
    const xs = [
      ...activeBoard.cards.flatMap((c) => [c.x, c.x + c.width]),
      ...frames.flatMap((f) => [f.x, f.x + f.width]),
    ];
    const ys = [
      ...activeBoard.cards.flatMap((c) => [c.y, c.y + estimateCardHeight(c)]),
      ...frames.flatMap((f) => [f.y, f.y + f.height]),
    ];
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const contentW = Math.max(240, maxX - minX + 120);
    const contentH = Math.max(200, maxY - minY + 120);
    const nextZoom = Math.max(
      0.35,
      Math.min(1.15, Number(Math.min(stageSize.w / contentW, stageSize.h / contentH).toFixed(2)))
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setZoom(nextZoom);
    setPan({
      x: Math.round(stageSize.w / 2 - cx * nextZoom),
      y: Math.round(stageSize.h / 2 - cy * nextZoom),
    });
  };

  const addCard = (kind: MoodCardKind, extra?: Partial<MoodCard>) => {
    const count = activeBoard.cards.length;
    const center = getViewportCenterCoords(count);
    const baseX = center.x;
    const baseY = center.y;

    let nestedBoardId: string | undefined;
    if (kind === 'board') {
      nestedBoardId = onCreateBoard(extra?.title || 'Sub-quadro', activeBoard.id);
    }

    const card: MoodCard = {
      id: generateId('mc'),
      kind,
      x: extra?.x ?? baseX,
      y: extra?.y ?? baseY,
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

    applyBoardMutation(`Adicionar ${card.title}`, (b) => ({
      ...b,
      cards: [...b.cards, card],
      updatedAt: new Date().toISOString(),
    }));
    setSelectedCardIds([card.id]);
    setSelectedFrameId(null);
    setSelectedConnectorId(null);
    setQuickCreateOpen(false);
  };

  const addFrame = (custom?: Partial<MoodBoardSection>) => {
    const count = frames.length;
    const center = getViewportCenterCoords(count);
    const frame: MoodBoardSection = {
      id: generateId('mfrm'),
      title: custom?.title ?? `Seção ${count + 1}`,
      x: custom?.x ?? center.x - 100,
      y: custom?.y ?? center.y - 80,
      width: custom?.width ?? 520,
      height: custom?.height ?? 360,
      color: custom?.color ?? FRAME_TONES[count % FRAME_TONES.length].id,
    };
    applyBoardMutation(`Criar seção ${frame.title}`, (b) => ({
      ...b,
      frames: [...(b.frames || []), frame],
      updatedAt: new Date().toISOString(),
    }));
    setSelectedFrameId(frame.id);
    setSelectedCardIds([]);
    setSelectedConnectorId(null);
    setQuickCreateOpen(false);
  };

  const groupSelectionIntoFrame = (overrideCards?: MoodCard[]) => {
    const selCards =
      overrideCards && overrideCards.length > 0
        ? overrideCards
        : activeBoard.cards.filter((c) => selectedCardIds.includes(c.id));
    if (selCards.length === 0) return;
    const pad = 28;
    const topPad = 48;
    const minX = Math.min(...selCards.map((c) => c.x)) - pad;
    const minY = Math.min(...selCards.map((c) => c.y)) - topPad;
    const maxX = Math.max(...selCards.map((c) => c.x + c.width)) + pad;
    const maxY = Math.max(...selCards.map((c) => c.y + estimateCardHeight(c))) + pad;
    addFrame({
      title: `Grupo (${selCards.length})`,
      x: Math.round(minX),
      y: Math.round(minY),
      width: Math.max(260, Math.round(maxX - minX)),
      height: Math.max(200, Math.round(maxY - minY)),
    });
    onNotify(`Grupo criado com ${selCards.length} ${selCards.length === 1 ? 'cartão' : 'cartões'}.`);
  };

  const updateFrame = (frameId: string, updater: (f: MoodBoardSection) => MoodBoardSection) => {
    onUpdateBoard(activeBoard.id, (b) => ({
      ...b,
      frames: (b.frames || []).map((f) => (f.id === frameId ? updater(f) : f)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const removeFrame = (frameId: string) => {
    applyBoardMutation('Remover seção', (b) => ({
      ...b,
      frames: (b.frames || []).filter((f) => f.id !== frameId),
      updatedAt: new Date().toISOString(),
    }));
    if (selectedFrameId === frameId) setSelectedFrameId(null);
  };

  const updateCard = (cardId: string, updater: (c: MoodCard) => MoodCard) => {
    onUpdateBoard(activeBoard.id, (b) => ({
      ...b,
      cards: b.cards.map((c) => (c.id === cardId ? updater(c) : c)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const removeCard = (cardId: string) => {
    applyBoardMutation('Excluir cartão', (b) => ({
      ...b,
      cards: b.cards.filter((c) => c.id !== cardId),
      connectors: b.connectors.filter((cn) => cn.fromId !== cardId && cn.toId !== cardId),
      updatedAt: new Date().toISOString(),
    }));
    setSelectedCardIds((prev) => prev.filter((id) => id !== cardId));
  };

  const duplicateCard = (card: MoodCard) => {
    const copy: MoodCard = {
      ...card,
      id: generateId('mc'),
      x: card.x + 28,
      y: card.y + 28,
      title: card.title ? `${card.title} (cópia)` : 'Cópia',
      todos: card.todos?.map((t) => ({ ...t, id: generateId('td') })),
      order: activeBoard.cards.length,
    };
    applyBoardMutation(`Duplicar ${card.title || 'cartão'}`, (b) => ({
      ...b,
      cards: [...b.cards, copy],
      updatedAt: new Date().toISOString(),
    }));
    setSelectedCardIds([copy.id]);
    onNotify('Cartão duplicado.');
  };

  const bringCardToFront = (cardId: string) => {
    applyBoardMutation('Trazer para frente', (b) => {
      const target = b.cards.find((c) => c.id === cardId);
      if (!target) return b;
      const ordered = [...b.cards.filter((c) => c.id !== cardId), target].map((c, idx) => ({
        ...c,
        order: idx,
      }));
      return { ...b, cards: ordered, updatedAt: new Date().toISOString() };
    });
  };

  const sendCardToBack = (cardId: string) => {
    applyBoardMutation('Enviar para trás', (b) => {
      const target = b.cards.find((c) => c.id === cardId);
      if (!target) return b;
      const ordered = [target, ...b.cards.filter((c) => c.id !== cardId)].map((c, idx) => ({
        ...c,
        order: idx,
      }));
      return { ...b, cards: ordered, updatedAt: new Date().toISOString() };
    });
  };

  const copyCardPayload = async (card: MoodCard) => {
    const text =
      card.kind === 'image' && card.imageUrl
        ? card.imageUrl
        : [card.title, card.content, card.linkUrl].filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onNotify(
        card.kind === 'image' && card.imageUrl
          ? 'Referência da imagem copiada.'
          : 'Texto do cartão copiado.'
      );
    } catch {
      onNotify('Não foi possível acessar a área de transferência.');
    }
  };

  const handleStageWheel = (e: WheelEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.preventDefault();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    const nextZoom = Math.max(0.25, Math.min(3, Number((zoom * factor).toFixed(3))));
    if (nextZoom === zoom) return;
    const worldX = (mouseX - pan.x) / zoom;
    const worldY = (mouseY - pan.y) / zoom;
    setZoom(nextZoom);
    setPan({
      x: Math.round(mouseX - worldX * nextZoom),
      y: Math.round(mouseY - worldY * nextZoom),
    });
  };

  const handleCardContextMenu = (e: ReactMouseEvent<HTMLDivElement>, card: MoodCard) => {
    const groupTargets =
      selectedCardIds.length >= 2 && selectedCardIds.includes(card.id)
        ? activeBoard.cards.filter((c) => selectedCardIds.includes(c.id))
        : [card];
    const entries: ContextMenuEntry[] = [
      {
        id: 'copy-card',
        label: card.kind === 'image' ? 'Copiar Imagem' : 'Copiar Texto',
        icon: <Copy className="w-3.5 h-3.5" />,
        onSelect: () => {
          void copyCardPayload(card);
        },
      },
      {
        id: 'group-items',
        label:
          groupTargets.length > 1
            ? `Agrupar Itens (${groupTargets.length})`
            : 'Agrupar Itens em Seção',
        icon: <Group className="w-3.5 h-3.5" />,
        onSelect: () => groupSelectionIntoFrame(groupTargets),
      },
      { type: 'divider', id: 'div-order' },
      {
        id: 'bring-front',
        label: 'Trazer para Frente',
        icon: <ArrowUpToLine className="w-3.5 h-3.5" />,
        onSelect: () => bringCardToFront(card.id),
      },
      {
        id: 'send-back',
        label: 'Enviar para Trás',
        icon: <ArrowDownToLine className="w-3.5 h-3.5" />,
        onSelect: () => sendCardToBack(card.id),
      },
      { type: 'divider', id: 'div-edit' },
      {
        id: 'duplicate-card',
        label: 'Duplicar',
        icon: <Copy className="w-3.5 h-3.5" />,
        onSelect: () => duplicateCard(card),
      },
      {
        id: 'delete-card',
        label:
          selectedCardIds.length > 1 && selectedCardIds.includes(card.id)
            ? `Excluir Selecionados (${selectedCardIds.length})`
            : 'Excluir',
        icon: <Trash2 className="w-3.5 h-3.5" />,
        danger: true,
        onSelect: () => {
          if (selectedCardIds.length > 1 && selectedCardIds.includes(card.id)) {
            removeSelectedCards();
          } else {
            removeCard(card.id);
          }
        },
      },
    ];
    openMenu(e, entries, card.title || 'Cartão');
  };

  const removeSelectedCards = () => {
    if (selectedCardIds.length === 0) return;
    const delSet = new Set(selectedCardIds);
    applyBoardMutation(`Excluir ${selectedCardIds.length} cartões`, (b) => ({
      ...b,
      cards: b.cards.filter((c) => !delSet.has(c.id)),
      connectors: b.connectors.filter((cn) => !delSet.has(cn.fromId) && !delSet.has(cn.toId)),
      updatedAt: new Date().toISOString(),
    }));
    setSelectedCardIds([]);
  };

  const updateConnector = (connId: string, updater: (cn: MoodConnector) => MoodConnector) => {
    onUpdateBoard(activeBoard.id, (b) => ({
      ...b,
      connectors: b.connectors.map((cn) => (cn.id === connId ? updater(cn) : cn)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const removeConnector = (connId: string) => {
    onUpdateBoard(activeBoard.id, (b) => ({
      ...b,
      connectors: b.connectors.filter((cn) => cn.id !== connId),
      updatedAt: new Date().toISOString(),
    }));
    if (selectedConnectorId === connId) setSelectedConnectorId(null);
    if (editingConnectorId === connId) setEditingConnectorId(null);
  };

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  };

  const buildCanvasCreationEntries = (coords: { x: number; y: number }): ContextMenuEntry[] => [
    { type: 'label', id: 'ctx-lbl-add', text: `Criar em (${coords.x}, ${coords.y})` },
    {
      id: 'ctx-add-note',
      label: 'Nota',
      icon: <StickyNote className="w-3.5 h-3.5" />,
      onSelect: () => addCard('note', { x: coords.x, y: coords.y }),
    },
    {
      id: 'ctx-add-column',
      label: 'Coluna',
      icon: <Columns className="w-3.5 h-3.5" />,
      onSelect: () => addCard('column', { x: coords.x, y: coords.y }),
    },
    {
      id: 'ctx-add-todo',
      label: 'Checklist',
      icon: <CheckSquare className="w-3.5 h-3.5" />,
      onSelect: () => addCard('todo', { x: coords.x, y: coords.y }),
    },
    {
      id: 'ctx-add-heading',
      label: 'Título',
      icon: <Heading2 className="w-3.5 h-3.5" />,
      onSelect: () => addCard('heading', { x: coords.x, y: coords.y }),
    },
    {
      id: 'ctx-add-link',
      label: 'Link / Módulo',
      icon: <Link2 className="w-3.5 h-3.5" />,
      onSelect: () => addCard('link', { x: coords.x, y: coords.y }),
    },
    {
      id: 'ctx-add-board',
      label: 'Sub-quadro',
      icon: <FolderKanban className="w-3.5 h-3.5" />,
      onSelect: () => addCard('board', { x: coords.x, y: coords.y }),
    },
    {
      id: 'ctx-add-frame',
      label: 'Seção / Frame',
      icon: <Frame className="w-3.5 h-3.5" />,
      onSelect: () => addFrame({ x: coords.x, y: coords.y }),
    },
    { type: 'divider', id: 'ctx-div-media' },
    {
      id: 'ctx-add-gallery',
      label: 'Imagem da Galeria',
      icon: <ImagePlus className="w-3.5 h-3.5" />,
      onSelect: () => {
        setPendingInsertCoords(coords);
        setGalleryPickerOpen(true);
      },
    },
    {
      id: 'ctx-add-upload',
      label: 'Pinterest / Upload de Foto',
      icon: <ImagePlus className="w-3.5 h-3.5" />,
      onSelect: () => {
        setPendingInsertCoords(coords);
        setMediaOpen(true);
      },
    },
    { type: 'divider', id: 'ctx-div-view' },
    {
      id: 'ctx-fit-view',
      label: 'Centralizar visão no quadro',
      icon: <Maximize2 className="w-3.5 h-3.5" />,
      onSelect: fitBoardView,
    },
  ];

  const handleStageContextMenu = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.shiftKey) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-mood-card]')) return;
    if (target.closest('[data-quick-add-ui]')) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    setQuickCreateOpen(false);
    openMenu(e, buildCanvasCreationEntries(pt), `Criar no ${boardTitle}`);
  };

  const handleStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-minimap]')) return;
    if (target.closest('[data-quick-add-ui]')) return;
    if (target.closest('[data-mood-connector]')) return;
    if (target.closest('[data-mood-card]') && tool !== 'pan' && !spaceDown) return;
    if (target.closest('[data-mood-frame-handle]') && tool !== 'pan' && !spaceDown) return;

    setEditingConnectorId(null);
    setQuickCreateOpen(false);

    // Long-press (~480ms) on mobile touch opens element creation context menu
    if (e.pointerType === 'touch' && tool === 'select') {
      clearLongPressTimer();
      const touchClientX = e.clientX;
      const touchClientY = e.clientY;
      longPressOriginRef.current = { x: touchClientX, y: touchClientY, pointerId: e.pointerId };
      longPressTimerRef.current = window.setTimeout(() => {
        dragRef.current = null;
        const pt = toCanvasCoords(touchClientX, touchClientY);
        const syntheticEvt = {
          clientX: touchClientX,
          clientY: touchClientY,
          shiftKey: false,
          preventDefault: () => {},
          stopPropagation: () => {},
        } as unknown as ReactMouseEvent<HTMLDivElement>;
        openMenu(syntheticEvt, buildCanvasCreationEntries(pt), `Criar no ${boardTitle}`);
        clearLongPressTimer();
      }, 480);
    }

    if (tool === 'draw') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setLiveStroke([pt]);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (tool === 'pan' || spaceDown || e.button === 1 || e.altKey) {
      setConnectFromId(null);
      dragRef.current = {
        kind: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // In 'select' mode on empty background: drag pans the board (mobile-friendly); Shift+drag does marquee multi-select
    if (tool === 'select') {
      const additive = e.shiftKey;
      if (!additive) {
        setSelectedCardIds([]);
        setSelectedFrameId(null);
        setSelectedConnectorId(null);
        setConnectFromId(null);
        dragRef.current = {
          kind: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          origX: pan.x,
          origY: pan.y,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const baseSelection = [...selectedCardIds];
      setSelectedFrameId(null);
      setSelectedConnectorId(null);
      setConnectFromId(null);
      setMarquee({ x: pt.x, y: pt.y, w: 0, h: 0 });
      dragRef.current = {
        kind: 'marquee',
        startCanvasX: pt.x,
        startCanvasY: pt.y,
        additive,
        baseSelection,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (longPressOriginRef.current) {
      const dist = Math.hypot(
        e.clientX - longPressOriginRef.current.x,
        e.clientY - longPressOriginRef.current.y
      );
      if (dist > 8) clearLongPressTimer();
    }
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
      return;
    }

    if (dr.kind === 'marquee') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const x = Math.min(dr.startCanvasX, pt.x);
      const y = Math.min(dr.startCanvasY, pt.y);
      const w = Math.abs(pt.x - dr.startCanvasX);
      const h = Math.abs(pt.y - dr.startCanvasY);
      setMarquee({ x, y, w, h });
      if (w > 4 || h > 4) {
        const hits = activeBoard.cards
          .filter((c) => {
            const ch = estimateCardHeight(c);
            return c.x + c.width >= x && c.x <= x + w && c.y + ch >= y && c.y <= y + h;
          })
          .map((c) => c.id);
        const merged = dr.additive
          ? Array.from(new Set([...dr.baseSelection, ...hits]))
          : hits;
        setSelectedCardIds(merged);
      }
      return;
    }

    if (dr.kind === 'cards') {
      let dx = Math.round((e.clientX - dr.startX) / zoom);
      let dy = Math.round((e.clientY - dr.startY) / zoom);

      const anchorCard = activeBoard.cards.find((c) => c.id === dr.anchorCardId);
      const anchorOrig = dr.origPositions[dr.anchorCardId];
      const movingSet = new Set(Object.keys(dr.origPositions));
      const guides: SnapGuideLine[] = [];

      if (anchorCard && anchorOrig && !e.altKey) {
        const aw = anchorCard.width;
        const ah = estimateCardHeight(anchorCard);
        const candX = anchorOrig.x + dx;
        const candY = anchorOrig.y + dy;

        const candXPoints = [
          { val: candX, offset: 0 },
          { val: candX + aw / 2, offset: aw / 2 },
          { val: candX + aw, offset: aw },
        ];
        const candYPoints = [
          { val: candY, offset: 0 },
          { val: candY + ah / 2, offset: ah / 2 },
          { val: candY + ah, offset: ah },
        ];

        let bestDxDiff = SNAP_THRESHOLD + 1;
        let snapXLine: number | null = null;
        let snapXAdjust = 0;

        let bestDyDiff = SNAP_THRESHOLD + 1;
        let snapYLine: number | null = null;
        let snapYAdjust = 0;

        for (const other of activeBoard.cards) {
          if (movingSet.has(other.id)) continue;
          const oh = estimateCardHeight(other);
          const otherXs = [other.x, other.x + other.width / 2, other.x + other.width];
          const otherYs = [other.y, other.y + oh / 2, other.y + oh];

          for (const cx of candXPoints) {
            for (const ox of otherXs) {
              const diff = Math.abs(cx.val - ox);
              if (diff <= SNAP_THRESHOLD && diff < bestDxDiff) {
                bestDxDiff = diff;
                snapXLine = ox;
                snapXAdjust = ox - cx.val;
              }
            }
          }
          for (const cy of candYPoints) {
            for (const oy of otherYs) {
              const diff = Math.abs(cy.val - oy);
              if (diff <= SNAP_THRESHOLD && diff < bestDyDiff) {
                bestDyDiff = diff;
                snapYLine = oy;
                snapYAdjust = oy - cy.val;
              }
            }
          }
        }

        if (snapXLine !== null) {
          dx += Math.round(snapXAdjust);
          guides.push({ axis: 'x', pos: snapXLine });
        }
        if (snapYLine !== null) {
          dy += Math.round(snapYAdjust);
          guides.push({ axis: 'y', pos: snapYLine });
        }
      }

      setSnapGuides(guides);
      onUpdateBoard(activeBoard.id, (b) => ({
        ...b,
        cards: b.cards.map((c) => {
          const orig = dr.origPositions[c.id];
          return orig ? { ...c, x: orig.x + dx, y: orig.y + dy } : c;
        }),
        updatedAt: new Date().toISOString(),
      }));
      return;
    }

    if (dr.kind === 'frame_move') {
      const dx = Math.round((e.clientX - dr.startX) / zoom);
      const dy = Math.round((e.clientY - dr.startY) / zoom);
      onUpdateBoard(activeBoard.id, (b) => ({
        ...b,
        frames: (b.frames || []).map((f) =>
          f.id === dr.frameId ? { ...f, x: dr.origX + dx, y: dr.origY + dy } : f
        ),
        cards: b.cards.map((c) => {
          const orig = dr.containedCards[c.id];
          return orig ? { ...c, x: orig.x + dx, y: orig.y + dy } : c;
        }),
        updatedAt: new Date().toISOString(),
      }));
      return;
    }

    if (dr.kind === 'card_resize') {
      const dx = Math.round((e.clientX - dr.startX) / zoom);
      const dy = Math.round((e.clientY - dr.startY) / zoom);
      updateCard(dr.cardId, (c) => ({
        ...c,
        width: Math.max(160, Math.min(720, dr.origW + dx)),
        height: Math.max(84, Math.min(720, dr.origH + dy)),
      }));
      return;
    }

    if (dr.kind === 'frame_resize') {
      const dx = Math.round((e.clientX - dr.startX) / zoom);
      const dy = Math.round((e.clientY - dr.startY) / zoom);
      updateFrame(dr.frameId, (f) => ({
        ...f,
        width: Math.max(220, dr.origW + dx),
        height: Math.max(160, dr.origH + dy),
      }));
    }
  };

  const handleStagePointerUp = () => {
    clearLongPressTimer();
    const dr = dragRef.current;
    if (tool === 'draw' && liveStroke && liveStroke.length >= 2) {
      const stroke = { id: generateId('st'), color: drawColor, width: 3, points: liveStroke };
      applyBoardMutation('Traço livre', (b) => ({
        ...b,
        strokes: [...b.strokes, stroke],
        updatedAt: new Date().toISOString(),
      }));
    } else if (
      dr &&
      (dr.kind === 'cards' ||
        dr.kind === 'card_resize' ||
        dr.kind === 'frame_move' ||
        dr.kind === 'frame_resize')
    ) {
      const label =
        dr.kind === 'cards'
          ? 'Mover cartão'
          : dr.kind === 'card_resize'
          ? 'Redimensionar cartão'
          : dr.kind === 'frame_move'
          ? 'Mover seção'
          : 'Redimensionar seção';
      const entry: MoodHistoryEntry = {
        id: generateId('mh'),
        label,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        cards: activeBoard.cards,
        frames: activeBoard.frames || [],
        connectors: activeBoard.connectors,
        strokes: activeBoard.strokes,
      };
      setHistoryEntries((prev) => {
        const sliced = prev.slice(0, Math.max(0, historyCursor + 1));
        return [...sliced.slice(-29), entry];
      });
      setHistoryCursor((prev) => Math.min(29, Math.max(0, prev + 1)));
    }
    setLiveStroke(null);
    setMarquee(null);
    setSnapGuides([]);
    dragRef.current = null;
  };

  const handleCardResizeDown = (e: PointerEvent<HTMLDivElement>, card: MoodCard) => {
    e.stopPropagation();
    setSelectedCardIds([card.id]);
    setSelectedFrameId(null);
    setSelectedConnectorId(null);
    dragRef.current = {
      kind: 'card_resize',
      cardId: card.id,
      startX: e.clientX,
      startY: e.clientY,
      origW: card.width,
      origH: estimateCardHeight(card),
    };
  };

  const handleCardPointerDown = (e: PointerEvent<HTMLDivElement>, card: MoodCard) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') return;
    if (tool === 'pan' || spaceDown) return;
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
          label: '',
        };
        onUpdateBoard(activeBoard.id, (b) => ({
          ...b,
          connectors: [...b.connectors, conn],
          updatedAt: new Date().toISOString(),
        }));
        setSelectedConnectorId(conn.id);
        setConnectFromId(null);
        setTool('select');
      }
      return;
    }

    setSelectedFrameId(null);
    setSelectedConnectorId(null);
    setEditingConnectorId(null);

    let nextSelected: string[];
    if (e.shiftKey) {
      nextSelected = selectedCardIds.includes(card.id)
        ? selectedCardIds.filter((id) => id !== card.id)
        : [...selectedCardIds, card.id];
      setSelectedCardIds(nextSelected);
    } else if (selectedCardIds.includes(card.id)) {
      nextSelected = selectedCardIds;
    } else {
      nextSelected = [card.id];
      setSelectedCardIds(nextSelected);
    }

    const origPositions: Record<string, { x: number; y: number }> = {};
    for (const c of activeBoard.cards) {
      if (nextSelected.includes(c.id)) {
        origPositions[c.id] = { x: c.x, y: c.y };
      }
    }

    dragRef.current = {
      kind: 'cards',
      anchorCardId: card.id,
      startX: e.clientX,
      startY: e.clientY,
      origPositions,
    };
  };

  const handleFrameHeaderDown = (e: PointerEvent<HTMLDivElement>, frame: MoodBoardSection) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'BUTTON') return;
    if (tool === 'pan' || spaceDown) return;
    e.stopPropagation();

    setSelectedFrameId(frame.id);
    setSelectedCardIds([]);
    setSelectedConnectorId(null);

    // Move cards whose center sits inside the frame together with the frame
    const containedCards: Record<string, { x: number; y: number }> = {};
    for (const c of activeBoard.cards) {
      const cx = c.x + c.width / 2;
      const cy = c.y + estimateCardHeight(c) / 2;
      if (
        cx >= frame.x &&
        cx <= frame.x + frame.width &&
        cy >= frame.y &&
        cy <= frame.y + frame.height
      ) {
        containedCards[c.id] = { x: c.x, y: c.y };
      }
    }

    dragRef.current = {
      kind: 'frame_move',
      frameId: frame.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: frame.x,
      origY: frame.y,
      containedCards,
    };
  };

  const handleFrameResizeDown = (e: PointerEvent<HTMLDivElement>, frame: MoodBoardSection) => {
    e.stopPropagation();
    setSelectedFrameId(frame.id);
    setSelectedCardIds([]);
    setSelectedConnectorId(null);
    dragRef.current = {
      kind: 'frame_resize',
      frameId: frame.id,
      startX: e.clientX,
      startY: e.clientY,
      origW: frame.width,
      origH: frame.height,
    };
  };

  const moodboardRootRef = useRef<HTMLDivElement | null>(null);

  return (
    <div ref={moodboardRootRef} className="h-full flex flex-col overflow-hidden bg-transparent relative">
      <CollaborativeCursorsOverlay
        boardId={`${boardIdPrefix}_${activeBoard?.id || 'main'}`}
        displayName={boardTitle}
        containerRef={moodboardRootRef}
        showBar={coopOpen}
      />
      {/* Top Milanote-style bar */}
      <div className="px-2.5 sm:px-4 py-1.5 min-h-[2.75rem] sm:min-h-[3rem] border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 max-w-full">
          {breadcrumbs.length > 1 && (
            <button
              type="button"
              onClick={() => onSelectBoard(breadcrumbs[breadcrumbs.length - 2].id)}
              className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] shrink-0"
              title="Voltar ao quadro anterior"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="hidden sm:flex items-center gap-1 text-xs overflow-x-auto no-scrollbar">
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
            className="sm:ml-1 px-2 py-1 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] max-w-[170px] sm:max-w-none truncate"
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

        {/* Inline toolbar quick edit for selected connector or multi-select */}
        {selectedConnector && (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-accent)]/50 text-xs">
            <Tag className="w-3 h-3 text-[var(--cg-accent-text)]" />
            <input
              type="text"
              value={selectedConnector.label || ''}
              onChange={(e) =>
                updateConnector(selectedConnector.id, (cn) => ({ ...cn, label: e.target.value }))
              }
              placeholder="Rótulo da seta..."
              aria-label="Rótulo do conector"
              className="w-28 bg-transparent text-xs text-[var(--cg-ink)] outline-none"
            />
            <button
              type="button"
              onClick={() =>
                updateConnector(selectedConnector.id, (cn) => ({
                  ...cn,
                  curve: cn.curve === 'curved' ? 'straight' : 'curved',
                }))
              }
              className={`px-1.5 py-0.5 rounded text-[10px] border ${
                selectedConnector.curve === 'curved'
                  ? 'border-[var(--cg-accent)] text-[var(--cg-accent-text)]'
                  : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
              }`}
            >
              Curva
            </button>
            <button
              type="button"
              onClick={() =>
                updateConnector(selectedConnector.id, (cn) => ({ ...cn, dashed: !cn.dashed }))
              }
              className={`px-1.5 py-0.5 rounded text-[10px] border ${
                selectedConnector.dashed
                  ? 'border-[var(--cg-accent)] text-[var(--cg-accent-text)]'
                  : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
              }`}
            >
              Tracejado
            </button>
            <button
              type="button"
              onClick={() => removeConnector(selectedConnector.id)}
              title="Excluir conector"
              className="p-0.5 text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}

        {selectedCardIds.length >= 2 && (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--cg-accent-soft)] border border-[var(--cg-accent)]/40 text-xs">
            <span className="font-medium text-[var(--cg-accent-text)]">
              {selectedCardIds.length} selecionados
            </span>
            <button
              type="button"
              onClick={() => groupSelectionIntoFrame()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--cg-accent)] text-white text-[11px]"
            >
              <Group className="w-3 h-3" />
              <span>Agrupar</span>
            </button>
            <button
              type="button"
              onClick={removeSelectedCards}
              title="Excluir selecionados"
              className="p-0.5 text-[#FCA5A5] hover:text-white"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Tools, Compact History & Zoom */}
        <div className="flex items-center gap-1.5 flex-wrap max-w-full">
          {/* Compact Visual Action History (Ctrl+Z / Ctrl+Y) */}
          <div className="relative flex items-center gap-0.5 px-1 py-0.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-xs">
            <button
              type="button"
              onClick={undoBoard}
              disabled={historyCursor <= 0}
              title="Desfazer (Ctrl+Z)"
              aria-label="Desfazer"
              className="p-1 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] disabled:opacity-35"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={redoBoard}
              disabled={historyCursor >= historyEntries.length - 1}
              title="Refazer (Ctrl+Y)"
              aria-label="Refazer"
              className="p-1 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] disabled:opacity-35"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              title="Histórico visual de ações"
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums transition-colors ${
                historyOpen
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <History className="w-3 h-3" />
              <span>
                {Math.max(1, historyCursor + 1)}/{Math.max(1, historyEntries.length)}
              </span>
            </button>
            {historyOpen && (
              <div className="absolute right-0 top-full mt-1.5 z-40 w-56 max-h-64 overflow-y-auto rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-2xl p-1.5 space-y-0.5">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)] flex items-center justify-between">
                  <span>Histórico</span>
                  <span className="font-mono">
                    {historyCursor + 1}/{historyEntries.length}
                  </span>
                </div>
                {historyEntries.map((entry, idx) => {
                  const isCurrent = idx === historyCursor;
                  const isFuture = idx > historyCursor;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => jumpHistory(idx)}
                      className={`w-full text-left px-2 py-1 rounded-lg text-[11px] flex items-center justify-between gap-2 transition-colors ${
                        isCurrent
                          ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                          : isFuture
                          ? 'text-[var(--cg-ink-muted)]/60 hover:bg-[var(--cg-surface-soft)]'
                          : 'text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                      }`}
                    >
                      <span className="truncate flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isCurrent
                              ? 'bg-[var(--cg-accent)]'
                              : isFuture
                              ? 'bg-[var(--cg-border)]'
                              : 'bg-[var(--cg-ink-muted)]/50'
                          }`}
                        />
                        <span className="truncate">{entry.label}</span>
                      </span>
                      <span className="text-[9px] font-mono text-[var(--cg-ink-muted)] shrink-0">
                        {entry.timestamp}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
            {[
              { id: 'select' as const, icon: MousePointer2, label: 'Selecionar / Marquee (arraste no fundo)' },
              { id: 'pan' as const, icon: Hand, label: 'Mover quadro infinito (ou Espaço)' },
              { id: 'connect' as const, icon: Spline, label: 'Conectar cartões com seta' },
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

          {activeBoard.strokes.length > 0 && (
            <button
              type="button"
              onClick={() =>
                applyBoardMutation('Limpar traços', (b) => ({
                  ...b,
                  strokes: [],
                  updatedAt: new Date().toISOString(),
                }))
              }
              title="Limpar traços livres"
              className="px-2 py-1 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] whitespace-nowrap"
            >
              Limpar traços
            </button>
          )}

          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.15).toFixed(2))))}
              aria-label="Reduzir zoom"
            >
              <ZoomOut className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
            </button>
            <button
              type="button"
              onClick={fitBoardView}
              title="Ajustar visão a todo conteúdo"
              className="font-mono tabular-nums w-11 text-center text-[var(--cg-ink)] hover:text-[var(--cg-accent-text)]"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              aria-label="Aumentar zoom"
            >
              <ZoomIn className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCoopOpen((v) => !v)}
            title={coopOpen ? 'Ocultar Co-op P2P' : 'Abrir Co-op P2P'}
            aria-label="Alternar menu Co-op P2P"
            className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
              coopOpen
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Canvas Stage (Creation moved to Right-Click/Long-Press Context Menu + Top-Right + Button) */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Infinite Board Stage */}
        <div
          ref={stageRef}
          {...pinchPanHandlers}
          onWheel={handleStageWheel}
          onContextMenu={handleStageContextMenu}
          onDoubleClick={(e) => {
            const target = e.target as HTMLElement;
            if (
              target.closest('[data-mood-card]') ||
              target.closest('[data-mood-frame-handle]') ||
              target.closest('[data-mood-connector]') ||
              target.closest('[data-quick-add-ui]')
            ) {
              return;
            }
            const pt = toCanvasCoords(e.clientX, e.clientY);
            addCard('note', { x: pt.x - 120, y: pt.y - 50 });
          }}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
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
                  onNotify(`Imagem colada no ${boardTitle}.`);
                };
                reader.readAsDataURL(file);
              }
            }
          }}
          className={`flex-1 relative overflow-hidden select-none bg-[#0D1117] ${
            tool === 'pan' || spaceDown
              ? 'cursor-grab'
              : tool === 'draw'
              ? 'cursor-crosshair'
              : 'cursor-default'
          }`}
          style={{
            touchAction: 'none',
            backgroundImage: 'radial-gradient(rgba(148,163,184,0.16) 1px, transparent 1px)',
            backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        >
          {/* Top-Right Quick Create + Button (completes action on click) */}
          <div data-quick-add-ui className="absolute top-3 right-3 z-30 flex flex-col items-end gap-2">
            <button
              type="button"
              data-testid="board-quick-add-btn"
              onClick={(e) => {
                e.stopPropagation();
                setQuickCreateOpen((v) => !v);
              }}
              aria-expanded={quickCreateOpen}
              aria-label={`Adicionar elemento ao ${boardTitle}`}
              title={`Adicionar ao ${boardTitle} (ou clique com o botão direito no quadro)`}
              className="w-10 h-10 rounded-xl bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white shadow-xl border border-white/15 flex items-center justify-center transition-transform active:scale-95"
            >
              <Plus className={`w-5 h-5 transition-transform ${quickCreateOpen ? 'rotate-45' : ''}`} />
            </button>

            {quickCreateOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-52 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-xl shadow-2xl p-1.5 space-y-0.5"
              >
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                  Criar no {boardTitle}
                </div>
                {[
                  { kind: 'note' as const, icon: StickyNote, label: 'Nota' },
                  { kind: 'column' as const, icon: Columns, label: 'Coluna' },
                  { kind: 'todo' as const, icon: CheckSquare, label: 'Checklist' },
                  { kind: 'heading' as const, icon: Heading2, label: 'Título' },
                  { kind: 'link' as const, icon: Link2, label: 'Link / Módulo' },
                  { kind: 'board' as const, icon: FolderKanban, label: 'Sub-quadro' },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => addCard(item.kind)}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-[var(--cg-ink)] hover:bg-[var(--cg-accent-soft)] transition-colors text-left"
                    >
                      <Icon className="w-3.5 h-3.5 text-[var(--cg-accent-text)] shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => addFrame()}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-[var(--cg-ink)] hover:bg-[var(--cg-accent-soft)] transition-colors text-left"
                >
                  <Frame className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
                  <span>Seção / Frame</span>
                </button>
                <div className="my-1 border-t border-[var(--cg-border)]" />
                <button
                  type="button"
                  onClick={() => {
                    setPendingInsertCoords(null);
                    setQuickCreateOpen(false);
                    setGalleryPickerOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-[var(--cg-ink)] hover:bg-[var(--cg-accent-soft)] transition-colors text-left"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                  <span>Imagem da Galeria</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingInsertCoords(null);
                    setQuickCreateOpen(false);
                    setMediaOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-[var(--cg-ink)] hover:bg-[var(--cg-accent-soft)] transition-colors text-left"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#FB7185] shrink-0" />
                  <span>Pinterest / Upload</span>
                </button>
              </div>
            )}
          </div>

          {tool === 'connect' && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[var(--cg-accent)] text-white text-xs shadow-lg">
              {connectFromId ? 'Clique no cartão de destino' : 'Clique no cartão de origem'}
            </div>
          )}

          <div
            className="absolute inset-0 origin-top-left"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          >
            {/* Resizable Frames / Sections (behind cards) */}
            {frames.map((frame) => {
              const isSelected = selectedFrameId === frame.id;
              return (
                <div
                  key={frame.id}
                  style={{
                    left: frame.x,
                    top: frame.y,
                    width: frame.width,
                    height: frame.height,
                    borderColor: isSelected ? '#60A5FA' : `${frame.color}88`,
                    backgroundColor: `${frame.color}14`,
                  }}
                  className={`absolute rounded-2xl border-2 transition-shadow ${
                    isSelected ? 'ring-2 ring-[#60A5FA]/35 shadow-xl' : 'border-dashed'
                  }`}
                >
                  {/* Draggable Frame Header */}
                  <div
                    data-mood-frame-handle
                    onPointerDown={(e) => handleFrameHeaderDown(e, frame)}
                    style={{ backgroundColor: `${frame.color}28` }}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-t-[14px] border-b border-white/10 cursor-grab active:cursor-grabbing"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: frame.color }}
                      />
                      <input
                        type="text"
                        value={frame.title}
                        onChange={(e) =>
                          updateFrame(frame.id, (f) => ({ ...f, title: e.target.value }))
                        }
                        aria-label="Título da seção"
                        className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-white/95 outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFrame(frame.id)}
                      title="Remover seção"
                      className="text-white/50 hover:text-[#FCA5A5] p-0.5"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Bottom-right corner resize handle */}
                  <div
                    data-mood-frame-handle
                    onPointerDown={(e) => handleFrameResizeDown(e, frame)}
                    title="Arraste para redimensionar seção"
                    className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-1"
                  >
                    <span
                      className="block w-2.5 h-2.5 rounded-br-sm border-r-2 border-b-2"
                      style={{ borderColor: frame.color }}
                    />
                  </div>
                </div>
              );
            })}

            {/* SVG Layer for Connectors, Snap Guides, Freehand Strokes & Marquee */}
            <svg className="overflow-visible absolute top-0 left-0 w-1 h-1 pointer-events-none">
              <defs>
                {Array.from(
                  new Set([
                    '#60A5FA',
                    '#FBBF24',
                    ...FRAME_TONES.map((t) => t.id),
                    ...activeBoard.connectors.map((cn) => cn.color || '#60A5FA'),
                  ])
                ).map((hex) => (
                  <marker
                    key={hex}
                    id={`mood-arrow-${hex.replace('#', '')}`}
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={hex} />
                  </marker>
                ))}
              </defs>

              {/* Magnetic Snap Guides (dashed blue alignment lines) */}
              {snapGuides.map((g, idx) =>
                g.axis === 'x' ? (
                  <line
                    key={`snap-x-${idx}`}
                    x1={g.pos}
                    y1={-4000}
                    x2={g.pos}
                    y2={4000}
                    stroke="#38BDF8"
                    strokeWidth={1.5 / zoom}
                    strokeDasharray={`${6 / zoom} ${4 / zoom}`}
                  />
                ) : (
                  <line
                    key={`snap-y-${idx}`}
                    x1={-4000}
                    y1={g.pos}
                    x2={4000}
                    y2={g.pos}
                    stroke="#38BDF8"
                    strokeWidth={1.5 / zoom}
                    strokeDasharray={`${6 / zoom} ${4 / zoom}`}
                  />
                )
              )}

              {/* Connector Arrows */}
              {activeBoard.connectors.map((conn) => {
                const from = activeBoard.cards.find((c) => c.id === conn.fromId);
                const to = activeBoard.cards.find((c) => c.id === conn.toId);
                if (!from || !to) return null;
                const x1 = from.x + from.width / 2;
                const y1 = from.y + 44;
                const x2 = to.x + to.width / 2;
                const y2 = to.y + 44;
                const col = conn.color || '#60A5FA';
                const isSel = selectedConnectorId === conn.id;
                const activeColor = isSel ? '#FBBF24' : col;
                const markerId = `url(#mood-arrow-${activeColor.replace('#', '')})`;
                const showEndArrow = conn.arrowEnd !== false;
                const showStartArrow = Boolean(conn.arrowBoth);

                const dx = x2 - x1;
                const dy = y2 - y1;
                const len = Math.hypot(dx, dy) || 1;
                const cx = (x1 + x2) / 2 - (dy / len) * 34;
                const cy = (y1 + y2) / 2 + (dx / len) * 34;
                const pathD =
                  conn.curve === 'curved'
                    ? `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`
                    : `M ${x1} ${y1} L ${x2} ${y2}`;

                return (
                  <g
                    key={conn.id}
                    data-mood-connector
                    className="pointer-events-auto cursor-pointer"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedConnectorId(conn.id);
                      setSelectedCardIds([]);
                      setSelectedFrameId(null);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setSelectedConnectorId(conn.id);
                      setEditingConnectorId(conn.id);
                    }}
                  >
                    {/* Generous invisible hit area */}
                    <path d={pathD} fill="none" stroke="transparent" strokeWidth={16} />
                    <path
                      d={pathD}
                      fill="none"
                      stroke={activeColor}
                      strokeWidth={isSel ? 3 : 2}
                      strokeDasharray={conn.dashed ? '6 4' : undefined}
                      markerStart={showStartArrow ? markerId : undefined}
                      markerEnd={showEndArrow ? markerId : undefined}
                    />
                    <circle cx={x1} cy={y1} r={3.5} fill={activeColor} />
                  </g>
                );
              })}

              {/* Freehand Strokes */}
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

              {/* Marquee Multi-Selection Drag Box */}
              {marquee && (marquee.w > 2 || marquee.h > 2) && (
                <rect
                  x={marquee.x}
                  y={marquee.y}
                  width={marquee.w}
                  height={marquee.h}
                  fill="rgba(59, 130, 246, 0.14)"
                  stroke="#60A5FA"
                  strokeWidth={1.5 / zoom}
                  strokeDasharray={`${5 / zoom} ${3 / zoom}`}
                />
              )}
            </svg>

            {/* Connector Inline Editable Labels (HTML pills at midpoints) */}
            {activeBoard.connectors.map((conn) => {
              const from = activeBoard.cards.find((c) => c.id === conn.fromId);
              const to = activeBoard.cards.find((c) => c.id === conn.toId);
              if (!from || !to) return null;
              const x1 = from.x + from.width / 2;
              const y1 = from.y + 44;
              const x2 = to.x + to.width / 2;
              const y2 = to.y + 44;
              const dx = x2 - x1;
              const dy = y2 - y1;
              const len = Math.hypot(dx, dy) || 1;
              const cx = (x1 + x2) / 2 - (dy / len) * 34;
              const cy = (y1 + y2) / 2 + (dx / len) * 34;
              const mx = conn.curve === 'curved' ? 0.25 * x1 + 0.5 * cx + 0.25 * x2 : (x1 + x2) / 2;
              const my = conn.curve === 'curved' ? 0.25 * y1 + 0.5 * cy + 0.25 * y2 : (y1 + y2) / 2;
              const isEditing = editingConnectorId === conn.id;
              const isSel = selectedConnectorId === conn.id;
              if (!isEditing && !isSel && !conn.label) return null;
              return (
                <div
                  key={`lbl-${conn.id}`}
                  data-mood-connector
                  style={{ left: mx, top: my }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedConnectorId(conn.id);
                    setSelectedCardIds([]);
                    setSelectedFrameId(null);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setEditingConnectorId(conn.id);
                  }}
                >
                  {isEditing ? (
                    <input
                      autoFocus
                      type="text"
                      value={conn.label || ''}
                      onChange={(e) =>
                        updateConnector(conn.id, (cn) => ({ ...cn, label: e.target.value }))
                      }
                      onBlur={() => setEditingConnectorId(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') setEditingConnectorId(null);
                      }}
                      placeholder="Rótulo..."
                      className="px-2 py-0.5 text-[11px] rounded-full bg-[#0F172A] border border-[#60A5FA] text-white outline-none shadow-lg text-center min-w-[90px]"
                    />
                  ) : (
                    <button
                      type="button"
                      onDoubleClick={() => setEditingConnectorId(conn.id)}
                      title="Duplo clique para editar rótulo"
                      className={`px-2 py-0.5 rounded-full text-[11px] border shadow-md whitespace-nowrap ${
                        isSel
                          ? 'bg-[#1E293B] border-[#FBBF24] text-white'
                          : 'bg-[#0F172A]/90 border-white/15 text-white/90 hover:border-[#60A5FA]'
                      }`}
                    >
                      {conn.label || '+ rótulo'}
                    </button>
                  )}
                </div>
              );
            })}

            {/* Cards */}
            {activeBoard.cards.map((card) => {
              const isSelected = selectedCardIds.includes(card.id);
              const isConnectSource = connectFromId === card.id;
              return (
                <div
                  key={card.id}
                  data-mood-card
                  onPointerDown={(e) => handleCardPointerDown(e, card)}
                  onContextMenu={(e) => handleCardContextMenu(e, card)}
                  style={{
                    left: card.x,
                    top: card.y,
                    width: card.width,
                    minHeight: card.collapsed ? undefined : card.height,
                  }}
                  className={`absolute rounded-xl transition-shadow ${
                    card.kind === 'heading'
                      ? 'px-2 py-1 bg-transparent'
                      : 'border bg-[#121620]/95 backdrop-blur-md shadow-xl overflow-hidden flex flex-col'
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
                      <div
                        className="px-3 py-1.5 border-b border-white/10 flex items-center justify-between gap-1.5 shrink-0"
                        style={{
                          backgroundColor: card.color ? `${card.color}40` : 'rgba(255,255,255,0.04)',
                        }}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: card.color || 'var(--cg-accent)' }}
                        />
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
                          onClick={() =>
                            updateCard(card.id, (c) => ({ ...c, collapsed: !c.collapsed }))
                          }
                          aria-label={card.collapsed ? 'Expandir cartão' : 'Recolher cartão'}
                          className="text-white/40 hover:text-white"
                        >
                          {card.collapsed ? (
                            <ChevronRight className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCard(card.id)}
                          aria-label="Remover cartão"
                          className="text-white/40 hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      {!card.collapsed && (
                        <div className="p-2.5 flex-1 flex flex-col">
                          {card.kind === 'image' && card.imageUrl && sanitizeAssetUrl(card.imageUrl) && (
                            <img
                              src={sanitizeAssetUrl(card.imageUrl)}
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
                                <div key={td.id} className="group/td flex items-center gap-2 text-xs text-white/90">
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
                                    className={`flex-1 min-w-0 bg-transparent outline-none ${
                                      td.done ? 'line-through opacity-50' : ''
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCard(card.id, (c) => ({
                                        ...c,
                                        todos: (c.todos || []).filter((item) => item.id !== td.id),
                                      }))
                                    }
                                    aria-label="Remover item"
                                    className="opacity-0 group-hover/td:opacity-100 text-white/40 hover:text-rose-400"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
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
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={card.linkUrl || ''}
                                  onChange={(e) =>
                                    updateCard(card.id, (c) => ({ ...c, linkUrl: e.target.value }))
                                  }
                                  placeholder="https://..."
                                  className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded bg-black/30 border border-white/10 text-white/90"
                                />
                                {card.linkUrl && sanitizeAssetUrl(card.linkUrl) && (
                                  <a
                                    href={sanitizeAssetUrl(card.linkUrl)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Abrir endereço externo"
                                    className="p-1 rounded bg-black/30 border border-white/10 text-[var(--cg-accent-text)] hover:border-[var(--cg-accent)]"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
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
                              className="w-full flex-1 bg-black/20 rounded-lg p-2 text-xs text-white/85 outline-none resize-y"
                            />
                          )}
                        </div>
                      )}
                      {/* Direct Card Corner Resize Handle */}
                      <div
                        onPointerDown={(e) => handleCardResizeDown(e, card)}
                        title="Arraste para redimensionar cartão"
                        className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 opacity-40 hover:opacity-100"
                      >
                        <span className="block w-2 h-2 rounded-br-sm border-r-2 border-b-2 border-white/50" />
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

        </div>

        {/* Selected Card Quick Style Inspector */}
        {selectedCard && (
          <CollapsibleInspectorPanel title={`Inspetor ${boardTitle}`} side="right" widthClass="w-60" storageKey={inspectorStorageKey}><div className="p-3.5 space-y-4 text-xs">
            <div className="font-semibold text-[var(--cg-ink)]">Propriedades do cartão</div>
            <div className="space-y-1.5">
              <label className="text-[11px] text-[var(--cg-ink-muted)] block">Cor do cartão</label>
              <div className="flex flex-wrap items-center gap-1.5">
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
                <input
                  type="color"
                  aria-label="Cor personalizada do cartão"
                  value={selectedCard.color || '#1A202C'}
                  onChange={(e) =>
                    updateCard(selectedCard.id, (c) => ({ ...c, color: e.target.value }))
                  }
                  className="w-6 h-6 rounded-full cursor-pointer bg-transparent border border-white/25"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-[var(--cg-ink-muted)] flex justify-between">
                <span>Largura</span>
                <span className="font-mono">{selectedCard.width}px</span>
              </label>
              <input
                type="range"
                min={160}
                max={640}
                step={10}
                value={selectedCard.width}
                onChange={(e) =>
                  updateCard(selectedCard.id, (c) => ({ ...c, width: Number(e.target.value) }))
                }
                className="w-full accent-[var(--cg-accent)]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-[var(--cg-ink-muted)] flex justify-between">
                <span>Altura mínima</span>
                <span className="font-mono">{selectedCard.height || 'Auto'}</span>
              </label>
              <input
                type="range"
                min={90}
                max={640}
                step={10}
                value={selectedCard.height || estimateCardHeight(selectedCard)}
                onChange={(e) =>
                  updateCard(selectedCard.id, (c) => ({ ...c, height: Number(e.target.value) }))
                }
                className="w-full accent-[var(--cg-accent)]"
              />
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => duplicateCard(selectedCard)}
                className="flex-1 py-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
              >
                Duplicar
              </button>
              <button
                type="button"
                onClick={() => removeCard(selectedCard.id)}
                className="flex-1 py-1.5 rounded-lg border border-[#5C2327] text-[#FCA5A5] hover:bg-[#3B181C]"
              >
                Excluir
              </button>
            </div>
          </div></CollapsibleInspectorPanel>
        )}

        {/* Selected Frame Inspector */}
        {!selectedCard && selectedFrame && (
          <CollapsibleInspectorPanel title={`Inspetor ${boardTitle}`} side="right" widthClass="w-60" storageKey={inspectorStorageKey}><div className="p-3.5 space-y-4 text-xs">
            <div className="font-semibold text-[var(--cg-ink)]">Seção / Frame</div>
            <div className="space-y-1">
              <label className="text-[11px] text-[var(--cg-ink-muted)] block">Título</label>
              <input
                type="text"
                value={selectedFrame.title}
                onChange={(e) =>
                  updateFrame(selectedFrame.id, (f) => ({ ...f, title: e.target.value }))
                }
                className="w-full px-2 py-1.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[var(--cg-ink-muted)] block">Cor da seção</label>
              <div className="flex flex-wrap items-center gap-1.5">
                {FRAME_TONES.map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    title={tone.label}
                    onClick={() => updateFrame(selectedFrame.id, (f) => ({ ...f, color: tone.id }))}
                    className={`w-6 h-6 rounded-full border-2 ${
                      selectedFrame.color === tone.id ? 'border-white' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: tone.id }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Cor personalizada da seção"
                  value={selectedFrame.color}
                  onChange={(e) =>
                    updateFrame(selectedFrame.id, (f) => ({ ...f, color: e.target.value }))
                  }
                  className="w-6 h-6 rounded-full cursor-pointer bg-transparent border border-white/25"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[var(--cg-ink-muted)] flex justify-between">
                <span>Largura</span>
                <span className="font-mono">{selectedFrame.width}px</span>
              </label>
              <input
                type="range"
                min={220}
                max={1200}
                step={20}
                value={selectedFrame.width}
                onChange={(e) =>
                  updateFrame(selectedFrame.id, (f) => ({ ...f, width: Number(e.target.value) }))
                }
                className="w-full accent-[var(--cg-accent)]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[var(--cg-ink-muted)] flex justify-between">
                <span>Altura</span>
                <span className="font-mono">{selectedFrame.height}px</span>
              </label>
              <input
                type="range"
                min={160}
                max={900}
                step={20}
                value={selectedFrame.height}
                onChange={(e) =>
                  updateFrame(selectedFrame.id, (f) => ({ ...f, height: Number(e.target.value) }))
                }
                className="w-full accent-[var(--cg-accent)]"
              />
            </div>
            <button
              type="button"
              onClick={() => removeFrame(selectedFrame.id)}
              className="w-full py-1.5 rounded-lg border border-[#5C2327] text-[#FCA5A5] hover:bg-[#3B181C]"
            >
              Excluir seção
            </button>
          </div></CollapsibleInspectorPanel>
        )}

        {/* Selected Connector Inspector */}
        {!selectedCard && !selectedFrame && selectedConnector && (
          <CollapsibleInspectorPanel title={`Inspetor ${boardTitle}`} side="right" widthClass="w-60" storageKey={inspectorStorageKey}><div className="p-3.5 space-y-4 text-xs">
            <div className="font-semibold text-[var(--cg-ink)]">Conector / Seta</div>
            <div className="space-y-1">
              <label className="text-[11px] text-[var(--cg-ink-muted)] block">Rótulo</label>
              <input
                type="text"
                value={selectedConnector.label || ''}
                onChange={(e) =>
                  updateConnector(selectedConnector.id, (cn) => ({ ...cn, label: e.target.value }))
                }
                placeholder="Ex: inspira, deriva de..."
                className="w-full px-2 py-1.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[var(--cg-ink-muted)] block">Cor da seta</label>
              <div className="flex flex-wrap items-center gap-1.5">
                {FRAME_TONES.map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    title={tone.label}
                    onClick={() =>
                      updateConnector(selectedConnector.id, (cn) => ({ ...cn, color: tone.id }))
                    }
                    className={`w-6 h-6 rounded-full border-2 ${
                      (selectedConnector.color || '#60A5FA') === tone.id
                        ? 'border-white'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: tone.id }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Cor personalizada do conector"
                  value={selectedConnector.color || '#60A5FA'}
                  onChange={(e) =>
                    updateConnector(selectedConnector.id, (cn) => ({ ...cn, color: e.target.value }))
                  }
                  className="w-6 h-6 rounded-full cursor-pointer bg-transparent border border-white/25"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs text-[var(--cg-ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedConnector.curve === 'curved'}
                  onChange={(e) =>
                    updateConnector(selectedConnector.id, (cn) => ({
                      ...cn,
                      curve: e.target.checked ? 'curved' : 'straight',
                    }))
                  }
                  className="accent-[var(--cg-accent)]"
                />
                <span>Traço curvo</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--cg-ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedConnector.dashed)}
                  onChange={(e) =>
                    updateConnector(selectedConnector.id, (cn) => ({
                      ...cn,
                      dashed: e.target.checked,
                    }))
                  }
                  className="accent-[var(--cg-accent)]"
                />
                <span>Linha tracejada</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--cg-ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedConnector.arrowBoth)}
                  onChange={(e) =>
                    updateConnector(selectedConnector.id, (cn) => ({
                      ...cn,
                      arrowBoth: e.target.checked,
                    }))
                  }
                  className="accent-[var(--cg-accent)]"
                />
                <span>Seta bidirecional</span>
              </label>
            </div>
            <button
              type="button"
              onClick={() => removeConnector(selectedConnector.id)}
              className="w-full py-1.5 rounded-lg border border-[#5C2327] text-[#FCA5A5] hover:bg-[#3B181C]"
            >
              Excluir conector
            </button>
          </div></CollapsibleInspectorPanel>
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
                          x: pendingInsertCoords?.x,
                          y: pendingInsertCoords?.y,
                        });
                        setPendingInsertCoords(null);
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
        onClose={() => {
          setPendingInsertCoords(null);
          setMediaOpen(false);
        }}
        multiple
        title={`Adicionar imagens ao ${boardTitle}`}
        onImport={(items) => {
          const base = pendingInsertCoords;
          items.forEach((it, idx) => {
            addCard('image', {
              title: it.name,
              imageUrl: it.dataUrl,
              x: base ? base.x + idx * 36 : undefined,
              y: base ? base.y + idx * 24 : undefined,
            });
          });
          setPendingInsertCoords(null);
        }}
      />
    </div>
  );
}

