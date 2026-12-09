import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  Brush,
  Circle,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Layers,
  Minus,
  PaintBucket,
  PenTool,
  Plus,
  Redo2,
  Save,
  Sparkles,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  CharacterAvatar,
  StudioProject,
  VaultNote,
  VisualPaintLayer,
  VisualPaintProject,
} from '../../types/vault';
import { countTotalAvatarOptions } from '../../utils/avatarCatalog';
import { createStudioProject, serializeVectorShapesToSvg } from '../../utils/craftLogic';
import { generateId } from '../../utils/vaultLogic';
import { triggerBlobDownload } from '../../store/blobDb';
import { VectorCraftTab } from '../studio/VectorCraftTab';
import { CharacterStudioView } from '../avatar/CharacterStudioView';

type NewCreationMode = 'pixel' | 'vector' | 'personagem';
type PixelTool = 'brush' | 'eraser' | 'line' | 'rect' | 'circle' | 'fill';

interface VisualNewViewProps {
  universeId: string;
  paintProjects: VisualPaintProject[];
  activePaintProjectId: string;
  avatars: CharacterAvatar[];
  characterNotes: VaultNote[];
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
  { label: 'Quadrado (1080×1080)', w: 1080, h: 1080 },
  { label: 'Paisagem (1280×720)', w: 1280, h: 720 },
  { label: 'Retrato (800×1120)', w: 800, h: 1120 },
  { label: 'Compacto (640×480)', w: 640, h: 480 },
];

export function VisualNewView({
  universeId,
  paintProjects,
  activePaintProjectId,
  avatars,
  characterNotes,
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
  const [color, setColor] = useState('#3B82F6');
  const [brushSize, setBrushSize] = useState(8);
  const [brushOpacity, setBrushOpacity] = useState(1);
  const [mirrorX, setMirrorX] = useState(false);
  const [activeLayerId, setActiveLayerId] = useState<string>(
    activeProj?.layers[0]?.id || 'layer_1'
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
  const totalAvatarOpts = useMemo(() => countTotalAvatarOptions(), []);

  useEffect(() => {
    if (activeProj && !activeProj.layers.some((l) => l.id === activeLayerId)) {
      setActiveLayerId(activeProj.layers[0]?.id || 'layer_1');
    }
  }, [activeProj, activeLayerId]);

  const renderPixelCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeProj) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = activeProj.width;
    canvas.height = activeProj.height;

    ctx.fillStyle = activeProj.bgColor || '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (const layer of activeProj.layers) {
      if (!layer.visible) continue;
      const off = document.createElement('canvas');
      off.width = canvas.width;
      off.height = canvas.height;
      const octx = off.getContext('2d');
      if (!octx) continue;

      const filled = fillLayers[layer.id];
      if (filled) {
        octx.putImageData(filled, 0, 0);
      }

      const strokes =
        layer.id === activeLayerId && livePoints && livePoints.length >= 2
          ? [
              ...layer.strokes,
              {
                id: 'live',
                tool: pixelTool === 'fill' ? 'brush' : pixelTool,
                color,
                size: brushSize,
                opacity: brushOpacity,
                points: livePoints,
              },
            ]
          : layer.strokes;

      for (const st of strokes) {
        if (st.points.length < 1) continue;
        octx.save();
        octx.globalAlpha = st.opacity;
        octx.lineCap = 'round';
        octx.lineJoin = 'round';
        octx.lineWidth = st.size;
        if (st.tool === 'eraser') {
          octx.globalCompositeOperation = 'destination-out';
          octx.strokeStyle = 'rgba(0,0,0,1)';
        } else {
          octx.strokeStyle = st.color;
          octx.fillStyle = st.color;
        }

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
          octx.beginPath();
          octx.moveTo(p0.x, p0.y);
          if (st.points.length === 1) {
            octx.lineTo(p0.x + 0.1, p0.y + 0.1);
          } else {
            for (let i = 1; i < st.points.length; i++) {
              octx.lineTo(st.points[i].x, st.points[i].y);
            }
          }
          octx.stroke();
        }
        octx.restore();
      }

      ctx.save();
      ctx.globalAlpha = layer.opacity;
      ctx.drawImage(off, 0, 0);
      ctx.restore();
    }

    if (mirrorX) {
      ctx.save();
      ctx.strokeStyle = 'rgba(59,130,246,0.45)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 0);
      ctx.lineTo(canvas.width / 2, canvas.height);
      ctx.stroke();
      ctx.restore();
    }
  }, [activeLayerId, activeProj, brushOpacity, brushSize, color, fillLayers, livePoints, mirrorX, pixelTool]);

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
    const pt = toCanvasPt(e);

    if (pixelTool === 'fill') {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const { data, width, height } = imgData;
      const startIdx = (Math.max(0, Math.min(height - 1, pt.y)) * width + Math.max(0, Math.min(width - 1, pt.x))) * 4;
      const sr = data[startIdx];
      const sg = data[startIdx + 1];
      const sb = data[startIdx + 2];
      const hex = color.replace('#', '');
      const tr = parseInt(hex.slice(0, 2), 16) || 0;
      const tg = parseInt(hex.slice(2, 4), 16) || 0;
      const tb = parseInt(hex.slice(4, 6), 16) || 0;
      if (Math.abs(sr - tr) < 6 && Math.abs(sg - tg) < 6 && Math.abs(sb - tb) < 6) return;

      const visited = new Uint8Array(width * height);
      const stack = [pt.x, pt.y];
      while (stack.length > 0) {
        const cy = stack.pop()!;
        const cx = stack.pop()!;
        if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
        const pos = cy * width + cx;
        if (visited[pos]) continue;
        const i = pos * 4;
        if (
          Math.abs(data[i] - sr) <= 28 &&
          Math.abs(data[i + 1] - sg) <= 28 &&
          Math.abs(data[i + 2] - sb) <= 28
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
      onNotify('Área preenchida.');
      return;
    }

    setLivePoints([pt]);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!livePoints) return;
    const pt = toCanvasPt(e);
    setLivePoints((prev) => (prev ? [...prev, pt] : [pt]));
  };

  const handleCanvasPointerUp = () => {
    if (!activeProj || !livePoints || livePoints.length === 0) {
      setLivePoints(null);
      return;
    }
    pushHistory();
    const stTool = pixelTool === 'fill' ? 'brush' : pixelTool;
    const newStrokes = [
      {
        id: generateId('pxs'),
        tool: stTool,
        color,
        size: brushSize,
        opacity: brushOpacity,
        points: livePoints,
      },
    ];
    if (mirrorX) {
      newStrokes.push({
        id: generateId('pxsm'),
        tool: stTool,
        color,
        size: brushSize,
        opacity: brushOpacity,
        points: livePoints.map((p) => ({ x: activeProj.width - p.x, y: p.y })),
      });
    }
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
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    if (!blob) return;
    if (downloadToo) {
      triggerBlobDownload(`${activeProj.name}.png`, blob);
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

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--cg-bg)]">
      {/* Mode & Project Bar */}
      <div className="px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
            <button
              type="button"
              onClick={() => setMode('pixel')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                mode === 'pixel'
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Brush className="w-3.5 h-3.5" />
              <span>Quadro em Pixel</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('vector')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                mode === 'vector'
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Quadro em Vetor</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('personagem')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                mode === 'personagem'
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Personagem Corpo Inteiro ({totalAvatarOpts}+ opções)</span>
            </button>
          </div>
        </div>

        {mode !== 'personagem' && activeProj && (
          <div className="flex flex-wrap items-center gap-2">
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
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo quadro</span>
            </button>

            {mode === 'pixel' ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleExportPixelToGallery(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportPixelToGallery(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Salvar na Galeria</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void handleSaveVectorToGallery()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Salvar SVG na Galeria</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Body by Mode */}
      {mode === 'pixel' && activeProj && (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left Tools */}
          <aside className="w-14 shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-surface)] p-2 flex flex-col items-center gap-1.5">
            {[
              { id: 'brush' as const, icon: Brush, label: 'Pincel (Krita)' },
              { id: 'eraser' as const, icon: Eraser, label: 'Borracha' },
              { id: 'fill' as const, icon: PaintBucket, label: 'Balde de tinta' },
              { id: 'line' as const, icon: Minus, label: 'Linha reta' },
              { id: 'rect' as const, icon: Square, label: 'Retângulo' },
              { id: 'circle' as const, icon: Circle, label: 'Elipse' },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  onClick={() => setPixelTool(t.id)}
                  className={`p-2 rounded-xl transition-colors ${
                    pixelTool === t.id
                      ? 'bg-[var(--cg-accent)] text-white'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}

            <div className="w-6 border-t border-[var(--cg-border)] my-1" />
            <button
              type="button"
              title="Simetria espelhada"
              onClick={() => setMirrorX((v) => !v)}
              className={`p-2 rounded-xl ${
                mirrorX
                  ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <FlipHorizontal2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={history.length === 0}
              onClick={undo}
              title="Desfazer"
              className="p-2 rounded-xl text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] disabled:opacity-35"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={future.length === 0}
              onClick={redo}
              title="Refazer"
              className="p-2 rounded-xl text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] disabled:opacity-35"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </aside>

          {/* Canvas Center */}
          <div className="flex-1 bg-[#0A0E14] flex items-center justify-center p-6 overflow-auto">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                aspectRatio: `${activeProj.width} / ${activeProj.height}`,
              }}
              className="rounded-lg shadow-2xl border border-white/10 cursor-crosshair touch-none"
            />
          </div>

          {/* Right Brush & Layers Inspector */}
          <aside className="w-64 shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-surface)] p-3.5 overflow-y-auto space-y-4 text-xs">
            <div className="space-y-2">
              <div className="font-semibold text-[var(--cg-ink)]">Cor & Pincel</div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-9 h-8 rounded cursor-pointer border border-[var(--cg-border)]"
                />
                <span className="font-mono text-[11px] text-[var(--cg-ink-muted)] uppercase">
                  {color}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {KRITA_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    className={`w-6 h-6 rounded-md border ${
                      color.toLowerCase() === hex.toLowerCase()
                        ? 'border-white scale-110'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="flex justify-between text-[var(--cg-ink-muted)]">
                <span>Espessura</span>
                <span className="font-mono">{brushSize}px</span>
              </label>
              <input
                type="range"
                min={1}
                max={64}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full accent-[var(--cg-accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex justify-between text-[var(--cg-ink-muted)]">
                <span>Opacidade do traço</span>
                <span className="font-mono">{Math.round(brushOpacity * 100)}%</span>
              </label>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round(brushOpacity * 100)}
                onChange={(e) => setBrushOpacity(Number(e.target.value) / 100)}
                className="w-full accent-[var(--cg-accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center justify-between text-[var(--cg-ink-muted)]">
                <span>Fundo da tela</span>
                <input
                  type="color"
                  value={activeProj.bgColor}
                  onChange={(e) =>
                    onUpdatePaintProject(activeProj.id, (p) => ({ ...p, bgColor: e.target.value }))
                  }
                  className="w-7 h-6 rounded cursor-pointer"
                />
              </label>
            </div>

            {/* Layers */}
            <div className="pt-3 border-t border-[var(--cg-border)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--cg-ink)] inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" /> Camadas
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nl: VisualPaintLayer = {
                      id: generateId('lyr'),
                      name: `Camada ${activeProj.layers.length + 1}`,
                      visible: true,
                      opacity: 1,
                      strokes: [],
                    };
                    onUpdatePaintProject(activeProj.id, (p) => ({
                      ...p,
                      layers: [nl, ...p.layers],
                    }));
                    setActiveLayerId(nl.id);
                  }}
                  className="p-1 rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-1.5">
                {activeProj.layers.map((layer) => (
                  <div
                    key={layer.id}
                    onClick={() => setActiveLayerId(layer.id)}
                    className={`p-2 rounded-lg border cursor-pointer flex items-center justify-between gap-2 ${
                      layer.id === activeLayerId
                        ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)]'
                        : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)]'
                    }`}
                  >
                    <span className="truncate font-medium text-[var(--cg-ink)]">{layer.name}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdatePaintProject(activeProj.id, (p) => ({
                            ...p,
                            layers: p.layers.map((l) =>
                              l.id === layer.id ? { ...l, visible: !l.visible } : l
                            ),
                          }));
                        }}
                      >
                        {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-50" />}
                      </button>
                      {activeProj.layers.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdatePaintProject(activeProj.id, (p) => ({
                              ...p,
                              layers: p.layers.filter((l) => l.id !== layer.id),
                            }));
                          }}
                          className="hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {mode === 'vector' && vectorProjectAdapter && activeProj && (
        <div className="flex-1 min-h-0">
          <VectorCraftTab
            project={vectorProjectAdapter}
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
        <div className="flex-1 min-h-0">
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
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                }`}
              >
                Pixel (Raster)
              </button>
              <button
                type="button"
                onClick={() => setNewMode('vector')}
                className={`py-2 rounded-lg border font-medium ${
                  newMode === 'vector'
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                }`}
              >
                Vetor (SVG)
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
