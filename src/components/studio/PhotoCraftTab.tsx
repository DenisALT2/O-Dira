import { CollapsibleInspectorPanel } from '../ui';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import {
  AlignCenter,
  Brush,
  Cloud,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  History,
  ImagePlus,
  Layers,
  Maximize2,
  PaintBucket,
  Pencil,
  Pipette,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  StudioPhotoAdjustments,
  StudioPhotoOverlay,
  StudioPhotoStroke,
  StudioProject,
} from '../../types/vault';
import { DEFAULT_PHOTO_ADJUST } from '../../utils/craftLogic';
import { computeArtboardFit, computePointerZoomPan } from '../../utils/visualLogic';
import { getBlob, saveBlob, triggerBlobDownload } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu } from '../ContextMenu';
import { MediaImportModal } from '../MediaImportModal';

type PhotoBlendMode = 'source-over' | 'multiply' | 'screen' | 'overlay';
type PaintToolId = 'brush' | 'eraser' | 'bucket' | 'eyedropper';
type SymmetryMode = 'none' | 'h' | 'v' | 'both';

type PaintLayerOp =
  | {
      kind: 'stroke';
      id: string;
      tool: 'brush' | 'eraser';
      color: string;
      width: number;
      points: Array<{ x: number; y: number }>;
      symmetry: SymmetryMode;
    }
  | {
      kind: 'fill';
      id: string;
      color: string;
      normX: number;
      normY: number;
    };

interface PhotoPaintLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  blendMode: PhotoBlendMode;
  ops: PaintLayerOp[];
}

interface PhotoSnapshot {
  photoAdjust: StudioPhotoAdjustments;
  photoStrokes: StudioPhotoStroke[];
  photoOverlays: StudioPhotoOverlay[];
  paintLayers: PhotoPaintLayer[];
}

interface PhotoCraftTabProps {
  project: StudioProject;
  onUpdate: (patch: Partial<StudioProject>) => void;
  onNotify: (msg: string) => void;
}

const PHOTO_PRESETS: Array<{ label: string; patch: Partial<StudioPhotoAdjustments> }> = [
  { label: 'Normal', patch: { brightness: 100, contrast: 100, saturate: 100, sepia: 0, grayscale: 0, hue: 0, vignette: 0 } },
  { label: 'Noir', patch: { grayscale: 100, contrast: 128, brightness: 96, vignette: 45, sepia: 0 } },
  { label: 'Cinema', patch: { contrast: 118, saturate: 88, brightness: 95, hue: -8, vignette: 35, sepia: 10, grayscale: 0 } },
  { label: 'Quente', patch: { brightness: 105, saturate: 122, sepia: 25, contrast: 106, grayscale: 0 } },
  { label: 'Frio', patch: { brightness: 98, saturate: 92, hue: 14, contrast: 112, sepia: 0, grayscale: 0 } },
  { label: 'Vibrante', patch: { saturate: 145, contrast: 114, brightness: 104, grayscale: 0, sepia: 0 } },
];

const BLEND_MODES: Array<{ id: PhotoBlendMode; label: string }> = [
  { id: 'source-over', label: 'Normal' },
  { id: 'multiply', label: 'Multiply' },
  { id: 'screen', label: 'Screen' },
  { id: 'overlay', label: 'Overlay' },
];

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function getSymmetryPointSets(
  points: Array<{ x: number; y: number }>,
  symmetry: SymmetryMode
): Array<Array<{ x: number; y: number }>> {
  if (symmetry === 'none') return [points];
  if (symmetry === 'h') return [points, points.map((p) => ({ x: 1 - p.x, y: p.y }))];
  if (symmetry === 'v') return [points, points.map((p) => ({ x: p.x, y: 1 - p.y }))];
  return [
    points,
    points.map((p) => ({ x: 1 - p.x, y: p.y })),
    points.map((p) => ({ x: p.x, y: 1 - p.y })),
    points.map((p) => ({ x: 1 - p.x, y: 1 - p.y })),
  ];
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  startX: number,
  startY: number,
  hexColor: string,
  tolerance = 36
) {
  const sx = Math.max(0, Math.min(w - 1, Math.floor(startX)));
  const sy = Math.max(0, Math.min(h - 1, Math.floor(startY)));
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const startIdx = (sy * w + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];
  const [fr, fg, fb, fa] = hexToRgba(hexColor);

  if (
    Math.abs(sr - fr) <= 2 &&
    Math.abs(sg - fg) <= 2 &&
    Math.abs(sb - fb) <= 2 &&
    Math.abs(sa - fa) <= 2
  ) {
    return;
  }

  const visited = new Uint8Array(w * h);
  const stack: number[] = [sy * w + sx];

  const matches = (pixelPos: number) => {
    const i = pixelPos * 4;
    return (
      Math.abs(data[i] - sr) <= tolerance &&
      Math.abs(data[i + 1] - sg) <= tolerance &&
      Math.abs(data[i + 2] - sb) <= tolerance &&
      Math.abs(data[i + 3] - sa) <= tolerance
    );
  };

  while (stack.length > 0) {
    const pos = stack.pop()!;
    if (visited[pos]) continue;
    visited[pos] = 1;
    if (!matches(pos)) continue;

    const i = pos * 4;
    data[i] = fr;
    data[i + 1] = fg;
    data[i + 2] = fb;
    data[i + 3] = fa;

    const x = pos % w;
    const y = (pos - x) / w;
    if (x > 0 && !visited[pos - 1]) stack.push(pos - 1);
    if (x < w - 1 && !visited[pos + 1]) stack.push(pos + 1);
    if (y > 0 && !visited[pos - w]) stack.push(pos - w);
    if (y < h - 1 && !visited[pos + w]) stack.push(pos + w);
  }

  ctx.putImageData(img, 0, 0);
}

function createInitialPaintLayers(): PhotoPaintLayer[] {
  return [
    {
      id: 'paint_1',
      name: 'Camada de Pintura 1',
      visible: true,
      opacity: 1,
      blendMode: 'source-over',
      ops: [],
    },
  ];
}

export function PhotoCraftTab({
  project,
  onUpdate,
  onNotify,
}: PhotoCraftTabProps) {
  const { openMenu } = useContextMenu();
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mode, setMode] = useState<'adjust' | 'brush' | 'text' | 'layers'>('adjust');
  const [paintTool, setPaintTool] = useState<PaintToolId>('brush');
  const [brushColor, setBrushColor] = useState('#60A5FA');
  const [brushWidth, setBrushWidth] = useState(8);
  const [stabilizer, setStabilizer] = useState(25); // 0..90% lazy mouse exponential smoothing
  const [symmetry, setSymmetry] = useState<SymmetryMode>('none');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeStroke, setActiveStroke] = useState<Array<{ x: number; y: number }> | null>(null);
  const [textDraft, setTextDraft] = useState('');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [editingOverlayId, setEditingOverlayId] = useState<string | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(false);

  // Layer stack & non-destructive adjustment layers
  const [paintLayers, setPaintLayers] = useState<PhotoPaintLayer[]>(createInitialPaintLayers);
  const [activeLayerId, setActiveLayerId] = useState<string>('paint_1');
  const [photoLayerMeta, setPhotoLayerMeta] = useState<{
    visible: boolean;
    opacity: number;
    blendMode: PhotoBlendMode;
  }>({ visible: true, opacity: 1, blendMode: 'source-over' });
  const [textLayerMeta, setTextLayerMeta] = useState<{
    visible: boolean;
    opacity: number;
    blendMode: PhotoBlendMode;
  }>({ visible: true, opacity: 1, blendMode: 'source-over' });
  const [adjBrightnessContrastEnabled, setAdjBrightnessContrastEnabled] = useState(true);
  const [adjHueSatEnabled, setAdjHueSatEnabled] = useState(true);

  const [history, setHistory] = useState<PhotoSnapshot[]>([]);
  const [future, setFuture] = useState<PhotoSnapshot[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageHostRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [hostSize, setHostSize] = useState<{ w: number; h: number }>({ w: 800, h: 600 });
  const [viewZoom, setViewZoom] = useState(1);
  const [viewPan, setViewPan] = useState({ x: 0, y: 0 });
  const [spaceDown, setSpaceDown] = useState(false);

  const dragRef = useRef<
    | { kind: 'overlay'; id: string; startX: number; startY: number; origX: number; origY: number }
    | { kind: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
    | { kind: 'viewpan'; startX: number; startY: number; origPan: { x: number; y: number } }
    | null
  >(null);

  useEffect(() => {
    const el = stageHostRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setHostSize({ w: r.width, h: r.height });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const artFit = useMemo(
    () =>
      computeArtboardFit({
        viewportWidth: hostSize.w,
        viewportHeight: hostSize.h,
        artboardWidth: project.width,
        artboardHeight: project.height,
        fillRatio: 0.8,
      }),
    [hostSize.w, hostSize.h, project.width, project.height]
  );

  // Reset local paint layers and viewport cleanly if switching to a different project ID
  useEffect(() => {
    setPaintLayers(createInitialPaintLayers());
    setActiveLayerId('paint_1');
    setHistory([]);
    setFuture([]);
    setViewZoom(1);
    setViewPan({ x: 0, y: 0 });
  }, [project.id, project.width, project.height]);

  const adj = project.photoAdjust;
  const zoomPct = adj.zoom ?? 100;
  const panX = adj.panX ?? 0;
  const panY = adj.panY ?? 0;

  const pushSnapshot = useCallback(() => {
    setHistory((h) => [
      ...h.slice(-29),
      {
        photoAdjust: { ...project.photoAdjust },
        photoStrokes: project.photoStrokes,
        photoOverlays: project.photoOverlays,
        paintLayers: paintLayers.map((l) => ({ ...l, ops: [...l.ops] })),
      },
    ]);
    setFuture([]);
  }, [paintLayers, project.photoAdjust, project.photoOverlays, project.photoStrokes]);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [
      {
        photoAdjust: { ...project.photoAdjust },
        photoStrokes: project.photoStrokes,
        photoOverlays: project.photoOverlays,
        paintLayers: paintLayers.map((l) => ({ ...l, ops: [...l.ops] })),
      },
      ...f.slice(0, 29),
    ]);
    setPaintLayers(prev.paintLayers);
    onUpdate({
      photoAdjust: prev.photoAdjust,
      photoStrokes: prev.photoStrokes,
      photoOverlays: prev.photoOverlays,
    });
  }, [history, onUpdate, paintLayers, project.photoAdjust, project.photoOverlays, project.photoStrokes]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [
      ...h.slice(-29),
      {
        photoAdjust: { ...project.photoAdjust },
        photoStrokes: project.photoStrokes,
        photoOverlays: project.photoOverlays,
        paintLayers: paintLayers.map((l) => ({ ...l, ops: [...l.ops] })),
      },
    ]);
    setPaintLayers(next.paintLayers);
    onUpdate({
      photoAdjust: next.photoAdjust,
      photoStrokes: next.photoStrokes,
      photoOverlays: next.photoOverlays,
    });
  }, [future, onUpdate, paintLayers, project.photoAdjust, project.photoOverlays, project.photoStrokes]);

  const [historyOpen, setHistoryOpen] = useState(false);

  const jumpHistoryStep = useCallback(
    (targetStepIndex: number) => {
      const currentSnapshot: PhotoSnapshot = {
        photoAdjust: { ...project.photoAdjust },
        photoStrokes: project.photoStrokes,
        photoOverlays: project.photoOverlays,
        paintLayers: paintLayers.map((l) => ({ ...l, ops: [...l.ops] })),
      };
      const timeline = [...history, currentSnapshot, ...future];
      if (targetStepIndex < 0 || targetStepIndex >= timeline.length) return;
      const target = timeline[targetStepIndex];
      setHistory(timeline.slice(0, targetStepIndex));
      setFuture(timeline.slice(targetStepIndex + 1));
      setPaintLayers(target.paintLayers);
      onUpdate({
        photoAdjust: target.photoAdjust,
        photoStrokes: target.photoStrokes,
        photoOverlays: target.photoOverlays,
      });
    },
    [future, history, onUpdate, paintLayers, project.photoAdjust, project.photoOverlays, project.photoStrokes]
  );

  const clearActivePaintLayer = useCallback(() => {
    pushSnapshot();
    setPaintLayers((prev) =>
      prev.map((l) => (l.id === activeLayerId ? { ...l, ops: [] } : l))
    );
    onNotify('Camada ativa limpa.');
  }, [activeLayerId, onNotify, pushSnapshot]);

  const handleCanvasWheel = useCallback(
    (e: WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      const curZoom = adj.zoom ?? 100;
      const curZ = curZoom / 100;
      const step = e.deltaY < 0 ? 15 : -15;
      const nextZoom = Math.max(100, Math.min(400, curZoom + step));
      if (nextZoom === curZoom) return;
      if (nextZoom <= 100) {
        onUpdate({ photoAdjust: { ...adj, zoom: 100, panX: 0, panY: 0 } });
        return;
      }
      const nextZ = nextZoom / 100;
      const oxNorm = ((adj.panX ?? 0) / 100) * 0.5;
      const oyNorm = ((adj.panY ?? 0) / 100) * 0.5;
      const ratio = nextZ / curZ;
      const nextOxNorm = nx - ratio * (nx - oxNorm);
      const nextOyNorm = ny - ratio * (ny - oyNorm);
      const nextPanX = Math.round(Math.max(-100, Math.min(100, (nextOxNorm / 0.5) * 100)));
      const nextPanY = Math.round(Math.max(-100, Math.min(100, (nextOyNorm / 0.5) * 100)));
      onUpdate({
        photoAdjust: { ...adj, zoom: nextZoom, panX: nextPanX, panY: nextPanY },
      });
    },
    [adj, onUpdate]
  );

  // Load saved photo from IndexedDB blob or preview data URL
  useEffect(() => {
    let active = true;
    let objUrl = '';
    (async () => {
      let src = project.photoPreviewUrl || '';
      if (project.photoBlobId) {
        const blob = await getBlob(project.photoBlobId);
        if (blob) {
          objUrl = URL.createObjectURL(blob);
          src = objUrl;
        }
      }
      if (!src) {
        if (active) setImageEl(null);
        return;
      }
      const img = new Image();
      img.onload = () => {
        if (active) setImageEl(img);
      };
      img.src = src;
    })();
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [project.photoBlobId, project.photoPreviewUrl]);

  const drawCanvas = useCallback(
    (target: HTMLCanvasElement, w: number, h: number, opts?: { isExport?: boolean; raw?: boolean }) => {
      const ctx = target.getContext('2d');
      if (!ctx) return;
      target.width = w;
      target.height = h;
      const isTransparentBg = !project.bgColor || project.bgColor === 'transparent' || project.bgColor === 'none';
      if (isTransparentBg) {
        ctx.clearRect(0, 0, w, h);
      } else {
        ctx.fillStyle = project.bgColor;
        ctx.fillRect(0, 0, w, h);
      }

      const raw = Boolean(opts?.raw);
      const isExport = Boolean(opts?.isExport);

      // 1. Photo Base Layer (with non-destructive adjustment layer toggles & blend mode)
      if (photoLayerMeta.visible || raw) {
        ctx.save();
        if (!raw) {
          ctx.globalAlpha = photoLayerMeta.opacity;
          ctx.globalCompositeOperation = photoLayerMeta.blendMode;
          const bVal = adjBrightnessContrastEnabled ? adj.brightness : 100;
          const cVal = adjBrightnessContrastEnabled ? adj.contrast : 100;
          const sVal = adjHueSatEnabled ? adj.saturate : 100;
          const hVal = adjHueSatEnabled ? adj.hue : 0;
          ctx.filter = `brightness(${bVal}%) contrast(${cVal}%) saturate(${sVal}%) hue-rotate(${hVal}deg) blur(${adj.blur}px) sepia(${adj.sepia}%) grayscale(${adj.grayscale}%)`;
        }
        const z = raw ? 1 : (adj.zoom ?? 100) / 100;
        const ox = raw ? 0 : ((adj.panX ?? 0) / 100) * w * 0.5;
        const oy = raw ? 0 : ((adj.panY ?? 0) / 100) * h * 0.5;
        ctx.translate(w / 2 + ox, h / 2 + oy);
        if (!raw) {
          ctx.rotate((adj.rotate * Math.PI) / 180);
          ctx.scale((adj.flipH ? -1 : 1) * z, (adj.flipV ? -1 : 1) * z);
        }

        if (imageEl) {
          const isRot = !raw && (adj.rotate === 90 || adj.rotate === 270);
          const boxW = isRot ? h : w;
          const boxH = isRot ? w : h;
          const scale = Math.max(boxW / imageEl.width, boxH / imageEl.height);
          const dw = imageEl.width * scale;
          const dh = imageEl.height * scale;
          ctx.drawImage(imageEl, -dw / 2, -dh / 2, dw, dh);
        }
        ctx.restore();
      }

      if (raw) return;

      // 2. Vignette overlay
      if (adj.vignette > 0) {
        const rad = Math.max(w, h) * 0.72;
        const grad = ctx.createRadialGradient(w / 2, h / 2, rad * 0.25, w / 2, h / 2, rad);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${(adj.vignette / 100) * 0.85})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // 3. Paint Layers with real Canvas2D blend modes, per-layer opacity, eraser & flood-fill
      const drawStrokeSet = (
        lctx: CanvasRenderingContext2D,
        points: Array<{ x: number; y: number }>,
        color: string,
        width: number,
        isEraser: boolean,
        sym: SymmetryMode
      ) => {
        if (points.length < 2) return;
        const sets = getSymmetryPointSets(points, sym);
        lctx.save();
        lctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
        lctx.strokeStyle = isEraser ? '#000000' : color;
        lctx.lineWidth = Math.max(1, (width / 800) * w);
        lctx.lineCap = 'round';
        lctx.lineJoin = 'round';
        for (const pts of sets) {
          lctx.beginPath();
          pts.forEach((p, idx) => {
            if (idx === 0) lctx.moveTo(p.x * w, p.y * h);
            else lctx.lineTo(p.x * w, p.y * h);
          });
          lctx.stroke();
        }
        lctx.restore();
      };

      const layerCanvas = document.createElement('canvas');
      layerCanvas.width = w;
      layerCanvas.height = h;
      const lctx = layerCanvas.getContext('2d');

      if (lctx) {
        for (let li = 0; li < paintLayers.length; li++) {
          const layer = paintLayers[li];
          if (!layer.visible || layer.opacity <= 0) continue;
          lctx.clearRect(0, 0, w, h);

          // Render legacy/project strokes on base paint layer
          if (li === 0) {
            for (const st of project.photoStrokes) {
              drawStrokeSet(lctx, st.points, st.color, st.width, false, 'none');
            }
          }

          for (const op of layer.ops) {
            if (op.kind === 'stroke') {
              drawStrokeSet(
                lctx,
                op.points,
                op.color,
                op.width,
                op.tool === 'eraser',
                op.symmetry
              );
            } else if (op.kind === 'fill') {
              floodFillCanvas(lctx, w, h, op.normX * w, op.normY * h, op.color);
            }
          }

          // Live stroke preview on the active paint layer
          if (
            activeStroke &&
            activeStroke.length >= 2 &&
            layer.id === activeLayerId &&
            (paintTool === 'brush' || paintTool === 'eraser')
          ) {
            drawStrokeSet(
              lctx,
              activeStroke,
              brushColor,
              brushWidth,
              paintTool === 'eraser',
              symmetry
            );
          }

          ctx.save();
          ctx.globalAlpha = layer.opacity;
          ctx.globalCompositeOperation = layer.blendMode;
          ctx.drawImage(layerCanvas, 0, 0);
          ctx.restore();
        }
      }

      // 4. Text overlays layer
      if (textLayerMeta.visible && textLayerMeta.opacity > 0) {
        ctx.save();
        ctx.globalAlpha = textLayerMeta.opacity;
        ctx.globalCompositeOperation = textLayerMeta.blendMode;
        for (const ov of project.photoOverlays) {
          ctx.save();
          const px = Math.max(12, (ov.size / 1080) * w);
          ctx.font = `${ov.weight || 700} ${px}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = ov.color;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(0,0,0,0.6)';
          ctx.shadowBlur = Math.max(4, px * 0.16);
          const cx = (ov.x / 100) * w;
          const cy = (ov.y / 100) * h;
          if (editingOverlayId !== ov.id || isExport) {
            ctx.fillText(ov.text, cx, cy);
          }
          if (!isExport && ov.id === selectedOverlayId && editingOverlayId !== ov.id) {
            const metrics = ctx.measureText(ov.text || 'Texto');
            const padX = Math.max(8, px * 0.28);
            const padY = Math.max(6, px * 0.22);
            const bw = Math.max(36, metrics.width) + padX * 2;
            const bh = px + padY * 2;
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#60A5FA';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([5, 3]);
            ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
            ctx.setLineDash([]);
            ctx.fillStyle = '#FFFFFF';
            for (const [hx, hy] of [
              [cx - bw / 2, cy - bh / 2],
              [cx + bw / 2, cy - bh / 2],
              [cx - bw / 2, cy + bh / 2],
              [cx + bw / 2, cy + bh / 2],
            ]) {
              ctx.fillRect(hx - 3, hy - 3, 6, 6);
            }
          }
          ctx.restore();
        }
        ctx.restore();
      }

      // 5. Symmetry mirror guide overlay (editor preview only)
      if (!isExport && mode === 'brush' && symmetry !== 'none') {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([6, 4]);
        if (symmetry === 'h' || symmetry === 'both') {
          ctx.beginPath();
          ctx.moveTo(w / 2, 0);
          ctx.lineTo(w / 2, h);
          ctx.stroke();
        }
        if (symmetry === 'v' || symmetry === 'both') {
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    },
    [
      activeLayerId,
      activeStroke,
      adj,
      adjBrightnessContrastEnabled,
      adjHueSatEnabled,
      brushColor,
      brushWidth,
      editingOverlayId,
      imageEl,
      mode,
      paintLayers,
      paintTool,
      photoLayerMeta,
      project.bgColor,
      project.photoOverlays,
      project.photoStrokes,
      selectedOverlayId,
      symmetry,
      textLayerMeta,
    ]
  );

  // Live preview render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const maxPreview = 720;
    const ratio = Math.min(maxPreview / project.width, maxPreview / project.height, 1);
    const pw = Math.max(240, Math.round(project.width * ratio));
    const ph = Math.max(240, Math.round(project.height * ratio));
    drawCanvas(canvas, pw, ph, { raw: compareOriginal });
  }, [compareOriginal, drawCanvas, project.width, project.height]);

  const handleUploadPhoto = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const blobId = `photo_${project.id}`;
    await saveBlob(blobId, file);
    onUpdate({ photoBlobId: blobId, photoPreviewUrl: undefined });
    onNotify('Imagem carregada.');
  };

  const setAdj = useCallback(
    (patch: Partial<StudioPhotoAdjustments>, record = false) => {
      if (record) pushSnapshot();
      onUpdate({ photoAdjust: { ...adj, ...patch } });
    },
    [adj, onUpdate, pushSnapshot]
  );

  const getNormPoint = (clientX: number, clientY: number, el: HTMLCanvasElement) => {
    const rect = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const hitTestOverlay = useCallback(
    (normX: number, normY: number): StudioPhotoOverlay | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      const pxX = normX * w;
      const pxY = normY * h;
      for (let i = project.photoOverlays.length - 1; i >= 0; i--) {
        const ov = project.photoOverlays[i];
        const px = Math.max(12, (ov.size / 1080) * w);
        let tw = Math.max(40, (ov.text.length || 4) * px * 0.56);
        if (ctx) {
          ctx.save();
          ctx.font = `${ov.weight || 700} ${px}px "Plus Jakarta Sans", sans-serif`;
          tw = Math.max(40, ctx.measureText(ov.text || 'Texto').width);
          ctx.restore();
        }
        const halfW = tw / 2 + Math.max(12, px * 0.35);
        const halfH = px / 2 + Math.max(10, px * 0.3);
        const cx = (ov.x / 100) * w;
        const cy = (ov.y / 100) * h;
        if (pxX >= cx - halfW && pxX <= cx + halfW && pxY >= cy - halfH && pxY <= cy + halfH) {
          return ov;
        }
      }
      return null;
    },
    [project.photoOverlays]
  );

  const handleExport = useCallback(
    (format: 'png' | 'jpeg') => {
      const off = document.createElement('canvas');
      drawCanvas(off, project.width, project.height, { isExport: true });
      off.toBlob(
        (blob) => {
          if (blob) {
            triggerBlobDownload(`${project.name || 'photo'}.${format === 'jpeg' ? 'jpg' : 'png'}`, blob);
            onNotify(`Exportado em .${format === 'jpeg' ? 'jpg' : 'png'}`);
          }
        },
        format === 'jpeg' ? 'image/jpeg' : 'image/png',
        0.92
      );
    },
    [drawCanvas, onNotify, project.height, project.name, project.width]
  );

  const addTextOverlay = useCallback(
    (xPct = 50, yPct = 50, text?: string) => {
      pushSnapshot();
      const txt = (text ?? textDraft).trim() || 'Texto';
      const item: StudioPhotoOverlay = {
        id: generateId('ov'),
        text: txt,
        x: Math.round(Math.max(5, Math.min(95, xPct))),
        y: Math.round(Math.max(5, Math.min(95, yPct))),
        size: 72,
        color: textColor,
        weight: 700,
      };
      onUpdate({ photoOverlays: [...project.photoOverlays, item] });
      setSelectedOverlayId(item.id);
      setTextDraft('');
      return item;
    },
    [onUpdate, project.photoOverlays, pushSnapshot, textColor, textDraft]
  );

  const duplicateOverlay = useCallback(
    (ov: StudioPhotoOverlay) => {
      pushSnapshot();
      const copy: StudioPhotoOverlay = {
        ...ov,
        id: generateId('ov'),
        x: Math.min(95, ov.x + 4),
        y: Math.min(95, ov.y + 5),
      };
      onUpdate({ photoOverlays: [...project.photoOverlays, copy] });
      setSelectedOverlayId(copy.id);
    },
    [onUpdate, project.photoOverlays, pushSnapshot]
  );

  const removeOverlay = useCallback(
    (id: string) => {
      pushSnapshot();
      onUpdate({ photoOverlays: project.photoOverlays.filter((x) => x.id !== id) });
      if (selectedOverlayId === id) setSelectedOverlayId(null);
      if (editingOverlayId === id) setEditingOverlayId(null);
    },
    [editingOverlayId, onUpdate, project.photoOverlays, pushSnapshot, selectedOverlayId]
  );

  const addPaintLayer = () => {
    pushSnapshot();
    const next: PhotoPaintLayer = {
      id: generateId('play'),
      name: `Camada ${paintLayers.length + 1}`,
      visible: true,
      opacity: 1,
      blendMode: 'source-over',
      ops: [],
    };
    setPaintLayers((prev) => [...prev, next]);
    setActiveLayerId(next.id);
  };

  const updatePaintLayer = (id: string, patch: Partial<PhotoPaintLayer>) => {
    setPaintLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removePaintLayer = (id: string) => {
    if (paintLayers.length <= 1) return;
    pushSnapshot();
    setPaintLayers((prev) => {
      const filtered = prev.filter((l) => l.id !== id);
      if (activeLayerId === id && filtered[0]) {
        setActiveLayerId(filtered[0].id);
      }
      return filtered;
    });
  };

  // Standard Krita/Photoshop keyboard shortcuts (strictly guarded against inputs/textareas)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      const lower = e.key.toLowerCase();
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpaceDown(true);
        return;
      }
      if (mod && lower === '0') {
        e.preventDefault();
        setViewZoom(1);
        setViewPan({ x: 0, y: 0 });
        return;
      }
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
      if (e.key === '\\') {
        e.preventDefault();
        setCompareOriginal((v) => !v);
        return;
      }
      if (!mod && lower === 'a') {
        setMode('adjust');
      } else if (!mod && lower === 'b') {
        setMode('brush');
        setPaintTool('brush');
      } else if (!mod && lower === 'e') {
        setMode('brush');
        setPaintTool('eraser');
      } else if (!mod && lower === 'g') {
        setMode('brush');
        setPaintTool('bucket');
      } else if (!mod && lower === 'i') {
        setMode('brush');
        setPaintTool('eyedropper');
      } else if (!mod && lower === 't') {
        setMode('text');
      } else if (!mod && lower === 'l') {
        setMode('layers');
      } else if (!mod && lower === 'r') {
        setAdj({ rotate: (adj.rotate + 90) % 360 }, true);
      } else if (!mod && lower === 'h') {
        setAdj({ flipH: !adj.flipH }, true);
      } else if (!mod && lower === 'v') {
        setAdj({ flipV: !adj.flipV }, true);
      } else if (e.key === '[') {
        setBrushWidth((w) => Math.max(2, w - 2));
      } else if (e.key === ']') {
        setBrushWidth((w) => Math.min(48, w + 2));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedOverlayId) {
        e.preventDefault();
        removeOverlay(selectedOverlayId);
      } else if (e.key === 'Enter' && selectedOverlayId && !editingOverlayId) {
        e.preventDefault();
        setEditingOverlayId(selectedOverlayId);
      } else if (e.key === 'Escape') {
        setEditingOverlayId(null);
        setSelectedOverlayId(null);
      } else if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) &&
        selectedOverlayId
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 5 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        onUpdate({
          photoOverlays: project.photoOverlays.map((ov) =>
            ov.id === selectedOverlayId
              ? {
                  ...ov,
                  x: Math.max(5, Math.min(95, ov.x + dx)),
                  y: Math.max(5, Math.min(95, ov.y + dy)),
                }
              : ov
          ),
        });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    adj.flipH,
    adj.flipV,
    adj.rotate,
    editingOverlayId,
    onUpdate,
    project.photoOverlays,
    redo,
    removeOverlay,
    selectedOverlayId,
    setAdj,
    undo,
  ]);

  const totalPaintOps =
    project.photoStrokes.length + paintLayers.reduce((acc, l) => acc + l.ops.length, 0);

  const controlsPanel = (
    <div className="space-y-4 text-xs">
      {/* Mode switcher */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0E1116] border border-[var(--cg-border)]">
        {(
          [
            ['adjust', SlidersHorizontal, 'Ajustes'],
            ['brush', Brush, 'Pintura'],
            ['layers', Layers, 'Camadas'],
            ['text', Type, 'Texto'],
          ] as const
        ).map(([id, Icon, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            title={lbl}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-md text-[10px] font-medium ${
              mode === id
                ? 'bg-[var(--cg-surface)] text-[var(--cg-ink)] border border-[var(--cg-border)]'
                : 'text-[var(--cg-ink-muted)] hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{lbl}</span>
          </button>
        ))}
      </div>

      {mode === 'adjust' && (
        <>
          {/* Quick filter presets */}
          <div className="grid grid-cols-3 gap-1.5">
            {PHOTO_PRESETS.map((pr) => (
              <button
                key={pr.label}
                type="button"
                onClick={() => setAdj(pr.patch, true)}
                className="py-1.5 px-2 text-[11px] rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-[#CBD5E1]"
              >
                {pr.label}
              </button>
            ))}
          </div>

          {/* Transform quick actions */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAdj({ rotate: (adj.rotate + 90) % 360 }, true)}
              title="Girar 90° (R)"
              aria-label="Girar 90 graus"
              className="flex-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] flex justify-center"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAdj({ flipH: !adj.flipH }, true)}
              title="Espelhar horizontal (H)"
              aria-label="Espelhar horizontal"
              className="flex-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] flex justify-center"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAdj({ flipV: !adj.flipV }, true)}
              title="Espelhar vertical (V)"
              aria-label="Espelhar vertical"
              className="flex-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] flex justify-center"
            >
              <FlipVertical2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                pushSnapshot();
                onUpdate({ photoAdjust: { ...DEFAULT_PHOTO_ADJUST, zoom: 100, panX: 0, panY: 0 } });
              }}
              title="Resetar ajustes"
              aria-label="Resetar ajustes"
              className="flex-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:text-[#FCA5A5] flex justify-center"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Crop zoom & pan */}
          <div className="space-y-2 pb-2 border-b border-[var(--cg-border)]">
            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[var(--cg-ink-muted)]">Enquadramento</span>
                <span className="font-mono tabular-nums text-[var(--cg-ink)]">{zoomPct}%</span>
              </div>
              <input
                type="range"
                min={100}
                max={300}
                value={zoomPct}
                onPointerDown={pushSnapshot}
                onChange={(e) => {
                  const nextZ = Number(e.target.value);
                  setAdj(nextZ === 100 ? { zoom: 100, panX: 0, panY: 0 } : { zoom: nextZ });
                }}
                className="w-full accent-[var(--cg-accent)]"
              />
            </label>
            {zoomPct > 100 && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] text-[var(--cg-ink-muted)] font-mono">
                    <span>Pan X</span>
                    <span>{panX}</span>
                  </div>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    value={panX}
                    onPointerDown={pushSnapshot}
                    onChange={(e) => setAdj({ panX: Number(e.target.value) })}
                    className="w-full accent-[var(--cg-accent)]"
                  />
                </label>
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] text-[var(--cg-ink-muted)] font-mono">
                    <span>Pan Y</span>
                    <span>{panY}</span>
                  </div>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    value={panY}
                    onPointerDown={pushSnapshot}
                    onChange={(e) => setAdj({ panY: Number(e.target.value) })}
                    className="w-full accent-[var(--cg-accent)]"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Sliders */}
          <div className="space-y-2.5">
            {(
              [
                ['Brilho', 'brightness', 40, 180],
                ['Contraste', 'contrast', 40, 180],
                ['Saturação', 'saturate', 0, 200],
                ['Matiz', 'hue', -180, 180],
                ['Desfoque', 'blur', 0, 12],
                ['Sépia', 'sepia', 0, 100],
                ['P&B', 'grayscale', 0, 100],
                ['Vinheta', 'vignette', 0, 100],
              ] as const
            ).map(([label, key, min, max]) => (
              <label key={key} className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[var(--cg-ink-muted)]">{label}</span>
                  <span className="font-mono tabular-nums text-[var(--cg-ink)]">{adj[key]}</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={adj[key]}
                  onPointerDown={pushSnapshot}
                  onChange={(e) => setAdj({ [key]: Number(e.target.value) })}
                  className="w-full accent-[var(--cg-accent)]"
                />
              </label>
            ))}
          </div>
        </>
      )}

      {mode === 'brush' && (
        <div className="space-y-3.5">
          {/* Paint Tool Selector (B, E, G, I) */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0E1116] border border-[var(--cg-border)]">
            {(
              [
                ['brush', Brush, 'Pincel (B)'],
                ['eraser', Eraser, 'Borracha (E)'],
                ['bucket', PaintBucket, 'Balde (G)'],
                ['eyedropper', Pipette, 'Conta-gotas (I)'],
              ] as const
            ).map(([id, Icon, title]) => (
              <button
                key={id}
                type="button"
                title={title}
                aria-label={title}
                onClick={() => setPaintTool(id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-md transition-colors ${
                  paintTool === id
                    ? 'bg-[var(--cg-accent)] text-white'
                    : 'text-[var(--cg-ink-muted)] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="text-[9px] mt-0.5 font-mono">
                  {id === 'brush' ? 'B' : id === 'eraser' ? 'E' : id === 'bucket' ? 'G' : 'I'}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[var(--cg-ink-muted)]">Cor ativa</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-[var(--cg-ink-muted)] uppercase">
                {brushColor}
              </span>
              <input
                type="color"
                value={brushColor}
                onChange={(e) => setBrushColor(e.target.value)}
                className="w-8 h-6 bg-transparent border-0 cursor-pointer"
              />
            </div>
          </div>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[var(--cg-ink-muted)]">Espessura ([ / ])</span>
              <span className="font-mono">{brushWidth}px</span>
            </div>
            <input
              type="range"
              min={2}
              max={48}
              value={brushWidth}
              onChange={(e) => setBrushWidth(Number(e.target.value))}
              className="w-full accent-[var(--cg-accent)]"
            />
          </label>

          {/* Brush Stroke Stabilizer (Lazy Mouse 0-90%) */}
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[var(--cg-ink-muted)]">Estabilizador (Lazy Mouse)</span>
              <span className="font-mono">{stabilizer}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={stabilizer}
              onChange={(e) => setStabilizer(Number(e.target.value))}
              className="w-full accent-[var(--cg-accent)]"
            />
          </label>

          {/* Real-time Symmetry Mirror Toggle */}
          <div className="space-y-1.5">
            <div className="text-[11px] text-[var(--cg-ink-muted)]">Simetria em tempo real</div>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  ['none', 'Off'],
                  ['h', 'Horiz.'],
                  ['v', 'Vert.'],
                  ['both', '4×'],
                ] as const
              ).map(([symId, lbl]) => (
                <button
                  key={symId}
                  type="button"
                  onClick={() => setSymmetry(symId)}
                  className={`py-1 rounded-md border text-[10px] font-medium transition-colors ${
                    symmetry === symId
                      ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                      : 'border-[var(--cg-border)] bg-[#0E1116] text-[var(--cg-ink-muted)] hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-1.5 pt-1">
            <button
              type="button"
              disabled={history.length === 0 && project.photoStrokes.length === 0}
              onClick={() => {
                if (history.length > 0) undo();
                else if (project.photoStrokes.length > 0) {
                  onUpdate({ photoStrokes: project.photoStrokes.slice(0, -1) });
                }
              }}
              className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Desfazer</span>
            </button>
            <button
              type="button"
              disabled={totalPaintOps === 0}
              onClick={() => {
                pushSnapshot();
                onUpdate({ photoStrokes: [] });
                setPaintLayers((prev) => prev.map((l) => ({ ...l, ops: [] })));
              }}
              className="py-1.5 px-2.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:text-[#FCA5A5] disabled:opacity-40"
              aria-label="Limpar traços"
              title="Limpar pintura de todas as camadas"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {mode === 'layers' && (
        <div className="space-y-3">
          {/* Non-Destructive Adjustment Layers */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
              Camadas de Ajuste (Não-Destrutivas)
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0E1116] border border-[var(--cg-border)]">
                <button
                  type="button"
                  onClick={() => setMode('adjust')}
                  className="flex items-center gap-1.5 min-w-0 text-left hover:text-[var(--cg-accent-text)]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
                  <span className="truncate text-[11px] font-medium">Brilho / Contraste</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdjBrightnessContrastEnabled((v) => !v)}
                  title={adjBrightnessContrastEnabled ? 'Desativar ajuste' : 'Ativar ajuste'}
                  className={`p-1 rounded ${
                    adjBrightnessContrastEnabled ? 'text-[var(--cg-accent-text)]' : 'text-white/30'
                  }`}
                >
                  {adjBrightnessContrastEnabled ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0E1116] border border-[var(--cg-border)]">
                <button
                  type="button"
                  onClick={() => setMode('adjust')}
                  className="flex items-center gap-1.5 min-w-0 text-left hover:text-[var(--cg-accent-text)]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#C084FC] shrink-0" />
                  <span className="truncate text-[11px] font-medium">Matiz / Saturação</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdjHueSatEnabled((v) => !v)}
                  title={adjHueSatEnabled ? 'Desativar ajuste' : 'Ativar ajuste'}
                  className={`p-1 rounded ${
                    adjHueSatEnabled ? 'text-[var(--cg-accent-text)]' : 'text-white/30'
                  }`}
                >
                  {adjHueSatEnabled ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Paint Layers Stack */}
          <div className="space-y-1.5 pt-2 border-t border-[var(--cg-border)]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                Pilha de Camadas
              </span>
              <button
                type="button"
                onClick={addPaintLayer}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--cg-accent)] text-white text-[10px] font-medium"
              >
                <Plus className="w-3 h-3" /> Nova
              </button>
            </div>

            {/* Text Layer Card */}
            <div className="p-2 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-white/90 truncate">
                  Textos ({project.photoOverlays.length})
                </span>
                <button
                  type="button"
                  onClick={() => setTextLayerMeta((m) => ({ ...m, visible: !m.visible }))}
                  className={textLayerMeta.visible ? 'text-[var(--cg-accent-text)]' : 'text-white/30'}
                  aria-label="Visibilidade da camada de texto"
                >
                  {textLayerMeta.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={textLayerMeta.blendMode}
                  onChange={(e) =>
                    setTextLayerMeta((m) => ({ ...m, blendMode: e.target.value as PhotoBlendMode }))
                  }
                  aria-label="Modo de mesclagem textos"
                  className="px-1.5 py-0.5 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[10px]"
                >
                  {BLEND_MODES.map((bm) => (
                    <option key={bm.id} value={bm.id}>
                      {bm.label}
                    </option>
                  ))}
                </select>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(textLayerMeta.opacity * 100)}
                  onChange={(e) =>
                    setTextLayerMeta((m) => ({ ...m, opacity: Number(e.target.value) / 100 }))
                  }
                  className="flex-1 accent-[var(--cg-accent)]"
                />
                <span className="w-7 text-right font-mono text-[10px] text-[var(--cg-ink-muted)]">
                  {Math.round(textLayerMeta.opacity * 100)}%
                </span>
              </div>
            </div>

            {/* Editable Paint Layers (top-down order) */}
            {[...paintLayers].reverse().map((layer) => {
              const isActive = layer.id === activeLayerId;
              return (
                <div
                  key={layer.id}
                  onClick={() => setActiveLayerId(layer.id)}
                  className={`p-2 rounded-lg border space-y-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]'
                      : 'bg-[#0E1116] border-[var(--cg-border)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <input
                      type="text"
                      value={layer.name}
                      onChange={(e) => updatePaintLayer(layer.id, { name: e.target.value })}
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 min-w-0 bg-transparent text-[11px] font-medium text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updatePaintLayer(layer.id, { visible: !layer.visible });
                      }}
                      className={layer.visible ? 'text-[var(--cg-accent-text)]' : 'text-white/30'}
                      aria-label="Alternar visibilidade da camada"
                    >
                      {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    {paintLayers.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removePaintLayer(layer.id);
                        }}
                        className="text-white/40 hover:text-[#FCA5A5]"
                        aria-label="Excluir camada"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={layer.blendMode}
                      onChange={(e) =>
                        updatePaintLayer(layer.id, {
                          blendMode: e.target.value as PhotoBlendMode,
                        })
                      }
                      aria-label="Modo de mesclagem"
                      className="px-1.5 py-0.5 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[10px]"
                    >
                      {BLEND_MODES.map((bm) => (
                        <option key={bm.id} value={bm.id}>
                          {bm.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(layer.opacity * 100)}
                      onChange={(e) =>
                        updatePaintLayer(layer.id, { opacity: Number(e.target.value) / 100 })
                      }
                      className="flex-1 accent-[var(--cg-accent)]"
                    />
                    <span className="w-7 text-right font-mono text-[10px] text-[var(--cg-ink-muted)]">
                      {Math.round(layer.opacity * 100)}%
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Photo Base Layer Card */}
            <div className="p-2 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-white/90 truncate">Foto Base</span>
                <button
                  type="button"
                  onClick={() => setPhotoLayerMeta((m) => ({ ...m, visible: !m.visible }))}
                  className={photoLayerMeta.visible ? 'text-[var(--cg-accent-text)]' : 'text-white/30'}
                  aria-label="Visibilidade da foto base"
                >
                  {photoLayerMeta.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={photoLayerMeta.blendMode}
                  onChange={(e) =>
                    setPhotoLayerMeta((m) => ({ ...m, blendMode: e.target.value as PhotoBlendMode }))
                  }
                  aria-label="Modo de mesclagem foto"
                  className="px-1.5 py-0.5 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[10px]"
                >
                  {BLEND_MODES.map((bm) => (
                    <option key={bm.id} value={bm.id}>
                      {bm.label}
                    </option>
                  ))}
                </select>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(photoLayerMeta.opacity * 100)}
                  onChange={(e) =>
                    setPhotoLayerMeta((m) => ({ ...m, opacity: Number(e.target.value) / 100 }))
                  }
                  className="flex-1 accent-[var(--cg-accent)]"
                />
                <span className="w-7 text-right font-mono text-[10px] text-[var(--cg-ink-muted)]">
                  {Math.round(photoLayerMeta.opacity * 100)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === 'text' && (
        <div className="space-y-2.5">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              placeholder="Adicionar texto"
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)]"
            />
            <input
              type="color"
              value={textColor}
              onChange={(e) => setTextColor(e.target.value)}
              className="w-8 h-8 bg-transparent border-0 cursor-pointer"
            />
          </div>
          <button
            type="button"
            onClick={() => addTextOverlay()}
            className="w-full py-1.5 rounded-lg bg-[var(--cg-accent)] text-white font-medium"
          >
            Inserir
          </button>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {project.photoOverlays.map((ov) => (
              <div
                key={ov.id}
                onClick={() => setSelectedOverlayId(ov.id)}
                className={`p-2 rounded-lg bg-[#0E1116] border space-y-1.5 cursor-pointer ${
                  selectedOverlayId === ov.id
                    ? 'border-[var(--cg-accent)]'
                    : 'border-[var(--cg-border)]'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={ov.text}
                    onChange={(e) =>
                      onUpdate({
                        photoOverlays: project.photoOverlays.map((x) =>
                          x.id === ov.id ? { ...x, text: e.target.value } : x
                        ),
                      })
                    }
                    className="flex-1 bg-transparent text-xs focus:outline-none min-w-0"
                  />
                  <input
                    type="color"
                    value={ov.color}
                    onChange={(e) =>
                      onUpdate({
                        photoOverlays: project.photoOverlays.map((x) =>
                          x.id === ov.id ? { ...x, color: e.target.value } : x
                        ),
                      })
                    }
                    aria-label="Cor do texto"
                    className="w-5 h-5 bg-transparent border-0 cursor-pointer shrink-0"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeOverlay(ov.id);
                    }}
                    aria-label="Remover texto"
                    className="text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={ov.x}
                    title="Posição X"
                    onChange={(e) =>
                      onUpdate({
                        photoOverlays: project.photoOverlays.map((x) =>
                          x.id === ov.id ? { ...x, x: Number(e.target.value) } : x
                        ),
                      })
                    }
                    className="accent-[var(--cg-accent)]"
                  />
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={ov.y}
                    title="Posição Y"
                    onChange={(e) =>
                      onUpdate({
                        photoOverlays: project.photoOverlays.map((x) =>
                          x.id === ov.id ? { ...x, y: Number(e.target.value) } : x
                        ),
                      })
                    }
                    className="accent-[var(--cg-accent)]"
                  />
                  <input
                    type="range"
                    min={20}
                    max={180}
                    value={ov.size}
                    title="Tamanho"
                    onChange={(e) =>
                      onUpdate({
                        photoOverlays: project.photoOverlays.map((x) =>
                          x.id === ov.id ? { ...x, size: Number(e.target.value) } : x
                        ),
                      })
                    }
                    className="accent-[var(--cg-accent)]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Background + Export */}
      <div className="pt-3 border-t border-[var(--cg-border)] space-y-2">
        <label className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
          <span>Cor de fundo</span>
          <input
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(project.bgColor) ? project.bgColor : '#FFFFFF'}
            onChange={(e) => onUpdate({ bgColor: e.target.value })}
            className="w-7 h-5 bg-transparent border-0 cursor-pointer"
          />
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => handleExport('png')}
            className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PNG</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('jpeg')}
            className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>JPG</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden relative">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUploadPhoto(f);
          e.target.value = '';
        }}
      />

      {/* Center Canvas Stage */}
      <div
        ref={stageHostRef}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey || !imageEl) {
            e.preventDefault();
            const host = stageHostRef.current;
            if (!host) return;
            const rect = host.getBoundingClientRect();
            const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
            const nextZoom = Math.max(0.25, Math.min(5, Number((viewZoom * factor).toFixed(3))));
            if (nextZoom === viewZoom) return;
            const nextPan = computePointerZoomPan({
              offsetFromCenterX: e.clientX - (rect.left + rect.width / 2),
              offsetFromCenterY: e.clientY - (rect.top + rect.height / 2),
              currentZoom: viewZoom,
              nextZoom,
              currentPan: viewPan,
            });
            setViewZoom(nextZoom);
            setViewPan({ x: Math.round(nextPan.x), y: Math.round(nextPan.y) });
          }
        }}
        className="flex-1 flex flex-col items-center justify-center overflow-hidden bg-[#090C10] relative select-none"
      >
        {/* Floating Left Paint Quick-Tool Dock */}
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1 p-1 rounded-xl bg-[#161B22]/92 border border-[var(--cg-border)] shadow-lg">
          {(
            [
              ['brush', Brush, 'Pincel (B)'],
              ['eraser', Eraser, 'Borracha (E)'],
              ['bucket', PaintBucket, 'Balde (G)'],
              ['eyedropper', Pipette, 'Conta-gotas (I)'],
            ] as const
          ).map(([id, Icon, label]) => {
            const active = mode === 'brush' && paintTool === id;
            return (
              <button
                key={id}
                type="button"
                title={label}
                aria-label={label}
                onClick={() => {
                  setMode('brush');
                  setPaintTool(id);
                }}
                className={`p-1.5 rounded-lg transition-colors ${
                  active
                    ? 'bg-[var(--cg-accent)] text-white'
                    : 'text-[#CBD5E1] hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        <div
          style={{
            width: `${artFit.width}px`,
            height: `${artFit.height}px`,
            transform: `translate(${viewPan.x}px, ${viewPan.y}px) scale(${viewZoom})`,
            transformOrigin: 'center center',
            border: '1.5px solid rgba(255, 255, 255, 0.34)',
            boxShadow: '0 22px 60px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(15, 23, 42, 0.9)',
            ...(!project.bgColor || project.bgColor === 'transparent' || project.bgColor === 'none'
              ? {
                  backgroundColor: '#E2E8F0',
                  backgroundImage:
                    'linear-gradient(45deg, #CBD5E1 25%, transparent 25%), linear-gradient(-45deg, #CBD5E1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #CBD5E1 75%), linear-gradient(-45deg, transparent 75%, #CBD5E1 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }
              : { backgroundColor: project.bgColor }),
          }}
          className="relative shrink-0 rounded-md overflow-hidden flex items-center justify-center"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              if (e.button === 2) return;
              if (spaceDown || e.button === 1) {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = {
                  kind: 'viewpan',
                  startX: e.clientX,
                  startY: e.clientY,
                  origPan: { ...viewPan },
                };
                return;
              }
              const norm = getNormPoint(e.clientX, e.clientY, e.currentTarget);

              if (mode === 'brush') {
                if (paintTool === 'eyedropper') {
                  const ctx = e.currentTarget.getContext('2d');
                  if (ctx) {
                    const px = Math.max(0, Math.min(e.currentTarget.width - 1, Math.floor(norm.x * e.currentTarget.width)));
                    const py = Math.max(0, Math.min(e.currentTarget.height - 1, Math.floor(norm.y * e.currentTarget.height)));
                    const data = ctx.getImageData(px, py, 1, 1).data;
                    const hex = rgbToHex(data[0], data[1], data[2]);
                    setBrushColor(hex);
                    onNotify(`Cor capturada: ${hex.toUpperCase()}`);
                  }
                  return;
                }

                if (paintTool === 'bucket') {
                  pushSnapshot();
                  const fillOp: PaintLayerOp = {
                    kind: 'fill',
                    id: generateId('fill'),
                    color: brushColor,
                    normX: norm.x,
                    normY: norm.y,
                  };
                  setPaintLayers((prev) =>
                    prev.map((l) =>
                      l.id === activeLayerId ? { ...l, ops: [...l.ops, fillOp] } : l
                    )
                  );
                  return;
                }

                e.currentTarget.setPointerCapture(e.pointerId);
                pushSnapshot();
                setActiveStroke([norm]);
                return;
              }

              const hit = hitTestOverlay(norm.x, norm.y);
              if (hit) {
                e.currentTarget.setPointerCapture(e.pointerId);
                setSelectedOverlayId(hit.id);
                setEditingOverlayId(null);
                pushSnapshot();
                dragRef.current = {
                  kind: 'overlay',
                  id: hit.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: hit.x,
                  origY: hit.y,
                };
                return;
              }
              setSelectedOverlayId(null);
              setEditingOverlayId(null);
              if (mode === 'adjust' && zoomPct > 100 && imageEl) {
                e.currentTarget.setPointerCapture(e.pointerId);
                pushSnapshot();
                dragRef.current = {
                  kind: 'pan',
                  startX: e.clientX,
                  startY: e.clientY,
                  origPanX: panX,
                  origPanY: panY,
                };
              }
            }}
            onPointerMove={(e) => {
              if (mode === 'brush' && activeStroke) {
                const rawPt = getNormPoint(e.clientX, e.clientY, e.currentTarget);
                const alpha = Math.max(0, Math.min(0.9, stabilizer / 100));
                setActiveStroke((prev) => {
                  if (!prev || prev.length === 0) return [rawPt];
                  const last = prev[prev.length - 1];
                  const nextPt =
                    alpha > 0
                      ? {
                          x: last.x * alpha + rawPt.x * (1 - alpha),
                          y: last.y * alpha + rawPt.y * (1 - alpha),
                        }
                      : rawPt;
                  return [...prev, nextPt];
                });
                return;
              }
              const drag = dragRef.current;
              if (!drag) return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (drag.kind === 'viewpan') {
                setViewPan({
                  x: drag.origPan.x + (e.clientX - drag.startX),
                  y: drag.origPan.y + (e.clientY - drag.startY),
                });
              } else if (drag.kind === 'overlay') {
                const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
                const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;
                onUpdate({
                  photoOverlays: project.photoOverlays.map((ov) =>
                    ov.id === drag.id
                      ? {
                          ...ov,
                          x: Math.round(Math.max(5, Math.min(95, drag.origX + dxPct))),
                          y: Math.round(Math.max(5, Math.min(95, drag.origY + dyPct))),
                        }
                      : ov
                  ),
                });
              } else if (drag.kind === 'pan') {
                const dx = ((e.clientX - drag.startX) / rect.width) * 200;
                const dy = ((e.clientY - drag.startY) / rect.height) * 200;
                setAdj({
                  panX: Math.round(Math.max(-100, Math.min(100, drag.origPanX + dx))),
                  panY: Math.round(Math.max(-100, Math.min(100, drag.origPanY + dy))),
                });
              }
            }}
            onPointerUp={() => {
              if (mode === 'brush' && activeStroke) {
                if (activeStroke.length > 1 && (paintTool === 'brush' || paintTool === 'eraser')) {
                  const strokeOp: PaintLayerOp = {
                    kind: 'stroke',
                    id: generateId('stk'),
                    tool: paintTool,
                    color: brushColor,
                    width: brushWidth,
                    points: activeStroke,
                    symmetry,
                  };
                  setPaintLayers((prev) =>
                    prev.map((l) =>
                      l.id === activeLayerId ? { ...l, ops: [...l.ops, strokeOp] } : l
                    )
                  );
                }
                setActiveStroke(null);
              }
              dragRef.current = null;
            }}
            onDoubleClick={(e) => {
              if (mode === 'brush') return;
              const norm = getNormPoint(e.clientX, e.clientY, e.currentTarget);
              const hit = hitTestOverlay(norm.x, norm.y);
              if (hit) {
                setSelectedOverlayId(hit.id);
                setEditingOverlayId(hit.id);
              } else if (mode === 'text') {
                const created = addTextOverlay(norm.x * 100, norm.y * 100, 'Texto');
                setEditingOverlayId(created.id);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const norm = getNormPoint(e.clientX, e.clientY, e.currentTarget);
              const hit = hitTestOverlay(norm.x, norm.y);
              if (hit) {
                setSelectedOverlayId(hit.id);
                openMenu(
                  e,
                  [
                    {
                      id: 'edit',
                      label: 'Editar texto',
                      icon: <Pencil className="w-3.5 h-3.5" />,
                      shortcut: 'Enter',
                      onSelect: () => setEditingOverlayId(hit.id),
                    },
                    {
                      id: 'dup',
                      label: 'Duplicar',
                      icon: <Copy className="w-3.5 h-3.5" />,
                      onSelect: () => duplicateOverlay(hit),
                    },
                    {
                      id: 'center',
                      label: 'Centralizar',
                      icon: <AlignCenter className="w-3.5 h-3.5" />,
                      onSelect: () => {
                        pushSnapshot();
                        onUpdate({
                          photoOverlays: project.photoOverlays.map((ov) =>
                            ov.id === hit.id ? { ...ov, x: 50, y: 50 } : ov
                          ),
                        });
                      },
                    },
                    { type: 'divider', id: 'd_ov' },
                    {
                      id: 'del',
                      label: 'Excluir texto',
                      icon: <Trash2 className="w-3.5 h-3.5" />,
                      danger: true,
                      shortcut: 'Del',
                      onSelect: () => removeOverlay(hit.id),
                    },
                  ],
                  hit.text.slice(0, 22) || 'Texto'
                );
                return;
              }
              openMenu(
                e,
                [
                  {
                    id: 'add_txt',
                    label: 'Adicionar texto aqui',
                    icon: <Type className="w-3.5 h-3.5" />,
                    onSelect: () => {
                      setMode('text');
                      const created = addTextOverlay(norm.x * 100, norm.y * 100, 'Texto');
                      setEditingOverlayId(created.id);
                    },
                  },
                  {
                    id: 'img',
                    label: 'Trocar imagem',
                    icon: <ImagePlus className="w-3.5 h-3.5" />,
                    onSelect: () => fileRef.current?.click(),
                  },
                  { type: 'divider', id: 'd1' },
                  {
                    id: 'rot',
                    label: 'Girar 90°',
                    icon: <RotateCw className="w-3.5 h-3.5" />,
                    shortcut: 'R',
                    onSelect: () => setAdj({ rotate: (adj.rotate + 90) % 360 }, true),
                  },
                  {
                    id: 'fh',
                    label: 'Espelhar horizontal',
                    icon: <FlipHorizontal2 className="w-3.5 h-3.5" />,
                    shortcut: 'H',
                    onSelect: () => setAdj({ flipH: !adj.flipH }, true),
                  },
                  {
                    id: 'fv',
                    label: 'Espelhar vertical',
                    icon: <FlipVertical2 className="w-3.5 h-3.5" />,
                    shortcut: 'V',
                    onSelect: () => setAdj({ flipV: !adj.flipV }, true),
                  },
                  {
                    id: 'undo_ctx',
                    label: 'Desfazer',
                    icon: <Undo2 className="w-3.5 h-3.5" />,
                    shortcut: 'Ctrl+Z',
                    disabled: history.length === 0,
                    onSelect: () => undo(),
                  },
                  {
                    id: 'clr_layer',
                    label: 'Limpar Camada',
                    icon: <Eraser className="w-3.5 h-3.5" />,
                    onSelect: () => clearActivePaintLayer(),
                  },
                  ...(totalPaintOps > 0
                    ? [
                        {
                          id: 'clr_stk',
                          label: 'Limpar toda a pintura',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          onSelect: () => {
                            pushSnapshot();
                            onUpdate({ photoStrokes: [] });
                            setPaintLayers((prev) => prev.map((l) => ({ ...l, ops: [] })));
                          },
                        },
                      ]
                    : []),
                  {
                    id: 'rst',
                    label: 'Resetar ajustes',
                    icon: <RotateCcw className="w-3.5 h-3.5" />,
                    onSelect: () => {
                      pushSnapshot();
                      onUpdate({
                        photoAdjust: { ...DEFAULT_PHOTO_ADJUST, zoom: 100, panX: 0, panY: 0 },
                      });
                    },
                  },
                  { type: 'divider', id: 'd2' },
                  {
                    id: 'png',
                    label: 'Baixar PNG',
                    icon: <Download className="w-3.5 h-3.5" />,
                    onSelect: () => handleExport('png'),
                  },
                  {
                    id: 'jpg',
                    label: 'Baixar JPG',
                    icon: <Download className="w-3.5 h-3.5" />,
                    onSelect: () => handleExport('jpeg'),
                  },
                ],
                'PhotoCraft'
              );
            }}
            onWheel={(e) => {
              if (!e.ctrlKey && !e.metaKey && imageEl) {
                handleCanvasWheel(e);
              }
            }}
            style={{ width: '100%', height: '100%' }}
            className={`block touch-none ${
              spaceDown
                ? 'cursor-grab active:cursor-grabbing'
                : mode === 'brush'
                ? 'cursor-crosshair'
                : zoomPct > 100
                ? 'cursor-grab active:cursor-grabbing'
                : 'cursor-default'
            }`}
          />

          {/* Inline floating text overlay editor */}
          {editingOverlayId &&
            (() => {
              const ov = project.photoOverlays.find((x) => x.id === editingOverlayId);
              if (!ov) return null;
              return (
                <input
                  autoFocus
                  type="text"
                  value={ov.text}
                  onChange={(e) =>
                    onUpdate({
                      photoOverlays: project.photoOverlays.map((x) =>
                        x.id === ov.id ? { ...x, text: e.target.value } : x
                      ),
                    })
                  }
                  onBlur={() => setEditingOverlayId(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'Escape') setEditingOverlayId(null);
                  }}
                  style={{
                    left: `${ov.x}%`,
                    top: `${ov.y}%`,
                    color: ov.color,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 text-center font-bold bg-black/65 border border-[#60A5FA] rounded-md text-base min-w-[120px] focus:outline-none shadow-lg"
                />
              );
            })()}

          {compareOriginal && imageEl && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-mono tracking-wider text-white">
              ORIGINAL
            </div>
          )}

          {!imageEl && totalPaintOps === 0 && project.photoOverlays.length === 0 && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#CBD5E1] hover:text-white bg-black/15 rounded-md transition-colors"
            >
              <ImagePlus className="w-7 h-7 text-[var(--cg-accent-text)]" />
              <span className="text-xs font-medium">Enviar foto</span>
            </button>
          )}
        </div>

        {/* Bottom Artboard Viewport Zoom & Fit Bar */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2 py-1 rounded-xl bg-[var(--cg-surface)]/95 border border-[var(--cg-border)] shadow-xl text-[11px] font-mono text-[var(--cg-ink-muted)]">
          <button
            type="button"
            onClick={() => setViewZoom((z) => Math.max(0.25, +(z / 1.15).toFixed(2)))}
            title="Diminuir zoom"
            aria-label="Diminuir zoom"
            className="p-1 rounded hover:text-white hover:bg-white/[0.06]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="px-1.5 tabular-nums text-[var(--cg-ink)]">
            {Math.round(artFit.scale * viewZoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setViewZoom((z) => Math.min(5, +(z * 1.15).toFixed(2)))}
            title="Aumentar zoom"
            aria-label="Aumentar zoom"
            className="p-1 rounded hover:text-white hover:bg-white/[0.06]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setViewZoom(1);
              setViewPan({ x: 0, y: 0 });
            }}
            title="Ajustar à tela (Ctrl+0)"
            aria-label="Ajustar à tela"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-[10px] font-sans text-[var(--cg-ink)]"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Ajustar</span>
          </button>
          <span className="hidden sm:inline text-[10px] opacity-65 px-1">
            {project.width}×{project.height}
          </span>
        </div>

        {/* Floating quick actions */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <div className="relative hidden sm:flex items-center gap-1 bg-[#161B22]/90 border border-[var(--cg-border)] rounded-lg p-0.5">
            <button
              type="button"
              disabled={history.length === 0}
              onClick={undo}
              title="Desfazer (Ctrl+Z)"
              aria-label="Desfazer"
              className="p-1.5 rounded-md text-[#EDF2F7] hover:bg-white/10 disabled:opacity-35"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={future.length === 0}
              onClick={redo}
              title="Refazer (Ctrl+Y / Ctrl+Shift+Z)"
              aria-label="Refazer"
              className="p-1.5 rounded-md text-[#EDF2F7] hover:bg-white/10 disabled:opacity-35"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              title="Histórico visual de ações"
              className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[10px] font-mono tabular-nums transition-colors ${
                historyOpen
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[#CBD5E1] hover:bg-white/10'
              }`}
            >
              <History className="w-3 h-3" />
              <span>
                {history.length + 1}/{history.length + future.length + 1}
              </span>
            </button>
            {historyOpen && (
              <div className="absolute right-0 top-full mt-1.5 z-40 w-48 max-h-60 overflow-y-auto rounded-xl border border-[var(--cg-border)] bg-[#0F172A]/95 backdrop-blur-md shadow-2xl p-1.5 space-y-0.5">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8] flex items-center justify-between">
                  <span>Histórico</span>
                  <span className="font-mono">
                    {history.length + 1}/{history.length + future.length + 1}
                  </span>
                </div>
                {Array.from({ length: history.length + future.length + 1 }).map((_, idx) => {
                  const isCurrent = idx === history.length;
                  const isFuture = idx > history.length;
                  const label =
                    idx === 0
                      ? 'Estado inicial'
                      : isCurrent
                      ? `Passo ${idx} (atual)`
                      : `Ação #${idx}`;
                  return (
                    <button
                      key={`ph-${idx}`}
                      type="button"
                      onClick={() => jumpHistoryStep(idx)}
                      className={`w-full text-left px-2 py-1 rounded-lg text-[11px] flex items-center gap-1.5 transition-colors ${
                        isCurrent
                          ? 'bg-[var(--cg-accent)]/25 text-white font-medium'
                          : isFuture
                          ? 'text-[#64748B] hover:bg-white/5'
                          : 'text-[#CBD5E1] hover:bg-white/10'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isCurrent
                            ? 'bg-[var(--cg-accent)]'
                            : isFuture
                            ? 'bg-[#334155]'
                            : 'bg-[#94A3B8]'
                        }`}
                      />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          {imageEl && (
            <button
              type="button"
              onClick={() => setCompareOriginal((v) => !v)}
              title="Comparar original (\)"
              aria-label="Comparar antes e depois"
              className={`p-2 rounded-lg border ${
                compareOriginal
                  ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                  : 'bg-[#161B22]/90 border-[var(--cg-border)] text-[#EDF2F7] hover:border-[var(--cg-accent)]'
              }`}
            >
              <Eye className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="Trocar imagem"
            aria-label="Enviar imagem"
            className="p-2 rounded-lg bg-[#161B22]/90 border border-[var(--cg-border)] text-[#EDF2F7] hover:border-[var(--cg-accent)]"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMediaOpen(true)}
            title="Importar via Pinterest / URL"
            aria-label="Importar via Pinterest / URL"
            className="p-2 rounded-lg bg-[#161B22]/90 border border-[var(--cg-border)] text-[#EDF2F7] hover:border-[var(--cg-accent)]"
          >
            <Cloud className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            title="Ajustes"
            aria-label="Abrir ajustes"
            className="md:hidden p-2 rounded-lg bg-[var(--cg-accent)] text-white shadow-lg"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Desktop Right Inspector */}
      <CollapsibleInspectorPanel title="Ajustes & Camadas" side="right" widthClass="w-72" storageKey="odira_panel_photo"><div className="p-3.5">
        {controlsPanel}
      </div></CollapsibleInspectorPanel>

      {/* Mobile Slide-Up Sheet */}
      {drawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/50 flex items-end"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="w-full max-h-[72vh] overflow-y-auto bg-[var(--cg-surface)] border-t border-[var(--cg-border)] rounded-t-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">PhotoCraft</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar"
                className="p-1 text-[var(--cg-ink-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {controlsPanel}
          </div>
        </div>
      )}
      <MediaImportModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        title="PhotoCraft — Pinterest / URL / Arquivo"
        onImport={async (items) => {
          const first = items[0];
          if (!first) return;
          if (first.blob) {
            const blobId = `photo_${project.id}`;
            await saveBlob(blobId, first.blob, { name: first.name, type: first.mimeType });
            onUpdate({ photoBlobId: blobId, photoPreviewUrl: undefined });
          } else {
            onUpdate({ photoBlobId: undefined, photoPreviewUrl: first.dataUrl });
          }
          onNotify('Imagem importada.');
        }}
      />
    </div>
  );
}

