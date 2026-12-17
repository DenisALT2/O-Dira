import type { StudioFilmClip, StudioVectorShape } from '../../core/types/vault';

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
export type AlignMode = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom';

export interface RectBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapGuide {
  axis: 'x' | 'y';
  pos: number;
  kind: 'center' | 'edge';
}

/**
 * Pure translation helper for VectorCraft shapes.
 * Crucial: also shifts every point inside freehand/bezier `path` shapes.
 */
export function translateVectorShape(
  shape: StudioVectorShape,
  dx: number,
  dy: number
): StudioVectorShape {
  const nextX = Math.round(shape.x + dx);
  const nextY = Math.round(shape.y + dy);
  const actualDx = nextX - shape.x;
  const actualDy = nextY - shape.y;
  if (shape.kind === 'path' && shape.points && shape.points.length > 0) {
    return {
      ...shape,
      x: nextX,
      y: nextY,
      points: shape.points.map((p) => ({
        x: +(p.x + actualDx).toFixed(2),
        y: +(p.y + actualDy).toFixed(2),
      })),
    };
  }
  return { ...shape, x: nextX, y: nextY };
}

/**
 * Compute new bounding box given an 8-point resize handle and pointer delta.
 * Optionally preserves aspect ratio when `lockAspect` (Shift) is held.
 */
export function resizeRectByHandle(
  orig: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  dx: number,
  dy: number,
  opts?: { minW?: number; minH?: number; lockAspect?: boolean }
): { x: number; y: number; width: number; height: number } {
  const minW = opts?.minW ?? 12;
  const minH = opts?.minH ?? 12;
  let left = orig.x;
  let right = orig.x + orig.width;
  let top = orig.y;
  let bottom = orig.y + orig.height;

  if (handle.includes('e')) right = Math.max(left + minW, orig.x + orig.width + dx);
  if (handle.includes('w')) left = Math.min(right - minW, orig.x + dx);
  if (handle.includes('s')) bottom = Math.max(top + minH, orig.y + orig.height + dy);
  if (handle.includes('n')) top = Math.min(bottom - minH, orig.y + dy);

  let width = Math.max(minW, right - left);
  let height = Math.max(minH, bottom - top);

  if (opts?.lockAspect && orig.width > 0 && orig.height > 0 && handle.length === 2) {
    const aspect = orig.width / orig.height;
    if (width / Math.max(1, height) > aspect) {
      height = Math.max(minH, width / aspect);
    } else {
      width = Math.max(minW, height * aspect);
    }
    if (handle.includes('w')) left = orig.x + orig.width - width;
    if (handle.includes('n')) top = orig.y + orig.height - height;
  }

  return {
    x: Math.round(left),
    y: Math.round(top),
    width: Math.round(width),
    height: Math.round(height),
  };
}

/**
 * Resize any VectorCraft shape, scaling path points and text fontSize proportionally.
 */
export function resizeVectorShape(
  orig: StudioVectorShape,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  lockAspect = false
): StudioVectorShape {
  if (orig.kind === 'line') {
    if (handle === 'w' || handle === 'nw' || handle === 'sw') {
      const endX = orig.x + orig.width;
      const endY = orig.y + orig.height;
      const nx = Math.round(orig.x + dx);
      const ny = Math.round(orig.y + dy);
      return { ...orig, x: nx, y: ny, width: endX - nx, height: endY - ny };
    }
    return {
      ...orig,
      width: Math.round(orig.width + dx),
      height: Math.round(orig.height + dy),
    };
  }

  const nextBox = resizeRectByHandle(
    { x: orig.x, y: orig.y, width: orig.width, height: orig.height },
    handle,
    dx,
    dy,
    { minW: 12, minH: 12, lockAspect }
  );

  if (orig.kind === 'path' && orig.points && orig.points.length > 0) {
    const sx = orig.width > 0 ? nextBox.width / orig.width : 1;
    const sy = orig.height > 0 ? nextBox.height / orig.height : 1;
    return {
      ...orig,
      ...nextBox,
      points: orig.points.map((p) => ({
        x: +(nextBox.x + (p.x - orig.x) * sx).toFixed(2),
        y: +(nextBox.y + (p.y - orig.y) * sy).toFixed(2),
      })),
    };
  }

  if (orig.kind === 'text' && orig.height > 0) {
    const ratio = nextBox.height / orig.height;
    const nextFont = Math.max(10, Math.min(360, Math.round((orig.fontSize || 48) * ratio)));
    return { ...orig, ...nextBox, fontSize: nextFont };
  }

  return { ...orig, ...nextBox };
}

/**
 * Recompute bounding box for a path after editing its anchor points.
 */
export function recomputePathBounds(
  shape: StudioVectorShape,
  points: Array<{ x: number; y: number }>
): StudioVectorShape {
  if (points.length === 0) return { ...shape, points };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return {
    ...shape,
    x: Math.round(minX),
    y: Math.round(minY),
    width: Math.max(8, Math.round(Math.max(...xs) - minX)),
    height: Math.max(8, Math.round(Math.max(...ys) - minY)),
    points,
  };
}

/**
 * Ramer-Douglas-Peucker simplification to turn raw pointer trails into clean editable vector nodes.
 */
export function simplifyPathPoints(
  points: Array<{ x: number; y: number }>,
  epsilon = 4
): Array<{ x: number; y: number }> {
  if (points.length <= 2) return points;

  const perpDist = (
    p: { x: number; y: number },
    a: { x: number; y: number },
    b: { x: number; y: number }
  ) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  };

  let maxDist = 0;
  let index = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpDist(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }

  if (maxDist > epsilon) {
    const left = simplifyPathPoints(points.slice(0, index + 1), epsilon);
    const right = simplifyPathPoints(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

/**
 * Flip a vector shape horizontally or vertically inside its own bounding box.
 */
export function flipVectorShape(
  shape: StudioVectorShape,
  axis: 'h' | 'v'
): StudioVectorShape {
  if (shape.kind === 'path' && shape.points && shape.points.length > 0) {
    const cx = shape.x + shape.width / 2;
    const cy = shape.y + shape.height / 2;
    return {
      ...shape,
      points: shape.points.map((p) => ({
        x: axis === 'h' ? +(2 * cx - p.x).toFixed(2) : p.x,
        y: axis === 'v' ? +(2 * cy - p.y).toFixed(2) : p.y,
      })),
    };
  }
  if (shape.kind === 'line') {
    if (axis === 'h') {
      return { ...shape, x: shape.x + shape.width, width: -shape.width };
    }
    return { ...shape, y: shape.y + shape.height, height: -shape.height };
  }
  return { ...shape, rotation: -shape.rotation };
}

/**
 * Compute smart alignment snap guides while dragging a bounding box against siblings/artboard.
 */
export function computeSnapGuides(
  moving: { x: number; y: number; width: number; height: number },
  targets: Array<{ x: number; y: number; width: number; height: number }>,
  threshold = 6
): { x: number; y: number; guides: SnapGuide[] } {
  const mLeft = moving.x;
  const mCx = moving.x + moving.width / 2;
  const mRight = moving.x + moving.width;
  const mTop = moving.y;
  const mCy = moving.y + moving.height / 2;
  const mBot = moving.y + moving.height;

  let bestDx = threshold + 1;
  let snapX: { pos: number; kind: 'center' | 'edge'; delta: number } | null = null;
  let bestDy = threshold + 1;
  let snapY: { pos: number; kind: 'center' | 'edge'; delta: number } | null = null;

  for (const t of targets) {
    const tXs: Array<[number, 'center' | 'edge']> = [
      [t.x, 'edge'],
      [t.x + t.width / 2, 'center'],
      [t.x + t.width, 'edge'],
    ];
    for (const mVal of [mLeft, mCx, mRight]) {
      for (const [tVal, kind] of tXs) {
        const diff = Math.abs(tVal - mVal);
        if (diff <= threshold && diff < bestDx) {
          bestDx = diff;
          snapX = { pos: tVal, kind, delta: tVal - mVal };
        }
      }
    }

    const tYs: Array<[number, 'center' | 'edge']> = [
      [t.y, 'edge'],
      [t.y + t.height / 2, 'center'],
      [t.y + t.height, 'edge'],
    ];
    for (const mVal of [mTop, mCy, mBot]) {
      for (const [tVal, kind] of tYs) {
        const diff = Math.abs(tVal - mVal);
        if (diff <= threshold && diff < bestDy) {
          bestDy = diff;
          snapY = { pos: tVal, kind, delta: tVal - mVal };
        }
      }
    }
  }

  const guides: SnapGuide[] = [];
  let outX = moving.x;
  let outY = moving.y;
  if (snapX) {
    outX = Math.round(moving.x + snapX.delta);
    guides.push({ axis: 'x', pos: snapX.pos, kind: snapX.kind });
  }
  if (snapY) {
    outY = Math.round(moving.y + snapY.delta);
    guides.push({ axis: 'y', pos: snapY.pos, kind: snapY.kind });
  }
  return { x: outX, y: outY, guides };
}

/**
 * Align a set of rectangular items against their combined bounds (or an optional container when only 1 is selected).
 */
export function computeAlignedDeltas(
  items: RectBox[],
  mode: AlignMode,
  container?: { x: number; y: number; width: number; height: number }
): Record<string, { dx: number; dy: number }> {
  if (items.length === 0) return {};
  const bounds =
    items.length === 1 && container
      ? {
          minX: container.x,
          minY: container.y,
          maxX: container.x + container.width,
          maxY: container.y + container.height,
        }
      : {
          minX: Math.min(...items.map((i) => i.x)),
          minY: Math.min(...items.map((i) => i.y)),
          maxX: Math.max(...items.map((i) => i.x + i.width)),
          maxY: Math.max(...items.map((i) => i.y + i.height)),
        };

  const midX = (bounds.minX + bounds.maxX) / 2;
  const midY = (bounds.minY + bounds.maxY) / 2;
  const out: Record<string, { dx: number; dy: number }> = {};

  for (const it of items) {
    let tx = it.x;
    let ty = it.y;
    if (mode === 'left') tx = bounds.minX;
    else if (mode === 'centerX') tx = midX - it.width / 2;
    else if (mode === 'right') tx = bounds.maxX - it.width;
    else if (mode === 'top') ty = bounds.minY;
    else if (mode === 'centerY') ty = midY - it.height / 2;
    else if (mode === 'bottom') ty = bounds.maxY - it.height;
    out[it.id] = { dx: Math.round(tx - it.x), dy: Math.round(ty - it.y) };
  }
  return out;
}

/**
 * Evenly distribute 3+ boxes along X or Y axis.
 */
export function computeDistributeDeltas(
  items: RectBox[],
  axis: 'x' | 'y'
): Record<string, { dx: number; dy: number }> {
  if (items.length < 3) return {};
  const sorted = [...items].sort((a, b) => (axis === 'x' ? a.x - b.x : a.y - b.y));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const totalSpan =
    axis === 'x'
      ? last.x + last.width - first.x
      : last.y + last.height - first.y;
  const totalSize = sorted.reduce((acc, it) => acc + (axis === 'x' ? it.width : it.height), 0);
  const gap = (totalSpan - totalSize) / (sorted.length - 1);

  const out: Record<string, { dx: number; dy: number }> = {};
  let cursor = axis === 'x' ? first.x : first.y;
  for (const it of sorted) {
    if (axis === 'x') {
      out[it.id] = { dx: Math.round(cursor - it.x), dy: 0 };
      cursor += it.width + gap;
    } else {
      out[it.id] = { dx: 0, dy: Math.round(cursor - it.y) };
      cursor += it.height + gap;
    }
  }
  return out;
}

/**
 * Reorder any array of `{ id }` objects by dragging `sourceId` onto `targetId`.
 */
export function reorderById<T extends { id: string }>(
  items: T[],
  sourceId: string,
  targetId: string,
  position: 'before' | 'after' = 'before'
): T[] {
  if (sourceId === targetId) return items;
  const fromIdx = items.findIndex((i) => i.id === sourceId);
  const targetIdx = items.findIndex((i) => i.id === targetId);
  if (fromIdx < 0 || targetIdx < 0) return items;
  const copy = [...items];
  const [moved] = copy.splice(fromIdx, 1);
  const newTargetIdx = copy.findIndex((i) => i.id === targetId);
  const insertAt = position === 'after' ? newTargetIdx + 1 : newTargetIdx;
  copy.splice(insertAt, 0, moved);
  return copy;
}

// --- FilmCraft pure timeline math ---

export interface TimelineClipSpan {
  clip: StudioFilmClip;
  index: number;
  start: number; // timeline seconds
  end: number; // timeline seconds
  effectiveDuration: number; // seconds after speed
}

export function getClipEffectiveDuration(clip: StudioFilmClip): number {
  const speed = clip.speed && clip.speed > 0 ? clip.speed : 1;
  return Math.max(0.2, (clip.trimEnd - clip.trimStart) / speed);
}

export function computeTimelineLayout(clips: StudioFilmClip[]): {
  spans: TimelineClipSpan[];
  totalDuration: number;
} {
  let cursor = 0;
  const spans: TimelineClipSpan[] = clips.map((clip, index) => {
    const effectiveDuration = getClipEffectiveDuration(clip);
    const start = cursor;
    const end = cursor + effectiveDuration;
    cursor = end;
    return { clip, index, start, end, effectiveDuration };
  });
  return { spans, totalDuration: cursor };
}

export function findClipAtTime(
  clips: StudioFilmClip[],
  timeSec: number
): {
  span: TimelineClipSpan;
  localOffset: number; // seconds within effective span
  sourceTime: number; // seconds inside original media
} | null {
  const { spans, totalDuration } = computeTimelineLayout(clips);
  if (spans.length === 0) return null;
  const t = Math.max(0, Math.min(totalDuration, timeSec));
  const found =
    spans.find((s, i) => t >= s.start && (t < s.end || i === spans.length - 1)) ||
    spans[spans.length - 1];
  const localOffset = Math.max(0, Math.min(found.effectiveDuration, t - found.start));
  const speed = found.clip.speed && found.clip.speed > 0 ? found.clip.speed : 1;
  const sourceTime = Math.min(found.clip.trimEnd, found.clip.trimStart + localOffset * speed);
  return { span: found, localOffset, sourceTime };
}

export function splitClipAtTimelineTime(
  clips: StudioFilmClip[],
  timeSec: number,
  makeId: () => string
): { clips: StudioFilmClip[]; createdId: string | null } {
  const hit = findClipAtTime(clips, timeSec);
  if (!hit) return { clips, createdId: null };
  const { clip, index } = hit.span;
  const minSourceSpan = 0.25;
  const cut = hit.sourceTime;
  if (cut - clip.trimStart < minSourceSpan || clip.trimEnd - cut < minSourceSpan) {
    return { clips, createdId: null };
  }
  const first: StudioFilmClip = { ...clip, trimEnd: +cut.toFixed(3) };
  const createdId = makeId();
  const second: StudioFilmClip = {
    ...clip,
    id: createdId,
    name: clip.name.endsWith(' (2)') ? clip.name : `${clip.name} (2)`,
    trimStart: +cut.toFixed(3),
    transition: 'none',
  };
  const next = [...clips];
  next.splice(index, 1, first, second);
  return { clips: next, createdId };
}

export function trimClipEdge(
  clip: StudioFilmClip,
  edge: 'left' | 'right',
  deltaSourceSec: number
): StudioFilmClip {
  const minSpan = 0.3;
  if (edge === 'left') {
    if (clip.kind === 'video') {
      const nextStart = Math.max(0, Math.min(clip.trimEnd - minSpan, clip.trimStart + deltaSourceSec));
      return { ...clip, trimStart: +nextStart.toFixed(2) };
    }
    // For images & title cards, trimming left simply shortens/extends duration
    const curDur = clip.trimEnd - clip.trimStart;
    const nextDur = Math.max(minSpan, Math.min(60, curDur - deltaSourceSec));
    return { ...clip, duration: Math.max(clip.duration, nextDur), trimStart: 0, trimEnd: +nextDur.toFixed(2) };
  }
  // Right edge
  if (clip.kind === 'video') {
    const nextEnd = Math.max(clip.trimStart + minSpan, Math.min(clip.duration, clip.trimEnd + deltaSourceSec));
    return { ...clip, trimEnd: +nextEnd.toFixed(2) };
  }
  const nextEnd = Math.max(clip.trimStart + minSpan, Math.min(60, clip.trimEnd + deltaSourceSec));
  return { ...clip, duration: Math.max(clip.duration, nextEnd), trimEnd: +nextEnd.toFixed(2) };
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.0';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}
