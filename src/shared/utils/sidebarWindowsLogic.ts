import type { ArtModuleId } from '../../core/types/vault';

export interface CloseModuleWindowResult {
  openModules: ArtModuleId[];
  nextActive: ArtModuleId;
}

/**
 * Opens a module window in the sidebar list without duplicating it.
 * 'base' (Início) is always pinned separately and never stored as a closable window.
 */
export function openModuleWindow(
  openModules: readonly ArtModuleId[],
  modId: ArtModuleId
): ArtModuleId[] {
  if (modId === 'base') return [...openModules];
  if (openModules.includes(modId)) return [...openModules];
  return [...openModules, modId];
}

/**
 * Closes a module window from the sidebar list.
 * Never mutates the space's enabledModules — only removes the window from openModules.
 * If the closed module was active, selects a neighboring open window or falls back to 'base' (Início).
 */
export function closeModuleWindow(
  openModules: readonly ArtModuleId[],
  activeModule: ArtModuleId,
  modToClose: ArtModuleId
): CloseModuleWindowResult {
  const idx = openModules.indexOf(modToClose);
  const nextOpen = openModules.filter((m) => m !== modToClose);

  if (activeModule !== modToClose) {
    return { openModules: nextOpen, nextActive: activeModule };
  }

  if (nextOpen.length === 0) {
    return { openModules: nextOpen, nextActive: 'base' };
  }

  const fallbackIndex = idx > 0 ? Math.min(idx - 1, nextOpen.length - 1) : 0;
  return {
    openModules: nextOpen,
    nextActive: nextOpen[fallbackIndex],
  };
}

/**
 * Computes initial open windows when switching spaces or initializing.
 * Keeps 'base' out of the closable window list.
 */
export function resolveInitialOpenModules(activeModule: ArtModuleId): ArtModuleId[] {
  return activeModule === 'base' ? [] : [activeModule];
}
