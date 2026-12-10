import * as THREE from 'three';
import { USDLoader } from 'three/examples/jsm/loaders/USDLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { MannequinFingerCurl, Scene3DModelInstance } from '../types/vault';
import { MANNEQUIN_JOINT_META } from './visualLogic';

export type UsdzModelPresetId =
  | 'mannequin_female'
  | 'mannequin_classic'
  | 'mannequin_fortnite'
  | 'puppet_hand';

export interface UsdzModelPresetSpec {
  id: UsdzModelPresetId;
  label: string;
  shortLabel: string;
  description: string;
  url: string;
  targetHeight: number;
  isHandOnly: boolean;
  preserveTextures: boolean;
  rotationFix?: [number, number, number];
  jointBoneMap: Record<string, string>;
  leftFingerBones?: Record<keyof MannequinFingerCurl, string[]>;
  rightFingerBones?: Record<keyof MannequinFingerCurl, string[]>;
  meshPartJointMap?: Record<string, { jointKey: string; partName: string }>;
}

export const USDZ_MODEL_PRESETS: Record<UsdzModelPresetId, UsdzModelPresetSpec> = {
  mannequin_female: {
    id: 'mannequin_female',
    label: 'Manequim Feminino 3D',
    shortLabel: 'Feminino',
    description: 'Modelo articulado com 52 ossos e dedos posáveis',
    url: '/models/Mannequin_Female.usdz',
    targetHeight: 1.74,
    isHandOnly: false,
    preserveTextures: false,
    jointBoneMap: {
      spine: 'n9',
      neck: 'n12',
      leftShoulder: 'n15',
      leftElbow: 'n16',
      leftWrist: 'n17',
      rightShoulder: 'n34',
      rightElbow: 'n35',
      rightWrist: 'n36',
      leftHip: 'n52',
      leftKnee: 'n53',
      leftAnkle: 'n54',
      rightHip: 'n56',
      rightKnee: 'n57',
      rightAnkle: 'n58',
    },
    leftFingerBones: {
      polegar: ['n18', 'n19', 'n20'],
      indicador: ['n21', 'n22', 'n23'],
      medio: ['n24', 'n25', 'n26'],
      anelar: ['n27', 'n28', 'n29'],
      minimo: ['n30', 'n31', 'n32'],
    },
    rightFingerBones: {
      polegar: ['n37', 'n38', 'n39'],
      indicador: ['n40', 'n41', 'n42'],
      medio: ['n43', 'n44', 'n45'],
      anelar: ['n46', 'n47', 'n48'],
      minimo: ['n49', 'n50', 'n51'],
    },
  },
  mannequin_classic: {
    id: 'mannequin_classic',
    label: 'Manequim Clássico 3D',
    shortLabel: 'Clássico',
    description: 'Manequim clássico de estúdio com 17 peças esculpidas',
    url: '/models/Mannequin.usdz',
    targetHeight: 1.72,
    isHandOnly: false,
    preserveTextures: false,
    jointBoneMap: {},
    meshPartJointMap: {
      Cube__0: { jointKey: 'neck', partName: 'Cabeça' },
      Cube_001__0: { jointKey: 'neck', partName: 'Pescoço' },
      Cube_016__0: { jointKey: 'spine', partName: 'Tórax' },
      Cube_003__0: { jointKey: 'spine', partName: 'Cintura' },
      Cube_004__0: { jointKey: 'spine', partName: 'Pélvis' },
      Cube_005__0: { jointKey: 'leftShoulder', partName: 'Ombros' },
      Cube_011__0: { jointKey: 'leftElbow', partName: 'Braços' },
      Cube_012__0: { jointKey: 'leftElbow', partName: 'Cotovelos' },
      Cube_013__0: { jointKey: 'leftWrist', partName: 'Antebraços' },
      Cube_014__0: { jointKey: 'leftWrist', partName: 'Punhos' },
      Cube_017__0: { jointKey: 'leftWrist', partName: 'Mãos' },
      Cube_006__0: { jointKey: 'leftHip', partName: 'Quadril' },
      Cube_007__0: { jointKey: 'leftHip', partName: 'Coxas' },
      Cube_008__0: { jointKey: 'leftKnee', partName: 'Joelhos' },
      Cube_009__0: { jointKey: 'leftKnee', partName: 'Pernas' },
      Cube_010__0: { jointKey: 'leftAnkle', partName: 'Tornozelos' },
      Cube_015__0: { jointKey: 'leftAnkle', partName: 'Pés' },
    },
  },
  mannequin_fortnite: {
    id: 'mannequin_fortnite',
    label: 'Manequim Estilizado 3D',
    shortLabel: 'Estilizado',
    description: 'Manequim criativo estilizado com esqueleto completo',
    url: '/models/STYLE_Fortnite-creative-mannequin.usdz',
    targetHeight: 1.74,
    isHandOnly: false,
    preserveTextures: false,
    jointBoneMap: {
      spine: 'n13',
      neck: 'n73',
      leftShoulder: 'n18',
      leftElbow: 'n19',
      leftWrist: 'n20',
      rightShoulder: 'n46',
      rightElbow: 'n47',
      rightWrist: 'n48',
      leftHip: 'n76',
      leftKnee: 'n77',
      leftAnkle: 'n80',
      rightHip: 'n83',
      rightKnee: 'n84',
      rightAnkle: 'n87',
    },
    leftFingerBones: {
      polegar: ['n37', 'n38', 'n39'],
      indicador: ['n21', 'n22', 'n23'],
      medio: ['n25', 'n26', 'n27'],
      anelar: ['n33', 'n34', 'n35'],
      minimo: ['n29', 'n30', 'n31'],
    },
    rightFingerBones: {
      polegar: ['n65', 'n66', 'n67'],
      indicador: ['n49', 'n50', 'n51'],
      medio: ['n53', 'n54', 'n55'],
      anelar: ['n61', 'n62', 'n63'],
      minimo: ['n57', 'n58', 'n59'],
    },
  },
  puppet_hand: {
    id: 'puppet_hand',
    label: 'Mão de Madeira 3D',
    shortLabel: 'Mão 3D',
    description: 'Mão de marionete de madeira com textura real e 5 dedos articulados',
    url: '/models/Rigged_wooden_puppet_hand.usdz',
    targetHeight: 1.05,
    isHandOnly: true,
    preserveTextures: true,
    jointBoneMap: {
      spine: 'n11',
      rightWrist: 'n12',
      leftWrist: 'n12',
    },
    rightFingerBones: {
      polegar: ['n30', 'n31'],
      indicador: ['n18', 'n19', 'n20'],
      medio: ['n21', 'n22', 'n23'],
      anelar: ['n24', 'n25', 'n26'],
      minimo: ['n27', 'n28', 'n29'],
    },
    leftFingerBones: {
      polegar: ['n30', 'n31'],
      indicador: ['n18', 'n19', 'n20'],
      medio: ['n21', 'n22', 'n23'],
      anelar: ['n24', 'n25', 'n26'],
      minimo: ['n27', 'n28', 'n29'],
    },
  },
};

export const USDZ_PRESET_LIST: UsdzModelPresetSpec[] = [
  USDZ_MODEL_PRESETS.mannequin_female,
  USDZ_MODEL_PRESETS.mannequin_classic,
  USDZ_MODEL_PRESETS.mannequin_fortnite,
  USDZ_MODEL_PRESETS.puppet_hand,
];

const usdzTemplateCache = new Map<string, Promise<THREE.Group>>();
const _deltaQuat = new THREE.Quaternion();
const _deltaEuler = new THREE.Euler();

export function loadUsdzTemplate(url: string): Promise<THREE.Group> {
  const existing = usdzTemplateCache.get(url);
  if (existing) return existing;

  const loader = new USDLoader();
  const promise = loader
    .loadAsync(url)
    .then((group) => {
      // Cache original rest quaternions on every bone before any pose mutation
      group.traverse((obj) => {
        if ((obj as THREE.Bone).isBone) {
          obj.userData.restQuat = obj.quaternion.clone();
        }
      });
      return group;
    })
    .catch((err) => {
      usdzTemplateCache.delete(url);
      throw err;
    });

  usdzTemplateCache.set(url, promise);
  return promise;
}

export async function parseUsdzBuffer(buffer: ArrayBuffer): Promise<THREE.Group> {
  const loader = new USDLoader();
  const group = loader.parse(buffer);
  group.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      obj.userData.restQuat = obj.quaternion.clone();
    }
  });
  return group;
}

function applyBoneDelta(bone: THREE.Bone, rx: number, ry: number, rz: number) {
  const restQuat: THREE.Quaternion =
    (bone.userData.restQuat as THREE.Quaternion | undefined) || bone.quaternion.clone();
  if (!bone.userData.restQuat) {
    bone.userData.restQuat = restQuat.clone();
  }
  _deltaEuler.set(rx, ry, rz, 'XYZ');
  _deltaQuat.setFromEuler(_deltaEuler);
  bone.quaternion.copy(restQuat).multiply(_deltaQuat);
}

function applyFingerCurls(
  boneMap: Map<string, THREE.Bone>,
  fingerSpecs: Record<keyof MannequinFingerCurl, string[]> | undefined,
  curls: MannequinFingerCurl | undefined,
  curlSign: 1 | -1
) {
  if (!fingerSpecs || !curls) return;
  (Object.keys(fingerSpecs) as Array<keyof MannequinFingerCurl>).forEach((fingerKey) => {
    const deg = curls[fingerKey] ?? 0;
    const rad = ((deg - 15) * Math.PI) / 180;
    const boneNames = fingerSpecs[fingerKey];
    boneNames.forEach((bName, segIdx) => {
      const bone = boneMap.get(bName);
      if (!bone) return;
      const weight = segIdx === 0 ? 0.65 : segIdx === 1 ? 0.8 : 0.6;
      const angle = rad * weight * curlSign;
      applyBoneDelta(bone, 0, 0, angle);
    });
  });
}

export function buildUsdzMannequinObject(
  template: THREE.Group,
  inst: Scene3DModelInstance,
  presetId: UsdzModelPresetId,
  showJointHandles = true
): THREE.Group {
  const spec = USDZ_MODEL_PRESETS[presetId];
  const clone = SkeletonUtils.clone(template) as THREE.Group;

  // Ensure rest quaternions exist on cloned bones & index bones by name
  const boneMap = new Map<string, THREE.Bone>();
  clone.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      obj.userData.restQuat = obj.quaternion.clone();
      boneMap.set(obj.name, obj as THREE.Bone);
    }
  });

  // Compute unposed bounding box first so normalization stays stable across poses
  clone.updateMatrixWorld(true);
  const rawBox = new THREE.Box3();
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (!m.geometry || !m.geometry.attributes?.position || m.geometry.attributes.position.count === 0) {
        return;
      }
      const mb = new THREE.Box3().setFromObject(m);
      if (!mb.isEmpty()) rawBox.union(mb);
    }
  });

  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);
  const refDim = spec.isHandOnly
    ? Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001)
    : Math.max(rawSize.y, 0.001);
  const normScale = spec.targetHeight / refDim;

  // Apply mass proportions gently on root wrapper
  const mass = inst.mass || { torso: 1, shoulders: 1, arms: 1, legs: 1, hips: 1, head: 1 };
  const widthFactor = spec.isHandOnly ? 1 : (mass.shoulders * 0.45 + mass.torso * 0.35 + mass.hips * 0.2);
  const depthFactor = spec.isHandOnly ? 1 : (mass.torso * 0.6 + mass.hips * 0.4);

  const root = new THREE.Group();
  const innerWrap = new THREE.Group();
  innerWrap.scale.set(normScale * widthFactor, normScale, normScale * depthFactor);
  innerWrap.position.set(
    -rawCenter.x * normScale * widthFactor,
    -rawBox.min.y * normScale,
    -rawCenter.z * normScale * depthFactor
  );
  if (spec.rotationFix) {
    innerWrap.rotation.set(...spec.rotationFix);
  }
  innerWrap.add(clone);
  root.add(innerWrap);

  // Apply joint poses on real rigged skeleton bones
  const joints = inst.joints || {};
  for (const [jointKey, boneName] of Object.entries(spec.jointBoneMap)) {
    const bone = boneMap.get(boneName);
    const rot = joints[jointKey];
    if (bone && rot && (rot[0] !== 0 || rot[1] !== 0 || rot[2] !== 0)) {
      applyBoneDelta(bone, rot[0], rot[1], rot[2]);
    }
  }

  // Apply articulated 5-finger curls on rigged hands
  applyFingerCurls(boneMap, spec.leftFingerBones, inst.leftFingers, 1);
  applyFingerCurls(boneMap, spec.rightFingerBones, inst.rightFingers, -1);

  // Refine PBR materials for crisp studio sculptor shading & preserve wood textures on puppet hand
  const tintColor = new THREE.Color(inst.color || '#DFCFC0');
  const handleMat = new THREE.MeshPhysicalMaterial({
    color: '#3B82F6',
    emissive: '#1D4ED8',
    emissiveIntensity: 0.22,
    roughness: 0.25,
    metalness: 0.65,
    transparent: true,
    opacity: showJointHandles ? 0.55 : 0.0,
    depthWrite: false,
  });

  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const partTag = spec.meshPartJointMap?.[mesh.name];
      mesh.userData = {
        ...mesh.userData,
        isMannequinPart: true,
        modelId: inst.id,
        jointKey: partTag?.jointKey || (spec.isHandOnly ? 'rightWrist' : 'spine'),
        partName: partTag?.partName || spec.label,
      };

      const refineMat = (m: THREE.Material): THREE.Material => {
        const std = m.clone() as THREE.MeshPhysicalMaterial;
        if (spec.preserveTextures && std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.roughness = Math.min(0.68, std.roughness ?? 0.65);
          std.metalness = 0.04;
          std.needsUpdate = true;
          return std;
        }
        // Studio matte-satin clay finish for untextured sculptor mannequins (fixes black metallic Fortnite mesh!)
        return new THREE.MeshPhysicalMaterial({
          color: tintColor,
          roughness: presetId === 'mannequin_fortnite' ? 0.42 : 0.48,
          metalness: presetId === 'mannequin_fortnite' ? 0.12 : 0.05,
          sheen: 0.28,
          sheenRoughness: 0.65,
          sheenColor: new THREE.Color('#FFF5EB'),
          clearcoat: 0.14,
          clearcoatRoughness: 0.38,
        });
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(refineMat);
      } else if (mesh.material) {
        mesh.material = refineMat(mesh.material);
      }
    }
  });

  // Attach interactive direct-pose raycast joint handles sized accurately in world meters
  root.updateMatrixWorld(true);
  const boneWorldScale = new THREE.Vector3();
  const desiredWorldRadius = spec.isHandOnly ? 0.022 : 0.03;
  const seenBones = new Set<string>();
  for (const [jointKey, boneName] of Object.entries(spec.jointBoneMap)) {
    if (seenBones.has(boneName)) continue;
    seenBones.add(boneName);
    const bone = boneMap.get(boneName);
    if (!bone) continue;
    bone.getWorldScale(boneWorldScale);
    const avgScale = Math.max(
      0.0001,
      (Math.abs(boneWorldScale.x) + Math.abs(boneWorldScale.y) + Math.abs(boneWorldScale.z)) / 3
    );
    const handleRadius = desiredWorldRadius / avgScale;
    const handle = new THREE.Mesh(new THREE.SphereGeometry(handleRadius, 12, 10), handleMat);
    handle.userData = {
      isMannequinPart: true,
      modelId: inst.id,
      jointKey,
      partName: MANNEQUIN_JOINT_META[jointKey]?.label || jointKey,
    };
    bone.add(handle);
  }

  return root;
}
