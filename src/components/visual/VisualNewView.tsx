import { AccessibleTooltip, ChromaticTrianglePicker, CollapsibleInspectorPanel } from '../ui';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  BoxSelect,
  Brush,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Film,
  FlipHorizontal2,
  Folder,
  FolderOpen,
  FolderPlus,
  Grid,
  Lasso,
  Layers,
  Lock,
  Maximize2,
  PaintBucket,
  Pause,
  PenTool,
  PictureInPicture2,
  Pipette,
  Play,
  Plus,
  Redo2,
  Repeat,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  WandSparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CharacterAvatar,
  GalleryMediaItem,
  KritaBrushPresetId,
  StudioProject,
  VaultNote,
  VisualPaintLayer,
  VisualPaintProject,
} from '../../types/vault';
import { countTotalAvatarOptions } from '../../utils/avatarCatalog';
import { createStudioProject, serializeVectorShapesToSvg } from '../../utils/craftLogic';
import { generateId } from '../../utils/vaultLogic';
import { downloadImageAsWebp } from '../../utils/mediaConvert';
import {
  computeArtboardFit,
  computePointerZoomPan,
  KRITA_BRUSH_PRESETS,
  smoothStrokePoints,
  stabilizePoint,
} from '../../utils/visualLogic';
import {
  adjustHexLightness,
  resolveKritaPixelShortcut,
  stepBrushOpacity,
  stepBrushSize,
} from '../../utils/kritaShortcuts';
import { VectorCraftTab } from '../studio/VectorCraftTab';
import { CharacterStudioView } from '../avatar/CharacterStudioView';
import { ReferenceImagePopup } from './ReferenceImagePopup';

type NewCreationMode = 'pixel' | 'vector' | 'personagem';
type PixelTool =
  | 'brush'
  | 'eraser'
  | 'pipette'
  | 'fill'
  | 'colorize'
  | 'lasso'
  | 'marquee'
  | 'wand';
type SymmetryMode = 'none' | 'mirrorX' | 'mirrorXY' | 'radial6';
type AssistantMode = 'none' | 'persp1' | 'persp2' | 'parallel' | 'ellipse';

type PixelSelection =
  | { kind: 'polygon'; points: Array<{ x: number; y: number }> }
  | { kind: 'rect'; x: number; y: number; w: number; h: number };

interface AnimFrameItem {
  id: string;
  layers: VisualPaintLayer[];
  hold: number;
}

interface CustomBrushPreset {
  id: string;
  label: string;
  hardness: number;
  flow: number;
}

interface VisualNewViewProps {
  universeId: string;
  paintProjects: VisualPaintProject[];
  activePaintProjectId: string;
  avatars: CharacterAvatar[];
  characterNotes: VaultNote[];
  galleryItems?: GalleryMediaItem[];
  onUpdatePaintProject: (id: string, updater: (p: VisualPaintProject) => VisualPaintProject) => void;
  onCreatePaintProject: (mode: 'pixel' | 'vector', width: number, height: number, name: string) => string;
  onSelectPaintProject: (id: string) => void;
  onSaveAvatar: (avatar: CharacterAvatar, isNew: boolean) => void;
  onDeleteAvatar: (id: string) => void;
  onApplyToCharacterNote: (noteId: string, previewDataUrl: string, avatarId?: string) => void;
  onSaveImageToGallery: (payload: {
    name: string;
    blob: Blob;
    mimeType: string;
    width?: number;
    height?: number;
    categories?: string[];
  }) => Promise<void>;
  onNotify: (msg: string) => void;
}

const KRITA_PALETTE = [
  '#FFFFFF', '#CBD5E1', '#64748B', '#0F172A',
  '#EF4444', '#F97316', '#F59E0B', '#22C55E',
  '#06B6D4', '#3B82F6', '#8B5CF6', '#EC4899',
];

const CANVAS_PRESETS = [
  { label: 'Pixel Art 16×16', w: 16, h: 16 },
  { label: 'Pixel Art 32×32', w: 32, h: 32 },
  { label: 'Pixel Art 64×64', w: 64, h: 64 },
  { label: 'Pixel Art 128×128', w: 128, h: 128 },
  { label: 'Paisagem 1200×900', w: 1200, h: 900 },
  { label: 'Quadrado 1080×1080', w: 1080, h: 1080 },
  { label: 'A4 Ilustração 1240×1754', w: 1240, h: 1754 },
  { label: 'Widescreen 1280×720', w: 1280, h: 720 },
  { label: 'Retrato 800×1120', w: 800, h: 1120 },
];

const CHECKERBOARD_STYLE = {
  backgroundColor: '#E2E8F0',
  backgroundImage:
    'linear-gradient(45deg, #CBD5E1 25%, transparent 25%), linear-gradient(-45deg, #CBD5E1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #CBD5E1 75%), linear-gradient(-45deg, transparent 75%, #CBD5E1 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
};

function buildSymmetryPointSets(
  points: Array<{ x: number; y: number }>,
  width: number,
  height: number,
  symmetryMode: SymmetryMode
): Array<{ suffix: string; points: Array<{ x: number; y: number }> }> {
  const sets: Array<{ suffix: string; points: Array<{ x: number; y: number }> }> = [
    { suffix: '', points },
  ];
  if (symmetryMode === 'mirrorX' || symmetryMode === 'mirrorXY') {
    sets.push({
      suffix: 'mx',
      points: points.map((p) => ({ x: width - p.x, y: p.y })),
    });
  }
  if (symmetryMode === 'mirrorXY') {
    sets.push(
      {
        suffix: 'my',
        points: points.map((p) => ({ x: p.x, y: height - p.y })),
      },
      {
        suffix: 'mxy',
        points: points.map((p) => ({ x: width - p.x, y: height - p.y })),
      }
    );
  }
  if (symmetryMode === 'radial6') {
    const cx = width / 2;
    const cy = height / 2;
    for (let k = 1; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      sets.push({
        suffix: `r${k}`,
        points: points.map((p) => {
          const dx = p.x - cx;
          const dy = p.y - cy;
          return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
        }),
      });
    }
  }
  return sets;
}

function pointInPolygon(pt: { x: number; y: number }, poly: Array<{ x: number; y: number }>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInSelection(pt: { x: number; y: number }, sel: PixelSelection): boolean {
  if (sel.kind === 'rect') {
    return pt.x >= sel.x && pt.x <= sel.x + sel.w && pt.y >= sel.y && pt.y <= sel.y + sel.h;
  }
  return sel.points.length >= 3 && pointInPolygon(pt, sel.points);
}

function applySelectionClip(ctx: CanvasRenderingContext2D, sel: PixelSelection) {
  ctx.beginPath();
  if (sel.kind === 'rect') {
    ctx.rect(sel.x, sel.y, sel.w, sel.h);
  } else if (sel.points.length >= 3) {
    ctx.moveTo(sel.points[0].x, sel.points[0].y);
    for (let i = 1; i < sel.points.length; i++) {
      ctx.lineTo(sel.points[i].x, sel.points[i].y);
    }
    ctx.closePath();
  }
  ctx.clip();
}

function FrameThumb({
  layers,
  width,
  height,
  bgColor,
}: {
  layers: VisualPaintLayer[];
  width: number;
  height: number;
  bgColor: string;
}) {
  const thumbRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = thumbRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    c.width = 64;
    c.height = 44;
    ctx.clearRect(0, 0, c.width, c.height);
    if (bgColor && bgColor !== 'transparent' && bgColor !== 'none') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    const sx = c.width / Math.max(1, width);
    const sy = c.height / Math.max(1, height);
    ctx.save();
    ctx.scale(sx, sy);
    for (const layer of layers) {
      if (layer.isGroup || !layer.visible) continue;
      ctx.globalAlpha = layer.opacity;
      for (const st of layer.strokes) {
        if (st.points.length < 1) continue;
        ctx.strokeStyle = st.tool === 'eraser' ? '#FFFFFF' : st.color;
        ctx.lineWidth = Math.max(2 / Math.min(sx, sy), st.size);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(st.points[0].x, st.points[0].y);
        for (let i = 1; i < st.points.length; i++) {
          ctx.lineTo(st.points[i].x, st.points[i].y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }, [bgColor, height, layers, width]);

  return (
    <canvas
      ref={thumbRef}
      style={CHECKERBOARD_STYLE}
      className="w-16 h-11 rounded border border-white/10 block"
    />
  );
}

export function VisualNewView({
  universeId,
  paintProjects,
  activePaintProjectId,
  avatars,
  characterNotes,
  galleryItems = [],
  onUpdatePaintProject,
  onCreatePaintProject,
  onSelectPaintProject,
  onSaveAvatar,
  onDeleteAvatar,
  onApplyToCharacterNote,
  onSaveImageToGallery,
  onNotify,
}: VisualNewViewProps) {
  const activeProj = useMemo(
    () => paintProjects.find((p) => p.id === activePaintProjectId) || paintProjects[0],
    [paintProjects, activePaintProjectId]
  );

  const [mode, setMode] = useState<NewCreationMode>(
    activeProj?.mode === 'vector' ? 'vector' : 'pixel'
  );
  const [pixelTool, setPixelTool] = useState<PixelTool>('brush');
  const [kritaPresetId, setKritaPresetId] = useState<KritaBrushPresetId>('hard_round');
  const [brushesOpen, setBrushesOpen] = useState(false); // Collapsible, collapsed by default!
  const [refPopupOpen, setRefPopupOpen] = useState(false);

  const [color, setColor] = useState('#3B82F6');
  const [secondaryColor, setSecondaryColor] = useState('#FFFFFF');
  const prevPresetIdRef = useRef<KritaBrushPresetId>('airbrush_soft');
  const [brushSize, setBrushSize] = useState(8);
  const [brushOpacity, setBrushOpacity] = useState(1);
  const [brushFlow, setBrushFlow] = useState(100);
  const [stabilizerPercent, setStabilizerPercent] = useState(25);
  const [smoothingEnabled, setSmoothingEnabled] = useState(true);
  const [symmetryMode, setSymmetryMode] = useState<SymmetryMode>('none');
  const [assistantMode, setAssistantMode] = useState<AssistantMode>('none');
  const [wrapAround, setWrapAround] = useState(false);
  const [recentColors, setRecentColors] = useState<string[]>(() => KRITA_PALETTE.slice(0, 6));
  const [customBrushes, setCustomBrushes] = useState<CustomBrushPreset[]>([]);
  const [popupPalette, setPopupPalette] = useState<{ x: number; y: number } | null>(null);

  // Selection state (Lasso / Marquee / Magic Wand)
  const [selection, setSelection] = useState<PixelSelection | null>(null);
  const [liveSelectionDraft, setLiveSelectionDraft] = useState<PixelSelection | null>(null);

  // Enhanced 2D Animation Timeline + Onion Skin
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [animFrames, setAnimFrames] = useState<AnimFrameItem[]>(() =>
    activeProj ? [{ id: generateId('fr'), layers: structuredClone(activeProj.layers), hold: 1 }] : []
  );
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [onionSkin, setOnionSkin] = useState(true);
  const [onionOpacity, setOnionOpacity] = useState(28);
  const [animPlaying, setAnimPlaying] = useState(false);
  const [animLoopMode, setAnimLoopMode] = useState<'loop' | 'pingpong'>('loop');
  const [animFps, setAnimFps] = useState<4 | 6 | 8 | 12 | 16 | 24>(12);

  const [activeLayerId, setActiveLayerId] = useState<string>(
    activeProj?.layers.find((l) => !l.isGroup)?.id || activeProj?.layers[0]?.id || 'layer_1'
  );
  const [livePoints, setLivePoints] = useState<Array<{ x: number; y: number }> | null>(null);
  const [fillLayers, setFillLayers] = useState<Record<string, ImageData>>({});
  const [history, setHistory] = useState<VisualPaintLayer[][]>([]);
  const [future, setFuture] = useState<VisualPaintLayer[][]>([]);

  // New canvas modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newMode, setNewMode] = useState<'pixel' | 'vector'>('pixel');
  const [newName, setNewName] = useState('Nova Arte');
  const [presetIdx, setPresetIdx] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pixelStageRef = useRef<HTMLDivElement>(null);
  const brushImportRef = useRef<HTMLInputElement>(null);
  const totalAvatarOpts = useMemo(() => countTotalAvatarOptions(), []);

  const [pixelHostSize, setPixelHostSize] = useState<{ w: number; h: number }>({ w: 820, h: 620 });
  const [pixelZoom, setPixelZoom] = useState(1);
  const [pixelPan, setPixelPan] = useState({ x: 0, y: 0 });
  const [spaceDown, setSpaceDown] = useState(false);
  const pixelPanDragRef = useRef<{
    clientX: number;
    clientY: number;
    origPan: { x: number; y: number };
  } | null>(null);

  const activeBrushMeta = useMemo(
    () => KRITA_BRUSH_PRESETS.find((p) => p.id === kritaPresetId) || KRITA_BRUSH_PRESETS[0],
    [kritaPresetId]
  );

  useEffect(() => {
    if (mode !== 'pixel') return;
    const el = pixelStageRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setPixelHostSize({ w: r.width, h: r.height });
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode]);

  const pixelFit = useMemo(
    () =>
      computeArtboardFit({
        viewportWidth: pixelHostSize.w,
        viewportHeight: pixelHostSize.h,
        artboardWidth: activeProj?.width ?? 1200,
        artboardHeight: activeProj?.height ?? 900,
        fillRatio: 0.8,
      }),
    [pixelHostSize.w, pixelHostSize.h, activeProj?.width, activeProj?.height]
  );

  const resetPixelViewport = useCallback(() => {
    setPixelZoom(1);
    setPixelPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    resetPixelViewport();
    setSelection(null);
    setLiveSelectionDraft(null);
  }, [activeProj?.id, activeProj?.width, activeProj?.height, resetPixelViewport]);

  const clearInsideSelection = useCallback(() => {
    if (!activeProj || !selection) return;
    setHistory((h) => [...h.slice(-24), structuredClone(activeProj.layers)]);
    setFuture([]);
    onUpdatePaintProject(activeProj.id, (p) => ({
      ...p,
      layers: p.layers.map((l) => {
        if (l.id !== activeLayerId || l.isGroup) return l;
        return {
          ...l,
          strokes: l.strokes.filter((st) => !st.points.some((pt) => pointInSelection(pt, selection))),
        };
      }),
      updatedAt: new Date().toISOString(),
    }));
    onNotify('Traços dentro da seleção removidos.');
  }, [activeLayerId, activeProj, onNotify, onUpdatePaintProject, selection]);

  const selectBrushPreset = useCallback(
    (nextId: KritaBrushPresetId) => {
      if (nextId !== kritaPresetId) {
        prevPresetIdRef.current = kritaPresetId;
      }
      const preset = KRITA_BRUSH_PRESETS.find((p) => p.id === nextId);
      setKritaPresetId(nextId);
      if (preset) setBrushFlow(preset.flow);
      setPixelTool('brush');
      if (nextId === 'airbrush_soft' || nextId === 'scatter_stars') {
        setBrushSize(24);
      } else if (nextId === 'ink_pen' || nextId === 'pixel_crisp') {
        setBrushSize(4);
      }
    },
    [kritaPresetId]
  );

  const selectColorWithHistory = useCallback((hex: string) => {
    setColor(hex);
    setRecentColors((prev) => [hex, ...prev.filter((c) => c.toLowerCase() !== hex.toLowerCase())].slice(0, 8));
  }, []);

  useEffect(() => {
    if (activeProj && !activeProj.layers.some((l) => l.id === activeLayerId && !l.isGroup)) {
      const firstDrawable = activeProj.layers.find((l) => !l.isGroup);
      if (firstDrawable) setActiveLayerId(firstDrawable.id);
    }
  }, [activeProj, activeLayerId]);

  // Keep active frame synced with project layers
  useEffect(() => {
    if (!activeProj) return;
    setAnimFrames((prev) => {
      if (prev.length === 0) {
        return [{ id: generateId('fr'), layers: structuredClone(activeProj.layers), hold: 1 }];
      }
      const next = [...prev];
      const idx = Math.min(activeFrameIdx, next.length - 1);
      next[idx] = { ...next[idx], layers: activeProj.layers };
      return next;
    });
  }, [activeProj, activeFrameIdx]);

  // Expanded playback sequence honoring per-frame hold counts & loop/pingpong
  const playbackSequence = useMemo(() => {
    const seq: number[] = [];
    animFrames.forEach((fr, idx) => {
      const repeat = Math.max(1, Math.min(8, fr.hold || 1));
      for (let r = 0; r < repeat; r++) seq.push(idx);
    });
    if (animLoopMode === 'pingpong' && animFrames.length > 2) {
      for (let idx = animFrames.length - 2; idx >= 1; idx--) {
        const repeat = Math.max(1, Math.min(8, animFrames[idx].hold || 1));
        for (let r = 0; r < repeat; r++) seq.push(idx);
      }
    }
    return seq.length > 0 ? seq : [0];
  }, [animFrames, animLoopMode]);

  const playbackStepRef = useRef(0);

  // Playback timer for 2D Animation
  useEffect(() => {
    if (!animPlaying || animFrames.length <= 1 || !activeProj) return;
    const projId = activeProj.id;
    const id = window.setInterval(() => {
      playbackStepRef.current = (playbackStepRef.current + 1) % playbackSequence.length;
      const nextIdx = playbackSequence[playbackStepRef.current] ?? 0;
      setActiveFrameIdx(nextIdx);
      const nextLayers = animFrames[nextIdx]?.layers;
      if (nextLayers) {
        onUpdatePaintProject(projId, (p) => ({ ...p, layers: nextLayers }));
      }
    }, Math.round(1000 / animFps));
    return () => window.clearInterval(id);
  }, [animPlaying, animFrames, animFps, activeProj, onUpdatePaintProject, playbackSequence]);

  const switchToFrame = (idx: number) => {
    if (!activeProj || idx < 0 || idx >= animFrames.length) return;
    setActiveFrameIdx(idx);
    const targetLayers = animFrames[idx]?.layers;
    if (targetLayers) {
      onUpdatePaintProject(activeProj.id, (p) => ({ ...p, layers: structuredClone(targetLayers) }));
    }
  };

  const addAnimFrame = (duplicate = false) => {
    if (!activeProj) return;
    const newFrameLayers: VisualPaintLayer[] = duplicate
      ? structuredClone(activeProj.layers)
      : [
          {
            id: generateId('lyr'),
            name: 'Camada 1',
            visible: true,
            opacity: 1,
            blendMode: 'source-over',
            strokes: [],
          },
        ];
    const nextFrames: AnimFrameItem[] = [
      ...animFrames.slice(0, activeFrameIdx + 1),
      { id: generateId('fr'), layers: newFrameLayers, hold: 1 },
      ...animFrames.slice(activeFrameIdx + 1),
    ];
    setAnimFrames(nextFrames);
    const nextIdx = activeFrameIdx + 1;
    setActiveFrameIdx(nextIdx);
    onUpdatePaintProject(activeProj.id, (p) => ({ ...p, layers: structuredClone(newFrameLayers) }));
    setActiveLayerId(newFrameLayers[0]?.id || 'layer_1');
  };

  const moveAnimFrame = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= animFrames.length) return;
    const copy = [...animFrames];
    const temp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = temp;
    setAnimFrames(copy);
    if (activeFrameIdx === idx) setActiveFrameIdx(target);
  };

  const deleteAnimFrame = () => {
    if (!activeProj || animFrames.length <= 1) return;
    const nextFrames = animFrames.filter((_, i) => i !== activeFrameIdx);
    const nextIdx = Math.max(0, Math.min(activeFrameIdx, nextFrames.length - 1));
    setAnimFrames(nextFrames);
    setActiveFrameIdx(nextIdx);
    onUpdatePaintProject(activeProj.id, (p) => ({
      ...p,
      layers: structuredClone(nextFrames[nextIdx].layers),
    }));
  };

  const drawLayerStack = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      layers: VisualPaintLayer[],
      width: number,
      height: number,
      options?: {
        includeLive?: boolean;
        tintColor?: string;
        alphaScale?: number;
        applyWrap?: boolean;
      }
    ) => {
      const groupById = new Map<string, VisualPaintLayer>();
      for (const l of layers) {
        if (l.isGroup) groupById.set(l.id, l);
      }

      const offsets: Array<[number, number]> = options?.applyWrap
        ? [
            [0, 0],
            [-width, 0],
            [width, 0],
            [0, -height],
            [0, height],
          ]
        : [[0, 0]];

      // Paint bottom-to-top or top-to-bottom consistently
      for (const layer of layers) {
        if (layer.isGroup) continue;
        if (!layer.visible) continue;
        const parentGroup = layer.groupId ? groupById.get(layer.groupId) : undefined;
        if (parentGroup && !parentGroup.visible) continue;

        const off = document.createElement('canvas');
        off.width = width;
        off.height = height;
        const octx = off.getContext('2d');
        if (!octx) continue;

        if (!options?.tintColor) {
          const filled = fillLayers[layer.id];
          if (filled) {
            octx.putImageData(filled, 0, 0);
          }
        }

        const effectiveOpacity = brushOpacity * (brushFlow / 100);
        // Zero-lag live symmetry: render primary + all symmetry mirrors immediately during live stroke!
        let strokes = layer.strokes;
        if (
          options?.includeLive &&
          layer.id === activeLayerId &&
          livePoints &&
          livePoints.length >= 1 &&
          (pixelTool === 'brush' || pixelTool === 'eraser')
        ) {
          const symSets = buildSymmetryPointSets(livePoints, width, height, symmetryMode);
          const liveStrokes = symSets.map((s) => ({
            id: `live_${s.suffix}`,
            tool: pixelTool,
            brushPreset: kritaPresetId,
            color,
            size: brushSize,
            opacity: effectiveOpacity,
            points: s.points,
          }));
          strokes = [...layer.strokes, ...liveStrokes];
        }

        const renderFreehandBrush = (
          targetCtx: CanvasRenderingContext2D,
          pts: Array<{ x: number; y: number }>,
          strokeColor: string,
          size: number,
          presetId?: KritaBrushPresetId,
          isEraser = false
        ) => {
          const p0 = pts[0];
          const pLast = pts[pts.length - 1];

          if (presetId === 'pixel_crisp' && !isEraser) {
            const pxSize = Math.max(1, Math.round(size));
            const snap = (v: number) => Math.floor(v / pxSize) * pxSize;
            for (let i = 0; i < pts.length; i++) {
              const a = pts[i];
              const b = pts[Math.min(pts.length - 1, i + 1)];
              const dist = Math.hypot(b.x - a.x, b.y - a.y);
              const steps = Math.max(1, Math.ceil(dist / Math.max(1, pxSize * 0.5)));
              for (let s = 0; s <= steps; s++) {
                const frac = s / steps;
                const x = snap(a.x + (b.x - a.x) * frac);
                const y = snap(a.y + (b.y - a.y) * frac);
                targetCtx.fillRect(x, y, pxSize, pxSize);
              }
            }
            return;
          }

          if (pts.length === 1) {
            targetCtx.beginPath();
            targetCtx.arc(p0.x, p0.y, Math.max(1, size / 2), 0, Math.PI * 2);
            targetCtx.fill();
            return;
          }

          if (isEraser || !presetId || presetId === 'hard_round') {
            targetCtx.beginPath();
            targetCtx.moveTo(p0.x, p0.y);
            if (pts.length === 2) {
              targetCtx.lineTo(pLast.x, pLast.y);
            } else {
              for (let i = 1; i < pts.length - 1; i++) {
                const xc = (pts[i].x + pts[i + 1].x) / 2;
                const yc = (pts[i].y + pts[i + 1].y) / 2;
                targetCtx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
              }
              targetCtx.lineTo(pLast.x, pLast.y);
            }
            targetCtx.stroke();
            return;
          }

          const step = Math.max(
            1.4,
            size * (presetId === 'airbrush_soft' || presetId === 'glow_fx' ? 0.22 : 0.16)
          );
          const samples: Array<{ x: number; y: number; t: number; ang: number }> = [];
          const totalSegs = Math.max(1, pts.length - 1);
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i];
            const b = pts[i + 1];
            const dist = Math.hypot(b.x - a.x, b.y - a.y);
            const ang = Math.atan2(b.y - a.y, b.x - a.x);
            const steps = Math.max(1, Math.ceil(dist / step));
            for (let s = 0; s < steps; s++) {
              const frac = s / steps;
              samples.push({
                x: a.x + (b.x - a.x) * frac,
                y: a.y + (b.y - a.y) * frac,
                t: (i + frac) / totalSegs,
                ang,
              });
            }
          }
          samples.push({ x: pLast.x, y: pLast.y, t: 1, ang: samples[samples.length - 1]?.ang ?? 0 });

          if (presetId === 'ink_pen') {
            for (let i = 1; i < samples.length; i++) {
              const prev = samples[i - 1];
              const cur = samples[i];
              const taper = Math.sin(Math.min(1, Math.max(0.05, cur.t)) * Math.PI);
              const w = Math.max(1, size * (0.24 + 0.92 * Math.pow(taper, 0.5)));
              targetCtx.lineWidth = w;
              targetCtx.beginPath();
              targetCtx.moveTo(prev.x, prev.y);
              targetCtx.lineTo(cur.x, cur.y);
              targetCtx.stroke();
            }
            return;
          }

          if (presetId === 'airbrush_soft' || presetId === 'glow_fx' || presetId === 'smudge') {
            if (presetId === 'glow_fx') {
              targetCtx.globalCompositeOperation = 'lighter';
            }
            const r = Math.max(2, size * (presetId === 'glow_fx' ? 1.2 : 0.96));
            const baseAlpha = targetCtx.globalAlpha;
            for (const sp of samples) {
              const grad = targetCtx.createRadialGradient(sp.x, sp.y, r * 0.06, sp.x, sp.y, r);
              grad.addColorStop(0, strokeColor);
              grad.addColorStop(1, 'rgba(0,0,0,0)');
              targetCtx.fillStyle = grad;
              targetCtx.globalAlpha = baseAlpha * (presetId === 'glow_fx' ? 0.34 : 0.26);
              targetCtx.beginPath();
              targetCtx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
              targetCtx.fill();
            }
            return;
          }

          if (presetId === 'watercolor_wet') {
            const baseAlpha = targetCtx.globalAlpha;
            targetCtx.globalAlpha = baseAlpha * 0.22;
            targetCtx.lineWidth = size * 1.32;
            targetCtx.beginPath();
            targetCtx.moveTo(p0.x, p0.y);
            for (let i = 1; i < pts.length; i++) targetCtx.lineTo(pts[i].x, pts[i].y);
            targetCtx.stroke();
            targetCtx.globalAlpha = baseAlpha * 0.42;
            targetCtx.lineWidth = Math.max(1, size * 0.74);
            targetCtx.stroke();
            return;
          }

          if (presetId === 'marker_flat') {
            const halfW = Math.max(2, size * 0.74);
            const halfH = Math.max(1.2, size * 0.22);
            targetCtx.globalAlpha *= 0.44;
            for (const sp of samples) {
              targetCtx.save();
              targetCtx.translate(sp.x, sp.y);
              targetCtx.rotate(-0.62);
              targetCtx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);
              targetCtx.restore();
            }
            return;
          }

          if (presetId === 'calligraphy_nib') {
            const halfW = Math.max(2, size * 0.72);
            const halfH = Math.max(1, size * 0.16);
            for (const sp of samples) {
              targetCtx.save();
              targetCtx.translate(sp.x, sp.y);
              targetCtx.rotate(-0.75);
              targetCtx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);
              targetCtx.restore();
            }
            return;
          }

          if (presetId === 'oil_impasto') {
            const baseAlpha = targetCtx.globalAlpha;
            const bristles = 6;
            for (let b = 0; b < bristles; b++) {
              const offsetFrac = (b / (bristles - 1) - 0.5) * size * 0.85;
              targetCtx.globalAlpha = baseAlpha * (0.45 + (b % 2) * 0.25);
              targetCtx.lineWidth = Math.max(1, size * 0.22);
              targetCtx.beginPath();
              samples.forEach((sp, sIdx) => {
                const nx = -Math.sin(sp.ang) * offsetFrac;
                const ny = Math.cos(sp.ang) * offsetFrac;
                if (sIdx === 0) targetCtx.moveTo(sp.x + nx, sp.y + ny);
                else targetCtx.lineTo(sp.x + nx, sp.y + ny);
              });
              targetCtx.stroke();
            }
            return;
          }

          if (presetId === 'scatter_stars') {
            const baseAlpha = targetCtx.globalAlpha;
            const r = Math.max(4, size * 1.35);
            for (let idx = 0; idx < samples.length; idx++) {
              const sp = samples[idx];
              for (let g = 0; g < 7; g++) {
                const h = Math.sin((idx * 29 + g * 43) * 12.9898) * 43758.5453;
                const f1 = h - Math.floor(h);
                const h2 = Math.cos((idx * 37 + g * 17) * 78.233) * 19134.123;
                const f2 = h2 - Math.floor(h2);
                const ang = f1 * Math.PI * 2;
                const rad = Math.pow(f2, 0.7) * r;
                targetCtx.globalAlpha = baseAlpha * (0.25 + f1 * 0.55);
                const dot = Math.max(1.2, size * 0.14);
                targetCtx.fillRect(sp.x + Math.cos(ang) * rad, sp.y + Math.sin(ang) * rad, dot, dot);
              }
            }
            return;
          }

          // Textured grain engines: pencil_grain, charcoal_rough, pastel_chalk
          const baseAlpha = targetCtx.globalAlpha;
          const spread = presetId === 'charcoal_rough' ? 0.72 : presetId === 'pastel_chalk' ? 0.65 : 0.5;
          const density = presetId === 'charcoal_rough' ? 7 : presetId === 'pastel_chalk' ? 6 : 4;
          const r = Math.max(1.2, size * spread);
          for (let idx = 0; idx < samples.length; idx++) {
            const sp = samples[idx];
            for (let g = 0; g < density; g++) {
              const h = Math.sin((idx * 17 + g * 31) * 12.9898) * 43758.5453;
              const frac1 = h - Math.floor(h);
              const h2 = Math.cos((idx * 23 + g * 19) * 78.233) * 19134.123;
              const frac2 = h2 - Math.floor(h2);
              const ang = frac1 * Math.PI * 2;
              const rad = Math.sqrt(frac2) * r;
              targetCtx.globalAlpha = baseAlpha * (0.28 + frac1 * 0.52);
              const grainSize = Math.max(1.1, size * (presetId === 'pastel_chalk' ? 0.24 : 0.17));
              targetCtx.fillRect(
                sp.x + Math.cos(ang) * rad,
                sp.y + Math.sin(ang) * rad,
                grainSize,
                grainSize
              );
            }
          }
        };

        for (const [ox, oy] of offsets) {
          octx.save();
          octx.translate(ox, oy);
          for (const st of strokes) {
            if (st.points.length < 1) continue;
            octx.save();
            if (options?.includeLive && st.id.startsWith('live_') && selection) {
              applySelectionClip(octx, selection);
            }
            octx.globalAlpha = st.opacity;
            octx.lineCap = 'round';
            octx.lineJoin = 'round';
            octx.lineWidth = st.size;
            const isEraser = st.tool === 'eraser';
            const strokeColor = isEraser ? 'rgba(0,0,0,1)' : options?.tintColor || st.color;
            if (isEraser) {
              octx.globalCompositeOperation = 'destination-out';
            }
            octx.strokeStyle = strokeColor;
            octx.fillStyle = strokeColor;

            // Legacy saved shapes remain readable
            const p0 = st.points[0];
            const pLast = st.points[st.points.length - 1];
            if (st.tool === 'line') {
              octx.beginPath();
              octx.moveTo(p0.x, p0.y);
              octx.lineTo(pLast.x, pLast.y);
              octx.stroke();
            } else if (st.tool === 'rect') {
              octx.strokeRect(p0.x, p0.y, pLast.x - p0.x, pLast.y - p0.y);
            } else if (st.tool === 'circle') {
              const rx = Math.abs(pLast.x - p0.x) / 2;
              const ry = Math.abs(pLast.y - p0.y) / 2;
              octx.beginPath();
              octx.ellipse(
                (p0.x + pLast.x) / 2,
                (p0.y + pLast.y) / 2,
                Math.max(1, rx),
                Math.max(1, ry),
                0,
                0,
                Math.PI * 2
              );
              octx.stroke();
            } else {
              renderFreehandBrush(
                octx,
                st.points,
                strokeColor,
                st.size,
                options?.tintColor ? 'hard_round' : st.brushPreset,
                isEraser
              );
            }
            octx.restore();
          }
          octx.restore();
        }

        ctx.save();
        const groupOpacity = parentGroup ? parentGroup.opacity : 1;
        ctx.globalAlpha = layer.opacity * groupOpacity * (options?.alphaScale ?? 1);
        if (layer.blendMode && !options?.tintColor) {
          ctx.globalCompositeOperation = layer.blendMode;
        }
        ctx.drawImage(off, 0, 0);
        ctx.restore();
      }
    },
    [
      activeLayerId,
      brushFlow,
      brushOpacity,
      brushSize,
      color,
      fillLayers,
      kritaPresetId,
      livePoints,
      pixelTool,
      selection,
      symmetryMode,
    ]
  );

  const renderPixelCanvas = useCallback(
    (skipGuides = false) => {
      const canvas = canvasRef.current;
      if (!canvas || !activeProj) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      canvas.width = activeProj.width;
      canvas.height = activeProj.height;

      const isTransparentBg =
        !activeProj.bgColor || activeProj.bgColor === 'transparent' || activeProj.bgColor === 'none';
      if (isTransparentBg) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      } else {
        ctx.fillStyle = activeProj.bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Onion Skin (Prev frame red, Next frame cyan)
      if (!skipGuides && timelineOpen && onionSkin && !animPlaying && animFrames.length > 1) {
        const osAlpha = onionOpacity / 100;
        if (activeFrameIdx > 0 && animFrames[activeFrameIdx - 1]) {
          drawLayerStack(ctx, animFrames[activeFrameIdx - 1].layers, canvas.width, canvas.height, {
            tintColor: '#EF4444',
            alphaScale: osAlpha,
            applyWrap: wrapAround,
          });
        }
        if (activeFrameIdx < animFrames.length - 1 && animFrames[activeFrameIdx + 1]) {
          drawLayerStack(ctx, animFrames[activeFrameIdx + 1].layers, canvas.width, canvas.height, {
            tintColor: '#06B6D4',
            alphaScale: osAlpha,
            applyWrap: wrapAround,
          });
        }
      }

      drawLayerStack(ctx, activeProj.layers, canvas.width, canvas.height, {
        includeLive: !skipGuides,
        applyWrap: wrapAround,
      });

      if (skipGuides) return;

      // Active or Draft Selection Overlay (Marching Ants)
      const activeSel = liveSelectionDraft || selection;
      if (activeSel) {
        ctx.save();
        ctx.beginPath();
        if (activeSel.kind === 'rect') {
          ctx.rect(activeSel.x, activeSel.y, activeSel.w, activeSel.h);
        } else if (activeSel.points.length >= 2) {
          ctx.moveTo(activeSel.points[0].x, activeSel.points[0].y);
          for (let i = 1; i < activeSel.points.length; i++) {
            ctx.lineTo(activeSel.points[i].x, activeSel.points[i].y);
          }
          if (!liveSelectionDraft) ctx.closePath();
        }
        ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, activeProj.width / 480);
        ctx.strokeStyle = '#FFFFFF';
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.strokeStyle = '#3B82F6';
        ctx.lineDashOffset = 5;
        ctx.stroke();
        ctx.restore();
      }

      if (wrapAround) {
        ctx.save();
        ctx.strokeStyle = 'rgba(16,185,129,0.55)';
        ctx.setLineDash([10, 6]);
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
        ctx.restore();
      }

      if (assistantMode !== 'none') {
        ctx.save();
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.42)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([5, 5]);
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        if (assistantMode === 'persp1') {
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(
              cx + Math.cos(ang) * canvas.width * 1.2,
              cy + Math.sin(ang) * canvas.height * 1.2
            );
            ctx.stroke();
          }
        } else if (assistantMode === 'persp2') {
          ctx.beginPath();
          ctx.moveTo(0, cy);
          ctx.lineTo(canvas.width, cy);
          ctx.stroke();
          for (const vx of [canvas.width * 0.06, canvas.width * 0.94]) {
            for (let i = -5; i <= 5; i++) {
              ctx.beginPath();
              ctx.moveTo(vx, cy);
              ctx.lineTo(
                vx === canvas.width * 0.06 ? canvas.width : 0,
                cy + i * (canvas.height * 0.14)
              );
              ctx.stroke();
            }
          }
        } else if (assistantMode === 'parallel') {
          const step = Math.max(36, Math.round(canvas.height / 14));
          for (let y = step; y < canvas.height; y += step) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
          }
        } else if (assistantMode === 'ellipse') {
          for (const f of [0.18, 0.34, 0.46]) {
            ctx.beginPath();
            ctx.ellipse(cx, cy, canvas.width * f, canvas.height * f * 0.72, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      if (symmetryMode !== 'none') {
        ctx.save();
        ctx.strokeStyle = 'rgba(59,130,246,0.52)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.75;
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        if (symmetryMode === 'mirrorX' || symmetryMode === 'mirrorXY') {
          ctx.beginPath();
          ctx.moveTo(cx, 0);
          ctx.lineTo(cx, canvas.height);
          ctx.stroke();
        }
        if (symmetryMode === 'mirrorXY') {
          ctx.beginPath();
          ctx.moveTo(0, cy);
          ctx.lineTo(canvas.width, cy);
          ctx.stroke();
        }
        if (symmetryMode === 'radial6') {
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI;
            ctx.beginPath();
            ctx.moveTo(cx - Math.cos(ang) * canvas.width, cy - Math.sin(ang) * canvas.height);
            ctx.lineTo(cx + Math.cos(ang) * canvas.width, cy + Math.sin(ang) * canvas.height);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    },
    [
      activeFrameIdx,
      activeProj,
      animFrames,
      animPlaying,
      assistantMode,
      drawLayerStack,
      liveSelectionDraft,
      onionOpacity,
      onionSkin,
      selection,
      symmetryMode,
      timelineOpen,
      wrapAround,
    ]
  );

  useEffect(() => {
    if (mode === 'pixel') renderPixelCanvas();
  }, [mode, renderPixelCanvas]);

  const toCanvasPt = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * canvas.width),
      y: Math.round(((e.clientY - rect.top) / rect.height) * canvas.height),
    };
  };

  const pushHistory = () => {
    if (!activeProj) return;
    setHistory((h) => [...h.slice(-24), structuredClone(activeProj.layers)]);
    setFuture([]);
  };

  const undo = () => {
    if (!activeProj || history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [structuredClone(activeProj.layers), ...f.slice(0, 24)]);
    onUpdatePaintProject(activeProj.id, (p) => ({ ...p, layers: prev }));
  };

  const redo = () => {
    if (!activeProj || future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h.slice(-24), structuredClone(activeProj.layers)]);
    onUpdatePaintProject(activeProj.id, (p) => ({ ...p, layers: next }));
  };

  const handleCanvasPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!activeProj) return;
    if (spaceDown || e.button === 1) {
      e.preventDefault();
      pixelPanDragRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        origPan: { ...pixelPan },
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    const pt = toCanvasPt(e);

    // Selection Tools: Lasso, Marquee, Magic Wand
    if (pixelTool === 'lasso') {
      setLiveSelectionDraft({ kind: 'polygon', points: [pt] });
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (pixelTool === 'marquee') {
      setLiveSelectionDraft({ kind: 'rect', x: pt.x, y: pt.y, w: 0, h: 0 });
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (pixelTool === 'wand') {
      const canvas = canvasRef.current;
      if (!canvas) return;
      renderPixelCanvas(true);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const { data, width, height } = imgData;
      const sx = Math.max(0, Math.min(width - 1, pt.x));
      const sy = Math.max(0, Math.min(height - 1, pt.y));
      const sIdx = (sy * width + sx) * 4;
      const sr = data[sIdx];
      const sg = data[sIdx + 1];
      const sb = data[sIdx + 2];
      const visited = new Uint8Array(width * height);
      const stack = [sx, sy];
      let minX = sx;
      let maxX = sx;
      let minY = sy;
      let maxY = sy;
      const tol = 34;
      while (stack.length > 0) {
        const cy = stack.pop()!;
        const cx = stack.pop()!;
        if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
        const pos = cy * width + cx;
        if (visited[pos]) continue;
        const i = pos * 4;
        if (
          Math.abs(data[i] - sr) <= tol &&
          Math.abs(data[i + 1] - sg) <= tol &&
          Math.abs(data[i + 2] - sb) <= tol
        ) {
          visited[pos] = 1;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;
          stack.push(cx + 1, cy, cx - 1, cy, cx, cy + 1, cx, cy - 1);
        }
      }
      setSelection({
        kind: 'rect',
        x: minX,
        y: minY,
        w: Math.max(4, maxX - minX + 1),
        h: Math.max(4, maxY - minY + 1),
      });
      renderPixelCanvas(false);
      onNotify('Área selecionada pela Varinha Mágica.');
      return;
    }

    const curLayer = activeProj.layers.find((l) => l.id === activeLayerId);
    if (!curLayer || curLayer.isGroup || curLayer.locked) {
      onNotify('Selecione uma camada desbloqueada para pintar.');
      return;
    }

    if (pixelTool === 'pipette' || e.altKey) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const px = ctx.getImageData(
        Math.max(0, Math.min(canvas.width - 1, pt.x)),
        Math.max(0, Math.min(canvas.height - 1, pt.y)),
        1,
        1
      ).data;
      const hex = `#${((1 << 24) + (px[0] << 16) + (px[1] << 8) + px[2]).toString(16).slice(1).toUpperCase()}`;
      selectColorWithHistory(hex);
      onNotify(`Cor capturada: ${hex}`);
      if (pixelTool === 'pipette') setPixelTool('brush');
      return;
    }

    if (pixelTool === 'fill' || pixelTool === 'colorize') {
      const canvas = canvasRef.current;
      if (!canvas) return;
      renderPixelCanvas(true);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const { data, width, height } = imgData;
      const startIdx =
        (Math.max(0, Math.min(height - 1, pt.y)) * width + Math.max(0, Math.min(width - 1, pt.x))) * 4;
      const sr = data[startIdx];
      const sg = data[startIdx + 1];
      const sb = data[startIdx + 2];
      const hex = color.replace('#', '');
      const tr = parseInt(hex.slice(0, 2), 16) || 0;
      const tg = parseInt(hex.slice(2, 4), 16) || 0;
      const tb = parseInt(hex.slice(4, 6), 16) || 0;
      if (Math.abs(sr - tr) < 6 && Math.abs(sg - tg) < 6 && Math.abs(sb - tb) < 6) return;

      const isColorize = pixelTool === 'colorize';
      const tolerance = isColorize ? 58 : 28;
      const visited = new Uint8Array(width * height);
      const stack = [pt.x, pt.y];
      while (stack.length > 0) {
        const cy = stack.pop()!;
        const cx = stack.pop()!;
        if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
        if (selection && !pointInSelection({ x: cx, y: cy }, selection)) continue;
        const pos = cy * width + cx;
        if (visited[pos]) continue;
        const i = pos * 4;
        if (isColorize) {
          const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
          if (lum < 72) continue;
        }
        if (
          Math.abs(data[i] - sr) <= tolerance &&
          Math.abs(data[i + 1] - sg) <= tolerance &&
          Math.abs(data[i + 2] - sb) <= tolerance
        ) {
          visited[pos] = 1;
          data[i] = tr;
          data[i + 1] = tg;
          data[i + 2] = tb;
          data[i + 3] = Math.round(brushOpacity * 255);
          stack.push(cx + 1, cy, cx - 1, cy, cx, cy + 1, cx, cy - 1);
        }
      }
      setFillLayers((prev) => ({ ...prev, [activeLayerId]: imgData }));
      onNotify(isColorize ? 'Colorize Mask aplicado respeitando a lineart.' : 'Área preenchida.');
      return;
    }

    if (e.button === 2) return;
    setPopupPalette(null);
    setLivePoints([pt]);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (pixelPanDragRef.current) {
      setPixelPan({
        x: pixelPanDragRef.current.origPan.x + (e.clientX - pixelPanDragRef.current.clientX),
        y: pixelPanDragRef.current.origPan.y + (e.clientY - pixelPanDragRef.current.clientY),
      });
      return;
    }
    if (liveSelectionDraft) {
      const pt = toCanvasPt(e);
      if (liveSelectionDraft.kind === 'polygon') {
        setLiveSelectionDraft({
          kind: 'polygon',
          points: [...liveSelectionDraft.points, pt],
        });
      } else {
        setLiveSelectionDraft({
          kind: 'rect',
          x: liveSelectionDraft.x,
          y: liveSelectionDraft.y,
          w: pt.x - liveSelectionDraft.x,
          h: pt.y - liveSelectionDraft.y,
        });
      }
      return;
    }
    if (!livePoints || livePoints.length === 0) return;
    const rawPt = toCanvasPt(e);
    const lastPt = livePoints[livePoints.length - 1];
    const nextPt =
      pixelTool === 'brush' && stabilizerPercent > 0
        ? stabilizePoint(lastPt, rawPt, stabilizerPercent)
        : rawPt;
    setLivePoints((prev) => (prev ? [...prev, nextPt] : [nextPt]));
  };

  const handleCanvasPointerUp = () => {
    if (pixelPanDragRef.current) {
      pixelPanDragRef.current = null;
      return;
    }
    if (liveSelectionDraft) {
      if (liveSelectionDraft.kind === 'polygon') {
        if (liveSelectionDraft.points.length >= 3) {
          setSelection(liveSelectionDraft);
        } else {
          setSelection(null);
        }
      } else {
        const nx = liveSelectionDraft.w < 0 ? liveSelectionDraft.x + liveSelectionDraft.w : liveSelectionDraft.x;
        const ny = liveSelectionDraft.h < 0 ? liveSelectionDraft.y + liveSelectionDraft.h : liveSelectionDraft.y;
        const nw = Math.abs(liveSelectionDraft.w);
        const nh = Math.abs(liveSelectionDraft.h);
        if (nw >= 4 && nh >= 4) {
          setSelection({ kind: 'rect', x: nx, y: ny, w: nw, h: nh });
        } else {
          setSelection(null);
        }
      }
      setLiveSelectionDraft(null);
      return;
    }
    if (!activeProj || !livePoints || livePoints.length === 0) {
      setLivePoints(null);
      return;
    }
    pushHistory();
    const stTool: 'brush' | 'eraser' = pixelTool === 'eraser' ? 'eraser' : 'brush';
    const rawFinal =
      smoothingEnabled && stTool === 'brush' && livePoints.length > 2
        ? smoothStrokePoints(livePoints, 1)
        : livePoints;
    const wrappedPoints = wrapAround
      ? rawFinal.map((p) => ({
          x: ((p.x % activeProj.width) + activeProj.width) % activeProj.width,
          y: ((p.y % activeProj.height) + activeProj.height) % activeProj.height,
        }))
      : rawFinal;

    const finalPoints = selection
      ? wrappedPoints.filter((p) => pointInSelection(p, selection))
      : wrappedPoints;

    if (finalPoints.length === 0) {
      setLivePoints(null);
      return;
    }

    const effectiveOpacity = brushOpacity * (brushFlow / 100);
    const symSets = buildSymmetryPointSets(finalPoints, activeProj.width, activeProj.height, symmetryMode);
    const newStrokes = symSets.map((s) => ({
      id: generateId(`pxs${s.suffix}`),
      tool: stTool,
      brushPreset: kritaPresetId,
      color,
      size: brushSize,
      opacity: effectiveOpacity,
      points: s.points,
    }));

    onUpdatePaintProject(activeProj.id, (p) => ({
      ...p,
      layers: p.layers.map((l) =>
        l.id === activeLayerId ? { ...l, strokes: [...l.strokes, ...newStrokes] } : l
      ),
      updatedAt: new Date().toISOString(),
    }));
    setLivePoints(null);
  };

  const handleExportPixelToGallery = async (downloadToo = false) => {
    const canvas = canvasRef.current;
    if (!canvas || !activeProj) return;
    renderPixelCanvas(true);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    renderPixelCanvas(false);
    if (!blob) return;
    if (downloadToo) {
      await downloadImageAsWebp(activeProj.name, canvas);
      onNotify('Imagem exportada em WebP!');
      return;
    }
    await onSaveImageToGallery({
      name: `${activeProj.name}.png`,
      blob,
      mimeType: 'image/png',
      width: activeProj.width,
      height: activeProj.height,
      categories: ['Pintura Pixel'],
    });
  };

  const handleExportSpriteSheet = async () => {
    if (!activeProj || animFrames.length === 0) return;
    const sheet = document.createElement('canvas');
    sheet.width = activeProj.width * animFrames.length;
    sheet.height = activeProj.height;
    const sctx = sheet.getContext('2d');
    if (!sctx) return;

    const temp = document.createElement('canvas');
    temp.width = activeProj.width;
    temp.height = activeProj.height;
    const tctx = temp.getContext('2d');
    if (!tctx) return;

    animFrames.forEach((fr, idx) => {
      tctx.clearRect(0, 0, temp.width, temp.height);
      if (activeProj.bgColor && activeProj.bgColor !== 'transparent' && activeProj.bgColor !== 'none') {
        tctx.fillStyle = activeProj.bgColor;
        tctx.fillRect(0, 0, temp.width, temp.height);
      }
      drawLayerStack(tctx, fr.layers, temp.width, temp.height, { applyWrap: wrapAround });
      sctx.drawImage(temp, idx * activeProj.width, 0);
    });
    await downloadImageAsWebp(`${activeProj.name}_spritesheet_${animFrames.length}f`, sheet);
    onNotify(`Sprite Sheet WebP (${animFrames.length} quadros) exportado!`);
  };

  const vectorProjectAdapter: StudioProject | null = useMemo(() => {
    if (!activeProj) return null;
    const base = createStudioProject(activeProj.id, activeProj.name, '1:1');
    return {
      ...base,
      width: activeProj.width,
      height: activeProj.height,
      bgColor: activeProj.bgColor,
      activeTab: 'vector',
      vectorShapes: activeProj.vectorShapes,
    };
  }, [activeProj]);

  const handleSaveVectorToGallery = async () => {
    if (!activeProj) return;
    const svg = serializeVectorShapesToSvg(
      activeProj.vectorShapes,
      activeProj.width,
      activeProj.height,
      activeProj.bgColor
    );
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    await onSaveImageToGallery({
      name: `${activeProj.name}.svg`,
      blob,
      mimeType: 'image/svg+xml',
      width: activeProj.width,
      height: activeProj.height,
      categories: ['Vetor SVG'],
    });
  };

  const layerGroups = useMemo(
    () => (activeProj?.layers || []).filter((l) => l.isGroup),
    [activeProj?.layers]
  );

  const addNewPaintLayer = () => {
    if (!activeProj) return;
    const nl: VisualPaintLayer = {
      id: generateId('lyr'),
      name: `Camada ${activeProj.layers.filter((l) => !l.isGroup).length + 1}`,
      visible: true,
      opacity: 1,
      blendMode: 'source-over',
      strokes: [],
    };
    onUpdatePaintProject(activeProj.id, (p) => ({
      ...p,
      layers: [nl, ...p.layers],
    }));
    setActiveLayerId(nl.id);
  };

  const addNewLayerGroup = () => {
    if (!activeProj) return;
    const grp: VisualPaintLayer = {
      id: generateId('grp'),
      name: `Grupo ${layerGroups.length + 1}`,
      visible: true,
      opacity: 1,
      blendMode: 'source-over',
      strokes: [],
      isGroup: true,
      collapsed: false,
    };
    onUpdatePaintProject(activeProj.id, (p) => ({
      ...p,
      layers: [grp, ...p.layers],
    }));
  };

  const duplicateActiveLayer = () => {
    if (!activeProj) return;
    const target = activeProj.layers.find((l) => l.id === activeLayerId && !l.isGroup);
    if (!target) return;
    const copy: VisualPaintLayer = {
      ...structuredClone(target),
      id: generateId('lyr'),
      name: `${target.name} (cópia)`,
    };
    const idx = activeProj.layers.findIndex((l) => l.id === target.id);
    onUpdatePaintProject(activeProj.id, (p) => {
      const next = [...p.layers];
      next.splice(Math.max(0, idx), 0, copy);
      return { ...p, layers: next };
    });
    setActiveLayerId(copy.id);
  };

  const stepActiveLayer = (delta: -1 | 1) => {
    if (!activeProj) return;
    const drawables = activeProj.layers.filter((l) => !l.isGroup);
    if (drawables.length <= 1) return;
    const idx = drawables.findIndex((l) => l.id === activeLayerId);
    const nextIdx = Math.max(0, Math.min(drawables.length - 1, (idx < 0 ? 0 : idx) + delta));
    setActiveLayerId(drawables[nextIdx].id);
  };

  const setZoomTo100 = () => {
    const targetZoom = Math.max(0.2, Math.min(6, +(1 / Math.max(0.1, pixelFit.scale)).toFixed(3)));
    setPixelZoom(targetZoom);
    setPixelPan({ x: 0, y: 0 });
  };

  // Authentic Krita keyboard shortcuts in Pixel mode (fresh ref avoids stale closures)
  const kritaHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  kritaHandlerRef.current = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (e.code === 'Space' && !e.repeat) {
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      e.preventDefault();
      setSpaceDown(true);
      return;
    }

    const action = resolveKritaPixelShortcut({
      key: e.key,
      code: e.code,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      repeat: e.repeat,
      targetTagName: target?.tagName,
      targetIsContentEditable: target?.isContentEditable,
    });
    if (!action) return;

    if (action.type === 'clearSelection' && !selection) return;
    if (action.type === 'deselect' && !selection && !popupPalette) return;

    e.preventDefault();

    switch (action.type) {
      case 'tool':
        setPixelTool(action.tool);
        break;
      case 'toggleEraser':
        setPixelTool((curr) => (curr === 'eraser' ? 'brush' : 'eraser'));
        break;
      case 'brushSize':
        setBrushSize((s) => stepBrushSize(s, action.direction));
        break;
      case 'brushOpacity':
        setBrushOpacity((op) => stepBrushOpacity(op, action.delta));
        break;
      case 'colorValue':
        selectColorWithHistory(adjustHexLightness(color, action.delta));
        break;
      case 'swapColor': {
        const prevPrimary = color;
        selectColorWithHistory(secondaryColor);
        setSecondaryColor(prevPrimary);
        break;
      }
      case 'resetColor':
        selectColorWithHistory('#000000');
        setSecondaryColor('#FFFFFF');
        break;
      case 'prevPreset':
        selectBrushPreset(prevPresetIdRef.current);
        break;
      case 'toggleWrap':
        setWrapAround((v) => !v);
        break;
      case 'cycleSymmetry':
        setSymmetryMode((v) =>
          v === 'none'
            ? 'mirrorX'
            : v === 'mirrorX'
            ? 'mirrorXY'
            : v === 'mirrorXY'
            ? 'radial6'
            : 'none'
        );
        break;
      case 'cycleAssistant':
        setAssistantMode((v) =>
          v === 'none'
            ? 'persp1'
            : v === 'persp1'
            ? 'persp2'
            : v === 'persp2'
            ? 'parallel'
            : v === 'parallel'
            ? 'ellipse'
            : 'none'
        );
        break;
      case 'toggleTimeline':
        setTimelineOpen((v) => !v);
        break;
      case 'toggleRef':
        setRefPopupOpen((v) => !v);
        break;
      case 'undo':
        undo();
        break;
      case 'redo':
        redo();
        break;
      case 'zoom':
        if (action.mode === 'in') setPixelZoom((z) => Math.min(6, +(z * 1.15).toFixed(2)));
        else if (action.mode === 'out') setPixelZoom((z) => Math.max(0.2, +(z / 1.15).toFixed(2)));
        else if (action.mode === '100') setZoomTo100();
        else resetPixelViewport();
        break;
      case 'deselect':
        setSelection(null);
        setPopupPalette(null);
        break;
      case 'clearSelection':
        clearInsideSelection();
        break;
      case 'newLayer':
        addNewPaintLayer();
        break;
      case 'newGroup':
        addNewLayerGroup();
        break;
      case 'duplicateLayer':
        duplicateActiveLayer();
        break;
      case 'stepLayer':
        stepActiveLayer(action.delta);
        break;
      case 'stepFrame':
        if (animFrames.length > 1) {
          switchToFrame(Math.max(0, Math.min(animFrames.length - 1, activeFrameIdx + action.delta)));
        }
        break;
    }
  };

  useEffect(() => {
    if (mode !== 'pixel') return;
    const onKeyDown = (e: KeyboardEvent) => kritaHandlerRef.current(e);
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [mode]);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-transparent">
      {/* Unified Mode & Project Bar */}
      <div className="px-3.5 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
            <AccessibleTooltip content="Pintura digital e animação quadro a quadro" side="bottom">
              <button
                type="button"
                onClick={() => setMode('pixel')}
                aria-label="Quadro em Pixel"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  mode === 'pixel'
                    ? 'bg-[#EF4444]/18 text-[#EF4444] border border-[#EF4444]/40'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] border border-transparent'
                }`}
              >
                <Brush className="w-3.5 h-3.5" />
                <span className="cg-legend">Pixel</span>
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Desenho vetorial preciso em SVG" side="bottom">
              <button
                type="button"
                onClick={() => setMode('vector')}
                aria-label="Quadro em Vetor"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  mode === 'vector'
                    ? 'bg-[#10B981]/18 text-[#10B981] border border-[#10B981]/40'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] border border-transparent'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span className="cg-legend">Vetor</span>
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content={`Criador de Personagem com escultura 2D (${totalAvatarOpts}+ opções)`} side="bottom">
              <button
                type="button"
                onClick={() => setMode('personagem')}
                aria-label="Criador de Personagem"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  mode === 'personagem'
                    ? 'bg-[#F59E0B]/18 text-[#F59E0B] border border-[#F59E0B]/40'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] border border-transparent'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="cg-legend">Personagem</span>
              </button>
            </AccessibleTooltip>
          </div>
        </div>

        {mode !== 'personagem' && activeProj && (
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={activeProj.id}
              onChange={(e) => onSelectPaintProject(e.target.value)}
              aria-label="Projeto de desenho"
              className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
            >
              {paintProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.width}×{p.height})
                </option>
              ))}
            </select>
            <AccessibleTooltip content="Criar novo quadro de arte" side="bottom">
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                aria-label="Criar novo quadro"
                className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>

            {mode === 'pixel' ? (
              <>
                <AccessibleTooltip content="Baixar imagem em WebP" side="bottom">
                  <button
                    type="button"
                    onClick={() => void handleExportPixelToGallery(true)}
                    aria-label="Baixar imagem WebP"
                    className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </AccessibleTooltip>
                <AccessibleTooltip content="Salvar arte na Galeria" side="bottom">
                  <button
                    type="button"
                    onClick={() => void handleExportPixelToGallery(false)}
                    aria-label="Salvar na Galeria"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span className="cg-legend">Salvar</span>
                  </button>
                </AccessibleTooltip>
              </>
            ) : (
              <AccessibleTooltip content="Salvar vetor SVG na Galeria" side="bottom">
                <button
                  type="button"
                  onClick={() => void handleSaveVectorToGallery()}
                  aria-label="Salvar SVG na Galeria"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span className="cg-legend">Salvar SVG</span>
                </button>
              </AccessibleTooltip>
            )}
          </div>
        )}
      </div>

      {/* Pixel Mode */}
      {mode === 'pixel' && activeProj && (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left Tools (Krita shortcuts in tooltips & aria-pressed states) */}
          <aside className="w-14 shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-surface)] p-2 flex flex-col items-center gap-1.5 overflow-y-auto">
            {[
              { id: 'brush' as const, icon: Brush, label: 'Pincel (B)' },
              { id: 'eraser' as const, icon: Eraser, label: 'Borracha (E)' },
              { id: 'pipette' as const, icon: Pipette, label: 'Conta-gotas (P / Alt+Clique)' },
              { id: 'fill' as const, icon: PaintBucket, label: 'Balde de tinta (F)' },
              { id: 'colorize' as const, icon: Wand2, label: 'Colorize Mask (G)' },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <AccessibleTooltip key={t.id} content={t.label} side="right">
                  <button
                    type="button"
                    aria-label={t.label}
                    aria-pressed={pixelTool === t.id}
                    onClick={() => setPixelTool(t.id)}
                    className={`p-2 rounded-xl transition-colors ${
                      pixelTool === t.id
                        ? 'bg-[var(--cg-accent)] text-white'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                </AccessibleTooltip>
              );
            })}

            <div className="w-6 border-t border-[var(--cg-border)] my-0.5" />

            {/* Selection Tools */}
            {[
              { id: 'lasso' as const, icon: Lasso, label: 'Seleção de Laço (S)' },
              { id: 'marquee' as const, icon: BoxSelect, label: 'Seleção Retangular (Ctrl+R)' },
              { id: 'wand' as const, icon: WandSparkles, label: 'Varinha Mágica (Q)' },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <AccessibleTooltip key={t.id} content={t.label} side="right">
                  <button
                    type="button"
                    aria-label={t.label}
                    aria-pressed={pixelTool === t.id}
                    onClick={() => setPixelTool(t.id)}
                    className={`p-2 rounded-xl transition-colors ${
                      pixelTool === t.id
                        ? 'bg-[var(--cg-accent)] text-white'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                </AccessibleTooltip>
              );
            })}

            <div className="w-6 border-t border-[var(--cg-border)] my-0.5" />

            <AccessibleTooltip
              content={`Simetria instantânea (M): ${
                symmetryMode === 'none'
                  ? 'Desativada'
                  : symmetryMode === 'mirrorX'
                  ? 'Espelho X'
                  : symmetryMode === 'mirrorXY'
                  ? 'Espelho X+Y'
                  : 'Mandala 6 eixos'
              }`}
              side="right"
            >
              <button
                type="button"
                aria-label="Alternar simetria (M)"
                aria-pressed={symmetryMode !== 'none'}
                onClick={() =>
                  setSymmetryMode((v) =>
                    v === 'none'
                      ? 'mirrorX'
                      : v === 'mirrorX'
                      ? 'mirrorXY'
                      : v === 'mirrorXY'
                      ? 'radial6'
                      : 'none'
                  )
                }
                className={`p-2 rounded-xl ${
                  symmetryMode !== 'none'
                    ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <FlipHorizontal2 className="w-4 h-4" />
              </button>
            </AccessibleTooltip>

            <AccessibleTooltip
              content={`Assistentes e Réguas (H): ${assistantMode === 'none' ? 'Desativado' : assistantMode}`}
              side="right"
            >
              <button
                type="button"
                aria-label="Alternar assistente de perspectiva e réguas (H)"
                aria-pressed={assistantMode !== 'none'}
                onClick={() =>
                  setAssistantMode((v) =>
                    v === 'none'
                      ? 'persp1'
                      : v === 'persp1'
                      ? 'persp2'
                      : v === 'persp2'
                      ? 'parallel'
                      : v === 'parallel'
                      ? 'ellipse'
                      : 'none'
                  )
                }
                className={`p-2 rounded-xl ${
                  assistantMode !== 'none'
                    ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <Compass className="w-4 h-4" />
              </button>
            </AccessibleTooltip>

            <AccessibleTooltip
              content={wrapAround ? 'Textura contínua ativada (W)' : 'Ativar modo Wrap-Around contínuo (W)'}
              side="right"
            >
              <button
                type="button"
                aria-label="Modo Wrap-Around (W)"
                aria-pressed={wrapAround}
                onClick={() => setWrapAround((v) => !v)}
                className={`p-2 rounded-xl ${
                  wrapAround
                    ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <Grid className="w-4 h-4" />
              </button>
            </AccessibleTooltip>

            <AccessibleTooltip content="Linha do tempo de animação por quadros (T)" side="right">
              <button
                type="button"
                aria-label="Animação por quadros (T)"
                aria-pressed={timelineOpen}
                onClick={() => setTimelineOpen((v) => !v)}
                className={`p-2 rounded-xl ${
                  timelineOpen
                    ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <Film className="w-4 h-4" />
              </button>
            </AccessibleTooltip>

            {/* Discreet Reference Image Pop-up Toggle */}
            <AccessibleTooltip content="Imagem de referência da Galeria (R)" side="right">
              <button
                type="button"
                aria-label="Imagem de referência da Galeria (R)"
                aria-pressed={refPopupOpen}
                onClick={() => setRefPopupOpen((v) => !v)}
                className={`p-2 rounded-xl ${
                  refPopupOpen
                    ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>
            </AccessibleTooltip>

            <div className="w-6 border-t border-[var(--cg-border)] my-0.5" />

            <AccessibleTooltip content="Desfazer traço (Ctrl+Z)" side="right">
              <button
                type="button"
                disabled={history.length === 0}
                onClick={undo}
                aria-label="Desfazer (Ctrl+Z)"
                className="p-2 rounded-xl text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] disabled:opacity-35"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Refazer traço (Ctrl+Shift+Z)" side="right">
              <button
                type="button"
                disabled={future.length === 0}
                onClick={redo}
                aria-label="Refazer (Ctrl+Shift+Z)"
                className="p-2 rounded-xl text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] disabled:opacity-35"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </AccessibleTooltip>
          </aside>

          {/* Canvas Center + Enhanced Frame Animation Dock */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#0A0E14] relative">
            <ReferenceImagePopup
              open={refPopupOpen}
              onClose={() => setRefPopupOpen(false)}
              galleryItems={galleryItems}
            />

            {/* Floating Active Selection Action Bar */}
            {selection && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--cg-surface)]/95 border border-[var(--cg-accent)]/50 shadow-xl text-[11px]">
                <span className="text-[var(--cg-accent-text)] font-semibold">Seleção ativa</span>
                <span className="text-[var(--cg-ink-muted)]">· Pintura recortada dentro</span>
                <button
                  type="button"
                  onClick={clearInsideSelection}
                  className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 font-medium"
                >
                  Limpar área
                </button>
                <button
                  type="button"
                  onClick={() => setSelection(null)}
                  className="px-2 py-0.5 rounded bg-white/10 text-[var(--cg-ink)] hover:bg-white/20"
                >
                  Desmarcar
                </button>
              </div>
            )}

            <div
              ref={pixelStageRef}
              onWheel={(e) => {
                e.preventDefault();
                const stage = pixelStageRef.current;
                if (!stage) return;
                const rect = stage.getBoundingClientRect();
                const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
                const nextZoom = Math.max(0.2, Math.min(6, Number((pixelZoom * factor).toFixed(3))));
                if (nextZoom === pixelZoom) return;
                const nextPan = computePointerZoomPan({
                  offsetFromCenterX: e.clientX - (rect.left + rect.width / 2),
                  offsetFromCenterY: e.clientY - (rect.top + rect.height / 2),
                  currentZoom: pixelZoom,
                  nextZoom,
                  currentPan: pixelPan,
                });
                setPixelZoom(nextZoom);
                setPixelPan({ x: Math.round(nextPan.x), y: Math.round(nextPan.y) });
              }}
              onPointerDown={(e) => {
                if ((spaceDown || e.button === 1) && e.target === e.currentTarget) {
                  e.preventDefault();
                  pixelPanDragRef.current = {
                    clientX: e.clientX,
                    clientY: e.clientY,
                    origPan: { ...pixelPan },
                  };
                  e.currentTarget.setPointerCapture(e.pointerId);
                }
              }}
              onPointerMove={(e) => {
                if (pixelPanDragRef.current && e.target === e.currentTarget) {
                  setPixelPan({
                    x: pixelPanDragRef.current.origPan.x + (e.clientX - pixelPanDragRef.current.clientX),
                    y: pixelPanDragRef.current.origPan.y + (e.clientY - pixelPanDragRef.current.clientY),
                  });
                }
              }}
              onPointerUp={() => {
                pixelPanDragRef.current = null;
              }}
              className={`flex-1 flex items-center justify-center overflow-hidden relative select-none ${
                spaceDown ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
            >
              <div
                style={{
                  width: `${pixelFit.width}px`,
                  height: `${pixelFit.height}px`,
                  transform: `translate(${pixelPan.x}px, ${pixelPan.y}px) scale(${pixelZoom})`,
                  transformOrigin: 'center center',
                  border: '1.5px solid rgba(255, 255, 255, 0.34)',
                  boxShadow: '0 22px 60px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(15, 23, 42, 0.9)',
                  ...(!activeProj.bgColor ||
                  activeProj.bgColor === 'transparent' ||
                  activeProj.bgColor === 'none'
                    ? CHECKERBOARD_STYLE
                    : { backgroundColor: activeProj.bgColor }),
                }}
                className="relative shrink-0 rounded-md overflow-hidden"
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    const rect = pixelStageRef.current?.getBoundingClientRect();
                    const rx = rect ? e.clientX - rect.left : e.clientX;
                    const ry = rect ? e.clientY - rect.top : e.clientY;
                    setPopupPalette({ x: Math.max(16, rx), y: Math.max(16, ry) });
                  }}
                  style={{
                    width: '100%',
                    height: '100%',
                    imageRendering: activeProj.width <= 128 ? 'pixelated' : 'auto',
                  }}
                  className={`block touch-none ${
                    spaceDown ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
                  }`}
                />
              </div>

              {/* Bottom-Center Zoom & Artboard Capsule */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--bg-surface-elevated)]/95 border border-[var(--border-subtle)] shadow-[var(--shadow-elevated)] text-[11px] font-mono text-[var(--text-secondary)] backdrop-blur-md">
                <AccessibleTooltip content="Diminuir zoom (-)" side="top">
                  <button
                    type="button"
                    onClick={() => setPixelZoom((z) => Math.max(0.2, +(z / 1.15).toFixed(2)))}
                    aria-label="Diminuir zoom (-)"
                    className="w-6 h-6 flex items-center justify-center rounded-full hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                </AccessibleTooltip>
                <AccessibleTooltip content="Zoom 100% (1)" side="top">
                  <button
                    type="button"
                    onClick={setZoomTo100}
                    aria-label="Zoom 100% (1)"
                    className="px-1.5 tabular-nums font-medium text-[var(--text-primary)] min-w-[44px] text-center rounded-full hover:bg-[var(--hover-tint)] cursor-pointer"
                  >
                    {Math.round(pixelFit.scale * pixelZoom * 100)}%
                  </button>
                </AccessibleTooltip>
                <AccessibleTooltip content="Aumentar zoom (+)" side="top">
                  <button
                    type="button"
                    onClick={() => setPixelZoom((z) => Math.min(6, +(z * 1.15).toFixed(2)))}
                    aria-label="Aumentar zoom (+)"
                    className="w-6 h-6 flex items-center justify-center rounded-full hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </AccessibleTooltip>
                <div className="w-px h-3.5 bg-[var(--border-subtle)] mx-0.5" />
                <AccessibleTooltip content="Ajustar prancheta à tela (2 / Ctrl+0)" side="top">
                  <button
                    type="button"
                    onClick={resetPixelViewport}
                    aria-label="Ajustar à tela (2)"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full hover:bg-[var(--hover-tint)] text-[11px] font-sans font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Ajustar</span>
                  </button>
                </AccessibleTooltip>
                <span className="hidden sm:inline text-[10px] tabular-nums opacity-70 px-1">
                  {activeProj.width}×{activeProj.height}
                </span>
                <div className="w-px h-3.5 bg-[var(--border-subtle)]" />
                <AccessibleTooltip content="Alternar fundo da prancheta" side="top">
                  <button
                    type="button"
                    onClick={() => {
                      const nextBg =
                        !activeProj.bgColor || activeProj.bgColor === 'transparent'
                          ? '#FFFFFF'
                          : activeProj.bgColor.toUpperCase() === '#FFFFFF'
                          ? '#18202C'
                          : 'transparent';
                      onUpdatePaintProject(activeProj.id, (p) => ({ ...p, bgColor: nextBg }));
                    }}
                    aria-label="Alternar fundo da prancheta"
                    className="px-2 py-0.5 rounded-full hover:bg-[var(--hover-tint)] text-[11px] font-sans font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    {!activeProj.bgColor || activeProj.bgColor === 'transparent'
                      ? 'Transp.'
                      : activeProj.bgColor.toUpperCase() === '#FFFFFF'
                      ? 'Claro'
                      : 'Escuro'}
                  </button>
                </AccessibleTooltip>
              </div>

              {/* Floating Right-Click Pop-up Palette */}
              {popupPalette && (
                <div
                  style={{ left: popupPalette.x, top: popupPalette.y }}
                  className="absolute z-30 -translate-x-1/2 -translate-y-1/2 w-56 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-md shadow-2xl p-3 space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--cg-ink)]">Paleta Rápida</span>
                    <button
                      type="button"
                      onClick={() => setPopupPalette(null)}
                      className="p-0.5 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                      aria-label="Fechar paleta rápida"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {KRITA_PALETTE.map((hex) => (
                      <button
                        key={`pop-${hex}`}
                        type="button"
                        onClick={() => {
                          selectColorWithHistory(hex);
                          setPopupPalette(null);
                        }}
                        className="h-5 rounded border border-white/20"
                        style={{ backgroundColor: hex }}
                        aria-label={`Cor ${hex}`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1 border-t border-[var(--cg-border)]">
                    {KRITA_BRUSH_PRESETS.slice(0, 6).map((p) => (
                      <button
                        key={`fav-${p.id}`}
                        type="button"
                        onClick={() => {
                          setKritaPresetId(p.id);
                          setBrushFlow(p.flow);
                          setPixelTool('brush');
                          setPopupPalette(null);
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] border ${
                          kritaPresetId === p.id
                            ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent)]'
                            : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                        }`}
                      >
                        {p.label.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Enhanced Frame-by-Frame 2D Animation Timeline Dock */}
            {timelineOpen && (
              <div className="shrink-0 border-t border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 py-2 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <AccessibleTooltip content={animPlaying ? 'Pausar animação' : 'Reproduzir animação'} side="top">
                      <button
                        type="button"
                        onClick={() => setAnimPlaying((v) => !v)}
                        aria-label={animPlaying ? 'Pausar' : 'Reproduzir'}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--cg-accent)] text-white font-medium"
                      >
                        {animPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{animPlaying ? 'Pausar' : 'Play'}</span>
                      </button>
                    </AccessibleTooltip>
                    <AccessibleTooltip
                      content={animLoopMode === 'loop' ? 'Loop contínuo · Clique para Ping-Pong' : 'Ping-Pong (vai e volta) · Clique para Loop'}
                      side="top"
                    >
                      <button
                        type="button"
                        onClick={() => setAnimLoopMode((m) => (m === 'loop' ? 'pingpong' : 'loop'))}
                        aria-label="Alternar modo de repetição"
                        className="p-1.5 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                      >
                        {animLoopMode === 'loop' ? (
                          <Repeat className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                        )}
                      </button>
                    </AccessibleTooltip>
                    <AccessibleTooltip content="Adicionar quadro em branco" side="top">
                      <button
                        type="button"
                        onClick={() => addAnimFrame(false)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                      >
                        <Plus className="w-3 h-3" /> Quadro
                      </button>
                    </AccessibleTooltip>
                    <AccessibleTooltip content="Duplicar quadro atual" side="top">
                      <button
                        type="button"
                        onClick={() => addAnimFrame(true)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                      >
                        <Copy className="w-3 h-3" /> Duplicar
                      </button>
                    </AccessibleTooltip>
                    {animFrames.length > 1 && (
                      <AccessibleTooltip content="Remover quadro atual" side="top">
                        <button
                          type="button"
                          onClick={deleteAnimFrame}
                          aria-label="Remover quadro atual"
                          className="p-1.5 rounded-md border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </AccessibleTooltip>
                    )}
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--cg-ink-muted)] ml-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={onionSkin}
                        onChange={(e) => setOnionSkin(e.target.checked)}
                        className="accent-[var(--cg-accent)]"
                      />
                      <span>Onion Skin</span>
                    </label>
                    {onionSkin && (
                      <input
                        type="range"
                        min={10}
                        max={70}
                        value={onionOpacity}
                        onChange={(e) => setOnionOpacity(Number(e.target.value))}
                        aria-label="Opacidade do Onion Skin"
                        className="w-16 accent-[var(--cg-accent)]"
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      value={animFps}
                      onChange={(e) => setAnimFps(Number(e.target.value) as 4 | 6 | 8 | 12 | 16 | 24)}
                      aria-label="FPS da animação"
                      className="px-2 py-1 rounded-md bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] tabular-nums"
                    >
                      {[4, 6, 8, 12, 16, 24].map((fps) => (
                        <option key={fps} value={fps}>
                          {fps} FPS
                        </option>
                      ))}
                    </select>
                    <AccessibleTooltip content="Exportar todos os quadros unidos em Sprite Sheet WebP" side="top">
                      <button
                        type="button"
                        onClick={() => void handleExportSpriteSheet()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                      >
                        <Download className="w-3 h-3" /> Sprite Sheet
                      </button>
                    </AccessibleTooltip>
                  </div>
                </div>

                {/* Visual Frame Strip with Live Thumbnails, Reorder & Hold */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {animFrames.map((fr, idx) => {
                    const isCurrent = idx === activeFrameIdx;
                    return (
                      <div
                        key={fr.id}
                        onClick={() => switchToFrame(idx)}
                        className={`shrink-0 p-1.5 rounded-lg border cursor-pointer transition-all space-y-1 ${
                          isCurrent
                            ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] shadow-sm'
                            : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)]/40'
                        }`}
                      >
                        <FrameThumb
                          layers={fr.layers}
                          width={activeProj.width}
                          height={activeProj.height}
                          bgColor={activeProj.bgColor}
                        />
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span className="font-mono font-semibold text-[var(--cg-ink)]">#{idx + 1}</span>
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAnimFrames((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, hold: (item.hold % 4) + 1 } : item
                                  )
                                );
                              }}
                              title="Duração do quadro (clique para alternar 1x a 4x)"
                              className="px-1 rounded bg-black/25 text-[var(--cg-ink-muted)] hover:text-white font-mono"
                            >
                              {fr.hold}x
                            </button>
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveAnimFrame(idx, -1);
                                }}
                                aria-label="Mover quadro para esquerda"
                                className="p-0.5 text-[var(--cg-ink-muted)] hover:text-white"
                              >
                                <ArrowLeft className="w-2.5 h-2.5" />
                              </button>
                            )}
                            {idx < animFrames.length - 1 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveAnimFrame(idx, 1);
                                }}
                                aria-label="Mover quadro para direita"
                                className="p-0.5 text-[var(--cg-ink-muted)] hover:text-white"
                              >
                                <ArrowRight className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Inspector: Collapsible Pincéis, Clean Sliders, Chromatic Triangle, Layer Groups */}
          <CollapsibleInspectorPanel
            title="Pincéis & Camadas"
            side="right"
            widthClass="w-80"
            storageKey="odira_panel_pixel"
          >
            <div className="p-3.5 space-y-4 text-xs">
              {/* Collapsible Brushes Section (collapsed by default) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => setBrushesOpen((v) => !v)}
                    aria-expanded={brushesOpen}
                    className="flex items-center gap-1.5 font-semibold text-[var(--cg-ink)] hover:text-[var(--cg-accent)] transition-colors"
                  >
                    {brushesOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                    )}
                    <Brush className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
                    <span>Pincéis</span>
                    <span className="ml-1 px-1.5 py-0.5 rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[10px] font-normal text-[var(--cg-ink-muted)] truncate max-w-[110px]">
                      {activeBrushMeta.label}
                    </span>
                  </button>
                  <AccessibleTooltip content="Importar pacote de pincéis .abr ou .bundle" side="left">
                    <button
                      type="button"
                      onClick={() => brushImportRef.current?.click()}
                      aria-label="Importar pincéis"
                      className="p-1 rounded border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      <Upload className="w-3 h-3" />
                    </button>
                  </AccessibleTooltip>
                  <input
                    ref={brushImportRef}
                    type="file"
                    accept=".abr,.bundle,.kpp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const cleanName = f.name.replace(/\.[^.]+$/, '');
                        setCustomBrushes((prev) => [
                          ...prev,
                          { id: generateId('cbr'), label: cleanName, hardness: 75, flow: 85 },
                        ]);
                        onNotify(`Pacote de pincel "${cleanName}" importado.`);
                      }
                      e.target.value = '';
                    }}
                  />
                </div>

                {brushesOpen && (
                  <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                    {KRITA_BRUSH_PRESETS.map((p) => {
                      const isSelected = p.id === kritaPresetId;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => selectBrushPreset(p.id)}
                          className={`px-2 py-1.5 rounded-lg border text-left transition-all flex flex-col gap-0.5 ${
                            isSelected
                              ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent)] font-semibold'
                              : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                          }`}
                        >
                          <span className="truncate text-[11px]">{p.label}</span>
                          <span className="text-[9px] text-[var(--cg-ink-muted)] opacity-75">
                            Dureza {p.hardness}% · Fluxo {p.flow}%
                          </span>
                        </button>
                      );
                    })}
                    {customBrushes.map((cb) => (
                      <button
                        key={cb.id}
                        type="button"
                        onClick={() => {
                          setBrushFlow(cb.flow);
                          setPixelTool('brush');
                          onNotify(`Pincel importado "${cb.label}" selecionado.`);
                        }}
                        className="px-2 py-1.5 rounded-lg border border-dashed border-[var(--cg-accent)]/60 bg-[var(--cg-surface-soft)] text-left flex flex-col gap-0.5"
                      >
                        <span className="truncate text-[11px] text-[var(--cg-ink)]">{cb.label}</span>
                        <span className="text-[9px] text-[var(--cg-ink-muted)]">
                          Importado · Fluxo {cb.flow}%
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Clean Sliders (no parentheses) */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--cg-border)]">
                <div className="space-y-1">
                  <label className="flex justify-between text-[var(--cg-ink-muted)]">
                    <span>Espessura</span>
                    <span className="font-mono tabular-nums">{brushSize}px</span>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={96}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-full accent-[var(--cg-accent)]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="flex justify-between text-[var(--cg-ink-muted)]">
                    <span>Fluxo de Tinta</span>
                    <span className="font-mono tabular-nums">{brushFlow}%</span>
                  </label>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={brushFlow}
                    onChange={(e) => setBrushFlow(Number(e.target.value))}
                    onDoubleClick={() => setBrushFlow(85)}
                    style={{ ['--slider-progress' as string]: `${((brushFlow - 5) / 95) * 100}%` }}
                    className="odira-range"
                  />
                </div>

                <div className="space-y-1">
                  <label className="flex justify-between text-[var(--text-secondary)]">
                    <span>Opacidade do Traço</span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">
                      {Math.round(brushOpacity * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(brushOpacity * 100)}
                    onChange={(e) => setBrushOpacity(Number(e.target.value) / 100)}
                    onDoubleClick={() => setBrushOpacity(1)}
                    style={{
                      ['--slider-progress' as string]: `${((Math.round(brushOpacity * 100) - 10) / 90) * 100}%`,
                    }}
                    className="odira-range"
                  />
                </div>

                <div className="space-y-1">
                  <label className="flex justify-between text-[var(--text-secondary)]">
                    <span>Estabilizador</span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">
                      {stabilizerPercent}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={85}
                    value={stabilizerPercent}
                    onChange={(e) => setStabilizerPercent(Number(e.target.value))}
                    onDoubleClick={() => setStabilizerPercent(30)}
                    style={{ ['--slider-progress' as string]: `${(stabilizerPercent / 85) * 100}%` }}
                    className="odira-range"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={smoothingEnabled}
                    onChange={(e) => setSmoothingEnabled(e.target.checked)}
                    className="rounded border-[var(--border-subtle)] accent-[var(--accent-primary)]"
                  />
                  <span>Suavização Inteligente</span>
                </label>
              </div>

              {/* Embedded Chromatic Triangle Color Picker */}
              <div className="space-y-2.5 pt-2.5 border-t border-[var(--border-subtle)]">
                <div className="font-semibold text-[var(--text-primary)] flex items-center justify-between">
                  <span>Cor & Paleta</span>
                  <div className="flex items-center gap-1.5">
                    <AccessibleTooltip content="Trocar cor primária e secundária (X) · Resetar (D) · Escurecer/Clarear (K/L)" side="top">
                      <button
                        type="button"
                        aria-label="Trocar cor primária e secundária (X)"
                        onClick={() => {
                          const prev = color;
                          selectColorWithHistory(secondaryColor);
                          setSecondaryColor(prev);
                        }}
                        className="relative w-6 h-4 cursor-pointer"
                      >
                        <span
                          className="absolute right-0 bottom-0 w-3 h-3 rounded-full border border-white/30"
                          style={{ backgroundColor: secondaryColor }}
                        />
                        <span
                          className="absolute left-0 top-0 w-3.5 h-3.5 rounded-full border border-white shadow"
                          style={{ backgroundColor: color }}
                        />
                      </button>
                    </AccessibleTooltip>
                    <span className="font-mono tabular-nums text-[10px] text-[var(--text-secondary)] uppercase">
                      {color}
                    </span>
                  </div>
                </div>
                <ChromaticTrianglePicker
                  color={color}
                  onChange={selectColorWithHistory}
                  size={172}
                />
                {recentColors.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {recentColors.map((hex) => (
                      <button
                        key={`rec-sw-${hex}`}
                        type="button"
                        aria-label={`Cor recente ${hex}`}
                        onClick={() => selectColorWithHistory(hex)}
                        className={`w-5 h-5 rounded-full border transition-transform ${
                          color.toLowerCase() === hex.toLowerCase()
                            ? 'ring-2 ring-[var(--cg-accent)] scale-110 border-white'
                            : 'border-white/20 hover:scale-110'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 pt-2.5 border-t border-[var(--border-subtle)]">
                <label className="flex items-center justify-between text-[var(--text-secondary)]">
                  <span>Fundo da tela</span>
                  <input
                    type="color"
                    value={/^#[0-9a-f]{6}$/i.test(activeProj.bgColor) ? activeProj.bgColor : '#FFFFFF'}
                    onChange={(e) =>
                      onUpdatePaintProject(activeProj.id, (p) => ({ ...p, bgColor: e.target.value }))
                    }
                    className="w-7 h-6 rounded cursor-pointer border border-[var(--border-subtle)]"
                  />
                </label>
              </div>

              {/* Layers & Layer Groups Panel */}
              <div className="pt-2.5 pb-6 border-t border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> Camadas
                  </span>
                  <div className="flex items-center gap-1">
                    <AccessibleTooltip content="Criar grupo de camadas (Ctrl+G)" side="top">
                      <button
                        type="button"
                        onClick={addNewLayerGroup}
                        aria-label="Criar grupo de camadas (Ctrl+G)"
                        className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] text-[var(--text-primary)] cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                      </button>
                    </AccessibleTooltip>
                    <AccessibleTooltip content="Adicionar nova camada (Insert)" side="top">
                      <button
                        type="button"
                        onClick={addNewPaintLayer}
                        aria-label="Adicionar nova camada (Insert)"
                        className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] text-[var(--text-primary)] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </AccessibleTooltip>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {activeProj.layers.map((layer, idx) => {
                    const parentGroup = layer.groupId
                      ? activeProj.layers.find((g) => g.id === layer.groupId && g.isGroup)
                      : undefined;
                    if (parentGroup?.collapsed) return null;

                    const isActive = layer.id === activeLayerId;

                    if (layer.isGroup) {
                      const childCount = activeProj.layers.filter((c) => c.groupId === layer.id).length;
                      return (
                        <div
                          key={layer.id}
                          className="p-2 rounded-xl border border-[var(--cg-accent)]/35 bg-[var(--cg-accent-soft)]/50 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdatePaintProject(activeProj.id, (p) => ({
                                  ...p,
                                  layers: p.layers.map((l) =>
                                    l.id === layer.id ? { ...l, collapsed: !l.collapsed } : l
                                  ),
                                }))
                              }
                              className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
                            >
                              {layer.collapsed ? (
                                <Folder className="w-3.5 h-3.5 text-[var(--cg-accent)] shrink-0" />
                              ) : (
                                <FolderOpen className="w-3.5 h-3.5 text-[var(--cg-accent)] shrink-0" />
                              )}
                              <span className="truncate text-[11px] font-semibold text-[var(--cg-ink)]">
                                {layer.name}
                              </span>
                              <span className="text-[10px] text-[var(--cg-ink-muted)] font-mono">
                                ({childCount})
                              </span>
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              <AccessibleTooltip content={layer.visible ? 'Ocultar grupo' : 'Mostrar grupo'} side="top">
                                <button
                                  type="button"
                                  aria-label="Alternar visibilidade do grupo"
                                  onClick={() =>
                                    onUpdatePaintProject(activeProj.id, (p) => ({
                                      ...p,
                                      layers: p.layers.map((l) =>
                                        l.id === layer.id ? { ...l, visible: !l.visible } : l
                                      ),
                                    }))
                                  }
                                  className="p-0.5 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                                >
                                  {layer.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 opacity-40" />}
                                </button>
                              </AccessibleTooltip>
                              <AccessibleTooltip content="Remover grupo (mantém camadas)" side="top">
                                <button
                                  type="button"
                                  aria-label="Remover grupo"
                                  onClick={() =>
                                    onUpdatePaintProject(activeProj.id, (p) => ({
                                      ...p,
                                      layers: p.layers
                                        .filter((l) => l.id !== layer.id)
                                        .map((l) =>
                                          l.groupId === layer.id ? { ...l, groupId: undefined } : l
                                        ),
                                    }))
                                  }
                                  className="p-0.5 text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </AccessibleTooltip>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={layer.id}
                        onClick={() => setActiveLayerId(layer.id)}
                        className={`p-2.5 rounded-xl border cursor-pointer space-y-2 transition-all ${
                          layer.groupId ? 'ml-4' : ''
                        } ${
                          isActive
                            ? 'border-[var(--accent-primary)] bg-[var(--cg-accent-soft)] shadow-sm'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70 hover:border-[var(--accent-primary)]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-7 h-7 rounded-md border border-[var(--border-subtle)] shrink-0 flex items-center justify-center text-[9px] font-mono tabular-nums text-[var(--text-secondary)]"
                              style={CHECKERBOARD_STYLE}
                              title={`${layer.strokes.length} traço(s)`}
                            >
                              {layer.strokes.length > 0 ? (
                                <span className="px-1 rounded bg-black/60 text-white font-semibold">
                                  {layer.strokes.length}
                                </span>
                              ) : (
                                <span className="opacity-45">—</span>
                              )}
                            </span>
                            <span className="truncate font-medium text-[var(--text-primary)] text-[11px]">
                              {layer.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {idx > 0 && (
                              <AccessibleTooltip content="Subir camada" side="top">
                                <button
                                  type="button"
                                  aria-label="Subir camada"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUpdatePaintProject(activeProj.id, (p) => {
                                      const copy = [...p.layers];
                                      const temp = copy[idx - 1];
                                      copy[idx - 1] = copy[idx];
                                      copy[idx] = temp;
                                      return { ...p, layers: copy };
                                    });
                                  }}
                                  className="text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] p-0.5"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                              </AccessibleTooltip>
                            )}
                            {idx < activeProj.layers.length - 1 && (
                              <AccessibleTooltip content="Descer camada" side="top">
                                <button
                                  type="button"
                                  aria-label="Descer camada"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUpdatePaintProject(activeProj.id, (p) => {
                                      const copy = [...p.layers];
                                      const temp = copy[idx + 1];
                                      copy[idx + 1] = copy[idx];
                                      copy[idx] = temp;
                                      return { ...p, layers: copy };
                                    });
                                  }}
                                  className="text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] p-0.5"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </AccessibleTooltip>
                            )}
                            <AccessibleTooltip content="Duplicar camada" side="top">
                              <button
                                type="button"
                                aria-label="Duplicar camada"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const dup: VisualPaintLayer = {
                                    ...structuredClone(layer),
                                    id: generateId('lyr'),
                                    name: `${layer.name} cópia`,
                                  };
                                  onUpdatePaintProject(activeProj.id, (p) => ({
                                    ...p,
                                    layers: [
                                      ...p.layers.slice(0, idx + 1),
                                      dup,
                                      ...p.layers.slice(idx + 1),
                                    ],
                                  }));
                                }}
                                className="text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] p-0.5"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </AccessibleTooltip>
                            <AccessibleTooltip content={layer.locked ? 'Desbloquear' : 'Bloquear'} side="top">
                              <button
                                type="button"
                                aria-label={layer.locked ? 'Desbloquear camada' : 'Bloquear camada'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onUpdatePaintProject(activeProj.id, (p) => ({
                                    ...p,
                                    layers: p.layers.map((l) =>
                                      l.id === layer.id ? { ...l, locked: !l.locked } : l
                                    ),
                                  }));
                                }}
                                className="p-0.5 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                              >
                                {layer.locked ? (
                                  <Lock className="w-3 h-3 text-amber-500" />
                                ) : (
                                  <Unlock className="w-3 h-3 opacity-40 hover:opacity-100" />
                                )}
                              </button>
                            </AccessibleTooltip>
                            <AccessibleTooltip content={layer.visible ? 'Ocultar camada' : 'Mostrar camada'} side="top">
                              <button
                                type="button"
                                aria-label={layer.visible ? 'Ocultar camada' : 'Mostrar camada'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onUpdatePaintProject(activeProj.id, (p) => ({
                                    ...p,
                                    layers: p.layers.map((l) =>
                                      l.id === layer.id ? { ...l, visible: !l.visible } : l
                                    ),
                                  }));
                                }}
                                className="p-0.5 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                              >
                                {layer.visible ? (
                                  <Eye className="w-3 h-3" />
                                ) : (
                                  <EyeOff className="w-3 h-3 opacity-40" />
                                )}
                              </button>
                            </AccessibleTooltip>
                            {activeProj.layers.filter((l) => !l.isGroup).length > 1 && (
                              <AccessibleTooltip content="Remover camada" side="top">
                                <button
                                  type="button"
                                  aria-label="Remover camada"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUpdatePaintProject(activeProj.id, (p) => ({
                                      ...p,
                                      layers: p.layers.filter((l) => l.id !== layer.id),
                                    }));
                                  }}
                                  className="text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] p-0.5"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </AccessibleTooltip>
                            )}
                          </div>
                        </div>

                        {isActive && (
                          <div className="space-y-1.5 pt-1.5 border-t border-[var(--cg-border)] text-[10px]">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[var(--cg-ink-muted)]">Mescla</span>
                              <select
                                value={layer.blendMode || 'source-over'}
                                onChange={(e) => {
                                  const bMode = e.target.value as GlobalCompositeOperation;
                                  onUpdatePaintProject(activeProj.id, (p) => ({
                                    ...p,
                                    layers: p.layers.map((l) =>
                                      l.id === layer.id ? { ...l, blendMode: bMode } : l
                                    ),
                                  }));
                                }}
                                className="px-1.5 py-0.5 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] text-[10px]"
                              >
                                <option value="source-over">Normal</option>
                                <option value="multiply">Multiplicar</option>
                                <option value="screen">Tela</option>
                                <option value="overlay">Sobrepor</option>
                                <option value="lighter">Mais Claro</option>
                                <option value="darken">Escurecer</option>
                              </select>
                            </div>
                            {layerGroups.length > 0 && (
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[var(--cg-ink-muted)]">Grupo</span>
                                <select
                                  value={layer.groupId || ''}
                                  onChange={(e) => {
                                    const gId = e.target.value || undefined;
                                    onUpdatePaintProject(activeProj.id, (p) => ({
                                      ...p,
                                      layers: p.layers.map((l) =>
                                        l.id === layer.id ? { ...l, groupId: gId } : l
                                      ),
                                    }));
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] text-[10px]"
                                >
                                  <option value="">Sem grupo</option>
                                  {layerGroups.map((g) => (
                                    <option key={g.id} value={g.id}>
                                      {g.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[var(--cg-ink-muted)]">Opacidade</span>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={Math.round(layer.opacity * 100)}
                                onChange={(e) => {
                                  const val = Number(e.target.value) / 100;
                                  onUpdatePaintProject(activeProj.id, (p) => ({
                                    ...p,
                                    layers: p.layers.map((l) =>
                                      l.id === layer.id ? { ...l, opacity: val } : l
                                    ),
                                  }));
                                }}
                                className="w-24 accent-[var(--cg-accent)]"
                              />
                              <span className="font-mono text-[10px] w-7 text-right">
                                {Math.round(layer.opacity * 100)}%
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </CollapsibleInspectorPanel>
        </div>
      )}

      {mode === 'vector' && vectorProjectAdapter && activeProj && (
        <div className="flex-1 min-h-0 flex flex-col">
          <VectorCraftTab
            project={vectorProjectAdapter}
            galleryItems={galleryItems}
            onUpdate={(patch) => {
              onUpdatePaintProject(activeProj.id, (p) => ({
                ...p,
                vectorShapes: patch.vectorShapes ?? p.vectorShapes,
                bgColor: patch.bgColor ?? p.bgColor,
                updatedAt: new Date().toISOString(),
              }));
            }}
            onNotify={onNotify}
          />
        </div>
      )}

      {mode === 'personagem' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <CharacterStudioView
            universeId={universeId}
            avatars={avatars}
            characterNotes={characterNotes}
            onSaveAvatar={(avatar, isNew) => {
              onSaveAvatar(avatar, isNew);
              if (avatar.previewDataUrl) {
                fetch(avatar.previewDataUrl)
                  .then((r) => r.blob())
                  .then((blob) =>
                    onSaveImageToGallery({
                      name: `${avatar.name || 'Personagem'}.png`,
                      blob,
                      mimeType: 'image/png',
                      categories: ['Personagem', 'Picrew / Gacha'],
                    })
                  )
                  .catch(() => {});
              }
            }}
            onDeleteAvatar={onDeleteAvatar}
            onApplyToCharacterNote={onApplyToCharacterNote}
            onNotify={onNotify}
          />
        </div>
      )}

      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const preset = CANVAS_PRESETS[presetIdx] || CANVAS_PRESETS[0];
              const id = onCreatePaintProject(
                newMode,
                preset.w,
                preset.h,
                newName.trim() || 'Nova Arte'
              );
              onSelectPaintProject(id);
              setMode(newMode);
              setCreateOpen(false);
            }}
            className="w-full max-w-sm rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-5 space-y-4 text-xs"
          >
            <h3 className="text-sm font-semibold text-[var(--cg-ink)]">Novo Quadro de Arte</h3>
            <div className="space-y-1">
              <label className="text-[var(--cg-ink-muted)] block">Nome</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNewMode('pixel')}
                className={`py-2 rounded-lg border font-medium ${
                  newMode === 'pixel'
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent)]'
                    : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                }`}
              >
                Pixel
              </button>
              <button
                type="button"
                onClick={() => setNewMode('vector')}
                className={`py-2 rounded-lg border font-medium ${
                  newMode === 'vector'
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent)]'
                    : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                }`}
              >
                Vetor SVG
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-[var(--cg-ink-muted)] block">Dimensões</label>
              <select
                value={presetIdx}
                onChange={(e) => setPresetIdx(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
              >
                {CANVAS_PRESETS.map((p, i) => (
                  <option key={p.label} value={i}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3 py-1.5 rounded-lg text-[var(--cg-ink-muted)]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white font-medium"
              >
                Criar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
