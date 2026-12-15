import { useMemo, useState } from 'react';
import {
  Box,
  Clock,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  PenTool,
} from 'lucide-react';
import type {
  ArtModuleId,
  CharacterAvatar,
  GalleryMediaItem,
  GalleryWorkspaceData,
  MoodBoard,
  Scene3DData,
  VaultNote,
  VisualPaintProject,
  VisualSubTool,
  VisualWorkspaceData,
} from '../../types/vault';
import { cloneScene3D, detectVisualFormatMode, pushVisualRecentFile } from '../../utils/visualLogic';
import { generateId } from '../../utils/vaultLogic';
import { saveBlob } from '../../store/blobDb';
import { GalleryView } from '../gallery/GalleryView';
import { MoodBoardView } from './MoodBoardView';
import { VisualNewView } from './VisualNewView';
import { Visual3DView } from './Visual3DView';
import { DynamicIcon } from '../IconRegistry';
import { useCustomization } from '../CustomizationProvider';
import { ReorderableItem } from '../common/Reorderable';
import { ModuleFormatConverterButton } from '../common/ModuleFormatConverter';
import { AccessibleTooltip } from '../ui';

interface VisualModuleViewProps {
  universeId: string;
  visualData: VisualWorkspaceData;
  galleryData: GalleryWorkspaceData;
  avatars: CharacterAvatar[];
  characterNotes: VaultNote[];
  onUpdateVisual: (updater: (prev: VisualWorkspaceData) => VisualWorkspaceData) => void;
  onUpdateGallery: (updater: (prev: GalleryWorkspaceData) => GalleryWorkspaceData) => void;
  onSaveAvatar: (avatar: CharacterAvatar, isNew: boolean) => void;
  onDeleteAvatar: (id: string) => void;
  onApplyToCharacterNote: (noteId: string, previewDataUrl: string, avatarId?: string) => void;
  onJumpToModule?: (mod: ArtModuleId) => void;
  onNotify: (msg: string) => void;
  onMajorChange?: () => void;
}

const TOOL_CARDS: Array<{
  id: Exclude<VisualSubTool, 'inicio'>;
  label: string;
  desc: string;
  accent: string;
  icon: typeof ImageIcon;
}> = [
  {
    id: 'galeria',
    label: 'Galeria',
    desc: 'Pastas visuais, importação do Pinterest e Google Photos, pessoas e árvore genealógica.',
    accent: '#EF4444',
    icon: ImageIcon,
  },
  {
    id: 'moodboard',
    label: 'MoodBoard',
    desc: 'Quadro infinito com notas, conexões diretas, tabelas coladas e grupos.',
    accent: '#F87171',
    icon: LayoutGrid,
  },
  {
    id: 'novo',
    label: 'Novo',
    desc: 'Pintura Pixel, Vetor SVG completo com ajustes e Personagem 2D.',
    accent: '#DC2626',
    icon: PenTool,
  },
  {
    id: '3d',
    label: '3D',
    desc: 'Manequim anatômico, referência de luz e estúdio dedicado de animação 3D.',
    accent: '#F87171',
    icon: Box,
  },
];

async function blobToSmallThumb(blob: Blob): Promise<string | undefined> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const el = new Image();
      el.onload = () => res(el);
      el.onerror = rej;
      el.src = url;
    });
    const maxDim = 320;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } catch {
    return undefined;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function VisualModuleView({
  universeId,
  visualData,
  galleryData,
  avatars,
  characterNotes,
  onUpdateVisual,
  onUpdateGallery,
  onSaveAvatar,
  onDeleteAvatar,
  onApplyToCharacterNote,
  onJumpToModule,
  onNotify,
  onMajorChange,
}: VisualModuleViewProps) {
  const [pixelGalleryItem, setPixelGalleryItem] = useState<GalleryMediaItem | null>(null);
  const [vectorGalleryItem, setVectorGalleryItem] = useState<GalleryMediaItem | null>(null);
  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [dropCardId, setDropCardId] = useState<string | null>(null);
  const customization = useCustomization();
  const activeTool =
    visualData.activeTool === 'edicao' ? 'novo' : visualData.activeTool || 'inicio';

  const orderedToolCards = customization
    ? customization.orderItems('visual_home_cards', TOOL_CARDS, (c) => c.id)
    : TOOL_CARDS;
  const defaultToolCardIds = TOOL_CARDS.map((c) => c.id);

  const setActiveTool = (tool: VisualSubTool) => {
    onUpdateVisual((prev) => ({ ...prev, activeTool: tool }));
  };

  const activeScene = useMemo(
    () =>
      visualData.scenes3d.find((s) => s.id === visualData.activeScene3dId) ||
      visualData.scenes3d[0],
    [visualData.scenes3d, visualData.activeScene3dId]
  );

  const saveImageToGallery = async (payload: {
    name: string;
    blob: Blob;
    mimeType: string;
    width?: number;
    height?: number;
    categories?: string[];
    scene3dData?: Scene3DData;
  }) => {
    const itemId = generateId('gm');
    const blobId = `gal_${itemId}`;
    await saveBlob(blobId, payload.blob, { name: payload.name, type: payload.mimeType });
    const thumbDataUrl = await blobToSmallThumb(payload.blob);

    const newItem: GalleryMediaItem = {
      id: itemId,
      folderId: null,
      name: payload.name,
      relativePath: payload.name,
      kind: 'image',
      mimeType: payload.mimeType,
      size: payload.blob.size,
      blobId,
      thumbDataUrl,
      width: payload.width,
      height: payload.height,
      categories: payload.categories,
      linkedModule: 'visual',
      scene3dData: payload.scene3dData,
      tags: [],
      personIds: [],
      addedAt: new Date().toISOString(),
    };

    onUpdateGallery((prev) => ({
      ...prev,
      items: [newItem, ...prev.items],
    }));
    onUpdateVisual((prev) => ({
      ...prev,
      recentFiles: pushVisualRecentFile(prev.recentFiles, {
        tool: payload.scene3dData ? '3d' : 'galeria',
        targetId: itemId,
        title: payload.name,
        mimeType: payload.mimeType,
        thumbUrl: thumbDataUrl,
      }),
    }));
    onMajorChange?.();
    onNotify(`"${payload.name}" salvo na Galeria!`);
  };

  const handleOpenGalleryItemInEdit = (item: GalleryMediaItem) => {
    const mode = detectVisualFormatMode({ mimeType: item.mimeType, name: item.name });
    if (mode === 'vector') {
      setVectorGalleryItem(item);
      onUpdateVisual((prev) => ({
        ...prev,
        activeTool: 'novo',
        recentFiles: pushVisualRecentFile(prev.recentFiles, {
          tool: 'novo',
          targetId: item.id,
          title: item.name,
          mimeType: item.mimeType,
          thumbUrl: item.thumbDataUrl,
        }),
      }));
      return;
    }
    setPixelGalleryItem(item);
    onUpdateVisual((prev) => ({
      ...prev,
      activeTool: 'novo',
      recentFiles: pushVisualRecentFile(prev.recentFiles, {
        tool: 'novo',
        targetId: item.id,
        title: item.name,
        mimeType: item.mimeType,
        thumbUrl: item.thumbDataUrl,
      }),
    }));
  };

  const handleOpenGalleryItemIn3D = (item: GalleryMediaItem) => {
    if (!item.scene3dData) return;
    const restored = cloneScene3D(item.scene3dData);
    onUpdateVisual((prev) => {
      const exists = prev.scenes3d.some((s) => s.id === restored.id);
      return {
        ...prev,
        activeTool: '3d',
        activeScene3dId: restored.id,
        scenes3d: exists
          ? prev.scenes3d.map((s) => (s.id === restored.id ? restored : s))
          : [restored, ...prev.scenes3d],
        recentFiles: pushVisualRecentFile(prev.recentFiles, {
          tool: '3d',
          targetId: restored.id,
          title: restored.name || item.name,
          thumbUrl: item.thumbDataUrl,
        }),
      };
    });
    onNotify(`Cena 3D "${item.name}" restaurada no editor!`);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-transparent">
      {/* Mobile-only Sub-Navigation (Desktop uses Sidebar to prevent duplication) */}
      <div
        data-testid="mobile-visual-subnav"
        className="md:hidden h-11 px-2.5 sm:px-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-1.5 shrink-0"
      >
        <div className="flex items-center justify-between sm:justify-start gap-1.5 w-full min-w-0">
          <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar">
            <AccessibleTooltip content="Início do Estúdio Visual" side="bottom">
              <button
                type="button"
                onClick={() => setActiveTool('inicio')}
                aria-label="Início do módulo Visual"
                className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                  activeTool === 'inicio'
                    ? 'bg-[#EF4444]/18 text-[#EF4444] border border-[#EF4444]/40'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                }`}
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span className={activeTool === 'inicio' ? 'cg-legend inline' : 'cg-legend hidden sm:inline'}>
                  Início
                </span>
              </button>
            </AccessibleTooltip>
            {orderedToolCards.map((card) => {
              const Icon = card.icon;
              const isActive = activeTool === card.id;
              return (
                <AccessibleTooltip key={card.id} title={card.label} content={card.desc} side="bottom">
                  <button
                    type="button"
                    onClick={() => setActiveTool(card.id)}
                    aria-label={card.label}
                    className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-[#EF4444]/18 text-[#EF4444] border border-[#EF4444]/40'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className={isActive ? 'cg-legend inline' : 'cg-legend hidden sm:inline'}>
                      {card.label}
                    </span>
                  </button>
                </AccessibleTooltip>
              );
            })}
          </div>
          <div className="shrink-0">
            <ModuleFormatConverterButton domain="image" accentHex="#EF4444" onNotify={onNotify} compact />
          </div>
        </div>
      </div>

      {/* Sub-Tool Viewport */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTool === 'inicio' && (
          <div className="h-full overflow-y-auto px-5 py-6 md:px-8 md:py-8">
            <div className="max-w-6xl mx-auto space-y-7 odira-view-enter">
              {/* Transparent Editorial Header */}
              <header className="odira-plain-header flex flex-wrap items-end justify-between gap-4 bg-transparent">
                <div className="space-y-1">
                  <h1 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-[var(--cg-ink)]">
                    Estúdio <span className="text-[#EF4444]">Visual</span>
                  </h1>
                  <p className="text-xs sm:text-sm text-[var(--cg-ink-muted)] font-mono tabular-nums">
                    {galleryData.items.length} imagens · {visualData.moodboards.length} moodboards · {visualData.scenes3d.length} cenas 3D
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <ModuleFormatConverterButton domain="image" accentHex="#EF4444" onNotify={onNotify} />
                  <button
                    type="button"
                    onClick={() => setActiveTool('novo')}
                    aria-label="Criar novo desenho ou personagem"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#EF4444] text-white hover:brightness-110 active:scale-[0.98] transition cursor-pointer shrink-0"
                  >
                    <PenTool className="w-4 h-4" />
                    <span>Novo desenho</span>
                  </button>
                </div>
              </header>

              {/* 4 Visual Tools Grid with Uniform Balanced Widget Sizes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
                {orderedToolCards.map((card) => {
                  const cMeta = customization?.getElementMeta(`visual_card:${card.id}`, {
                    label: card.label,
                    description: card.desc,
                  });
                  if (cMeta?.hidden) return null;
                  const Icon = card.icon;
                  const countLabel =
                    card.id === 'galeria'
                      ? `${galleryData.items.length}`
                      : card.id === 'moodboard'
                        ? `${visualData.moodboards.length}`
                        : card.id === 'novo'
                          ? `${visualData.paintProjects.length}`
                          : card.id === '3d'
                            ? `${visualData.scenes3d.length}`
                            : null;

                  const galleryThumbs = galleryData.items
                    .filter((it) => Boolean(it.thumbDataUrl))
                    .slice(0, 3);

                  return (
                    <ReorderableItem
                      key={card.id}
                      groupKey="visual_home_cards"
                      itemId={card.id}
                      orderedIds={orderedToolCards.map((c) => c.id)}
                      label={cMeta?.label || card.label}
                      className="h-full w-full flex"
                    >
                      <AccessibleTooltip
                        title={cMeta?.label || card.label}
                        content={card.desc}
                        side="top"
                      >
                        <button
                          type="button"
                          draggable
                        onDragStart={(e) => {
                          setDragCardId(card.id);
                          e.dataTransfer.setData('text/plain', card.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropCardId !== card.id) setDropCardId(card.id);
                        }}
                        onDragLeave={() => {
                          if (dropCardId === card.id) setDropCardId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const src = dragCardId || e.dataTransfer.getData('text/plain');
                          if (src && src !== card.id) {
                            customization?.reorderGroup('visual_home_cards', defaultToolCardIds, src, card.id);
                          }
                          setDragCardId(null);
                          setDropCardId(null);
                        }}
                        onDragEnd={() => {
                          setDragCardId(null);
                          setDropCardId(null);
                        }}
                        onClick={() => setActiveTool(card.id)}
                        aria-label={cMeta?.label || card.label}
                        data-custom-id={`visual_card:${card.id}`}
                        data-custom-label={card.label}
                        data-custom-icon="palette"
                        style={cMeta?.style}
                        className={`odira-surface-card w-full h-full min-h-[192px] text-left rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#EF4444]/60 overflow-hidden transition-all group flex flex-col cursor-pointer ${
                          dropCardId === card.id && dragCardId !== card.id ? 'ring-2 ring-[#EF4444]' : ''
                        }`}
                      >
                        {/* Visual Preview Header */}
                        <div className="h-28 w-full shrink-0 bg-[var(--cg-surface-soft)] border-b border-[var(--cg-border)]/70 p-3 flex items-center justify-center overflow-hidden">
                          {card.id === 'galeria' &&
                            (galleryThumbs.length > 0 ? (
                              <div className="grid grid-cols-3 gap-2 w-full h-full">
                                {galleryThumbs.map((it) => (
                                  <div
                                    key={it.id}
                                    className="rounded-lg overflow-hidden border border-[var(--cg-border)] bg-[var(--cg-surface)]"
                                  >
                                    <img
                                      src={it.thumbDataUrl}
                                      alt={it.name}
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    />
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <svg viewBox="0 0 210 86" className="w-full h-full text-[#EF4444]" fill="none" aria-hidden="true">
                                <rect x="16" y="12" width="54" height="62" rx="7" fill="currentColor" opacity="0.16" stroke="currentColor" strokeWidth="1.3" />
                                <rect x="78" y="8" width="54" height="40" rx="7" fill="currentColor" opacity="0.24" stroke="currentColor" strokeWidth="1.3" />
                                <rect x="78" y="54" width="54" height="22" rx="6" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="1.2" />
                                <rect x="140" y="14" width="54" height="60" rx="7" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.3" />
                              </svg>
                            ))}

                          {card.id === 'moodboard' && (
                            <svg viewBox="0 0 220 88" className="w-full h-full text-[#EF4444]" fill="none" aria-hidden="true">
                              <path d="M58 32 C84 32 88 52 112 52" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
                              <path d="M150 48 C166 48 168 28 182 28" stroke="currentColor" strokeWidth="1.5" opacity="0.55" />
                              <rect x="14" y="14" width="46" height="36" rx="6" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="1.3" />
                              <rect x="108" y="34" width="46" height="38" rx="6" fill="currentColor" opacity="0.26" stroke="currentColor" strokeWidth="1.3" />
                              <circle cx="190" cy="28" r="14" fill="#F87171" opacity="0.28" stroke="#F87171" strokeWidth="1.2" />
                              <rect x="26" y="60" width="52" height="14" rx="4" fill="#FCA5A5" opacity="0.24" />
                            </svg>
                          )}

                          {card.id === 'novo' && (
                            <svg viewBox="0 0 220 88" className="w-full h-full text-[#EF4444]" fill="none" aria-hidden="true">
                              <path d="M24 64 C56 16, 102 74, 146 26 C164 10, 184 22, 196 42" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                              <circle cx="56" cy="36" r="4" fill="currentColor" />
                              <circle cx="146" cy="26" r="4" fill="#FCA5A5" />
                              <line x1="36" y1="54" x2="76" y2="18" stroke="currentColor" strokeWidth="1" strokeDasharray="3 2" opacity="0.5" />
                              <rect x="158" y="54" width="38" height="18" rx="5" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.2" />
                            </svg>
                          )}

                          {card.id === '3d' && (
                            <svg viewBox="0 0 220 88" className="w-full h-full text-[#EF4444]" fill="none" aria-hidden="true">
                              <polygon points="110,12 152,32 110,52 68,32" fill="currentColor" opacity="0.24" stroke="currentColor" strokeWidth="1.5" />
                              <polygon points="68,32 110,52 110,80 68,60" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="1.5" />
                              <polygon points="152,32 110,52 110,80 152,60" fill="currentColor" opacity="0.09" stroke="currentColor" strokeWidth="1.5" />
                              <line x1="28" y1="74" x2="192" y2="74" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" opacity="0.4" />
                            </svg>
                          )}
                        </div>

                        {/* Card Footer */}
                        <div className="p-3.5 flex-1 w-full flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${card.accent}20`, color: card.accent }}
                            >
                              {cMeta?.override?.icon ? (
                                <DynamicIcon name={cMeta.override.icon} className="w-4 h-4" />
                              ) : (
                                <Icon className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[var(--cg-ink)] group-hover:text-[#EF4444] transition-colors truncate">
                                {cMeta?.label || card.label}
                              </div>
                              {customization?.settings.chrome.showCardDescriptions && (
                                <p className="text-[11px] text-[var(--cg-ink-muted)] mt-0.5 line-clamp-1">
                                  {card.desc}
                                </p>
                              )}
                            </div>
                          </div>
                          {countLabel !== null && (
                            <span className="text-xs font-mono tabular-nums text-[var(--cg-ink-muted)] shrink-0">
                              {countLabel}
                            </span>
                          )}
                        </div>
                      </button>
                    </AccessibleTooltip>
                    </ReorderableItem>
                  );
                })}
              </div>

              {/* Recent Files Section */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                  <Clock className="w-3.5 h-3.5 text-[#EF4444]" />
                  <span>Abertos recentemente</span>
                </div>

                {visualData.recentFiles.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--cg-border)] bg-[var(--cg-surface)]/50 p-6 text-center text-xs text-[var(--cg-ink-muted)]">
                    Nenhum arquivo aberto recentemente ainda. Crie ou importe uma imagem para vê-la aqui.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {visualData.recentFiles.map((rf) => (
                      <button
                        key={rf.id}
                        type="button"
                        onClick={() => {
                          if (rf.tool === 'edicao') {
                            const found = galleryData.items.find((i) => i.id === rf.targetId);
                            if (found) handleOpenGalleryItemInEdit(found);
                            else setActiveTool('novo');
                          } else if (rf.tool === '3d') {
                            const found = galleryData.items.find((i) => i.id === rf.targetId);
                            if (found?.scene3dData) handleOpenGalleryItemIn3D(found);
                            else setActiveTool('3d');
                          } else if (rf.tool === 'personagem') {
                            setActiveTool('novo');
                          } else {
                            setActiveTool(rf.tool);
                          }
                        }}
                        className="odira-surface-card group rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#EF4444]/60 overflow-hidden text-left transition-all cursor-pointer"
                      >
                        <div className="aspect-video bg-[var(--cg-surface-soft)] flex items-center justify-center overflow-hidden">
                          {rf.thumbUrl ? (
                            <img
                              src={rf.thumbUrl}
                              alt={rf.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <ImageIcon className="w-6 h-6 text-[var(--cg-ink-muted)] opacity-40" />
                          )}
                        </div>
                        <div className="p-2.5">
                          <div className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                            {rf.title}
                          </div>
                          <div className="text-[10px] text-[var(--cg-ink-muted)] uppercase font-mono">
                            {rf.tool}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {activeTool === 'galeria' && (
          <GalleryView
            data={galleryData}
            onUpdateData={onUpdateGallery}
            onNotify={onNotify}
            onEditInVisual={handleOpenGalleryItemInEdit}
            onOpenIn3D={handleOpenGalleryItemIn3D}
            onMajorChange={onMajorChange}
          />
        )}

        {activeTool === 'moodboard' && (
          <MoodBoardView
            boards={visualData.moodboards}
            activeBoardId={visualData.activeMoodboardId}
            galleryItems={galleryData.items}
            onSelectBoard={(id) =>
              onUpdateVisual((prev) => ({
                ...prev,
                activeMoodboardId: id,
                recentFiles: pushVisualRecentFile(prev.recentFiles, {
                  tool: 'moodboard',
                  targetId: id,
                  title: prev.moodboards.find((b) => b.id === id)?.name || 'MoodBoard',
                }),
              }))
            }
            onCreateBoard={(name, parentBoardId = null) => {
              const id = generateId('mb');
              const newBoard: MoodBoard = {
                id,
                name,
                parentBoardId,
                cards: [],
                connectors: [],
                strokes: [],
                updatedAt: new Date().toISOString(),
              };
              onUpdateVisual((prev) => ({
                ...prev,
                moodboards: [...prev.moodboards, newBoard],
              }));
              return id;
            }}
            onUpdateBoard={(boardId, updater) =>
              onUpdateVisual((prev) => ({
                ...prev,
                moodboards: prev.moodboards.map((b) => (b.id === boardId ? updater(b) : b)),
              }))
            }
            onDeleteBoard={(boardId) =>
              onUpdateVisual((prev) => {
                const rest = prev.moodboards.filter((b) => b.id !== boardId);
                return {
                  ...prev,
                  moodboards: rest,
                  activeMoodboardId:
                    prev.activeMoodboardId === boardId ? rest[0]?.id || '' : prev.activeMoodboardId,
                };
              })
            }
            onJumpToModule={onJumpToModule}
            onNotify={onNotify}
          />
        )}

        {activeTool === 'novo' && (
          <VisualNewView
            universeId={universeId}
            paintProjects={visualData.paintProjects}
            activePaintProjectId={visualData.activePaintProjectId}
            avatars={avatars}
            characterNotes={characterNotes}
            galleryItems={galleryData.items}
            initialVectorGalleryItem={vectorGalleryItem}
            onConsumedVectorGalleryItem={() => setVectorGalleryItem(null)}
            initialPixelGalleryItem={pixelGalleryItem}
            onConsumedPixelGalleryItem={() => setPixelGalleryItem(null)}
            onUpdatePaintProject={(id, updater) =>
              onUpdateVisual((prev) => ({
                ...prev,
                paintProjects: prev.paintProjects.map((p) => (p.id === id ? updater(p) : p)),
              }))
            }
            onCreatePaintProject={(mode, width, height, name) => {
              const id = generateId('vpx');
              const proj: VisualPaintProject = {
                id,
                name,
                mode,
                width,
                height,
                bgColor: '#FFFFFF',
                layers: [
                  {
                    id: generateId('lyr'),
                    name: 'Camada 1',
                    visible: true,
                    opacity: 1,
                    strokes: [],
                  },
                ],
                vectorShapes: [],
                updatedAt: new Date().toISOString(),
              };
              onUpdateVisual((prev) => ({
                ...prev,
                paintProjects: [proj, ...prev.paintProjects],
                activePaintProjectId: id,
                recentFiles: pushVisualRecentFile(prev.recentFiles, {
                  tool: 'novo',
                  targetId: id,
                  title: name,
                }),
              }));
              return id;
            }}
            onSelectPaintProject={(id) =>
              onUpdateVisual((prev) => ({ ...prev, activePaintProjectId: id }))
            }
            onSaveAvatar={onSaveAvatar}
            onDeleteAvatar={onDeleteAvatar}
            onApplyToCharacterNote={onApplyToCharacterNote}
            onSaveImageToGallery={(p) => saveImageToGallery(p)}
            onNotify={onNotify}
          />
        )}

        {activeTool === '3d' && activeScene && (
          <Visual3DView
            sceneData={activeScene}
            onUpdateScene={(next) =>
              onUpdateVisual((prev) => ({
                ...prev,
                scenes3d: prev.scenes3d.map((s) => (s.id === next.id ? next : s)),
              }))
            }
            onSaveToGallery={async (payload) => {
              await saveImageToGallery({
                ...payload,
                categories: ['Referência 3D'],
              });
            }}
            onNotify={onNotify}
          />
        )}
      </div>
    </div>
  );
}
