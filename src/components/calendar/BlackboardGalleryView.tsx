import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Camera,
  Circle,
  Download,
  Eraser,
  Hand,
  Image as ImageIcon,
  Maximize2,
  MousePointer2,
  PenTool,
  Redo2,
  Search,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BlackboardPhoto,
  CalendarWorkspaceData,
  NoteBlock,
  StudyDocument,
} from '../../types/vault';
import {
  STUDY_COVER_COLORS,
  formatDateShortPt,
  toIsoDate,
} from '../../utils/calendarLogic';
import { buildVectorPathD } from '../../utils/craftLogic';
import { deleteBlob, getBlob, saveBlob } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';

interface BlackboardGalleryViewProps {
  data: CalendarWorkspaceData;
  onUpdateData: (updater: (prev: CalendarWorkspaceData) => CalendarWorkspaceData) => void;
  onExportBlackboardToGallery?: (name: string, blob: Blob) => Promise<void>;
  onNotify?: (msg: string) => void;
}

type BlackboardMode = 'quadro' | 'fotos';
type CanvasTool = 'select' | 'hand' | 'pen' | 'rect' | 'circle' | 'arrow' | 'sticky' | 'text';

interface Point2D {
  x: number;
  y: number;
}

interface PenElement {
  id: string;
  kind: 'pen';
  points: Point2D[];
  color: string;
  strokeWidth: number;
}

interface ShapeElement {
  id: string;
  kind: 'rect' | 'circle' | 'arrow';
  x: number;
  y: number;
  x2: number;
  y2: number;
  color: string;
  strokeWidth: number;
}

interface StickyElement {
  id: string;
  kind: 'sticky';
  x: number;
  y: number;
  width: number;
  height: number;
  bgColor: string;
  text: string;
}

interface TextElement {
  id: string;
  kind: 'text';
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
}

type CanvasElement = PenElement | ShapeElement | StickyElement | TextElement;

const STROKE_COLORS: Array<{ hex: string; label: string }> = [
  { hex: '#F8FAFC', label: 'Giz Branco' },
  { hex: '#FDE047', label: 'Amarelo' },
  { hex: '#60A5FA', label: 'Azul' },
  { hex: '#34D399', label: 'Esmeralda' },
  { hex: '#F87171', label: 'Coral' },
  { hex: '#C084FC', label: 'Violeta' },
  { hex: '#FB923C', label: 'Laranja' },
  { hex: '#94A3B8', label: 'Ardósia' },
];

const STICKY_COLORS: Array<{ hex: string; label: string }> = [
  { hex: '#FEF08A', label: 'Amarelo' },
  { hex: '#FBCFE8', label: 'Rosa' },
  { hex: '#BBF7D0', label: 'Menta' },
  { hex: '#BFDBFE', label: 'Azul' },
  { hex: '#DDD6FE', label: 'Lavanda' },
  { hex: '#FED7AA', label: 'Pêssego' },
];

const STROKE_WIDTHS = [2, 4, 6, 10];
const MIN_ZOOM = 0.35;
const MAX_ZOOM = 2.5;
const SCENE_STORAGE_KEY = 'odira_pontual_blackboard_scene_v1';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function loadStoredElements(): CanvasElement[] {
  try {
    const raw = window.localStorage.getItem(SCENE_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as CanvasElement[];
  } catch {
    return [];
  }
}

async function buildPhotoThumbnail(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 640;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no-ctx');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const out = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(url);
        resolve(out);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function computeElementsBounds(elements: CanvasElement[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  if (elements.length === 0) {
    return { minX: 0, minY: 0, maxX: 1280, maxY: 760 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const include = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const el of elements) {
    if (el.kind === 'pen') {
      for (const p of el.points) include(p.x, p.y);
    } else if (el.kind === 'rect' || el.kind === 'circle' || el.kind === 'arrow') {
      include(el.x, el.y);
      include(el.x2, el.y2);
    } else if (el.kind === 'sticky') {
      include(el.x, el.y);
      include(el.x + el.width, el.y + el.height);
    } else if (el.kind === 'text') {
      const approxW = Math.max(160, (el.text.length || 12) * (el.fontSize * 0.6));
      include(el.x, el.y);
      include(el.x + approxW, el.y + el.fontSize * 2.2);
    }
  }

  const pad = 72;
  return {
    minX: minX - pad,
    minY: minY - pad,
    maxX: Math.max(minX + 640, maxX + pad),
    maxY: Math.max(minY + 420, maxY + pad),
  };
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const paragraphs = text.split('\n');
  let cursorY = y;
  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, cursorY);
        line = word;
        cursorY += lineHeight;
      } else {
        line = test;
      }
    }
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }
}

async function renderElementsToPngBlob(
  elements: CanvasElement[]
): Promise<{ blob: Blob; thumbDataUrl: string }> {
  const bounds = computeElementsBounds(elements);
  const rawW = Math.max(800, Math.ceil(bounds.maxX - bounds.minX));
  const rawH = Math.max(520, Math.ceil(bounds.maxY - bounds.minY));
  const scale = Math.min(2, 2400 / Math.max(rawW, rawH));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(rawW * scale);
  canvas.height = Math.round(rawH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível');

  ctx.scale(scale, scale);

  // Dark Excalidraw chalkboard background
  ctx.fillStyle = '#0D1117';
  ctx.fillRect(0, 0, rawW, rawH);

  // Subtle dot grid
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  const step = 28;
  for (let gx = step; gx < rawW; gx += step) {
    for (let gy = step; gy < rawH; gy += step) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.translate(-bounds.minX, -bounds.minY);

  for (const el of elements) {
    if (el.kind === 'pen') {
      if (el.points.length === 0) continue;
      ctx.save();
      ctx.strokeStyle = el.color;
      ctx.lineWidth = el.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (el.points.length === 1) {
        ctx.arc(el.points[0].x, el.points[0].y, el.strokeWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = el.color;
        ctx.fill();
      } else if (el.points.length === 2) {
        ctx.moveTo(el.points[0].x, el.points[0].y);
        ctx.lineTo(el.points[1].x, el.points[1].y);
        ctx.stroke();
      } else {
        ctx.moveTo(el.points[0].x, el.points[0].y);
        for (let i = 1; i < el.points.length - 1; i++) {
          const mx = (el.points[i].x + el.points[i + 1].x) / 2;
          const my = (el.points[i].y + el.points[i + 1].y) / 2;
          ctx.quadraticCurveTo(el.points[i].x, el.points[i].y, mx, my);
        }
        const last = el.points[el.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
      ctx.restore();
    } else if (el.kind === 'rect') {
      const rx = Math.min(el.x, el.x2);
      const ry = Math.min(el.y, el.y2);
      const rw = Math.abs(el.x2 - el.x);
      const rh = Math.abs(el.y2 - el.y);
      ctx.save();
      ctx.strokeStyle = el.color;
      ctx.lineWidth = el.strokeWidth;
      ctx.fillStyle = `${el.color}18`;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (el.kind === 'circle') {
      const cx = (el.x + el.x2) / 2;
      const cy = (el.y + el.y2) / 2;
      const rx = Math.max(1, Math.abs(el.x2 - el.x) / 2);
      const ry = Math.max(1, Math.abs(el.y2 - el.y) / 2);
      ctx.save();
      ctx.strokeStyle = el.color;
      ctx.lineWidth = el.strokeWidth;
      ctx.fillStyle = `${el.color}18`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (el.kind === 'arrow') {
      ctx.save();
      ctx.strokeStyle = el.color;
      ctx.fillStyle = el.color;
      ctx.lineWidth = el.strokeWidth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(el.x, el.y);
      ctx.lineTo(el.x2, el.y2);
      ctx.stroke();

      const angle = Math.atan2(el.y2 - el.y, el.x2 - el.x);
      const headLen = Math.max(12, el.strokeWidth * 3.5);
      ctx.beginPath();
      ctx.moveTo(el.x2, el.y2);
      ctx.lineTo(
        el.x2 - headLen * Math.cos(angle - Math.PI / 6),
        el.y2 - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        el.x2 - headLen * Math.cos(angle + Math.PI / 6),
        el.y2 - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (el.kind === 'sticky') {
      ctx.save();
      ctx.fillStyle = el.bgColor;
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      ctx.beginPath();
      ctx.roundRect(el.x, el.y, el.width, el.height, 10);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#1E293B';
      ctx.font = '500 14px ui-sans-serif, system-ui, sans-serif';
      wrapCanvasText(ctx, el.text || 'Nota adesiva', el.x + 14, el.y + 30, el.width - 28, 20);
      ctx.restore();
    } else if (el.kind === 'text') {
      ctx.save();
      ctx.fillStyle = el.color;
      ctx.font = `600 ${el.fontSize}px ui-sans-serif, system-ui, sans-serif`;
      wrapCanvasText(ctx, el.text || '', el.x, el.y + el.fontSize, 420, el.fontSize * 1.35);
      ctx.restore();
    }
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Falha ao gerar PNG'));
    }, 'image/png');
  });

  const thumbDataUrl = await buildPhotoThumbnail(blob);
  return { blob, thumbDataUrl };
}

function hitTestSvgElement(el: CanvasElement, wx: number, wy: number): boolean {
  const tol = 12;
  if (el.kind === 'pen') {
    return el.points.some((p) => Math.hypot(p.x - wx, p.y - wy) <= tol + el.strokeWidth);
  }
  if (el.kind === 'rect' || el.kind === 'circle') {
    const minX = Math.min(el.x, el.x2) - tol;
    const maxX = Math.max(el.x, el.x2) + tol;
    const minY = Math.min(el.y, el.y2) - tol;
    const maxY = Math.max(el.y, el.y2) + tol;
    return wx >= minX && wx <= maxX && wy >= minY && wy <= maxY;
  }
  if (el.kind === 'arrow') {
    const dx = el.x2 - el.x;
    const dy = el.y2 - el.y;
    const lenSq = dx * dx + dy * dy || 1;
    const t = clamp(((wx - el.x) * dx + (wy - el.y) * dy) / lenSq, 0, 1);
    const px = el.x + t * dx;
    const py = el.y + t * dy;
    return Math.hypot(wx - px, wy - py) <= tol + el.strokeWidth;
  }
  return false;
}

function translateElement(el: CanvasElement, dx: number, dy: number): CanvasElement {
  if (el.kind === 'pen') {
    return { ...el, points: el.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
  }
  if (el.kind === 'rect' || el.kind === 'circle' || el.kind === 'arrow') {
    return { ...el, x: el.x + dx, y: el.y + dy, x2: el.x2 + dx, y2: el.y2 + dy };
  }
  return { ...el, x: el.x + dx, y: el.y + dy };
}

export function BlackboardGalleryView({
  data,
  onUpdateData,
  onExportBlackboardToGallery,
  onNotify,
}: BlackboardGalleryViewProps) {
  const photos = data.blackboardPhotos || [];
  const [mode, setMode] = useState<BlackboardMode>('quadro');

  // --- Photo Gallery state (100% preserved) ---
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [uploadSubject, setUploadSubject] = useState('');
  const [uploading, setUploading] = useState(false);
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const [fullImageUrl, setFullImageUrl] = useState<string | null>(null);

  // --- Excalidraw Infinite Canvas state ---
  const stageRef = useRef<HTMLDivElement>(null);
  const [history, setHistory] = useState<CanvasElement[][]>(() => [loadStoredElements()]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const elements = history[historyIndex] || [];

  const [tool, setTool] = useState<CanvasTool>('pen');
  const [strokeColor, setStrokeColor] = useState(STROKE_COLORS[0].hex);
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [stickyColor, setStickyColor] = useState(STICKY_COLORS[0].hex);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pan, setPan] = useState<Point2D>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [spacePressed, setSpacePressed] = useState(false);

  const [draftElement, setDraftElement] = useState<CanvasElement | null>(null);
  const [boardTitle, setBoardTitle] = useState('');
  const [boardSubject, setBoardSubject] = useState('');
  const [alsoCreateStudyDoc, setAlsoCreateStudyDoc] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  // Pointer interaction refs
  const panDragRef = useRef<{
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const moveDragRef = useRef<{
    id: string;
    lastWorldX: number;
    lastWorldY: number;
    moved: boolean;
    snapshot: CanvasElement[];
  } | null>(null);

  const commitElements = useCallback(
    (next: CanvasElement[] | ((prev: CanvasElement[]) => CanvasElement[])) => {
      setHistory((prevHist) => {
        const current = prevHist[historyIndex] || [];
        const resolved = typeof next === 'function' ? next(current) : next;
        const sliced = prevHist.slice(0, historyIndex + 1);
        const updated = [...sliced, resolved].slice(-60);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
    },
    [historyIndex]
  );

  // Persist current canvas elements to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(SCENE_STORAGE_KEY, JSON.stringify(elements));
    } catch {
      // ignore quota errors
    }
  }, [elements]);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const undo = useCallback(() => {
    setHistoryIndex((idx) => Math.max(0, idx - 1));
    setSelectedId(null);
  }, []);

  const redo = useCallback(() => {
    setHistoryIndex((idx) => Math.min(history.length - 1, idx + 1));
    setSelectedId(null);
  }, [history.length]);

  const clearBoard = () => {
    if (elements.length === 0) return;
    commitElements([]);
    setSelectedId(null);
  };

  // Keyboard shortcuts for Space pan, Undo/Redo, Delete selected
  useEffect(() => {
    if (mode !== 'quadro') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !isEditingText) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && !isEditingText) {
        e.preventDefault();
        redo();
        return;
      }
      if (isEditingText) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        commitElements((prev) => prev.filter((item) => item.id !== selectedId));
        setSelectedId(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [mode, selectedId, undo, redo, commitElements]);

  useEffect(() => {
    if (!exportFeedback) return;
    const t = window.setTimeout(() => setExportFeedback(null), 4000);
    return () => window.clearTimeout(t);
  }, [exportFeedback]);

  const notify = (msg: string) => {
    setExportFeedback(msg);
    onNotify?.(msg);
  };

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): Point2D => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan.x, pan.y, zoom]
  );

  const handleStageWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = clamp(Number((zoom * factor).toFixed(3)), MIN_ZOOM, MAX_ZOOM);
    const scaleRatio = nextZoom / zoom;
    setPan({
      x: cursorX - (cursorX - pan.x) * scaleRatio,
      y: cursorY - (cursorY - pan.y) * scaleRatio,
    });
    setZoom(nextZoom);
  };

  const stepZoom = (delta: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    const cx = rect ? rect.width / 2 : 400;
    const cy = rect ? rect.height / 2 : 300;
    const nextZoom = clamp(Number((zoom + delta).toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    const ratio = nextZoom / zoom;
    setPan({
      x: cx - (cx - pan.x) * ratio,
      y: cy - (cy - pan.y) * ratio,
    });
    setZoom(nextZoom);
  };

  const resetViewport = () => {
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Middle-mouse OR Hand tool OR Space pressed -> smooth pan
    if (e.button === 1 || tool === 'hand' || spacePressed) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      panDragRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }

    if (e.button !== 0) return;
    const world = clientToWorld(e.clientX, e.clientY);

    if (tool === 'select') {
      const hit = [...elements].reverse().find((el) => hitTestSvgElement(el, world.x, world.y));
      if (hit) {
        setSelectedId(hit.id);
        e.currentTarget.setPointerCapture(e.pointerId);
        moveDragRef.current = {
          id: hit.id,
          lastWorldX: world.x,
          lastWorldY: world.y,
          moved: false,
          snapshot: elements,
        };
      } else {
        setSelectedId(null);
      }
      return;
    }

    if (tool === 'sticky') {
      const note: StickyElement = {
        id: generateId('stk'),
        kind: 'sticky',
        x: world.x - 95,
        y: world.y - 70,
        width: 196,
        height: 148,
        bgColor: stickyColor,
        text: '',
      };
      commitElements((prev) => [...prev, note]);
      setSelectedId(note.id);
      setTool('select');
      return;
    }

    if (tool === 'text') {
      const txt: TextElement = {
        id: generateId('txt'),
        kind: 'text',
        x: world.x,
        y: world.y - 12,
        text: 'Texto livre',
        color: strokeColor,
        fontSize: 18,
      };
      commitElements((prev) => [...prev, txt]);
      setSelectedId(txt.id);
      setTool('select');
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(null);

    if (tool === 'pen') {
      setDraftElement({
        id: generateId('pen'),
        kind: 'pen',
        points: [world],
        color: strokeColor,
        strokeWidth,
      });
    } else if (tool === 'rect' || tool === 'circle' || tool === 'arrow') {
      setDraftElement({
        id: generateId(tool),
        kind: tool,
        x: world.x,
        y: world.y,
        x2: world.x,
        y2: world.y,
        color: strokeColor,
        strokeWidth,
      });
    }
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (panDragRef.current) {
      const dx = e.clientX - panDragRef.current.startClientX;
      const dy = e.clientY - panDragRef.current.startClientY;
      setPan({
        x: panDragRef.current.origPanX + dx,
        y: panDragRef.current.origPanY + dy,
      });
      return;
    }

    const world = clientToWorld(e.clientX, e.clientY);

    if (moveDragRef.current) {
      const dx = world.x - moveDragRef.current.lastWorldX;
      const dy = world.y - moveDragRef.current.lastWorldY;
      moveDragRef.current.lastWorldX = world.x;
      moveDragRef.current.lastWorldY = world.y;
      if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) moveDragRef.current.moved = true;
      const targetId = moveDragRef.current.id;
      setHistory((prevHist) => {
        const nextHist = [...prevHist];
        const cur = nextHist[historyIndex] || [];
        nextHist[historyIndex] = cur.map((el) =>
          el.id === targetId ? translateElement(el, dx, dy) : el
        );
        return nextHist;
      });
      return;
    }

    if (!draftElement) return;
    if (draftElement.kind === 'pen') {
      const last = draftElement.points[draftElement.points.length - 1];
      if (!last || Math.hypot(world.x - last.x, world.y - last.y) >= 2.2) {
        setDraftElement({
          ...draftElement,
          points: [...draftElement.points, world],
        });
      }
    } else if (
      draftElement.kind === 'rect' ||
      draftElement.kind === 'circle' ||
      draftElement.kind === 'arrow'
    ) {
      setDraftElement({ ...draftElement, x2: world.x, y2: world.y });
    }
  };

  const handleStagePointerUp = () => {
    if (panDragRef.current) {
      panDragRef.current = null;
      return;
    }
    if (moveDragRef.current) {
      const info = moveDragRef.current;
      moveDragRef.current = null;
      if (info.moved) {
        // Push pre-drag snapshot before moved state so undo restores original position cleanly
        setHistory((prevHist) => {
          const movedState = prevHist[historyIndex] || [];
          const before = prevHist.slice(0, historyIndex);
          const next = [...before, info.snapshot, movedState].slice(-60);
          setHistoryIndex(next.length - 1);
          return next;
        });
      }
      return;
    }
    if (!draftElement) return;
    const finished = draftElement;
    setDraftElement(null);
    if (finished.kind === 'pen') {
      if (finished.points.length >= 1) commitElements((prev) => [...prev, finished]);
    } else if (
      finished.kind === 'rect' ||
      finished.kind === 'circle' ||
      finished.kind === 'arrow'
    ) {
      if (Math.hypot(finished.x2 - finished.x, finished.y2 - finished.y) >= 6) {
        commitElements((prev) => [...prev, finished]);
      }
    }
  };

  const startNodeDrag = (e: ReactPointerEvent<HTMLElement>, id: string) => {
    if (e.button !== 0 || tool === 'hand' || spacePressed) return;
    e.stopPropagation();
    setSelectedId(id);
    const world = clientToWorld(e.clientX, e.clientY);
    moveDragRef.current = {
      id,
      lastWorldX: world.x,
      lastWorldY: world.y,
      moved: false,
      snapshot: elements,
    };
    stageRef.current?.setPointerCapture(e.pointerId);
  };

  const updateElementById = (id: string, updater: (el: CanvasElement) => CanvasElement) => {
    setHistory((prevHist) => {
      const nextHist = [...prevHist];
      const cur = nextHist[historyIndex] || [];
      nextHist[historyIndex] = cur.map((el) => (el.id === id ? updater(el) : el));
      return nextHist;
    });
  };

  const deleteElementById = (id: string) => {
    commitElements((prev) => prev.filter((el) => el.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  // --- Export Blackboard Handlers ---
  const buildExportName = () => {
    const cleanTitle = boardTitle.trim();
    const cleanSubject = boardSubject.trim() || 'Lousa';
    const stamp = toIsoDate(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
    return cleanTitle || `${cleanSubject} ${stamp}`;
  };

  const handleExportToVisualGallery = async () => {
    if (!onExportBlackboardToGallery) {
      notify('Galeria Visual indisponível neste modo.');
      return;
    }
    setExporting(true);
    try {
      const { blob } = await renderElementsToPngBlob(elements);
      const name = `${buildExportName()}.png`;
      await onExportBlackboardToGallery(name, blob);
      notify(`Lousa exportada para Galeria Visual (${name})`);
    } catch {
      notify('Não foi possível exportar para a Galeria Visual.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportToStudies = async () => {
    setExporting(true);
    try {
      const now = new Date();
      const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
      const { blob, thumbDataUrl } = await renderElementsToPngBlob(elements);
      const title = buildExportName();
      const subj = boardSubject.trim() || 'Geral';

      const photoId = generateId('lousa');
      const blobId = `lousa_${photoId}`;
      await saveBlob(blobId, blob, { name: `${title}.png`, type: 'image/png' });

      const newPhoto: BlackboardPhoto = {
        id: photoId,
        title,
        caption: title,
        subject: subj,
        date: todayIso,
        blobId,
        thumbDataUrl,
        createdAt: now.toISOString(),
      };

      const extractedTexts: NoteBlock[] = [];
      for (const el of elements) {
        if ((el.kind === 'sticky' || el.kind === 'text') && el.text.trim()) {
          extractedTexts.push({
            id: generateId('blk'),
            type: el.kind === 'sticky' ? 'callout' : 'paragraph',
            content: el.text.trim(),
            indent: 0,
          });
        }
      }

      const newStudyDoc: StudyDocument | null = alsoCreateStudyDoc
        ? {
            id: generateId('sdoc'),
            title: `Lousa · ${title}`,
            subject: subj,
            date: todayIso,
            summary: `Quadro exportado da Lousa Infinita (${elements.length} elementos).`,
            coverColor:
              STUDY_COVER_COLORS[data.studyDocs.length % STUDY_COVER_COLORS.length].hex,
            coverImage: thumbDataUrl,
            tags: ['lousa', subj.toLowerCase()],
            status: 'em_andamento',
            blocks:
              extractedTexts.length > 0
                ? extractedTexts
                : [
                    {
                      id: generateId('blk'),
                      type: 'paragraph',
                      content: `Anotações da lousa "${title}" salva em ${formatDateShortPt(todayIso)}.`,
                      indent: 0,
                    },
                  ],
            createdAt: now.toISOString(),
            updatedAt: now.toISOString(),
          }
        : null;

      onUpdateData((prev) => ({
        ...prev,
        blackboardPhotos: [newPhoto, ...(prev.blackboardPhotos || [])],
        studyDocs: newStudyDoc ? [newStudyDoc, ...prev.studyDocs] : prev.studyDocs,
      }));

      notify(
        newStudyDoc
          ? `Lousa salva em Fotos & Materiais de Estudo ("${title}")`
          : `Lousa salva na aba Fotos ("${title}")`
      );
    } catch {
      notify('Não foi possível salvar a lousa.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const { blob } = await renderElementsToPngBlob(elements);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${buildExportName()}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify('PNG da lousa baixado!');
    } catch {
      notify('Erro ao baixar PNG da lousa.');
    } finally {
      setExporting(false);
    }
  };

  // --- Photo Gallery derived data ---
  const subjects = useMemo(() => {
    const s = new Set<string>();
    for (const p of photos) if (p.subject.trim()) s.add(p.subject.trim());
    for (const t of data.timetable) if (t.subject.trim()) s.add(t.subject.trim());
    for (const pr of data.professors) if (pr.subject.trim()) s.add(pr.subject.trim());
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [data.professors, data.timetable, photos]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...photos]
      .filter((p) => {
        if (subjectFilter && p.subject !== subjectFilter) return false;
        if (q) {
          const hay = `${p.subject} ${p.caption || ''} ${p.date}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [photos, query, subjectFilter]);

  const activePhoto = useMemo(
    () => photos.find((p) => p.id === activePhotoId) || null,
    [activePhotoId, photos]
  );

  useEffect(() => {
    let revoked: string | null = null;
    let cancelled = false;
    if (!activePhoto) {
      setFullImageUrl(null);
      return;
    }
    setFullImageUrl(activePhoto.thumbDataUrl || null);
    if (!activePhoto.blobId) return;
    getBlob(activePhoto.blobId)
      .then((blob) => {
        if (cancelled || !blob) return;
        const url = URL.createObjectURL(blob);
        revoked = url;
        setFullImageUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (revoked) URL.revokeObjectURL(revoked);
    };
  }, [activePhoto]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    const now = new Date();
    const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
    const added: BlackboardPhoto[] = [];

    try {
      for (const file of Array.from(fileList)) {
        if (!file.type.startsWith('image/')) continue;
        const id = generateId('lousa');
        const blobId = `lousa_${id}`;
        await saveBlob(blobId, file, { name: file.name, type: file.type || 'image/jpeg' });
        let thumbDataUrl: string | undefined;
        try {
          thumbDataUrl = await buildPhotoThumbnail(file);
        } catch {
          thumbDataUrl = undefined;
        }
        added.push({
          id,
          subject: uploadSubject.trim() || subjectFilter || 'Geral',
          date: todayIso,
          caption: file.name.replace(/\.[^.]+$/, ''),
          blobId,
          thumbDataUrl,
          createdAt: now.toISOString(),
        });
      }
      if (added.length > 0) {
        onUpdateData((prev) => ({
          ...prev,
          blackboardPhotos: [...added, ...(prev.blackboardPhotos || [])],
        }));
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const updatePhoto = (id: string, patch: Partial<BlackboardPhoto>) => {
    onUpdateData((prev) => ({
      ...prev,
      blackboardPhotos: (prev.blackboardPhotos || []).map((p) =>
        p.id === id ? { ...p, ...patch } : p
      ),
    }));
  };

  const removePhoto = (photo: BlackboardPhoto) => {
    if (photo.blobId) deleteBlob(photo.blobId).catch(() => {});
    onUpdateData((prev) => ({
      ...prev,
      blackboardPhotos: (prev.blackboardPhotos || []).filter((p) => p.id !== photo.id),
    }));
    if (activePhotoId === photo.id) setActivePhotoId(null);
  };

  const renderableElements = draftElement ? [...elements, draftElement] : elements;
  const svgElements = renderableElements.filter(
    (el): el is PenElement | ShapeElement =>
      el.kind === 'pen' || el.kind === 'rect' || el.kind === 'circle' || el.kind === 'arrow'
  );
  const htmlElements = renderableElements.filter(
    (el): el is StickyElement | TextElement => el.kind === 'sticky' || el.kind === 'text'
  );

  const stageCursor =
    spacePressed || tool === 'hand'
      ? 'cursor-grab active:cursor-grabbing'
      : tool === 'select'
      ? 'cursor-default'
      : tool === 'text'
      ? 'cursor-text'
      : 'cursor-crosshair';

  const dotSpacing = Math.max(10, 26 * zoom);

  return (
    <div className="h-full flex flex-col bg-[var(--cg-bg)]">
      {/* Top Mode Switcher: Quadro Infinito (Excalidraw) | Fotos da Lousa */}
      <div className="px-5 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)]">
          <button
            type="button"
            onClick={() => setMode('quadro')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              mode === 'quadro'
                ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'text-[var(--cg-text-muted)] hover:text-[var(--cg-text)]'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Quadro Infinito</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('fotos')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              mode === 'fotos'
                ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'text-[var(--cg-text-muted)] hover:text-[var(--cg-text)]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Galeria de Fotos</span>
            <span className="font-mono text-[10px] tabular-nums opacity-75">
              {photos.length}
            </span>
          </button>
        </div>

        {mode === 'quadro' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={boardTitle}
              onChange={(e) => setBoardTitle(e.target.value)}
              placeholder="Título da lousa..."
              aria-label="Título da lousa"
              className="w-36 px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-text)] focus:outline-none focus:border-[var(--cg-accent)]"
            />
            <input
              type="text"
              list="lousa-subjects-list"
              value={boardSubject}
              onChange={(e) => setBoardSubject(e.target.value)}
              placeholder="Matéria"
              aria-label="Matéria da lousa"
              className="w-28 px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-text)] focus:outline-none focus:border-[var(--cg-accent)]"
            />
            <datalist id="lousa-subjects-list">
              {subjects.map((sub) => (
                <option key={sub} value={sub} />
              ))}
            </datalist>

            <label
              title="Ao salvar em Materiais, também cria um documento de estudo com a capa e anotações do quadro"
              className="inline-flex items-center gap-1.5 text-[11px] text-[var(--cg-text-muted)] cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={alsoCreateStudyDoc}
                onChange={(e) => setAlsoCreateStudyDoc(e.target.checked)}
                className="rounded accent-[var(--cg-accent)]"
              />
              <span className="hidden xl:inline">+ Nota em Materiais</span>
            </label>

            <button
              type="button"
              disabled={exporting}
              onClick={handleExportToStudies}
              title="Salvar lousa em Materiais de Estudo e Fotos"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--cg-accent)] text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Salvar em Materiais</span>
            </button>

            {onExportBlackboardToGallery && (
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportToVisualGallery}
                title="Exportar imagem diretamente para a Galeria Visual"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-text)] hover:border-[var(--cg-accent)] disabled:opacity-50 transition-colors"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
                <span>Galeria Visual</span>
              </button>
            )}

            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPng}
              title="Baixar PNG"
              aria-label="Baixar PNG da lousa"
              className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-text-muted)] hover:text-[var(--cg-text)] hover:border-[var(--cg-accent)] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Mode 1: Interactive Excalidraw Infinite Canvas */}
      {mode === 'quadro' && (
        <div className="flex-1 min-h-0 flex flex-col relative overflow-hidden">
          {/* Excalidraw-style Floating Tool & Style Toolbar */}
          <div className="px-4 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)]/85 flex flex-wrap items-center justify-between gap-2 shrink-0 z-20">
            {/* Drawing tools */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)]">
              {(
                [
                  { id: 'select', label: 'Selecionar / Mover', icon: MousePointer2 },
                  { id: 'hand', label: 'Mão (Pan / Espaço)', icon: Hand },
                  { id: 'pen', label: 'Caneta Livre', icon: PenTool },
                  { id: 'rect', label: 'Retângulo', icon: Square },
                  { id: 'circle', label: 'Círculo', icon: Circle },
                  { id: 'arrow', label: 'Seta Conectora', icon: ArrowUpRight },
                  { id: 'sticky', label: 'Nota Adesiva (Post-it)', icon: StickyNote },
                  { id: 'text', label: 'Texto Livre', icon: Type },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = tool === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTool(id)}
                    title={label}
                    aria-label={label}
                    aria-pressed={active}
                    className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors ${
                      active
                        ? 'bg-[var(--cg-accent)] text-white shadow-xs'
                        : 'text-[var(--cg-text-muted)] hover:text-[var(--cg-text)] hover:bg-white/[0.05]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            {/* Color palette & stroke width */}
            <div className="flex flex-wrap items-center gap-3">
              {tool === 'sticky' ? (
                <div className="flex items-center gap-1.5" aria-label="Cor da nota adesiva">
                  <span className="text-[10.5px] text-[var(--cg-text-muted)]">Post-it:</span>
                  {STICKY_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setStickyColor(c.hex)}
                      title={c.label}
                      aria-label={`Post-it ${c.label}`}
                      style={{ backgroundColor: c.hex }}
                      className={`w-5 h-5 rounded-md border border-black/20 transition-transform ${
                        stickyColor === c.hex
                          ? 'scale-115 ring-2 ring-[var(--cg-accent)] ring-offset-1 ring-offset-[var(--cg-surface)]'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-1.5" aria-label="Paleta de cores">
                  {STROKE_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setStrokeColor(c.hex)}
                      title={c.label}
                      aria-label={c.label}
                      style={{ backgroundColor: c.hex }}
                      className={`w-4.5 h-4.5 rounded-full transition-transform ${
                        strokeColor === c.hex
                          ? 'scale-120 ring-2 ring-white ring-offset-1 ring-offset-[var(--cg-surface)]'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              )}

              <div className="h-4 w-px bg-[var(--cg-border)] hidden sm:block" />

              {/* Stroke width selector */}
              <div className="flex items-center gap-1" aria-label="Espessura do traço">
                {STROKE_WIDTHS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setStrokeWidth(w)}
                    title={`Espessura ${w}px`}
                    aria-label={`Espessura ${w}px`}
                    aria-pressed={strokeWidth === w}
                    className={`w-7 h-7 inline-flex items-center justify-center rounded-lg border transition-colors ${
                      strokeWidth === w
                        ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)]'
                        : 'border-transparent hover:bg-white/[0.05]'
                    }`}
                  >
                    <span
                      className="rounded-full bg-[var(--cg-text)]"
                      style={{ width: `${Math.min(14, w + 3)}px`, height: `${Math.min(14, w + 3)}px` }}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* History & Clear */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!canUndo}
                onClick={undo}
                title="Desfazer (Ctrl+Z)"
                aria-label="Desfazer"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-text-muted)] hover:text-[var(--cg-text)] disabled:opacity-35 transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={redo}
                title="Refazer (Ctrl+Y)"
                aria-label="Refazer"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-text-muted)] hover:text-[var(--cg-text)] disabled:opacity-35 transition-colors"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              {selectedId && (
                <button
                  type="button"
                  onClick={() => deleteElementById(selectedId)}
                  title="Excluir selecionado (Del)"
                  aria-label="Excluir elemento selecionado"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-rose-400/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                disabled={elements.length === 0}
                onClick={clearBoard}
                title="Limpar lousa"
                aria-label="Limpar lousa"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-text-muted)] hover:text-rose-400 disabled:opacity-35 transition-colors"
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Export toast feedback */}
          {exportFeedback && (
            <div className="absolute top-14 right-4 z-30 px-3 py-1.5 rounded-xl bg-emerald-500/18 border border-emerald-400/35 text-xs text-emerald-200 shadow-lg backdrop-blur-xs">
              {exportFeedback}
            </div>
          )}

          {/* Infinite Canvas Stage */}
          <div
            ref={stageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            onWheel={handleStageWheel}
            style={{
              backgroundColor: '#0D1117',
              backgroundImage:
                'radial-gradient(circle, rgba(255,255,255,0.11) 1px, transparent 1px)',
              backgroundSize: `${dotSpacing}px ${dotSpacing}px`,
              backgroundPosition: `${pan.x}px ${pan.y}px`,
              touchAction: 'none',
            }}
            className={`flex-1 min-h-0 relative overflow-hidden select-none ${stageCursor}`}
          >
            {/* Vector SVG Layer */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible">
              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {svgElements.map((el) => {
                  const isSel = el.id === selectedId;
                  if (el.kind === 'pen') {
                    const d = buildVectorPathD(el.points, true, false);
                    return (
                      <g key={el.id}>
                        {isSel && (
                          <path
                            d={d}
                            fill="none"
                            stroke="var(--cg-accent)"
                            strokeOpacity={0.45}
                            strokeWidth={el.strokeWidth + 8}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}
                        <path
                          d={d}
                          fill="none"
                          stroke={el.color}
                          strokeWidth={el.strokeWidth}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    );
                  }
                  if (el.kind === 'rect') {
                    const rx = Math.min(el.x, el.x2);
                    const ry = Math.min(el.y, el.y2);
                    const rw = Math.abs(el.x2 - el.x);
                    const rh = Math.abs(el.y2 - el.y);
                    return (
                      <g key={el.id}>
                        <rect
                          x={rx}
                          y={ry}
                          width={rw}
                          height={rh}
                          rx={8}
                          fill={`${el.color}18`}
                          stroke={el.color}
                          strokeWidth={el.strokeWidth}
                        />
                        {isSel && (
                          <rect
                            x={rx - 4}
                            y={ry - 4}
                            width={rw + 8}
                            height={rh + 8}
                            rx={10}
                            fill="none"
                            stroke="var(--cg-accent)"
                            strokeWidth={1.5}
                            strokeDasharray="5 4"
                          />
                        )}
                      </g>
                    );
                  }
                  if (el.kind === 'circle') {
                    const cx = (el.x + el.x2) / 2;
                    const cy = (el.y + el.y2) / 2;
                    const rx = Math.max(1, Math.abs(el.x2 - el.x) / 2);
                    const ry = Math.max(1, Math.abs(el.y2 - el.y) / 2);
                    return (
                      <g key={el.id}>
                        <ellipse
                          cx={cx}
                          cy={cy}
                          rx={rx}
                          ry={ry}
                          fill={`${el.color}18`}
                          stroke={el.color}
                          strokeWidth={el.strokeWidth}
                        />
                        {isSel && (
                          <ellipse
                            cx={cx}
                            cy={cy}
                            rx={rx + 4}
                            ry={ry + 4}
                            fill="none"
                            stroke="var(--cg-accent)"
                            strokeWidth={1.5}
                            strokeDasharray="5 4"
                          />
                        )}
                      </g>
                    );
                  }
                  // Arrow
                  const angle = Math.atan2(el.y2 - el.y, el.x2 - el.x);
                  const headLen = Math.max(12, el.strokeWidth * 3.4);
                  const p1x = el.x2 - headLen * Math.cos(angle - Math.PI / 6);
                  const p1y = el.y2 - headLen * Math.sin(angle - Math.PI / 6);
                  const p2x = el.x2 - headLen * Math.cos(angle + Math.PI / 6);
                  const p2y = el.y2 - headLen * Math.sin(angle + Math.PI / 6);
                  return (
                    <g key={el.id}>
                      {isSel && (
                        <line
                          x1={el.x}
                          y1={el.y}
                          x2={el.x2}
                          y2={el.y2}
                          stroke="var(--cg-accent)"
                          strokeOpacity={0.45}
                          strokeWidth={el.strokeWidth + 8}
                          strokeLinecap="round"
                        />
                      )}
                      <line
                        x1={el.x}
                        y1={el.y}
                        x2={el.x2}
                        y2={el.y2}
                        stroke={el.color}
                        strokeWidth={el.strokeWidth}
                        strokeLinecap="round"
                      />
                      <polygon
                        points={`${el.x2},${el.y2} ${p1x},${p1y} ${p2x},${p2y}`}
                        fill={el.color}
                      />
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Interactive Sticky Notes & Free Text Layer */}
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: '0 0',
              }}
              className="absolute inset-0 pointer-events-none"
            >
              {htmlElements.map((el) => {
                const isSel = el.id === selectedId;
                if (el.kind === 'sticky') {
                  return (
                    <div
                      key={el.id}
                      style={{
                        left: el.x,
                        top: el.y,
                        width: el.width,
                        minHeight: el.height,
                        backgroundColor: el.bgColor,
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedId(el.id);
                      }}
                      className={`pointer-events-auto absolute rounded-xl shadow-xl flex flex-col overflow-hidden transition-shadow ${
                        isSel ? 'ring-2 ring-[var(--cg-accent)]' : ''
                      }`}
                    >
                      <div
                        onPointerDown={(e) => startNodeDrag(e, el.id)}
                        className="px-2.5 py-1.5 flex items-center justify-between gap-1 bg-black/8 cursor-grab active:cursor-grabbing"
                      >
                        <div className="flex items-center gap-1">
                          {STICKY_COLORS.map((c) => (
                            <button
                              key={c.hex}
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={() =>
                                updateElementById(el.id, (cur) =>
                                  cur.kind === 'sticky' ? { ...cur, bgColor: c.hex } : cur
                                )
                              }
                              title={c.label}
                              style={{ backgroundColor: c.hex }}
                              className={`w-3 h-3 rounded-full border border-black/25 ${
                                el.bgColor === c.hex ? 'ring-1 ring-slate-900 scale-110' : 'opacity-75'
                              }`}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => deleteElementById(el.id)}
                          aria-label="Excluir nota adesiva"
                          className="p-0.5 text-slate-700 hover:text-rose-700 rounded"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <textarea
                        value={el.text}
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          updateElementById(el.id, (cur) =>
                            cur.kind === 'sticky' ? { ...cur, text: e.target.value } : cur
                          )
                        }
                        placeholder="Escreva uma nota..."
                        rows={4}
                        className="flex-1 w-full p-2.5 bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-700/50 resize-none focus:outline-none leading-relaxed"
                      />
                    </div>
                  );
                }

                // Free text box
                return (
                  <div
                    key={el.id}
                    style={{ left: el.x, top: el.y }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedId(el.id);
                    }}
                    className={`pointer-events-auto absolute group rounded-lg px-1.5 py-1 ${
                      isSel
                        ? 'ring-1 ring-[var(--cg-accent)] bg-black/35'
                        : 'hover:ring-1 hover:ring-white/20'
                    }`}
                  >
                    <div
                      onPointerDown={(e) => startNodeDrag(e, el.id)}
                      className="flex items-center justify-between gap-2 mb-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
                    >
                      <span className="text-[9px] uppercase tracking-wider text-white/55">
                        Arrastar
                      </span>
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => deleteElementById(el.id)}
                        aria-label="Excluir texto"
                        className="text-white/55 hover:text-rose-300"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <textarea
                      value={el.text}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        updateElementById(el.id, (cur) =>
                          cur.kind === 'text' ? { ...cur, text: e.target.value } : cur
                        )
                      }
                      rows={Math.max(1, el.text.split('\n').length)}
                      style={{ color: el.color, fontSize: `${el.fontSize}px` }}
                      className="min-w-[140px] bg-transparent font-semibold leading-snug resize focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>

            {/* Subtle empty hint */}
            {elements.length === 0 && !draftElement && (
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center text-center px-6">
                <p className="text-sm font-medium text-white/45">
                  Quadro Infinito estilo Excalidraw
                </p>
                <p className="text-xs text-white/30 mt-1 max-w-md">
                  Desenhe à mão livre, adicione formas, setas, post-its ou textos. Segure Espaço ou
                  botão do meio para mover e use o scroll para dar zoom.
                </p>
              </div>
            )}

            {/* Floating Bottom-Left Zoom HUD (35%–250%) */}
            <div className="absolute bottom-4 left-4 z-20 flex items-center gap-1 p-1 rounded-xl bg-[var(--cg-surface)]/95 border border-[var(--cg-border)] shadow-xl backdrop-blur-xs">
              <button
                type="button"
                onClick={() => stepZoom(-0.15)}
                title="Diminuir zoom"
                aria-label="Diminuir zoom"
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[var(--cg-text-muted)] hover:text-[var(--cg-text)] hover:bg-white/[0.06]"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetViewport}
                title="Resetar zoom para 100%"
                className="px-2 h-7 text-[11px] font-mono tabular-nums text-[var(--cg-text)] hover:bg-white/[0.06] rounded-lg"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => stepZoom(0.15)}
                title="Aumentar zoom"
                aria-label="Aumentar zoom"
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[var(--cg-text-muted)] hover:text-[var(--cg-text)] hover:bg-white/[0.06]"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetViewport}
                title="Centralizar quadro"
                aria-label="Centralizar quadro"
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[var(--cg-text-muted)] hover:text-[var(--cg-text)] hover:bg-white/[0.06]"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Bottom-Right Element Counter */}
            <div className="absolute bottom-4 right-4 z-20 px-2.5 py-1 rounded-lg bg-[var(--cg-surface)]/85 border border-[var(--cg-border)] text-[10.5px] font-mono tabular-nums text-[var(--cg-text-muted)]">
              {elements.length} {elements.length === 1 ? 'elemento' : 'elementos'}
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Existing Photo Gallery (100% preserved) */}
      {mode === 'fotos' && (
        <>
          <div className="px-5 py-3 border-b border-[var(--cg-border)] flex flex-wrap items-center gap-2.5 bg-[var(--cg-surface)]">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-[var(--cg-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar foto da lousa..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-text)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filtrar por matéria"
              className="px-2.5 py-1.5 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-text)] focus:outline-none"
            >
              <option value="">Todas as matérias</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>

            <div className="ml-auto flex items-center gap-2">
              <input
                type="text"
                list="lousa-subjects-list-photos"
                value={uploadSubject}
                onChange={(e) => setUploadSubject(e.target.value)}
                placeholder="Matéria (opcional)"
                className="w-36 px-2.5 py-1.5 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-text)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
              <datalist id="lousa-subjects-list-photos">
                {subjects.map((sub) => (
                  <option key={sub} value={sub} />
                ))}
              </datalist>

              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--cg-accent)] text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Salvando...' : 'Adicionar foto'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5">
            {filtered.length === 0 ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center max-w-sm mx-auto">
                <Camera className="w-8 h-8 text-[var(--cg-text-muted)] opacity-50 mb-3" />
                <p className="text-sm font-medium text-[var(--cg-text)]">Nenhuma foto de lousa</p>
                <p className="text-xs text-[var(--cg-text-muted)] mt-1">
                  Guarde fotos das lousas da escola ou exporte seus desenhos do Quadro Infinito.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--cg-accent)] text-white hover:opacity-90"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Enviar primeira foto</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {filtered.map((photo) => (
                  <div
                    key={photo.id}
                    className="group rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden flex flex-col hover:border-[var(--cg-border-strong)] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setActivePhotoId(photo.id)}
                      className="aspect-[4/3] w-full bg-[#090C10] overflow-hidden relative"
                    >
                      {photo.thumbDataUrl ? (
                        <img
                          src={photo.thumbDataUrl}
                          alt={photo.caption || photo.subject}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[var(--cg-text-muted)]">
                          <Camera className="w-6 h-6 opacity-40" />
                        </div>
                      )}
                    </button>
                    <div className="px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--cg-text)] truncate">
                          {photo.subject || 'Geral'}
                        </div>
                        <div className="text-[11px] text-[var(--cg-text-muted)] truncate">
                          {formatDateShortPt(photo.date)}
                          {photo.caption ? ` · ${photo.caption}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePhoto(photo)}
                        aria-label="Excluir foto"
                        className="p-1 rounded text-[var(--cg-text-muted)] hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Lightbox */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActivePhotoId(null)}
        >
          <div
            className="w-full max-w-4xl rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center gap-3">
              <input
                type="text"
                value={activePhoto.subject}
                onChange={(e) => updatePhoto(activePhoto.id, { subject: e.target.value })}
                placeholder="Matéria"
                className="px-2 py-1 text-xs font-medium rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-text)] w-36"
              />
              <input
                type="date"
                value={activePhoto.date}
                onChange={(e) => updatePhoto(activePhoto.id, { date: e.target.value })}
                className="px-2 py-1 text-xs rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-text)]"
              />
              <input
                type="text"
                value={activePhoto.caption || ''}
                onChange={(e) => updatePhoto(activePhoto.id, { caption: e.target.value })}
                placeholder="Legenda ou tópico da aula..."
                className="flex-1 px-2 py-1 text-xs rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-text)]"
              />
              <button
                type="button"
                onClick={() => removePhoto(activePhoto)}
                aria-label="Excluir foto"
                className="p-1.5 rounded text-[var(--cg-text-muted)] hover:text-rose-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActivePhotoId(null)}
                aria-label="Fechar"
                className="p-1.5 rounded text-[var(--cg-text-muted)] hover:text-[var(--cg-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#07090D] flex items-center justify-center p-4">
              {fullImageUrl ? (
                <img
                  src={fullImageUrl}
                  alt={activePhoto.caption || activePhoto.subject}
                  className="max-h-[72vh] max-w-full object-contain rounded"
                />
              ) : (
                <Camera className="w-10 h-10 text-[var(--cg-text-muted)] opacity-40" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
