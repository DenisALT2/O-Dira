import * as THREE from 'three';
import type { MannequinDeform, Scene3DModelInstance } from '../../../../core/types/vault';
import type { getEffectiveSegmentScales } from '../../../../shared/utils/mannequinDeform';

export type GarmentTopId = NonNullable<Scene3DModelInstance['garmentTop']>;
export type GarmentBottomId = NonNullable<Scene3DModelInstance['garmentBottom']>;

export interface GarmentOptionMeta<T extends string> {
  id: T;
  label: string;
}

export const GARMENT_TOP_OPTIONS: readonly GarmentOptionMeta<GarmentTopId>[] = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'camiseta', label: 'Camiseta' },
  { id: 'jaqueta', label: 'Jaqueta' },
  { id: 'capa', label: 'Capa' },
] as const;

export const GARMENT_BOTTOM_OPTIONS: readonly GarmentOptionMeta<GarmentBottomId>[] = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'calca', label: 'Calça' },
  { id: 'saia', label: 'Saia' },
  { id: 'vestido', label: 'Vestido' },
] as const;

export type ClothPivotKind = 'cape' | 'skirt' | 'dress' | 'jacketFlapLeft' | 'jacketFlapRight';

export interface ClothPivotMeta {
  kind: ClothPivotKind;
  baseRotX: number;
  baseRotZ: number;
  stiffness: number;
  damping: number;
  swayAmp: number;
  phaseOffset: number;
}

interface ClothSpringState {
  angleX: number;
  angleZ: number;
  velX: number;
  velZ: number;
}

export interface AttachMannequinGarmentsParams {
  inst: Scene3DModelInstance;
  pelvisPivot: THREE.Group;
  spineGroup: THREE.Group;
  leftShoulderPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  leftHipPivot: THREE.Group;
  rightHipPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  deform: MannequinDeform;
  segScales: ReturnType<typeof getEffectiveSegmentScales>;
}

const GARMENT_SEGS = 18;

function makeGarmentLathe(
  pts: Array<[number, number]>,
  segments = GARMENT_SEGS,
  scaleX = 1,
  scaleZ = 1,
  phiStart = 0,
  phiLength = Math.PI * 2
): THREE.LatheGeometry {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(vecs, segments, phiStart, phiLength);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds subtle radial/longitudinal pleat modulation to an open garment lathe
 * so light and shadow read drapery folds clearly at low polygon counts.
 */
function applySubtlePleatFolds(
  geo: THREE.BufferGeometry,
  foldCount: number,
  foldDepth: number,
  minY: number,
  maxY: number
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const span = Math.max(0.001, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (maxY - y) / span));
    const angle = Math.atan2(z, x);
    const wave = Math.sin(angle * foldCount) * foldDepth * t;
    const r = Math.hypot(x, z);
    if (r > 0.001) {
      const scale = (r + wave) / r;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function tagGarmentMesh(
  mesh: THREE.Object3D,
  modelId: string,
  jointKey: string,
  partName: string
): THREE.Object3D {
  mesh.userData = {
    isMannequinPart: true,
    isGarmentPart: true,
    modelId,
    jointKey,
    partName,
  };
  return mesh;
}

function createClothPivot(
  name: string,
  meta: ClothPivotMeta
): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  group.rotation.set(meta.baseRotX, 0, meta.baseRotZ);
  const initialState: ClothSpringState = {
    angleX: 0,
    angleZ: 0,
    velX: 0,
    velZ: 0,
  };
  group.userData = {
    clothPivot: meta,
    clothState: initialState,
  };
  return group;
}

/**
 * Attaches lightweight anatomical-study garments (top + bottom) to the mannequin's
 * articulated pivots and returns all cloth pivots for optional O(1) spring-damper simulation.
 */
export function attachMannequinGarments(params: AttachMannequinGarmentsParams): THREE.Group[] {
  const {
    inst,
    pelvisPivot,
    spineGroup,
    leftShoulderPivot,
    rightShoulderPivot,
    leftHipPivot,
    rightHipPivot,
    leftKneePivot,
    rightKneePivot,
    deform,
    segScales,
  } = params;

  const topId: GarmentTopId = inst.garmentTop ?? 'nenhum';
  const bottomId: GarmentBottomId = inst.garmentBottom ?? 'nenhum';
  const clothPivots: THREE.Group[] = [];

  if (topId === 'nenhum' && bottomId === 'nenhum') {
    return clothPivots;
  }

  const primaryColor = inst.garmentColor || '#3B4252';
  const secondaryColor = inst.garmentSecondaryColor || '#88A0B8';

  const clothMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: 0.84,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: secondaryColor,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const torsoW = deform.torsoWidth;
  const torsoLen = segScales.torsoLength;
  const waistW = deform.waist;
  const shouldersW = deform.shoulders;
  const hipsW = deform.hips;
  const armsW = deform.armsThickness;
  const armsLen = segScales.armLength;
  const legsW = deform.legsThickness;
  const legsLen = segScales.legLength;

  const ribMidW = waistW * 0.45 + torsoW * 0.55;
  const chestTopW = torsoW * 0.48 + shouldersW * 0.52;

  // --- LOWER / FULL-BODY GARMENTS ---
  if (bottomId === 'calca') {
    // Sculpted waist/pelvis trousers
    const waistBandGeo = makeGarmentLathe(
      [
        [0.106 * hipsW, -0.045],
        [0.128 * hipsW, -0.015],
        [0.130 * hipsW, 0.018],
        [0.118 * hipsW, 0.052],
        [0.102 * waistW, 0.079],
      ],
      GARMENT_SEGS,
      1.02,
      0.75
    );
    const waistBand = new THREE.Mesh(waistBandGeo, clothMat);
    tagGarmentMesh(waistBand, inst.id, 'spine', 'Calça (Cós)');
    pelvisPivot.add(waistBand);

    const beltGeo = new THREE.TorusGeometry(0.102 * waistW, 0.006, 6, GARMENT_SEGS);
    beltGeo.computeVertexNormals();
    const belt = new THREE.Mesh(beltGeo, trimMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.02, 0.75, 1);
    belt.position.set(0, 0.074, 0);
    tagGarmentMesh(belt, inst.id, 'spine', 'Calça (Cinto)');
    pelvisPivot.add(belt);

    const buildTrouserLeg = (
      hipPivot: THREE.Group,
      kneePivot: THREE.Group,
      hipKey: string,
      kneeKey: string,
      sideLabel: string
    ) => {
      const upperLegGeo = makeGarmentLathe(
        [
          [0.051 * legsW, -0.435 * legsLen],
          [0.058 * legsW, -0.33 * legsLen],
          [0.068 * legsW, -0.2 * legsLen],
          [0.075 * legsW, -0.07 * legsLen],
          [0.069 * legsW, 0.02],
        ],
        16,
        0.98,
        1.06
      );
      applySubtlePleatFolds(upperLegGeo, 4, 0.0022, -0.435 * legsLen, 0.02);
      const upperLeg = new THREE.Mesh(upperLegGeo, clothMat);
      tagGarmentMesh(upperLeg, inst.id, hipKey, `Calça Coxa ${sideLabel}`);
      hipPivot.add(upperLeg);

      const lowerLegGeo = makeGarmentLathe(
        [
          [0.038 * legsW, -0.405 * legsLen],
          [0.042 * legsW, -0.32 * legsLen],
          [0.051 * legsW, -0.20 * legsLen],
          [0.056 * legsW, -0.11 * legsLen],
          [0.051 * legsW, -0.03 * legsLen],
          [0.047 * legsW, 0.015],
        ],
        16,
        0.96,
        1.06
      );
      applySubtlePleatFolds(lowerLegGeo, 4, 0.002, -0.405 * legsLen, 0.015);
      const lowerLeg = new THREE.Mesh(lowerLegGeo, clothMat);
      tagGarmentMesh(lowerLeg, inst.id, kneeKey, `Calça Perna ${sideLabel}`);
      kneePivot.add(lowerLeg);

      const hemGeo = new THREE.TorusGeometry(0.039 * legsW, 0.0035, 6, 16);
      hemGeo.computeVertexNormals();
      const hem = new THREE.Mesh(hemGeo, trimMat);
      hem.rotation.x = Math.PI / 2;
      hem.position.set(0, -0.402 * legsLen, 0);
      tagGarmentMesh(hem, inst.id, kneeKey, `Calça Barra ${sideLabel}`);
      kneePivot.add(hem);
    };

    buildTrouserLeg(leftHipPivot, leftKneePivot, 'leftHip', 'leftKnee', 'Esquerda');
    buildTrouserLeg(rightHipPivot, rightKneePivot, 'rightHip', 'rightKnee', 'Direita');
  } else if (bottomId === 'saia' || bottomId === 'vestido') {
    const isDress = bottomId === 'vestido';
    const skirtPivot = createClothPivot(isDress ? 'cloth-dress-skirt' : 'cloth-skirt', {
      kind: isDress ? 'dress' : 'skirt',
      baseRotX: 0,
      baseRotZ: 0,
      stiffness: 28,
      damping: 6.2,
      swayAmp: 0.035,
      phaseOffset: 0.3,
    });
    skirtPivot.position.set(0, 0.072, 0);
    pelvisPivot.add(skirtPivot);
    clothPivots.push(skirtPivot);

    const skirtLen = (isDress ? 0.54 : 0.46) * legsLen;
    const skirtGeo = makeGarmentLathe(
      [
        [0.215 * hipsW, -skirtLen],
        [0.185 * hipsW, -skirtLen * 0.68],
        [0.152 * hipsW, -skirtLen * 0.34],
        [0.128 * hipsW, -0.05],
        [0.101 * waistW, 0.004],
      ],
      GARMENT_SEGS,
      1.04,
      0.86
    );
    applySubtlePleatFolds(skirtGeo, 10, 0.0075, -skirtLen, 0.004);
    const skirtMesh = new THREE.Mesh(skirtGeo, clothMat);
    tagGarmentMesh(skirtMesh, inst.id, 'spine', isDress ? 'Vestido (Saia)' : 'Saia');
    skirtPivot.add(skirtMesh);

    const waistTrimGeo = new THREE.TorusGeometry(0.101 * waistW, 0.0055, 6, GARMENT_SEGS);
    waistTrimGeo.computeVertexNormals();
    const waistTrim = new THREE.Mesh(waistTrimGeo, trimMat);
    waistTrim.rotation.x = Math.PI / 2;
    waistTrim.scale.set(1.04, 0.86, 1);
    waistTrim.position.set(0, 0.0, 0);
    tagGarmentMesh(waistTrim, inst.id, 'spine', isDress ? 'Vestido (Cintura)' : 'Saia (Cós)');
    skirtPivot.add(waistTrim);

    if (isDress && topId === 'nenhum') {
      // Fitted dress bodice on spineGroup when no separate top overrides it
      const bodiceGeo = makeGarmentLathe(
        [
          [0.099 * waistW, -0.006],
          [0.104 * waistW, 0.02],
          [0.099 * waistW, 0.06 * torsoLen],
          [0.109 * ribMidW, 0.135 * torsoLen],
          [0.124 * ribMidW, 0.215 * torsoLen],
          [0.140 * chestTopW, 0.295 * torsoLen],
          [0.126 * shouldersW, 0.345 * torsoLen],
          [0.088 * shouldersW, 0.378 * torsoLen],
        ],
        GARMENT_SEGS,
        1.03,
        0.73
      );
      applySubtlePleatFolds(bodiceGeo, 6, 0.002, -0.006, 0.378 * torsoLen);
      const bodice = new THREE.Mesh(bodiceGeo, clothMat);
      tagGarmentMesh(bodice, inst.id, 'spine', 'Vestido (Corpete)');
      spineGroup.add(bodice);
    }
  }

  // --- UPPER-BODY GARMENTS ---
  if (topId === 'camiseta') {
    const shirtGeo = makeGarmentLathe(
      [
        [0.105 * waistW, -0.032],
        [0.102 * waistW, 0.014],
        [0.100 * waistW, 0.06 * torsoLen],
        [0.111 * ribMidW, 0.135 * torsoLen],
        [0.126 * ribMidW, 0.215 * torsoLen],
        [0.143 * chestTopW, 0.295 * torsoLen],
        [0.149 * shouldersW, 0.348 * torsoLen],
        [0.118 * shouldersW, 0.386 * torsoLen],
        [0.068 * torsoW, 0.416 * torsoLen],
      ],
      GARMENT_SEGS,
      1.03,
      0.73
    );
    applySubtlePleatFolds(shirtGeo, 8, 0.0025, -0.032, 0.416 * torsoLen);
    const shirt = new THREE.Mesh(shirtGeo, clothMat);
    tagGarmentMesh(shirt, inst.id, 'spine', 'Camiseta');
    spineGroup.add(shirt);

    // Subtle collar rib
    const collarGeo = new THREE.TorusGeometry(0.067 * torsoW, 0.0055, 6, GARMENT_SEGS);
    collarGeo.computeVertexNormals();
    const collar = new THREE.Mesh(collarGeo, trimMat);
    collar.rotation.x = Math.PI / 2 + 0.12;
    collar.scale.set(1.03, 0.85, 1);
    collar.position.set(0, 0.412 * torsoLen, 0.008);
    tagGarmentMesh(collar, inst.id, 'spine', 'Camiseta (Gola)');
    spineGroup.add(collar);

    const buildShortSleeve = (pivot: THREE.Group, key: string, sideSign: number, label: string) => {
      const sleeveGeo = makeGarmentLathe(
        [
          [0.044 * armsW, -0.145 * armsLen],
          [0.045 * armsW, -0.08 * armsLen],
          [0.044 * armsW, -0.02 * armsLen],
          [0.036 * armsW, 0.024],
        ],
        14,
        0.98,
        1.04
      );
      const sleeve = new THREE.Mesh(sleeveGeo, clothMat);
      sleeve.position.set(sideSign * 0.005, 0, 0);
      tagGarmentMesh(sleeve, inst.id, key, `Manga ${label}`);
      pivot.add(sleeve);
    };

    buildShortSleeve(leftShoulderPivot, 'leftShoulder', 1, 'Esquerda');
    buildShortSleeve(rightShoulderPivot, 'rightShoulder', -1, 'Direita');
  } else if (topId === 'jaqueta') {
    // Open-front structured jacket body + lapels + sleeves + articulated lower flaps
    const jacketGeo = makeGarmentLathe(
      [
        [0.111 * waistW, -0.015],
        [0.109 * waistW, 0.06 * torsoLen],
        [0.119 * ribMidW, 0.135 * torsoLen],
        [0.133 * ribMidW, 0.215 * torsoLen],
        [0.149 * chestTopW, 0.295 * torsoLen],
        [0.156 * shouldersW, 0.352 * torsoLen],
        [0.124 * shouldersW, 0.39 * torsoLen],
        [0.072 * torsoW, 0.42 * torsoLen],
      ],
      GARMENT_SEGS,
      1.05,
      0.76,
      0.24,
      Math.PI * 2 - 0.48
    );
    applySubtlePleatFolds(jacketGeo, 7, 0.0028, -0.015, 0.42 * torsoLen);
    const jacket = new THREE.Mesh(jacketGeo, clothMat);
    // Rotate so the open front faces +Z
    jacket.rotation.y = Math.PI / 2;
    tagGarmentMesh(jacket, inst.id, 'spine', 'Jaqueta');
    spineGroup.add(jacket);

    // Structured upturned collar
    const collarGeo = makeGarmentLathe(
      [
        [0.071 * torsoW, 0.415 * torsoLen],
        [0.074 * torsoW, 0.448 * torsoLen],
      ],
      16,
      1.04,
      0.86,
      0.35,
      Math.PI * 2 - 0.7
    );
    const collar = new THREE.Mesh(collarGeo, trimMat);
    collar.rotation.y = Math.PI / 2;
    tagGarmentMesh(collar, inst.id, 'spine', 'Jaqueta (Gola)');
    spineGroup.add(collar);

    // Front lapels
    [-1, 1].forEach((sideSign) => {
      const lapelGeo = new THREE.BoxGeometry(0.022, 0.26 * torsoLen, 0.012);
      lapelGeo.computeVertexNormals();
      const lapel = new THREE.Mesh(lapelGeo, trimMat);
      lapel.position.set(sideSign * 0.036 * torsoW, 0.27 * torsoLen, 0.095 * torsoW);
      lapel.rotation.set(-0.08, sideSign * 0.18, sideSign * 0.06);
      tagGarmentMesh(lapel, inst.id, 'spine', 'Jaqueta (Lapela)');
      spineGroup.add(lapel);
    });

    // Long sleeves
    const buildJacketSleeve = (pivot: THREE.Group, key: string, sideSign: number, label: string) => {
      const sleeveGeo = makeGarmentLathe(
        [
          [0.033 * armsW, -0.285 * armsLen],
          [0.037 * armsW, -0.20 * armsLen],
          [0.043 * armsW, -0.10 * armsLen],
          [0.046 * armsW, -0.02 * armsLen],
          [0.038 * armsW, 0.025],
        ],
        14,
        1.0,
        1.05
      );
      applySubtlePleatFolds(sleeveGeo, 5, 0.002, -0.285 * armsLen, 0.025);
      const sleeve = new THREE.Mesh(sleeveGeo, clothMat);
      sleeve.position.set(sideSign * 0.005, 0, 0);
      tagGarmentMesh(sleeve, inst.id, key, `Manga Jaqueta ${label}`);
      pivot.add(sleeve);
    };

    buildJacketSleeve(leftShoulderPivot, 'leftShoulder', 1, 'Esquerda');
    buildJacketSleeve(rightShoulderPivot, 'rightShoulder', -1, 'Direita');

    // Articulated lower jacket flaps (cloth physics pivots)
    const buildJacketFlap = (sideSign: number, kind: ClothPivotKind, name: string) => {
      const flapPivot = createClothPivot(name, {
        kind,
        baseRotX: 0,
        baseRotZ: sideSign * 0.03,
        stiffness: 34,
        damping: 7.0,
        swayAmp: 0.03,
        phaseOffset: sideSign > 0 ? 0.1 : 1.2,
      });
      flapPivot.position.set(sideSign * 0.072 * waistW, 0.01, 0.01);
      spineGroup.add(flapPivot);
      clothPivots.push(flapPivot);

      const flapGeo = new THREE.BoxGeometry(0.088 * waistW, 0.145 * torsoLen, 0.115 * waistW);
      flapGeo.computeVertexNormals();
      const flap = new THREE.Mesh(flapGeo, clothMat);
      flap.position.set(0, -0.072 * torsoLen, 0);
      tagGarmentMesh(flap, inst.id, 'spine', 'Aba da Jaqueta');
      flapPivot.add(flap);
    };

    buildJacketFlap(1, 'jacketFlapLeft', 'cloth-jacket-flap-left');
    buildJacketFlap(-1, 'jacketFlapRight', 'cloth-jacket-flap-right');
  } else if (topId === 'capa') {
    // Shoulder mantle + flowing back cape attached to upper spine
    const mantleGeo = makeGarmentLathe(
      [
        [0.158 * shouldersW, 0.31 * torsoLen],
        [0.162 * shouldersW, 0.355 * torsoLen],
        [0.132 * shouldersW, 0.392 * torsoLen],
        [0.074 * torsoW, 0.422 * torsoLen],
      ],
      GARMENT_SEGS,
      1.04,
      0.78
    );
    const mantle = new THREE.Mesh(mantleGeo, trimMat);
    tagGarmentMesh(mantle, inst.id, 'spine', 'Capa (Ombreira)');
    spineGroup.add(mantle);

    const capePivot = createClothPivot('cloth-cape', {
      kind: 'cape',
      baseRotX: 0.06,
      baseRotZ: 0,
      stiffness: 20,
      damping: 5.0,
      swayAmp: 0.055,
      phaseOffset: 0,
    });
    capePivot.position.set(0, 0.395 * torsoLen, -0.082 * torsoW);
    spineGroup.add(capePivot);
    clothPivots.push(capePivot);

    const capeLen = 0.92 * torsoLen + 0.36 * legsLen;
    // Curved back sheet using a half-cylinder / lathe arc
    const capeGeo = makeGarmentLathe(
      [
        [0.32 * shouldersW, -capeLen],
        [0.27 * shouldersW, -capeLen * 0.66],
        [0.21 * shouldersW, -capeLen * 0.32],
        [0.145 * shouldersW, 0.0],
      ],
      16,
      1.08,
      0.55,
      Math.PI * 0.16,
      Math.PI * 0.68
    );
    applySubtlePleatFolds(capeGeo, 9, 0.011, -capeLen, 0.0);
    const capeMesh = new THREE.Mesh(capeGeo, clothMat);
    // Orient arc behind the back (-Z)
    capeMesh.rotation.y = Math.PI;
    tagGarmentMesh(capeMesh, inst.id, 'spine', 'Capa');
    capePivot.add(capeMesh);
  }

  // Ensure shadow casting/receiving on all generated garment meshes
  for (const pivot of clothPivots) {
    pivot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  return clothPivots;
}

/**
 * Lightweight O(1) spring-damper cloth solver for cape, skirt, dress, and jacket flaps.
 * Zero allocations per frame; resets cleanly to rest pose when `enabled` is false.
 */
export function updateMannequinClothPhysics(
  root: THREE.Object3D,
  dt: number,
  elapsed: number,
  enabled: boolean
): void {
  const clothList = root.userData?.clothMeshes as THREE.Group[] | undefined;
  if (!clothList || clothList.length === 0) return;

  // Read spine & pelvis tilt once per mannequin
  const spinePivot = root.userData?.spinePivot as THREE.Object3D | undefined;
  const pelvisPivot = root.userData?.pelvisPivot as THREE.Object3D | undefined;
  const spineRotX = spinePivot ? spinePivot.rotation.x : 0;
  const spineRotZ = spinePivot ? spinePivot.rotation.z : 0;
  const pelvisRotY = pelvisPivot ? pelvisPivot.rotation.y : 0;

  const clampedDt = Math.max(0.001, Math.min(0.05, dt));

  for (let i = 0; i < clothList.length; i++) {
    const pivot = clothList[i];
    const meta = pivot.userData?.clothPivot as ClothPivotMeta | undefined;
    const state = pivot.userData?.clothState as ClothSpringState | undefined;
    if (!meta || !state) continue;

    if (!enabled) {
      state.angleX = 0;
      state.angleZ = 0;
      state.velX = 0;
      state.velZ = 0;
      pivot.rotation.set(meta.baseRotX, 0, meta.baseRotZ);
      continue;
    }

    // Subtle ambient air drift + gravity counter-tilt from torso/pelvis pose
    const waveX = Math.sin(elapsed * 2.1 + meta.phaseOffset) * meta.swayAmp;
    const waveZ = Math.cos(elapsed * 1.65 + meta.phaseOffset) * (meta.swayAmp * 0.65);

    let targetX = waveX;
    let targetZ = waveZ;

    if (meta.kind === 'cape') {
      // Cape hangs downward under gravity when torso leans forward/back
      targetX = Math.max(-0.25, Math.min(0.45, -spineRotX * 0.68 + waveX));
      targetZ = -spineRotZ * 0.55 + pelvisRotY * 0.12 + waveZ;
    } else if (meta.kind === 'skirt' || meta.kind === 'dress') {
      targetX = -spineRotX * 0.25 + waveX * 0.55;
      targetZ = -spineRotZ * 0.3 + pelvisRotY * 0.08 + waveZ * 0.55;
    } else {
      // Jacket flaps
      targetX = -spineRotX * 0.45 + waveX * 0.7;
      targetZ = -spineRotZ * 0.35 + waveZ * 0.5;
    }

    const accX = meta.stiffness * (targetX - state.angleX) - meta.damping * state.velX;
    const accZ = meta.stiffness * (targetZ - state.angleZ) - meta.damping * state.velZ;

    state.velX += accX * clampedDt;
    state.velZ += accZ * clampedDt;
    state.angleX += state.velX * clampedDt;
    state.angleZ += state.velZ * clampedDt;

    pivot.rotation.set(meta.baseRotX + state.angleX, 0, meta.baseRotZ + state.angleZ);
  }
}
