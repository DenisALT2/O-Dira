import type { MannequinDeform, Scene3DModelInstance } from '../types/vault';
import { sampleHumanHeadPoint } from './mannequinSculptGeometry';

export const DEFAULT_MANNEQUIN_COLOR = '#5B0000';

export type DeformZoneId = 'head' | 'shoulders' | 'torso' | 'arms' | 'hips' | 'legs';

export interface DeformPreset {
  id: string;
  label: string;
  deform: MannequinDeform;
}

export interface HeadFacialLandmarks {
  headCenterY: number;
  jawCenterY: number;
  browY: number;
  faceAxisY: number;
  faceAxisZ: number;
  noseRidgePos: [number, number, number];
  earLeftPos: [number, number, number];
  earRightPos: [number, number, number];
  leftEyePos: [number, number, number];
  rightEyePos: [number, number, number];
  nosePointPos: [number, number, number];
  mouthPointPos: [number, number, number];
  pointRadius: number;
}

export const DEFAULT_MANNEQUIN_DEFORM: MannequinDeform = {
  height: 1,
  headWidth: 1,
  headHeight: 1,
  shoulders: 1,
  torsoWidth: 1,
  torsoLength: 1,
  waist: 1,
  armsThickness: 1,
  armsLength: 1,
  hips: 1,
  legsThickness: 1,
  legsLength: 1,
};

export const DEFORM_MIN = 0.55;
export const DEFORM_MAX = 1.65;

export const MANNEQUIN_DEFORM_PRESETS: DeformPreset[] = [
  {
    id: 'padrao',
    label: 'Padrão',
    deform: { ...DEFAULT_MANNEQUIN_DEFORM },
  },
  {
    id: 'esguio',
    label: 'Esguio',
    deform: {
      height: 1.08,
      headWidth: 0.94,
      headHeight: 1.04,
      shoulders: 0.9,
      torsoWidth: 0.85,
      torsoLength: 1.06,
      waist: 0.8,
      armsThickness: 0.82,
      armsLength: 1.08,
      hips: 0.88,
      legsThickness: 0.82,
      legsLength: 1.12,
    },
  },
  {
    id: 'robusto',
    label: 'Robusto',
    deform: {
      height: 1.02,
      headWidth: 1.05,
      headHeight: 1.0,
      shoulders: 1.32,
      torsoWidth: 1.26,
      torsoLength: 1.0,
      waist: 1.16,
      armsThickness: 1.32,
      armsLength: 0.98,
      hips: 1.18,
      legsThickness: 1.28,
      legsLength: 0.96,
    },
  },
  {
    id: 'estilizado',
    label: 'Estilizado',
    deform: {
      height: 0.86,
      headWidth: 1.34,
      headHeight: 1.32,
      shoulders: 0.84,
      torsoWidth: 0.88,
      torsoLength: 0.86,
      waist: 0.82,
      armsThickness: 0.86,
      armsLength: 0.88,
      hips: 0.94,
      legsThickness: 0.9,
      legsLength: 0.84,
    },
  },
];

export const DEFORM_ZONE_LABELS: Record<DeformZoneId, string> = {
  head: 'Cabeça',
  shoulders: 'Ombros',
  torso: 'Tronco',
  arms: 'Braços',
  hips: 'Quadril',
  legs: 'Pernas',
};

export function clampDeformValue(v: number, min = DEFORM_MIN, max = DEFORM_MAX): number {
  if (!Number.isFinite(v)) return 1;
  return Number(Math.max(min, Math.min(max, v)).toFixed(3));
}

/**
 * Merges legacy `mass` and new `deform` fields cleanly into a normalized MannequinDeform object.
 */
export function resolveMannequinDeform(inst?: Pick<Scene3DModelInstance, 'mass' | 'deform'> | null): MannequinDeform {
  const m = inst?.mass;
  const d = inst?.deform;
  return {
    height: clampDeformValue(d?.height ?? 1, 0.65, 1.45),
    headWidth: clampDeformValue(d?.headWidth ?? m?.head ?? 1),
    headHeight: clampDeformValue(d?.headHeight ?? m?.head ?? 1),
    shoulders: clampDeformValue(d?.shoulders ?? m?.shoulders ?? 1),
    torsoWidth: clampDeformValue(d?.torsoWidth ?? m?.torso ?? 1),
    torsoLength: clampDeformValue(d?.torsoLength ?? 1, 0.7, 1.45),
    waist: clampDeformValue(d?.waist ?? m?.torso ?? 1),
    armsThickness: clampDeformValue(d?.armsThickness ?? m?.arms ?? 1),
    armsLength: clampDeformValue(d?.armsLength ?? 1, 0.65, 1.45),
    hips: clampDeformValue(d?.hips ?? m?.hips ?? 1),
    legsThickness: clampDeformValue(d?.legsThickness ?? m?.legs ?? 1),
    legsLength: clampDeformValue(d?.legsLength ?? 1, 0.65, 1.45),
  };
}

/**
 * Keeps legacy `mass` fields mirrored when saving `deform` so older exports/snapshots remain consistent.
 */
export function deformToLegacyMass(deform: MannequinDeform): NonNullable<Scene3DModelInstance['mass']> {
  return {
    head: clampDeformValue((deform.headWidth + deform.headHeight) * 0.5),
    shoulders: clampDeformValue(deform.shoulders),
    torso: clampDeformValue(deform.torsoWidth),
    arms: clampDeformValue(deform.armsThickness),
    hips: clampDeformValue(deform.hips),
    legs: clampDeformValue(deform.legsThickness),
  };
}

const DEFORM_KEYS: Array<keyof MannequinDeform> = [
  'height',
  'headWidth',
  'headHeight',
  'shoulders',
  'torsoWidth',
  'torsoLength',
  'waist',
  'armsThickness',
  'armsLength',
  'hips',
  'legsThickness',
  'legsLength',
];

export function interpolateMannequinDeform(
  a: MannequinDeform,
  b: MannequinDeform,
  t: number
): MannequinDeform {
  const u = Math.max(0, Math.min(1, t));
  return {
    height: clampDeformValue(a.height + (b.height - a.height) * u, 0.65, 1.45),
    headWidth: clampDeformValue(a.headWidth + (b.headWidth - a.headWidth) * u),
    headHeight: clampDeformValue(a.headHeight + (b.headHeight - a.headHeight) * u),
    shoulders: clampDeformValue(a.shoulders + (b.shoulders - a.shoulders) * u),
    torsoWidth: clampDeformValue(a.torsoWidth + (b.torsoWidth - a.torsoWidth) * u),
    torsoLength: clampDeformValue(a.torsoLength + (b.torsoLength - a.torsoLength) * u, 0.7, 1.45),
    waist: clampDeformValue(a.waist + (b.waist - a.waist) * u),
    armsThickness: clampDeformValue(a.armsThickness + (b.armsThickness - a.armsThickness) * u),
    armsLength: clampDeformValue(a.armsLength + (b.armsLength - a.armsLength) * u, 0.65, 1.45),
    hips: clampDeformValue(a.hips + (b.hips - a.hips) * u),
    legsThickness: clampDeformValue(a.legsThickness + (b.legsThickness - a.legsThickness) * u),
    legsLength: clampDeformValue(a.legsLength + (b.legsLength - a.legsLength) * u, 0.65, 1.45),
  };
}

export function areDeformsClose(
  a?: MannequinDeform | null,
  b?: MannequinDeform | null,
  epsilon = 0.008
): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  for (const k of DEFORM_KEYS) {
    if (Math.abs((a[k] ?? 1) - (b[k] ?? 1)) > epsilon) {
      return false;
    }
  }
  return true;
}

export function getEffectiveSegmentScales(deform: MannequinDeform) {
  const h = clampDeformValue(deform.height, 0.65, 1.45);
  return {
    legLength: clampDeformValue(deform.legsLength * h, 0.5, 1.9),
    torsoLength: clampDeformValue(deform.torsoLength * h, 0.55, 1.85),
    armLength: clampDeformValue(deform.armsLength * h, 0.5, 1.9),
    headX: clampDeformValue(deform.headWidth),
    headY: clampDeformValue(deform.headHeight * (0.75 + 0.25 * h), 0.55, 1.85),
    headZ: clampDeformValue(deform.headWidth * 0.7 + deform.headHeight * 0.3),
  };
}

/**
 * Computes exact pelvis pivot Y coordinate so the mannequin soles remain flush at y = 0.000m
 * regardless of leg length or overall height deformation.
 * Hip offset (-0.015) + Thigh (0.445 * legLen) + Shin (0.422 * legLen) + Foot sole bottom (0.078).
 */
export function computePelvisYForDeform(deform: MannequinDeform): number {
  const { legLength } = getEffectiveSegmentScales(deform);
  return Number((0.093 + 0.867 * legLength).toFixed(4));
}

/**
 * Computes exact front-face surface positions for Eyes, Nose, and Mouth landmarks in `neckGroup` local space,
 * dynamically adapting to head width/height/depth deformation so landmarks stay flush on the sculpted head.
 */
export function computeHeadFacialLandmarks(headX: number, headY: number, headZ: number): HeadFacialLandmarks {
  const headCenterY = 0.080 + 0.09 * headY;
  const jawCenterY = 0.080 + 0.024 * headY;
  const headCenterZ = 0.006;

  // Query exact sculpted human head surface coordinates so landmarks sit flush under any deformation
  const [ex, ey, ez] = sampleHumanHeadPoint(Math.acos(0.02), 0.345);
  const [, nyPos, nzPos] = sampleHumanHeadPoint(Math.acos(-0.2), 0);
  const [, nryPos, nrzPos] = sampleHumanHeadPoint(Math.acos(-0.08), 0);
  const [, myPos, mzPos] = sampleHumanHeadPoint(Math.acos(-0.44), 0);

  const leftEyeX = ex * headX;
  const eyeY = headCenterY + ey * headY;
  const eyeZ = headCenterZ + ez * headZ + 0.0012;

  const noseRidgeY = headCenterY + nryPos * headY;
  const noseRidgeZ = headCenterZ + nrzPos * headZ;
  const nosePointY = headCenterY + nyPos * headY;
  const nosePointZ = headCenterZ + nzPos * headZ + 0.0012;

  const mouthPointY = headCenterY + myPos * headY;
  const mouthPointZ = headCenterZ + mzPos * headZ + 0.0012;

  const avgScale = (headX + headY + headZ) / 3;
  const pointRadius = Math.max(0.0036, Math.min(0.009, 0.0044 * avgScale));

  return {
    headCenterY,
    jawCenterY,
    browY: headCenterY + 0.019 * headY,
    faceAxisY: headCenterY + 0.008 * headY,
    faceAxisZ: headCenterZ + 0.078 * headZ,
    noseRidgePos: [0, noseRidgeY, noseRidgeZ],
    earLeftPos: [0.07 * headX, headCenterY - 0.004 * headY, -0.002],
    earRightPos: [-0.07 * headX, headCenterY - 0.004 * headY, -0.002],
    leftEyePos: [leftEyeX, eyeY, eyeZ],
    rightEyePos: [-leftEyeX, eyeY, eyeZ],
    nosePointPos: [0, nosePointY, nosePointZ],
    mouthPointPos: [0, mouthPointY, mouthPointZ],
    pointRadius,
  };
}

/**
 * Resolves a mannequin joint key or part label into one of the 6 intuitive deformation zones.
 */
export function resolveDeformZoneFromPart(jointKey: string, partName?: string): DeformZoneId {
  const lowerPart = (partName || '').toLowerCase();
  if (jointKey === 'neck') return 'head';
  if (jointKey === 'leftShoulder' || jointKey === 'rightShoulder') {
    if (lowerPart.includes('ombro') || lowerPart.includes('clavícula')) return 'shoulders';
    return 'arms';
  }
  if (jointKey === 'leftElbow' || jointKey === 'rightElbow' || jointKey === 'leftWrist' || jointKey === 'rightWrist') {
    return 'arms';
  }
  if (jointKey === 'leftHip' || jointKey === 'rightHip') {
    if (lowerPart.includes('quadril')) return 'hips';
    return 'legs';
  }
  if (jointKey === 'leftKnee' || jointKey === 'rightKnee' || jointKey === 'leftAnkle' || jointKey === 'rightAnkle') {
    return 'legs';
  }
  if (lowerPart.includes('pélvis') || lowerPart.includes('cintura') || lowerPart.includes('quadril')) {
    return 'hips';
  }
  if (lowerPart.includes('clavícula') || lowerPart.includes('peitoral')) {
    return 'shoulders';
  }
  return 'torso';
}

/**
 * Applies a viewport drag delta (dx pixels horizontally, dy pixels vertically) to the targeted deformation zone.
 * Horizontal drag right widens/thickens; vertical drag up stretches taller/longer (down squashes).
 */
export function applyDragDeformToZone(
  base: MannequinDeform,
  zone: DeformZoneId,
  dx: number,
  dy: number,
  sensitivity = 0.0042
): MannequinDeform {
  const deltaX = dx * sensitivity;
  const deltaY = -dy * sensitivity; // Dragging upward stretches / lengthens

  switch (zone) {
    case 'head':
      return {
        ...base,
        headWidth: clampDeformValue(base.headWidth + deltaX),
        headHeight: clampDeformValue(base.headHeight + deltaY),
      };
    case 'shoulders':
      return {
        ...base,
        shoulders: clampDeformValue(base.shoulders + deltaX),
        torsoLength: clampDeformValue(base.torsoLength + deltaY * 0.5, 0.7, 1.45),
      };
    case 'torso':
      return {
        ...base,
        torsoWidth: clampDeformValue(base.torsoWidth + deltaX),
        waist: clampDeformValue(base.waist + deltaX * 0.65),
        torsoLength: clampDeformValue(base.torsoLength + deltaY, 0.7, 1.45),
      };
    case 'arms':
      return {
        ...base,
        armsThickness: clampDeformValue(base.armsThickness + deltaX),
        armsLength: clampDeformValue(base.armsLength - deltaY, 0.65, 1.45), // Pulling arm downward elongates it naturally
      };
    case 'hips':
      return {
        ...base,
        hips: clampDeformValue(base.hips + deltaX),
        waist: clampDeformValue(base.waist + deltaY * 0.6),
      };
    case 'legs':
      return {
        ...base,
        legsThickness: clampDeformValue(base.legsThickness + deltaX),
        legsLength: clampDeformValue(base.legsLength + deltaY, 0.65, 1.45),
      };
  }
}
