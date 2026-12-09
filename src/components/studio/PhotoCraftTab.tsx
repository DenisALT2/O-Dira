import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  AlignCenter,
  Brush,
  Cloud,
  Copy,
  Download,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Pencil,
  Redo2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import type {
  StudioPhotoAdjustments,
  StudioPhotoOverlay,
  StudioPhotoStroke,
  StudioProject,
} from '../../types/vault';
import { DEFAULT_PHOTO_ADJUST } from '../../utils/craftLogic';
import { getBlob, saveBlob, triggerBlobDownload } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu } from '../ContextMenu';
import { MediaImportModal } from '../MediaImportModal';

interface PhotoSnapshot {
  photoAdjust: StudioPhotoAdjustments;
  photoStrokes: StudioPhotoStroke[];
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

export function PhotoCraftTab({
  project,
  onUpdate,
  onNotify,
}: PhotoCraftTabProps) {
  const { openMenu } = useContextMenu();
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mode, setMode] = useState<'adjust' | 'brush' | 'text'>('adjust');
  const [brushColor, setBrushColor] = useState('#60A5FA');
  const [brushWidth, setBrushWidth] = useState(8);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeStroke, setActiveStroke] = useState<Array<{ x: number; y: number }> | null>(null);
  const [textDraft, setTextDraft] = useState('');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [editingOverlayId, setEditingOverlayId] = useState<string | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [history, setHistory] = useState<PhotoSnapshot[]>([]);
  const [future, setFuture] = useState<PhotoSnapshot[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<
    | { kind: 'overlay'; id: string; startX: number; startY: number; origX: number; origY: number }
    | { kind: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
    | null
  >(null);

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
      },
    ]);
    setFuture([]);
  }, [project.photoAdjust, project.photoOverlays, project.photoStrokes]);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [
      {
        photoAdjust: { ...project.photoAdjust },
        photoStrokes: project.photoStrokes,
        photoOverlays: project.photoOverlays,
      },
      ...f.slice(0, 29),
    ]);
    onUpdate(prev);
  }, [history, onUpdate, project.photoAdjust, project.photoOverlays, project.photoStrokes]);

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
      },
    ]);
    onUpdate(next);
  }, [future, onUpdate, project.photoAdjust, project.photoOverlays, project.photoStrokes]);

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
      ctx.fillStyle = project.bgColor || '#121720';
      ctx.fillRect(0, 0, w, h);

      const raw = Boolean(opts?.raw);
      const isExport = Boolean(opts?.isExport);

      ctx.save();
      if (!raw) {
        ctx.filter = `brightness(${adj.brightness}%) contrast(${adj.contrast}%) saturate(${adj.saturate}%) hue-rotate(${adj.hue}deg) blur(${adj.blur}px) sepia(${adj.sepia}%) grayscale(${adj.grayscale}%)`;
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

      if (raw) return;

      // Vignette overlay
      if (adj.vignette > 0) {
        const rad = Math.max(w, h) * 0.72;
        const grad = ctx.createRadialGradient(w / 2, h / 2, rad * 0.25, w / 2, h / 2, rad);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${(adj.vignette / 100) * 0.85})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Freehand strokes
      const allStrokes = activeStroke
        ? [...project.photoStrokes, { id: 'live', color: brushColor, width: brushWidth, points: activeStroke }]
        : project.photoStrokes;
      for (const st of allStrokes) {
        if (st.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = st.color;
        ctx.lineWidth = (st.width / 800) * w;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        st.points.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x * w, p.y * h);
          else ctx.lineTo(p.x * w, p.y * h);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Text overlays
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
    },
    [
      activeStroke,
      adj,
      brushColor,
      brushWidth,
      editingOverlayId,
      imageEl,
      project.bgColor,
      project.photoOverlays,
      project.photoStrokes,
      selectedOverlayId,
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

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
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
      if (e.key === '\\') {
        e.preventDefault();
        setCompareOriginal((v) => !v);
        return;
      }
      if (!mod && lower === 'a') {
        setMode('adjust');
      } else if (!mod && lower === 'b') {
        setMode('brush');
      } else if (!mod && lower === 't') {
        setMode('text');
      } else if (!mod && lower === 'r') {
        setAdj({ rotate: (adj.rotate + 90) % 360 }, true);
      } else if (!mod && lower === 'h') {
        setAdj({ flipH: !adj.flipH }, true);
      } else if (!mod && lower === 'v') {
        setAdj({ flipV: !adj.flipV }, true);
      } else if (e.key === '[') {
        setBrushWidth((w) => Math.max(2, w - 2));
      } else if (e.key === ']') {
        setBrushWidth((w) => Math.min(40, w + 2));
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
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
      {/* Mode switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0E1116] border border-[var(--cg-border)]">
        {(
          [
            ['adjust', SlidersHorizontal, 'Ajustes'],
            ['brush', Brush, 'Pincel'],
            ['text', Type, 'Texto'],
          ] as const
        ).map(([id, Icon, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            title={lbl}
            className={`flex items-center justify-center gap-1 py-1.5 rounded-md text-[11px] font-medium ${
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
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[var(--cg-ink-muted)]">Cor</span>
            <input
              type="color"
              value={brushColor}
              onChange={(e) => setBrushColor(e.target.value)}
              className="w-8 h-6 bg-transparent border-0 cursor-pointer"
            />
          </div>
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[var(--cg-ink-muted)]">Espessura</span>
              <span className="font-mono">{brushWidth}px</span>
            </div>
            <input
              type="range"
              min={2}
              max={40}
              value={brushWidth}
              onChange={(e) => setBrushWidth(Number(e.target.value))}
              className="w-full accent-[var(--cg-accent)]"
            />
          </label>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={project.photoStrokes.length === 0}
              onClick={() =>
                onUpdate({ photoStrokes: project.photoStrokes.slice(0, -1) })
              }
              className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Desfazer</span>
            </button>
            <button
              type="button"
              disabled={project.photoStrokes.length === 0}
              onClick={() => onUpdate({ photoStrokes: [] })}
              className="py-1.5 px-2.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:text-[#FCA5A5] disabled:opacity-40"
              aria-label="Limpar traços"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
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
            value={project.bgColor}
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
      <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 overflow-auto bg-[#090C10] relative">
        <div className="relative max-w-full max-h-full flex items-center justify-center">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              if (e.button === 2) return;
              const norm = getNormPoint(e.clientX, e.clientY, e.currentTarget);
              if (mode === 'brush') {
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
                setActiveStroke((prev) =>
                  prev ? [...prev, getNormPoint(e.clientX, e.clientY, e.currentTarget)] : null
                );
                return;
              }
              const drag = dragRef.current;
              if (!drag) return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (drag.kind === 'overlay') {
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
                if (activeStroke.length > 1) {
                  onUpdate({
                    photoStrokes: [
                      ...project.photoStrokes,
                      { id: generateId('stk'), color: brushColor, width: brushWidth, points: activeStroke },
                    ],
                  });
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
                  ...(project.photoStrokes.length > 0
                    ? [
                        {
                          id: 'clr_stk',
                          label: 'Limpar traços',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          onSelect: () => {
                            pushSnapshot();
                            onUpdate({ photoStrokes: [] });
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
                    label: 'Exportar PNG',
                    icon: <Download className="w-3.5 h-3.5" />,
                    onSelect: () => handleExport('png'),
                  },
                  {
                    id: 'jpg',
                    label: 'Exportar JPG',
                    icon: <Download className="w-3.5 h-3.5" />,
                    onSelect: () => handleExport('jpeg'),
                  },
                ],
                'PhotoCraft'
              );
            }}
            className={`max-w-full max-h-[calc(100vh-200px)] w-auto h-auto rounded-xl border border-white/10 shadow-2xl touch-none ${
              mode === 'brush'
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

          {!imageEl && project.photoStrokes.length === 0 && project.photoOverlays.length === 0 && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#CBD5E1] hover:text-white bg-black/15 rounded-xl transition-colors"
            >
              <ImagePlus className="w-7 h-7 text-[var(--cg-accent-text)]" />
              <span className="text-xs font-medium">Enviar foto</span>
            </button>
          )}
        </div>

        {/* Floating quick actions */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={undo}
            title="Desfazer (Ctrl+Z)"
            aria-label="Desfazer"
            className="hidden sm:inline-flex p-2 rounded-lg bg-[#161B22]/90 border border-[var(--cg-border)] text-[#EDF2F7] hover:border-[var(--cg-accent)] disabled:opacity-35"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={future.length === 0}
            onClick={redo}
            title="Refazer (Ctrl+Shift+Z)"
            aria-label="Refazer"
            className="hidden sm:inline-flex p-2 rounded-lg bg-[#161B22]/90 border border-[var(--cg-border)] text-[#EDF2F7] hover:border-[var(--cg-accent)] disabled:opacity-35"
          >
            <Redo2 className="w-4 h-4" />
          </button>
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
      <aside className="hidden md:block w-68 shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-y-auto p-3.5">
        {controlsPanel}
      </aside>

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
