import * as THREE from 'three';
import type { Scene3DModelInstance } from '../../../../core/types/vault';
import {
  createBoneAlignedAnchor,
  type LoadedMannequinRig,
} from './mannequinGlbRig';

export type GarmentTopId = NonNullable<Scene3DModelInstance['garmentTop']>;
export type GarmentBottomId = NonNullable<Scene3DModelInstance['garmentBottom']>;

export interface GarmentOptionMeta<T extends string> {
  id: T;
  label: string;
}

export const GARMENT_TOP_OPTIONS: readonly GarmentOptionMeta<GarmentTopId>[] = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'camiseta', label: 'Camiseta' },
  { id: 'jaqueta', label: 'Casaco' },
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

const GARMENT_SEGS = 20;

function makeGarmentLathe(
  pts: Array<[number, number]>,
  segments = GARMENT_SEGS,
  scaleX = 1,
  scaleZ = 1,
  phiStart = 0,
  phiLength = Math.PI * 2
): THREE.LatheGeometry {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.004, r), y));
  const geo = new THREE.LatheGeometry(vecs, segments, phiStart, phiLength);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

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

function createClothPivot(name: string, meta: ClothPivotMeta): THREE.Group {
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

function disposeGarmentAnchors(rig: LoadedMannequinRig): void {
  for (const anchor of rig.garmentAnchors) {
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
  rig.garmentAnchors = [];
  rig.root.userData.clothMeshes = [];
}

/**
 * Attaches clean, study-grade garments anchored and oriented to real skeleton bones
 * of the loaded GLB mannequin, with generous radial clearance to avoid clipping
 * and optional lightweight spring-damper gravity physics.
 */
export function attachGarmentsToGlbRig(
  rig: LoadedMannequinRig,
  inst: Scene3DModelInstance
): void {
  disposeGarmentAnchors(rig);

  const topId: GarmentTopId = inst.garmentTop ?? 'nenhum';
  const bottomId: GarmentBottomId = inst.garmentBottom ?? 'nenhum';
  if (topId === 'nenhum' && bottomId === 'nenhum') return;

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

  const m = rig.measurements;
  const clothPivots: THREE.Group[] = [];

  // Derived anatomical clearances in meters (generous offset so GLB mesh never clips through)
  const chestRx = Math.max(0.165, m.shoulderWidth * 0.54);
  const chestRz = Math.max(0.125, m.shoulderWidth * 0.39);
  const waistRx = Math.max(0.135, m.hipWidth * 0.82);
  const waistRz = Math.max(0.112, m.hipWidth * 0.66);
  const hipRx = Math.max(0.158, m.hipWidth * 0.96);
  const hipRz = Math.max(0.128, m.hipWidth * 0.76);
  const torsoSpan = Math.max(0.36, m.torsoHeight);

  const chestBoneId = rig.bones.spine2 ? 'spine2' : rig.bones.spine1 ? 'spine1' : 'spine';
  const hipsBoneId = rig.bones.hips ? 'hips' : 'spine';

  const registerAnchor = (anchor: THREE.Group | null): THREE.Group | null => {
    if (!anchor) return null;
    rig.garmentAnchors.push(anchor);
    return anchor;
  };

  // --- LOWER / FULL-BODY GARMENTS ---
  if (bottomId === 'calca') {
    const hipsAnchor = registerAnchor(createBoneAlignedAnchor(rig, hipsBoneId, 'garment-pants-hips'));
    if (hipsAnchor) {
      const pelvisGeo = makeGarmentLathe(
        [
          [hipRx * 0.96, -0.09],
          [hipRx * 1.05, -0.02],
          [hipRx * 1.02, 0.04],
          [waistRx * 0.98, 0.11],
        ],
        GARMENT_SEGS,
        1.0,
        hipRz / hipRx
      );
      const pelvisMesh = new THREE.Mesh(pelvisGeo, clothMat);
      pelvisMesh.castShadow = true;
      pelvisMesh.receiveShadow = true;
      hipsAnchor.add(pelvisMesh);

      const beltGeo = new THREE.TorusGeometry(waistRx * 0.99, 0.008, 6, GARMENT_SEGS);
      beltGeo.computeVertexNormals();
      const belt = new THREE.Mesh(beltGeo, trimMat);
      belt.rotation.x = Math.PI / 2;
      belt.scale.set(1.0, waistRz / waistRx, 1);
      belt.position.set(0, 0.10, 0);
      belt.castShadow = true;
      hipsAnchor.add(belt);
    }

    const buildLegTube = (
      upBone: 'leftUpLeg' | 'rightUpLeg',
      lowBone: 'leftLeg' | 'rightLeg'
    ) => {
      const upAnchor = registerAnchor(createBoneAlignedAnchor(rig, upBone, `garment-pants-${upBone}`));
      if (upAnchor) {
        const thighLen = m.thighLength;
        const thighGeo = makeGarmentLathe(
          [
            [0.072, -thighLen * 0.98],
            [0.082, -thighLen * 0.55],
            [0.095, -thighLen * 0.12],
            [0.092, 0.03],
          ],
          16,
          0.98,
          1.06
        );
        const thighMesh = new THREE.Mesh(thighGeo, clothMat);
        thighMesh.castShadow = true;
        thighMesh.receiveShadow = true;
        upAnchor.add(thighMesh);
      }

      const lowAnchor = registerAnchor(createBoneAlignedAnchor(rig, lowBone, `garment-pants-${lowBone}`));
      if (lowAnchor) {
        const shinLen = m.shinLength;
        const shinGeo = makeGarmentLathe(
          [
            [0.056, -shinLen * 0.92],
            [0.062, -shinLen * 0.55],
            [0.072, -shinLen * 0.12],
            [0.074, 0.025],
          ],
          16,
          0.98,
          1.04
        );
        const shinMesh = new THREE.Mesh(shinGeo, clothMat);
        shinMesh.castShadow = true;
        shinMesh.receiveShadow = true;
        lowAnchor.add(shinMesh);
      }
    };

    buildLegTube('leftUpLeg', 'leftLeg');
    buildLegTube('rightUpLeg', 'rightLeg');
  } else if (bottomId === 'saia') {
    const hipsAnchor = registerAnchor(createBoneAlignedAnchor(rig, hipsBoneId, 'garment-skirt-hips'));
    if (hipsAnchor) {
      const skirtPivot = createClothPivot('cloth-skirt', {
        kind: 'skirt',
        baseRotX: 0,
        baseRotZ: 0,
        stiffness: 22,
        damping: 5.5,
        swayAmp: 0.038,
        phaseOffset: 0.4,
      });
      skirtPivot.position.set(0, 0.085, 0);

      const skirtLen = Math.max(0.42, m.thighLength * 1.15);
      const skirtGeo = applySubtlePleatFolds(
        makeGarmentLathe(
          [
            [hipRx * 1.62, -skirtLen],
            [hipRx * 1.46, -skirtLen * 0.65],
            [hipRx * 1.24, -skirtLen * 0.28],
            [waistRx * 1.02, 0.0],
          ],
          24,
          1.0,
          0.84
        ),
        10,
        0.011,
        -skirtLen,
        0.0
      );
      const skirtMesh = new THREE.Mesh(skirtGeo, clothMat);
      skirtMesh.castShadow = true;
      skirtMesh.receiveShadow = true;
      skirtPivot.add(skirtMesh);

      const bandGeo = new THREE.TorusGeometry(waistRx * 1.03, 0.008, 6, 20);
      bandGeo.computeVertexNormals();
      const band = new THREE.Mesh(bandGeo, trimMat);
      band.rotation.x = Math.PI / 2;
      band.scale.set(1.0, 0.84, 1);
      skirtPivot.add(band);

      hipsAnchor.add(skirtPivot);
      clothPivots.push(skirtPivot);
    }
  } else if (bottomId === 'vestido') {
    const chestAnchor = registerAnchor(createBoneAlignedAnchor(rig, chestBoneId, 'garment-dress-chest'));
    if (chestAnchor) {
      const bodiceGeo = makeGarmentLathe(
        [
          [waistRx * 1.02, -torsoSpan * 0.48],
          [chestRx * 0.96, -torsoSpan * 0.12],
          [chestRx * 1.02, torsoSpan * 0.14],
          [chestRx * 0.72, torsoSpan * 0.24],
        ],
        GARMENT_SEGS,
        1.0,
        chestRz / chestRx
      );
      const bodice = new THREE.Mesh(bodiceGeo, clothMat);
      bodice.castShadow = true;
      bodice.receiveShadow = true;
      chestAnchor.add(bodice);
    }

    const hipsAnchor = registerAnchor(createBoneAlignedAnchor(rig, hipsBoneId, 'garment-dress-skirt'));
    if (hipsAnchor) {
      const dressPivot = createClothPivot('cloth-dress', {
        kind: 'dress',
        baseRotX: 0,
        baseRotZ: 0,
        stiffness: 18,
        damping: 5.0,
        swayAmp: 0.042,
        phaseOffset: 1.1,
      });
      dressPivot.position.set(0, 0.09, 0);

      const dressLen = Math.max(0.66, (m.thighLength + m.shinLength) * 0.76);
      const dressGeo = applySubtlePleatFolds(
        makeGarmentLathe(
          [
            [hipRx * 1.85, -dressLen],
            [hipRx * 1.56, -dressLen * 0.55],
            [hipRx * 1.24, -dressLen * 0.22],
            [waistRx * 1.04, 0.0],
          ],
          26,
          1.0,
          0.86
        ),
        12,
        0.013,
        -dressLen,
        0.0
      );
      const dressMesh = new THREE.Mesh(dressGeo, clothMat);
      dressMesh.castShadow = true;
      dressMesh.receiveShadow = true;
      dressPivot.add(dressMesh);

      hipsAnchor.add(dressPivot);
      clothPivots.push(dressPivot);
    }
  }

  // --- UPPER GARMENTS ---
  if (topId === 'camiseta') {
    const chestAnchor = registerAnchor(createBoneAlignedAnchor(rig, chestBoneId, 'garment-tshirt-chest'));
    if (chestAnchor) {
      const shirtGeo = makeGarmentLathe(
        [
          [hipRx * 1.02, -torsoSpan * 0.62],
          [waistRx * 1.08, -torsoSpan * 0.34],
          [chestRx * 1.02, 0.02],
          [chestRx * 1.06, torsoSpan * 0.16],
          [chestRx * 0.66, torsoSpan * 0.25],
        ],
        GARMENT_SEGS,
        1.0,
        chestRz / chestRx
      );
      const shirt = new THREE.Mesh(shirtGeo, clothMat);
      shirt.castShadow = true;
      shirt.receiveShadow = true;
      chestAnchor.add(shirt);

      const collarGeo = new THREE.TorusGeometry(chestRx * 0.44, 0.009, 6, 18);
      collarGeo.computeVertexNormals();
      const collar = new THREE.Mesh(collarGeo, trimMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, torsoSpan * 0.24, 0.008);
      chestAnchor.add(collar);
    }

    const addShortSleeve = (armBone: 'leftArm' | 'rightArm', sign: 1 | -1) => {
      const armAnchor = registerAnchor(createBoneAlignedAnchor(rig, armBone, `garment-tshirt-${armBone}`));
      if (!armAnchor) return;
      const sleeveLen = m.upperArmLength * 0.56;
      const sleeveGeo = makeGarmentLathe(
        [
          [0.068, -sleeveLen],
          [0.074, -sleeveLen * 0.45],
          [0.078, 0.025],
        ],
        14
      );
      const sleeve = new THREE.Mesh(sleeveGeo, clothMat);
      // Slight outward tilt matching natural A-pose arm direction
      sleeve.rotation.z = sign * 0.30;
      sleeve.castShadow = true;
      sleeve.receiveShadow = true;
      armAnchor.add(sleeve);
    };
    addShortSleeve('leftArm', 1);
    addShortSleeve('rightArm', -1);
  } else if (topId === 'jaqueta') {
    // Open-front study coat/jacket with back shell, sleeves, and swaying front lapels/flaps
    const chestAnchor = registerAnchor(createBoneAlignedAnchor(rig, chestBoneId, 'garment-coat-chest'));
    if (chestAnchor) {
      const coatRx = chestRx * 1.12;
      const coatRz = chestRz * 1.14;
      // Open-front shell leaving ~55° opening in front (+Z)
      const backShellGeo = makeGarmentLathe(
        [
          [coatRx * 1.04, -torsoSpan * 0.72],
          [coatRx * 0.98, -torsoSpan * 0.32],
          [coatRx * 1.04, 0.04],
          [coatRx * 1.06, torsoSpan * 0.20],
          [coatRx * 0.68, torsoSpan * 0.27],
        ],
        GARMENT_SEGS,
        1.0,
        coatRz / coatRx,
        Math.PI * 0.16,
        Math.PI * 1.68
      );
      const backShell = new THREE.Mesh(backShellGeo, clothMat);
      backShell.castShadow = true;
      backShell.receiveShadow = true;
      chestAnchor.add(backShell);

      // Stand-up collar
      const collarGeo = makeGarmentLathe(
        [
          [chestRx * 0.52, torsoSpan * 0.24],
          [chestRx * 0.56, torsoSpan * 0.32],
        ],
        16,
        1.0,
        0.92,
        Math.PI * 0.22,
        Math.PI * 1.56
      );
      const collar = new THREE.Mesh(collarGeo, trimMat);
      collar.castShadow = true;
      chestAnchor.add(collar);

      // Dynamic swaying front coat flaps
      const buildFlap = (side: 1 | -1, kind: 'jacketFlapLeft' | 'jacketFlapRight') => {
        const pivot = createClothPivot(`cloth-${kind}`, {
          kind,
          baseRotX: 0.03,
          baseRotZ: side * 0.04,
          stiffness: 26,
          damping: 6.2,
          swayAmp: 0.032,
          phaseOffset: side > 0 ? 0.2 : 1.5,
        });
        pivot.position.set(side * (coatRx * 0.42), torsoSpan * 0.16, coatRz * 0.86);

        const flapGeo = new THREE.BoxGeometry(coatRx * 0.48, torsoSpan * 0.86, 0.012);
        flapGeo.translate(0, -torsoSpan * 0.43, 0);
        const flap = new THREE.Mesh(flapGeo, clothMat);
        flap.rotation.y = -side * 0.28;
        flap.castShadow = true;
        flap.receiveShadow = true;
        pivot.add(flap);

        const lapelGeo = new THREE.BoxGeometry(coatRx * 0.12, torsoSpan * 0.84, 0.014);
        lapelGeo.translate(-side * coatRx * 0.18, -torsoSpan * 0.42, 0.002);
        const lapel = new THREE.Mesh(lapelGeo, trimMat);
        lapel.rotation.y = -side * 0.28;
        pivot.add(lapel);

        chestAnchor.add(pivot);
        clothPivots.push(pivot);
      };

      buildFlap(1, 'jacketFlapLeft');
      buildFlap(-1, 'jacketFlapRight');
    }

    const addLongSleeve = (armBone: 'leftArm' | 'rightArm', sign: 1 | -1) => {
      const armAnchor = registerAnchor(createBoneAlignedAnchor(rig, armBone, `garment-coat-${armBone}`));
      if (!armAnchor) return;
      const sleeveLen = m.upperArmLength * 0.94;
      const sleeveGeo = makeGarmentLathe(
        [
          [0.068, -sleeveLen],
          [0.078, -sleeveLen * 0.45],
          [0.086, 0.03],
        ],
        14
      );
      const sleeve = new THREE.Mesh(sleeveGeo, clothMat);
      sleeve.rotation.z = sign * 0.30;
      sleeve.castShadow = true;
      sleeve.receiveShadow = true;
      armAnchor.add(sleeve);
    };
    addLongSleeve('leftArm', 1);
    addLongSleeve('rightArm', -1);
  } else if (topId === 'capa') {
    const chestAnchor = registerAnchor(createBoneAlignedAnchor(rig, chestBoneId, 'garment-cape-chest'));
    if (chestAnchor) {
      // Shoulder mantle clasp
      const claspGeo = new THREE.TorusGeometry(chestRx * 0.56, 0.014, 7, 18, Math.PI * 1.4);
      claspGeo.computeVertexNormals();
      const clasp = new THREE.Mesh(claspGeo, trimMat);
      clasp.rotation.x = Math.PI / 2;
      clasp.rotation.z = Math.PI * 0.8;
      clasp.position.set(0, torsoSpan * 0.23, -0.01);
      clasp.castShadow = true;
      chestAnchor.add(clasp);

      const capePivot = createClothPivot('cloth-cape', {
        kind: 'cape',
        baseRotX: 0.09,
        baseRotZ: 0,
        stiffness: 16,
        damping: 4.6,
        swayAmp: 0.055,
        phaseOffset: 0.0,
      });
      capePivot.position.set(0, torsoSpan * 0.24, -chestRz * 0.96);

      const capeLen = Math.max(0.95, m.height * 0.62);
      const capeGeo = applySubtlePleatFolds(
        makeGarmentLathe(
          [
            [chestRx * 1.95, -capeLen],
            [chestRx * 1.62, -capeLen * 0.62],
            [chestRx * 1.24, -capeLen * 0.25],
            [chestRx * 0.72, 0.0],
          ],
          22,
          1.0,
          0.55,
          Math.PI * 0.68,
          Math.PI * 0.64
        ),
        7,
        0.016,
        -capeLen,
        0.0
      );
      const capeMesh = new THREE.Mesh(capeGeo, clothMat);
      capeMesh.castShadow = true;
      capeMesh.receiveShadow = true;
      capePivot.add(capeMesh);

      chestAnchor.add(capePivot);
      clothPivots.push(capePivot);
    }
  }

  rig.root.userData.clothMeshes = clothPivots;
}

/**
 * Lightweight O(1) spring-damper cloth solver for cape, skirt, dress, and open-coat flaps.
 * Responds smoothly to gravity and torso/pelvis pose when enabled; settles cleanly when disabled.
 */
export function updateMannequinClothPhysics(
  root: THREE.Object3D,
  dt: number,
  elapsed: number,
  enabled: boolean
): void {
  const clothList = root.userData?.clothMeshes as THREE.Group[] | undefined;
  if (!clothList || clothList.length === 0) return;

  const rig = root.userData?.rig as LoadedMannequinRig | undefined;
  const spineRot = rig?.currentJoints?.spine ?? [0, 0, 0];
  const spineRotX = spineRot[0];
  const spineRotZ = spineRot[2];
  const pelvisRotY = rig?.currentRootYaw ?? 0;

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

    const waveX = Math.sin(elapsed * 2.1 + meta.phaseOffset) * meta.swayAmp;
    const waveZ = Math.cos(elapsed * 1.65 + meta.phaseOffset) * (meta.swayAmp * 0.65);

    let targetX = waveX;
    let targetZ = waveZ;

    if (meta.kind === 'cape') {
      targetX = Math.max(-0.22, Math.min(0.45, -spineRotX * 0.65 + waveX));
      targetZ = -spineRotZ * 0.5 + pelvisRotY * 0.12 + waveZ;
    } else if (meta.kind === 'skirt' || meta.kind === 'dress') {
      targetX = -spineRotX * 0.25 + waveX * 0.55;
      targetZ = -spineRotZ * 0.3 + pelvisRotY * 0.08 + waveZ * 0.55;
    } else {
      targetX = -spineRotX * 0.42 + waveX * 0.68;
      targetZ = -spineRotZ * 0.32 + waveZ * 0.5;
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
