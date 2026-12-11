import { useMemo, useState } from 'react';
import {
  Box,
  Clock,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  PenTool,
  SlidersHorizontal,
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
import { cloneScene3D, pushVisualRecentFile } from '../../utils/visualLogic';
import { generateId } from '../../utils/vaultLogic';
import { saveBlob } from '../../store/blobDb';
import { GalleryView } from '../gallery/GalleryView';
import { MoodBoardView } from './MoodBoardView';
import { VisualNewView } from './VisualNewView';
import { VisualEditView } from './VisualEditView';
import { Visual3DView } from './Visual3DView';
import { DynamicIcon } from '../IconRegistry';
import { useCustomization } from '../CustomizationProvider';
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
    desc: 'Pastas, referências do Pinterest, autoria, categorias e integração modular.',
    accent: '#3B82F6',
    icon: ImageIcon,
  },
  {
    id: 'moodboard',
    label: 'MoodBoard',
    desc: 'Quadro infinito inspirado em Milanote, Miro, Canva, Notion e Obsidian.',
    accent: '#8B5CF6',
    icon: LayoutGrid,
  },
  {
    id: 'novo',
    label: 'Novo',
    desc: 'Desenho em Pixel ou Vetor SVG + Criador de Personagem de Corpo Inteiro (666+ opções).',
    accent: '#10B981',
    icon: PenTool,
  },
  {
    id: 'edicao',
    label: 'Edição',
    desc: 'Editor inteligente por formato: PhotoCraft para raster e VectorCraft para SVG.',
    accent: '#F59E0B',
    icon: SlidersHorizontal,
  },
  {
    id: '3d',
    label: '3D',
    desc: 'Manequim articulado, massa corporal, dedos individuais, objetos e exportação reversível.',
    accent: '#EC4899',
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
  const [editItem, setEditItem] = useState<GalleryMediaItem | null>(null);
  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [dropCardId, setDropCardId] = useState<string | null>(null);
  const customization = useCustomization();
  const activeTool = visualData.activeTool || 'inicio';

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
    setEditItem(item);
    onUpdateVisual((prev) => ({
      ...prev,
      activeTool: 'edicao',
      recentFiles: pushVisualRecentFile(prev.recentFiles, {
        tool: 'edicao',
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
      <div className="lg:hidden px-3 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2 overflow-x-auto shrink-0">
        <div className="flex items-center gap-1">
          <AccessibleTooltip content="Início do Estúdio Visual" side="bottom">
            <button
              type="button"
              onClick={() => setActiveTool('inicio')}
              aria-label="Início do módulo Visual"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                activeTool === 'inicio'
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span className="cg-legend">Início</span>
            </button>
          </AccessibleTooltip>
          {orderedToolCards.map((card) => {
            const Icon = card.icon;
            return (
              <AccessibleTooltip key={card.id} title={card.label} content={card.desc} side="bottom">
                <button
                  type="button"
                  onClick={() => setActiveTool(card.id)}
                  aria-label={card.label}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    activeTool === card.id
                      ? 'bg-[var(--cg-accent)] text-white'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="cg-legend">{card.label}</span>
                </button>
              </AccessibleTooltip>
            );
          })}
        </div>
      </div>

      {/* Sub-Tool Viewport */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTool === 'inicio' && (
          <div className="h-full overflow-y-auto p-4 sm:p-5">
            <div className="max-w-5xl mx-auto space-y-5">
              <h2 className="font-editorial text-xl font-semibold text-[var(--cg-ink)]">
                Estúdio Visual
              </h2>

              {/* 5 Essential Visual Tools Grid */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {orderedToolCards.map((card) => {
                  const cMeta = customization?.getElementMeta(`visual_card:${card.id}`, {
                    label: card.label,
                    description: card.desc,
                  });
                  if (cMeta?.hidden) return null;
                  const Icon = card.icon;
                  return (
                    <AccessibleTooltip
                      key={card.id}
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
                        className={`text-left rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[var(--cg-accent)] p-3.5 transition-all group flex items-center gap-3 ${
                          dropCardId === card.id && dragCardId !== card.id ? 'ring-2 ring-[var(--cg-accent)]' : ''
                        }`}
                      >
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${card.accent}22`, color: card.accent }}
                        >
                          {cMeta?.override?.icon ? (
                            <DynamicIcon name={cMeta.override.icon} className="w-4 h-4" />
                          ) : (
                            <Icon className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--cg-ink)] group-hover:text-[var(--cg-accent-text)] truncate">
                            {cMeta?.label || card.label}
                          </div>
                          {customization?.settings.chrome.showCardDescriptions && (
                            <p className="text-[11px] text-[var(--cg-ink-muted)] mt-0.5 line-clamp-2 leading-snug">
                              {card.desc}
                            </p>
                          )}
                        </div>
                      </button>
                    </AccessibleTooltip>
                  );
                })}
              </div>

              {/* Recent Files Section */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Abertos recentemente</span>
                </div>

                {visualData.recentFiles.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--cg-border)] p-6 text-center text-xs text-[var(--cg-ink-muted)]">
                    Nenhum arquivo aberto recentemente ainda. Crie ou importe uma imagem para vê-la aqui.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3">
                    {visualData.recentFiles.map((rf) => (
                      <button
                        key={rf.id}
                        type="button"
                        onClick={() => {
                          if (rf.tool === 'edicao') {
                            const found = galleryData.items.find((i) => i.id === rf.targetId);
                            if (found) handleOpenGalleryItemInEdit(found);
                            else setActiveTool('edicao');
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
                        className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[var(--cg-accent)] overflow-hidden text-left transition-colors"
                      >
                        <div className="aspect-video bg-[var(--cg-surface-soft)] flex items-center justify-center overflow-hidden">
                          {rf.thumbUrl ? (
                            <img src={rf.thumbUrl} alt={rf.title} className="w-full h-full object-cover" />
                          ) : (
                            <ImageIcon className="w-6 h-6 text-[var(--cg-ink-muted)] opacity-40" />
                          )}
                        </div>
                        <div className="p-2.5">
                          <div className="text-xs font-medium text-[var(--cg-ink)] truncate">
                            {rf.title}
                          </div>
                          <div className="text-[10px] text-[var(--cg-ink-muted)] uppercase">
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

        {activeTool === 'edicao' && (
          <VisualEditView
            galleryItems={galleryData.items}
            initialGalleryItem={editItem}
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
