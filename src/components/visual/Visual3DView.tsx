import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  Box,
  Camera,
  Download,
  Hand,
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
  cloneScene3D,
  createMannequinInstance,
  HAND_FINGER_PRESETS,
  MANNEQUIN_BODY_PRESETS,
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

function buildMannequinObject(inst: Scene3DModelInstance): THREE.Group {
  const root = new THREE.Group();
  const mass = inst.mass || { torso: 1, shoulders: 1, arms: 1, legs: 1, hips: 1, head: 1 };
  const joints = inst.joints || MANNEQUIN_BODY_PRESETS.neutro;
  const mat = new THREE.MeshStandardMaterial({
    color: inst.color || '#D8C7B6',
    roughness: 0.45,
    metalness: 0.08,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: '#6E7A8E',
    roughness: 0.35,
    metalness: 0.25,
  });

  const applyJoint = (obj: THREE.Object3D, key: string) => {
    const rot = joints[key] || [0, 0, 0];
    obj.rotation.set(rot[0], rot[1], rot[2]);
  };

  // Pelvis anchor at hip height (0.95m)
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 0.95, 0);
  root.add(pelvisPivot);

  const pelvisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * mass.hips, 0.12 * mass.hips, 0.16, 12),
    mat
  );
  pelvisPivot.add(pelvisMesh);

  // Spine -> Chest -> Neck -> Head
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, 0.08, 0);
  applyJoint(spineGroup, 'spine');
  pelvisPivot.add(spineGroup);

  const waistSphere = new THREE.Mesh(new THREE.SphereGeometry(0.08 * mass.torso, 12, 10), jointMat);
  spineGroup.add(waistSphere);

  const chestMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * mass.shoulders, 0.13 * mass.torso, 0.36, 14),
    mat
  );
  chestMesh.position.set(0, 0.24, 0);
  spineGroup.add(chestMesh);

  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.45, 0);
  applyJoint(neckGroup, 'neck');
  spineGroup.add(neckGroup);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.1, 10), jointMat);
  neckMesh.position.set(0, 0.04, 0);
  neckGroup.add(neckMesh);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115 * mass.head, 16, 14), mat);
  headMesh.scale.set(0.86, 1.08, 0.94);
  headMesh.position.set(0, 0.18, 0);
  neckGroup.add(headMesh);

  // Brow marker to make facing direction immediately readable
  const visorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.13 * mass.head, 0.025 * mass.head, 0.04 * mass.head),
    jointMat
  );
  visorMesh.position.set(0, 0.19, 0.095 * mass.head);
  neckGroup.add(visorMesh);

  // Build Arms + Detailed 5-Finger Articulated Hands
  const buildArm = (side: 'left' | 'right') => {
    const sign = side === 'left' ? 1 : -1;
    const shoulderKey = side === 'left' ? 'leftShoulder' : 'rightShoulder';
    const elbowKey = side === 'left' ? 'leftElbow' : 'rightElbow';
    const wristKey = side === 'left' ? 'leftWrist' : 'rightWrist';
    const fingers = side === 'left' ? inst.leftFingers : inst.rightFingers;

    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sign * 0.21 * mass.shoulders, 0.39, 0);
    applyJoint(shoulderPivot, shoulderKey);
    spineGroup.add(shoulderPivot);

    shoulderPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.055 * mass.arms, 12, 10), jointMat));

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046 * mass.arms, 0.038 * mass.arms, 0.26, 10),
      mat
    );
    upperArm.position.set(0, -0.14, 0);
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.28, 0);
    applyJoint(elbowPivot, elbowKey);
    shoulderPivot.add(elbowPivot);

    elbowPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.042 * mass.arms, 10, 10), jointMat));

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04 * mass.arms, 0.031 * mass.arms, 0.24, 10),
      mat
    );
    forearm.position.set(0, -0.13, 0);
    elbowPivot.add(forearm);

    const wristPivot = new THREE.Group();
    wristPivot.position.set(0, -0.26, 0);
    applyJoint(wristPivot, wristKey);
    elbowPivot.add(wristPivot);

    wristPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.028 * mass.arms, 8, 8), jointMat));

    // Palm
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.075, 0.068), mat);
    palm.position.set(0, -0.04, 0);
    wristPivot.add(palm);

    // 5 articulated fingers (proximal + distal phalanx curl)
    const fingerSpecs: Array<{
      key: keyof MannequinFingerCurl;
      offset: [number, number, number];
      len: number;
      isThumb?: boolean;
    }> = [
      { key: 'polegar', offset: [0, -0.02, 0.038], len: 0.032, isThumb: true },
      { key: 'indicador', offset: [0, -0.08, 0.024], len: 0.044 },
      { key: 'medio', offset: [0, -0.082, 0.008], len: 0.048 },
      { key: 'anelar', offset: [0, -0.08, -0.009], len: 0.043 },
      { key: 'minimo', offset: [0, -0.076, -0.025], len: 0.035 },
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

      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.006, f.len * 0.55, 6), mat);
      seg1.position.set(0, -f.len * 0.28, 0);
      basePivot.add(seg1);

      const midPivot = new THREE.Group();
      midPivot.position.set(0, -f.len * 0.56, 0);
      midPivot.rotation.set(0, 0, -sign * curlRad * 0.95);
      basePivot.add(midPivot);

      const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, f.len * 0.45, 6), mat);
      seg2.position.set(0, -f.len * 0.22, 0);
      midPivot.add(seg2);
    });
  };

  buildArm('left');
  buildArm('right');

  // Build Legs
  const buildLeg = (side: 'left' | 'right') => {
    const sign = side === 'left' ? 1 : -1;
    const hipKey = side === 'left' ? 'leftHip' : 'rightHip';
    const kneeKey = side === 'left' ? 'leftKnee' : 'rightKnee';
    const ankleKey = side === 'left' ? 'leftAnkle' : 'rightAnkle';

    const hipPivot = new THREE.Group();
    hipPivot.position.set(sign * 0.1 * mass.hips, -0.06, 0);
    applyJoint(hipPivot, hipKey);
    pelvisPivot.add(hipPivot);

    hipPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.065 * mass.legs, 12, 10), jointMat));

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068 * mass.legs, 0.052 * mass.legs, 0.38, 12),
      mat
    );
    thigh.position.set(0, -0.21, 0);
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.42, 0);
    applyJoint(kneePivot, kneeKey);
    hipPivot.add(kneePivot);

    kneePivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.052 * mass.legs, 10, 10), jointMat));

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052 * mass.legs, 0.036 * mass.legs, 0.38, 12),
      mat
    );
    shin.position.set(0, -0.2, 0);
    kneePivot.add(shin);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.41, 0);
    applyJoint(anklePivot, ankleKey);
    kneePivot.add(anklePivot);

    anklePivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.036 * mass.legs, 8, 8), jointMat));

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08 * mass.legs, 0.05, 0.19), mat);
    foot.position.set(0, -0.03, 0.045);
    anklePivot.add(foot);
  };

  buildLeg('left');
  buildLeg('right');

  return root;
}

function buildPrimitiveObject(inst: Scene3DModelInstance): THREE.Object3D {
  const mat = new THREE.MeshStandardMaterial({
    color: inst.color || '#94A3B8',
    roughness: 0.4,
    metalness: 0.15,
  });
  switch (inst.kind) {
    case 'sphere':
      return new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 18), mat);
    case 'cylinder':
      return new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 20), mat);
    case 'cone':
      return new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 20), mat);
    case 'torus':
      return new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.12, 16, 32), mat);
    case 'sword': {
      const grp = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.02), mat);
      blade.position.y = 0.55;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.05), mat);
      guard.position.y = 0.1;
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 10), mat);
      grp.add(blade, guard, hilt);
      return grp;
    }
    case 'box':
    default:
      return new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), mat);
  }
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

  const mountRef = useRef<HTMLDivElement>(null);
  const externalFileRef = useRef<HTMLInputElement>(null);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const renderRequestedRef = useRef(false);
  const externalCacheRef = useRef<Map<string, THREE.Object3D>>(new Map());

  const selectedModel = useMemo(
    () => sceneData.models.find((m) => m.id === selectedModelId) || sceneData.models[0] || null,
    [sceneData.models, selectedModelId]
  );

  const requestRender = useCallback(() => {
    if (renderRequestedRef.current) return;
    renderRequestedRef.current = true;
    requestAnimationFrame(() => {
      renderRequestedRef.current = false;
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (renderer && scene && camera) {
        renderer.render(scene, camera);
      }
    });
  }, []);

  // Initialize Three.js WebGL stage once with software-renderer & headless safety
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL indisponível neste dispositivo.');
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const glRendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftware = /swiftshader|llvmpipe|softpipe|microsoft basic/i.test(glRendererStr);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftware ? 1.25 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftware;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 480);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sceneData.bgColor || '#10141C');
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 480),
      0.1,
      100
    );
    camera.position.set(...sceneData.cameraPosition);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false; // clean on-demand rendering
    controls.target.set(...sceneData.cameraTarget);
    controls.update();
    controls.addEventListener('change', requestRender);
    controlsRef.current = controls;

    // Ground Grid + Matte Reference Disc
    const grid = new THREE.GridHelper(10, 20, '#334155', '#1E293B');
    scene.add(grid);

    const hemi = new THREE.HemisphereLight('#E2E8F0', '#1E293B', 0.65);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight('#FFFFFF', sceneData.lightIntensity || 1.4);
    if (!isSoftware) dirLight.castShadow = true;
    scene.add(dirLight);
    dirLightRef.current = dirLight;

    const modelsGroup = new THREE.Group();
    scene.add(modelsGroup);
    modelGroupRef.current = modelsGroup;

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
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Scene Lighting, Background, and Articulated Models whenever sceneData updates
  useEffect(() => {
    const scene = sceneRef.current;
    const grp = modelGroupRef.current;
    const light = dirLightRef.current;
    if (!scene || !grp || !light) return;

    scene.background = new THREE.Color(sceneData.bgColor || '#10141C');
    const az = (sceneData.lightAzimuth * Math.PI) / 180;
    const el = (sceneData.lightElevation * Math.PI) / 180;
    const r = 6;
    light.position.set(
      r * Math.cos(el) * Math.sin(az),
      r * Math.sin(el),
      r * Math.cos(el) * Math.cos(az)
    );
    light.intensity = sceneData.lightIntensity;

    // Clear previous model meshes & rebuild cleanly
    while (grp.children.length > 0) {
      const child = grp.children[0];
      grp.remove(child);
    }

    let cancelled = false;
    (async () => {
      for (const inst of sceneData.models) {
        let obj: THREE.Object3D | null = null;
        if (inst.kind === 'mannequin') {
          obj = buildMannequinObject(inst);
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
                  // Auto-normalize scale to ~1.8m height at origin
                  const box = new THREE.Box3().setFromObject(obj);
                  const size = new THREE.Vector3();
                  const center = new THREE.Vector3();
                  box.getSize(size);
                  box.getCenter(center);
                  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
                  const normScale = 1.6 / maxDim;
                  const wrap = new THREE.Group();
                  obj.scale.setScalar(normScale);
                  obj.position.set(-center.x * normScale, -box.min.y * normScale, -center.z * normScale);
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
        }
      }
      if (!cancelled) requestRender();
    })();

    return () => {
      cancelled = true;
    };
  }, [sceneData, requestRender]);

  const updateModel = (id: string, updater: (m: Scene3DModelInstance) => Scene3DModelInstance) => {
    onUpdateScene({
      ...sceneData,
      models: sceneData.models.map((m) => (m.id === id ? updater(m) : m)),
      updatedAt: new Date().toISOString(),
    });
  };

  const addPrimitive = (kind: Scene3DModelInstance['kind'], label: string) => {
    const inst: Scene3DModelInstance =
      kind === 'mannequin'
        ? { ...createMannequinInstance(label), position: [sceneData.models.length * 0.7, 0, 0] }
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

  const handleSaveToGallery = async (downloadOnly = false) => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;

    setSaving(true);
    try {
      renderer.render(scene, camera);
      const canvas = renderer.domElement;
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) return;

      if (downloadOnly) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${sceneData.name || 'referencia-3d'}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        return;
      }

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
    <div className="h-full flex flex-col overflow-hidden bg-[var(--cg-bg)]">
      {/* Top Action Bar */}
      <div className="px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={sceneData.name}
            onChange={(e) => onUpdateScene({ ...sceneData, name: e.target.value })}
            aria-label="Nome da cena 3D"
            className="w-44 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
          />
          <button
            type="button"
            onClick={() => addPrimitive('mannequin', `Manequim ${sceneData.models.length + 1}`)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <User className="w-3.5 h-3.5" />
            <span>+ Manequim</span>
          </button>
          <button
            type="button"
            onClick={() => addPrimitive('box', 'Bloco')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <Box className="w-3.5 h-3.5" />
            <span>+ Objeto</span>
          </button>
          <button
            type="button"
            onClick={() => externalFileRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Importar .OBJ / .GLB</span>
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
              const cam = cameraRef.current;
              const ctrl = controlsRef.current;
              if (cam && ctrl) {
                cam.position.set(2.4, 2.0, 3.6);
                ctrl.target.set(0, 1.05, 0);
                ctrl.update();
                requestRender();
              }
            }}
            title="Resetar câmera"
            className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveToGallery(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PNG</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveToGallery(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Salvando...' : 'Salvar na Galeria (Editável 3D)'}</span>
          </button>
        </div>
      </div>

      {/* Main 3D Viewport + Rigging & Mass Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className="flex-1 relative min-w-0 bg-[#10141C]">
          {webglError ? (
            <div className="h-full flex items-center justify-center text-xs text-[#FCA5A5] p-6">
              {webglError}
            </div>
          ) : (
            <div ref={mountRef} className="w-full h-full" />
          )}

          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 text-[11px] text-white/80 pointer-events-none flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span>Arraste para girar · Scroll para zoom · Botão direito para mover</span>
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
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--cg-ink)]">
                    Poses rápidas
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(MANNEQUIN_BODY_PRESETS) as Array<keyof typeof MANNEQUIN_BODY_PRESETS>).map(
                      (preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            updateModel(selectedModel.id, (m) => ({
                              ...m,
                              joints: structuredClone(MANNEQUIN_BODY_PRESETS[preset]),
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

                <div className="space-y-3 pt-2 border-t border-[var(--cg-border)]">
                  {JOINT_GROUPS.map((j) => {
                    const rot = selectedModel.joints?.[j.key] || [0, 0, 0];
                    return (
                      <div key={j.key} className="space-y-1 p-2 rounded-lg bg-[var(--cg-surface-soft)]">
                        <div className="font-medium text-[var(--cg-ink)]">{j.label}</div>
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

                <label className="flex items-center justify-between text-[var(--cg-ink-muted)] pt-2">
                  <span>Cor de fundo</span>
                  <input
                    type="color"
                    value={sceneData.bgColor}
                    onChange={(e) => onUpdateScene({ ...sceneData, bgColor: e.target.value })}
                    className="w-8 h-7 rounded cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
