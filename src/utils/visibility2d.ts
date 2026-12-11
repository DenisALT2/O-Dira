/**
 * 2D Visibility Polygon via angular sweep over wall vertices for RPG VTT.
 *
 * - Supports clickable doors (`open` | `closed` | `locked`): open doors let light pass.
 * - Splits intersecting wall segments and wraps with a bounding box.
 * - Designed to be recalculated only when a token moves or a door toggles.
 */

export interface Point2D {
  x: number;
  y: number;
}

export type DoorState = 'open' | 'closed' | 'locked';

export interface WallSegment2D {
  id: string;
  a: Point2D;
  b: Point2D;
  isDoor?: boolean;
  doorState?: DoorState;
}

export interface BoundingBox2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const EPS = 1e-6;
const ANGLE_JITTER = 1e-4;

function raySegmentIntersect(
  origin: Point2D,
  dir: Point2D,
  segA: Point2D,
  segB: Point2D
): { x: number; y: number; dist: number } | null {
  const sx = segB.x - segA.x;
  const sy = segB.y - segA.y;
  const denom = dir.x * sy - dir.y * sx;
  if (Math.abs(denom) < EPS) return null;

  const qpx = segA.x - origin.x;
  const qpy = segA.y - origin.y;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * dir.y - qpy * dir.x) / denom;

  if (t >= 0 && u >= -EPS && u <= 1 + EPS) {
    return {
      x: origin.x + t * dir.x,
      y: origin.y + t * dir.y,
      dist: t,
    };
  }
  return null;
}

function segmentSegmentIntersection(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  d: Point2D
): Point2D | null {
  const r = { x: b.x - a.x, y: b.y - a.y };
  const s = { x: d.x - c.x, y: d.y - c.y };
  const denom = r.x * s.y - r.y * s.x;
  if (Math.abs(denom) < EPS) return null;
  const qpx = c.x - a.x;
  const qpy = c.y - a.y;
  const t = (qpx * s.y - qpy * s.x) / denom;
  const u = (qpx * r.y - qpy * r.x) / denom;
  if (t > EPS && t < 1 - EPS && u > EPS && u < 1 - EPS) {
    return { x: a.x + t * r.x, y: a.y + t * r.y };
  }
  return null;
}

/**
 * Cycles a door state: closed -> open -> locked -> closed.
 */
export function cycleDoorState(state: DoorState = 'closed'): DoorState {
  if (state === 'closed') return 'open';
  if (state === 'open') return 'locked';
  return 'closed';
}

/**
 * Computes the 2D visibility polygon from `origin` given `walls` and a `bounds` box.
 * Open doors are excluded from occlusion; intersecting walls are split cleanly.
 */
export function computeVisibilityPolygon2D(
  origin: Point2D,
  walls: WallSegment2D[],
  bounds: BoundingBox2D
): Point2D[] {
  const blocking: Array<{ a: Point2D; b: Point2D }> = [
    { a: { x: bounds.minX, y: bounds.minY }, b: { x: bounds.maxX, y: bounds.minY } },
    { a: { x: bounds.maxX, y: bounds.minY }, b: { x: bounds.maxX, y: bounds.maxY } },
    { a: { x: bounds.maxX, y: bounds.maxY }, b: { x: bounds.minX, y: bounds.maxY } },
    { a: { x: bounds.minX, y: bounds.maxY }, b: { x: bounds.minX, y: bounds.minY } },
  ];

  for (const w of walls) {
    if (w.isDoor && w.doorState === 'open') continue;
    blocking.push({ a: w.a, b: w.b });
  }

  // Collect all unique vertices including segment-segment intersections
  const vertices: Point2D[] = [];
  for (const seg of blocking) {
    vertices.push(seg.a, seg.b);
  }
  for (let i = 0; i < blocking.length; i += 1) {
    for (let j = i + 1; j < blocking.length; j += 1) {
      const hit = segmentSegmentIntersection(
        blocking[i].a,
        blocking[i].b,
        blocking[j].a,
        blocking[j].b
      );
      if (hit) vertices.push(hit);
    }
  }

  // Build angular sweep rays (-jitter, 0, +jitter) per vertex
  const angles: number[] = [];
  for (const v of vertices) {
    const base = Math.atan2(v.y - origin.y, v.x - origin.x);
    angles.push(base - ANGLE_JITTER, base, base + ANGLE_JITTER);
  }

  const hits: Array<{ x: number; y: number; angle: number }> = [];
  for (const angle of angles) {
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    let closest: { x: number; y: number; dist: number } | null = null;
    for (const seg of blocking) {
      const hit = raySegmentIntersect(origin, dir, seg.a, seg.b);
      if (hit && (!closest || hit.dist < closest.dist)) {
        closest = hit;
      }
    }
    if (closest) {
      hits.push({ x: closest.x, y: closest.y, angle });
    }
  }

  hits.sort((a, b) => a.angle - b.angle);

  // Deduplicate near-identical consecutive vertices
  const polygon: Point2D[] = [];
  for (const pt of hits) {
    const prev = polygon[polygon.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.5) {
      polygon.push({ x: pt.x, y: pt.y });
    }
  }
  return polygon;
}
