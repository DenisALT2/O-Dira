import * as THREE from 'three';
import type { Scene3DModelInstance } from '../../../../core/types/vault';
import {
  createBoneAlignedAnchor,
  type LoadedMannequinRig,
} from './mannequinGlbRig';

export type MannequinExpressionId = NonNullable<Scene3DModelInstance['expression']>;

export interface MannequinExpressionPresetMeta {
  id: MannequinExpressionId;
  label: string;
}

export const MANNEQUIN_EXPRESSION_PRESETS: readonly MannequinExpressionPresetMeta[] = [
  { id: 'neutro', label: 'Neutro' },
  { id: 'feliz', label: 'Feliz' },
  { id: 'serio', label: 'Sério' },
  { id: 'surpreso', label: 'Surpreso' },
  { id: 'triste', label: 'Triste' },
  { id: 'raiva', label: 'Raiva' },
] as const;

interface MinimalFaceProfile {
  browYOffset: number;
  browTiltZ: number;
  eyeHeightScale: number;
  mouthKind: 'flat' | 'smile' | 'frown' | 'open' | 'tense';
}

const FACE_PROFILES: Record<MannequinExpressionId, MinimalFaceProfile> = {
  neutro: { browYOffset: 0.0, browTiltZ: 0.04, eyeHeightScale: 1.0, mouthKind: 'flat' },
  feliz: { browYOffset: 0.004, browTiltZ: 0.14, eyeHeightScale: 0.65, mouthKind: 'smile' },
  serio: { browYOffset: -0.003, browTiltZ: -0.08, eyeHeightScale: 0.62, mouthKind: 'flat' },
  surpreso: { browYOffset: 0.007, browTiltZ: 0.16, eyeHeightScale: 1.38, mouthKind: 'open' },
  triste: { browYOffset: 0.002, browTiltZ: 0.30, eyeHeightScale: 0.78, mouthKind: 'frown' },
  raiva: { browYOffset: -0.004, browTiltZ: -0.34, eyeHeightScale: 0.56, mouthKind: 'tense' },
};

/** Morph target weight recipes for GLB models that ship with ARKit/VRoid/RPM blendshapes */
const MORPH_WEIGHT_RECIPES: Record<MannequinExpressionId, Array<{ patterns: RegExp[]; weight: number }>> = {
  neutro: [],
  feliz: [
    { patterns: [/mouthsmile/i, /smile/i, /happy/i, /joy/i], weight: 0.85 },
    { patterns: [/cheeksquint/i], weight: 0.45 },
    { patterns: [/browouterup/i, /browinnerup/i], weight: 0.2 },
  ],
  serio: [
    { patterns: [/browdown/i], weight: 0.45 },
    { patterns: [/mouthpress/i, /mouthclose/i], weight: 0.5 },
    { patterns: [/eyesquint/i], weight: 0.35 },
  ],
  surpreso: [
    { patterns: [/jawopen/i, /mouthopen/i, /surprised/i], weight: 0.72 },
    { patterns: [/browinnerup/i, /browouterup/i], weight: 0.85 },
    { patterns: [/eyewide/i], weight: 0.8 },
  ],
  triste: [
    { patterns: [/mouthfrown/i, /sad/i, /sorrow/i], weight: 0.82 },
    { patterns: [/browinnerup/i], weight: 0.75 },
  ],
  raiva: [
    { patterns: [/browdown/i, /angry/i], weight: 0.9 },
    { patterns: [/mouthfrown/i, /mouthpress/i], weight: 0.65 },
    { patterns: [/nosesneer/i], weight: 0.45 },
  ],
};

function disposeAnchor(anchor: THREE.Group): void {
  anchor.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) m.dispose();
    }
  });
  anchor.removeFromParent();
}

/**
 * Applies facial expressions to a loaded GLB mannequin:
 * 1. If the GLB has facial morph targets, drives them directly.
 * 2. Otherwise, anchors clean, ultra-minimalist flush strips directly onto the front face
 *    of the Head bone (measured via raycast so features never float outside the head).
 */
export function applyExpressionToGlbRig(
  rig: LoadedMannequinRig,
  expression: Scene3DModelInstance['expression'],
  showFacePoints: boolean
): void {
  const exprId: MannequinExpressionId = expression ?? 'neutro';

  // Remove any previously attached procedural face anchor
  if (rig.expressionAnchor) {
    disposeAnchor(rig.expressionAnchor);
    rig.expressionAnchor = null;
  }

  // 1. Drive native GLB morph targets if present
  if (rig.morphMeshes.length > 0) {
    const recipe = MORPH_WEIGHT_RECIPES[exprId] ?? [];
    let matchedAny = false;

    for (const ref of rig.morphMeshes) {
      for (let i = 0; i < ref.influences.length; i++) {
        ref.influences[i] = 0;
      }
      if (!showFacePoints || exprId === 'neutro') continue;

      for (const [targetName, idx] of Object.entries(ref.dictionary)) {
        for (const rule of recipe) {
          if (rule.patterns.some((re) => re.test(targetName))) {
            ref.influences[idx] = rule.weight;
            matchedAny = true;
          }
        }
      }
    }

    if (matchedAny || exprId === 'neutro') {
      return;
    }
  }

  // 2. Fallback for GLBs without facial morph targets: clean, proportional flush strips on Head bone
  if (!showFacePoints) return;

  const headBoneData = rig.bones.head ?? rig.bones.neck;
  if (!headBoneData) return;

  const anchor = createBoneAlignedAnchor(rig, headBoneData.id, `mannequin-expression-${exprId}`);
  if (!anchor) return;

  const profile = FACE_PROFILES[exprId] ?? FACE_PROFILES.neutro;
  const m = rig.measurements;

  // Convert world-space head center & measured front surface Z into head-bone-relative meters
  const relCenterX = m.headCenter.x - headBoneData.restWorldPos.x;
  const relCenterY = m.headCenter.y - headBoneData.restWorldPos.y;
  const relSurfaceZ = m.faceSurfaceZ - headBoneData.restWorldPos.z;
  const headR = m.headRadius;

  // Subtle dark graphite matte material matching sculptural clay study aesthetics
  const featureMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2D3340'),
    roughness: 0.85,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Flush depth offset (+2.5mm off measured surface) and slight curve wrap for lateral features
  const frontZ = relSurfaceZ + 0.0025;
  const eyeX = headR * 0.30;
  // Slightly recess outer eye/brow Z to follow the curved cranium surface
  const lateralZ = frontZ - headR * 0.06;
  const eyeY = relCenterY + headR * 0.04;
  const browY = eyeY + headR * 0.17 + profile.browYOffset;
  const mouthY = relCenterY - headR * 0.36;

  // Eyebrows: thin contoured bars flush with brow ridge
  const browGeo = new THREE.BoxGeometry(headR * 0.25, headR * 0.036, 0.0025);
  const leftBrow = new THREE.Mesh(browGeo, featureMat);
  leftBrow.position.set(relCenterX + eyeX, browY, lateralZ);
  leftBrow.rotation.set(0, 0.22, -profile.browTiltZ);
  anchor.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, featureMat);
  rightBrow.position.set(relCenterX - eyeX, browY, lateralZ);
  rightBrow.rotation.set(0, -0.22, profile.browTiltZ);
  anchor.add(rightBrow);

  // Eyes: thin flat almond discs flush with face (never spheres sticking out!)
  const eyeGeo = new THREE.CylinderGeometry(headR * 0.058, headR * 0.058, 0.0022, 14);
  eyeGeo.rotateX(Math.PI / 2);

  const leftEye = new THREE.Mesh(eyeGeo, featureMat);
  leftEye.position.set(relCenterX + eyeX, eyeY, lateralZ);
  leftEye.rotation.y = 0.22;
  leftEye.scale.set(1.25, Math.max(0.35, 0.62 * profile.eyeHeightScale), 1);
  anchor.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, featureMat);
  rightEye.position.set(relCenterX - eyeX, eyeY, lateralZ);
  rightEye.rotation.y = -0.22;
  rightEye.scale.set(1.25, Math.max(0.35, 0.62 * profile.eyeHeightScale), 1);
  anchor.add(rightEye);

  // Mouth: clean minimalist flush arc/bar
  const mouthZ = frontZ - headR * 0.04;
  const mouthW = headR * 0.30;
  const mouthThick = headR * 0.028;

  if (profile.mouthKind === 'smile') {
    const geo = new THREE.TorusGeometry(mouthW * 0.56, mouthThick * 0.65, 6, 16, Math.PI * 0.72);
    const mouth = new THREE.Mesh(geo, featureMat);
    mouth.position.set(relCenterX, mouthY + mouthW * 0.34, mouthZ);
    mouth.rotation.z = Math.PI + Math.PI * 0.14;
    mouth.scale.set(1.05, 0.75, 0.25);
    anchor.add(mouth);
  } else if (profile.mouthKind === 'frown') {
    const geo = new THREE.TorusGeometry(mouthW * 0.54, mouthThick * 0.65, 6, 16, Math.PI * 0.68);
    const mouth = new THREE.Mesh(geo, featureMat);
    mouth.position.set(relCenterX, mouthY - mouthW * 0.36, mouthZ);
    mouth.rotation.z = Math.PI * 0.16;
    mouth.scale.set(1.0, 0.72, 0.25);
    anchor.add(mouth);
  } else if (profile.mouthKind === 'open') {
    const geo = new THREE.RingGeometry(mouthW * 0.16, mouthW * 0.32, 18);
    const mouth = new THREE.Mesh(geo, featureMat);
    mouth.position.set(relCenterX, mouthY - headR * 0.03, mouthZ + 0.001);
    mouth.scale.set(0.9, 1.2, 1);
    anchor.add(mouth);
  } else if (profile.mouthKind === 'tense') {
    const geo = new THREE.BoxGeometry(mouthW * 1.08, mouthThick * 1.15, 0.0022);
    const mouth = new THREE.Mesh(geo, featureMat);
    mouth.position.set(relCenterX, mouthY, mouthZ);
    anchor.add(mouth);
  } else {
    const geo = new THREE.BoxGeometry(mouthW * 0.85, mouthThick * 0.9, 0.0022);
    const mouth = new THREE.Mesh(geo, featureMat);
    mouth.position.set(relCenterX, mouthY, mouthZ);
    anchor.add(mouth);
  }

  rig.expressionAnchor = anchor;
}
