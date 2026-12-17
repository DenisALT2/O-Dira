import type { VaultFolder, VaultNote } from '../../core/types/vault';

export interface HierarchicalFolder {
  id: string;
  name: string;
  parentId?: string | null;
  order?: number;
  color?: string;
}

export function normalizeParentId(parentId?: string | null): string | null {
  return parentId && parentId.trim() ? parentId : null;
}

/**
 * Returns all descendant folder IDs of `folderId` (excluding `folderId` itself),
 * guarded against accidental cycles.
 */
export function getFolderDescendantIds<T extends HierarchicalFolder>(
  folders: T[],
  folderId: string
): Set<string> {
  const byParent = new Map<string, string[]>();
  for (const f of folders) {
    const pid = normalizeParentId(f.parentId);
    if (!pid) continue;
    const arr = byParent.get(pid);
    if (arr) arr.push(f.id);
    else byParent.set(pid, [f.id]);
  }
  const result = new Set<string>();
  const stack = [...(byParent.get(folderId) || [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (id === folderId || result.has(id)) continue;
    result.add(id);
    const children = byParent.get(id);
    if (children) stack.push(...children);
  }
  return result;
}

/**
 * Checks whether `folderId` can safely be moved under `targetParentId` (`null` = root)
 * without introducing a self-parent or cycle.
 */
export function canMoveFolder<T extends HierarchicalFolder>(
  folders: T[],
  folderId: string,
  targetParentId: string | null
): boolean {
  const target = normalizeParentId(targetParentId);
  if (!folderId) return false;
  if (target === null) return true;
  if (target === folderId) return false;
  const targetExists = folders.some((f) => f.id === target);
  if (!targetExists) return false;
  const descendants = getFolderDescendantIds(folders, folderId);
  return !descendants.has(target);
}

/**
 * Direct children of `parentId` (`null` = top-level folders or orphans whose parent is missing).
 */
export function getFolderChildren<T extends HierarchicalFolder>(
  folders: T[],
  parentId: string | null
): T[] {
  const validIds = new Set(folders.map((f) => f.id));
  const target = normalizeParentId(parentId);
  return folders
    .filter((f) => {
      const pid = normalizeParentId(f.parentId);
      if (target === null) {
        return pid === null || !validIds.has(pid) || pid === f.id;
      }
      return pid === target && f.id !== target;
    })
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'pt-BR'));
}

/**
 * Computes 0-based nesting depth of a folder (cycle-safe).
 */
export function getFolderDepth<T extends HierarchicalFolder>(
  folders: T[],
  folderId: string
): number {
  const map = new Map(folders.map((f) => [f.id, f]));
  const visited = new Set<string>();
  let depth = 0;
  let current = map.get(folderId);
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    const pid = normalizeParentId(current.parentId);
    if (!pid || !map.has(pid)) break;
    depth += 1;
    current = map.get(pid);
  }
  return depth;
}

/**
 * Returns breadcrumb array from root ancestor down to `folderId`.
 */
export function getFolderPath<T extends HierarchicalFolder>(
  folders: T[],
  folderId: string | null
): T[] {
  if (!folderId) return [];
  const map = new Map(folders.map((f) => [f.id, f]));
  const visited = new Set<string>();
  const path: T[] = [];
  let current = map.get(folderId);
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    path.unshift(current);
    const pid = normalizeParentId(current.parentId);
    if (!pid) break;
    current = map.get(pid);
  }
  return path;
}

/**
 * Counts notes directly inside `folderId` plus all nested descendant folders.
 */
export function countNotesInSubtree(
  folders: VaultFolder[],
  notes: VaultNote[],
  folderId: string
): number {
  const ids = getFolderDescendantIds(folders, folderId);
  ids.add(folderId);
  let total = 0;
  for (const n of notes) {
    if (n.folderId && ids.has(n.folderId)) total += 1;
  }
  return total;
}

/**
 * Flattens folders into depth-first display order for `<select>` dropdowns.
 */
export function flattenFoldersIndented<T extends HierarchicalFolder>(
  folders: T[]
): Array<{ folder: T; depth: number }> {
  const out: Array<{ folder: T; depth: number }> = [];
  const visited = new Set<string>();
  const visit = (parentId: string | null, depth: number) => {
    for (const child of getFolderChildren(folders, parentId)) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      out.push({ folder: child, depth });
      visit(child.id, depth + 1);
    }
  };
  visit(null, 0);
  return out;
}

export const FOLDER_COLORS = [
  '#94a3b8',
  '#818cf8',
  '#38bdf8',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#c084fc',
  '#f97316',
];
