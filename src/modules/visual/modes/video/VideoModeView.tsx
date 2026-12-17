import { lazy, Suspense, useMemo } from 'react';
import type { StudioProject, StudioWorkspaceData } from '../../../../core/types/vault';
import { ModuleShell } from '../../../../shared/ui/ModuleShell';
import {
  getActiveStudioProject,
  StudioProjectBar,
} from '../../../../shared/ui/StudioProjectBar';

const FilmCraftTab = lazy(() =>
  import('./tabs/FilmCraftTab').then((m) => ({ default: m.FilmCraftTab }))
);

export interface VideoModeViewProps {
  studioData: StudioWorkspaceData;
  onUpdateStudio: (updater: (prev: StudioWorkspaceData) => StudioWorkspaceData) => void;
  onNotify: (msg: string) => void;
}

/**
 * Vídeo & VFX mode hosted inside the Visual module.
 */
export function VideoModeView({
  studioData,
  onUpdateStudio,
  onNotify,
}: VideoModeViewProps) {
  const activeProject = useMemo(() => getActiveStudioProject(studioData), [studioData]);
  if (!activeProject) return null;

  const updateActive = (patch: Partial<StudioProject>) => {
    onUpdateStudio((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? { ...p, ...patch, updatedAt: new Date().toISOString() }
          : p
      ),
    }));
  };

  return (
    <ModuleShell
      header={
        <StudioProjectBar
          data={studioData}
          onUpdateData={onUpdateStudio}
          onNotify={onNotify}
          domain="video"
          accentHex="#EF4444"
          defaultTab="film"
          showAspect
        />
      }
    >
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center bg-transparent">
            <div className="w-5 h-5 rounded-full border-2 border-[var(--cg-border)] border-t-[#EF4444] animate-spin" />
          </div>
        }
      >
        <FilmCraftTab
          key={activeProject.id}
          project={activeProject}
          onUpdate={updateActive}
          onNotify={onNotify}
        />
      </Suspense>
    </ModuleShell>
  );
}
