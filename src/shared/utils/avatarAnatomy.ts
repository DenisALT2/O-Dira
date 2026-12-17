import type { CharacterAvatarConfig } from '../../core/types/vault';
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

export function getAngleHorizontalScale(): number {
  return 1;
}

export function getBaseBodyMetrics(bodyType?: CharacterAvatarConfig['bodyType']): BodyMetrics {
  switch (bodyType) {
    case 'esguio':
      return {
        neckW: 10.6,
        shoulderJointW: 37,
        shoulderW: 43,
        chestW: 32,
        waistW: 26,
        chestY: 202,
        trapY: 162,
      };
    case 'atletico':
      return {
        neckW: 13.4,
        shoulderJointW: 48,
        shoulderW: 55,
        chestW: 41,
        waistW: 33,
        chestY: 200,
        trapY: 160,
      };
    case 'robusto':
      return {
        neckW: 14.8,
        shoulderJointW: 53,
        shoulderW: 61,
        chestW: 46,
        waistW: 39,
        chestY: 202,
        trapY: 160,
      };
    case 'padrao':
    default:
      return {
        neckW: 11.8,
        shoulderJointW: 41,
        shoulderW: 47,
        chestW: 35.5,
        waistW: 30,
        chestY: 202,
        trapY: 161,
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
      return { upperAngle: 20 * s, lowerAngle: -2.5 * s, handAngle: 4 * s };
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
export function computeAvatarAnatomy(c: CharacterAvatarConfig): AvatarAnatomy {
  const cx = 160;
  const hScale = 1;
  const isProfile = false;
  const isBack = false;
  const isThreeQuarter = false;
  const profileDir: 1 | -1 = 1;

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
      ? 1.14
      : c.pelvisShape === 'estreita'
        ? 0.88
        : c.pelvisShape === 'arredondada'
          ? 1.08
          : 1;

  // Parametric Torso Shape modifiers (dynamically reshape joints & garment contours!)
  const torsoMod = (() => {
    switch (c.torsoShape) {
      case 'ampulheta':
        return { sh: 0.98, ch: 1.08, wa: 0.78, hip: 1.14, legL: 1.0, legT: 1.04, waistDy: 0 };
      case 'triangulo_inv':
        return { sh: 1.16, ch: 1.14, wa: 0.90, hip: 0.88, legL: 1.0, legT: 0.98, waistDy: 0 };
      case 'retangular':
        return { sh: 0.96, ch: 0.98, wa: 1.10, hip: 0.96, legL: 1.0, legT: 1.0, waistDy: 0 };
      case 'chibi_compacto':
        return { sh: 0.90, ch: 0.96, wa: 1.08, hip: 1.04, legL: 0.86, legT: 1.08, waistDy: -10 };
      case 'atletico_largo':
        return { sh: 1.18, ch: 1.16, wa: 1.04, hip: 1.02, legL: 1.02, legT: 1.10, waistDy: 2 };
      case 'padrao':
      default:
        return { sh: 1, ch: 1, wa: 1, hip: 1, legL: 1, legT: 1, waistDy: 0 };
    }
  })();

  const headHeight = 104;
  const crownY = 34;
  const chinY = 138;
  const neckTopY = 132;
  const neckBaseY = 158;
  const shoulderY = 169;
  const chestY = m.chestY;
  const waistY = 258 + torsoMod.waistDy;
  const pelvisTopY = 254 + torsoMod.waistDy;
  const hipJointY = 294 + torsoMod.waistDy;
  const pelvisBotY = 314 + torsoMod.waistDy;

  const neckHalfW = m.neckW * (0.9 + (torsoW - 1) * 0.35) * (isProfile ? 0.88 : isThreeQuarter ? 0.94 : 1);
  const shoulderJointW = m.shoulderJointW * torsoW * torsoMod.sh * hScale;
  const shoulderHalfW = m.shoulderW * torsoW * torsoMod.sh * hScale;
  const chestHalfW = m.chestW * torsoW * torsoMod.ch * hScale;
  const waistHalfW = m.waistW * torsoW * torsoMod.wa * hScale;
  const hipHalfW = (m.waistW + 6.5) * hipW * pelvisBonus * torsoMod.hip * hScale;

  const deltoidR = 9.4 * armThick * (isProfile ? 0.96 : 1);
  const upperArmHalf = 8.4 * armThick * (isProfile ? 0.96 : 1);
  const elbowHalf = 7.0 * armThick;
  const forearmHalf = 6.9 * armThick;
  const wristHalf = 5.0 * armThick;

  const upperArmLen = 78 * armLen * (c.torsoShape === 'chibi_compacto' ? 0.92 : 1);
  const forearmLen = 72 * armLen * (c.torsoShape === 'chibi_compacto' ? 0.92 : 1);
  const handLen = 36 * handScale;

  const thighLen = 134 * legLen * torsoMod.legL;
  const shinLen = 136 * legLen * torsoMod.legL;
  const kneeY = hipJointY + thighLen;
  const ankleY = kneeY + shinLen;
  const footHeight = 28;
  const footSoleY = ankleY + footHeight;

  const thighHalf = 15.6 * legThick * torsoMod.legT * (isProfile ? 0.95 : 1);
  const kneeHalf = 12.0 * legThick * torsoMod.legT;
  const calfHalf = 12.4 * legThick * torsoMod.legT;
  const ankleHalf = 8.4 * legThick * torsoMod.legT;

  const leftShoulder: JointPoint = isProfile
    ? { x: cx - profileDir * 2, y: shoulderY + 2 }
    : isThreeQuarter
      ? { x: cx - shoulderJointW * 0.90 + 3, y: shoulderY }
      : { x: cx - shoulderJointW, y: shoulderY };

  const rightShoulder: JointPoint = isProfile
    ? { x: cx + profileDir * 2, y: shoulderY + 2 }
    : isThreeQuarter
      ? { x: cx + shoulderJointW * 0.94 + 3, y: shoulderY }
      : { x: cx + shoulderJointW, y: shoulderY };

  const leftArmSpec = resolveArmSpec(c.armPoseLeft, 'left');
  const rightArmSpec = resolveArmSpec(c.armPoseRight, 'right');

  const leftChain = computeArmChain(leftShoulder, upperArmLen, forearmLen, leftArmSpec);
  const rightChain = computeArmChain(rightShoulder, upperArmLen, forearmLen, rightArmSpec);

  const hipLx = isProfile ? cx - 2 * profileDir : cx - hipHalfW * 0.50;
  const hipRx = isProfile ? cx + 3 * profileDir : cx + hipHalfW * 0.50;

  const leftKnee: JointPoint = {
    x: isProfile ? hipLx - 1.5 * profileDir : hipLx + 1.4,
    y: kneeY,
  };
  const rightKnee: JointPoint = {
    x: isProfile ? hipRx + 2.5 * profileDir : hipRx - 1.4,
    y: kneeY,
  };

  const leftAnkle: JointPoint = {
    x: isProfile ? leftKnee.x - 1 * profileDir : leftKnee.x + 0.6,
    y: ankleY,
  };
  const rightAnkle: JointPoint = {
    x: isProfile ? rightKnee.x + 2 * profileDir : rightKnee.x - 0.6,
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
