export interface CanvasPoint2D {
  x: number;
  y: number;
}

export type CreationModeId = 'pixel' | 'vector' | 'personagem';

/**
 * Cycles the active creation studio mode on mobile single-button toggle.
 */
export function cycleCreationMode(current: CreationModeId): CreationModeId {
  if (current === 'pixel') return 'vector';
  if (current === 'vector') return 'personagem';
  return 'pixel';
}

export type MobilePaintToolId = 'brush' | 'eraser' | 'pipette' | 'fill';
export type MobileSelectToolId = 'lasso' | 'wand' | 'transform';
export type MobileSymmetryModeId = 'none' | 'mirrorX' | 'mirrorXY' | 'radial6';
export type MobileAssistantModeId = 'none' | 'persp1' | 'persp2' | 'parallel' | 'ellipse';

export const MOBILE_PAINT_TOOLS: readonly MobilePaintToolId[] = [
  'brush',
  'eraser',
  'pipette',
  'fill',
];

export const MOBILE_SELECT_TOOLS: readonly MobileSelectToolId[] = [
  'lasso',
  'wand',
  'transform',
];

/**
 * Smart mobile tool-group toggle:
 * - If the current active tool is already inside `group`, cycles to the next tool in `group`.
 * - Otherwise activates `rememberedTool` (or `group[0]` if unset) without skipping.
 */
export function stepMobileToolGroup<T extends string>(
  currentTool: string,
  rememberedTool: T,
  group: readonly T[]
): T {
  const activeIndex = group.indexOf(currentTool as T);
  if (activeIndex >= 0) {
    return group[(activeIndex + 1) % group.length];
  }
  return group.includes(rememberedTool) ? rememberedTool : group[0];
}

export interface MobileGuideState {
  symmetry: MobileSymmetryModeId;
  assistant: MobileAssistantModeId;
}

const MOBILE_GUIDE_SEQUENCE: readonly MobileGuideState[] = [
  { symmetry: 'none', assistant: 'none' },
  { symmetry: 'mirrorX', assistant: 'none' },
  { symmetry: 'mirrorXY', assistant: 'none' },
  { symmetry: 'radial6', assistant: 'none' },
  { symmetry: 'none', assistant: 'persp1' },
  { symmetry: 'none', assistant: 'persp2' },
  { symmetry: 'none', assistant: 'parallel' },
  { symmetry: 'none', assistant: 'ellipse' },
];

/**
 * Cycles combined symmetry rulers and perspective/parallel/ellipse assistants
 * through a single mobile toggle button.
 */
export function cycleMobileGuideMode(current: MobileGuideState): MobileGuideState {
  const idx = MOBILE_GUIDE_SEQUENCE.findIndex(
    (s) => s.symmetry === current.symmetry && s.assistant === current.assistant
  );
  if (idx === -1) {
    return MOBILE_GUIDE_SEQUENCE[0];
  }
  return MOBILE_GUIDE_SEQUENCE[(idx + 1) % MOBILE_GUIDE_SEQUENCE.length];
}

export type MobileVectorNavToolId = 'select' | 'pan';
export type MobileVectorDrawToolId = 'pen' | 'freehand' | 'text';
export type MobileVectorShapeToolId = 'rect' | 'ellipse' | 'star' | 'polygon' | 'line';

export const MOBILE_VECTOR_NAV_TOOLS: readonly MobileVectorNavToolId[] = ['select', 'pan'];
export const MOBILE_VECTOR_DRAW_TOOLS: readonly MobileVectorDrawToolId[] = ['pen', 'freehand', 'text'];
export const MOBILE_VECTOR_SHAPE_TOOLS: readonly MobileVectorShapeToolId[] = [
  'rect',
  'ellipse',
  'star',
  'polygon',
  'line',
];

export interface MobileVectorGuideState {
  symmetryX: boolean;
  showGrid: boolean;
  snapEnabled: boolean;
}

const MOBILE_VECTOR_GUIDE_SEQUENCE: readonly MobileVectorGuideState[] = [
  { symmetryX: false, showGrid: false, snapEnabled: true },
  { symmetryX: false, showGrid: true, snapEnabled: true },
  { symmetryX: true, showGrid: false, snapEnabled: true },
  { symmetryX: true, showGrid: true, snapEnabled: true },
  { symmetryX: false, showGrid: false, snapEnabled: false },
];

/**
 * Cycles vector canvas guides (snap, grid, symmetry X, symmetry + grid, off)
 * through a single mobile toggle button.
 */
export function cycleMobileVectorGuideMode(
  current: MobileVectorGuideState
): MobileVectorGuideState {
  const idx = MOBILE_VECTOR_GUIDE_SEQUENCE.findIndex(
    (s) =>
      s.symmetryX === current.symmetryX &&
      s.showGrid === current.showGrid &&
      s.snapEnabled === current.snapEnabled
  );
  if (idx === -1) {
    return MOBILE_VECTOR_GUIDE_SEQUENCE[0];
  }
  return MOBILE_VECTOR_GUIDE_SEQUENCE[(idx + 1) % MOBILE_VECTOR_GUIDE_SEQUENCE.length];
}

/**
 * Clamps a floating mini-menu's left CSS coordinate so it stays centered over
 * its trigger button while never overflowing the left or right viewport margin.
 */
export function clampPopupLeft(
  anchorCenterX: number,
  menuWidth: number,
  viewportWidth: number,
  margin = 8
): number {
  const maxLeft = Math.max(margin, viewportWidth - menuWidth - margin);
  const idealLeft = anchorCenterX - menuWidth / 2;
  return Math.round(Math.min(maxLeft, Math.max(margin, idealLeft)));
}

export interface ReferenceTabEntry {
  id: string;
  itemId: string;
  flipped?: boolean;
}

/**
 * Returns true when the polygonal lasso has at least 3 vertices and the pointer
 * is within `closeRadius` canvas units of the starting vertex.
 */
export function isNearPolygonStart(
  points: CanvasPoint2D[],
  pointer: CanvasPoint2D,
  closeRadius: number
): boolean {
  if (points.length < 3) return false;
  const first = points[0];
  return Math.hypot(pointer.x - first.x, pointer.y - first.y) <= Math.max(1, closeRadius);
}

/**
 * Advances a polygonal lasso draft on canvas click.
 * - Closes the polygon if clicking near the first vertex with >= 3 points.
 * - Ignores accidental zero-distance double-clicks on the exact same vertex.
 */
export function stepPolygonalLasso(
  points: CanvasPoint2D[],
  pointer: CanvasPoint2D,
  closeRadius: number
): { closed: boolean; points: CanvasPoint2D[] } {
  if (isNearPolygonStart(points, pointer, closeRadius)) {
    return { closed: true, points };
  }
  const prev = points[points.length - 1];
  if (prev && Math.hypot(pointer.x - prev.x, pointer.y - prev.y) < 1) {
    return { closed: false, points };
  }
  return { closed: false, points: [...points, pointer] };
}

/**
 * Removes the last vertex from a polygonal lasso draft.
 */
export function popPolygonalLassoVertex(points: CanvasPoint2D[]): CanvasPoint2D[] {
  if (points.length <= 1) return [];
  return points.slice(0, -1);
}

/**
 * Normalizes and prepends a hex color to the recent-colors list without duplicates.
 */
export function pushRecentColor(prev: string[], hex: string, max = 8): string[] {
  const cleaned = hex.trim();
  const normalized = cleaned.startsWith('#') ? cleaned.toUpperCase() : `#${cleaned.toUpperCase()}`;
  if (!/^#[0-9A-F]{6}$/.test(normalized)) return prev;
  const deduped = prev.filter((c) => c.toUpperCase() !== normalized);
  return [normalized, ...deduped].slice(0, Math.max(1, max));
}

/**
 * Opens an image in the multi-tab reference popup (or activates it if already open).
 */
export function openReferenceTab(
  tabs: ReferenceTabEntry[],
  itemId: string
): { tabs: ReferenceTabEntry[]; activeTabId: string } {
  const existing = tabs.find((t) => t.itemId === itemId);
  if (existing) {
    return { tabs, activeTabId: existing.id };
  }
  const nextTab: ReferenceTabEntry = { id: itemId, itemId, flipped: false };
  return { tabs: [...tabs, nextTab], activeTabId: nextTab.id };
}

/**
 * Closes a reference tab and picks the adjacent tab if the closed one was active.
 */
export function closeReferenceTab(
  tabs: ReferenceTabEntry[],
  activeTabId: string | null,
  tabId: string
): { tabs: ReferenceTabEntry[]; activeTabId: string | null } {
  const idx = tabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return { tabs, activeTabId };
  const nextTabs = tabs.filter((t) => t.id !== tabId);
  if (activeTabId !== tabId) {
    return { tabs: nextTabs, activeTabId };
  }
  if (nextTabs.length === 0) {
    return { tabs: [], activeTabId: null };
  }
  const fallback = nextTabs[Math.min(idx, nextTabs.length - 1)];
  return { tabs: nextTabs, activeTabId: fallback.id };
}
