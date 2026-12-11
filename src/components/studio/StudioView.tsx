import { lazy, Suspense, useMemo } from 'react';
import {
  AudioLines,
  Copy,
  Film,
  Image as ImageIcon,
  PenTool,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  STUDIO_TAB_LABELS,
  type StudioAspectPreset,
  type StudioProject,
  type StudioTab,
  type StudioWorkspaceData,
} from '../../types/vault';
import {
  createStudioProject,
  STUDIO_ASPECT_DIMENSIONS,
} from '../../utils/craftLogic';
import { deleteBlobsByIds } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';
import { AccessibleTooltip } from '../ui';

const PhotoCraftTab = lazy(() =>
  import('./PhotoCraftTab').then((m) => ({ default: m.PhotoCraftTab }))
);
const VectorCraftTab = lazy(() =>
  import('./VectorCraftTab').then((m) => ({ default: m.VectorCraftTab }))
);
const SoundCraftTab = lazy(() =>
  import('./SoundCraftTab').then((m) => ({ default: m.SoundCraftTab }))
);
const FilmCraftTab = lazy(() =>
  import('./FilmCraftTab').then((m) => ({ default: m.FilmCraftTab }))
);

interface StudioViewProps {
  data: StudioWorkspaceData;
  onUpdateData: (updater: (prev: StudioWorkspaceData) => StudioWorkspaceData) => void;
  onNotify: (msg: string) => void;
  onRequestGoogleSignIn?: () => void;
}

const STUDIO_TABS: Array<{ id: StudioTab; icon: typeof ImageIcon; title: string }> = [
  { id: 'photo', icon: ImageIcon, title: 'PhotoCraft — foto, filtros, pincel e texto' },
  { id: 'vector', icon: PenTool, title: 'VectorCraft — formas, caneta e SVG' },
  { id: 'sound', icon: AudioLines, title: 'SoundCraft — áudio, cortes, EQ e WAV' },
  { id: 'film', icon: Film, title: 'FilmCraft — linha do tempo rápida e WebM' },
];

const ASPECTS: StudioAspectPreset[] = ['1:1', '9:16', '16:9', '4:5', 'A4'];

export function StudioView({
  data,
  onUpdateData,
  onNotify,
  onRequestGoogleSignIn,
}: StudioViewProps) {
  const activeProject = useMemo(
    () => data.projects.find((p) => p.id === data.activeProjectId) || data.projects[0],
    [data.projects, data.activeProjectId]
  );

  const updateActive = (patch: Partial<StudioProject>) => {
    if (!activeProject) return;
    onUpdateData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? { ...p, ...patch, updatedAt: new Date().toISOString() }
          : p
      ),
    }));
  };

  const handleNewProject = () => {
    const id = generateId('proj');
    const created = createStudioProject(id, `Projeto ${data.projects.length + 1}`, '1:1');
    onUpdateData((prev) => ({
      activeProjectId: id,
      projects: [created, ...prev.projects],
    }));
  };

  const handleDuplicate = () => {
    if (!activeProject) return;
    const id = generateId('proj');
    const copy: StudioProject = {
      ...structuredClone(activeProject),
      id,
      name: `${activeProject.name} cópia`,
      updatedAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({
      activeProjectId: id,
      projects: [copy, ...prev.projects],
    }));
    onNotify('Projeto duplicado.');
  };

  const handleDelete = async () => {
    if (!activeProject || data.projects.length <= 1) return;
    const rest = data.projects.filter((p) => p.id !== activeProject.id);
    // Only delete blobs not shared with duplicated sibling projects
    const usedByOthers = new Set<string>();
    for (const p of rest) {
      if (p.photoBlobId) usedByOthers.add(p.photoBlobId);
      if (p.audioTrack?.blobId) usedByOthers.add(p.audioTrack.blobId);
      for (const c of p.filmClips) {
        if (c.blobId) usedByOthers.add(c.blobId);
      }
    }
    const ids = [
      activeProject.photoBlobId,
      activeProject.audioTrack?.blobId,
      ...activeProject.filmClips.map((c) => c.blobId),
    ].filter((x): x is string => typeof x === 'string' && x.length > 0 && !usedByOthers.has(x));
    await deleteBlobsByIds(ids);
    onUpdateData(() => ({
      projects: rest,
      activeProjectId: rest[0].id,
    }));
    onNotify('Projeto removido.');
  };

  if (!activeProject) return null;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-transparent">
      {/* Top unified bar */}
      <div className="h-11 px-2.5 sm:px-4 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2 shrink-0">
        {/* Project switcher + rename */}
        <div className="flex items-center gap-1.5 min-w-0">
          <select
            value={activeProject.id}
            onChange={(e) =>
              onUpdateData((prev) => ({ ...prev, activeProjectId: e.target.value }))
            }
            aria-label="Projeto"
            className="px-2 py-1 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] max-w-[130px] sm:max-w-[170px]"
          >
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <AccessibleTooltip content="Novo projeto" side="bottom">
            <button
              type="button"
              onClick={handleNewProject}
              aria-label="Novo projeto"
              className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Duplicar projeto" side="bottom">
            <button
              type="button"
              onClick={handleDuplicate}
              aria-label="Duplicar projeto"
              className="hidden sm:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          {data.projects.length > 1 && (
            <AccessibleTooltip content="Excluir projeto" side="bottom">
              <button
                type="button"
                onClick={() => void handleDelete()}
                aria-label="Excluir projeto"
                className="hidden sm:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
          )}
        </div>

        {/* Desktop 4-craft switcher */}
        <div
          role="tablist"
          aria-label="Ferramentas do Estúdio"
          className="hidden md:flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)]"
        >
          {STUDIO_TABS.map(({ id, icon: Icon, title }) => {
            const active = activeProject.activeTab === id;
            return (
              <AccessibleTooltip key={id} content={title} side="bottom">
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateActive({ activeTab: id })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--cg-surface)] text-[var(--cg-ink)] border border-[var(--cg-border)]'
                      : 'text-[var(--cg-ink-muted)] hover:text-white border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      active ? 'text-[var(--cg-accent-text)]' : 'opacity-70'
                    }`}
                  />
                  <span>{STUDIO_TAB_LABELS[id]}</span>
                </button>
              </AccessibleTooltip>
            );
          })}
        </div>

        {/* Aspect ratio selector (relevant for photo, vector, film) */}
        <div className="flex items-center gap-1 shrink-0">
          {activeProject.activeTab !== 'sound' && (
            <AccessibleTooltip content="Proporção do canvas" side="bottom">
              <select
                value={activeProject.aspect}
                onChange={(e) => {
                  const aspect = e.target.value as StudioAspectPreset;
                  const dim = STUDIO_ASPECT_DIMENSIONS[aspect];
                  updateActive({ aspect, width: dim.width, height: dim.height });
                }}
                aria-label="Proporção do canvas"
                className="px-2 py-1 text-[11px] font-mono rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
              >
                {ASPECTS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </AccessibleTooltip>
          )}
        </div>
      </div>

      {/* Active sub-editor */}
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center bg-[#090C10]">
            <div className="w-5 h-5 rounded-full border-2 border-[var(--cg-border)] border-t-[var(--cg-accent)] animate-spin" />
          </div>
        }
      >
        {activeProject.activeTab === 'photo' && (
          <PhotoCraftTab
            key={activeProject.id}
            project={activeProject}
            onUpdate={updateActive}
            onNotify={onNotify}
          />
        )}
        {activeProject.activeTab === 'vector' && (
          <VectorCraftTab
            key={activeProject.id}
            project={activeProject}
            onUpdate={updateActive}
            onNotify={onNotify}
          />
        )}
        {activeProject.activeTab === 'sound' && (
          <SoundCraftTab
            key={activeProject.id}
            project={activeProject}
            onUpdate={updateActive}
            onNotify={onNotify}
          />
        )}
        {activeProject.activeTab === 'film' && (
          <FilmCraftTab
            key={activeProject.id}
            project={activeProject}
            onUpdate={updateActive}
            onNotify={onNotify}
          />
        )}
      </Suspense>

      {/* Mobile thumb-friendly bottom dock */}
      <nav
        aria-label="Ferramentas do Estúdio"
        className="md:hidden grid grid-cols-4 border-t border-[var(--cg-border)] bg-[var(--cg-surface)] shrink-0"
      >
        {STUDIO_TABS.map(({ id, icon: Icon, title }) => {
          const active = activeProject.activeTab === id;
          return (
            <button
              key={id}
              type="button"
              title={title}
              aria-label={STUDIO_TAB_LABELS[id]}
              onClick={() => updateActive({ activeTab: id })}
              className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors ${
                active ? 'text-[var(--cg-accent-text)]' : 'text-[var(--cg-ink-muted)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{STUDIO_TAB_LABELS[id]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
