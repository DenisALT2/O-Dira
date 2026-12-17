import type { CharacterAvatarConfig } from '../../core/types/vault';

export type SculptPartId =
  | 'body_left'
  | 'body_right'
  | 'ear_left'
  | 'ear_right'
  | 'face_top'
  | 'face_left'
  | 'face_right'
  | 'face_chin'
  | 'brow_left'
  | 'brow_right'
  | 'eye_left'
  | 'eye_right'
  | 'nose'
  | 'mouth'
  | 'hair_back'
  | 'hair_side'
  | 'hair_front'
  | 'hair_top';

export interface SculptPartMeta {
  id: SculptPartId;
  label: string;
  mirrorId?: SculptPartId;
  /**
   * 'vertex' lines directly displace that contour edge's bezier points (dx, dy).
   * 'stretch' parts deform that individual part's scale (sx, sy) when its lineart is pulled,
   * and translate (dx, dy) when moved via directional arrows.
   */
  mode: 'vertex' | 'stretch';
  /** Horizontal side bias for outward stretch on anchored parts (-1 = left-anchored outward left, 1 = right-anchored outward right, 0 = centered around own cx) */
  outwardBiasX?: -1 | 0 | 1;
  cx: number;
  cy: number;
  arrowRadiusX: number;
  arrowRadiusY: number;
}

export const SCULPT_PART_LIST: SculptPartMeta[] = [
  { id: 'body_left', label: 'Ombro Esquerdo', mirrorId: 'body_right', mode: 'vertex', cx: 122, cy: 196, arrowRadiusX: 20, arrowRadiusY: 20 },
  { id: 'body_right', label: 'Ombro Direito', mirrorId: 'body_left', mode: 'vertex', cx: 198, cy: 196, arrowRadiusX: 20, arrowRadiusY: 20 },
  { id: 'ear_left', label: 'Orelha Esquerda', mirrorId: 'ear_right', mode: 'stretch', outwardBiasX: -1, cx: 120, cy: 112, arrowRadiusX: 16, arrowRadiusY: 16 },
  { id: 'ear_right', label: 'Orelha Direita', mirrorId: 'ear_left', mode: 'stretch', outwardBiasX: 1, cx: 200, cy: 112, arrowRadiusX: 16, arrowRadiusY: 16 },
  { id: 'face_top', label: 'Topo da Cabeça', mode: 'vertex', cx: 160, cy: 52, arrowRadiusX: 22, arrowRadiusY: 16 },
  { id: 'face_left', label: 'Lateral Esquerda do Rosto', mirrorId: 'face_right', mode: 'vertex', cx: 127, cy: 118, arrowRadiusX: 18, arrowRadiusY: 20 },
  { id: 'face_right', label: 'Lateral Direita do Rosto', mirrorId: 'face_left', mode: 'vertex', cx: 193, cy: 118, arrowRadiusX: 18, arrowRadiusY: 20 },
  { id: 'face_chin', label: 'Queixo', mode: 'vertex', cx: 160, cy: 150, arrowRadiusX: 20, arrowRadiusY: 16 },
  { id: 'brow_left', label: 'Sobrancelha Esquerda', mirrorId: 'brow_right', mode: 'stretch', outwardBiasX: 0, cx: 144, cy: 92, arrowRadiusX: 18, arrowRadiusY: 12 },
  { id: 'brow_right', label: 'Sobrancelha Direita', mirrorId: 'brow_left', mode: 'stretch', outwardBiasX: 0, cx: 176, cy: 92, arrowRadiusX: 18, arrowRadiusY: 12 },
  { id: 'eye_left', label: 'Olho Esquerdo', mirrorId: 'eye_right', mode: 'stretch', outwardBiasX: 0, cx: 144, cy: 104, arrowRadiusX: 18, arrowRadiusY: 14 },
  { id: 'eye_right', label: 'Olho Direito', mirrorId: 'eye_left', mode: 'stretch', outwardBiasX: 0, cx: 176, cy: 104, arrowRadiusX: 18, arrowRadiusY: 14 },
  { id: 'nose', label: 'Nariz', mode: 'stretch', outwardBiasX: 0, cx: 160, cy: 122, arrowRadiusX: 15, arrowRadiusY: 15 },
  { id: 'mouth', label: 'Boca', mode: 'stretch', outwardBiasX: 0, cx: 160, cy: 136, arrowRadiusX: 20, arrowRadiusY: 13 },
  { id: 'hair_back', label: 'Cabelo Traseiro', mode: 'stretch', outwardBiasX: 0, cx: 160, cy: 142, arrowRadiusX: 44, arrowRadiusY: 26 },
  { id: 'hair_side', label: 'Mechas Laterais', mode: 'stretch', outwardBiasX: 0, cx: 160, cy: 112, arrowRadiusX: 38, arrowRadiusY: 20 },
  { id: 'hair_front', label: 'Franja', mode: 'stretch', outwardBiasX: 0, cx: 160, cy: 74, arrowRadiusX: 32, arrowRadiusY: 16 },
  { id: 'hair_top', label: 'Topo / Ahoge', mode: 'stretch', outwardBiasX: 0, cx: 160, cy: 46, arrowRadiusX: 24, arrowRadiusY: 14 },
];

export function getSculptPartMeta(partId: SculptPartId): SculptPartMeta | undefined {
  return SCULPT_PART_LIST.find((p) => p.id === partId);
}

export function getMirrorPartId(partId: SculptPartId): SculptPartId | null {
  return getSculptPartMeta(partId)?.mirrorId ?? null;
}

const clampNum = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round1 = (v: number) => Number(v.toFixed(1));
const round3 = (v: number) => Number(v.toFixed(3));

/**
 * Computes effective SVG lineart stroke width from the user's Espessura da linha slider (0..4.5).
 * Respects 0 cleanly for lineless art.
 */
export function computeLineStrokeWidth(outlineWidth?: number): number {
  if (typeof outlineWidth !== 'number' || Number.isNaN(outlineWidth)) return 1.6;
  return clampNum(Number(outlineWidth.toFixed(2)), 0, 4.5);
}

/**
 * Computes a normalized shadow intensity factor (0..2.22, with 0.45 -> 1.0 baseline)
 * from the user's Sombras slider (0..1).
 */
export function computeShadowScale(shadowIntensity?: number): number {
  const raw = typeof shadowIntensity === 'number' && !Number.isNaN(shadowIntensity) ? shadowIntensity : 0.45;
  return clampNum(raw, 0, 1) / 0.45;
}

/**
 * Nudges or moves a selected anatomical line/part using directional arrows (dx, dy) with ZERO bounds limit.
 * If `mirror` is true (Shift held) and the part has an equivalent counterpart, mirrors horizontal movement (-dx, +dy).
 */
export function applyMoveArrowStep(
  partId: SculptPartId,
  dirX: number,
  dirY: number,
  step: number,
  config: CharacterAvatarConfig,
  mirror = false
): Partial<CharacterAvatarConfig> {
  const nextOffsets = { ...(config.sculptOffsets || {}) };
  const cur = nextOffsets[partId] || {};
  nextOffsets[partId] = {
    ...cur,
    dx: round1((cur.dx ?? 0) + dirX * step),
    dy: round1((cur.dy ?? 0) + dirY * step),
  };

  if (mirror) {
    const mirrorId = getMirrorPartId(partId);
    if (mirrorId) {
      const mCur = nextOffsets[mirrorId] || {};
      nextOffsets[mirrorId] = {
        ...mCur,
        dx: round1((mCur.dx ?? 0) - dirX * step),
        dy: round1((mCur.dy ?? 0) + dirY * step),
      };
    }
  }

  return { sculptOffsets: nextOffsets };
}

/**
 * Computes unlimited live move offset while dragging one of the directional arrow handles.
 * If `mirror` is true (Shift held) and the part has a counterpart, mirrors horizontal drag (-dx, +dy).
 */
export function applyMoveArrowDrag(
  partId: SculptPartId,
  dx: number,
  dy: number,
  axis: 'x' | 'y' | 'xy',
  origConfig: CharacterAvatarConfig,
  mirror = false
): Partial<CharacterAvatarConfig> {
  const nextOffsets = { ...(origConfig.sculptOffsets || {}) };
  const cur = nextOffsets[partId] || {};
  const addX = axis === 'y' ? 0 : dx;
  const addY = axis === 'x' ? 0 : dy;

  nextOffsets[partId] = {
    ...cur,
    dx: round1((cur.dx ?? 0) + addX),
    dy: round1((cur.dy ?? 0) + addY),
  };

  if (mirror) {
    const mirrorId = getMirrorPartId(partId);
    if (mirrorId) {
      const mCur = nextOffsets[mirrorId] || {};
      nextOffsets[mirrorId] = {
        ...mCur,
        dx: round1((mCur.dx ?? 0) - addX),
        dy: round1((mCur.dy ?? 0) + addY),
      };
    }
  }

  return { sculptOffsets: nextOffsets };
}

/**
 * Per-line direct vector lineart pulling with ZERO stretch/move limits:
 * - Default (mirror = false): modifies ONLY the specific line/part being pulled.
 * - Shift held (mirror = true): replicates the deformation onto its equivalent counterpart (if one exists).
 * - 'vertex' lines (face_top, face_left, face_right, face_chin, body_left, body_right) displace
 *   that specific bezier line directly 1:1 with the cursor.
 * - 'stretch' parts (ear_left/right, eye_left/right, brow_left/right, nose, mouth, hair) stretch
 *   that individual part's (sx, sy) with no upper limit.
 */
export function applyLineartDragDeform(
  partId: SculptPartId,
  dx: number,
  dy: number,
  startSvgX: number,
  startSvgY: number,
  origConfig: CharacterAvatarConfig,
  mirror = false
): Partial<CharacterAvatarConfig> {
  const meta = getSculptPartMeta(partId);
  const nextOffsets = { ...(origConfig.sculptOffsets || {}) };
  const cur = nextOffsets[partId] || {};

  if (!meta || meta.mode === 'vertex') {
    nextOffsets[partId] = {
      ...cur,
      dx: round1((cur.dx ?? 0) + dx),
      dy: round1((cur.dy ?? 0) + dy),
    };
    if (mirror && meta?.mirrorId) {
      const mCur = nextOffsets[meta.mirrorId] || {};
      nextOffsets[meta.mirrorId] = {
        ...mCur,
        dx: round1((mCur.dx ?? 0) - dx),
        dy: round1((mCur.dy ?? 0) + dy),
      };
    }
    return { sculptOffsets: nextOffsets };
  }

  // 'stretch' mode for individual anatomical parts (unbounded upper stretch, safe floor 0.08)
  const centerX = meta.cx + (cur.dx ?? 0);
  const centerY = meta.cy + (cur.dy ?? 0);
  const sideX = meta.outwardBiasX
    ? meta.outwardBiasX
    : startSvgX < centerX - 1.5
    ? -1
    : 1;
  const sideY = startSvgY < centerY - 1.5 ? -1 : 1;

  const outwardX = dx * sideX;
  const outwardY = dy * sideY;

  const deltaSx = outwardX * 0.025;
  const deltaSy = outwardY * 0.025;

  nextOffsets[partId] = {
    ...cur,
    sx: round3(Math.max(0.08, (cur.sx ?? 1) + deltaSx)),
    sy: round3(Math.max(0.08, (cur.sy ?? 1) + deltaSy)),
  };

  if (mirror && meta.mirrorId) {
    const mCur = nextOffsets[meta.mirrorId] || {};
    nextOffsets[meta.mirrorId] = {
      ...mCur,
      sx: round3(Math.max(0.08, (mCur.sx ?? 1) + deltaSx)),
      sy: round3(Math.max(0.08, (mCur.sy ?? 1) + deltaSy)),
    };
  }

  return { sculptOffsets: nextOffsets };
}

export type SculptToolMode = 'deform' | 'move' | 'rotate';

/**
 * In 'move' or 'rotate' modes, dragging any face contour edge transforms the whole head ('head')
 * and dragging a shoulder contour transforms the body ('body'), while dragging individual
 * features (eyes, brows, ears, nose, mouth, or each hair layer) transforms that exact part.
 */
export function resolveModeTargetKey(partId: SculptPartId, mode: SculptToolMode): string {
  if (mode !== 'deform') {
    if (
      partId === 'face_top' ||
      partId === 'face_left' ||
      partId === 'face_right' ||
      partId === 'face_chin'
    ) {
      return 'head';
    }
    if (partId === 'body_left' || partId === 'body_right') {
      return 'body';
    }
  }
  return partId;
}

/**
 * Computes unlimited position translation (dx, dy) when dragging in Move mode.
 * Face contours move the whole head; body contours move the body; individual features move themselves.
 * If `mirror` is true (Shift held) and the feature has a counterpart, mirrors horizontal movement (-dx, +dy).
 */
export function applyModeMoveDrag(
  partId: SculptPartId,
  dx: number,
  dy: number,
  origConfig: CharacterAvatarConfig,
  mirror = false
): Partial<CharacterAvatarConfig> {
  const targetKey = resolveModeTargetKey(partId, 'move');
  const nextOffsets = { ...(origConfig.sculptOffsets || {}) };
  const cur = nextOffsets[targetKey] || {};

  nextOffsets[targetKey] = {
    ...cur,
    dx: round1((cur.dx ?? 0) + dx),
    dy: round1((cur.dy ?? 0) + dy),
  };

  if (mirror && targetKey === partId) {
    const mirrorId = getMirrorPartId(partId);
    if (mirrorId) {
      const mCur = nextOffsets[mirrorId] || {};
      nextOffsets[mirrorId] = {
        ...mCur,
        dx: round1((mCur.dx ?? 0) - dx),
        dy: round1((mCur.dy ?? 0) + dy),
      };
    }
  }

  return { sculptOffsets: nextOffsets };
}

/**
 * Computes unlimited rotation angle (rot in degrees) when dragging in Rotate mode.
 * Uses true circular angle around the pivot when starting away from the pivot, and smooth
 * horizontal angle mapping when starting right on top of a small feature's center.
 * If `mirror` is true (Shift held) and the feature has a counterpart, mirrors rotation (-deltaRot).
 */
export function applyModeRotateDrag(
  partId: SculptPartId,
  startSvgX: number,
  startSvgY: number,
  currSvgX: number,
  currSvgY: number,
  origConfig: CharacterAvatarConfig,
  mirror = false
): Partial<CharacterAvatarConfig> {
  const targetKey = resolveModeTargetKey(partId, 'rotate');
  const nextOffsets = { ...(origConfig.sculptOffsets || {}) };
  const cur = nextOffsets[targetKey] || {};

  let pivotX = 160;
  let pivotY = 104;
  if (targetKey === 'head') {
    pivotX = 160 + (cur.dx ?? 0);
    pivotY = 104 + (cur.dy ?? 0);
  } else if (targetKey === 'body') {
    pivotX = 160 + (cur.dx ?? 0);
    pivotY = 186 + (cur.dy ?? 0);
  } else {
    const meta = getSculptPartMeta(partId);
    pivotX = (meta?.cx ?? 160) + (cur.dx ?? 0);
    pivotY = (meta?.cy ?? 104) + (cur.dy ?? 0);
  }

  const startRadius = Math.hypot(startSvgX - pivotX, startSvgY - pivotY);
  let deltaDeg: number;
  if (startRadius >= 14) {
    const a0 = Math.atan2(startSvgY - pivotY, startSvgX - pivotX);
    const a1 = Math.atan2(currSvgY - pivotY, currSvgX - pivotX);
    let diff = ((a1 - a0) * 180) / Math.PI;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;
    deltaDeg = diff;
  } else {
    deltaDeg = (currSvgX - startSvgX) * 2.2;
  }

  nextOffsets[targetKey] = {
    ...cur,
    rot: round1((cur.rot ?? 0) + deltaDeg),
  };

  if (mirror && targetKey === partId) {
    const mirrorId = getMirrorPartId(partId);
    if (mirrorId) {
      const mCur = nextOffsets[mirrorId] || {};
      nextOffsets[mirrorId] = {
        ...mCur,
        rot: round1((mCur.rot ?? 0) - deltaDeg),
      };
    }
  }

  return { sculptOffsets: nextOffsets };
}

