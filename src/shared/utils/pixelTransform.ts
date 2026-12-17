import type { VisualPaintLayer } from '../../core/types/vault';

export interface Point2D {
  x: number;
  y: number;
}

export interface BoundsRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PixelSelectionShape =
  | { kind: 'polygon'; points: Point2D[] }
  | { kind: 'rect'; x: number; y: number; w: number; h: number };

export type TransformHandleId =
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | 'rotate'
  | 'move';

export interface PixelTransformState {
  originBounds: BoundsRect;
  tx: number;
  ty: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  lockAspect: boolean;
}

export interface TransformOverlayGeometry {
  center: Point2D;
  corners: {
    nw: Point2D;
    ne: Point2D;
    se: Point2D;
    sw: Point2D;
  };
  handles: Record<Exclude<TransformHandleId, 'move'>, Point2D>;
  rotateStemStart: Point2D;
}

const MIN_SCALE = 0.05;
const MAX_SCALE = 20;

export function createInitialTransformState(
  originBounds: BoundsRect,
  lockAspect = false
): PixelTransformState {
  return {
    originBounds: {
      x: originBounds.x,
      y: originBounds.y,
      w: Math.max(1, originBounds.w),
      h: Math.max(1, originBounds.h),
    },
    tx: 0,
    ty: 0,
    scaleX: 1,
    scaleY: 1,
    rotationDeg: 0,
    lockAspect,
  };
}

export function isTransformIdentity(state: PixelTransformState): boolean {
  return (
    Math.abs(state.tx) < 0.01 &&
    Math.abs(state.ty) < 0.01 &&
    Math.abs(state.scaleX - 1) < 0.001 &&
    Math.abs(state.scaleY - 1) < 0.001 &&
    Math.abs(normalizeAngleDeg(state.rotationDeg)) < 0.05
  );
}

export function normalizeAngleDeg(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (Math.abs(a) < 1e-6) a = 0;
  return a;
}

export function pointInPixelSelection(pt: Point2D, sel: PixelSelectionShape): boolean {
  if (sel.kind === 'rect') {
    return pt.x >= sel.x && pt.x <= sel.x + sel.w && pt.y >= sel.y && pt.y <= sel.y + sel.h;
  }
  const poly = sel.points;
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function computeSelectionBounds(sel: PixelSelectionShape): BoundsRect | null {
  if (sel.kind === 'rect') {
    const w = Math.abs(sel.w);
    const h = Math.abs(sel.h);
    if (w < 1 || h < 1) return null;
    return {
      x: sel.w < 0 ? sel.x + sel.w : sel.x,
      y: sel.h < 0 ? sel.y + sel.h : sel.y,
      w,
      h,
    };
  }
  if (sel.points.length < 3) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of sel.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 1 || h < 1) return null;
  return { x: minX, y: minY, w, h };
}

export function partitionTransformStrokes(
  strokes: VisualPaintLayer['strokes'],
  selection: PixelSelectionShape | null
): {
  targetIds: Set<string>;
  targetStrokes: VisualPaintLayer['strokes'];
  untouchedStrokes: VisualPaintLayer['strokes'];
} {
  if (!selection) {
    return {
      targetIds: new Set(strokes.map((s) => s.id)),
      targetStrokes: strokes,
      untouchedStrokes: [],
    };
  }
  const targetIds = new Set<string>();
  const targetStrokes: VisualPaintLayer['strokes'] = [];
  const untouchedStrokes: VisualPaintLayer['strokes'] = [];
  for (const st of strokes) {
    const hit = st.points.some((pt) => pointInPixelSelection(pt, selection));
    if (hit) {
      targetIds.add(st.id);
      targetStrokes.push(st);
    } else {
      untouchedStrokes.push(st);
    }
  }
  return { targetIds, targetStrokes, untouchedStrokes };
}

export function computeImageDataAlphaBounds(
  imageData: { width: number; height: number; data: Uint8ClampedArray } | null | undefined
): BoundsRect | null {
  if (!imageData) return null;
  const { width, height, data } = imageData;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    const rowOff = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[rowOff + x * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return {
    x: minX,
    y: minY,
    w: Math.max(1, maxX - minX + 1),
    h: Math.max(1, maxY - minY + 1),
  };
}

export function computeTransformBounds(params: {
  strokes: VisualPaintLayer['strokes'];
  selection: PixelSelectionShape | null;
  fillImageData?: { width: number; height: number; data: Uint8ClampedArray } | null;
  canvasWidth: number;
  canvasHeight: number;
}): BoundsRect | null {
  const { strokes, selection, fillImageData, canvasWidth, canvasHeight } = params;

  if (selection) {
    return computeSelectionBounds(selection);
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const st of strokes) {
    if (st.points.length === 0) continue;
    const pad = Math.max(2, st.size * 0.55);
    for (const pt of st.points) {
      if (pt.x - pad < minX) minX = pt.x - pad;
      if (pt.y - pad < minY) minY = pt.y - pad;
      if (pt.x + pad > maxX) maxX = pt.x + pad;
      if (pt.y + pad > maxY) maxY = pt.y + pad;
    }
  }

  const fillBounds = computeImageDataAlphaBounds(fillImageData);
  if (fillBounds) {
    if (fillBounds.x < minX) minX = fillBounds.x;
    if (fillBounds.y < minY) minY = fillBounds.y;
    if (fillBounds.x + fillBounds.w > maxX) maxX = fillBounds.x + fillBounds.w;
    if (fillBounds.y + fillBounds.h > maxY) maxY = fillBounds.y + fillBounds.h;
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;

  const clampedMinX = Math.max(-canvasWidth, Math.min(canvasWidth * 2, minX));
  const clampedMinY = Math.max(-canvasHeight, Math.min(canvasHeight * 2, minY));
  const clampedMaxX = Math.max(clampedMinX + 4, Math.min(canvasWidth * 2, maxX));
  const clampedMaxY = Math.max(clampedMinY + 4, Math.min(canvasHeight * 2, maxY));

  return {
    x: clampedMinX,
    y: clampedMinY,
    w: clampedMaxX - clampedMinX,
    h: clampedMaxY - clampedMinY,
  };
}

export function transformPoint(pt: Point2D, state: PixelTransformState): Point2D {
  const cx = state.originBounds.x + state.originBounds.w / 2;
  const cy = state.originBounds.y + state.originBounds.h / 2;
  const rad = (state.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const sx = (pt.x - cx) * state.scaleX;
  const sy = (pt.y - cy) * state.scaleY;

  return {
    x: cx + state.tx + sx * cos - sy * sin,
    y: cy + state.ty + sx * sin + sy * cos,
  };
}

export function inverseTransformPoint(pt: Point2D, state: PixelTransformState): Point2D {
  const cx = state.originBounds.x + state.originBounds.w / 2;
  const cy = state.originBounds.y + state.originBounds.h / 2;
  const rad = (-state.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const dx = pt.x - (cx + state.tx);
  const dy = pt.y - (cy + state.ty);

  const unrotX = dx * cos - dy * sin;
  const unrotY = dx * sin + dy * cos;

  const safeSX = Math.abs(state.scaleX) < 1e-5 ? (state.scaleX < 0 ? -1e-5 : 1e-5) : state.scaleX;
  const safeSY = Math.abs(state.scaleY) < 1e-5 ? (state.scaleY < 0 ? -1e-5 : 1e-5) : state.scaleY;

  return {
    x: cx + unrotX / safeSX,
    y: cy + unrotY / safeSY,
  };
}

export function getTransformOverlayGeometry(
  state: PixelTransformState,
  rotateStemOffset = 28
): TransformOverlayGeometry {
  const { x, y, w, h } = state.originBounds;
  const cx = x + w / 2;
  const cy = y + h / 2;

  const nw = transformPoint({ x, y }, state);
  const n = transformPoint({ x: cx, y }, state);
  const ne = transformPoint({ x: x + w, y }, state);
  const e = transformPoint({ x: x + w, y: cy }, state);
  const se = transformPoint({ x: x + w, y: y + h }, state);
  const s = transformPoint({ x: cx, y: y + h }, state);
  const sw = transformPoint({ x, y: y + h }, state);
  const wPt = transformPoint({ x, y: cy }, state);
  const center = { x: cx + state.tx, y: cy + state.ty };

  // Place rotate knob outward from the top-center handle along the visual outward normal
  const topDirX = n.x - center.x;
  const topDirY = n.y - center.y;
  const topLen = Math.hypot(topDirX, topDirY);
  const rad = (state.rotationDeg * Math.PI) / 180;
  const ux = topLen > 1e-4 ? topDirX / topLen : Math.sin(rad);
  const uy = topLen > 1e-4 ? topDirY / topLen : -Math.cos(rad);

  const rotate = {
    x: n.x + ux * rotateStemOffset,
    y: n.y + uy * rotateStemOffset,
  };

  return {
    center,
    corners: { nw, ne, se, sw },
    handles: { nw, n, ne, e, se, s, sw, w: wPt, rotate },
    rotateStemStart: n,
  };
}

export function hitTestTransformHandle(
  pt: Point2D,
  state: PixelTransformState,
  hitRadius: number,
  rotateStemOffset = 28
): TransformHandleId | null {
  const geom = getTransformOverlayGeometry(state, rotateStemOffset);
  const r2 = hitRadius * hitRadius;

  const distSq = (a: Point2D, b: Point2D) => {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
  };

  if (distSq(pt, geom.handles.rotate) <= r2 * 1.45) {
    return 'rotate';
  }

  const order: Array<Exclude<TransformHandleId, 'move' | 'rotate'>> = [
    'nw',
    'ne',
    'se',
    'sw',
    'n',
    'e',
    's',
    'w',
  ];
  for (const id of order) {
    if (distSq(pt, geom.handles[id]) <= r2) {
      return id;
    }
  }

  // Inside oriented bounding box -> move
  const local = inverseTransformPoint(pt, state);
  const { x, y, w, h } = state.originBounds;
  if (local.x >= x && local.x <= x + w && local.y >= y && local.y <= y + h) {
    return 'move';
  }

  return null;
}

const HANDLE_SIGN: Record<
  Exclude<TransformHandleId, 'move' | 'rotate'>,
  { sx: -1 | 0 | 1; sy: -1 | 0 | 1 }
> = {
  nw: { sx: -1, sy: -1 },
  n: { sx: 0, sy: -1 },
  ne: { sx: 1, sy: -1 },
  e: { sx: 1, sy: 0 },
  se: { sx: 1, sy: 1 },
  s: { sx: 0, sy: 1 },
  sw: { sx: -1, sy: 1 },
  w: { sx: -1, sy: 0 },
};

function clampSignedScale(absVal: number, sign: number): number {
  const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, absVal));
  return sign < 0 ? -clamped : clamped;
}

/**
 * Computes updated transform state while dragging a handle.
 * Opposite corner/edge stays pinned in world space (unless altKey scales from center).
 */
export function computeHandleTransformDrag(params: {
  startState: PixelTransformState;
  handle: TransformHandleId;
  startPointer: Point2D;
  currentPointer: Point2D;
  shiftKey?: boolean;
  altKey?: boolean;
}): PixelTransformState {
  const { startState, handle, startPointer, currentPointer, shiftKey = false, altKey = false } =
    params;

  if (handle === 'move') {
    let dx = currentPointer.x - startPointer.x;
    let dy = currentPointer.y - startPointer.y;
    if (shiftKey) {
      if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    return {
      ...startState,
      tx: startState.tx + dx,
      ty: startState.ty + dy,
    };
  }

  const cx = startState.originBounds.x + startState.originBounds.w / 2;
  const cy = startState.originBounds.y + startState.originBounds.h / 2;
  const worldCenterX = cx + startState.tx;
  const worldCenterY = cy + startState.ty;

  if (handle === 'rotate') {
    const startAng = Math.atan2(startPointer.y - worldCenterY, startPointer.x - worldCenterX);
    const curAng = Math.atan2(currentPointer.y - worldCenterY, currentPointer.x - worldCenterX);
    let nextDeg = startState.rotationDeg + ((curAng - startAng) * 180) / Math.PI;
    if (shiftKey) {
      nextDeg = Math.round(nextDeg / 15) * 15;
    }
    return {
      ...startState,
      rotationDeg: normalizeAngleDeg(nextDeg),
    };
  }

  const { sx: hx, sy: hy } = HANDLE_SIGN[handle];
  const halfW = startState.originBounds.w / 2;
  const halfH = startState.originBounds.h / 2;
  const signX = startState.scaleX < 0 ? -1 : 1;
  const signY = startState.scaleY < 0 ? -1 : 1;
  const rad = (startState.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Rotate vector from world space into the box's rotated axis frame
  const toBoxAxes = (vx: number, vy: number) => ({
    u: vx * cos + vy * sin,
    v: -vx * sin + vy * cos,
  });

  // Rotate vector from the box's rotated axis frame back into world space
  const fromBoxAxes = (u: number, v: number) => ({
    x: u * cos - v * sin,
    y: u * sin + v * cos,
  });

  // Visual direction of the handle in box-axis space accounts for existing flip signs
  const visHx = hx * signX;
  const visHy = hy * signY;

  if (altKey) {
    const curRel = toBoxAxes(currentPointer.x - worldCenterX, currentPointer.y - worldCenterY);
    let nextAbsX = Math.abs(startState.scaleX);
    let nextAbsY = Math.abs(startState.scaleY);

    if (hx !== 0) {
      nextAbsX = (curRel.u * visHx) / Math.max(1, halfW);
    }
    if (hy !== 0) {
      nextAbsY = (curRel.v * visHy) / Math.max(1, halfH);
    }
    if ((shiftKey || startState.lockAspect) && hx !== 0 && hy !== 0) {
      const ratioX = nextAbsX / Math.max(MIN_SCALE, Math.abs(startState.scaleX));
      const ratioY = nextAbsY / Math.max(MIN_SCALE, Math.abs(startState.scaleY));
      const uniform = Math.max(MIN_SCALE, (ratioX + ratioY) / 2);
      nextAbsX = Math.abs(startState.scaleX) * uniform;
      nextAbsY = Math.abs(startState.scaleY) * uniform;
    }

    return {
      ...startState,
      scaleX: clampSignedScale(nextAbsX, signX),
      scaleY: clampSignedScale(nextAbsY, signY),
    };
  }

  // Opposite anchor in origin local coords
  const anchorOrigin: Point2D = {
    x: cx - hx * halfW,
    y: cy - hy * halfH,
  };
  const anchorWorld = transformPoint(anchorOrigin, startState);

  const deltaFromAnchor = toBoxAxes(
    currentPointer.x - anchorWorld.x,
    currentPointer.y - anchorWorld.y
  );

  let nextAbsX = Math.abs(startState.scaleX);
  let nextAbsY = Math.abs(startState.scaleY);

  if (hx !== 0) {
    nextAbsX = (deltaFromAnchor.u * visHx) / Math.max(1, startState.originBounds.w);
  }
  if (hy !== 0) {
    nextAbsY = (deltaFromAnchor.v * visHy) / Math.max(1, startState.originBounds.h);
  }

  if ((shiftKey || startState.lockAspect) && hx !== 0 && hy !== 0) {
    const baseX = Math.max(MIN_SCALE, Math.abs(startState.scaleX));
    const baseY = Math.max(MIN_SCALE, Math.abs(startState.scaleY));
    const rx = Math.max(MIN_SCALE / baseX, nextAbsX / baseX);
    const ry = Math.max(MIN_SCALE / baseY, nextAbsY / baseY);
    const uniform = Math.abs(rx - 1) >= Math.abs(ry - 1) ? rx : ry;
    nextAbsX = baseX * uniform;
    nextAbsY = baseY * uniform;
  }

  const nextScaleX = clampSignedScale(nextAbsX, signX);
  const nextScaleY = clampSignedScale(nextAbsY, signY);

  // Recompute center so anchorWorld stays strictly pinned
  const anchorOffsetLocalX = (anchorOrigin.x - cx) * nextScaleX;
  const anchorOffsetLocalY = (anchorOrigin.y - cy) * nextScaleY;
  const anchorOffsetWorld = fromBoxAxes(anchorOffsetLocalX, anchorOffsetLocalY);

  const nextWorldCenterX = anchorWorld.x - anchorOffsetWorld.x;
  const nextWorldCenterY = anchorWorld.y - anchorOffsetWorld.y;

  return {
    ...startState,
    tx: nextWorldCenterX - cx,
    ty: nextWorldCenterY - cy,
    scaleX: nextScaleX,
    scaleY: nextScaleY,
  };
}

export function applyTransformToStrokes(
  strokes: VisualPaintLayer['strokes'],
  state: PixelTransformState,
  targetIds?: Set<string>
): VisualPaintLayer['strokes'] {
  if (isTransformIdentity(state)) return strokes;
  const avgScale = (Math.abs(state.scaleX) + Math.abs(state.scaleY)) / 2;

  return strokes.map((st) => {
    if (targetIds && !targetIds.has(st.id)) return st;
    return {
      ...st,
      size: Math.max(1, Math.min(200, +(st.size * avgScale).toFixed(2))),
      points: st.points.map((pt) => {
        const next = transformPoint(pt, state);
        return pt.t !== undefined ? { x: next.x, y: next.y, t: pt.t } : next;
      }),
    };
  });
}

export function applyTransformToSelection(
  selection: PixelSelectionShape | null,
  state: PixelTransformState
): PixelSelectionShape | null {
  if (!selection) return null;
  if (isTransformIdentity(state)) return selection;

  const isAxisAligned = Math.abs(normalizeAngleDeg(state.rotationDeg)) < 0.05;
  if (selection.kind === 'rect' && isAxisAligned) {
    const p1 = transformPoint({ x: selection.x, y: selection.y }, state);
    const p2 = transformPoint({ x: selection.x + selection.w, y: selection.y + selection.h }, state);
    const minX = Math.min(p1.x, p2.x);
    const minY = Math.min(p1.y, p2.y);
    return {
      kind: 'rect',
      x: minX,
      y: minY,
      w: Math.max(1, Math.abs(p2.x - p1.x)),
      h: Math.max(1, Math.abs(p2.y - p1.y)),
    };
  }

  const pts =
    selection.kind === 'rect'
      ? [
          { x: selection.x, y: selection.y },
          { x: selection.x + selection.w, y: selection.y },
          { x: selection.x + selection.w, y: selection.y + selection.h },
          { x: selection.x, y: selection.y + selection.h },
        ]
      : selection.points;

  return {
    kind: 'polygon',
    points: pts.map((p) => transformPoint(p, state)),
  };
}
