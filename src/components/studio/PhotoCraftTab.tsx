import { AccessibleTooltip, CollapsibleInspectorPanel } from '../ui';
import { useCallback, useEffect, useMemo, useRef, useState, type WheelEvent } from 'react';
import {
  AlignCenter,
  Cloud,
  Copy,
  Download,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  History,
  ImagePlus,
  Layers,
  Maximize2,
  Pencil,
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
  StudioProject,
} from '../../types/vault';
import { DEFAULT_PHOTO_ADJUST } from '../../utils/craftLogic';
import { computeArtboardFit, computePointerZoomPan } from '../../utils/visualLogic';
import { getBlob, saveBlob } from '../../store/blobDb';
import { downloadImageAsWebp } from '../../utils/mediaConvert';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu } from '../ContextMenu';
import { MediaImportModal } from '../MediaImportModal';

type PhotoBlendMode = 'source-over' | 'multiply' | 'screen' | 'overlay';

interface PhotoSnapshot {
  photoAdjust: StudioPhotoAdjustments;
  photoOverlays: StudioPhotoOverlay[];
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

export function PhotoCraftTab({
  project,
  onUpdate,
  onNotify,
}: PhotoCraftTabProps) {
  const { openMenu } = useContextMenu();
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mode, setMode] = useState<'adjust' | 'layers' | 'text'>('adjust');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [editingOverlayId, setEditingOverlayId] = useState<string | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(false);

  // Non-destructive adjustment & layer metadata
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
  const [historyOpen, setHistoryOpen] = useState(false);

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

  useEffect(() => {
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
        photoOverlays: project.photoOverlays,
      },
    ]);
    setFuture([]);
  }, [project.photoAdjust, project.photoOverlays]);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [
      {
        photoAdjust: { ...project.photoAdjust },
        photoOverlays: project.photoOverlays,
      },
      ...f.slice(0, 29),
    ]);
    onUpdate({
      photoAdjust: prev.photoAdjust,
      photoOverlays: prev.photoOverlays,
    });
  }, [history, onUpdate, project.photoAdjust, project.photoOverlays]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [
      ...h.slice(-29),
      {
        photoAdjust: { ...project.photoAdjust },
        photoOverlays: project.photoOverlays,
      },
    ]);
    onUpdate({
      photoAdjust: next.photoAdjust,
      photoOverlays: next.photoOverlays,
    });
  }, [future, onUpdate, project.photoAdjust, project.photoOverlays]);

  const jumpHistoryStep = useCallback(
    (targetStepIndex: number) => {
      const currentSnapshot: PhotoSnapshot = {
        photoAdjust: { ...project.photoAdjust },
        photoOverlays: project.photoOverlays,
      };
      const timeline = [...history, currentSnapshot, ...future];
      if (targetStepIndex < 0 || targetStepIndex >= timeline.length) return;
      const target = timeline[targetStepIndex];
      setHistory(timeline.slice(0, targetStepIndex));
      setFuture(timeline.slice(targetStepIndex + 1));
      onUpdate({
        photoAdjust: target.photoAdjust,
        photoOverlays: target.photoOverlays,
      });
    },
    [future, history, onUpdate, project.photoAdjust, project.photoOverlays]
  );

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

      // 1. Photo Base Layer (non-destructive adjustments & blend mode)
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

      // 3. Text overlays layer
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
    },
    [
      adj,
      adjBrightnessContrastEnabled,
      adjHueSatEnabled,
      editingOverlayId,
      imageEl,
      photoLayerMeta,
      project.bgColor,
      project.photoOverlays,
      selectedOverlayId,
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

  const handleExport = useCallback(async () => {
    const off = document.createElement('canvas');
    drawCanvas(off, project.width, project.height, { isExport: true });
    await downloadImageAsWebp(project.name || 'photo', off);
    onNotify('Exportado em .webp');
  }, [drawCanvas, onNotify, project.height, project.name, project.width]);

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

  // Keyboard shortcuts (photo editing & overlays only — no painting shortcuts)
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

  const controlsPanel = (
    <div className="space-y-4 text-xs">
      {/* Mode switcher (3 clean tabs: Ajustes, Camadas, Texto) */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0E1116] border border-[var(--cg-border)]">
        {(
          [
            ['adjust', SlidersHorizontal, 'Ajustes'],
            ['layers', Layers, 'Camadas'],
            ['text', Type, 'Texto'],
          ] as const
        ).map(([id, Icon, lbl]) => (
          <AccessibleTooltip key={id} content={lbl} side="bottom">
            <button
              type="button"
              onClick={() => setMode(id)}
              aria-label={lbl}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-md text-[10px] font-medium transition-colors ${
                mode === id
                  ? 'bg-[var(--cg-surface)] text-[var(--cg-ink)] border border-[var(--cg-border)]'
                  : 'text-[var(--cg-ink-muted)] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{lbl}</span>
            </button>
          </AccessibleTooltip>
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
                className="py-1.5 px-2 text-[11px] rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-[#CBD5E1] transition-colors"
              >
                {pr.label}
              </button>
            ))}
          </div>

          {/* Transform quick actions */}
          <div className="flex items-center gap-1.5">
            <AccessibleTooltip content="Girar 90° (R)" side="top">
              <button
                type="button"
                onClick={() => setAdj({ rotate: (adj.rotate + 90) % 360 }, true)}
                aria-label="Girar 90 graus"
                className="flex-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] flex justify-center"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Espelhar horizontal (H)" side="top">
              <button
                type="button"
                onClick={() => setAdj({ flipH: !adj.flipH }, true)}
                aria-label="Espelhar horizontal"
                className="flex-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] flex justify-center"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Espelhar vertical (V)" side="top">
              <button
                type="button"
                onClick={() => setAdj({ flipV: !adj.flipV }, true)}
                aria-label="Espelhar vertical"
                className="flex-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] flex justify-center"
              >
                <FlipVertical2 className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Resetar ajustes" side="top">
              <button
                type="button"
                onClick={() => {
                  pushSnapshot();
                  onUpdate({ photoAdjust: { ...DEFAULT_PHOTO_ADJUST, zoom: 100, panX: 0, panY: 0 } });
                }}
                aria-label="Resetar ajustes"
                className="flex-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:text-[#FCA5A5] flex justify-center"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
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

      {mode === 'layers' && (
        <div className="space-y-3">
          {/* Non-Destructive Adjustment Layers */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
              Camadas de Ajuste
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
                <AccessibleTooltip
                  content={adjBrightnessContrastEnabled ? 'Ocultar ajuste' : 'Exibir ajuste'}
                  side="left"
                >
                  <button
                    type="button"
                    onClick={() => setAdjBrightnessContrastEnabled((v) => !v)}
                    aria-label="Alternar Brilho e Contraste"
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
                </AccessibleTooltip>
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
                <AccessibleTooltip
                  content={adjHueSatEnabled ? 'Ocultar ajuste' : 'Exibir ajuste'}
                  side="left"
                >
                  <button
                    type="button"
                    onClick={() => setAdjHueSatEnabled((v) => !v)}
                    aria-label="Alternar Matiz e Saturação"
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
                </AccessibleTooltip>
              </div>
            </div>
          </div>

          {/* Composition Layers */}
          <div className="space-y-1.5 pt-2 border-t border-[var(--cg-border)]">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
              Composição
            </div>

            {/* Text Layer Card */}
            <div className="p-2 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-white/90 truncate">
                  Textos · {project.photoOverlays.length}
                </span>
                <AccessibleTooltip
                  content={textLayerMeta.visible ? 'Ocultar textos' : 'Exibir textos'}
                  side="left"
                >
                  <button
                    type="button"
                    onClick={() => setTextLayerMeta((m) => ({ ...m, visible: !m.visible }))}
                    className={textLayerMeta.visible ? 'text-[var(--cg-accent-text)]' : 'text-white/30'}
                    aria-label="Visibilidade da camada de texto"
                  >
                    {textLayerMeta.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                </AccessibleTooltip>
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

            {/* Photo Base Layer Card */}
            <div className="p-2 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-white/90 truncate">Imagem Base</span>
                <AccessibleTooltip
                  content={photoLayerMeta.visible ? 'Ocultar imagem base' : 'Exibir imagem base'}
                  side="left"
                >
                  <button
                    type="button"
                    onClick={() => setPhotoLayerMeta((m) => ({ ...m, visible: !m.visible }))}
                    className={photoLayerMeta.visible ? 'text-[var(--cg-accent-text)]' : 'text-white/30'}
                    aria-label="Visibilidade da imagem base"
                  >
                    {photoLayerMeta.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                </AccessibleTooltip>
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
            <AccessibleTooltip content="Cor do texto" side="top">
              <input
                type="color"
                aria-label="Cor do texto"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="w-8 h-8 bg-transparent border-0 cursor-pointer"
              />
            </AccessibleTooltip>
          </div>
          <button
            type="button"
            onClick={() => addTextOverlay()}
            className="w-full py-1.5 rounded-lg bg-[var(--cg-accent)] text-white font-medium"
          >
            Inserir texto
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
                  <AccessibleTooltip content="Remover texto" side="top">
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
                  </AccessibleTooltip>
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
        <button
          type="button"
          onClick={() => void handleExport()}
          className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white font-medium"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Baixar WebP</span>
        </button>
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
            data-photocraft-canvas="1"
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
              dragRef.current = null;
            }}
            onDoubleClick={(e) => {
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
                    id: 'webp',
                    label: 'Baixar WebP',
                    icon: <Download className="w-3.5 h-3.5" />,
                    onSelect: () => void handleExport(),
                  },
                ],
                'Edição de Imagem'
              );
            }}
            onWheel={(e) => {
              if (!e.ctrlKey && !e.metaKey && imageEl) {
                handleCanvasWheel(e);
              }
            }}
            style={{ width: '100%', height: '100%' }}
            className={`block touch-none ${
              spaceDown || zoomPct > 100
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

          {!imageEl && project.photoOverlays.length === 0 && (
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

        {/* Bottom Artboard Viewport Zoom & Fit Bar (Desktop only — hidden on mobile) */}
        <div
          data-testid="photo-zoom-bar"
          className="hidden md:flex absolute bottom-3 left-1/2 -translate-x-1/2 z-20 items-center gap-1 px-2 py-1 rounded-xl bg-[var(--cg-surface)]/95 border border-[var(--cg-border)] shadow-xl text-[11px] font-mono text-[var(--cg-ink-muted)]"
        >
          <AccessibleTooltip content="Diminuir zoom" side="top">
            <button
              type="button"
              onClick={() => setViewZoom((z) => Math.max(0.25, +(z / 1.15).toFixed(2)))}
              aria-label="Diminuir zoom"
              className="p-1 rounded hover:text-white hover:bg-white/[0.06]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <span className="px-1.5 tabular-nums text-[var(--cg-ink)]">
            {Math.round(artFit.scale * viewZoom * 100)}%
          </span>
          <AccessibleTooltip content="Aumentar zoom" side="top">
            <button
              type="button"
              onClick={() => setViewZoom((z) => Math.min(5, +(z * 1.15).toFixed(2)))}
              aria-label="Aumentar zoom"
              className="p-1 rounded hover:text-white hover:bg-white/[0.06]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Ajustar à tela (Ctrl+0)" side="top">
            <button
              type="button"
              onClick={() => {
                setViewZoom(1);
                setViewPan({ x: 0, y: 0 });
              }}
              aria-label="Ajustar à tela"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-[10px] font-sans text-[var(--cg-ink)]"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Ajustar</span>
            </button>
          </AccessibleTooltip>
          <span className="hidden sm:inline text-[10px] opacity-65 px-1">
            {project.width}×{project.height}
          </span>
        </div>

        {/* Floating quick actions */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <div className="relative hidden sm:flex items-center gap-1 bg-[#161B22]/90 border border-[var(--cg-border)] rounded-lg p-0.5">
            <AccessibleTooltip content="Desfazer (Ctrl+Z)" side="bottom">
              <button
                type="button"
                disabled={history.length === 0}
                onClick={undo}
                aria-label="Desfazer"
                className="p-1.5 rounded-md text-[#EDF2F7] hover:bg-white/10 disabled:opacity-35"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Refazer (Ctrl+Y)" side="bottom">
              <button
                type="button"
                disabled={future.length === 0}
                onClick={redo}
                aria-label="Refazer"
                className="p-1.5 rounded-md text-[#EDF2F7] hover:bg-white/10 disabled:opacity-35"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Histórico de edições" side="bottom">
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                aria-label="Histórico de edições"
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
            </AccessibleTooltip>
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
                      ? `Passo ${idx} · atual`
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
            <AccessibleTooltip content="Comparar antes e depois (\)" side="bottom">
              <button
                type="button"
                onClick={() => setCompareOriginal((v) => !v)}
                aria-label="Comparar antes e depois"
                className={`p-2 rounded-lg border ${
                  compareOriginal
                    ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                    : 'bg-[#161B22]/90 border-[var(--cg-border)] text-[#EDF2F7] hover:border-[var(--cg-accent)]'
                }`}
              >
                <Eye className="w-4 h-4" />
              </button>
            </AccessibleTooltip>
          )}
          <AccessibleTooltip content="Trocar imagem" side="bottom">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Enviar imagem"
              className="p-2 rounded-lg bg-[#161B22]/90 border border-[var(--cg-border)] text-[#EDF2F7] hover:border-[var(--cg-accent)]"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Importar via URL / Google Photos / Pinterest" side="bottom">
            <button
              type="button"
              onClick={() => setMediaOpen(true)}
              aria-label="Importar via URL ou nuvem"
              className="p-2 rounded-lg bg-[#161B22]/90 border border-[var(--cg-border)] text-[#EDF2F7] hover:border-[var(--cg-accent)]"
            >
              <Cloud className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Abrir ajustes" side="bottom">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label="Abrir ajustes"
              className="md:hidden p-2 rounded-lg bg-[var(--cg-accent)] text-white shadow-lg"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        </div>
      </div>

      {/* Desktop Right Inspector (mobile uses inline drawer button — no duplicate bottom FAB) */}
      <CollapsibleInspectorPanel
        title="Ajustes & Camadas"
        side="right"
        widthClass="w-72"
        storageKey="odira_panel_photo"
        hideMobileTrigger
      >
        <div className="p-3.5">{controlsPanel}</div>
      </CollapsibleInspectorPanel>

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
              <span className="text-xs font-semibold">Edição de Imagem</span>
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
        title="Importar imagem para Edição"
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
