import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  Activity,
  Bookmark,
  Box,
  Camera,
  Crosshair,
  Download,
  FlipHorizontal2,
  Hand,
  Image as ImageIcon,
  Move,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import type {
  MannequinFingerCurl,
  Scene3DData,
  Scene3DModelInstance,
} from '../../types/vault';
import {
  clampMannequinJoint,
  cloneScene3D,
  createMannequinInstance,
  HAND_FINGER_PRESETS,
  MANNEQUIN_BODY_PRESETS,
  MANNEQUIN_JOINT_META,
} from '../../utils/visualLogic';
import { getBlob, saveBlob } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';

interface Visual3DViewProps {
  sceneData: Scene3DData;
  onUpdateScene: (next: Scene3DData) => void;
  onSaveToGallery: (payload: {
    name: string;
    blob: Blob;
    mimeType: string;
    width: number;
    height: number;
    scene3dData: Scene3DData;
  }) => Promise<void>;
  onNotify: (msg: string) => void;
}

type InspectorTab = 'pose' | 'maos' | 'massa' | 'objetos' | 'luz';
type MannequinStyle = 'realista' | 'anime' | 'animal' | 'geometrico';
type MocapPreset = 'none' | 'idle' | 'walk' | 'run' | 'jump' | 'combat';
type TechnicalExportKind = 'png' | 'openpose' | 'depth' | 'normal' | 'canny';

interface SavedCameraSlot {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

const CAMERA_PRESETS: Array<{
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}> = [
  { id: 'americano', label: 'Plano Americano', position: [0.35, 1.24, 2.75], target: [0, 1.12, 0], fov: 38 },
  { id: 'closeup', label: 'Close-up', position: [0.16, 1.62, 1.12], target: [0, 1.56, 0], fov: 32 },
  { id: 'contraplongee', label: 'Contra-plongée', position: [0.82, 0.44, 2.55], target: [0, 1.28, 0], fov: 54 },
  { id: 'frontal', label: 'Frontal', position: [0, 1.08, 3.35], target: [0, 1.0, 0], fov: 36 },
  { id: 'perfil34', label: 'Perfil 3/4', position: [2.15, 1.62, 2.45], target: [0, 1.05, 0], fov: 42 },
];

/** Convert Kelvin color temperature (2700K–9500K) to sRGB hex string */
function kelvinToHex(kelvin: number): string {
  const temp = Math.max(2700, Math.min(9500, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${ch(r)}${ch(g)}${ch(b)}`;
}

/** Ensure procedural geometries always have valid smooth vertex normals */
function withComputedNormals<T extends THREE.BufferGeometry>(geo: T): T {
  geo.computeVertexNormals();
  return geo;
}

/** Build 3-axis color-coded X/Y/Z interactive rotation gizmo rings centered on active joint */
function createJointGizmo(): THREE.Group {
  const group = new THREE.Group();
  group.visible = false;
  group.renderOrder = 999;

  const makeRing = (axis: 'x' | 'y' | 'z', color: string, rot: [number, number, number]) => {
    const geo = withComputedNormals(new THREE.TorusGeometry(0.155, 0.009, 8, 24));
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.set(rot[0], rot[1], rot[2]);
    ring.renderOrder = 1000;
    ring.userData = { isGizmoRing: true, gizmoAxis: axis };
    return ring;
  };

  // X (Red) -> YZ plane, Y (Green) -> XZ plane, Z (Blue) -> XY plane
  group.add(makeRing('x', '#EF4444', [0, Math.PI / 2, 0]));
  group.add(makeRing('y', '#22C55E', [Math.PI / 2, 0, 0]));
  group.add(makeRing('z', '#3B82F6', [0, 0, 0]));

  const centerDot = new THREE.Mesh(
    withComputedNormals(new THREE.SphereGeometry(0.022, 12, 10)),
    new THREE.MeshBasicMaterial({
      color: '#FBBF24',
      transparent: true,
      opacity: 0.95,
      depthTest: false,
      depthWrite: false,
    })
  );
  centerDot.renderOrder = 1001;
  group.add(centerDot);

  return group;
}

/** Recursively dispose geometries, materials, and non-shared textures on a Three.js Object3D */
function disposeThreeObject(root: THREE.Object3D, protectedTextures?: Set<THREE.Texture>) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (mat) {
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        const maps = [
          std.map,
          std.bumpMap,
          std.normalMap,
          std.roughnessMap,
          std.metalnessMap,
          std.alphaMap,
          std.emissiveMap,
        ];
        for (const tex of maps) {
          if (tex && !protectedTextures?.has(tex)) {
            tex.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}

function computeMocapJoints(
  preset: MocapPreset,
  phasePct: number
): Record<string, [number, number, number]> {
  const t = (phasePct / 100) * Math.PI * 2;
  const s = Math.sin(t);
  const c = Math.cos(t);
  const base = structuredClone(MANNEQUIN_BODY_PRESETS.neutro);
  if (preset === 'idle') {
    base.spine = [0.05 * s, 0.08 * c, 0];
    base.neck = [-0.04 * s, 0.1 * s, 0];
    base.leftShoulder = [0.1 * s, 0, 0.18 + 0.04 * c];
    base.rightShoulder = [-0.1 * s, 0, -0.18 - 0.04 * c];
  } else if (preset === 'walk') {
    base.spine = [0.08, 0.12 * s, 0];
    base.leftHip = [0.55 * s, 0, 0];
    base.rightHip = [-0.55 * s, 0, 0];
    base.leftKnee = [Math.max(0, -0.75 * c), 0, 0];
    base.rightKnee = [Math.max(0, 0.75 * c), 0, 0];
    base.leftShoulder = [-0.45 * s, 0, 0.12];
    base.rightShoulder = [0.45 * s, 0, -0.12];
    base.leftElbow = [-0.45 - Math.max(0, -0.35 * s), 0, 0];
    base.rightElbow = [-0.45 - Math.max(0, 0.35 * s), 0, 0];
  } else if (preset === 'run') {
    base.spine = [0.28, 0.2 * s, 0];
    base.leftHip = [0.95 * s, 0, 0];
    base.rightHip = [-0.95 * s, 0, 0];
    base.leftKnee = [Math.max(0.15, -1.25 * c), 0, 0];
    base.rightKnee = [Math.max(0.15, 1.25 * c), 0, 0];
    base.leftShoulder = [-0.85 * s, 0, 0.15];
    base.rightShoulder = [0.85 * s, 0, -0.15];
    base.leftElbow = [-1.25, 0, 0];
    base.rightElbow = [-1.25, 0, 0];
  } else if (preset === 'jump') {
    const air = Math.max(0, Math.sin((phasePct / 100) * Math.PI));
    base.spine = [0.18 * (1 - air) - 0.1 * air, 0, 0];
    base.leftHip = [-0.65 * air - 0.35 * (1 - air), 0, 0.12];
    base.rightHip = [-0.55 * air - 0.35 * (1 - air), 0, -0.12];
    base.leftKnee = [1.1 * air + 0.65 * (1 - air), 0, 0];
    base.rightKnee = [0.95 * air + 0.65 * (1 - air), 0, 0];
    base.leftShoulder = [-1.6 * air + 0.3 * (1 - air), 0, 0.35];
    base.rightShoulder = [-1.6 * air + 0.3 * (1 - air), 0, -0.35];
  } else if (preset === 'combat') {
    base.spine = [0.18, -0.45 + 0.35 * s, 0];
    base.neck = [0, 0.35 - 0.2 * s, 0];
    base.leftShoulder = [-0.95 - 0.5 * Math.max(0, s), 0.2, 0.3];
    base.leftElbow = [-1.2 + 0.7 * Math.max(0, s), 0, 0];
    base.rightShoulder = [-0.75, -0.25, -0.35];
    base.rightElbow = [-1.35, 0, 0];
    base.leftHip = [-0.35, 0, 0.18];
    base.rightHip = [0.35, 0, -0.18];
    base.leftKnee = [0.45, 0, 0];
    base.rightKnee = [0.35, 0, 0];
  }
  return base;
}

const FINGER_NAMES: Array<{ key: keyof MannequinFingerCurl; label: string }> = [
  { key: 'polegar', label: 'Polegar' },
  { key: 'indicador', label: 'Indicador' },
  { key: 'medio', label: 'Médio' },
  { key: 'anelar', label: 'Anelar' },
  { key: 'minimo', label: 'Mínimo' },
];

const JOINT_GROUPS: Array<{ key: string; label: string }> = [
  { key: 'neck', label: 'Pescoço' },
  { key: 'spine', label: 'Tronco / Coluna' },
  { key: 'leftShoulder', label: 'Ombro Esq.' },
  { key: 'leftElbow', label: 'Cotovelo Esq.' },
  { key: 'leftWrist', label: 'Pulso Esq.' },
  { key: 'rightShoulder', label: 'Ombro Dir.' },
  { key: 'rightElbow', label: 'Cotovelo Dir.' },
  { key: 'rightWrist', label: 'Pulso Dir.' },
  { key: 'leftHip', label: 'Quadril Esq.' },
  { key: 'leftKnee', label: 'Joelho Esq.' },
  { key: 'leftAnkle', label: 'Tornozelo Esq.' },
  { key: 'rightHip', label: 'Quadril Dir.' },
  { key: 'rightKnee', label: 'Joelho Dir.' },
  { key: 'rightAnkle', label: 'Tornozelo Dir.' },
];

function tagMesh(mesh: THREE.Object3D, modelId: string, jointKey: string, partName: string): THREE.Object3D {
  mesh.userData = {
    isMannequinPart: true,
    modelId,
    jointKey,
    partName,
  };
  return mesh;
}

// Cached procedural micro-grain bump map & soft radial contact shadow texture (zero external files)
let cachedClayBumpTexture: THREE.CanvasTexture | null = null;
function getClayBumpTexture(): THREE.CanvasTexture {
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
      const v = 120 + (seed % 18);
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

let cachedContactShadowTexture: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTexture) return cachedContactShadowTexture;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    g.addColorStop(0.38, 'rgba(0, 0, 0, 0.36)');
    g.addColorStop(0.72, 'rgba(0, 0, 0, 0.10)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  cachedContactShadowTexture = tex;
  return tex;
}

function makeSculptedLathe(
  profile: Array<[number, number]>,
  segments: number
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

function disposeSharedTextures() {
  if (cachedClayBumpTexture) {
    cachedClayBumpTexture.dispose();
    cachedClayBumpTexture = null;
  }
  if (cachedContactShadowTexture) {
    cachedContactShadowTexture.dispose();
    cachedContactShadowTexture = null;
  }
}

function buildMannequinObject(
  inst: Scene3DModelInstance,
  style: MannequinStyle = 'realista'
): THREE.Group {
  const root = new THREE.Group();
  root.userData = { modelId: inst.id };
  const baseMass = inst.mass || { torso: 1, shoulders: 1, arms: 1, legs: 1, hips: 1, head: 1 };
  const mass =
    style === 'anime'
      ? {
          torso: baseMass.torso * 0.84,
          shoulders: baseMass.shoulders * 0.88,
          arms: baseMass.arms * 0.82,
          legs: baseMass.legs * 0.92,
          hips: baseMass.hips * 0.92,
          head: baseMass.head * 1.24,
        }
      : style === 'animal'
      ? {
          torso: baseMass.torso * 1.15,
          shoulders: baseMass.shoulders * 1.05,
          arms: baseMass.arms * 0.86,
          legs: baseMass.legs * 1.14,
          hips: baseMass.hips * 1.05,
          head: baseMass.head * 1.08,
        }
      : baseMass;
  const joints = inst.joints || MANNEQUIN_BODY_PRESETS.neutro;
  const segs = style === 'geometrico' ? 8 : 14;
  const clayBump = getClayBumpTexture();

  // Studio sculptor clay / satin ceramic physical material
  const mat = new THREE.MeshPhysicalMaterial({
    color: inst.color || '#DFCFC0',
    roughness: style === 'geometrico' ? 0.28 : 0.5,
    metalness: style === 'geometrico' ? 0.3 : 0.04,
    sheen: style === 'geometrico' ? 0.0 : 0.35,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#FFF5EB'),
    clearcoat: style === 'geometrico' ? 0.35 : 0.1,
    clearcoatRoughness: 0.42,
    bumpMap: style === 'geometrico' ? null : clayBump,
    bumpScale: 0.0022,
    flatShading: style === 'geometrico',
  });

  // Machined anodized cobalt-titanium ball joints
  const jointMat = new THREE.MeshPhysicalMaterial({
    color: '#3B82F6',
    roughness: 0.22,
    metalness: 0.82,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
    emissive: '#1D4ED8',
    emissiveIntensity: 0.1,
  });

  // Satin graphite anatomical planes (clavicles, sternum, facial guide, joint collars)
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: '#334155',
    roughness: 0.34,
    metalness: 0.52,
    clearcoat: 0.22,
  });

  const applyJoint = (obj: THREE.Object3D, key: string) => {
    const rot = joints[key] || [0, 0, 0];
    obj.rotation.set(rot[0], rot[1], rot[2]);
    obj.userData = { isJointPivot: true, modelId: inst.id, jointKey: key };
  };

  // Pelvis anchor at hip height (0.95m)
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 0.95, 0);
  root.add(pelvisPivot);

  // Sculpted iliac pelvis bowl
  const pelvisGeo = makeSculptedLathe(
    [
      [0.01, -0.09],
      [0.075 * mass.hips, -0.075],
      [0.135 * mass.hips, -0.02],
      [0.148 * mass.hips, 0.045],
      [0.122 * mass.torso, 0.09],
      [0.01, 0.095],
    ],
    segs
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, mat);
  pelvisMesh.scale.set(1.06, 1, 0.78);
  tagMesh(pelvisMesh, inst.id, 'spine', 'Base / Pélvis');
  pelvisPivot.add(pelvisMesh);

  // Pelvis belt seam accent
  const beltRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.128 * mass.hips, 0.007, 10, segs),
    accentMat
  );
  beltRing.rotation.x = Math.PI / 2;
  beltRing.scale.set(1.06, 0.78, 1);
  beltRing.position.set(0, 0.068, 0);
  tagMesh(beltRing, inst.id, 'spine', 'Linha da Cintura');
  pelvisPivot.add(beltRing);

  // Spine -> Sculpted Ribcage -> Clavicles -> Neck -> Loomis Head
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, 0.085, 0);
  applyJoint(spineGroup, 'spine');
  pelvisPivot.add(spineGroup);

  const waistSphere = new THREE.Mesh(
    withComputedNormals(new THREE.SphereGeometry(0.082 * mass.torso, 14, 12)),
    jointMat
  );
  waistSphere.scale.set(1.05, 0.85, 0.86);
  tagMesh(waistSphere, inst.id, 'spine', 'Coluna / Cintura');
  spineGroup.add(waistSphere);

  // Sculpted ribcage & torso profile
  const torsoGeo = makeSculptedLathe(
    [
      [0.01, 0.02],
      [0.112 * mass.torso, 0.04],
      [0.122 * mass.torso, 0.11],
      [0.158 * mass.torso, 0.21],
      [0.194 * mass.shoulders, 0.32],
      [0.172 * mass.shoulders, 0.4],
      [0.088 * mass.torso, 0.44],
      [0.01, 0.445],
    ],
    segs
  );
  const chestMesh = new THREE.Mesh(torsoGeo, mat);
  chestMesh.scale.set(1.06, 1, 0.74);
  tagMesh(chestMesh, inst.id, 'spine', 'Tórax / Tronco');
  spineGroup.add(chestMesh);

  // Sculpted pectoral plates (left & right contoured volume)
  [-1, 1].forEach((side) => {
    const pec = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.082 * mass.shoulders, 14, 12)),
      mat
    );
    pec.scale.set(1.06, 0.72, 0.48);
    pec.position.set(side * 0.078 * mass.shoulders, 0.305, 0.088 * mass.torso);
    tagMesh(pec, inst.id, 'spine', 'Peitoral');
    spineGroup.add(pec);
  });

  // Sternum & clavicle orientation markers (clean sculptor reference lines)
  const sternum = new THREE.Mesh(
    withComputedNormals(new THREE.CapsuleGeometry(0.008, 0.2, 4, 12)),
    accentMat
  );
  sternum.position.set(0, 0.27, 0.128 * mass.torso);
  tagMesh(sternum, inst.id, 'spine', 'Eixo Esterno');
  spineGroup.add(sternum);

  [-1, 1].forEach((side) => {
    const clavicle = new THREE.Mesh(
      withComputedNormals(new THREE.CapsuleGeometry(0.011, 0.145 * mass.shoulders, 4, 12)),
      accentMat
    );
    clavicle.position.set(side * 0.095 * mass.shoulders, 0.405, 0.055 * mass.torso);
    clavicle.rotation.set(0.12, side * -0.22, Math.PI / 2 - side * 0.12);
    tagMesh(clavicle, inst.id, 'spine', 'Clavícula');
    spineGroup.add(clavicle);
  });

  // Neck & Loomis Anatomical Head
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.445, 0);
  applyJoint(neckGroup, 'neck');
  spineGroup.add(neckGroup);

  const neckGeo = makeSculptedLathe(
    [
      [0.062, -0.01],
      [0.052, 0.03],
      [0.046, 0.08],
      [0.049, 0.115],
    ],
    segs
  );
  const neckMesh = new THREE.Mesh(neckGeo, mat);
  tagMesh(neckMesh, inst.id, 'neck', 'Pescoço');
  neckGroup.add(neckMesh);

  const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.006, 8, segs), jointMat);
  neckCollar.rotation.x = Math.PI / 2;
  neckCollar.position.set(0, 0.015, 0);
  tagMesh(neckCollar, inst.id, 'neck', 'Base do Pescoço');
  neckGroup.add(neckCollar);

  // Sculpted Loomis Cranium + Jawline
  const headGeo = makeSculptedLathe(
    [
      [0.005, -0.118 * mass.head],
      [0.044 * mass.head, -0.105 * mass.head],
      [0.072 * mass.head, -0.062 * mass.head],
      [0.094 * mass.head, -0.01 * mass.head],
      [0.104 * mass.head, 0.045 * mass.head],
      [0.095 * mass.head, 0.095 * mass.head],
      [0.062 * mass.head, 0.128 * mass.head],
      [0.005, 0.14 * mass.head],
    ],
    segs
  );
  const headMesh = new THREE.Mesh(headGeo, mat);
  headMesh.scale.set(0.92, 1.0, 1.06);
  headMesh.position.set(0, 0.215, 0.008);
  tagMesh(headMesh, inst.id, 'neck', 'Cabeça');
  neckGroup.add(headMesh);

  // Loomis brow line + vertical centerline + subtle nose wedge + ear discs
  const browBar = new THREE.Mesh(
    new THREE.TorusGeometry(0.095 * mass.head, 0.0045 * mass.head, 8, 20, Math.PI * 0.72),
    jointMat
  );
  browBar.position.set(0, 0.23, 0.015);
  browBar.rotation.set(Math.PI / 2, 0, Math.PI * 0.14);
  tagMesh(browBar, inst.id, 'neck', 'Linha dos Olhos / Face');
  neckGroup.add(browBar);

  const faceAxis = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0036 * mass.head, 0.145 * mass.head, 4, 8),
    jointMat
  );
  faceAxis.position.set(0, 0.215, 0.104 * mass.head);
  tagMesh(faceAxis, inst.id, 'neck', 'Eixo Facial Central');
  neckGroup.add(faceAxis);

  const noseRidge = new THREE.Mesh(
    new THREE.ConeGeometry(0.016 * mass.head, 0.052 * mass.head, 4),
    accentMat
  );
  noseRidge.position.set(0, 0.205, 0.112 * mass.head);
  noseRidge.rotation.set(0.28, Math.PI / 4, 0);
  tagMesh(noseRidge, inst.id, 'neck', 'Nariz / Direção Facial');
  neckGroup.add(noseRidge);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022 * mass.head, 0.018 * mass.head, 0.012 * mass.head, 12),
      accentMat
    );
    ear.rotation.z = Math.PI / 2;
    ear.position.set(side * 0.092 * mass.head, 0.215, -0.004);
    tagMesh(ear, inst.id, 'neck', 'Orelha / Plano Lateral');
    neckGroup.add(ear);
  });

  // Animal style ears & snout/tail cues
  if (style === 'animal') {
    const earGeo = new THREE.ConeGeometry(0.04 * mass.head, 0.115 * mass.head, 10);
    const leftEar = new THREE.Mesh(earGeo, mat);
    leftEar.position.set(0.068 * mass.head, 0.345 * mass.head, 0);
    leftEar.rotation.z = -0.24;
    const rightEar = new THREE.Mesh(earGeo, mat);
    rightEar.position.set(-0.068 * mass.head, 0.345 * mass.head, 0);
    rightEar.rotation.z = 0.24;
    const snout = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.032 * mass.head, 0.05 * mass.head, 6, 12),
      mat
    );
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.185 * mass.head, 0.12 * mass.head);
    neckGroup.add(leftEar, rightEar, snout);
    const tail = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.022, 0.38, 6, 12),
      mat
    );
    tail.position.set(0, -0.05, -0.22);
    tail.rotation.x = 1.08;
    pelvisPivot.add(tail);
  }

  // Build Arms with Sculpted Deltoid/Bicep/Forearm + Detailed 5-Finger Articulated Hands
  const buildArm = (side: 'left' | 'right') => {
    const sign = side === 'left' ? 1 : -1;
    const shoulderKey = side === 'left' ? 'leftShoulder' : 'rightShoulder';
    const elbowKey = side === 'left' ? 'leftElbow' : 'rightElbow';
    const wristKey = side === 'left' ? 'leftWrist' : 'rightWrist';
    const sideLabel = side === 'left' ? 'Esquerdo' : 'Direito';
    const fingers = side === 'left' ? inst.leftFingers : inst.rightFingers;

    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sign * 0.196 * mass.shoulders, 0.372, 0);
    applyJoint(shoulderPivot, shoulderKey);
    spineGroup.add(shoulderPivot);

    const shoulderSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.052 * mass.arms, 14, 12)),
      jointMat
    );
    tagMesh(shoulderSphere, inst.id, shoulderKey, `Ombro ${sideLabel}`);
    shoulderPivot.add(shoulderSphere);

    // Sculpted deltoid + bicep/tricep profile
    const upperArmGeo = makeSculptedLathe(
      [
        [0.035 * mass.arms, -0.27],
        [0.04 * mass.arms, -0.2],
        [0.05 * mass.arms, -0.11],
        [0.058 * mass.arms, -0.04],
        [0.044 * mass.arms, 0.0],
      ],
      segs
    );
    const upperArm = new THREE.Mesh(upperArmGeo, mat);
    tagMesh(upperArm, inst.id, shoulderKey, `Braço ${sideLabel}`);
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.28, 0);
    applyJoint(elbowPivot, elbowKey);
    shoulderPivot.add(elbowPivot);

    const elbowSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.043 * mass.arms, 14, 12)),
      jointMat
    );
    tagMesh(elbowSphere, inst.id, elbowKey, `Cotovelo ${sideLabel}`);
    elbowPivot.add(elbowSphere);

    // Sculpted forearm taper (brachioradialis -> slender wrist)
    const forearmGeo = makeSculptedLathe(
      [
        [0.028 * mass.arms, -0.25],
        [0.033 * mass.arms, -0.17],
        [0.044 * mass.arms, -0.07],
        [0.039 * mass.arms, -0.01],
      ],
      segs
    );
    const forearm = new THREE.Mesh(forearmGeo, mat);
    tagMesh(forearm, inst.id, elbowKey, `Antebraço ${sideLabel}`);
    elbowPivot.add(forearm);

    const wristPivot = new THREE.Group();
    wristPivot.position.set(0, -0.26, 0);
    applyJoint(wristPivot, wristKey);
    elbowPivot.add(wristPivot);

    const wristSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.029 * mass.arms, 12, 10)),
      jointMat
    );
    tagMesh(wristSphere, inst.id, wristKey, `Punho ${sideLabel}`);
    wristPivot.add(wristSphere);

    // Contoured Palm
    const palm = new THREE.Mesh(withComputedNormals(new THREE.SphereGeometry(0.04, 12, 10)), mat);
    palm.scale.set(0.36, 1.05, 0.92);
    palm.position.set(0, -0.042, 0);
    tagMesh(palm, inst.id, wristKey, `Mão ${sideLabel}`);
    wristPivot.add(palm);

    // 5 articulated fingers (proximal + distal phalanx curl)
    const fingerSpecs: Array<{
      key: keyof MannequinFingerCurl;
      offset: [number, number, number];
      len: number;
      isThumb?: boolean;
    }> = [
      { key: 'polegar', offset: [0, -0.022, 0.036], len: 0.032, isThumb: true },
      { key: 'indicador', offset: [0, -0.078, 0.023], len: 0.044 },
      { key: 'medio', offset: [0, -0.082, 0.008], len: 0.049 },
      { key: 'anelar', offset: [0, -0.078, -0.009], len: 0.044 },
      { key: 'minimo', offset: [0, -0.074, -0.024], len: 0.035 },
    ];

    fingerSpecs.forEach((f) => {
      const curlDeg = fingers?.[f.key] ?? 15;
      const curlRad = (curlDeg * Math.PI) / 180;

      const basePivot = new THREE.Group();
      basePivot.position.set(f.offset[0], f.offset[1], f.offset[2]);
      if (f.isThumb) {
        basePivot.rotation.set(0.35, 0, -sign * (0.3 + curlRad * 0.65));
      } else {
        basePivot.rotation.set(0, 0, -sign * curlRad * 0.9);
      }
      wristPivot.add(basePivot);

      const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, f.len * 0.42, 4, 8), mat);
      seg1.position.set(0, -f.len * 0.28, 0);
      tagMesh(seg1, inst.id, wristKey, `Dedo ${f.key} (${sideLabel})`);
      basePivot.add(seg1);

      const midPivot = new THREE.Group();
      midPivot.position.set(0, -f.len * 0.56, 0);
      midPivot.rotation.set(0, 0, -sign * curlRad * 0.95);
      basePivot.add(midPivot);

      const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, f.len * 0.34, 4, 8), mat);
      seg2.position.set(0, -f.len * 0.22, 0);
      tagMesh(seg2, inst.id, wristKey, `Dedo ${f.key} (${sideLabel})`);
      midPivot.add(seg2);
    });
  };

  buildArm('left');
  buildArm('right');

  // Build Sculpted Legs (Thigh quadriceps, Knee patella, Calf gastrocnemius, Contoured Foot)
  const buildLeg = (side: 'left' | 'right') => {
    const sign = side === 'left' ? 1 : -1;
    const hipKey = side === 'left' ? 'leftHip' : 'rightHip';
    const kneeKey = side === 'left' ? 'leftKnee' : 'rightKnee';
    const ankleKey = side === 'left' ? 'leftAnkle' : 'rightAnkle';
    const sideLabel = side === 'left' ? 'Esquerdo' : 'Direito';

    const hipPivot = new THREE.Group();
    hipPivot.position.set(sign * 0.102 * mass.hips, -0.052, 0);
    applyJoint(hipPivot, hipKey);
    pelvisPivot.add(hipPivot);

    const hipSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.068 * mass.legs, 14, 12)),
      jointMat
    );
    tagMesh(hipSphere, inst.id, hipKey, `Quadril ${sideLabel}`);
    hipPivot.add(hipSphere);

    const thighGeo = makeSculptedLathe(
      [
        [0.05 * mass.legs, -0.4],
        [0.059 * mass.legs, -0.29],
        [0.075 * mass.legs, -0.14],
        [0.074 * mass.legs, -0.03],
        [0.056 * mass.legs, 0.0],
      ],
      segs
    );
    const thigh = new THREE.Mesh(thighGeo, mat);
    thigh.scale.set(0.96, 1, 1.06);
    tagMesh(thigh, inst.id, hipKey, `Coxa ${sideLabel}`);
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.42, 0);
    applyJoint(kneePivot, kneeKey);
    hipPivot.add(kneePivot);

    const kneeSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.052 * mass.legs, 14, 12)),
      jointMat
    );
    tagMesh(kneeSphere, inst.id, kneeKey, `Joelho ${sideLabel}`);
    kneePivot.add(kneeSphere);

    // Patella kneecap marker
    const patella = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.026 * mass.legs, 12, 10)),
      accentMat
    );
    patella.scale.set(0.95, 1.1, 0.55);
    patella.position.set(0, 0.005, 0.048 * mass.legs);
    tagMesh(patella, inst.id, kneeKey, `Patela ${sideLabel}`);
    kneePivot.add(patella);

    // Sculpted calf muscle (gastrocnemius swell -> tapered Achilles ankle)
    const shinGeo = makeSculptedLathe(
      [
        [0.034 * mass.legs, -0.4],
        [0.04 * mass.legs, -0.31],
        [0.058 * mass.legs, -0.15],
        [0.053 * mass.legs, -0.05],
        [0.046 * mass.legs, 0.0],
      ],
      segs
    );
    const shin = new THREE.Mesh(shinGeo, mat);
    shin.scale.set(0.94, 1, 1.06);
    tagMesh(shin, inst.id, kneeKey, `Canela ${sideLabel}`);
    kneePivot.add(shin);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.41, 0);
    applyJoint(anklePivot, ankleKey);
    kneePivot.add(anklePivot);

    const ankleSphere = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.036 * mass.legs, 12, 10)),
      jointMat
    );
    tagMesh(ankleSphere, inst.id, ankleKey, `Tornozelo ${sideLabel}`);
    anklePivot.add(ankleSphere);

    // Contoured Anatomical Foot (heel + sloped bridge + toe wedge resting cleanly on y=0)
    const footGroup = new THREE.Group();
    const heel = new THREE.Mesh(
      withComputedNormals(new THREE.SphereGeometry(0.04 * mass.legs, 12, 10)),
      mat
    );
    heel.scale.set(0.96, 0.72, 1.15);
    heel.position.set(0, -0.032, -0.015);
    const forefoot = new THREE.Mesh(
      withComputedNormals(new THREE.CapsuleGeometry(0.036 * mass.legs, 0.095, 4, 12)),
      mat
    );
    forefoot.rotation.x = Math.PI / 2;
    forefoot.scale.set(1.12, 1, 0.62);
    forefoot.position.set(0, -0.038, 0.068);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.08 * mass.legs, 0.012, 0.19), accentMat);
    sole.position.set(0, -0.055, 0.042);
    tagMesh(heel, inst.id, ankleKey, `Pé ${sideLabel}`);
    tagMesh(forefoot, inst.id, ankleKey, `Pé ${sideLabel}`);
    tagMesh(sole, inst.id, ankleKey, `Sola ${sideLabel}`);
    footGroup.add(heel, forefoot, sole);
    anklePivot.add(footGroup);
  };

  buildLeg('left');
  buildLeg('right');

  return root;
}

function buildPrimitiveObject(inst: Scene3DModelInstance): THREE.Object3D {
  const mat = new THREE.MeshPhysicalMaterial({
    color: inst.color || '#94A3B8',
    roughness: 0.34,
    metalness: 0.18,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
  });
  let obj: THREE.Object3D;
  switch (inst.kind) {
    case 'sphere':
      obj = new THREE.Mesh(withComputedNormals(new THREE.SphereGeometry(0.45, 16, 12)), mat);
      break;
    case 'cylinder':
      obj = new THREE.Mesh(withComputedNormals(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 16)), mat);
      break;
    case 'cone':
      obj = new THREE.Mesh(withComputedNormals(new THREE.ConeGeometry(0.42, 0.9, 16)), mat);
      break;
    case 'torus':
      obj = new THREE.Mesh(withComputedNormals(new THREE.TorusGeometry(0.38, 0.12, 12, 16)), mat);
      break;
    case 'sword': {
      const grp = new THREE.Group();
      const steelMat = new THREE.MeshPhysicalMaterial({
        color: '#E2E8F0',
        roughness: 0.16,
        metalness: 0.92,
        clearcoat: 0.4,
      });
      const brassMat = new THREE.MeshPhysicalMaterial({
        color: '#D4AF37',
        roughness: 0.24,
        metalness: 0.88,
      });
      const gripMat = new THREE.MeshPhysicalMaterial({
        color: '#3B2820',
        roughness: 0.78,
        metalness: 0.05,
      });
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.84, 0.016), steelMat);
      blade.position.y = 0.54;
      const tip = new THREE.Mesh(withComputedNormals(new THREE.ConeGeometry(0.036, 0.12, 4)), steelMat);
      tip.position.y = 1.02;
      tip.rotation.y = Math.PI / 4;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.034, 0.044), brassMat);
      guard.position.y = 0.12;
      const hilt = new THREE.Mesh(
        withComputedNormals(new THREE.CylinderGeometry(0.022, 0.02, 0.2, 12)),
        gripMat
      );
      const pommel = new THREE.Mesh(
        withComputedNormals(new THREE.SphereGeometry(0.032, 12, 10)),
        brassMat
      );
      pommel.position.y = -0.11;
      grp.add(blade, tip, guard, hilt, pommel);
      obj = grp;
      break;
    }
    case 'box':
    default:
      obj = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), mat);
      break;
  }
  return obj;
}

export function Visual3DView({
  sceneData,
  onUpdateScene,
  onSaveToGallery,
  onNotify,
}: Visual3DViewProps) {
  const [selectedModelId, setSelectedModelId] = useState<string>(
    sceneData.models[0]?.id || ''
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('pose');
  const [handSide, setHandSide] = useState<'left' | 'right'>('right');
  const [webglError, setWebglError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [directPoseActive, setDirectPoseActive] = useState(true);
  const [gizmoVisible, setGizmoVisible] = useState(true);
  const [kinematicsMode, setKinematicsMode] = useState<'fk' | 'ik'>('fk');
  const [mannequinStyle, setMannequinStyle] = useState<MannequinStyle>('realista');
  const [mocapPreset, setMocapPreset] = useState<MocapPreset>('none');
  const [mocapPlaying, setMocapPlaying] = useState(false);
  const [mocapPhase, setMocapPhase] = useState(0);
  const [cameraFov, setCameraFov] = useState(() =>
    Math.max(24, Math.min(85, sceneData.cameraFov ?? 42))
  );
  const [savedCameras, setSavedCameras] = useState<SavedCameraSlot[]>([]);
  const [refPlaneUrl, setRefPlaneUrl] = useState<string | null>(null);
  const [refPlaneOpacity, setRefPlaneOpacity] = useState(0.85);
  const [exportKind, setExportKind] = useState<TechnicalExportKind>('png');

  const [activeJointKey, setActiveJointKey] = useState<string | null>(null);
  const [hoveredJoint, setHoveredJoint] = useState<{ key: string; label: string } | null>(null);
  const [isDraggingJoint, setIsDraggingJoint] = useState(false);
  const dragJointRef = useRef<{
    jointKey: string;
    modelId: string;
    startX: number;
    startY: number;
    startRot: [number, number, number];
    currentRot: [number, number, number];
    gizmoAxis?: 'x' | 'y' | 'z';
    parentKey?: string;
    parentStartRot?: [number, number, number];
    parentCurrentRot?: [number, number, number];
  } | null>(null);

  const mountRef = useRef<HTMLDivElement>(null);
  const externalFileRef = useRef<HTMLInputElement>(null);
  const refPlaneFileRef = useRef<HTMLInputElement>(null);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const gizmoGroupRef = useRef<THREE.Group | null>(null);
  const refPlaneMeshRef = useRef<THREE.Mesh | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const renderRequestedRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const externalCacheRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const modelEntriesRef = useRef<Map<string, { obj: THREE.Object3D; sig: string }>>(new Map());
  const jointPivotMapRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const basePixelRatioRef = useRef<number>(1);
  const pixelRatioRestoreTimerRef = useRef<number | null>(null);
  const hoveredJointRef = useRef<{ key: string; label: string } | null>(null);
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster());
  const pointerNdcRef = useRef<THREE.Vector2>(new THREE.Vector2());
  const tmpVecA = useRef<THREE.Vector3>(new THREE.Vector3());
  const tmpVecB = useRef<THREE.Vector3>(new THREE.Vector3());
  const tmpQuat = useRef<THREE.Quaternion>(new THREE.Quaternion());
  const prevCamPosRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const prevCamTargetRef = useRef<THREE.Vector3>(new THREE.Vector3());

  const selectedModel = useMemo(
    () => sceneData.models.find((m) => m.id === selectedModelId) || sceneData.models[0] || null,
    [sceneData.models, selectedModelId]
  );

  // Keep local FOV state synced if sceneData.cameraFov updates externally
  useEffect(() => {
    if (typeof sceneData.cameraFov === 'number') {
      const clamped = Math.max(24, Math.min(85, sceneData.cameraFov));
      setCameraFov(clamped);
    }
  }, [sceneData.cameraFov]);

  const mocapPhaseRef = useRef(mocapPhase);
  const sceneDataRef = useRef(sceneData);
  const onUpdateSceneRef = useRef(onUpdateScene);
  const activeJointKeyRef = useRef(activeJointKey);
  const selectedModelIdRef = useRef(selectedModel?.id || '');
  const gizmoVisibleRef = useRef(gizmoVisible);
  useEffect(() => {
    mocapPhaseRef.current = mocapPhase;
  }, [mocapPhase]);
  useEffect(() => {
    sceneDataRef.current = sceneData;
  }, [sceneData]);
  useEffect(() => {
    onUpdateSceneRef.current = onUpdateScene;
  }, [onUpdateScene]);
  useEffect(() => {
    activeJointKeyRef.current = activeJointKey;
  }, [activeJointKey]);
  useEffect(() => {
    selectedModelIdRef.current = selectedModel?.id || '';
  }, [selectedModel?.id]);
  useEffect(() => {
    gizmoVisibleRef.current = gizmoVisible;
  }, [gizmoVisible]);

  const requestRender = useCallback(() => {
    if (renderRequestedRef.current) return;
    renderRequestedRef.current = true;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      renderRequestedRef.current = false;
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!renderer || !scene || !camera) return;

      let needsNextFrame = false;
      if (controls && controls.enableDamping) {
        prevCamPosRef.current.copy(camera.position);
        prevCamTargetRef.current.copy(controls.target);
        controls.update();
        if (
          prevCamPosRef.current.distanceToSquared(camera.position) > 1e-7 ||
          prevCamTargetRef.current.distanceToSquared(controls.target) > 1e-7
        ) {
          needsNextFrame = true;
        }
      }

      renderer.render(scene, camera);

      if (needsNextFrame) {
        requestRender();
      }
    });
  }, []);

  /** Temporarily lower pixelRatio during rapid camera/bone motion and restore after 180ms */
  const triggerInteractivePixelRatio = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const interactiveRatio = Math.min(basePixelRatioRef.current, 0.85);
    if (renderer.getPixelRatio() !== interactiveRatio) {
      renderer.setPixelRatio(interactiveRatio);
    }
    if (pixelRatioRestoreTimerRef.current !== null) {
      window.clearTimeout(pixelRatioRestoreTimerRef.current);
    }
    pixelRatioRestoreTimerRef.current = window.setTimeout(() => {
      pixelRatioRestoreTimerRef.current = null;
      const r = rendererRef.current;
      if (r && r.getPixelRatio() !== basePixelRatioRef.current) {
        r.setPixelRatio(basePixelRatioRef.current);
        requestRender();
      }
    }, 180);
  }, [requestRender]);

  const syncGizmoToActiveJoint = useCallback(() => {
    const gizmo = gizmoGroupRef.current;
    const grp = modelGroupRef.current;
    const jKey = activeJointKeyRef.current;
    const mId = selectedModelIdRef.current;
    if (!gizmo || !grp) return;
    if (!gizmoVisibleRef.current || !jKey || !mId) {
      gizmo.visible = false;
      return;
    }
    grp.updateMatrixWorld(true);
    const targetObj = jointPivotMapRef.current.get(`${mId}:${jKey}`) ?? null;
    if (targetObj) {
      targetObj.getWorldPosition(tmpVecA.current);
      targetObj.getWorldQuaternion(tmpQuat.current);
      gizmo.position.copy(tmpVecA.current);
      gizmo.quaternion.copy(tmpQuat.current);
      gizmo.visible = true;
    } else {
      gizmo.visible = false;
    }
  }, []);

  // Initialize Three.js WebGL stage once with software-renderer & headless safety
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let isSoftware = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (probeGl) {
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        const param = dbg ? dbg.UNMASKED_RENDERER_WEBGL : probeGl.RENDERER;
        const glStr = String(probeGl.getParameter(param) || '');
        isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(glStr);
        probeGl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      isSoftware = true;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftware,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL indisponível neste dispositivo.');
      return;
    }

    const basePixelRatio = isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    basePixelRatioRef.current = basePixelRatio;
    renderer.setPixelRatio(basePixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    // Lightweight rendering: disable heavy real-time shadowMap in favor of soft radial contact shadow
    renderer.shadowMap.enabled = false;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 480);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    const initBg = new THREE.Color(sceneData.bgColor || '#10141C');
    scene.background = initBg;
    scene.fog = new THREE.FogExp2(initBg, 0.055);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    scene.environment = envTex;

    const initFov = Math.max(24, Math.min(85, sceneData.cameraFov ?? 42));
    const camera = new THREE.PerspectiveCamera(
      initFov,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 480),
      0.1,
      100
    );
    camera.position.set(...sceneData.cameraPosition);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    controls.target.set(...sceneData.cameraTarget);
    controls.update();

    const handleControlsChange = () => {
      triggerInteractivePixelRatio();
      requestRender();
    };
    controls.addEventListener('change', handleControlsChange);
    controlsRef.current = controls;

    // Studio Turntable Floor Disc + Soft Radial Contact Shadow + Subtle Reference Grid
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#161C27',
      roughness: 0.86,
      metalness: 0.06,
    });
    const floorDisc = new THREE.Mesh(
      withComputedNormals(new THREE.CylinderGeometry(3.4, 3.6, 0.03, 24)),
      floorMat
    );
    floorDisc.position.set(0, -0.02, 0);
    scene.add(floorDisc);

    const floorRim = new THREE.Mesh(
      withComputedNormals(new THREE.TorusGeometry(3.4, 0.012, 8, 32)),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.7 })
    );
    floorRim.rotation.x = Math.PI / 2;
    floorRim.position.set(0, -0.004, 0);
    scene.add(floorRim);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.55),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.003, 0);
    scene.add(contactShadow);

    const grid = new THREE.GridHelper(10, 20, '#334155', '#1C2433');
    grid.position.y = 0.001;
    scene.add(grid);

    // Lightweight 3-Point Studio Lighting Rig (Key + Fill + Rim with Kelvin temperatures)
    const hemi = new THREE.HemisphereLight('#DCEBFF', '#1A1F2B', 0.55);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(
      kelvinToHex(sceneData.keyLightTemp ?? 5500),
      sceneData.lightIntensity || 1.45
    );
    scene.add(dirLight);
    dirLightRef.current = dirLight;

    const fillLight = new THREE.DirectionalLight(
      kelvinToHex(sceneData.fillLightTemp ?? 6500),
      sceneData.fillLightIntensity ?? 0.55
    );
    fillLight.position.set(-3.4, 2.2, 3.0);
    scene.add(fillLight);
    fillLightRef.current = fillLight;

    const rimLight = new THREE.DirectionalLight(
      kelvinToHex(sceneData.rimLightTemp ?? 8000),
      sceneData.rimLightIntensity ?? 0.72
    );
    rimLight.position.set(-3.8, 3.2, -4.2);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    const modelsGroup = new THREE.Group();
    scene.add(modelsGroup);
    modelGroupRef.current = modelsGroup;

    // 3-Axis Color-Coded Joint Rotation Gizmo
    const gizmoGroup = createJointGizmo();
    scene.add(gizmoGroup);
    gizmoGroupRef.current = gizmoGroup;

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Contexto 3D interrompido temporariamente.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    requestRender();

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (pixelRatioRestoreTimerRef.current !== null) {
        window.clearTimeout(pixelRatioRestoreTimerRef.current);
        pixelRatioRestoreTimerRef.current = null;
      }
      renderRequestedRef.current = false;
      ro.disconnect();
      controls.removeEventListener('change', handleControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      // Complete GPU disposal of geometries, materials, textures, caches, and renderer
      disposeThreeObject(scene);
      externalCacheRef.current.forEach((cachedObj) => {
        disposeThreeObject(cachedObj);
      });
      externalCacheRef.current.clear();
      modelEntriesRef.current.clear();
      jointPivotMapRef.current.clear();
      disposeSharedTextures();

      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();

      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      modelGroupRef.current = null;
      gizmoGroupRef.current = null;
      refPlaneMeshRef.current = null;
      dirLightRef.current = null;
      fillLightRef.current = null;
      rimLightRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Scene Lighting (3-point Kelvin), Background, Articulated Models (in-place when structure unchanged), and Gizmo
  useEffect(() => {
    const scene = sceneRef.current;
    const grp = modelGroupRef.current;
    const keyLight = dirLightRef.current;
    const fillLight = fillLightRef.current;
    const rimLight = rimLightRef.current;
    if (!scene || !grp || !keyLight) return;

    const nextBg = new THREE.Color(sceneData.bgColor || '#10141C');
    scene.background = nextBg;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(nextBg);
    }

    // Key Light (azimuth, elevation, intensity, Kelvin)
    const az = (sceneData.lightAzimuth * Math.PI) / 180;
    const el = (sceneData.lightElevation * Math.PI) / 180;
    const r = 6;
    keyLight.position.set(
      r * Math.cos(el) * Math.sin(az),
      r * Math.sin(el),
      r * Math.cos(el) * Math.cos(az)
    );
    keyLight.intensity = sceneData.lightIntensity;
    keyLight.color.set(kelvinToHex(sceneData.keyLightTemp ?? 5500));

    // Fill Light (opposite azimuth side, intensity, Kelvin)
    if (fillLight) {
      const fillAz = az - Math.PI * 0.65;
      fillLight.position.set(4.8 * Math.sin(fillAz), 2.3, 4.8 * Math.cos(fillAz));
      fillLight.intensity = sceneData.fillLightIntensity ?? 0.55;
      fillLight.color.set(kelvinToHex(sceneData.fillLightTemp ?? 6500));
    }

    // Rim Light (backlight silhouette, intensity, Kelvin)
    if (rimLight) {
      const rimAz = az + Math.PI;
      rimLight.position.set(5.2 * Math.sin(rimAz), 3.2, 5.2 * Math.cos(rimAz));
      rimLight.intensity = sceneData.rimLightIntensity ?? 0.72;
      rimLight.color.set(kelvinToHex(sceneData.rimLightTemp ?? 8000));
    }

    const protectedTex = new Set<THREE.Texture>();
    if (cachedClayBumpTexture) protectedTex.add(cachedClayBumpTexture);
    if (cachedContactShadowTexture) protectedTex.add(cachedContactShadowTexture);

    const activeIds = new Set(sceneData.models.map((m) => m.id));
    // Remove deleted models cleanly
    modelEntriesRef.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        grp.remove(entry.obj);
        disposeThreeObject(entry.obj, protectedTex);
        modelEntriesRef.current.delete(id);
        Array.from(jointPivotMapRef.current.keys()).forEach((k) => {
          if (k.startsWith(`${id}:`)) jointPivotMapRef.current.delete(k);
        });
      }
    });

    const getStructuralSig = (inst: Scene3DModelInstance): string =>
      JSON.stringify({
        kind: inst.kind,
        style: inst.kind === 'mannequin' ? mannequinStyle : '',
        color: inst.color,
        mass: inst.mass,
        leftFingers: inst.leftFingers,
        rightFingers: inst.rightFingers,
        externalBlobId: inst.externalBlobId,
      });

    const indexJointPivots = (modelId: string, rootObj: THREE.Object3D) => {
      Array.from(jointPivotMapRef.current.keys()).forEach((k) => {
        if (k.startsWith(`${modelId}:`)) jointPivotMapRef.current.delete(k);
      });
      rootObj.traverse((node) => {
        if (node.userData?.isJointPivot && typeof node.userData.jointKey === 'string') {
          jointPivotMapRef.current.set(`${modelId}:${node.userData.jointKey}`, node);
        }
      });
    };

    const applyJointsInPlace = (inst: Scene3DModelInstance) => {
      if (inst.kind !== 'mannequin') return;
      const joints = inst.joints || MANNEQUIN_BODY_PRESETS.neutro;
      for (const [jKey, rot] of Object.entries(joints)) {
        const pivot = jointPivotMapRef.current.get(`${inst.id}:${jKey}`);
        if (pivot) {
          pivot.rotation.set(rot[0], rot[1], rot[2]);
        }
      }
    };

    let cancelled = false;
    (async () => {
      for (const inst of sceneData.models) {
        const sig = getStructuralSig(inst);
        const existing = modelEntriesRef.current.get(inst.id);

        if (existing && existing.sig === sig) {
          // Fast O(1) in-place update without destroying GPU geometries
          existing.obj.position.set(...inst.position);
          existing.obj.rotation.set(...inst.rotation);
          existing.obj.scale.set(...inst.scale);
          applyJointsInPlace(inst);
          continue;
        }

        if (existing) {
          grp.remove(existing.obj);
          disposeThreeObject(existing.obj, protectedTex);
          modelEntriesRef.current.delete(inst.id);
        }

        let obj: THREE.Object3D | null = null;
        if (inst.kind === 'mannequin') {
          obj = buildMannequinObject(inst, mannequinStyle);
        } else if (inst.kind === 'external' && inst.externalBlobId) {
          const cached = externalCacheRef.current.get(inst.externalBlobId);
          if (cached) {
            obj = cached.clone();
          } else {
            const blob = await getBlob(inst.externalBlobId);
            if (blob && !cancelled) {
              try {
                if (inst.externalFormat === 'obj') {
                  const text = await blob.text();
                  obj = new OBJLoader().parse(text);
                } else {
                  const buf = await blob.arrayBuffer();
                  const gltf = await new GLTFLoader().parseAsync(buf, '');
                  obj = gltf.scene;
                }
                if (obj) {
                  // Auto-normalize scale to ~1.6m height at origin
                  obj.updateMatrixWorld(true);
                  const box = new THREE.Box3().setFromObject(obj);
                  const size = new THREE.Vector3();
                  const center = new THREE.Vector3();
                  box.getSize(size);
                  box.getCenter(center);
                  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
                  const normScale = 1.6 / maxDim;
                  const wrap = new THREE.Group();
                  obj.scale.setScalar(normScale);
                  obj.position.set(
                    -center.x * normScale,
                    -box.min.y * normScale,
                    -center.z * normScale
                  );
                  wrap.add(obj);
                  externalCacheRef.current.set(inst.externalBlobId, wrap);
                  obj = wrap.clone();
                }
              } catch {
                obj = buildPrimitiveObject({ ...inst, kind: 'box' });
              }
            }
          }
        } else {
          obj = buildPrimitiveObject(inst);
        }

        if (obj && !cancelled) {
          obj.position.set(...inst.position);
          obj.rotation.set(...inst.rotation);
          obj.scale.set(...inst.scale);
          grp.add(obj);
          modelEntriesRef.current.set(inst.id, { obj, sig });
          if (inst.kind === 'mannequin') {
            indexJointPivots(inst.id, obj);
          }
        }
      }
      if (!cancelled) {
        syncGizmoToActiveJoint();
        requestRender();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sceneData, mannequinStyle, requestRender, syncGizmoToActiveJoint]);

  // Reposition 3D gizmo rings immediately whenever the active joint, selected model, or visibility changes
  useEffect(() => {
    syncGizmoToActiveJoint();
    requestRender();
  }, [activeJointKey, selectedModel?.id, gizmoVisible, syncGizmoToActiveJoint, requestRender]);

  // Sync camera FOV
  useEffect(() => {
    const cam = cameraRef.current;
    if (!cam) return;
    cam.fov = cameraFov;
    cam.updateProjectionMatrix();
    requestRender();
  }, [cameraFov, requestRender]);

  // Sync 2D Reference Image Plane inside 3D scene
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (refPlaneMeshRef.current) {
      scene.remove(refPlaneMeshRef.current);
      refPlaneMeshRef.current.geometry.dispose();
      const m = refPlaneMeshRef.current.material as THREE.MeshBasicMaterial;
      m.map?.dispose();
      m.dispose();
      refPlaneMeshRef.current = null;
    }
    if (!refPlaneUrl) {
      requestRender();
      return;
    }
    const loader = new THREE.TextureLoader();
    loader.load(refPlaneUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const geo = new THREE.PlaneGeometry(2.6, 2.6);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: refPlaneOpacity,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, 1.35, -1.25);
      scene.add(mesh);
      refPlaneMeshRef.current = mesh;
      requestRender();
    });
  }, [refPlaneUrl, refPlaneOpacity, requestRender]);

  // Mocap playback loop: mutate Three.js joint pivots directly at 60fps, sync React state when stopped
  useEffect(() => {
    if (!mocapPlaying || mocapPreset === 'none' || !selectedModel || selectedModel.kind !== 'mannequin') return;
    const targetId = selectedModel.id;
    let lastJoints: Record<string, [number, number, number]> | null = null;
    const id = window.setInterval(() => {
      const next = (mocapPhaseRef.current + 4) % 100;
      mocapPhaseRef.current = next;
      const joints = computeMocapJoints(mocapPreset, next);
      lastJoints = joints;
      for (const [jKey, rot] of Object.entries(joints)) {
        const pivot = jointPivotMapRef.current.get(`${targetId}:${jKey}`);
        if (pivot) {
          pivot.rotation.set(rot[0], rot[1], rot[2]);
        }
      }
      syncGizmoToActiveJoint();
      requestRender();
    }, 50);
    return () => {
      window.clearInterval(id);
      setMocapPhase(mocapPhaseRef.current);
      if (lastJoints) {
        const curScene = sceneDataRef.current;
        onUpdateSceneRef.current({
          ...curScene,
          models: curScene.models.map((m) => (m.id === targetId ? { ...m, joints: lastJoints! } : m)),
          updatedAt: new Date().toISOString(),
        });
      }
    };
  }, [mocapPlaying, mocapPreset, selectedModel?.id, selectedModel?.kind, syncGizmoToActiveJoint, requestRender]);

  const updateModel = useCallback(
    (id: string, updater: (m: Scene3DModelInstance) => Scene3DModelInstance) => {
      const cur = sceneDataRef.current;
      onUpdateSceneRef.current({
        ...cur,
        models: cur.models.map((m) => (m.id === id ? updater(m) : m)),
        updatedAt: new Date().toISOString(),
      });
    },
    []
  );

  const resetCamera = useCallback(() => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (cam && ctrl) {
      cam.position.set(2.4, 2.0, 3.6);
      ctrl.target.set(0, 1.05, 0);
      cam.fov = 42;
      cam.updateProjectionMatrix();
      ctrl.update();
      setCameraFov(42);
      requestRender();
    }
  }, [requestRender]);

  const applyCameraPreset = (preset: {
    label: string;
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
  }) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (cam && ctrl) {
      cam.position.set(...preset.position);
      ctrl.target.set(...preset.target);
      cam.fov = preset.fov;
      cam.updateProjectionMatrix();
      ctrl.update();
    }
    setCameraFov(preset.fov);
    onUpdateScene({
      ...sceneData,
      cameraPosition: [...preset.position],
      cameraTarget: [...preset.target],
      cameraFov: preset.fov,
      updatedAt: new Date().toISOString(),
    });
    requestRender();
    onNotify(`Câmera: ${preset.label}`);
  };

  const mirrorSelectedPose = useCallback(
    (mode: 'swap' | 'leftToRight' = 'swap') => {
      const curModel =
        sceneDataRef.current.models.find((m) => m.id === selectedModelIdRef.current) ||
        sceneDataRef.current.models[0] ||
        null;
      if (!curModel || curModel.kind !== 'mannequin') return;
      setMocapPlaying(false);
      setMocapPreset('none');
      const src = curModel.joints || MANNEQUIN_BODY_PRESETS.neutro;
      const mirrored: Record<string, [number, number, number]> = { ...src };

      const flipYZ = (r?: [number, number, number]): [number, number, number] => {
        const [rx, ry, rz] = r || [0, 0, 0];
        return [rx, -ry, -rz];
      };

      const pairs: Array<[string, string]> = [
        ['leftShoulder', 'rightShoulder'],
        ['leftElbow', 'rightElbow'],
        ['leftWrist', 'rightWrist'],
        ['leftHip', 'rightHip'],
        ['leftKnee', 'rightKnee'],
        ['leftAnkle', 'rightAnkle'],
      ];

      for (const [lKey, rKey] of pairs) {
        if (mode === 'swap') {
          mirrored[lKey] = clampMannequinJoint(lKey, flipYZ(src[rKey]));
          mirrored[rKey] = clampMannequinJoint(rKey, flipYZ(src[lKey]));
        } else {
          mirrored[rKey] = clampMannequinJoint(rKey, flipYZ(src[lKey]));
        }
      }

      if (mode === 'swap') {
        mirrored.neck = clampMannequinJoint('neck', flipYZ(src.neck));
        mirrored.spine = clampMannequinJoint('spine', flipYZ(src.spine));
      }

      const nextLeftFingers =
        mode === 'swap'
          ? curModel.rightFingers
            ? { ...curModel.rightFingers }
            : curModel.leftFingers
          : curModel.leftFingers;
      const nextRightFingers = curModel.leftFingers
        ? { ...curModel.leftFingers }
        : curModel.rightFingers;

      updateModel(curModel.id, (m) => ({
        ...m,
        joints: mirrored,
        leftFingers: nextLeftFingers,
        rightFingers: nextRightFingers,
      }));
      onNotify(mode === 'swap' ? 'Pose espelhada (Esq ↔ Dir).' : 'Pose simetrizada (Esq → Dir).');
    },
    [onNotify, updateModel]
  );

  // Keyboard shortcuts: R (center camera), G (toggle gizmo), M (mirror pose)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'r') {
        e.preventDefault();
        resetCamera();
        onNotify('Câmera centralizada (R).');
      } else if (key === 'g') {
        e.preventDefault();
        setGizmoVisible((prev) => {
          const next = !prev;
          onNotify(next ? 'Gizmo 3D ativado (G).' : 'Gizmo 3D ocultado (G).');
          return next;
        });
      } else if (key === 'm') {
        e.preventDefault();
        mirrorSelectedPose('swap');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetCamera, mirrorSelectedPose, onNotify]);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!directPoseActive || !mountRef.current || !modelGroupRef.current || !cameraRef.current) return;
    const rect = mountRef.current.getBoundingClientRect();
    pointerNdcRef.current.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycasterRef.current.setFromCamera(pointerNdcRef.current, cameraRef.current);

    // 1. Check interactive 3D gizmo rings first (axis-locked rotation)
    const gizmo = gizmoGroupRef.current;
    if (e.button === 0 && gizmo && gizmo.visible && activeJointKey && selectedModel) {
      const gizmoHits = raycasterRef.current.intersectObjects(gizmo.children, true);
      const ringHit = gizmoHits.find((h) => h.object.userData?.isGizmoRing);
      if (ringHit && ringHit.object.userData?.gizmoAxis) {
        const axis = ringHit.object.userData.gizmoAxis as 'x' | 'y' | 'z';
        const pivot = jointPivotMapRef.current.get(`${selectedModel.id}:${activeJointKey}`);
        const startRot: [number, number, number] = pivot
          ? [pivot.rotation.x, pivot.rotation.y, pivot.rotation.z]
          : selectedModel.joints?.[activeJointKey] || [0, 0, 0];
        dragJointRef.current = {
          jointKey: activeJointKey,
          modelId: selectedModel.id,
          startX: e.clientX,
          startY: e.clientY,
          startRot: [...startRot],
          currentRot: [...startRot],
          gizmoAxis: axis,
        };
        setIsDraggingJoint(true);
        if (controlsRef.current) {
          controlsRef.current.enabled = false;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
    }

    // 2. Raycast mannequin parts
    const hits = raycasterRef.current.intersectObjects(modelGroupRef.current.children, true);
    const hit = hits.find((h) => h.object.userData?.jointKey);
    if (hit && hit.object.userData?.jointKey) {
      const jointKey = String(hit.object.userData.jointKey);
      const modelId = String(hit.object.userData.modelId);
      setSelectedModelId(modelId);
      setActiveJointKey(jointKey);
      setInspectorTab('pose');

      if (e.button === 0) {
        const targetModel = sceneData.models.find((m) => m.id === modelId);
        const pivot = jointPivotMapRef.current.get(`${modelId}:${jointKey}`);
        const startRot: [number, number, number] = pivot
          ? [pivot.rotation.x, pivot.rotation.y, pivot.rotation.z]
          : targetModel?.joints?.[jointKey] || [0, 0, 0];
        const ikParentMap: Record<string, string> = {
          leftWrist: 'leftShoulder',
          leftElbow: 'leftShoulder',
          rightWrist: 'rightShoulder',
          rightElbow: 'rightShoulder',
          leftAnkle: 'leftHip',
          leftKnee: 'leftHip',
          rightAnkle: 'rightHip',
          rightKnee: 'rightHip',
        };
        const parentKey = kinematicsMode === 'ik' ? ikParentMap[jointKey] : undefined;
        const parentPivot = parentKey ? jointPivotMapRef.current.get(`${modelId}:${parentKey}`) : undefined;
        const parentStartRot: [number, number, number] | undefined = parentKey
          ? parentPivot
            ? [parentPivot.rotation.x, parentPivot.rotation.y, parentPivot.rotation.z]
            : [...(targetModel?.joints?.[parentKey] || [0, 0, 0])]
          : undefined;
        dragJointRef.current = {
          jointKey,
          modelId,
          startX: e.clientX,
          startY: e.clientY,
          startRot: [...startRot],
          currentRot: [...startRot],
          parentKey,
          parentStartRot,
          parentCurrentRot: parentStartRot ? [...parentStartRot] : undefined,
        };
        setIsDraggingJoint(true);
        if (controlsRef.current) {
          controlsRef.current.enabled = false;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        e.preventDefault();
      }
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragJointRef.current;
    if (drag) {
      // Decoupled 60fps drag: mutate THREE.Object3D pivots directly — zero React setState per frame
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const factor = 0.015;
      const axis = drag.gizmoAxis;

      let rx = drag.startRot[0];
      let ry = drag.startRot[1];
      let rz = drag.startRot[2];

      if (axis === 'x') {
        rx += dy * factor;
      } else if (axis === 'y') {
        ry += dx * factor;
      } else if (axis === 'z') {
        rz += dx * factor;
      } else {
        rx += dy * factor;
        ry += e.shiftKey ? 0 : dx * factor;
        rz += e.shiftKey ? dx * factor : 0;
      }

      const clamped = clampMannequinJoint(drag.jointKey, [rx, ry, rz]);
      drag.currentRot = clamped;

      const pivot = jointPivotMapRef.current.get(`${drag.modelId}:${drag.jointKey}`);
      if (pivot) {
        pivot.rotation.set(clamped[0], clamped[1], clamped[2]);
      }

      // In IK mode (when not dragging a single axis gizmo ring), co-solve proximal limb joint smoothly
      if (!axis && drag.parentKey && drag.parentStartRot) {
        const pStart = drag.parentStartRot;
        const pClamped = clampMannequinJoint(drag.parentKey, [
          pStart[0] + dy * factor * 0.68,
          pStart[1] + dx * factor * 0.4,
          pStart[2] + dx * factor * 0.45,
        ]);
        drag.parentCurrentRot = pClamped;
        const parentPivot = jointPivotMapRef.current.get(`${drag.modelId}:${drag.parentKey}`);
        if (parentPivot) {
          parentPivot.rotation.set(pClamped[0], pClamped[1], pClamped[2]);
        }
      }

      syncGizmoToActiveJoint();
      triggerInteractivePixelRatio();
      requestRender();
      return;
    }

    if (directPoseActive && mountRef.current && modelGroupRef.current && cameraRef.current) {
      const rect = mountRef.current.getBoundingClientRect();
      pointerNdcRef.current.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycasterRef.current.setFromCamera(pointerNdcRef.current, cameraRef.current);

      const updateHover = (next: { key: string; label: string } | null) => {
        const prev = hoveredJointRef.current;
        if (prev?.key === next?.key && prev?.label === next?.label) return;
        hoveredJointRef.current = next;
        setHoveredJoint(next);
      };

      const gizmo = gizmoGroupRef.current;
      if (gizmo && gizmo.visible && activeJointKey) {
        const gHits = raycasterRef.current.intersectObjects(gizmo.children, true);
        const rHit = gHits.find((h) => h.object.userData?.isGizmoRing);
        if (rHit && rHit.object.userData?.gizmoAxis) {
          const ax = String(rHit.object.userData.gizmoAxis).toUpperCase();
          updateHover({
            key: activeJointKey,
            label: `Gizmo Eixo ${ax} (${MANNEQUIN_JOINT_META[activeJointKey]?.label || activeJointKey})`,
          });
          mountRef.current.style.cursor = 'grab';
          return;
        }
      }

      const hits = raycasterRef.current.intersectObjects(modelGroupRef.current.children, true);
      const hit = hits.find((h) => h.object.userData?.jointKey);
      if (hit && hit.object.userData) {
        updateHover({
          key: String(hit.object.userData.jointKey),
          label: String(hit.object.userData.partName || hit.object.userData.jointKey),
        });
        mountRef.current.style.cursor = 'grab';
      } else {
        updateHover(null);
        mountRef.current.style.cursor = 'default';
      }
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragJointRef.current;
    if (drag) {
      dragJointRef.current = null;
      setIsDraggingJoint(false);
      if (controlsRef.current) {
        controlsRef.current.enabled = true;
      }
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // pointer capture already released
      }

      // Sync React state once on pointerup
      const patchJoints: Record<string, [number, number, number]> = {
        [drag.jointKey]: drag.currentRot,
      };
      if (!drag.gizmoAxis && drag.parentKey && drag.parentCurrentRot) {
        patchJoints[drag.parentKey] = drag.parentCurrentRot;
      }
      updateModel(drag.modelId, (m) => ({
        ...m,
        joints: {
          ...(m.joints || {}),
          ...patchJoints,
        },
      }));
    }
  };

  const addPrimitive = (
    kind: Scene3DModelInstance['kind'],
    label: string,
    _preset?: string
  ) => {
    const inst: Scene3DModelInstance =
      kind === 'mannequin'
        ? {
            ...createMannequinInstance(label, 'procedural'),
            position: [sceneData.models.length * 0.75, 0, 0],
          }
        : {
            id: generateId('m3d'),
            name: label,
            kind,
            position: [0.9, 0.45, 0],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            color: '#94A3B8',
          };
    onUpdateScene({
      ...sceneData,
      models: [...sceneData.models, inst],
      updatedAt: new Date().toISOString(),
    });
    setSelectedModelId(inst.id);
  };

  const handleUploadExternalModel = async (file: File) => {
    const lower = file.name.toLowerCase();
    const fmt = lower.endsWith('.obj')
      ? 'obj'
      : lower.endsWith('.glb')
      ? 'glb'
      : lower.endsWith('.gltf')
      ? 'gltf'
      : null;
    if (!fmt) {
      onNotify('Formato 3D suportado: .obj, .gltf ou .glb.');
      return;
    }
    const blobId = `m3d_ext_${generateId('ext')}`;
    await saveBlob(blobId, file, { name: file.name, type: file.type || 'model/gltf-binary' });
    const inst: Scene3DModelInstance = {
      id: generateId('m3d'),
      name: file.name.replace(/\.[^.]+$/, ''),
      kind: 'external',
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: '#CBD5E1',
      externalFormat: fmt,
      externalBlobId: blobId,
    };
    onUpdateScene({
      ...sceneData,
      models: [...sceneData.models, inst],
      updatedAt: new Date().toISOString(),
    });
    setSelectedModelId(inst.id);
    onNotify(`Modelo 3D "${file.name}" carregado na cena.`);
  };

  const captureSnapshotScene = (): Scene3DData => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    const snap = cloneScene3D(sceneData);
    snap.cameraFov = cameraFov;
    if (cam && ctrl) {
      snap.cameraPosition = [
        Number(cam.position.x.toFixed(3)),
        Number(cam.position.y.toFixed(3)),
        Number(cam.position.z.toFixed(3)),
      ];
      snap.cameraTarget = [
        Number(ctrl.target.x.toFixed(3)),
        Number(ctrl.target.y.toFixed(3)),
        Number(ctrl.target.z.toFixed(3)),
      ];
    }
    return snap;
  };

  const renderTechnicalBlob = async (kind: TechnicalExportKind): Promise<Blob | null> => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return null;

    const prevOverride = scene.overrideMaterial;
    const prevBg = scene.background;
    const gizmo = gizmoGroupRef.current;
    const prevGizmoVis = gizmo ? gizmo.visible : false;
    if (gizmo) gizmo.visible = false;
    try {
      if (kind === 'depth') {
        scene.background = new THREE.Color('#000000');
        scene.overrideMaterial = new THREE.MeshDepthMaterial();
        renderer.render(scene, camera);
        return await new Promise<Blob | null>((res) => renderer.domElement.toBlob(res, 'image/png'));
      }
      if (kind === 'normal') {
        scene.background = new THREE.Color('#8080FF');
        scene.overrideMaterial = new THREE.MeshNormalMaterial();
        renderer.render(scene, camera);
        return await new Promise<Blob | null>((res) => renderer.domElement.toBlob(res, 'image/png'));
      }
      renderer.render(scene, camera);
      const srcCanvas = renderer.domElement;
      if (kind === 'png') {
        return await new Promise<Blob | null>((res) => srcCanvas.toBlob(res, 'image/png'));
      }
      if (kind === 'canny') {
        const w = srcCanvas.width;
        const h = srcCanvas.height;
        const out = document.createElement('canvas');
        out.width = w;
        out.height = h;
        const ctx = out.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(srcCanvas, 0, 0);
        const img = ctx.getImageData(0, 0, w, h);
        const gray = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) {
          gray[i] = img.data[i * 4] * 0.299 + img.data[i * 4 + 1] * 0.587 + img.data[i * 4 + 2] * 0.114;
        }
        const outImg = ctx.createImageData(w, h);
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            const gx =
              -gray[idx - w - 1] + gray[idx - w + 1] - 2 * gray[idx - 1] + 2 * gray[idx + 1] - gray[idx + w - 1] + gray[idx + w + 1];
            const gy =
              -gray[idx - w - 1] - 2 * gray[idx - w] - gray[idx - w + 1] + gray[idx + w - 1] + 2 * gray[idx + w] + gray[idx + w + 1];
            const mag = Math.sqrt(gx * gx + gy * gy) > 52 ? 255 : 0;
            const o = idx * 4;
            outImg.data[o] = mag;
            outImg.data[o + 1] = mag;
            outImg.data[o + 2] = mag;
            outImg.data[o + 3] = 255;
          }
        }
        ctx.putImageData(outImg, 0, 0);
        return await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'));
      }
      // OpenPose skeleton projection
      const w = srcCanvas.width;
      const h = srcCanvas.height;
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      const pts: Record<string, { x: number; y: number }> = {};
      const vec = new THREE.Vector3();
      modelGroupRef.current?.traverse((obj) => {
        const key = obj.userData?.jointKey as string | undefined;
        if (key && !pts[key]) {
          obj.getWorldPosition(vec);
          vec.project(camera);
          pts[key] = { x: (vec.x * 0.5 + 0.5) * w, y: (-vec.y * 0.5 + 0.5) * h };
        }
      });
      const bones: Array<[string, string, string]> = [
        ['neck', 'spine', '#FF5500'],
        ['neck', 'leftShoulder', '#FFAA00'],
        ['leftShoulder', 'leftElbow', '#AAFF00'],
        ['leftElbow', 'leftWrist', '#00FF00'],
        ['neck', 'rightShoulder', '#00FFAA'],
        ['rightShoulder', 'rightElbow', '#00AAFF'],
        ['rightElbow', 'rightWrist', '#0055FF'],
        ['spine', 'leftHip', '#5500FF'],
        ['leftHip', 'leftKnee', '#AA00FF'],
        ['leftKnee', 'leftAnkle', '#FF00AA'],
        ['spine', 'rightHip', '#FF0055'],
        ['rightHip', 'rightKnee', '#FF3366'],
        ['rightKnee', 'rightAnkle', '#FF6699'],
      ];
      ctx.lineWidth = Math.max(4, Math.round(w / 140));
      ctx.lineCap = 'round';
      for (const [a, b, col] of bones) {
        if (pts[a] && pts[b]) {
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.moveTo(pts[a].x, pts[a].y);
          ctx.lineTo(pts[b].x, pts[b].y);
          ctx.stroke();
        }
      }
      for (const p of Object.values(pts)) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(4, w / 160), 0, Math.PI * 2);
        ctx.fill();
      }
      return await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'));
    } finally {
      const tempOverride = scene.overrideMaterial;
      scene.overrideMaterial = prevOverride;
      if (tempOverride && tempOverride !== prevOverride) {
        tempOverride.dispose();
      }
      scene.background = prevBg;
      if (gizmo) gizmo.visible = prevGizmoVis;
      renderer.render(scene, camera);
    }
  };

  const handleSaveToGallery = async (downloadOnly = false) => {
    const renderer = rendererRef.current;
    if (!renderer) return;

    setSaving(true);
    try {
      const blob = await renderTechnicalBlob(downloadOnly ? exportKind : 'png');
      if (!blob) return;

      if (downloadOnly) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${sceneData.name || 'referencia-3d'}_${exportKind}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        onNotify(`Exportação 3D (${exportKind.toUpperCase()}) concluída.`);
        return;
      }

      const canvas = renderer.domElement;
      const snapshotScene = captureSnapshotScene();
      await onSaveToGallery({
        name: `${sceneData.name || 'Referência 3D'}.png`,
        blob,
        mimeType: 'image/png',
        width: canvas.width,
        height: canvas.height,
        scene3dData: snapshotScene,
      });
    } finally {
      setSaving(false);
    }
  };

  const activeFingers: MannequinFingerCurl | undefined =
    selectedModel?.kind === 'mannequin'
      ? handSide === 'left'
        ? selectedModel.leftFingers
        : selectedModel.rightFingers
      : undefined;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-transparent">
      {/* Single Unified Top Action Bar */}
      <div className="px-3.5 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            value={sceneData.name}
            onChange={(e) => onUpdateScene({ ...sceneData, name: e.target.value })}
            aria-label="Nome da cena 3D"
            className="w-40 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
          />
          <button
            type="button"
            onClick={() =>
              addPrimitive('mannequin', `Manequim ${sceneData.models.length + 1}`, 'mannequin_female')
            }
            title="Adicionar manequim 3D articulado"
            aria-label="Adicionar manequim 3D articulado"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <User className="w-3.5 h-3.5" />
            <span className="cg-legend">+ Manequim</span>
          </button>
          <button
            type="button"
            onClick={() => addPrimitive('mannequin', 'Mão de Madeira 3D', 'puppet_hand')}
            title="Adicionar mão articulada de madeira 3D"
            aria-label="Adicionar mão articulada de madeira 3D"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <Hand className="w-3.5 h-3.5" />
            <span className="cg-legend">+ Mão 3D</span>
          </button>
          <button
            type="button"
            onClick={() => addPrimitive('box', 'Bloco')}
            title="Adicionar objeto 3D"
            aria-label="Adicionar objeto 3D"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <Box className="w-3.5 h-3.5" />
            <span className="cg-legend">+ Objeto</span>
          </button>
          <button
            type="button"
            onClick={() => externalFileRef.current?.click()}
            title="Importar modelo 3D (.OBJ / .GLB / .GLTF)"
            aria-label="Importar modelo 3D (.OBJ / .GLB)"
            className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <input
            ref={externalFileRef}
            type="file"
            accept=".obj,.gltf,.glb"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadExternalModel(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => {
              resetCamera();
              onNotify('Câmera centralizada (R).');
            }}
            title="Centralizar câmera (R)"
            aria-label="Centralizar câmera (R)"
            className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setGizmoVisible((v) => !v)}
            title="Alternar Gizmo 3D (G)"
            aria-label="Alternar Gizmo 3D (G)"
            className={`px-2 py-1.5 text-xs rounded-lg border font-medium transition-colors ${
              gizmoVisible
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            Gizmo
          </button>
          <button
            type="button"
            onClick={() => mirrorSelectedPose('swap')}
            disabled={selectedModel?.kind !== 'mannequin'}
            title="Espelhar pose Esq ↔ Dir (M)"
            aria-label="Espelhar pose (M)"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-40"
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            <span className="cg-legend">Espelhar</span>
          </button>
          <button
            type="button"
            onClick={() => setDirectPoseActive((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border font-medium transition-colors ${
              directPoseActive
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
            title="Clique diretamente nos membros e articulações para posar"
            aria-label="Pose Direta"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span className="cg-legend">Pose Direta</span>
          </button>
          <button
            type="button"
            onClick={() => setKinematicsMode((m) => (m === 'fk' ? 'ik' : 'fk'))}
            className={`px-2 py-1.5 text-xs rounded-lg border font-mono font-semibold ${
              kinematicsMode === 'ik'
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)]'
            }`}
            title="Alternar Cinemática Direta (FK) e Inversa (IK — arrasta braço/perna inteiros)"
            aria-label={`Modo cinemática ${kinematicsMode.toUpperCase()}`}
          >
            {kinematicsMode.toUpperCase()}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={exportKind}
            onChange={(e) => setExportKind(e.target.value as TechnicalExportKind)}
            aria-label="Formato técnico de exportação"
            className="px-2 py-1.5 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
          >
            <option value="png">Render PNG</option>
            <option value="openpose">OpenPose (ControlNet)</option>
            <option value="depth">Depth Map</option>
            <option value="normal">Normal Map</option>
            <option value="canny">Canny Edges</option>
          </select>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveToGallery(true)}
            title="Exportar imagem/mapa"
            aria-label="Exportar imagem/mapa"
            className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveToGallery(false)}
            title="Salvar cena 3D na Galeria"
            aria-label="Salvar cena 3D na Galeria"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="cg-legend">{saving ? 'Salvando...' : 'Salvar'}</span>
          </button>
        </div>
      </div>

      {/* Main 3D Viewport + Rigging & Mass Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div
          className="flex-1 relative min-w-0 bg-[#10141C] select-none touch-none"
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          onPointerCancel={handleViewportPointerUp}
        >
          {webglError ? (
            <div className="h-full flex items-center justify-center text-xs text-[#FCA5A5] p-6">
              {webglError}
            </div>
          ) : (
            <div ref={mountRef} className="w-full h-full" />
          )}

          {/* Active Drag or Hover Feedback (solid alpha surfaces, zero backdrop-blur over WebGL) */}
          {isDraggingJoint && dragJointRef.current && (
            <div className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-[#1D4ED8]/95 text-white font-medium text-xs flex items-center gap-2 shadow-xl border border-blue-400/40">
              <Move className="w-4 h-4" />
              <span>
                Articulando:{' '}
                <strong>
                  {MANNEQUIN_JOINT_META[dragJointRef.current.jointKey]?.label || dragJointRef.current.jointKey}
                </strong>{' '}
                · Arraste para girar (Shift = inclinar)
              </span>
            </div>
          )}

          {!isDraggingJoint && hoveredJoint && (
            <div className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-[#0B0F17]/92 border border-blue-500/45 text-blue-200 font-medium text-xs flex items-center gap-2 shadow-lg">
              <Crosshair className="w-3.5 h-3.5 text-blue-400" />
              <span>
                Clique e arraste:{' '}
                <strong className="text-white">{hoveredJoint.label}</strong>
              </span>
            </div>
          )}

          <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-lg bg-[#0B0F17]/88 border border-white/10 text-[11px] text-white/90 pointer-events-none flex items-center gap-2 shadow-md">
            <Camera className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span>
              {directPoseActive
                ? 'Arraste juntas para posar · Fundo para orbitar · R: Câmera · G: Gizmo · M: Espelhar'
                : 'Arraste para orbitar · R: Câmera · G: Gizmo · M: Espelhar'}
            </span>
          </div>
        </div>

        {/* Right Articulation / Mass / Fingers / Objects / Lighting Panel */}
        <aside className="w-80 shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-col overflow-hidden text-xs">
          {/* Model Selector */}
          <div className="p-3 border-b border-[var(--cg-border)] flex items-center gap-1.5">
            <select
              value={selectedModel?.id || ''}
              onChange={(e) => setSelectedModelId(e.target.value)}
              aria-label="Selecionar modelo 3D"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
            >
              {sceneData.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.kind})
                </option>
              ))}
            </select>
            {selectedModel && sceneData.models.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const nextModels = sceneData.models.filter((m) => m.id !== selectedModel.id);
                  onUpdateScene({ ...sceneData, models: nextModels });
                  setSelectedModelId(nextModels[0]?.id || '');
                }}
                className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                title="Remover modelo selecionado"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sub-tabs */}
          <div className="grid grid-cols-5 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[11px]">
            {[
              { id: 'pose' as const, label: 'Pose' },
              { id: 'maos' as const, label: 'Dedos' },
              { id: 'massa' as const, label: 'Massa' },
              { id: 'objetos' as const, label: 'Posição' },
              { id: 'luz' as const, label: 'Luz' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInspectorTab(t.id)}
                className={`py-2 font-medium transition-colors ${
                  inspectorTab === t.id
                    ? 'bg-[var(--cg-surface)] text-[var(--cg-accent-text)] border-b-2 border-[var(--cg-accent)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
            {inspectorTab === 'pose' && selectedModel?.kind === 'mannequin' && (
              <>
                {activeJointKey && (
                  <div className="p-3 rounded-lg border-2 border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-xs text-[var(--cg-accent-text)] flex items-center gap-1.5">
                        <Crosshair className="w-3.5 h-3.5" />
                        <span>{MANNEQUIN_JOINT_META[activeJointKey]?.label || activeJointKey}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          updateModel(selectedModel.id, (m) => ({
                            ...m,
                            joints: { ...(m.joints || {}), [activeJointKey]: [0, 0, 0] },
                          }));
                        }}
                        className="text-[10px] px-2 py-0.5 rounded border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                      >
                        Zerar junta
                      </button>
                    </div>
                    {(['X (Flexão)', 'Y (Giro)', 'Z (Inclinação)'] as const).map((axisLabel, ai) => {
                      const rot = selectedModel.joints?.[activeJointKey] || [0, 0, 0];
                      return (
                        <label key={axisLabel} className="flex items-center gap-2 text-[11px] text-[var(--cg-ink)]">
                          <span className="w-20 truncate font-mono text-[10px] text-[var(--cg-ink-muted)]">
                            {axisLabel}
                          </span>
                          <input
                            type="range"
                            min={-2.4}
                            max={2.4}
                            step={0.05}
                            value={rot[ai]}
                            onChange={(e) => {
                              const nextRot: [number, number, number] = [...rot];
                              nextRot[ai] = Number(e.target.value);
                              const clamped = clampMannequinJoint(activeJointKey, nextRot);
                              updateModel(selectedModel.id, (m) => ({
                                ...m,
                                joints: { ...(m.joints || {}), [activeJointKey]: clamped },
                              }));
                            }}
                            className="flex-1 accent-[var(--cg-accent)]"
                          />
                          <span className="w-9 font-mono text-[10px] text-right text-[var(--cg-ink-muted)]">
                            {rot[ai].toFixed(2)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--cg-ink)]">
                    Estilo do Manequim Escultórico
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'realista', label: 'Realista', desc: 'Anatomia humana escultórica' },
                        { id: 'anime', label: 'Anime', desc: 'Proporções estilizadas' },
                        { id: 'animal', label: 'Animal', desc: 'Silhueta antropomórfica' },
                        { id: 'geometrico', label: 'Geométrico', desc: 'Blocos de referência' },
                      ] as const
                    ).map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setMannequinStyle(style.id)}
                        title={style.desc}
                        className={`px-2 py-1.5 rounded-md border text-[11px] text-left transition-colors ${
                          mannequinStyle === style.id
                            ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-semibold'
                            : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                        }`}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mocap Animation Player */}
                <div className="space-y-2 pt-2 border-t border-[var(--cg-border)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--cg-ink)] flex items-center gap-1">
                      <Activity className="w-3.5 h-3.5 text-[var(--cg-accent)]" /> Animação Mocap
                    </span>
                    {mocapPreset !== 'none' && (
                      <button
                        type="button"
                        onClick={() => setMocapPlaying((v) => !v)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--cg-accent)] text-white text-[10px]"
                      >
                        {mocapPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        {mocapPlaying ? 'Pausar' : 'Tocar'}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        ['none', 'Livre'],
                        ['idle', 'Idle'],
                        ['walk', 'Caminhada'],
                        ['run', 'Corrida'],
                        ['jump', 'Salto'],
                        ['combat', 'Combate'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setMocapPreset(id);
                          if (id === 'none') {
                            setMocapPlaying(false);
                          } else {
                            updateModel(selectedModel.id, (m) => ({
                              ...m,
                              joints: computeMocapJoints(id, mocapPhase),
                            }));
                          }
                        }}
                        className={`px-2 py-1 rounded-md border text-[10px] ${
                          mocapPreset === id
                            ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-semibold'
                            : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {mocapPreset !== 'none' && (
                    <label className="flex items-center gap-2 text-[10px] text-[var(--cg-ink-muted)]">
                      <span>Quadro</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={mocapPhase}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setMocapPlaying(false);
                          setMocapPhase(v);
                          updateModel(selectedModel.id, (m) => ({
                            ...m,
                            joints: computeMocapJoints(mocapPreset, v),
                          }));
                        }}
                        className="flex-1 accent-[var(--cg-accent)]"
                      />
                      <span className="font-mono tabular-nums w-8 text-right">{mocapPhase}%</span>
                    </label>
                  )}
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[var(--cg-border)]">
                  <div className="text-[11px] font-semibold text-[var(--cg-ink)]">
                    Poses rápidas
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(MANNEQUIN_BODY_PRESETS) as Array<keyof typeof MANNEQUIN_BODY_PRESETS>).map(
                      (preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setMocapPlaying(false);
                            setMocapPreset('none');
                            updateModel(selectedModel.id, (m) => ({
                              ...m,
                              joints: structuredClone(MANNEQUIN_BODY_PRESETS[preset]),
                            }));
                          }}
                          className="px-2.5 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] capitalize"
                        >
                          {preset}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-[var(--cg-border)]">
                  {JOINT_GROUPS.map((j) => {
                    const rot = selectedModel.joints?.[j.key] || [0, 0, 0];
                    const isActive = j.key === activeJointKey;
                    return (
                      <div
                        key={j.key}
                        onClick={() => setActiveJointKey(j.key)}
                        className={`space-y-1 p-2 rounded-lg cursor-pointer transition-all ${
                          isActive
                            ? 'bg-[var(--cg-surface)] border-2 border-[var(--cg-accent)] shadow-sm'
                            : 'bg-[var(--cg-surface-soft)] border border-transparent hover:border-[var(--cg-border)]'
                        }`}
                      >
                        <div className="font-medium text-[var(--cg-ink)] flex items-center justify-between">
                          <span>{j.label}</span>
                          {isActive && <span className="text-[10px] text-[var(--cg-accent-text)] font-semibold">Ativo</span>}
                        </div>
                        {(['X', 'Y', 'Z'] as const).map((axis, ai) => (
                          <label key={axis} className="flex items-center gap-2 text-[11px] text-[var(--cg-ink-muted)]">
                            <span className="w-3 font-mono">{axis}</span>
                            <input
                              type="range"
                              min={-2.4}
                              max={2.4}
                              step={0.05}
                              value={rot[ai]}
                              onChange={(e) => {
                                const nextRot: [number, number, number] = [...rot];
                                nextRot[ai] = Number(e.target.value);
                                updateModel(selectedModel.id, (m) => ({
                                  ...m,
                                  joints: { ...(m.joints || {}), [j.key]: nextRot },
                                }));
                              }}
                              className="flex-1 accent-[var(--cg-accent)]"
                            />
                          </label>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {inspectorTab === 'maos' && selectedModel?.kind === 'mannequin' && activeFingers && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHandSide('left')}
                    className={`py-1.5 rounded-lg border font-medium flex items-center justify-center gap-1.5 ${
                      handSide === 'left'
                        ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                        : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                    }`}
                  >
                    <Hand className="w-3.5 h-3.5" /> Mão Esquerda
                  </button>
                  <button
                    type="button"
                    onClick={() => setHandSide('right')}
                    className={`py-1.5 rounded-lg border font-medium flex items-center justify-center gap-1.5 ${
                      handSide === 'right'
                        ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                        : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                    }`}
                  >
                    <Hand className="w-3.5 h-3.5" /> Mão Direita
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--cg-ink)]">Gestos prontos</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(HAND_FINGER_PRESETS) as Array<keyof typeof HAND_FINGER_PRESETS>).map(
                      (preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            updateModel(selectedModel.id, (m) => ({
                              ...m,
                              ...(handSide === 'left'
                                ? { leftFingers: { ...HAND_FINGER_PRESETS[preset] } }
                                : { rightFingers: { ...HAND_FINGER_PRESETS[preset] } }),
                            }))
                          }
                          className="px-2.5 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] capitalize"
                        >
                          {preset}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[var(--cg-border)]">
                  {FINGER_NAMES.map((f) => (
                    <div key={f.key} className="space-y-1">
                      <label className="flex justify-between text-[var(--cg-ink-muted)]">
                        <span>{f.label}</span>
                        <span className="font-mono">{activeFingers[f.key]}°</span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={90}
                        value={activeFingers[f.key]}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          updateModel(selectedModel.id, (m) => ({
                            ...m,
                            ...(handSide === 'left'
                              ? {
                                  leftFingers: {
                                    ...(m.leftFingers || HAND_FINGER_PRESETS.relaxada),
                                    [f.key]: val,
                                  },
                                }
                              : {
                                  rightFingers: {
                                    ...(m.rightFingers || HAND_FINGER_PRESETS.relaxada),
                                    [f.key]: val,
                                  },
                                }),
                          }));
                        }}
                        className="w-full accent-[var(--cg-accent)]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {inspectorTab === 'massa' && selectedModel?.kind === 'mannequin' && (
              <div className="space-y-3">
                <div className="text-[11px] font-semibold text-[var(--cg-ink)]">
                  Massa e proporções anatômicas
                </div>
                {(
                  [
                    { key: 'torso', label: 'Massa do Tronco' },
                    { key: 'shoulders', label: 'Largura dos Ombros' },
                    { key: 'arms', label: 'Massa dos Braços' },
                    { key: 'hips', label: 'Massa do Quadril' },
                    { key: 'legs', label: 'Massa das Pernas' },
                    { key: 'head', label: 'Tamanho da Cabeça' },
                  ] as const
                ).map((item) => {
                  const val = selectedModel.mass?.[item.key] ?? 1;
                  return (
                    <div key={item.key} className="space-y-1">
                      <label className="flex justify-between text-[var(--cg-ink-muted)]">
                        <span>{item.label}</span>
                        <span className="font-mono">{Math.round(val * 100)}%</span>
                      </label>
                      <input
                        type="range"
                        min={0.6}
                        max={1.6}
                        step={0.05}
                        value={val}
                        onChange={(e) =>
                          updateModel(selectedModel.id, (m) => ({
                            ...m,
                            mass: {
                              torso: m.mass?.torso ?? 1,
                              shoulders: m.mass?.shoulders ?? 1,
                              arms: m.mass?.arms ?? 1,
                              legs: m.mass?.legs ?? 1,
                              hips: m.mass?.hips ?? 1,
                              head: m.mass?.head ?? 1,
                              [item.key]: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-[var(--cg-accent)]"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {(inspectorTab === 'objetos' ||
              (selectedModel?.kind !== 'mannequin' && (inspectorTab === 'pose' || inspectorTab === 'maos' || inspectorTab === 'massa'))) &&
              selectedModel && (
                <div className="space-y-3">
                  <div className="font-semibold text-[var(--cg-ink)]">
                    Transformação ({selectedModel.name})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['sphere', 'Esfera'],
                        ['cylinder', 'Cilindro'],
                        ['cone', 'Cone'],
                        ['torus', 'Toro'],
                        ['sword', 'Espada'],
                      ] as const
                    ).map(([kind, label]) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => addPrimitive(kind, label)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)] text-[11px]"
                      >
                        <Plus className="w-3 h-3" /> {label}
                      </button>
                    ))}
                  </div>

                  {(['X', 'Y', 'Z'] as const).map((axis, ai) => (
                    <label key={`pos-${axis}`} className="flex items-center gap-2 text-[var(--cg-ink-muted)]">
                      <span className="w-12">Pos {axis}</span>
                      <input
                        type="range"
                        min={-3}
                        max={3}
                        step={0.05}
                        value={selectedModel.position[ai]}
                        onChange={(e) => {
                          const p: [number, number, number] = [...selectedModel.position];
                          p[ai] = Number(e.target.value);
                          updateModel(selectedModel.id, (m) => ({ ...m, position: p }));
                        }}
                        className="flex-1 accent-[var(--cg-accent)]"
                      />
                    </label>
                  ))}

                  {(['X', 'Y', 'Z'] as const).map((axis, ai) => (
                    <label key={`rot-${axis}`} className="flex items-center gap-2 text-[var(--cg-ink-muted)]">
                      <span className="w-12">Rot {axis}</span>
                      <input
                        type="range"
                        min={-3.14}
                        max={3.14}
                        step={0.05}
                        value={selectedModel.rotation[ai]}
                        onChange={(e) => {
                          const r: [number, number, number] = [...selectedModel.rotation];
                          r[ai] = Number(e.target.value);
                          updateModel(selectedModel.id, (m) => ({ ...m, rotation: r }));
                        }}
                        className="flex-1 accent-[var(--cg-accent)]"
                      />
                    </label>
                  ))}

                  <label className="flex items-center justify-between text-[var(--cg-ink-muted)]">
                    <span>Escala global</span>
                    <input
                      type="range"
                      min={0.3}
                      max={2.5}
                      step={0.05}
                      value={selectedModel.scale[0]}
                      onChange={(e) => {
                        const s = Number(e.target.value);
                        updateModel(selectedModel.id, (m) => ({ ...m, scale: [s, s, s] }));
                      }}
                      className="w-40 accent-[var(--cg-accent)]"
                    />
                  </label>

                  <label className="flex items-center justify-between text-[var(--cg-ink-muted)]">
                    <span>Cor do material</span>
                    <input
                      type="color"
                      value={selectedModel.color}
                      onChange={(e) =>
                        updateModel(selectedModel.id, (m) => ({ ...m, color: e.target.value }))
                      }
                      className="w-8 h-7 rounded cursor-pointer"
                    />
                  </label>
                </div>
              )}

            {inspectorTab === 'luz' && (
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--cg-ink)]">
                  <Sun className="w-3.5 h-3.5 text-[#FBBF24]" />
                  <span>Iluminação e Cenário</span>
                </div>
                <label className="block space-y-1 text-[var(--cg-ink-muted)]">
                  <div className="flex justify-between">
                    <span>Ângulo horizontal (Azimute)</span>
                    <span className="font-mono">{sceneData.lightAzimuth}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={sceneData.lightAzimuth}
                    onChange={(e) =>
                      onUpdateScene({ ...sceneData, lightAzimuth: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--cg-accent)]"
                  />
                </label>

                <label className="block space-y-1 text-[var(--cg-ink-muted)]">
                  <div className="flex justify-between">
                    <span>Elevação da luz</span>
                    <span className="font-mono">{sceneData.lightElevation}°</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={89}
                    value={sceneData.lightElevation}
                    onChange={(e) =>
                      onUpdateScene({ ...sceneData, lightElevation: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--cg-accent)]"
                  />
                </label>

                <label className="block space-y-1 text-[var(--cg-ink-muted)]">
                  <div className="flex justify-between">
                    <span>Intensidade</span>
                    <span className="font-mono">{sceneData.lightIntensity.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={3.0}
                    step={0.1}
                    value={sceneData.lightIntensity}
                    onChange={(e) =>
                      onUpdateScene({ ...sceneData, lightIntensity: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--cg-accent)]"
                  />
                </label>

                {/* 3-Point Kelvin Temperatures & Fill/Rim Intensities */}
                <div className="pt-2.5 border-t border-[var(--cg-border)] space-y-2.5">
                  <div className="text-[11px] font-semibold text-[var(--cg-ink)]">
                    3 Luzes Kelvin (Key · Fill · Rim)
                  </div>
                  <label className="block space-y-1 text-[var(--cg-ink-muted)]">
                    <div className="flex justify-between">
                      <span>Key Temp</span>
                      <span className="font-mono">{sceneData.keyLightTemp ?? 5500}K</span>
                    </div>
                    <input
                      type="range"
                      min={2700}
                      max={9500}
                      step={100}
                      value={sceneData.keyLightTemp ?? 5500}
                      onChange={(e) =>
                        onUpdateScene({ ...sceneData, keyLightTemp: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--cg-accent)]"
                    />
                  </label>
                  <label className="block space-y-1 text-[var(--cg-ink-muted)]">
                    <div className="flex justify-between">
                      <span>Fill (Preenchimento)</span>
                      <span className="font-mono">
                        {(sceneData.fillLightIntensity ?? 0.55).toFixed(2)} · {sceneData.fillLightTemp ?? 6500}K
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.05}
                        value={sceneData.fillLightIntensity ?? 0.55}
                        onChange={(e) =>
                          onUpdateScene({ ...sceneData, fillLightIntensity: Number(e.target.value) })
                        }
                        aria-label="Intensidade da luz Fill"
                        className="w-full accent-[var(--cg-accent)]"
                      />
                      <input
                        type="range"
                        min={2700}
                        max={9500}
                        step={100}
                        value={sceneData.fillLightTemp ?? 6500}
                        onChange={(e) =>
                          onUpdateScene({ ...sceneData, fillLightTemp: Number(e.target.value) })
                        }
                        aria-label="Temperatura Kelvin da luz Fill"
                        className="w-full accent-[var(--cg-accent)]"
                      />
                    </div>
                  </label>
                  <label className="block space-y-1 text-[var(--cg-ink-muted)]">
                    <div className="flex justify-between">
                      <span>Rim (Contraluz)</span>
                      <span className="font-mono">
                        {(sceneData.rimLightIntensity ?? 0.72).toFixed(2)} · {sceneData.rimLightTemp ?? 8000}K
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="range"
                        min={0}
                        max={2.4}
                        step={0.05}
                        value={sceneData.rimLightIntensity ?? 0.72}
                        onChange={(e) =>
                          onUpdateScene({ ...sceneData, rimLightIntensity: Number(e.target.value) })
                        }
                        aria-label="Intensidade da luz Rim"
                        className="w-full accent-[var(--cg-accent)]"
                      />
                      <input
                        type="range"
                        min={2700}
                        max={9500}
                        step={100}
                        value={sceneData.rimLightTemp ?? 8000}
                        onChange={(e) =>
                          onUpdateScene({ ...sceneData, rimLightTemp: Number(e.target.value) })
                        }
                        aria-label="Temperatura Kelvin da luz Rim"
                        className="w-full accent-[var(--cg-accent)]"
                      />
                    </div>
                  </label>
                </div>

                <label className="flex items-center justify-between text-[var(--cg-ink-muted)] pt-2">
                  <span>Cor de fundo</span>
                  <input
                    type="color"
                    value={sceneData.bgColor}
                    onChange={(e) => onUpdateScene({ ...sceneData, bgColor: e.target.value })}
                    className="w-8 h-7 rounded cursor-pointer"
                  />
                </label>

                {/* Camera FOV, Presets & Saved Angles */}
                <div className="pt-3 border-t border-[var(--cg-border)] space-y-2.5">
                  <div className="flex items-center justify-between font-semibold text-[var(--cg-ink)]">
                    <span className="flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-[var(--cg-accent)]" /> Câmera &amp; FOV
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const cam = cameraRef.current;
                        const ctrl = controlsRef.current;
                        if (!cam || !ctrl) return;
                        setSavedCameras((prev) => [
                          ...prev,
                          {
                            id: generateId('cam'),
                            label: `Ângulo ${prev.length + 1}`,
                            position: [cam.position.x, cam.position.y, cam.position.z],
                            target: [ctrl.target.x, ctrl.target.y, ctrl.target.z],
                            fov: cameraFov,
                          },
                        ]);
                        onNotify('Ângulo de câmera salvo.');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--cg-border)] text-[10px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                    >
                      <Bookmark className="w-3 h-3" /> Salvar ângulo
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {CAMERA_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyCameraPreset(preset)}
                        className="px-2 py-1 rounded border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[10px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <label className="block space-y-1 text-[var(--cg-ink-muted)]">
                    <div className="flex justify-between">
                      <span>Campo de Visão (FOV)</span>
                      <span className="font-mono tabular-nums">{cameraFov}°</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={95}
                      value={cameraFov}
                      onChange={(e) => setCameraFov(Number(e.target.value))}
                      className="w-full accent-[var(--cg-accent)]"
                    />
                  </label>
                  {savedCameras.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {savedCameras.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => {
                            const cam = cameraRef.current;
                            const ctrl = controlsRef.current;
                            if (!cam || !ctrl) return;
                            cam.position.set(...slot.position);
                            ctrl.target.set(...slot.target);
                            setCameraFov(slot.fov);
                            ctrl.update();
                            requestRender();
                          }}
                          className="px-2 py-1 rounded border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[10px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2D Reference Image Plane */}
                <div className="pt-3 border-t border-[var(--cg-border)] space-y-2">
                  <div className="flex items-center justify-between font-semibold text-[var(--cg-ink)]">
                    <span className="flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-[var(--cg-accent)]" /> Plano de Referência 2D
                    </span>
                    {refPlaneUrl && (
                      <button
                        type="button"
                        onClick={() => setRefPlaneUrl(null)}
                        className="text-[10px] text-[#FCA5A5] hover:underline"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => refPlaneFileRef.current?.click()}
                    className="w-full py-1.5 rounded-lg border border-dashed border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-[11px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                  >
                    {refPlaneUrl ? 'Trocar imagem de referência' : '+ Importar imagem para o fundo 3D'}
                  </button>
                  <input
                    ref={refPlaneFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') setRefPlaneUrl(reader.result);
                        };
                        reader.readAsDataURL(f);
                      }
                      e.target.value = '';
                    }}
                  />
                  {refPlaneUrl && (
                    <label className="flex items-center justify-between gap-2 text-[var(--cg-ink-muted)]">
                      <span>Opacidade do plano</span>
                      <input
                        type="range"
                        min={0.15}
                        max={1}
                        step={0.05}
                        value={refPlaneOpacity}
                        onChange={(e) => setRefPlaneOpacity(Number(e.target.value))}
                        className="w-32 accent-[var(--cg-accent)]"
                      />
                    </label>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
