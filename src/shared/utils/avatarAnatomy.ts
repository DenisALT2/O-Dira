import type { CharacterAvatarConfig, CharacterViewAngle } from '../../core/types/vault';
import { clamp } from './avatarColors';

export interface JointPoint {
  x: number;
  y: number;
}

export interface AvatarJoints {
  neckBase: JointPoint;
  leftShoulder: JointPoint;
  rightShoulder: JointPoint;
  leftElbow: JointPoint;
  rightElbow: JointPoint;
  leftWrist: JointPoint;
  rightWrist: JointPoint;
  pelvisCenter: JointPoint;
  leftHip: JointPoint;
  rightHip: JointPoint;
  leftKnee: JointPoint;
  rightKnee: JointPoint;
  leftAnkle: JointPoint;
  rightAnkle: JointPoint;
}

export interface BodyMetrics {
  neckW: number;
  shoulderJointW: number;
  shoulderW: number;
  chestW: number;
  waistW: number;
  chestY: number;
  trapY: number;
}

export interface LimbArmSpec {
  upperAngle: number;
  lowerAngle: number;
  handAngle: number;
}

export interface AvatarAnatomy {
  cx: number;
  headHeight: number;
  crownY: number;
  chinY: number;
  neckTopY: number;
  neckBaseY: number;
  shoulderY: number;
  chestY: number;
  waistY: number;
  pelvisTopY: number;
  hipJointY: number;
  pelvisBotY: number;
  kneeY: number;
  ankleY: number;
  footHeight: number;
  footSoleY: number;
  hScale: number;
  isProfile: boolean;
  isBack: boolean;
  isThreeQuarter: boolean;
  profileDir: 1 | -1;
  neckHalfW: number;
  shoulderHalfW: number;
  chestHalfW: number;
  waistHalfW: number;
  hipHalfW: number;
  deltoidR: number;
  upperArmHalf: number;
  elbowHalf: number;
  forearmHalf: number;
  wristHalf: number;
  thighHalf: number;
  kneeHalf: number;
  calfHalf: number;
  ankleHalf: number;
  upperArmLen: number;
  forearmLen: number;
  handLen: number;
  thighLen: number;
  shinLen: number;
  armSpecs: {
    left: LimbArmSpec;
    right: LimbArmSpec;
  };
  JOINTS: AvatarJoints;
}

/* ---------- Cubic Bézier segment helpers (shared by torso, outerwear & limbs) ---------- */

export type Pt = [number, number];
export interface CubicSeg {
  p0: Pt;
  c1: Pt;
  c2: Pt;
  p1: Pt;
}

const fmt = (n: number) => Number(n.toFixed(2));
const ptStr = (p: Pt) => `${fmt(p[0])},${fmt(p[1])}`;

/** Serializes a continuous chain of cubic segments (each p0 equals the previous p1). */
export function segsToPath(segs: CubicSeg[], withMove = true): string {
  if (segs.length === 0) return '';
  const head = withMove ? `M${ptStr(segs[0].p0)} ` : '';
  return head + segs.map((s) => `C${ptStr(s.c1)} ${ptStr(s.c2)} ${ptStr(s.p1)}`).join(' ');
}

/** Reverses a chain of cubic segments so it can be traversed back to front. */
export function reverseSegs(segs: CubicSeg[]): CubicSeg[] {
  return [...segs].reverse().map((s) => ({ p0: s.p1, c1: s.c2, c2: s.c1, p1: s.p0 }));
}

/** Mirrors a chain horizontally around the vertical axis x = cx. */
export function mirrorSegs(segs: CubicSeg[], cx: number): CubicSeg[] {
  const m = (p: Pt): Pt => [2 * cx - p[0], p[1]];
  return segs.map((s) => ({ p0: m(s.p0), c1: m(s.c1), c2: m(s.c2), p1: m(s.p1) }));
}

export function getAngleHorizontalScale(angle: CharacterViewAngle): number {
  switch (angle) {
    case 'perfil_dir':
    case 'perfil_esq':
      return 0.54;
    case 'tres_quartos':
      return 0.86;
    case 'costas':
    case 'frente':
    default:
      return 1;
  }
}

export function getBaseBodyMetrics(bodyType?: CharacterAvatarConfig['bodyType']): BodyMetrics {
  switch (bodyType) {
    case 'esguio':
      return {
        neckW: 9.8,
        shoulderJointW: 44,
        shoulderW: 54,
        chestW: 32,
        waistW: 24,
        chestY: 198,
        trapY: 158,
      };
    case 'atletico':
      return {
        neckW: 12.8,
        shoulderJointW: 57,
        shoulderW: 68,
        chestW: 42,
        waistW: 31,
        chestY: 196,
        trapY: 156,
      };
    case 'robusto':
      return {
        neckW: 14.4,
        shoulderJointW: 63,
        shoulderW: 74,
        chestW: 47,
        waistW: 37,
        chestY: 198,
        trapY: 156,
      };
    case 'padrao':
    default:
      return {
        neckW: 11.2,
        shoulderJointW: 50,
        shoulderW: 60,
        chestW: 36,
        waistW: 28,
        chestY: 198,
        trapY: 157,
      };
  }
}

export function resolveArmSpec(pose: string | undefined, side: 'left' | 'right'): LimbArmSpec {
  const s = side === 'left' ? 1 : -1;
  switch (pose) {
    case 'cintura':
      return { upperAngle: 26 * s, lowerAngle: -56 * s, handAngle: -10 * s };
    case 'cruzado':
      return { upperAngle: 14 * s, lowerAngle: -78 * s, handAngle: 8 * s };
    case 'aceno':
      return { upperAngle: -128 * s, lowerAngle: -32 * s, handAngle: 12 * s };
    case 'erguido':
      return { upperAngle: -152 * s, lowerAngle: -14 * s, handAngle: 0 };
    case 'atras':
      return { upperAngle: -10 * s, lowerAngle: 16 * s, handAngle: 6 * s };
    case 'bolso':
      return { upperAngle: 16 * s, lowerAngle: -28 * s, handAngle: -12 * s };
    case 'relaxado':
    default:
      return { upperAngle: 17 * s, lowerAngle: -3 * s, handAngle: 4 * s };
  }
}

function computeArmChain(
  shoulder: JointPoint,
  upperArmLen: number,
  forearmLen: number,
  spec: LimbArmSpec
): { elbow: JointPoint; wrist: JointPoint } {
  const upperRad = (spec.upperAngle * Math.PI) / 180;
  // In SVG local space (0,0)->(0,len) rotated by `upperAngle`:
  // x' = -sin(a) * len, y' = cos(a) * len
  const elbow: JointPoint = {
    x: Number((shoulder.x - Math.sin(upperRad) * upperArmLen).toFixed(2)),
    y: Number((shoulder.y + Math.cos(upperRad) * upperArmLen).toFixed(2)),
  };
  const totalRad = ((spec.upperAngle + spec.lowerAngle) * Math.PI) / 180;
  const wrist: JointPoint = {
    x: Number((elbow.x - Math.sin(totalRad) * forearmLen).toFixed(2)),
    y: Number((elbow.y + Math.cos(totalRad) * forearmLen).toFixed(2)),
  };
  return { elbow, wrist };
}

/**
 * Unified ~6.1-head anatomical coordinate & joint engine in `0 0 320 640` space (cx = 160).
 * Every body part, limb, and 2D rig pivot derives from this single source of truth so
 * sliders, angles, and poses never detach limbs or open gaps.
 */
export function computeAvatarAnatomy(
  c: CharacterAvatarConfig,
  angle: CharacterViewAngle = 'frente'
): AvatarAnatomy {
  const cx = 160;
  const hScale = getAngleHorizontalScale(angle);
  const isProfile = angle === 'perfil_dir' || angle === 'perfil_esq';
  const isBack = angle === 'costas';
  const isThreeQuarter = angle === 'tres_quartos';
  const profileDir: 1 | -1 = angle === 'perfil_esq' ? -1 : 1;

  const m = getBaseBodyMetrics(c.bodyType);
  const torsoW = clamp(c.torsoWidth ?? 1, 0.8, 1.25);
  const hipW = clamp(c.hipWidth ?? 1, 0.8, 1.28);
  const legLen = clamp(c.legLength ?? 1, 0.84, 1.18);
  const legThick = clamp(c.legThickness ?? 1, 0.78, 1.28);
  const armLen = clamp(c.armLength ?? 1, 0.84, 1.18);
  const armThick = clamp(c.armThickness ?? 1, 0.76, 1.28);
  const handScale = clamp(c.handSize ?? 1, 0.78, 1.26);

  const pelvisBonus =
    c.pelvisShape === 'larga'
      ? 1.12
      : c.pelvisShape === 'estreita'
        ? 0.88
        : c.pelvisShape === 'arredondada'
          ? 1.07
          : 1;

  const headHeight = 95;
  const crownY = 34;
  const chinY = 129;
  const neckTopY = 122;
  const neckBaseY = 154;
  const shoulderY = 166;
  const chestY = m.chestY;
  const waistY = 250;
  const pelvisTopY = 250;
  const hipJointY = 304;
  const pelvisBotY = 324;

  const neckHalfW = m.neckW * (0.9 + (torsoW - 1) * 0.35) * (isProfile ? 0.86 : isThreeQuarter ? 0.94 : 1);
  const shoulderJointW = m.shoulderJointW * torsoW * hScale;
  const shoulderHalfW = m.shoulderW * torsoW * hScale;
  const chestHalfW = m.chestW * torsoW * hScale;
  const waistHalfW = m.waistW * torsoW * hScale;
  const hipHalfW = (m.waistW + 9) * hipW * pelvisBonus * hScale;

  const deltoidR = 9.8 * armThick * (isProfile ? 0.95 : 1);
  const upperArmHalf = 7.8 * armThick * (isProfile ? 0.95 : 1);
  const elbowHalf = 6.2 * armThick;
  const forearmHalf = 6.5 * armThick;
  const wristHalf = 4.6 * armThick;

  const upperArmLen = 84 * armLen;
  const forearmLen = 74 * armLen;
  const handLen = 36 * handScale;

  const thighLen = 144 * legLen;
  const shinLen = 136 * legLen;
  const kneeY = hipJointY + thighLen;
  const ankleY = kneeY + shinLen;
  const footHeight = 28;
  const footSoleY = ankleY + footHeight;

  const thighHalf = 13.8 * legThick * (isProfile ? 0.94 : 1);
  const kneeHalf = 10.2 * legThick;
  const calfHalf = 10.9 * legThick;
  const ankleHalf = 7.0 * legThick;

  const leftShoulder: JointPoint = isProfile
    ? { x: cx - profileDir * 3, y: shoulderY }
    : isThreeQuarter
      ? { x: cx - shoulderJointW * 0.92 + 4, y: shoulderY }
      : { x: cx - shoulderJointW, y: shoulderY };

  const rightShoulder: JointPoint = isProfile
    ? { x: cx + profileDir * 2, y: shoulderY }
    : isThreeQuarter
      ? { x: cx + shoulderJointW * 0.96 + 4, y: shoulderY }
      : { x: cx + shoulderJointW, y: shoulderY };

  const leftArmSpec = resolveArmSpec(c.armPoseLeft, 'left');
  const rightArmSpec = resolveArmSpec(c.armPoseRight, 'right');

  const leftChain = computeArmChain(leftShoulder, upperArmLen, forearmLen, leftArmSpec);
  const rightChain = computeArmChain(rightShoulder, upperArmLen, forearmLen, rightArmSpec);

  const hipLx = isProfile ? cx - 3 * profileDir : cx - hipHalfW * 0.46;
  const hipRx = isProfile ? cx + 4 * profileDir : cx + hipHalfW * 0.46;

  const leftKnee: JointPoint = {
    x: isProfile ? hipLx - 2 * profileDir : hipLx + 2.5,
    y: kneeY,
  };
  const rightKnee: JointPoint = {
    x: isProfile ? hipRx + 3 * profileDir : hipRx - 2.5,
    y: kneeY,
  };

  const leftAnkle: JointPoint = {
    x: isProfile ? leftKnee.x - 1.5 * profileDir : leftKnee.x + 0.5,
    y: ankleY,
  };
  const rightAnkle: JointPoint = {
    x: isProfile ? rightKnee.x + 2.5 * profileDir : rightKnee.x - 0.5,
    y: ankleY,
  };

  const JOINTS: AvatarJoints = {
    neckBase: { x: cx, y: neckBaseY },
    leftShoulder,
    rightShoulder,
    leftElbow: leftChain.elbow,
    rightElbow: rightChain.elbow,
    leftWrist: leftChain.wrist,
    rightWrist: rightChain.wrist,
    pelvisCenter: { x: cx, y: 296 },
    leftHip: { x: hipLx, y: hipJointY },
    rightHip: { x: hipRx, y: hipJointY },
    leftKnee,
    rightKnee,
    leftAnkle,
    rightAnkle,
  };

  return {
    cx,
    headHeight,
    crownY,
    chinY,
    neckTopY,
    neckBaseY,
    shoulderY,
    chestY,
    waistY,
    pelvisTopY,
    hipJointY,
    pelvisBotY,
    kneeY,
    ankleY,
    footHeight,
    footSoleY,
    hScale,
    isProfile,
    isBack,
    isThreeQuarter,
    profileDir,
    neckHalfW,
    shoulderHalfW,
    chestHalfW,
    waistHalfW,
    hipHalfW,
    deltoidR,
    upperArmHalf,
    elbowHalf,
    forearmHalf,
    wristHalf,
    thighHalf,
    kneeHalf,
    calfHalf,
    ankleHalf,
    upperArmLen,
    forearmLen,
    handLen,
    thighLen,
    shinLen,
    armSpecs: {
      left: leftArmSpec,
      right: rightArmSpec,
    },
    JOINTS,
  };
}
