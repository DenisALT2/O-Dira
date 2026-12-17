import * as THREE from 'three';
import type { Scene3DModelInstance } from '../../../../core/types/vault';
import {
  computeHeadFacialLandmarks,
  type HeadFacialLandmarks,
} from '../../../../shared/utils/mannequinDeform';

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

interface ExpressionProfile {
  browYOffset: number;
  browTiltZ: number;
  browScaleY: number;
  eyeScaleY: number;
  eyeScaleX: number;
  eyelidMode: 'none' | 'happy' | 'narrow' | 'wide';
  mouthKind: 'flat' | 'smile' | 'frown' | 'open' | 'tense';
}

const EXPRESSION_PROFILES: Record<MannequinExpressionId, ExpressionProfile> = {
  neutro: {
    browYOffset: 0.0,
    browTiltZ: 0.04,
    browScaleY: 1.0,
    eyeScaleY: 0.85,
    eyeScaleX: 1.05,
    eyelidMode: 'none',
    mouthKind: 'flat',
  },
  feliz: {
    browYOffset: 0.0045,
    browTiltZ: 0.14,
    browScaleY: 0.95,
    eyeScaleY: 0.68,
    eyeScaleX: 1.15,
    eyelidMode: 'happy',
    mouthKind: 'smile',
  },
  serio: {
    browYOffset: -0.0032,
    browTiltZ: -0.06,
    browScaleY: 1.1,
    eyeScaleY: 0.62,
    eyeScaleX: 1.1,
    eyelidMode: 'narrow',
    mouthKind: 'flat',
  },
  surpreso: {
    browYOffset: 0.008,
    browTiltZ: 0.16,
    browScaleY: 0.9,
    eyeScaleY: 1.32,
    eyeScaleX: 1.12,
    eyelidMode: 'wide',
    mouthKind: 'open',
  },
  triste: {
    browYOffset: 0.002,
    browTiltZ: 0.34,
    browScaleY: 0.95,
    eyeScaleY: 0.72,
    eyeScaleX: 1.0,
    eyelidMode: 'none',
    mouthKind: 'frown',
  },
  raiva: {
    browYOffset: -0.0045,
    browTiltZ: -0.36,
    browScaleY: 1.25,
    eyeScaleY: 0.56,
    eyeScaleX: 1.12,
    eyelidMode: 'narrow',
    mouthKind: 'tense',
  },
};

function tagFaceMesh(
  mesh: THREE.Object3D,
  modelId: string,
  partName: string
): THREE.Object3D {
  mesh.userData = {
    isMannequinPart: true,
    modelId,
    jointKey: 'neck',
    partName,
  };
  return mesh;
}

function withNormals<T extends THREE.BufferGeometry>(geo: T): T {
  geo.computeVertexNormals();
  return geo;
}

/**
 * Attaches sculpted bas-relief facial expression geometry (eyebrows, eyes/lids, mouth)
 * onto the front face of `headGroup` without external assets.
 */
export function attachMannequinExpression(
  headGroup: THREE.Group,
  expression: Scene3DModelInstance['expression'],
  mat: THREE.Material,
  accentMat: THREE.Material,
  landmarks?: HeadFacialLandmarks,
  modelId = ''
): THREE.Group {
  const exprId: MannequinExpressionId = expression ?? 'neutro';
  const profile = EXPRESSION_PROFILES[exprId] ?? EXPRESSION_PROFILES.neutro;
  const lm = landmarks ?? computeHeadFacialLandmarks(1, 1, 1);

  const exprGroup = new THREE.Group();
  exprGroup.name = `mannequin-expression-${exprId}`;

  const ptR = lm.pointRadius;
  const browRadius = Math.max(0.0022, ptR * 0.44);
  const browLen = Math.max(0.013, ptR * 3.1);

  // Eyebrows (low-relief capsules contoured to brow arch)
  const browGeo = withNormals(new THREE.CapsuleGeometry(browRadius, browLen, 3, 8));
  const leftBrow = new THREE.Mesh(browGeo, accentMat);
  leftBrow.position.set(
    lm.leftEyePos[0],
    lm.browY + profile.browYOffset,
    lm.leftEyePos[2] + 0.0012
  );
  leftBrow.rotation.set(0.08, 0.14, Math.PI / 2 - profile.browTiltZ);
  leftBrow.scale.set(profile.browScaleY, 1, 0.55);
  tagFaceMesh(leftBrow, modelId, 'Sobrancelha Esquerda');
  exprGroup.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, accentMat);
  rightBrow.position.set(
    lm.rightEyePos[0],
    lm.browY + profile.browYOffset,
    lm.rightEyePos[2] + 0.0012
  );
  rightBrow.rotation.set(0.08, -0.14, Math.PI / 2 + profile.browTiltZ);
  rightBrow.scale.set(profile.browScaleY, 1, 0.55);
  tagFaceMesh(rightBrow, modelId, 'Sobrancelha Direita');
  exprGroup.add(rightBrow);

  // Eyes & subtle eyelids
  const eyeGeo = withNormals(new THREE.SphereGeometry(ptR, 12, 10));
  const buildEye = (pos: [number, number, number], side: 'Esquerdo' | 'Direito') => {
    const eye = new THREE.Mesh(eyeGeo, accentMat);
    eye.position.set(pos[0], pos[1], pos[2]);
    eye.scale.set(profile.eyeScaleX, profile.eyeScaleY, 0.52);
    tagFaceMesh(eye, modelId, `Olho ${side}`);
    exprGroup.add(eye);

    if (profile.eyelidMode === 'narrow') {
      const lid = new THREE.Mesh(
        withNormals(new THREE.BoxGeometry(ptR * 2.3, ptR * 0.68, ptR * 0.8)),
        mat
      );
      lid.position.set(pos[0], pos[1] + ptR * 0.62, pos[2] + 0.0008);
      tagFaceMesh(lid, modelId, `Pálpebra ${side}`);
      exprGroup.add(lid);
    } else if (profile.eyelidMode === 'happy') {
      const cheekLid = new THREE.Mesh(
        withNormals(new THREE.BoxGeometry(ptR * 2.2, ptR * 0.58, ptR * 0.7)),
        mat
      );
      cheekLid.position.set(pos[0], pos[1] - ptR * 0.64, pos[2] + 0.0008);
      tagFaceMesh(cheekLid, modelId, `Pálpebra ${side}`);
      exprGroup.add(cheekLid);
    } else if (profile.eyelidMode === 'wide') {
      const rim = new THREE.Mesh(
        withNormals(new THREE.TorusGeometry(ptR * 1.15, ptR * 0.18, 6, 14)),
        mat
      );
      rim.position.set(pos[0], pos[1], pos[2] + 0.0006);
      tagFaceMesh(rim, modelId, `Olho ${side}`);
      exprGroup.add(rim);
    }
  };

  buildEye(lm.leftEyePos, 'Esquerdo');
  buildEye(lm.rightEyePos, 'Direito');

  // Nose landmark dot (subtle bas-relief anchor)
  const nosePoint = new THREE.Mesh(
    withNormals(new THREE.SphereGeometry(ptR * 0.82, 10, 8)),
    accentMat
  );
  nosePoint.position.set(...lm.nosePointPos);
  nosePoint.scale.set(0.95, 0.85, 0.55);
  tagFaceMesh(nosePoint, modelId, 'Ponto do Nariz');
  exprGroup.add(nosePoint);

  // Mouth bas-relief per expression
  const [mx, my, mz] = lm.mouthPointPos;
  const mouthTube = Math.max(0.0018, ptR * 0.42);
  if (profile.mouthKind === 'smile') {
    const smileGeo = withNormals(
      new THREE.TorusGeometry(ptR * 2.2, mouthTube, 6, 14, Math.PI * 0.78)
    );
    const mouth = new THREE.Mesh(smileGeo, accentMat);
    mouth.position.set(mx, my + ptR * 1.25, mz + 0.0005);
    mouth.rotation.z = Math.PI + Math.PI * 0.11;
    mouth.scale.set(1.15, 0.82, 0.58);
    tagFaceMesh(mouth, modelId, 'Boca');
    exprGroup.add(mouth);
  } else if (profile.mouthKind === 'frown') {
    const frownGeo = withNormals(
      new THREE.TorusGeometry(ptR * 2.1, mouthTube, 6, 14, Math.PI * 0.72)
    );
    const mouth = new THREE.Mesh(frownGeo, accentMat);
    mouth.position.set(mx, my - ptR * 1.35, mz + 0.0005);
    mouth.rotation.z = Math.PI * 0.14;
    mouth.scale.set(1.1, 0.78, 0.58);
    tagFaceMesh(mouth, modelId, 'Boca');
    exprGroup.add(mouth);
  } else if (profile.mouthKind === 'open') {
    const openGeo = withNormals(
      new THREE.TorusGeometry(ptR * 1.35, mouthTube * 1.05, 8, 16)
    );
    const mouth = new THREE.Mesh(openGeo, accentMat);
    mouth.position.set(mx, my - ptR * 0.25, mz + 0.0008);
    mouth.scale.set(0.92, 1.28, 0.6);
    tagFaceMesh(mouth, modelId, 'Boca');
    exprGroup.add(mouth);
  } else if (profile.mouthKind === 'tense') {
    const mouthGeo = withNormals(new THREE.CapsuleGeometry(mouthTube * 1.05, ptR * 3.1, 3, 8));
    const mouth = new THREE.Mesh(mouthGeo, accentMat);
    mouth.position.set(mx, my - ptR * 0.15, mz + 0.0006);
    mouth.rotation.z = Math.PI / 2;
    mouth.scale.set(1.0, 1.0, 0.55);
    tagFaceMesh(mouth, modelId, 'Boca');
    exprGroup.add(mouth);
  } else {
    const mouthGeo = withNormals(new THREE.CapsuleGeometry(mouthTube * 0.92, ptR * 2.5, 3, 8));
    const mouth = new THREE.Mesh(mouthGeo, accentMat);
    mouth.position.set(mx, my, mz + 0.0004);
    mouth.rotation.z = Math.PI / 2;
    mouth.scale.set(0.95, 1.0, 0.52);
    tagFaceMesh(mouth, modelId, 'Boca');
    exprGroup.add(mouth);
  }

  headGroup.add(exprGroup);
  return exprGroup;
}
