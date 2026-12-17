import type { CharacterAvatarConfig } from '../../core/types/vault';
import { computeAvatarAnatomy } from './avatarAnatomy';
import { normalizeRigPose, type AvatarRigPose } from './avatarPoseEngine';

export type RigBoneId =
  | 'pelvis'
  | 'torso'
  | 'neck'
  | 'head'
  | 'hair_back'
  | 'hair_front'
  | 'expression'
  | 'arm_upper_l'
  | 'arm_lower_l'
  | 'hand_l'
  | 'arm_upper_r'
  | 'arm_lower_r'
  | 'hand_r'
  | 'thigh_l'
  | 'shin_l'
  | 'foot_l'
  | 'thigh_r'
  | 'shin_r'
  | 'foot_r'
  | 'tail'
  | 'wings';

export interface RigBoneDescriptor {
  id: RigBoneId;
  parent: RigBoneId | null;
  label: string;
  pivotX: number;
  pivotY: number;
}

export interface AvatarRigManifest {
  version: '2.0';
  characterName: string;
  viewBox: string;
  bones: RigBoneDescriptor[];
  pose: AvatarRigPose;
  configSnapshot: CharacterAvatarConfig;
}

export const STANDARD_AVATAR_RIG_BONES: RigBoneDescriptor[] = [
  { id: 'pelvis', parent: null, label: 'Pélvis (Raiz)', pivotX: 160, pivotY: 296 },
  { id: 'torso', parent: 'pelvis', label: 'Torso', pivotX: 160, pivotY: 250 },
  { id: 'neck', parent: 'torso', label: 'Pescoço', pivotX: 160, pivotY: 154 },
  { id: 'head', parent: 'neck', label: 'Cabeça', pivotX: 160, pivotY: 129 },
  { id: 'hair_back', parent: 'head', label: 'Cabelo Trás', pivotX: 160, pivotY: 86 },
  { id: 'hair_front', parent: 'head', label: 'Cabelo Frente', pivotX: 160, pivotY: 74 },
  { id: 'expression', parent: 'head', label: 'Expressão Facial', pivotX: 160, pivotY: 96 },
  { id: 'arm_upper_l', parent: 'torso', label: 'Braço Esq.', pivotX: 110, pivotY: 166 },
  { id: 'arm_lower_l', parent: 'arm_upper_l', label: 'Antebraço Esq.', pivotX: 100, pivotY: 249 },
  { id: 'hand_l', parent: 'arm_lower_l', label: 'Mão Esq.', pivotX: 96, pivotY: 323 },
  { id: 'arm_upper_r', parent: 'torso', label: 'Braço Dir.', pivotX: 210, pivotY: 166 },
  { id: 'arm_lower_r', parent: 'arm_upper_r', label: 'Antebraço Dir.', pivotX: 220, pivotY: 249 },
  { id: 'hand_r', parent: 'arm_lower_r', label: 'Mão Dir.', pivotX: 224, pivotY: 323 },
  { id: 'thigh_l', parent: 'pelvis', label: 'Coxa Esq.', pivotX: 143, pivotY: 304 },
  { id: 'shin_l', parent: 'thigh_l', label: 'Perna Esq.', pivotX: 145.5, pivotY: 448 },
  { id: 'foot_l', parent: 'shin_l', label: 'Pé Esq.', pivotX: 146, pivotY: 584 },
  { id: 'thigh_r', parent: 'pelvis', label: 'Coxa Dir.', pivotX: 177, pivotY: 304 },
  { id: 'shin_r', parent: 'thigh_r', label: 'Perna Dir.', pivotX: 174.5, pivotY: 448 },
  { id: 'foot_r', parent: 'shin_r', label: 'Pé Dir.', pivotX: 174, pivotY: 584 },
  { id: 'tail', parent: 'pelvis', label: 'Cauda', pivotX: 160, pivotY: 316 },
  { id: 'wings', parent: 'torso', label: 'Asas', pivotX: 160, pivotY: 196 },
];

export function buildAvatarRigManifest(
  characterName: string,
  config: CharacterAvatarConfig
): AvatarRigManifest {
  const anatomy = computeAvatarAnatomy(config);
  const pose = normalizeRigPose(config.rigPose);
  const J = anatomy.JOINTS;
  const bones: RigBoneDescriptor[] = [
    { id: 'pelvis', parent: null, label: 'Pélvis (Raiz)', pivotX: J.pelvisCenter.x, pivotY: J.pelvisCenter.y },
    { id: 'torso', parent: 'pelvis', label: 'Torso', pivotX: anatomy.cx, pivotY: anatomy.waistY },
    { id: 'neck', parent: 'torso', label: 'Pescoço', pivotX: J.neckBase.x, pivotY: J.neckBase.y },
    { id: 'head', parent: 'neck', label: 'Cabeça', pivotX: anatomy.cx, pivotY: anatomy.chinY },
    { id: 'hair_back', parent: 'head', label: 'Cabelo Trás', pivotX: anatomy.cx, pivotY: 86 },
    { id: 'hair_front', parent: 'head', label: 'Cabelo Frente', pivotX: anatomy.cx, pivotY: 74 },
    { id: 'expression', parent: 'head', label: 'Expressão Facial', pivotX: anatomy.cx, pivotY: 96 },
    { id: 'arm_upper_l', parent: 'torso', label: 'Braço Esq.', pivotX: J.leftShoulder.x, pivotY: J.leftShoulder.y },
    { id: 'arm_lower_l', parent: 'arm_upper_l', label: 'Antebraço Esq.', pivotX: J.leftElbow.x, pivotY: J.leftElbow.y },
    { id: 'hand_l', parent: 'arm_lower_l', label: 'Mão Esq.', pivotX: J.leftWrist.x, pivotY: J.leftWrist.y },
    { id: 'arm_upper_r', parent: 'torso', label: 'Braço Dir.', pivotX: J.rightShoulder.x, pivotY: J.rightShoulder.y },
    { id: 'arm_lower_r', parent: 'arm_upper_r', label: 'Antebraço Dir.', pivotX: J.rightElbow.x, pivotY: J.rightElbow.y },
    { id: 'hand_r', parent: 'arm_lower_r', label: 'Mão Dir.', pivotX: J.rightWrist.x, pivotY: J.rightWrist.y },
    { id: 'thigh_l', parent: 'pelvis', label: 'Coxa Esq.', pivotX: J.leftHip.x, pivotY: J.leftHip.y },
    { id: 'shin_l', parent: 'thigh_l', label: 'Perna Esq.', pivotX: J.leftKnee.x, pivotY: J.leftKnee.y },
    { id: 'foot_l', parent: 'shin_l', label: 'Pé Esq.', pivotX: J.leftAnkle.x, pivotY: J.leftAnkle.y },
    { id: 'thigh_r', parent: 'pelvis', label: 'Coxa Dir.', pivotX: J.rightHip.x, pivotY: J.rightHip.y },
    { id: 'shin_r', parent: 'thigh_r', label: 'Perna Dir.', pivotX: J.rightKnee.x, pivotY: J.rightKnee.y },
    { id: 'foot_r', parent: 'shin_r', label: 'Pé Dir.', pivotX: J.rightAnkle.x, pivotY: J.rightAnkle.y },
    { id: 'tail', parent: 'pelvis', label: 'Cauda', pivotX: anatomy.cx, pivotY: 316 },
    { id: 'wings', parent: 'torso', label: 'Asas', pivotX: anatomy.cx, pivotY: 196 },
  ];

  return {
    version: '2.0',
    characterName: characterName || 'Personagem',
    viewBox: '0 0 320 640',
    bones,
    pose,
    configSnapshot: config,
  };
}

/**
 * Serializes a clean standalone Rig 2D SVG string preserving named bone groups,
 * pivot metadata, and stripping editor-only sculpt handles.
 */
export function serializeRig2dSvg(sourceSvg: SVGSVGElement): string {
  const clone = sourceSvg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-sculpt-ui="true"]').forEach((n) => n.remove());
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', '0 0 320 640');
  clone.setAttribute('width', '640');
  clone.setAttribute('height', '1280');
  return new XMLSerializer().serializeToString(clone);
}

/**
 * Renders the full-body avatar SVG onto a transparent PNG Blob for 2D/Video animation studios.
 */
export async function renderAvatarSvgToPngBlob(
  sourceSvg: SVGSVGElement,
  width = 640,
  height = 1280
): Promise<Blob> {
  const clone = sourceSvg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-sculpt-ui="true"]').forEach((n) => n.remove());
  clone.querySelectorAll('[data-export-backdrop="true"]').forEach((n) => n.remove());
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', '0 0 320 640');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));

  const svgStr = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode PNG'));
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
