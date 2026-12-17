import type { ArtModuleId, QuickNoteItem } from '../../core/types/vault';

export function moveItemByStep(
  ids: string[],
  id: string,
  direction: 'prev' | 'next'
): string[] {
  const idx = ids.indexOf(id);
  if (idx === -1) return [...ids];
  const targetIdx = direction === 'prev' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= ids.length) return [...ids];
  const next = [...ids];
  const [item] = next.splice(idx, 1);
  next.splice(targetIdx, 0, item);
  return next;
}

export function mergeDefaultOrder(
  savedOrder: string[] | undefined | null,
  defaultIds: string[]
): string[] {
  if (!Array.isArray(savedOrder) || savedOrder.length === 0) return [...defaultIds];
  const validSaved = savedOrder.filter((id) => defaultIds.includes(id));
  const missing = defaultIds.filter((id) => !validSaved.includes(id));
  return [...validSaved, ...missing];
}

export function createQuickNoteItem(
  text: string,
  options?: {
    id?: string;
    universeId?: string;
    moduleTag?: ArtModuleId;
    color?: string;
    pinned?: boolean;
  }
): QuickNoteItem {
  const now = new Date().toISOString();
  return {
    id: options?.id || `qnote_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    universeId: options?.universeId,
    text: text.trim(),
    color: options?.color,
    moduleTag: options?.moduleTag,
    pinned: Boolean(options?.pinned),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Filters and sorts quick notes for BaseHubView.
 * Remains compatible with ANY active module selection (returns untagged notes + notes tagged to enabled modules or 'base', plus if filterTag === 'all' shows all space/global notes so notes never vanish when modules are toggled).
 */
export function sortAndFilterQuickNotes(
  notes: QuickNoteItem[],
  universeId?: string | null,
  filterTag: ArtModuleId | 'all' = 'all'
): QuickNoteItem[] {
  const scoped = notes.filter(
    (n) => !n.universeId || !universeId || n.universeId === universeId
  );
  const filtered =
    filterTag === 'all'
      ? scoped
      : scoped.filter((n) => (n.moduleTag || 'base') === filterTag);

  return [...filtered].sort((a, b) => {
    const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinDiff !== 0) return pinDiff;
    return (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt);
  });
}
