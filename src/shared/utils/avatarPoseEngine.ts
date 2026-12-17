import type { AvatarAnatomy, JointPoint } from './avatarAnatomy';
import { clamp } from './avatarColors';

export type RigJointId =
  | 'pelvis'
  | 'torso'
  | 'neck'
  | 'head'
  | 'leftUpperArm'
  | 'leftForearm'
  | 'leftHand'
  | 'rightUpperArm'
  | 'rightForearm'
  | 'rightHand'
  | 'leftThigh'
  | 'leftShin'
  | 'leftFoot'
  | 'rightThigh'
  | 'rightShin'
  | 'rightFoot'
  | 'hairBack';

export type HandGestureId = 'relaxada' | 'aberta' | 'punho' | 'apontando' | 'paz';

export type LimbDepthSide = 'front' | 'back';

export interface AvatarLayerDepth {
  neck: LimbDepthSide; // 'back' = atrás da gola (padrão), 'front' = na frente da gola
  leftArm: LimbDepthSide;
  rightArm: LimbDepthSide;
  leftLeg: LimbDepthSide;
  rightLeg: LimbDepthSide;
  bangs: LimbDepthSide; // 'front' = na frente dos olhos (padrão), 'back' = atrás dos olhos
  ears: LimbDepthSide; // 'back' = atrás do cabelo lateral (padrão), 'front' = na frente
  pantsOverBoots: 'auto' | 'over' | 'inside'; // 'auto' | 'over' (por cima) | 'inside' (por dentro)
  outerwearOverHair: LimbDepthSide; // 'back' = atrás do cabelo traseiro (padrão), 'front' = na frente
  neckAccessory: LimbDepthSide; // 'front' = na frente da gola (padrão), 'back' = atrás da gola
}

export interface AvatarRigPose {
  presetId?: string;
  rootOffset: { x: number; y: number };
  joints: Record<RigJointId, number>;
  handGestures: { left: HandGestureId; right: HandGestureId };
  limbDepth: AvatarLayerDepth;
  unlockLimits?: boolean;
}

export interface RigPosePreset {
  id: string;
  label: string;
  pose: Omit<AvatarRigPose, 'presetId' | 'unlockLimits'>;
}

export const HAND_GESTURE_OPTIONS: Array<{ id: HandGestureId; label: string }> = [
  { id: 'relaxada', label: 'Relaxada' },
  { id: 'aberta', label: 'Aberta / Oi' },
  { id: 'punho', label: 'Punho' },
  { id: 'apontando', label: 'Apontando' },
  { id: 'paz', label: 'Paz / V' },
];

export const RIG_JOINT_LABELS: Record<RigJointId, string> = {
  pelvis: 'Quadril (Raiz)',
  torso: 'Torso / Cintura',
  neck: 'Pescoço',
  head: 'Cabeça',
  leftUpperArm: 'Ombro Esq.',
  leftForearm: 'Cotovelo Esq.',
  leftHand: 'Pulso Esq.',
  rightUpperArm: 'Ombro Dir.',
  rightForearm: 'Cotovelo Dir.',
  rightHand: 'Pulso Dir.',
  leftThigh: 'Quadril Esq.',
  leftShin: 'Joelho Esq.',
  leftFoot: 'Tornozelo Esq.',
  rightThigh: 'Quadril Dir.',
  rightShin: 'Joelho Dir.',
  rightFoot: 'Tornozelo Dir.',
  hairBack: 'Cabelo Trás',
};

/** Soft anatomical rotation limits in degrees (can be bypassed when `unlockLimits` is true). */
export const RIG_JOINT_LIMITS: Record<RigJointId, [number, number]> = {
  pelvis: [-45, 45],
  torso: [-42, 42],
  neck: [-26, 26],
  head: [-38, 38],
  leftUpperArm: [-165, 165],
  leftForearm: [-148, 25],
  leftHand: [-70, 70],
  rightUpperArm: [-165, 165],
  rightForearm: [-25, 148],
  rightHand: [-70, 70],
  leftThigh: [-115, 125],
  leftShin: [-145, 18],
  leftFoot: [-60, 60],
  rightThigh: [-125, 115],
  rightShin: [-18, 145],
  rightFoot: [-60, 60],
  hairBack: [-30, 30],
};

export function clampRigJointAngle(
  joint: RigJointId,
  deg: number,
  unlockLimits = false
): number {
  const normalized = ((deg + 180) % 360 + 360) % 360 - 180;
  if (unlockLimits) return Number(clamp(normalized, -180, 180).toFixed(1));
  const [min, max] = RIG_JOINT_LIMITS[joint];
  return Number(clamp(normalized, min, max).toFixed(1));
}

export function createNeutralJoints(): Record<RigJointId, number> {
  return {
    pelvis: 0,
    torso: 0,
    neck: 0,
    head: 0,
    leftUpperArm: 19,
    leftForearm: -4,
    leftHand: 3,
    rightUpperArm: -19,
    rightForearm: 4,
    rightHand: -3,
    leftThigh: 2,
    leftShin: 0,
    leftFoot: 0,
    rightThigh: -2,
    rightShin: 0,
    rightFoot: 0,
    hairBack: 0,
  };
}

export function createDefaultLayerDepth(): AvatarLayerDepth {
  return {
    neck: 'back',
    leftArm: 'front',
    rightArm: 'front',
    leftLeg: 'front',
    rightLeg: 'front',
    bangs: 'front',
    ears: 'back',
    pantsOverBoots: 'auto',
    outerwearOverHair: 'back',
    neckAccessory: 'front',
  };
}

export function createNeutralRigPose(): AvatarRigPose {
  return {
    presetId: 'neutra',
    rootOffset: { x: 0, y: 0 },
    joints: createNeutralJoints(),
    handGestures: { left: 'relaxada', right: 'relaxada' },
    limbDepth: createDefaultLayerDepth(),
    unlockLimits: false,
  };
}

export function normalizeRigPose(raw?: Partial<AvatarRigPose> | null): AvatarRigPose {
  const def = createNeutralRigPose();
  if (!raw) return def;
  const joints: Record<RigJointId, number> = { ...def.joints };
  if (raw.joints) {
    for (const k of Object.keys(def.joints) as RigJointId[]) {
      const v = raw.joints[k];
      if (typeof v === 'number' && Number.isFinite(v)) {
        joints[k] = v;
      }
    }
  }
  return {
    presetId: raw.presetId ?? def.presetId,
    rootOffset: {
      x: typeof raw.rootOffset?.x === 'number' && Number.isFinite(raw.rootOffset.x) ? clamp(raw.rootOffset.x, -120, 120) : 0,
      y: typeof raw.rootOffset?.y === 'number' && Number.isFinite(raw.rootOffset.y) ? clamp(raw.rootOffset.y, -120, 120) : 0,
    },
    joints,
    handGestures: {
      left: raw.handGestures?.left ?? def.handGestures.left,
      right: raw.handGestures?.right ?? def.handGestures.right,
    },
    limbDepth: {
      ...def.limbDepth,
      ...(raw.limbDepth ?? {}),
    },
    unlockLimits: Boolean(raw.unlockLimits),
  };
}

/** Mirrors a rig pose horizontally (left <-> right). */
export function mirrorRigPose(pose: AvatarRigPose): AvatarRigPose {
  const j = pose.joints;
  return {
    ...pose,
    presetId: undefined,
    rootOffset: { x: -pose.rootOffset.x, y: pose.rootOffset.y },
    joints: {
      pelvis: -j.pelvis,
      torso: -j.torso,
      neck: -j.neck,
      head: -j.head,
      leftUpperArm: -j.rightUpperArm,
      leftForearm: -j.rightForearm,
      leftHand: -j.rightHand,
      rightUpperArm: -j.leftUpperArm,
      rightForearm: -j.leftForearm,
      rightHand: -j.leftHand,
      leftThigh: -j.rightThigh,
      leftShin: -j.rightShin,
      leftFoot: -j.rightFoot,
      rightThigh: -j.leftThigh,
      rightShin: -j.leftShin,
      rightFoot: -j.leftFoot,
      hairBack: -j.hairBack,
    },
    handGestures: {
      left: pose.handGestures.right,
      right: pose.handGestures.left,
    },
    limbDepth: {
      ...pose.limbDepth,
      leftArm: pose.limbDepth.rightArm,
      rightArm: pose.limbDepth.leftArm,
      leftLeg: pose.limbDepth.rightLeg,
      rightLeg: pose.limbDepth.leftLeg,
    },
  };
}

/* ============================================================
 * Forward Kinematics (FK) world-space joint position solver
 * ============================================================ */

const DEG = Math.PI / 180;

function rotateAround(pt: JointPoint, pivot: JointPoint, angleDeg: number): JointPoint {
  const rad = angleDeg * DEG;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = pt.x - pivot.x;
  const dy = pt.y - pivot.y;
  return {
    x: Number((pivot.x + dx * c - dy * s).toFixed(2)),
    y: Number((pivot.y + dx * s + dy * c).toFixed(2)),
  };
}

/** Advances a local downward vector `(0, len)` rotated by `worldDeg` in SVG space (+Y down, CW positive). */
function stepDown(origin: JointPoint, len: number, worldDeg: number): JointPoint {
  const rad = worldDeg * DEG;
  return {
    x: Number((origin.x - Math.sin(rad) * len).toFixed(2)),
    y: Number((origin.y + Math.cos(rad) * len).toFixed(2)),
  };
}

/** Advances a local upward vector `(0, -len)` rotated by `worldDeg` in SVG space. */
function stepUp(origin: JointPoint, len: number, worldDeg: number): JointPoint {
  const rad = worldDeg * DEG;
  return {
    x: Number((origin.x + Math.sin(rad) * len).toFixed(2)),
    y: Number((origin.y - Math.cos(rad) * len).toFixed(2)),
  };
}

export interface WorldJointNode {
  id: RigJointId;
  x: number;
  y: number;
  worldDeg: number;
  parentWorldDeg: number;
  tipX: number;
  tipY: number;
}

export interface RigWorldState {
  nodes: Record<RigJointId, WorldJointNode>;
  rootCenter: JointPoint;
}

/**
 * Computes exact SVG world coordinates & accumulated rotations for every bone in the rig tree.
 * Matches the nested `<g transform="translate(px,py) rotate(a) translate(-px,-py)">` hierarchy 1:1.
 */
export function computeRigWorldState(a: AvatarAnatomy, rawPose?: AvatarRigPose | null): RigWorldState {
  const pose = normalizeRigPose(rawPose);
  const j = pose.joints;
  const J = a.JOINTS;

  const rootCenter: JointPoint = {
    x: Number((J.pelvisCenter.x + pose.rootOffset.x).toFixed(2)),
    y: Number((J.pelvisCenter.y + pose.rootOffset.y).toFixed(2)),
  };

  // Helper to transform a bind-pose point through pelvis -> (optional) torso
  const xformPelvis = (bindPt: JointPoint): JointPoint =>
    rotateAround(
      { x: bindPt.x + pose.rootOffset.x, y: bindPt.y + pose.rootOffset.y },
      rootCenter,
      j.pelvis
    );

  const waistPivot = xformPelvis({ x: a.cx, y: a.waistY });
  const torsoWorldDeg = j.pelvis + j.torso;

  const xformTorso = (bindPt: JointPoint): JointPoint =>
    rotateAround(xformPelvis(bindPt), waistPivot, j.torso);

  const neckPivot = xformTorso(J.neckBase);
  const neckWorldDeg = torsoWorldDeg + j.neck;
  const neckLen = Math.max(8, a.neckBaseY - a.neckTopY);
  const headPivot = stepUp(neckPivot, neckLen, neckWorldDeg);
  const headWorldDeg = neckWorldDeg + j.head;
  const headTip = stepUp(headPivot, a.headHeight * 0.72, headWorldDeg);

  // Arms (anchored inside torso)
  const lSh = xformTorso(J.leftShoulder);
  const lUpperDeg = torsoWorldDeg + j.leftUpperArm;
  const lEl = stepDown(lSh, a.upperArmLen, lUpperDeg);
  const lForeDeg = lUpperDeg + j.leftForearm;
  const lWr = stepDown(lEl, a.forearmLen, lForeDeg);
  const lHandDeg = lForeDeg + j.leftHand;
  const lHandTip = stepDown(lWr, a.handLen * 0.85, lHandDeg);

  const rSh = xformTorso(J.rightShoulder);
  const rUpperDeg = torsoWorldDeg + j.rightUpperArm;
  const rEl = stepDown(rSh, a.upperArmLen, rUpperDeg);
  const rForeDeg = rUpperDeg + j.rightForearm;
  const rWr = stepDown(rEl, a.forearmLen, rForeDeg);
  const rHandDeg = rForeDeg + j.rightHand;
  const rHandTip = stepDown(rWr, a.handLen * 0.85, rHandDeg);

  // Legs (anchored inside pelvis)
  const lHip = xformPelvis(J.leftHip);
  const lThighDeg = j.pelvis + j.leftThigh;
  const lKnee = stepDown(lHip, a.thighLen, lThighDeg);
  const lShinDeg = lThighDeg + j.leftShin;
  const lAnkle = stepDown(lKnee, a.shinLen, lShinDeg);
  const lFootDeg = lShinDeg + j.leftFoot;
  const lFootTip = stepDown(lAnkle, a.footHeight, lFootDeg);

  const rHip = xformPelvis(J.rightHip);
  const rThighDeg = j.pelvis + j.rightThigh;
  const rKnee = stepDown(rHip, a.thighLen, rThighDeg);
  const rShinDeg = rThighDeg + j.rightShin;
  const rAnkle = stepDown(rKnee, a.shinLen, rShinDeg);
  const rFootDeg = rShinDeg + j.rightFoot;
  const rFootTip = stepDown(rAnkle, a.footHeight, rFootDeg);

  const hairTip = stepDown(headPivot, 64, headWorldDeg + j.hairBack);

  const nodes: Record<RigJointId, WorldJointNode> = {
    pelvis: { id: 'pelvis', x: rootCenter.x, y: rootCenter.y, worldDeg: j.pelvis, parentWorldDeg: 0, tipX: waistPivot.x, tipY: waistPivot.y },
    torso: { id: 'torso', x: waistPivot.x, y: waistPivot.y, worldDeg: torsoWorldDeg, parentWorldDeg: j.pelvis, tipX: neckPivot.x, tipY: neckPivot.y },
    neck: { id: 'neck', x: neckPivot.x, y: neckPivot.y, worldDeg: neckWorldDeg, parentWorldDeg: torsoWorldDeg, tipX: headPivot.x, tipY: headPivot.y },
    head: { id: 'head', x: headPivot.x, y: headPivot.y, worldDeg: headWorldDeg, parentWorldDeg: neckWorldDeg, tipX: headTip.x, tipY: headTip.y },
    leftUpperArm: { id: 'leftUpperArm', x: lSh.x, y: lSh.y, worldDeg: lUpperDeg, parentWorldDeg: torsoWorldDeg, tipX: lEl.x, tipY: lEl.y },
    leftForearm: { id: 'leftForearm', x: lEl.x, y: lEl.y, worldDeg: lForeDeg, parentWorldDeg: lUpperDeg, tipX: lWr.x, tipY: lWr.y },
    leftHand: { id: 'leftHand', x: lWr.x, y: lWr.y, worldDeg: lHandDeg, parentWorldDeg: lForeDeg, tipX: lHandTip.x, tipY: lHandTip.y },
    rightUpperArm: { id: 'rightUpperArm', x: rSh.x, y: rSh.y, worldDeg: rUpperDeg, parentWorldDeg: torsoWorldDeg, tipX: rEl.x, tipY: rEl.y },
    rightForearm: { id: 'rightForearm', x: rEl.x, y: rEl.y, worldDeg: rForeDeg, parentWorldDeg: rUpperDeg, tipX: rWr.x, tipY: rWr.y },
    rightHand: { id: 'rightHand', x: rWr.x, y: rWr.y, worldDeg: rHandDeg, parentWorldDeg: rForeDeg, tipX: rHandTip.x, tipY: rHandTip.y },
    leftThigh: { id: 'leftThigh', x: lHip.x, y: lHip.y, worldDeg: lThighDeg, parentWorldDeg: j.pelvis, tipX: lKnee.x, tipY: lKnee.y },
    leftShin: { id: 'leftShin', x: lKnee.x, y: lKnee.y, worldDeg: lShinDeg, parentWorldDeg: lThighDeg, tipX: lAnkle.x, tipY: lAnkle.y },
    leftFoot: { id: 'leftFoot', x: lAnkle.x, y: lAnkle.y, worldDeg: lFootDeg, parentWorldDeg: lShinDeg, tipX: lFootTip.x, tipY: lFootTip.y },
    rightThigh: { id: 'rightThigh', x: rHip.x, y: rHip.y, worldDeg: rThighDeg, parentWorldDeg: j.pelvis, tipX: rKnee.x, tipY: rKnee.y },
    rightShin: { id: 'rightShin', x: rKnee.x, y: rKnee.y, worldDeg: rShinDeg, parentWorldDeg: rThighDeg, tipX: rAnkle.x, tipY: rAnkle.y },
    rightFoot: { id: 'rightFoot', x: rAnkle.x, y: rAnkle.y, worldDeg: rFootDeg, parentWorldDeg: rShinDeg, tipX: rFootTip.x, tipY: rFootTip.y },
    hairBack: { id: 'hairBack', x: headPivot.x, y: headPivot.y, worldDeg: headWorldDeg + j.hairBack, parentWorldDeg: headWorldDeg, tipX: hairTip.x, tipY: hairTip.y },
  };

  return { nodes, rootCenter };
}

/* ============================================================
 * Analytical 2-Bone Inverse Kinematics (IK) Solver
 * ============================================================ */

/**
 * Solves local `{ upperDeg, lowerDeg }` in SVG downward-bone convention (`0° = straight down`, CW positive)
 * so the 2-bone chain `(root -> mid -> end)` reaches `target` smoothly.
 */
export function solveTwoBoneIK(
  root: JointPoint,
  target: JointPoint,
  L1: number,
  L2: number,
  parentWorldDeg: number,
  bendSign: 1 | -1
): { upperDeg: number; lowerDeg: number } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const minDist = Math.abs(L1 - L2) + 0.5;
  const maxDist = L1 + L2 - 0.5;
  const d = clamp(Math.hypot(dx, dy), minDist, maxDist);

  // Angle of vector (dx, dy) in SVG downward-bone convention: x = -sin(a), y = cos(a) => a = atan2(-dx, dy)
  const targetAngle = Math.atan2(-dx, dy);

  const cosAlpha = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const alpha = Math.acos(cosAlpha);

  const cosBeta = clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
  const beta = Math.acos(cosBeta);

  // bendSign = -1 bends elbow/knee inward to the right (CW negative), +1 bends inward to the left (CW positive)
  const upperWorldRad = targetAngle - bendSign * alpha;
  const lowerLocalRad = bendSign * (Math.PI - beta);

  const upperDeg = Number(((upperWorldRad / DEG) - parentWorldDeg).toFixed(1));
  const lowerDeg = Number((lowerLocalRad / DEG).toFixed(1));
  return { upperDeg, lowerDeg };
}

/**
 * Computes direct FK local angle so a bone pointing down (or up for torso/neck/head) aims toward `cursor`.
 */
export function solveFkAimAngle(
  pivot: JointPoint,
  cursor: JointPoint,
  parentWorldDeg: number,
  isUpwardBone: boolean
): number {
  const dx = cursor.x - pivot.x;
  const dy = cursor.y - pivot.y;
  const worldRad = isUpwardBone ? Math.atan2(dx, -dy) : Math.atan2(-dx, dy);
  return Number(((worldRad / DEG) - parentWorldDeg).toFixed(1));
}

/* ============================================================
 * 10 Crafted Pose Presets (serializable & rig-ready)
 * ============================================================ */

const makePose = (
  overrides: Partial<Record<RigJointId, number>>,
  opts?: {
    rootOffset?: { x: number; y: number };
    handGestures?: { left: HandGestureId; right: HandGestureId };
    limbDepth?: Partial<AvatarRigPose['limbDepth']>;
  }
): Omit<AvatarRigPose, 'presetId' | 'unlockLimits'> => ({
  rootOffset: opts?.rootOffset ?? { x: 0, y: 0 },
  joints: { ...createNeutralJoints(), ...overrides },
  handGestures: opts?.handGestures ?? { left: 'relaxada', right: 'relaxada' },
  limbDepth: {
    ...createDefaultLayerDepth(),
    ...(opts?.limbDepth ?? {}),
  },
});

export const RIG_POSE_PRESETS: RigPosePreset[] = [
  {
    id: 'neutra',
    label: 'Neutra / Relaxada',
    pose: makePose({}),
  },
  {
    id: 'mao_cintura',
    label: 'Mão na Cintura',
    pose: makePose(
      {
        pelvis: -4,
        torso: 5,
        head: -4,
        leftUpperArm: 42,
        leftForearm: -98,
        leftHand: 18,
        rightUpperArm: -16,
        rightForearm: 12,
        leftThigh: 8,
        leftShin: -10,
        rightThigh: -5,
        rightShin: 4,
      },
      { handGestures: { left: 'punho', right: 'relaxada' } }
    ),
  },
  {
    id: 'acenando',
    label: 'Acenando / Oi',
    pose: makePose(
      {
        torso: -5,
        head: 7,
        leftUpperArm: 22,
        leftForearm: -18,
        rightUpperArm: -136,
        rightForearm: -28,
        rightHand: 12,
        leftThigh: 4,
        rightThigh: -6,
        rightShin: 12,
      },
      { handGestures: { left: 'relaxada', right: 'aberta' } }
    ),
  },
  {
    id: 'paz',
    label: 'Paz / Vitória',
    pose: makePose(
      {
        pelvis: 5,
        torso: -7,
        head: 8,
        leftUpperArm: 128,
        leftForearm: -112,
        leftHand: -14,
        rightUpperArm: -38,
        rightForearm: 92,
        leftThigh: -4,
        leftShin: 22,
        rightThigh: -10,
        rightShin: 4,
      },
      { handGestures: { left: 'paz', right: 'punho' } }
    ),
  },
  {
    id: 'bracos_cruzados',
    label: 'Braços Cruzados',
    pose: makePose(
      {
        torso: 2,
        head: -4,
        leftUpperArm: 20,
        leftForearm: -106,
        leftHand: -14,
        rightUpperArm: -20,
        rightForearm: 106,
        rightHand: 14,
        leftThigh: 4,
        rightThigh: -4,
      },
      { handGestures: { left: 'punho', right: 'punho' } }
    ),
  },
  {
    id: 'corrida',
    label: 'Ação / Corrida',
    pose: makePose(
      {
        pelvis: 10,
        torso: 12,
        head: -10,
        leftUpperArm: 68,
        leftForearm: -92,
        rightUpperArm: -54,
        rightForearm: -76,
        leftThigh: -48,
        leftShin: 82,
        leftFoot: -16,
        rightThigh: 38,
        rightShin: 64,
        rightFoot: 22,
        hairBack: 14,
      },
      {
        rootOffset: { x: 0, y: -12 },
        handGestures: { left: 'punho', right: 'punho' },
        limbDepth: { rightArm: 'back', rightLeg: 'back' },
      }
    ),
  },
  {
    id: 'pulo',
    label: 'Pulo Alegre',
    pose: makePose(
      {
        pelvis: -5,
        torso: -4,
        head: 6,
        leftUpperArm: 132,
        leftForearm: -18,
        rightUpperArm: -132,
        rightForearm: 18,
        leftThigh: 38,
        leftShin: -96,
        leftFoot: 18,
        rightThigh: -32,
        rightShin: 88,
        rightFoot: -18,
        hairBack: -12,
      },
      {
        rootOffset: { x: 0, y: -14 },
        handGestures: { left: 'aberta', right: 'aberta' },
      }
    ),
  },
  {
    id: 'sentado',
    label: 'Sentado',
    pose: makePose(
      {
        pelvis: -4,
        torso: 6,
        head: -4,
        leftUpperArm: 16,
        leftForearm: -56,
        leftHand: 10,
        rightUpperArm: -16,
        rightForearm: 56,
        rightHand: -10,
        leftThigh: 58,
        leftShin: -104,
        leftFoot: 14,
        rightThigh: -54,
        rightShin: 102,
        rightFoot: -14,
      },
      {
        rootOffset: { x: 0, y: 42 },
        handGestures: { left: 'relaxada', right: 'relaxada' },
      }
    ),
  },
  {
    id: 'timido',
    label: 'Tímido / Encolhido',
    pose: makePose(
      {
        torso: 4,
        neck: 4,
        head: 10,
        leftUpperArm: 8,
        leftForearm: -62,
        leftHand: 18,
        rightUpperArm: -8,
        rightForearm: 62,
        rightHand: -18,
        leftThigh: -6,
        leftShin: 8,
        leftFoot: -10,
        rightThigh: 6,
        rightShin: -8,
        rightFoot: 10,
      },
      { handGestures: { left: 'relaxada', right: 'relaxada' } }
    ),
  },
  {
    id: 'combate',
    label: 'Combate / Prontidão',
    pose: makePose(
      {
        pelvis: 8,
        torso: 10,
        head: -12,
        leftUpperArm: 48,
        leftForearm: -118,
        leftHand: -10,
        rightUpperArm: -62,
        rightForearm: 108,
        rightHand: 12,
        leftThigh: 26,
        leftShin: -38,
        leftFoot: 10,
        rightThigh: -28,
        rightShin: 36,
        rightFoot: -8,
      },
      {
        rootOffset: { x: 0, y: 12 },
        handGestures: { left: 'punho', right: 'punho' },
      }
    ),
  },
];
