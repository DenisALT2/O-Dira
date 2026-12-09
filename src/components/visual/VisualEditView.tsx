import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileCode2,
  FolderOpen,
  Image as ImageIcon,
  Lock,
  Save,
  Upload,
} from 'lucide-react';
import type {
  GalleryMediaItem,
  StudioProject,
  StudioVectorShape,
} from '../../types/vault';
import { createStudioProject, serializeVectorShapesToSvg } from '../../utils/craftLogic';
import { detectVisualFormatMode } from '../../utils/visualLogic';
import { getBlob, saveBlob } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';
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
    const vb = (svg?.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
    const width = Number(svg?.getAttribute('width')) || vb[2] || 1080;
    const height = Number(svg?.getAttribute('height')) || vb[3] || 1080;
    const shapes: StudioVectorShape[] = [];
    let idx = 0;

    svg?.querySelectorAll('rect, circle, ellipse, line, polygon').forEach((el) => {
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
          fill: fill === 'none' ? 'transparent' : fill,
          stroke: stroke === 'none' ? 'transparent' : stroke,
          strokeWidth,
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
          fill: fill === 'none' ? 'transparent' : fill,
          stroke: stroke === 'none' ? 'transparent' : stroke,
          strokeWidth,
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
          fill: fill === 'none' ? 'transparent' : fill,
          stroke: stroke === 'none' ? 'transparent' : stroke,
          strokeWidth,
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
          fill: 'transparent',
          stroke: stroke === 'none' ? '#3B82F6' : stroke,
          strokeWidth: strokeWidth || 4,
          opacity,
          rotation: 0,
        });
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
  const [pickerOpen, setPickerOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const formatMode = useMemo(
    () =>
      detectVisualFormatMode({
        mimeType: sourceMeta.mimeType,
        name: sourceMeta.name,
        hasVectorShapes: project.vectorShapes.length > 0 && !project.photoBlobId && !project.photoPreviewUrl,
      }),
    [sourceMeta, project.vectorShapes.length, project.photoBlobId, project.photoPreviewUrl]
  );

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
      onNotify(`"${item.name}" carregado em modo Vetor/SVG.`);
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
      onNotify(`"${item.name}" carregado em modo Imagem Raster.`);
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
      onNotify(`SVG "${file.name}" aberto no VectorCraft.`);
    } else {
      const blobId = `vedit_${Date.now()}`;
      await saveBlob(blobId, file, { name: file.name, type: file.type });
      setProject((prev) => ({
        ...createStudioProject(prev.id, file.name, '1:1'),
        activeTab: 'photo',
        photoBlobId: blobId,
        photoPreviewUrl: undefined,
      }));
      onNotify(`"${file.name}" aberto no PhotoCraft (ferramentas SVG bloqueadas para raster).`);
    }
  };

  const handleSaveResultToGallery = async () => {
    if (formatMode === 'vector') {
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
        onNotify('Use o botão de download dentro do editor ou carregue uma imagem.');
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

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--cg-bg)]">
      {/* Format-Aware Top Toolbar */}
      <div className="px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Abrir arquivo (PNG/JPG/SVG)</span>
          </button>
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

          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Escolher da Galeria</span>
          </button>

          {/* Format Mode Status Indicator (clearly reflects raster vs SVG capability) */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[11px]">
            {formatMode === 'vector' ? (
              <>
                <FileCode2 className="w-3.5 h-3.5 text-[#34D399]" />
                <span className="text-[#34D399] font-medium">SVG / VetorCraft ativo</span>
              </>
            ) : (
              <>
                <ImageIcon className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span className="text-[#60A5FA] font-medium">Imagem Raster (PhotoCraft)</span>
                <span className="inline-flex items-center gap-1 text-[var(--cg-ink-muted)] pl-1 border-l border-[var(--cg-border)]">
                  <Lock className="w-3 h-3" /> Vetor/SVG desabilitado
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSaveResultToGallery()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Salvar cópia na Galeria</span>
        </button>
      </div>

      {/* Format-Adaptive Editor Body */}
      <div className="flex-1 min-h-0">
        {formatMode === 'vector' ? (
          <VectorCraftTab
            project={project}
            onUpdate={(patch) => setProject((p) => ({ ...p, ...patch }))}
            onNotify={onNotify}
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
                Abrir mídia da Galeria para Edição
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
