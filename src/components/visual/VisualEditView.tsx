import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileCode2,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import type {
  GalleryMediaItem,
  StudioProject,
  StudioVectorShape,
} from '../../types/vault';
import { createStudioProject, serializeVectorShapesToSvg } from '../../utils/craftLogic';
import { detectVisualFormatMode } from '../../utils/visualLogic';
import { getBlob, saveBlob, triggerBlobDownload } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';
import { AccessibleTooltip } from '../ui';
import { PhotoCraftTab } from '../studio/PhotoCraftTab';
import { VectorCraftTab } from '../studio/VectorCraftTab';

interface VisualEditViewProps {
  galleryItems: GalleryMediaItem[];
  initialGalleryItem?: GalleryMediaItem | null;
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

function parseSvgStringToVectorShapes(svgText: string): {
  width: number;
  height: number;
  bgColor: string;
  shapes: StudioVectorShape[];
} {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svg = doc.querySelector('svg');
    const vb = (svg?.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    const width = Number(svg?.getAttribute('width')) || vb[2] || 1080;
    const height = Number(svg?.getAttribute('height')) || vb[3] || 1080;
    const shapes: StudioVectorShape[] = [];
    let idx = 0;

    svg?.querySelectorAll('rect, circle, ellipse, line, polygon, polyline, text').forEach((el) => {
      idx += 1;
      const tag = el.tagName.toLowerCase();
      const fill = el.getAttribute('fill') || '#3B82F6';
      const stroke = el.getAttribute('stroke') || '#FFFFFF';
      const strokeWidth = Number(el.getAttribute('stroke-width') || 0);
      const opacity = Number(el.getAttribute('opacity') || 1);

      if (tag === 'rect') {
        shapes.push({
          id: generateId('vs'),
          name: `Retângulo ${idx}`,
          kind: 'rect',
          x: Number(el.getAttribute('x') || 0),
          y: Number(el.getAttribute('y') || 0),
          width: Number(el.getAttribute('width') || 120),
          height: Number(el.getAttribute('height') || 120),
          fill: fill === 'none' ? 'none' : fill,
          stroke: stroke === 'none' ? '#FFFFFF' : stroke,
          strokeWidth: stroke === 'none' ? 0 : strokeWidth,
          radius: Number(el.getAttribute('rx') || 0),
          opacity,
          rotation: 0,
        });
      } else if (tag === 'circle') {
        const cx = Number(el.getAttribute('cx') || 100);
        const cy = Number(el.getAttribute('cy') || 100);
        const r = Number(el.getAttribute('r') || 50);
        shapes.push({
          id: generateId('vs'),
          name: `Círculo ${idx}`,
          kind: 'ellipse',
          x: cx - r,
          y: cy - r,
          width: r * 2,
          height: r * 2,
          fill: fill === 'none' ? 'none' : fill,
          stroke: stroke === 'none' ? '#FFFFFF' : stroke,
          strokeWidth: stroke === 'none' ? 0 : strokeWidth,
          opacity,
          rotation: 0,
        });
      } else if (tag === 'ellipse') {
        const cx = Number(el.getAttribute('cx') || 100);
        const cy = Number(el.getAttribute('cy') || 100);
        const rx = Number(el.getAttribute('rx') || 60);
        const ry = Number(el.getAttribute('ry') || 40);
        shapes.push({
          id: generateId('vs'),
          name: `Elipse ${idx}`,
          kind: 'ellipse',
          x: cx - rx,
          y: cy - ry,
          width: rx * 2,
          height: ry * 2,
          fill: fill === 'none' ? 'none' : fill,
          stroke: stroke === 'none' ? '#FFFFFF' : stroke,
          strokeWidth: stroke === 'none' ? 0 : strokeWidth,
          opacity,
          rotation: 0,
        });
      } else if (tag === 'line') {
        const x1 = Number(el.getAttribute('x1') || 0);
        const y1 = Number(el.getAttribute('y1') || 0);
        const x2 = Number(el.getAttribute('x2') || 100);
        const y2 = Number(el.getAttribute('y2') || 100);
        shapes.push({
          id: generateId('vs'),
          name: `Linha ${idx}`,
          kind: 'line',
          x: x1,
          y: y1,
          width: x2 - x1,
          height: y2 - y1,
          fill: 'none',
          stroke: stroke === 'none' ? '#3B82F6' : stroke,
          strokeWidth: strokeWidth || 4,
          opacity,
          rotation: 0,
        });
      } else if (tag === 'polygon' || tag === 'polyline') {
        const raw = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number);
        const pts: Array<{ x: number; y: number }> = [];
        for (let i = 0; i + 1 < raw.length; i += 2) {
          if (Number.isFinite(raw[i]) && Number.isFinite(raw[i + 1])) {
            pts.push({ x: raw[i], y: raw[i + 1] });
          }
        }
        if (pts.length >= 2) {
          const xs = pts.map((p) => p.x);
          const ys = pts.map((p) => p.y);
          const minX = Math.min(...xs);
          const minY = Math.min(...ys);
          shapes.push({
            id: generateId('vs'),
            name: `Caminho ${idx}`,
            kind: 'path',
            x: minX,
            y: minY,
            width: Math.max(4, Math.max(...xs) - minX),
            height: Math.max(4, Math.max(...ys) - minY),
            fill: tag === 'polygon' ? (fill === 'none' ? 'none' : fill) : 'none',
            stroke: stroke === 'none' ? '#FFFFFF' : stroke,
            strokeWidth: stroke === 'none' ? 0 : strokeWidth || 2,
            opacity,
            rotation: 0,
            closed: tag === 'polygon',
            smooth: false,
            points: pts,
          });
        }
      } else if (tag === 'text') {
        const txt = (el.textContent || '').trim();
        if (txt) {
          const fs = Number(el.getAttribute('font-size') || 42);
          shapes.push({
            id: generateId('vs'),
            name: txt.slice(0, 18),
            kind: 'text',
            text: txt,
            fontSize: fs,
            fontWeight: 700,
            x: Number(el.getAttribute('x') || 40),
            y: Math.max(0, Number(el.getAttribute('y') || 80) - fs),
            width: Math.max(60, Math.round(txt.length * fs * 0.6)),
            height: Math.round(fs * 1.2),
            fill: fill === 'none' ? '#FFFFFF' : fill,
            stroke: 'none',
            strokeWidth: 0,
            opacity,
            rotation: 0,
          });
        }
      }
    });

    return { width, height, bgColor: '#121720', shapes };
  } catch {
    return { width: 1080, height: 1080, bgColor: '#121720', shapes: [] };
  }
}

export function VisualEditView({
  galleryItems,
  initialGalleryItem,
  onSaveImageToGallery,
  onNotify,
}: VisualEditViewProps) {
  const [project, setProject] = useState<StudioProject>(() =>
    createStudioProject('vedit_1', initialGalleryItem?.name || 'Edição Visual', '1:1')
  );
  const [sourceMeta, setSourceMeta] = useState<{ name: string; mimeType: string }>({
    name: initialGalleryItem?.name || 'imagem.png',
    mimeType: initialGalleryItem?.mimeType || 'image/png',
  });
  const [editMode, setEditMode] = useState<'raster' | 'vector'>(() =>
    initialGalleryItem
      ? detectVisualFormatMode({ mimeType: initialGalleryItem.mimeType, name: initialGalleryItem.name }) === 'vector'
        ? 'vector'
        : 'raster'
      : 'raster'
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjContrast, setAdjContrast] = useState(100);
  const [adjHue, setAdjHue] = useState(0);
  const [adjSaturate, setAdjSaturate] = useState(100);
  const [adjSepia, setAdjSepia] = useState(0);
  const [layerShadow, setLayerShadow] = useState(0);
  const [layerStroke, setLayerStroke] = useState(0);
  const [exportFmt, setExportFmt] = useState<'png' | 'jpeg' | 'webp' | 'svg' | 'json' | 'pdf'>('webp');
  const fileRef = useRef<HTMLInputElement>(null);

  const nonDestructiveFilterCss = useMemo(() => {
    const parts: string[] = [];
    if (adjContrast !== 100) parts.push(`contrast(${adjContrast}%)`);
    if (adjHue !== 0) parts.push(`hue-rotate(${adjHue}deg)`);
    if (adjSaturate !== 100) parts.push(`saturate(${adjSaturate}%)`);
    if (adjSepia > 0) parts.push(`sepia(${adjSepia}%)`);
    if (layerShadow > 0) {
      parts.push(`drop-shadow(0 ${Math.round(layerShadow / 2)}px ${layerShadow}px rgba(0,0,0,0.65))`);
    }
    return parts.join(' ') || 'none';
  }, [adjContrast, adjHue, adjSaturate, adjSepia, layerShadow]);

  const handleMultiFormatExport = async () => {
    const baseName = sourceMeta.name.replace(/\.[^.]+$/, '') || 'odira-edicao';
    if (exportFmt === 'json') {
      const blob = new Blob(
        [
          JSON.stringify(
            {
              project,
              editMode,
              adjustments: { adjContrast, adjHue, adjSaturate, adjSepia, layerShadow, layerStroke },
            },
            null,
            2
          ),
        ],
        { type: 'application/json' }
      );
      triggerBlobDownload(`${baseName}.json`, blob);
      onNotify('Projeto editável exportado em JSON.');
      return;
    }
    if (exportFmt === 'svg' || editMode === 'vector') {
      if (exportFmt === 'svg') {
        const svg = serializeVectorShapesToSvg(
          project.vectorShapes,
          project.width,
          project.height,
          project.bgColor
        );
        triggerBlobDownload(`${baseName}.svg`, new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
        onNotify('Exportado em SVG.');
        return;
      }
    }
    if (exportFmt === 'pdf') {
      window.print();
      onNotify('Janela de impressão/PDF aberta.');
      return;
    }
    const canvas =
      document.querySelector<HTMLCanvasElement>('[data-photocraft-canvas]') ||
      document.querySelector<HTMLCanvasElement>('canvas');
    if (!canvas) {
      onNotify('Abra ou carregue uma imagem para exportar.');
      return;
    }
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.filter = nonDestructiveFilterCss;
    ctx.drawImage(canvas, 0, 0);
    if (layerStroke > 0) {
      ctx.filter = 'none';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = layerStroke * 2;
      ctx.strokeRect(0, 0, out.width, out.height);
    }
    const mime = exportFmt === 'jpeg' ? 'image/jpeg' : exportFmt === 'webp' ? 'image/webp' : 'image/png';
    const blob = await new Promise<Blob | null>((r) => out.toBlob(r, mime, 0.92));
    if (blob) {
      triggerBlobDownload(`${baseName}.${exportFmt}`, blob);
      onNotify(`Exportado em ${exportFmt.toUpperCase()}.`);
    }
  };

  const loadGalleryItem = async (item: GalleryMediaItem) => {
    const mode = detectVisualFormatMode({ mimeType: item.mimeType, name: item.name });
    setSourceMeta({ name: item.name, mimeType: item.mimeType || 'image/png' });
    const blob = await getBlob(item.blobId);

    if (mode === 'vector' && blob) {
      const text = await blob.text();
      const parsed = parseSvgStringToVectorShapes(text);
      setProject((prev) => ({
        ...createStudioProject(prev.id, item.name, '1:1'),
        width: parsed.width,
        height: parsed.height,
        bgColor: parsed.bgColor,
        activeTab: 'vector',
        vectorShapes: parsed.shapes,
      }));
      setEditMode('vector');
      setExportFmt('svg');
      onNotify(`"${item.name}" carregado no modo Vetor/SVG.`);
    } else {
      const tempBlobId = `vedit_${Date.now()}`;
      if (blob) {
        await saveBlob(tempBlobId, blob, { name: item.name, type: item.mimeType });
      }
      setProject((prev) => ({
        ...createStudioProject(prev.id, item.name, '1:1'),
        activeTab: 'photo',
        photoBlobId: blob ? tempBlobId : undefined,
        photoPreviewUrl: blob ? undefined : item.thumbDataUrl,
      }));
      setEditMode('raster');
      onNotify(`"${item.name}" carregado no modo Imagem.`);
    }
  };

  useEffect(() => {
    if (initialGalleryItem) {
      void loadGalleryItem(initialGalleryItem);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialGalleryItem?.id]);

  const handleUploadFile = async (file: File) => {
    const mode = detectVisualFormatMode({ mimeType: file.type, name: file.name });
    setSourceMeta({ name: file.name, mimeType: file.type || 'image/png' });

    if (mode === 'vector') {
      const text = await file.text();
      const parsed = parseSvgStringToVectorShapes(text);
      setProject((prev) => ({
        ...createStudioProject(prev.id, file.name, '1:1'),
        width: parsed.width,
        height: parsed.height,
        bgColor: parsed.bgColor,
        activeTab: 'vector',
        vectorShapes: parsed.shapes,
      }));
      setEditMode('vector');
      setExportFmt('svg');
      onNotify(`SVG "${file.name}" aberto no modo Vetor.`);
    } else {
      const blobId = `vedit_${Date.now()}`;
      await saveBlob(blobId, file, { name: file.name, type: file.type });
      setProject((prev) => ({
        ...createStudioProject(prev.id, file.name, '1:1'),
        activeTab: 'photo',
        photoBlobId: blobId,
        photoPreviewUrl: undefined,
      }));
      setEditMode('raster');
      onNotify(`"${file.name}" aberto para edição.`);
    }
  };

  const handleSaveResultToGallery = async () => {
    if (editMode === 'vector') {
      const svg = serializeVectorShapesToSvg(
        project.vectorShapes,
        project.width,
        project.height,
        project.bgColor
      );
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const baseName = sourceMeta.name.replace(/\.[^.]+$/, '') || 'arte-editada';
      await onSaveImageToGallery({
        name: `${baseName}-editado.svg`,
        blob,
        mimeType: 'image/svg+xml',
        width: project.width,
        height: project.height,
        categories: ['Editado', 'Vetor SVG'],
      });
    } else {
      const canvas = document.querySelector<HTMLCanvasElement>('[data-photocraft-canvas]');
      const fallbackCanvas = canvas || document.querySelector<HTMLCanvasElement>('canvas');
      if (!fallbackCanvas) {
        onNotify('Carregue uma imagem antes de salvar.');
        return;
      }
      const blob = await new Promise<Blob | null>((res) => fallbackCanvas.toBlob(res, 'image/png'));
      if (!blob) return;
      const baseName = sourceMeta.name.replace(/\.[^.]+$/, '') || 'foto-editada';
      await onSaveImageToGallery({
        name: `${baseName}-editado.png`,
        blob,
        mimeType: 'image/png',
        width: fallbackCanvas.width,
        height: fallbackCanvas.height,
        categories: ['Editado', 'Raster'],
      });
    }
  };

  const hasFilters = nonDestructiveFilterCss !== 'none' || layerStroke > 0;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-transparent">
      {/* Compact Visual Icon-Only Header with Tooltips */}
      <div className="px-3.5 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          {/* Open Local File */}
          <AccessibleTooltip content="Abrir arquivo (PNG, JPG, WebP ou SVG)" side="bottom">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Abrir arquivo"
              className="p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
            >
              <Upload className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,.svg"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadFile(f);
              e.target.value = '';
            }}
          />

          {/* Pick from Gallery */}
          <AccessibleTooltip content="Escolher imagem da Galeria" side="bottom">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              aria-label="Escolher da Galeria"
              className="p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
            >
              <FolderOpen className="w-4 h-4" />
            </button>
          </AccessibleTooltip>

          <div className="w-px h-5 bg-[var(--cg-border)] mx-0.5" />

          {/* Raster / Vector-SVG Mode Switcher */}
          <div
            role="tablist"
            aria-label="Modo de edição"
            className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)]"
          >
            <AccessibleTooltip content="Modo Imagem Raster" side="bottom">
              <button
                type="button"
                role="tab"
                aria-selected={editMode === 'raster'}
                aria-label="Modo Imagem Raster"
                onClick={() => {
                  setEditMode('raster');
                  setProject((p) => ({ ...p, activeTab: 'photo' }));
                }}
                className={`p-1.5 rounded-md transition-colors ${
                  editMode === 'raster'
                    ? 'bg-[var(--cg-accent)] text-white shadow-sm'
                    : 'text-[var(--cg-ink-muted)] hover:text-white'
                }`}
              >
                <ImageIcon className="w-4 h-4" />
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Modo Vetor / SVG editável" side="bottom">
              <button
                type="button"
                role="tab"
                aria-selected={editMode === 'vector'}
                aria-label="Modo Vetor SVG"
                onClick={() => {
                  setEditMode('vector');
                  setExportFmt('svg');
                  setProject((p) => ({ ...p, activeTab: 'vector' }));
                }}
                className={`p-1.5 rounded-md transition-colors ${
                  editMode === 'vector'
                    ? 'bg-[var(--cg-accent)] text-white shadow-sm'
                    : 'text-[var(--cg-ink-muted)] hover:text-white'
                }`}
              >
                <FileCode2 className="w-4 h-4" />
              </button>
            </AccessibleTooltip>
          </div>

          <span className="hidden md:inline-block text-xs text-[var(--cg-ink-muted)] truncate max-w-[180px] pl-1">
            {sourceMeta.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Non-destructive adjustments toggle */}
          <AccessibleTooltip content="Ajustes de cor e efeitos não-destrutivos" side="bottom">
            <button
              type="button"
              onClick={() => setAdjOpen((v) => !v)}
              aria-label="Ajustes e estilos"
              aria-pressed={adjOpen}
              className={`p-2 rounded-lg border transition-colors ${
                adjOpen || hasFilters
                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Formato de exportação" side="bottom">
            <select
              value={exportFmt}
              onChange={(e) => setExportFmt(e.target.value as typeof exportFmt)}
              aria-label="Formato de exportação"
              className="px-2 py-1.5 text-[11px] font-mono rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] uppercase focus:outline-none focus:border-[var(--cg-accent)]"
            >
              <option value="webp">WebP</option>
              <option value="png">PNG</option>
              <option value="jpeg">JPEG</option>
              <option value="svg">SVG</option>
              <option value="json">JSON</option>
              <option value="pdf">PDF</option>
            </select>
          </AccessibleTooltip>

          <AccessibleTooltip content={`Baixar arquivo (${exportFmt.toUpperCase()})`} side="bottom">
            <button
              type="button"
              onClick={() => void handleMultiFormatExport()}
              aria-label="Exportar arquivo"
              className="p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Salvar cópia na Galeria" side="bottom">
            <button
              type="button"
              onClick={() => void handleSaveResultToGallery()}
              aria-label="Salvar na Galeria"
              className="p-2 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white transition-colors shadow-sm"
            >
              <Save className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        </div>
      </div>

      {/* Non-Destructive Adjustment Layers Strip */}
      {adjOpen && (
        <div className="px-4 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex flex-wrap items-center gap-4 text-[11px] shrink-0">
          <div className="inline-flex items-center gap-1.5 text-[var(--cg-ink)] font-medium">
            <Layers className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
            <span>Filtros</span>
          </div>
          <label className="flex items-center gap-1.5 text-[var(--cg-ink-muted)]">
            <span>Contraste</span>
            <input
              type="range"
              min={50}
              max={180}
              value={adjContrast}
              onChange={(e) => setAdjContrast(Number(e.target.value))}
              className="w-20 accent-[var(--cg-accent)]"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[var(--cg-ink-muted)]">
            <span>Matiz</span>
            <input
              type="range"
              min={-180}
              max={180}
              value={adjHue}
              onChange={(e) => setAdjHue(Number(e.target.value))}
              className="w-20 accent-[var(--cg-accent)]"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[var(--cg-ink-muted)]">
            <span>Saturação</span>
            <input
              type="range"
              min={0}
              max={200}
              value={adjSaturate}
              onChange={(e) => setAdjSaturate(Number(e.target.value))}
              className="w-20 accent-[var(--cg-accent)]"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[var(--cg-ink-muted)]">
            <span>Sépia</span>
            <input
              type="range"
              min={0}
              max={100}
              value={adjSepia}
              onChange={(e) => setAdjSepia(Number(e.target.value))}
              className="w-16 accent-[var(--cg-accent)]"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[var(--cg-ink-muted)]">
            <span>Sombra</span>
            <input
              type="range"
              min={0}
              max={24}
              value={layerShadow}
              onChange={(e) => setLayerShadow(Number(e.target.value))}
              className="w-16 accent-[var(--cg-accent)]"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[var(--cg-ink-muted)]">
            <span>Borda</span>
            <input
              type="range"
              min={0}
              max={12}
              value={layerStroke}
              onChange={(e) => setLayerStroke(Number(e.target.value))}
              className="w-16 accent-[var(--cg-accent)]"
            />
          </label>
          <AccessibleTooltip content="Zerar todos os filtros" side="bottom">
            <button
              type="button"
              onClick={() => {
                setAdjContrast(100);
                setAdjHue(0);
                setAdjSaturate(100);
                setAdjSepia(0);
                setLayerShadow(0);
                setLayerStroke(0);
              }}
              aria-label="Zerar filtros"
              className="p-1.5 rounded-lg text-[var(--cg-accent-text)] hover:bg-white/10 ml-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
        </div>
      )}

      {/* Format-Adaptive Editor Body */}
      <div
        className="flex-1 min-h-0 flex flex-col"
        style={{
          filter: nonDestructiveFilterCss,
          outline: layerStroke > 0 ? `${layerStroke}px solid rgba(255,255,255,0.65)` : undefined,
          outlineOffset: layerStroke > 0 ? `-${layerStroke}px` : undefined,
        }}
      >
        {editMode === 'vector' ? (
          <VectorCraftTab
            project={project}
            onUpdate={(patch) => setProject((p) => ({ ...p, ...patch }))}
            onNotify={onNotify}
            galleryItems={galleryItems}
          />
        ) : (
          <PhotoCraftTab
            project={project}
            onUpdate={(patch) => setProject((p) => ({ ...p, ...patch }))}
            onNotify={onNotify}
          />
        )}
      </div>

      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between">
              <span className="text-sm font-semibold text-[var(--cg-ink)]">
                Abrir mídia da Galeria
              </span>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                Fechar
              </button>
            </div>
            <div className="p-4 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {galleryItems.filter((i) => i.kind === 'image').length === 0 ? (
                <div className="col-span-full py-10 text-center text-xs text-[var(--cg-ink-muted)]">
                  Nenhuma imagem na Galeria ainda.
                </div>
              ) : (
                galleryItems
                  .filter((i) => i.kind === 'image')
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setPickerOpen(false);
                        void loadGalleryItem(item);
                      }}
                      className="group relative aspect-square rounded-xl overflow-hidden border border-[var(--cg-border)] hover:border-[var(--cg-accent)] bg-black/20"
                    >
                      {item.thumbDataUrl ? (
                        <img
                          src={item.thumbDataUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-[var(--cg-ink-muted)]">
                          {item.name}
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-black/75 px-2 py-1 text-[10px] text-white truncate">
                        {item.name}
                      </div>
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
