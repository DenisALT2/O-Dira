import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FolderOpen,
  Layers,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import type {
  GalleryMediaItem,
  StudioProject,
} from '../../types/vault';
import { createStudioProject } from '../../utils/craftLogic';
import { buildNonDestructiveFilterCss } from '../../utils/visualToolsHelpers';
import { getBlob, saveBlob, triggerBlobDownload } from '../../store/blobDb';
import { AccessibleTooltip } from '../ui';
import { PhotoCraftTab } from '../studio/PhotoCraftTab';
import { MobileCompactToggleButton } from './MobileCompactToggleButton';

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
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjContrast, setAdjContrast] = useState(100);
  const [adjHue, setAdjHue] = useState(0);
  const [adjSaturate, setAdjSaturate] = useState(100);
  const [adjSepia, setAdjSepia] = useState(0);
  const [layerShadow, setLayerShadow] = useState(0);
  const [layerStroke, setLayerStroke] = useState(0);
  const [exportFmt, setExportFmt] = useState<'png' | 'jpeg' | 'webp' | 'json' | 'pdf'>('webp');
  const fileRef = useRef<HTMLInputElement>(null);

  const nonDestructiveFilterCss = useMemo(
    () =>
      buildNonDestructiveFilterCss({
        contrast: adjContrast,
        hue: adjHue,
        saturate: adjSaturate,
        sepia: adjSepia,
        shadow: layerShadow,
      }),
    [adjContrast, adjHue, adjSaturate, adjSepia, layerShadow]
  );

  const handleMultiFormatExport = async (fmtOverride?: typeof exportFmt) => {
    const activeFmt = fmtOverride ?? exportFmt;
    const baseName = sourceMeta.name.replace(/\.[^.]+$/, '') || 'odira-edicao';
    if (activeFmt === 'json') {
      const blob = new Blob(
        [
          JSON.stringify(
            {
              project,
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
    if (activeFmt === 'pdf') {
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
    const mime = activeFmt === 'jpeg' ? 'image/jpeg' : activeFmt === 'webp' ? 'image/webp' : 'image/png';
    const blob = await new Promise<Blob | null>((r) => out.toBlob(r, mime, 0.92));
    if (blob) {
      triggerBlobDownload(`${baseName}.${activeFmt}`, blob);
      onNotify(`Exportado em ${activeFmt.toUpperCase()}.`);
    }
  };

  const loadGalleryItem = async (item: GalleryMediaItem) => {
    setSourceMeta({ name: item.name, mimeType: item.mimeType || 'image/png' });
    const blob = await getBlob(item.blobId);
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
    onNotify(`"${item.name}" carregado para edição.`);
  };

  useEffect(() => {
    if (initialGalleryItem) {
      void loadGalleryItem(initialGalleryItem);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialGalleryItem?.id]);

  const handleUploadFile = async (file: File) => {
    setSourceMeta({ name: file.name, mimeType: file.type || 'image/png' });
    const blobId = `vedit_${Date.now()}`;
    await saveBlob(blobId, file, { name: file.name, type: file.type });
    setProject((prev) => ({
      ...createStudioProject(prev.id, file.name, '1:1'),
      activeTab: 'photo',
      photoBlobId: blobId,
      photoPreviewUrl: undefined,
    }));
    onNotify(`"${file.name}" aberto para edição.`);
  };

  const handleSaveResultToGallery = async () => {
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
  };

  const hasFilters = nonDestructiveFilterCss !== 'none' || layerStroke > 0;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-transparent">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUploadFile(f);
          e.target.value = '';
        }}
      />

      {/* Mobile Compact Single-Line Top Bar */}
      <div
        data-testid="mobile-edit-topbar"
        className="md:hidden px-2.5 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-1.5 shrink-0"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <MobileCompactToggleButton
            testId="mobile-edit-open-toggle"
            ariaLabel="Abrir imagem ou Galeria (toque abre arquivo · segure opções)"
            title="Abrir"
            active={false}
            widthClass="w-9"
            heightClass="h-9"
            iconClassName="w-4 h-4"
            icon={Upload}
            onTap={() => fileRef.current?.click()}
            options={[
              {
                id: 'open-file',
                label: 'Abrir arquivo',
                icon: Upload,
                active: false,
                onSelect: () => fileRef.current?.click(),
              },
              {
                id: 'open-gallery',
                label: 'Escolher da Galeria',
                icon: FolderOpen,
                active: false,
                onSelect: () => setPickerOpen(true),
              },
            ]}
          />

          <span className="text-xs text-[var(--cg-ink-muted)] truncate max-w-[140px]">
            {sourceMeta.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setAdjOpen((v) => !v)}
            aria-label="Ajustes e estilos"
            aria-pressed={adjOpen}
            className={`w-9 h-9 inline-flex items-center justify-center rounded-xl border transition-colors ${
              adjOpen || hasFilters
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <MobileCompactToggleButton
            testId="mobile-edit-export-toggle"
            ariaLabel={`Exportar (${exportFmt.toUpperCase()}) · segure para escolher formato`}
            title={`Exportar (${exportFmt.toUpperCase()})`}
            active={false}
            widthClass="w-9"
            heightClass="h-9"
            iconClassName="w-4 h-4"
            icon={Download}
            onTap={() => void handleMultiFormatExport()}
            options={(['webp', 'png', 'jpeg', 'json', 'pdf'] as const).map((fmt) => ({
              id: fmt,
              label: fmt.toUpperCase(),
              icon: Download,
              active: exportFmt === fmt,
              onSelect: () => {
                setExportFmt(fmt);
                void handleMultiFormatExport(fmt);
              },
            }))}
          />

          <button
            type="button"
            onClick={() => void handleSaveResultToGallery()}
            aria-label="Salvar na Galeria"
            className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white shadow-sm"
          >
            <Save className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Desktop Compact Visual Icon-Only Header with Tooltips */}
      <div className="hidden md:flex px-3.5 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <AccessibleTooltip content="Abrir imagem (PNG, JPG ou WebP)" side="bottom">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Abrir arquivo"
              className="p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
            >
              <Upload className="w-4 h-4" />
            </button>
          </AccessibleTooltip>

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

          <span className="hidden md:inline-block text-xs text-[var(--cg-ink-muted)] truncate max-w-[220px] pl-1">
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

      {/* Raster Editor Body */}
      <div
        className="flex-1 min-h-0 flex flex-col"
        style={{
          filter: nonDestructiveFilterCss,
          outline: layerStroke > 0 ? `${layerStroke}px solid rgba(255,255,255,0.65)` : undefined,
          outlineOffset: layerStroke > 0 ? `-${layerStroke}px` : undefined,
        }}
      >
        <PhotoCraftTab
          project={project}
          onUpdate={(patch) => setProject((p) => ({ ...p, ...patch }))}
          onNotify={onNotify}
        />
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
