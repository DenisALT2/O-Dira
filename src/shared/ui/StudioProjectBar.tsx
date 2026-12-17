import { useMemo } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import type {
  StudioAspectPreset,
  StudioProject,
  StudioWorkspaceData,
} from '../../core/types/vault';
import {
  createStudioProject,
  STUDIO_ASPECT_DIMENSIONS,
} from '../utils/craftLogic';
import { deleteBlobsByIds } from '../../core/store/blobDb';
import { generateId } from '../utils/vaultLogic';
import { AccessibleTooltip } from './AccessibleTooltip';
import { ModuleFormatConverterButton } from '../components/ModuleFormatConverter';

const ASPECTS: StudioAspectPreset[] = ['1:1', '9:16', '16:9', '4:5', 'A4'];

export interface StudioProjectBarProps {
  data: StudioWorkspaceData;
  onUpdateData: (updater: (prev: StudioWorkspaceData) => StudioWorkspaceData) => void;
  onNotify: (msg: string) => void;
  domain: 'video' | 'audio';
  accentHex: string;
  defaultTab: 'film' | 'sound';
  showAspect?: boolean;
}

/**
 * Resolves the active StudioProject with a safe fallback to the first project.
 */
export function getActiveStudioProject(data: StudioWorkspaceData): StudioProject | undefined {
  return data.projects.find((p) => p.id === data.activeProjectId) || data.projects[0];
}

/**
 * Shared project selector, creation, duplication, deletion (with blob cleanup),
 * optional canvas aspect ratio, and format converter bar for Vídeo & Áudio modes.
 */
export function StudioProjectBar({
  data,
  onUpdateData,
  onNotify,
  domain,
  accentHex,
  defaultTab,
  showAspect = false,
}: StudioProjectBarProps) {
  const activeProject = useMemo(() => getActiveStudioProject(data), [data]);

  if (!activeProject) return null;

  const updateActive = (patch: Partial<StudioProject>) => {
    onUpdateData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? { ...p, ...patch, updatedAt: new Date().toISOString() }
          : p
      ),
    }));
  };

  const handleNewProject = (aspect: StudioAspectPreset = '16:9') => {
    const id = generateId('proj');
    const created: StudioProject = {
      ...createStudioProject(id, `Projeto ${data.projects.length + 1}`, aspect),
      activeTab: defaultTab,
    };
    onUpdateData((prev) => ({
      activeProjectId: id,
      projects: [created, ...prev.projects],
    }));
  };

  const handleDuplicate = () => {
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
    if (data.projects.length <= 1) return;
    const rest = data.projects.filter((p) => p.id !== activeProject.id);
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

  return (
    <div className="flex h-11 md:h-12 px-2.5 sm:px-4 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] items-center justify-between gap-2 overflow-x-auto no-scrollbar shrink-0">
      <div className="flex items-center gap-1.5 shrink-0">
        <select
          value={activeProject.id}
          onChange={(e) =>
            onUpdateData((prev) => ({ ...prev, activeProjectId: e.target.value }))
          }
          aria-label="Projeto"
          className="px-2 py-1 text-xs rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] max-w-[120px] sm:max-w-[200px]"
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
            onClick={() => handleNewProject()}
            aria-label="Novo projeto"
            className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </AccessibleTooltip>
        <AccessibleTooltip content="Duplicar projeto" side="bottom">
          <button
            type="button"
            onClick={handleDuplicate}
            aria-label="Duplicar projeto"
            className="hidden sm:inline-flex p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition cursor-pointer shrink-0"
          >
            <Copy className="w-4 h-4" />
          </button>
        </AccessibleTooltip>
        {data.projects.length > 1 && (
          <AccessibleTooltip content="Excluir projeto" side="bottom">
            <button
              type="button"
              onClick={() => void handleDelete()}
              aria-label="Excluir projeto"
              className="hidden sm:inline-flex p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
        {showAspect && (
          <AccessibleTooltip content="Proporção do canvas" side="bottom">
            <select
              value={activeProject.aspect}
              onChange={(e) => {
                const aspect = e.target.value as StudioAspectPreset;
                const dim = STUDIO_ASPECT_DIMENSIONS[aspect];
                updateActive({ aspect, width: dim.width, height: dim.height });
              }}
              aria-label="Proporção do canvas"
              className="px-2 py-1 text-[11px] font-mono rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
            >
              {ASPECTS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </AccessibleTooltip>
        )}
        <ModuleFormatConverterButton
          domain={domain}
          accentHex={accentHex}
          compact
          onNotify={onNotify}
        />
      </div>
    </div>
  );
}
