import * as THREE from 'three';
import type { MannequinFingerCurl, Scene3DModelInstance } from '../../../../core/types/vault';
import {
  clampMannequinJoint,
  MANNEQUIN_BODY_PRESETS,
} from '../../../../shared/utils/visualLogic';
import {
  computeHeadFacialLandmarks,
  computePelvisYForDeform,
  getEffectiveSegmentScales,
  resolveMannequinDeform,
} from '../../../../shared/utils/mannequinDeform';
import { attachMannequinExpression } from './mannequinExpressions';
import { attachMannequinGarments } from './mannequinGarments';

let cachedClayBumpTexture: THREE.CanvasTexture | null = null;

export function getSharedClayBumpTexture(): THREE.CanvasTexture {
  if (cachedClayBumpTexture) return cachedClayBumpTexture;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    let seed = 1337;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const v = 122 + (seed % 14);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cachedClayBumpTexture = tex;
  return tex;
}

export function disposeSharedMannequinTextures(): void {
  if (cachedClayBumpTexture) {
    cachedClayBumpTexture.dispose();
    cachedClayBumpTexture = null;
  }
}

function withComputedNormals<T extends THREE.BufferGeometry>(geo: T): T {
  geo.computeVertexNormals();
  return geo;
}

function tagMesh(
  mesh: THREE.Object3D,
  modelId: string,
  jointKey: string,
  partName: string
): THREE.Object3D {
  mesh.userData = {
    isMannequinPart: true,
    modelId,
    jointKey,
    partName,
  };
  return mesh;
}

function makeSculptedLathe(
  pts: Array<[number, number]>,
  segments = 18,
  scaleX = 1,
  scaleZ = 1
): THREE.LatheGeometry {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Proportional ~7.5-head Anatomical Studio Mannequin (~1.80m tall).
 * Optimized low-poly lathes & spheres (16–20 segments) with cranium/jaw/brow/nose/ears,
 * cervical neck, ribcage pectoral/scapular planes & clavicles, abdomen, sculpted pelvis,
 * proportional arms/5-finger articulated hands, legs/patella/calves/feet,
 * bas-relief expressions, and optional anatomical study garments.
 */
export function buildMannequinObject(inst: Scene3DModelInstance): THREE.Group {
  const root = new THREE.Group();
  root.userData = { modelId: inst.id };

  const deform = resolveMannequinDeform(inst);
  const segScales = getEffectiveSegmentScales(deform);
  const basePelvisY = computePelvisYForDeform(deform);
  const joints = inst.joints || MANNEQUIN_BODY_PRESETS.neutro;
  const showFacePoints = inst.showFacePoints !== false;

  // Optimized low-poly segment counts (16–20) for smooth offline WebGL performance
  const segs = 18;
  const fineSegs = 20;
  const clayBump = getSharedClayBumpTexture();

  const bodyColor =
    !inst.color ||
    inst.color.toUpperCase() === '#D8C7B6' ||
    inst.color.toUpperCase() === '#ECE6DC' ||
    inst.color.toUpperCase() === '#EAE4DA'
      ? '#DFD7C8'
      : inst.color;

  const mat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.78,
    metalness: 0.01,
    bumpMap: clayBump,
    bumpScale: 0.0004,
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: '#CFC5B2',
    roughness: 0.72,
    metalness: 0.02,
  });

  const seamMat = new THREE.MeshStandardMaterial({
    color: '#A99F8E',
    roughness: 0.65,
    metalness: 0.02,
  });

  const facePointMat = new THREE.MeshStandardMaterial({
    color: '#2B313B',
    roughness: 0.45,
    metalness: 0.08,
  });

  const applyJoint = (obj: THREE.Object3D, key: string) => {
    const rot = clampMannequinJoint(key, joints[key] || [0, 0, 0]);
    obj.rotation.set(rot[0], rot[1], rot[2]);
    obj.userData = { isJointPivot: true, modelId: inst.id, jointKey: key };
  };

  // Pelvis anchor grounded so soles rest flush on y = 0.000m
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, basePelvisY, 0);
  pelvisPivot.userData = { isPelvisRoot: true, modelId: inst.id, basePelvisY };
  root.add(pelvisPivot);

  const torsoW = deform.torsoWidth;
  const torsoLen = segScales.torsoLength;
  const waistW = deform.waist;
  const shouldersW = deform.shoulders;
  const hipsW = deform.hips;
  const armsW = deform.armsThickness;
  const armsLen = segScales.armLength;
  const legsW = deform.legsThickness;
  const legsLen = segScales.legLength;

  // Sculpted Pelvis & Iliac Crest
  const pelvisGeo = makeSculptedLathe(
    [
      [0.012, -0.092],
      [0.056 * hipsW, -0.082],
      [0.105 * hipsW, -0.056],
      [0.124 * hipsW, -0.022],
      [0.125 * hipsW, 0.012],
      [0.114 * hipsW, 0.044],
      [0.098 * waistW, 0.072],
      [0.094 * waistW, 0.077],
    ],
    segs,
    1.0,
    0.72
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, mat);
  tagMesh(pelvisMesh, inst.id, 'spine', 'Pélvis');
  pelvisPivot.add(pelvisMesh);

  const waistSeam = new THREE.Mesh(
    withComputedNormals(new THREE.TorusGeometry(0.097 * waistW, 0.0012, 6, segs)),
    seamMat
  );
  waistSeam.rotation.x = Math.PI / 2;
  waistSeam.scale.set(1.0, 0.72, 1);
  waistSeam.position.set(0, 0.077, 0);
  tagMesh(waistSeam, inst.id, 'spine', 'Cintura');
  pelvisPivot.add(waistSeam);

  // Spine -> Abdomen -> Ribcage (Pectoral/Scapular Planes + Clavicles) -> Neck -> Head
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, 0.077, 0);
  applyJoint(spineGroup, 'spine');
  pelvisPivot.add(spineGroup);

  const waistCoreSphere = new THREE.Mesh(
    withComputedNormals(new THREE.SphereGeometry(0.068 * waistW, 16, 10)),
    jointMat
  );
  waistCoreSphere.scale.set(1.0, 0.7, 0.72);
  tagMesh(waistCoreSphere, inst.id, 'spine', 'Abdômen / Lombar');
  spineGroup.add(waistCoreSphere);

  // Abdomen & Thoracic Ribcage
  const ribMidW = waistW * 0.45 + torsoW * 0.55;
  const chestTopW = torsoW * 0.48 + shouldersW * 0.52;
  const torsoGeo = makeSculptedLathe(
    [
      [0.094 * waistW, 0.002],
      [0.098 * waistW, 0.015],
      [0.093 * waistW, 0.065 * torsoLen],
      [0.104 * ribMidW, 0.14 * torsoLen],
      [0.121 * ribMidW, 0.22 * torsoLen],
      [0.138 * chestTopW, 0.30 * torsoLen],
      [0.145 * shouldersW, 0.348 * torsoLen],
      [0.122 * shouldersW, 0.384 * torsoLen],
      [0.08 * shouldersW, 0.412 * torsoLen],
      [0.052 * torsoW, 0.43 * torsoLen],
    ],
    segs,
    1.0,
    0.69
  );
  const chestMesh = new THREE.Mesh(torsoGeo, mat);
  tagMesh(chestMesh, inst.id, 'spine', 'Tórax');
  spineGroup.add(chestMesh);

  // Subtle anatomical pectoral planes, scapular planes & clavicles for light/shadow reading
  [-1, 1].forEach((sideSign) => {
    const pecGeo = withComputedNormals(new THREE.SphereGeometry(0.052, 12, 10));
    const pecPlane = new THREE.Mesh(pecGeo, mat);
    pecPlane.scale.set(1.15 * torsoW, 0.78 * torsoLen, 0.36);
    pecPlane.position.set(sideSign * 0.056 * torsoW, 0.285 * torsoLen, 0.078);
    pecPlane.rotation.set(-0.14, sideSign * 0.18, 0);
    tagMesh(pecPlane, inst.id, 'spine', 'Tórax (Peitoral)');
    spineGroup.add(pecPlane);

    const scapGeo = withComputedNormals(new THREE.SphereGeometry(0.048, 12, 10));
    const scapPlane = new THREE.Mesh(scapGeo, mat);
    scapPlane.scale.set(0.95 * shouldersW, 1.1 * torsoLen, 0.34);
    scapPlane.position.set(sideSign * 0.062 * shouldersW, 0.295 * torsoLen, -0.074);
    scapPlane.rotation.set(0.12, -sideSign * 0.22, 0);
    tagMesh(scapPlane, inst.id, 'spine', 'Tórax (Escápula)');
    spineGroup.add(scapPlane);

    const clavGeo = withComputedNormals(
      new THREE.CapsuleGeometry(0.0085, 0.105 * shouldersW, 4, 8)
    );
    const clavicle = new THREE.Mesh(clavGeo, mat);
    clavicle.position.set(sideSign * 0.066 * shouldersW, 0.368 * torsoLen, 0.056);
    clavicle.rotation.set(0.18, sideSign * 0.28, Math.PI / 2 - sideSign * 0.14);
    tagMesh(clavicle, inst.id, 'spine', 'Clavícula');
    spineGroup.add(clavicle);
  });

  // Cervical Neck -> Sculpted Head
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.425 * torsoLen, 0);
  applyJoint(neckGroup, 'neck');
  spineGroup.add(neckGroup);

  const neckGeo = makeSculptedLathe(
    [
      [0.058, -0.016],
      [0.047, 0.008],
      [0.041, 0.04],
      [0.039, 0.072],
      [0.042, 0.092],
    ],
    16,
    0.96,
    0.96
  );
  const neckMesh = new THREE.Mesh(neckGeo, mat);
  tagMesh(neckMesh, inst.id, 'neck', 'Pescoço');
  neckGroup.add(neckMesh);

  const neckSeam = new THREE.Mesh(
    withComputedNormals(new THREE.TorusGeometry(0.046, 0.001, 6, 16)),
    seamMat
  );
  neckSeam.rotation.x = Math.PI / 2;
  neckSeam.position.set(0, 0.008, 0);
  tagMesh(neckSeam, inst.id, 'neck', 'Base do Pescoço');
  neckGroup.add(neckSeam);

  const headX = segScales.headX;
  const headY = segScales.headY;
  const headZ = segScales.headZ;
  const lm = computeHeadFacialLandmarks(headX, headY, headZ);

  // Cranium + tapered jaw/chin
  const headGeo = makeSculptedLathe(
    [
      [0.002, -0.108],
      [0.02, -0.102],
      [0.04, -0.086],
      [0.056, -0.064],
      [0.068, -0.038],
      [0.075, -0.014],
      [0.077, 0.008],
      [0.076, 0.032],
      [0.071, 0.056],
      [0.06, 0.078],
      [0.044, 0.095],
      [0.022, 0.107],
      [0.002, 0.111],
    ],
    fineSegs,
    0.87 * headX,
    1.04 * headZ
  );
  headGeo.scale(1, headY, 1);
  const headMesh = new THREE.Mesh(headGeo, mat);
  headMesh.position.set(0, lm.headCenterY, 0.008);
  tagMesh(headMesh, inst.id, 'neck', 'Cabeça');
  neckGroup.add(headMesh);

  // Sculpted jawline & chin contour
  const jawGeo = withComputedNormals(new THREE.SphereGeometry(0.048, 16, 12));
  const jawMesh = new THREE.Mesh(jawGeo, mat);
  jawMesh.scale.set(0.84 * headX, 0.72 * headY, 0.96 * headZ);
  jawMesh.position.set(0, lm.jawCenterY - 0.012 * headY, 0.022 * headZ);
  tagMesh(jawMesh, inst.id, 'neck', 'Mandíbula');
  neckGroup.add(jawMesh);

  // Subtle brow arch (arco supraciliar)
  const browArchGeo = withComputedNormals(
    new THREE.CapsuleGeometry(0.0065 * headY, 0.044 * headX, 4, 10)
  );
  const browArch = new THREE.Mesh(browArchGeo, mat);
  browArch.position.set(0, lm.browY + 0.002 * headY, lm.noseRidgePos[2] - 0.006 * headZ);
  browArch.rotation.z = Math.PI / 2;
  browArch.scale.set(0.8, 1, 0.65);
  tagMesh(browArch, inst.id, 'neck', 'Arco Supraciliar');
  neckGroup.add(browArch);

  // Subtle nose bridge (ponte nasal)
  const noseBridge = new THREE.Mesh(
    withComputedNormals(new THREE.CapsuleGeometry(0.0072 * headX, 0.025 * headY, 4, 10)),
    mat
  );
  noseBridge.position.set(...lm.noseRidgePos);
  noseBridge.rotation.x = -0.22;
  tagMesh(noseBridge, inst.id, 'neck', 'Nariz');
  neckGroup.add(noseBridge);

  // Bas-relief expression (brows, eyes/eyelids, mouth)
  if (showFacePoints) {
    attachMannequinExpression(neckGroup, inst.expression, mat, facePointMat, lm, inst.id);
  }

  // Discreet tucked ears
  const earGeo = withComputedNormals(new THREE.SphereGeometry(0.013, 10, 10));
  const leftEar = new THREE.Mesh(earGeo, mat);
  leftEar.scale.set(0.32 * headX, 1.35 * headY, 0.72 * headZ);
  leftEar.position.set(...lm.earLeftPos);
  tagMesh(leftEar, inst.id, 'neck', 'Orelha Esquerda');
  neckGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, mat);
  rightEar.scale.set(0.32 * headX, 1.35 * headY, 0.72 * headZ);
  rightEar.position.set(...lm.earRightPos);
  tagMesh(rightEar, inst.id, 'neck', 'Orelha Direita');
  neckGroup.add(rightEar);

  // Arms & Articulated 5-Finger Hands
  const buildArm = (side: 'left' | 'right'): THREE.Group => {
    const sign = side === 'left' ? 1 : -1;
    const shoulderKey = side === 'left' ? 'leftShoulder' : 'rightShoulder';
    const elbowKey = side === 'left' ? 'leftElbow' : 'rightElbow';
    const wristKey = side === 'left' ? 'leftWrist' : 'rightWrist';
    const sideLabel = side === 'left' ? 'Esquerdo' : 'Direito';
    const fingers = side === 'left' ? inst.leftFingers : inst.rightFingers;

    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sign * 0.141 * shouldersW, 0.342 * torsoLen, 0);
    applyJoint(shoulderPivot, shoulderKey);
    spineGroup.add(shoulderPivot);

    const shoulderCap = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.037 * armsW, 16, 12)),
      mat
    );
    shoulderCap.scale.set(0.94, 1.0, 0.94);
    shoulderCap.position.set(sign * 0.005, -0.002, 0);
    tagMesh(shoulderCap, inst.id, shoulderKey, `Ombro ${sideLabel}`);
    shoulderPivot.add(shoulderCap);

    const shoulderSeam = new THREE.Mesh(
      withComputedNormals(new THREE.TorusGeometry(0.035 * armsW, 0.001, 6, 16)),
      seamMat
    );
    shoulderSeam.rotation.y = Math.PI / 2;
    shoulderSeam.rotation.z = -sign * 0.18;
    shoulderSeam.position.set(-sign * 0.001, -0.002, 0);
    tagMesh(shoulderSeam, inst.id, shoulderKey, `Ombro ${sideLabel}`);
    shoulderPivot.add(shoulderSeam);

    const upperArmGeo = makeSculptedLathe(
      [
        [0.025 * armsW, -0.295 * armsLen],
        [0.029 * armsW, -0.22 * armsLen],
        [0.036 * armsW, -0.115 * armsLen],
        [0.038 * armsW, -0.02 * armsLen],
        [0.032 * armsW, 0.002],
      ],
      16,
      0.95,
      1.0
    );
    const upperArm = new THREE.Mesh(upperArmGeo, mat);
    upperArm.position.set(sign * 0.005, 0, 0);
    tagMesh(upperArm, inst.id, shoulderKey, `Braço ${sideLabel}`);
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(sign * 0.005, -0.295 * armsLen, 0);
    applyJoint(elbowPivot, elbowKey);
    shoulderPivot.add(elbowPivot);

    const elbowSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.0255 * armsW, 14, 10)),
      mat
    );
    tagMesh(elbowSphere, inst.id, elbowKey, `Cotovelo ${sideLabel}`);
    elbowPivot.add(elbowSphere);

    const elbowSeam = new THREE.Mesh(
      withComputedNormals(new THREE.TorusGeometry(0.0255 * armsW, 0.0009, 6, 16)),
      seamMat
    );
    elbowSeam.rotation.x = Math.PI / 2;
    tagMesh(elbowSeam, inst.id, elbowKey, `Cotovelo ${sideLabel}`);
    elbowPivot.add(elbowSeam);

    const forearmGeo = makeSculptedLathe(
      [
        [0.018 * armsW, -0.265 * armsLen],
        [0.022 * armsW, -0.19 * armsLen],
        [0.029 * armsW, -0.095 * armsLen],
        [0.03 * armsW, -0.035 * armsLen],
        [0.024 * armsW, 0.0],
      ],
      16,
      0.94,
      1.02
    );
    const forearm = new THREE.Mesh(forearmGeo, mat);
    tagMesh(forearm, inst.id, elbowKey, `Antebraço ${sideLabel}`);
    elbowPivot.add(forearm);

    const wristPivot = new THREE.Group();
    wristPivot.position.set(0, -0.265 * armsLen, 0);
    applyJoint(wristPivot, wristKey);
    elbowPivot.add(wristPivot);

    const wristSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.0175 * armsW, 12, 10)),
      mat
    );
    wristSphere.scale.set(0.95, 1, 1.08);
    tagMesh(wristSphere, inst.id, wristKey, `Punho ${sideLabel}`);
    wristPivot.add(wristSphere);

    const wristSeam = new THREE.Mesh(
      withComputedNormals(new THREE.TorusGeometry(0.0185 * armsW, 0.0009, 6, 16)),
      seamMat
    );
    wristSeam.rotation.x = Math.PI / 2;
    wristSeam.scale.set(0.95, 1.08, 1);
    wristPivot.add(wristSeam);

    const palmGeo = makeSculptedLathe(
      [
        [0.006, -0.078],
        [0.029, -0.07],
        [0.032, -0.042],
        [0.026, -0.015],
        [0.018, 0.0],
      ],
      16,
      0.38,
      1.0
    );
    const palm = new THREE.Mesh(palmGeo, mat);
    tagMesh(palm, inst.id, wristKey, `Mão ${sideLabel}`);
    wristPivot.add(palm);

    const fingerSpecs: Array<{
      key: keyof MannequinFingerCurl;
      offset: [number, number, number];
      len: number;
      isThumb?: boolean;
    }> = [
      { key: 'polegar', offset: [0, -0.021, 0.028], len: 0.03, isThumb: true },
      { key: 'indicador', offset: [0, -0.073, 0.019], len: 0.043 },
      { key: 'medio', offset: [0, -0.076, 0.006], len: 0.047 },
      { key: 'anelar', offset: [0, -0.073, -0.007], len: 0.042 },
      { key: 'minimo', offset: [0, -0.067, -0.019], len: 0.033 },
    ];

    fingerSpecs.forEach((f) => {
      const rawCurl = fingers?.[f.key] ?? 15;
      const curlDeg = Math.max(0, Math.min(f.isThumb ? 95 : 105, rawCurl));
      const curlRad = (curlDeg * Math.PI) / 180;

      const basePivot = new THREE.Group();
      basePivot.position.set(f.offset[0], f.offset[1], f.offset[2]);
      if (f.isThumb) {
        basePivot.rotation.set(0.24 + curlRad * 0.42, 0, -sign * (0.28 + curlRad * 0.58));
      } else {
        basePivot.rotation.set(0, 0, -sign * curlRad * 0.88);
      }
      wristPivot.add(basePivot);

      const seg1 = new THREE.Mesh(
        withComputedNormals(new THREE.CapsuleGeometry(0.0045, f.len * 0.42, 4, 8)),
        mat
      );
      seg1.position.set(0, -f.len * 0.28, 0);
      tagMesh(seg1, inst.id, wristKey, `Dedo ${f.key} (${sideLabel})`);
      basePivot.add(seg1);

      const midPivot = new THREE.Group();
      midPivot.position.set(0, -f.len * 0.56, 0);
      midPivot.rotation.set(0, 0, -sign * curlRad * 0.92);
      basePivot.add(midPivot);

      const knuckleHint = new THREE.Mesh(
        withComputedNormals(new THREE.SphereGeometry(0.0044, 8, 8)),
        seamMat
      );
      midPivot.add(knuckleHint);

      const seg2 = new THREE.Mesh(
        withComputedNormals(new THREE.CapsuleGeometry(0.0038, f.len * 0.34, 4, 8)),
        mat
      );
      seg2.position.set(0, -f.len * 0.22, 0);
      tagMesh(seg2, inst.id, wristKey, `Dedo ${f.key} (${sideLabel})`);
      midPivot.add(seg2);
    });

    return shoulderPivot;
  };

  const leftShoulderPivot = buildArm('left');
  const rightShoulderPivot = buildArm('right');

  // Legs (Thigh, Patella/Knee, Calf, Ankle, Ground-Flush Foot)
  const buildLeg = (side: 'left' | 'right'): { hipPivot: THREE.Group; kneePivot: THREE.Group } => {
    const sign = side === 'left' ? 1 : -1;
    const hipKey = side === 'left' ? 'leftHip' : 'rightHip';
    const kneeKey = side === 'left' ? 'leftKnee' : 'rightKnee';
    const ankleKey = side === 'left' ? 'leftAnkle' : 'rightAnkle';
    const sideLabel = side === 'left' ? 'Esquerdo' : 'Direito';

    const hipPivot = new THREE.Group();
    hipPivot.position.set(sign * 0.076 * hipsW, -0.015, 0);
    applyJoint(hipPivot, hipKey);
    pelvisPivot.add(hipPivot);

    const hipSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.06 * legsW, 16, 12)),
      mat
    );
    hipSphere.scale.set(0.95, 1.05, 0.98);
    tagMesh(hipSphere, inst.id, hipKey, `Quadril ${sideLabel}`);
    hipPivot.add(hipSphere);

    const thighGeo = makeSculptedLathe(
      [
        [0.042 * legsW, -0.445 * legsLen],
        [0.048 * legsW, -0.35 * legsLen],
        [0.06 * legsW, -0.21 * legsLen],
        [0.069 * legsW, -0.08 * legsLen],
        [0.066 * legsW, -0.015 * legsLen],
        [0.056 * legsW, 0.015],
      ],
      segs,
      0.95,
      1.04
    );
    const thigh = new THREE.Mesh(thighGeo, mat);
    tagMesh(thigh, inst.id, hipKey, `Coxa ${sideLabel}`);
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.445 * legsLen, 0);
    applyJoint(kneePivot, kneeKey);
    hipPivot.add(kneePivot);

    const kneeSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.042 * legsW, 16, 12)),
      mat
    );
    kneeSphere.scale.set(0.95, 1.04, 1.02);
    tagMesh(kneeSphere, inst.id, kneeKey, `Joelho ${sideLabel}`);
    kneePivot.add(kneeSphere);

    // Subtle patella relief on front of knee
    const patella = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.019 * legsW, 10, 8)),
      mat
    );
    patella.scale.set(0.9, 1.08, 0.55);
    patella.position.set(0, 0.004, 0.036 * legsW);
    tagMesh(patella, inst.id, kneeKey, `Patela ${sideLabel}`);
    kneePivot.add(patella);

    const kneeSeam = new THREE.Mesh(
      withComputedNormals(new THREE.TorusGeometry(0.041 * legsW, 0.0009, 6, 18)),
      seamMat
    );
    kneeSeam.rotation.x = Math.PI / 2;
    kneeSeam.scale.set(0.95, 1.02, 1);
    tagMesh(kneeSeam, inst.id, kneeKey, `Joelho ${sideLabel}`);
    kneePivot.add(kneeSeam);

    // Calf + shin contour
    const shinGeo = makeSculptedLathe(
      [
        [0.027 * legsW, -0.422 * legsLen],
        [0.03 * legsW, -0.34 * legsLen],
        [0.042 * legsW, -0.22 * legsLen],
        [0.050 * legsW, -0.125 * legsLen],
        [0.045 * legsW, -0.05 * legsLen],
        [0.041 * legsW, 0.008],
      ],
      segs,
      0.92,
      1.05
    );
    const shin = new THREE.Mesh(shinGeo, mat);
    tagMesh(shin, inst.id, kneeKey, `Panturrilha / Canela ${sideLabel}`);
    kneePivot.add(shin);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.422 * legsLen, 0);
    applyJoint(anklePivot, ankleKey);
    kneePivot.add(anklePivot);

    const ankleSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.0265 * legsW, 12, 10)),
      mat
    );
    tagMesh(ankleSphere, inst.id, ankleKey, `Tornozelo ${sideLabel}`);
    anklePivot.add(ankleSphere);

    const ankleSeam = new THREE.Mesh(
      withComputedNormals(new THREE.TorusGeometry(0.0272 * legsW, 0.001, 6, 16)),
      seamMat
    );
    ankleSeam.rotation.x = Math.PI / 2;
    ankleSeam.position.set(0, 0.008, 0);
    tagMesh(ankleSeam, inst.id, ankleKey, `Tornozelo ${sideLabel}`);
    anklePivot.add(ankleSeam);

    // Sculpted ground-flush foot (soles at -0.078m in anklePivot => world y = 0.000m)
    const footGroup = new THREE.Group();

    const heel = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.03, 12, 10)),
      mat
    );
    heel.scale.set(0.9 * legsW, 0.85, 1.15);
    heel.position.set(0, -0.052, -0.012);
    tagMesh(heel, inst.id, ankleKey, `Pé ${sideLabel}`);
    footGroup.add(heel);

    const ankleBridge = new THREE.Mesh(
      withComputedNormals(new THREE.CylinderGeometry(0.024 * legsW, 0.027 * legsW, 0.052, 14)),
      mat
    );
    ankleBridge.position.set(0, -0.026, -0.002);
    tagMesh(ankleBridge, inst.id, ankleKey, `Pé ${sideLabel}`);
    footGroup.add(ankleBridge);

    const instep = new THREE.Mesh(
      withComputedNormals(new THREE.CapsuleGeometry(0.026, 0.068, 4, 10)),
      mat
    );
    instep.rotation.x = Math.PI / 2 + 0.24;
    instep.scale.set(1.0 * legsW, 1.0, 0.72);
    instep.position.set(0, -0.048, 0.042);
    tagMesh(instep, inst.id, ankleKey, `Pé ${sideLabel}`);
    footGroup.add(instep);

    const forefoot = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.033, 14, 10)),
      mat
    );
    forefoot.scale.set(1.02 * legsW, 0.42, 1.88);
    forefoot.position.set(0, -0.064, 0.088);
    tagMesh(forefoot, inst.id, ankleKey, `Pé ${sideLabel}`);
    footGroup.add(forefoot);

    anklePivot.add(footGroup);

    return { hipPivot, kneePivot };
  };

  const leftLeg = buildLeg('left');
  const rightLeg = buildLeg('right');

  // Attach anatomical study garments (no shoes, no accessories)
  const clothMeshes = attachMannequinGarments({
    inst,
    pelvisPivot,
    spineGroup,
    leftShoulderPivot,
    rightShoulderPivot,
    leftHipPivot: leftLeg.hipPivot,
    rightHipPivot: rightLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightKneePivot: rightLeg.kneePivot,
    deform,
    segScales,
  });

  root.userData.clothMeshes = clothMeshes;
  root.userData.spinePivot = spineGroup;
  root.userData.pelvisPivot = pelvisPivot;

  // Enable self-shadowing & shadow casting across all mannequin & garment meshes
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return root;
}
