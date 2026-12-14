import { lazy, Suspense, useMemo } from 'react';
import {
  AudioLines,
  Clapperboard,
  Copy,
  Film,
  Home,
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
import { playUiSound } from '../../services/uiSoundService';
import { useCustomization } from '../CustomizationProvider';
import { ReorderableItem } from '../common/Reorderable';
import { ModuleFormatConverterButton } from '../common/ModuleFormatConverter';
import { mergeDefaultOrder } from '../../utils/reorderLogic';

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

const STUDIO_TABS: Array<{ id: StudioTab; icon: typeof Film; title: string }> = [
  { id: 'inicio', icon: Home, title: 'Início — visão geral do Estúdio Cinemático' },
  { id: 'film', icon: Film, title: 'Vídeo & VFX — linha do tempo rápida e WebM' },
  { id: 'sound', icon: AudioLines, title: 'Áudio — cortes, EQ e WAV' },
];

const ASPECTS: StudioAspectPreset[] = ['1:1', '9:16', '16:9', '4:5', 'A4'];

const ASPECT_THUMB_CLASS: Record<StudioAspectPreset, string> = {
  '16:9': 'w-20 h-11',
  '9:16': 'w-9 h-16',
  '1:1': 'w-14 h-14',
  '4:5': 'w-12 h-15',
  A4: 'w-11 h-16',
};

const QUICK_PRESETS: Array<{ aspect: StudioAspectPreset; label: string; desc: string }> = [
  { aspect: '16:9', label: 'Cinema 16:9', desc: 'Widescreen & YouTube' },
  { aspect: '9:16', label: 'Vertical 9:16', desc: 'Reels & Shorts' },
  { aspect: '1:1', label: 'Quadrado 1:1', desc: 'Feed & Vinhetas' },
];

export function StudioView({
  data,
  onUpdateData,
  onNotify,
}: StudioViewProps) {
  const customization = useCustomization();

  const activeProject = useMemo(
    () => data.projects.find((p) => p.id === data.activeProjectId) || data.projects[0],
    [data.projects, data.activeProjectId]
  );

  const totalClips = useMemo(
    () => data.projects.reduce((acc, p) => acc + p.filmClips.length, 0),
    [data.projects]
  );

  const orderedModeIds = useMemo(
    () =>
      mergeDefaultOrder(
        customization?.settings.elementOrder?.['cinematic_home_modes'],
        ['video', 'sound']
      ),
    [customization?.settings.elementOrder]
  );

  const visibleProjects = useMemo(() => data.projects.slice(0, 5), [data.projects]);
  const defaultProjectGridIds = useMemo(
    () => [
      ...visibleProjects.map((p) => `proj_${p.id}`),
      ...QUICK_PRESETS.map((pr) => `preset_${pr.aspect}`),
    ],
    [visibleProjects]
  );
  const orderedProjectGridIds = useMemo(
    () =>
      mergeDefaultOrder(
        customization?.settings.elementOrder?.['cinematic_home_projects'],
        defaultProjectGridIds
      ),
    [customization?.settings.elementOrder, defaultProjectGridIds]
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

  const handleNewProject = (aspect: StudioAspectPreset = '16:9', openTab: StudioTab = 'film') => {
    const id = generateId('proj');
    const created: StudioProject = {
      ...createStudioProject(id, `Projeto ${data.projects.length + 1}`, aspect),
      activeTab: openTab,
    };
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
      <div className="min-h-11 py-1.5 px-2.5 sm:px-4 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap md:flex-nowrap items-center justify-between gap-2 shrink-0">
        {/* Project switcher + actions */}
        <div className="flex items-center gap-1.5 min-w-0">
          <select
            value={activeProject.id}
            onChange={(e) =>
              onUpdateData((prev) => ({ ...prev, activeProjectId: e.target.value }))
            }
            aria-label="Projeto"
            className="px-2.5 py-1.5 text-xs rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] max-w-[125px] sm:max-w-[180px]"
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
              className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Duplicar projeto" side="bottom">
            <button
              type="button"
              onClick={handleDuplicate}
              aria-label="Duplicar projeto"
              className="hidden sm:inline-flex p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition cursor-pointer"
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
                className="hidden sm:inline-flex p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </AccessibleTooltip>
          )}
        </div>

        {/* Desktop tab switcher */}
        <div
          role="tablist"
          aria-label="Ferramentas do Estúdio"
          className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]"
        >
          {STUDIO_TABS.map(({ id, icon: Icon, title }) => {
            const active = activeProject.activeTab === id;
            return (
              <AccessibleTooltip key={id} content={title} side="bottom">
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playUiSound('switch');
                    updateActive({ activeTab: id });
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#F472B6]/18 text-[#F472B6] border border-[#F472B6]/45'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{STUDIO_TAB_LABELS[id]}</span>
                </button>
              </AccessibleTooltip>
            );
          })}
        </div>

        {/* Aspect ratio + Format Converter */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeProject.activeTab === 'film' && (
            <AccessibleTooltip content="Proporção do canvas" side="bottom">
              <select
                value={activeProject.aspect}
                onChange={(e) => {
                  const aspect = e.target.value as StudioAspectPreset;
                  const dim = STUDIO_ASPECT_DIMENSIONS[aspect];
                  updateActive({ aspect, width: dim.width, height: dim.height });
                }}
                aria-label="Proporção do canvas"
                className="px-2 py-1.5 text-[11px] font-mono rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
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
            domain="video"
            accentHex="#F472B6"
            compact
            onNotify={onNotify}
          />
        </div>

        {/* Mobile inline sub-tab switcher (replaces bottom dock) */}
        <div
          role="tablist"
          aria-label="Ferramentas do Estúdio (Mobile)"
          className="md:hidden w-full grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]"
        >
          {STUDIO_TABS.map(({ id, icon: Icon }) => {
            const active = activeProject.activeTab === id;
            const shortLabel = id === 'film' ? 'Vídeo' : STUDIO_TAB_LABELS[id];
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  playUiSound('switch');
                  updateActive({ activeTab: id });
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#F472B6]/18 text-[#F472B6] border border-[#F472B6]/45'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active sub-editor or Visual Home */}
      {activeProject.activeTab === 'inicio' ? (
        <div className="flex-1 overflow-y-auto bg-transparent px-5 py-6 md:px-8 md:py-8">
          <div className="max-w-6xl mx-auto space-y-7 odira-view-enter">
            {/* Editorial Header */}
            <header className="odira-plain-header flex flex-wrap items-end justify-between gap-4 bg-transparent">
              <div className="space-y-1">
                <h1 className="font-editorial text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-[var(--cg-ink)]">
                  Estúdio <span className="text-[#F472B6]">Cinemático</span>
                </h1>
                <p className="text-xs sm:text-sm text-[var(--cg-ink-muted)] font-mono tabular-nums">
                  {data.projects.length} {data.projects.length === 1 ? 'projeto' : 'projetos'} · {totalClips} clipes · {activeProject.aspect}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  playUiSound('click');
                  handleNewProject('16:9', 'film');
                }}
                aria-label="Criar novo projeto cinemático"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#F472B6] text-zinc-950 hover:brightness-105 active:scale-[0.98] transition cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" strokeWidth={2.2} />
                <span>Novo projeto</span>
              </button>
            </header>

            {/* 2 Visual Mode Cards */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {orderedModeIds.map((modeId) => {
                if (modeId === 'video') {
                  return (
                    <ReorderableItem
                      key="video"
                      groupKey="cinematic_home_modes"
                      itemId="video"
                      orderedIds={orderedModeIds}
                      label="Vídeo & VFX"
                      className="flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          playUiSound('switch');
                          updateActive({ activeTab: 'film' });
                        }}
                        aria-label="Abrir Vídeo e VFX"
                        className="odira-surface-card group w-full h-full rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#F472B6]/60 overflow-hidden text-left transition-all cursor-pointer flex flex-col"
                      >
                        <div className="h-36 w-full bg-[var(--cg-surface-soft)] border-b border-[var(--cg-border)]/70 p-4 flex flex-col justify-between overflow-hidden">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-[#F472B6]" />
                              <span className="text-[10px] font-mono text-[var(--cg-ink-muted)]">
                                {activeProject.name} · {activeProject.aspect}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono tabular-nums text-[#F472B6]">
                              {activeProject.filmClips.length} clipes
                            </span>
                          </div>
                          <div className="space-y-1.5">
                            <div className="grid grid-cols-6 gap-1.5">
                              {[0, 1, 2, 3, 4, 5].map((i) => (
                                <div
                                  key={i}
                                  className="h-11 rounded-lg border border-[#F472B6]/30 group-hover:border-[#F472B6]/60 transition-colors"
                                  style={{
                                    backgroundColor:
                                      i % 2 === 0 ? 'rgba(244,114,182,0.22)' : 'rgba(244,114,182,0.10)',
                                  }}
                                />
                              ))}
                            </div>
                            <div className="relative h-2 rounded-full bg-[var(--cg-border)] overflow-hidden">
                              <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#F472B6] to-[#FB7185]" />
                            </div>
                          </div>
                        </div>
                        <div className="p-4 flex items-center gap-3">
                          <span className="w-10 h-10 rounded-xl bg-[#F472B6]/15 text-[#F472B6] flex items-center justify-center shrink-0">
                            <Film className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-base font-semibold text-[var(--cg-ink)] group-hover:text-[#F472B6] transition-colors">
                              Vídeo &amp; VFX
                            </div>
                            <div className="text-xs text-[var(--cg-ink-muted)]">
                              Cortes, transições, legendas e exportação WebM
                            </div>
                          </div>
                        </div>
                      </button>
                    </ReorderableItem>
                  );
                }

                return (
                  <ReorderableItem
                    key="sound"
                    groupKey="cinematic_home_modes"
                    itemId="sound"
                    orderedIds={orderedModeIds}
                    label="Áudio & Equalização"
                    className="flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('switch');
                        updateActive({ activeTab: 'sound' });
                      }}
                      aria-label="Abrir Áudio e Equalização"
                      className="odira-surface-card group w-full h-full rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#F472B6]/60 overflow-hidden text-left transition-all cursor-pointer flex flex-col"
                    >
                      <div className="h-36 w-full bg-[var(--cg-surface-soft)] border-b border-[var(--cg-border)]/70 p-4 flex items-end justify-center gap-1.5 overflow-hidden">
                        {[24, 58, 82, 46, 94, 72, 36, 88, 62, 100, 52, 76, 40, 84, 60, 30, 68, 44].map(
                          (pct, idx) => (
                            <span
                              key={idx}
                              className="flex-1 rounded-full bg-[#F472B6]/70 group-hover:bg-[#F472B6] transition-all"
                              style={{ height: `${pct}%` }}
                            />
                          )
                        )}
                      </div>
                      <div className="p-4 flex items-center gap-3">
                        <span className="w-10 h-10 rounded-xl bg-[#F472B6]/15 text-[#F472B6] flex items-center justify-center shrink-0">
                          <AudioLines className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-base font-semibold text-[var(--cg-ink)] group-hover:text-[#F472B6] transition-colors">
                            Áudio &amp; Equalização
                          </div>
                          <div className="text-xs text-[var(--cg-ink-muted)]">
                            Trilhas, cortes precisos, filtros EQ e exportação WAV
                          </div>
                        </div>
                      </div>
                    </button>
                  </ReorderableItem>
                );
              })}
            </section>

            {/* Projetos + Formatos rápidos */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)] flex items-center gap-1.5">
                <Clapperboard className="w-3.5 h-3.5 text-[#F472B6]" />
                <span>Seus projetos e formatos</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {orderedProjectGridIds.map((cardId) => {
                  if (cardId.startsWith('proj_')) {
                    const projId = cardId.slice(5);
                    const proj = visibleProjects.find((p) => p.id === projId);
                    if (!proj) return null;
                    const isCurrent = proj.id === activeProject.id;
                    return (
                      <ReorderableItem
                        key={cardId}
                        groupKey="cinematic_home_projects"
                        itemId={cardId}
                        orderedIds={orderedProjectGridIds}
                        label={proj.name}
                        className="flex flex-col"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            playUiSound('switch');
                            onUpdateData((prev) => ({
                              activeProjectId: proj.id,
                              projects: prev.projects.map((p) =>
                                p.id === proj.id ? { ...p, activeTab: 'film' } : p
                              ),
                            }));
                          }}
                          className={`odira-surface-card group w-full h-full rounded-2xl border p-3.5 text-left transition cursor-pointer flex flex-col gap-3 ${
                            isCurrent
                              ? 'border-[#F472B6]/65 bg-[#F472B6]/10'
                              : 'border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#F472B6]/50'
                          }`}
                        >
                          <div className="h-20 w-full rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]/70 flex items-center justify-center">
                            <div
                              className={`${ASPECT_THUMB_CLASS[proj.aspect] || 'w-16 h-10'} rounded-md border-2 border-[#F472B6]/65 bg-[#F472B6]/12 flex items-center justify-center text-[10px] font-mono font-bold text-[#F472B6] group-hover:scale-105 transition-transform`}
                            >
                              {proj.aspect}
                            </div>
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                              {proj.name}
                            </div>
                            <div className="text-[11px] text-[var(--cg-ink-muted)] font-mono tabular-nums">
                              {proj.filmClips.length} clipes · {proj.width}×{proj.height}
                            </div>
                          </div>
                        </button>
                      </ReorderableItem>
                    );
                  }

                  if (cardId.startsWith('preset_')) {
                    const aspectKey = cardId.slice(7) as StudioAspectPreset;
                    const preset = QUICK_PRESETS.find((pr) => pr.aspect === aspectKey);
                    if (!preset) return null;
                    return (
                      <ReorderableItem
                        key={cardId}
                        groupKey="cinematic_home_projects"
                        itemId={cardId}
                        orderedIds={orderedProjectGridIds}
                        label={preset.label}
                        className="flex flex-col"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            playUiSound('click');
                            handleNewProject(preset.aspect, 'film');
                          }}
                          className="group w-full h-full rounded-2xl border border-dashed border-[var(--cg-border)] hover:border-[#F472B6]/60 bg-[var(--cg-surface)]/55 p-3.5 text-left transition cursor-pointer flex flex-col gap-3"
                        >
                          <div className="h-20 w-full rounded-xl bg-[var(--cg-surface-soft)]/70 flex items-center justify-center">
                            <div
                              className={`${ASPECT_THUMB_CLASS[preset.aspect]} rounded-md border border-dashed border-[#F472B6]/65 flex items-center justify-center text-[#F472B6] group-hover:scale-105 transition-transform`}
                            >
                              <Plus className="w-4 h-4" />
                            </div>
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[var(--cg-ink)] group-hover:text-[#F472B6] transition-colors truncate">
                              {preset.label}
                            </div>
                            <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                              {preset.desc}
                            </div>
                          </div>
                        </button>
                      </ReorderableItem>
                    );
                  }

                  return null;
                })}
              </div>
            </section>
          </div>
        </div>
      ) : (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center bg-transparent">
              <div className="w-5 h-5 rounded-full border-2 border-[var(--cg-border)] border-t-[#F472B6] animate-spin" />
            </div>
          }
        >
          {activeProject.activeTab === 'sound' ? (
            <SoundCraftTab
              key={activeProject.id}
              project={activeProject}
              onUpdate={updateActive}
              onNotify={onNotify}
            />
          ) : (
            <FilmCraftTab
              key={activeProject.id}
              project={activeProject}
              onUpdate={updateActive}
              onNotify={onNotify}
            />
          )}
        </Suspense>
      )}

    </div>
  );
}

