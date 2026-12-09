import type {
  GalleryMediaItem,
  MannequinFingerCurl,
  MoodBoard,
  Scene3DData,
  Scene3DModelInstance,
  VisualRecentFile,
} from '../types/vault';

export type VisualFormatMode = 'raster' | 'vector';

/**
 * Determines whether a file enables raster/PhotoCraft tools or SVG/VectorCraft tools.
 * PNG/JPG/WebP strictly disable SVG/vector editing tools.
 */
export function detectVisualFormatMode(input?: {
  mimeType?: string;
  name?: string;
  hasVectorShapes?: boolean;
}): VisualFormatMode {
  if (!input) return 'raster';
  const mime = (input.mimeType || '').toLowerCase();
  const name = (input.name || '').toLowerCase();
  if (mime.includes('svg') || name.endsWith('.svg')) {
    return 'vector';
  }
  if (mime.startsWith('image/') && !mime.includes('svg')) {
    return 'raster';
  }
  if (/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(name)) {
    return 'raster';
  }
  return input.hasVectorShapes ? 'vector' : 'raster';
}

export function canRestore3DFromGalleryItem(item?: Partial<GalleryMediaItem> | null): boolean {
  return Boolean(
    item?.scene3dData &&
      typeof item.scene3dData === 'object' &&
      Array.isArray(item.scene3dData.models) &&
      item.scene3dData.models.length > 0
  );
}

export function cloneScene3D(scene: Scene3DData): Scene3DData {
  return structuredClone(scene);
}

export function serializeScene3D(scene: Scene3DData): string {
  return JSON.stringify(scene);
}

export function deserializeScene3D(raw: string): Scene3DData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<Scene3DData>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.models)) return null;
    return {
      id: typeof parsed.id === 'string' ? parsed.id : `s3d_${Date.now()}`,
      name: typeof parsed.name === 'string' ? parsed.name : 'Cena 3D',
      bgColor: typeof parsed.bgColor === 'string' ? parsed.bgColor : '#10141C',
      lightAzimuth: typeof parsed.lightAzimuth === 'number' ? parsed.lightAzimuth : 42,
      lightElevation: typeof parsed.lightElevation === 'number' ? parsed.lightElevation : 55,
      lightIntensity: typeof parsed.lightIntensity === 'number' ? parsed.lightIntensity : 1.4,
      cameraPosition:
        Array.isArray(parsed.cameraPosition) && parsed.cameraPosition.length === 3
          ? (parsed.cameraPosition as [number, number, number])
          : [2.4, 2.0, 3.6],
      cameraTarget:
        Array.isArray(parsed.cameraTarget) && parsed.cameraTarget.length === 3
          ? (parsed.cameraTarget as [number, number, number])
          : [0, 1.05, 0],
      models: parsed.models,
      previewDataUrl: parsed.previewDataUrl,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export const HAND_FINGER_PRESETS: Record<
  'aberta' | 'relaxada' | 'punho' | 'apontar' | 'vitoria' | 'segurar',
  MannequinFingerCurl
> = {
  aberta: { polegar: 0, indicador: 0, medio: 0, anelar: 0, minimo: 0 },
  relaxada: { polegar: 16, indicador: 14, medio: 20, anelar: 26, minimo: 30 },
  punho: { polegar: 68, indicador: 82, medio: 86, anelar: 88, minimo: 88 },
  apontar: { polegar: 48, indicador: 0, medio: 78, anelar: 84, minimo: 84 },
  vitoria: { polegar: 52, indicador: 0, medio: 0, anelar: 82, minimo: 84 },
  segurar: { polegar: 42, indicador: 52, medio: 56, anelar: 62, minimo: 66 },
};

export const MANNEQUIN_BODY_PRESETS: Record<
  'neutro' | 'heroico' | 'corrida' | 'guarda' | 'sentado',
  Record<string, [number, number, number]>
> = {
  neutro: {
    neck: [0, 0, 0],
    spine: [0, 0, 0],
    leftShoulder: [0, 0, 0.14],
    leftElbow: [0, 0, 0.12],
    leftWrist: [0, 0, 0],
    rightShoulder: [0, 0, -0.14],
    rightElbow: [0, 0, -0.12],
    rightWrist: [0, 0, 0],
    leftHip: [0, 0, 0.04],
    leftKnee: [0, 0, 0],
    leftAnkle: [0, 0, 0],
    rightHip: [0, 0, -0.04],
    rightKnee: [0, 0, 0],
    rightAnkle: [0, 0, 0],
  },
  heroico: {
    neck: [0.05, -0.22, 0],
    spine: [-0.08, 0.14, 0],
    leftShoulder: [0.18, 0, 0.35],
    leftElbow: [-0.65, 0, 0.2],
    leftWrist: [0, 0, 0.1],
    rightShoulder: [-0.28, 0.1, -0.45],
    rightElbow: [-0.85, 0, -0.18],
    rightWrist: [0, 0, -0.12],
    leftHip: [-0.24, 0.08, 0.14],
    leftKnee: [0.32, 0, 0],
    leftAnkle: [-0.1, 0, 0],
    rightHip: [0.22, -0.08, -0.14],
    rightKnee: [0.14, 0, 0],
    rightAnkle: [-0.1, 0, 0],
  },
  corrida: {
    neck: [0.12, 0, 0],
    spine: [0.22, 0.16, 0],
    leftShoulder: [-0.75, 0, 0.14],
    leftElbow: [-1.15, 0, 0],
    leftWrist: [0, 0, 0],
    rightShoulder: [0.68, 0, -0.14],
    rightElbow: [-1.1, 0, 0],
    rightWrist: [0, 0, 0],
    leftHip: [0.78, 0, 0.04],
    leftKnee: [-0.92, 0, 0],
    leftAnkle: [0.2, 0, 0],
    rightHip: [-0.68, 0, -0.04],
    rightKnee: [-0.45, 0, 0],
    rightAnkle: [-0.2, 0, 0],
  },
  guarda: {
    neck: [-0.05, 0.25, 0],
    spine: [0.14, -0.24, 0],
    leftShoulder: [-0.95, 0.45, 0.22],
    leftElbow: [-1.35, 0, 0],
    leftWrist: [0.15, 0, 0],
    rightShoulder: [-0.78, -0.35, -0.18],
    rightElbow: [-1.45, 0, 0],
    rightWrist: [-0.15, 0, 0],
    leftHip: [0.42, 0.15, 0.16],
    leftKnee: [-0.52, 0, 0],
    leftAnkle: [0.12, 0, 0],
    rightHip: [-0.32, -0.15, -0.16],
    rightKnee: [-0.38, 0, 0],
    rightAnkle: [0.1, 0, 0],
  },
  sentado: {
    neck: [0.06, 0, 0],
    spine: [-0.06, 0, 0],
    leftShoulder: [0.2, 0, 0.2],
    leftElbow: [-0.7, 0, 0.12],
    leftWrist: [0, 0, 0],
    rightShoulder: [0.2, 0, -0.2],
    rightElbow: [-0.7, 0, -0.12],
    rightWrist: [0, 0, 0],
    leftHip: [1.45, 0, 0.12],
    leftKnee: [-1.42, 0, 0],
    leftAnkle: [0.05, 0, 0],
    rightHip: [1.45, 0, -0.12],
    rightKnee: [-1.42, 0, 0],
    rightAnkle: [0.05, 0, 0],
  },
};

export function pushVisualRecentFile(
  list: VisualRecentFile[],
  entry: Omit<VisualRecentFile, 'id' | 'openedAt'>
): VisualRecentFile[] {
  const filtered = list.filter(
    (item) => !(item.tool === entry.tool && item.targetId === entry.targetId)
  );
  return [
    {
      ...entry,
      id: `vrf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      openedAt: new Date().toISOString(),
    },
    ...filtered,
  ].slice(0, 12);
}

export function findMoodBoardPath(boards: MoodBoard[], boardId: string): MoodBoard[] {
  const path: MoodBoard[] = [];
  const seen = new Set<string>();
  let cur: MoodBoard | undefined = boards.find((b) => b.id === boardId);
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    path.unshift(cur);
    cur = cur.parentBoardId ? boards.find((b) => b.id === cur?.parentBoardId) : undefined;
  }
  return path;
}

export function createMannequinInstance(name = 'Manequim'): Scene3DModelInstance {
  return {
    id: `m3d_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    kind: 'mannequin',
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: '#D8C7B6',
    mass: { torso: 1, shoulders: 1, arms: 1, legs: 1, hips: 1, head: 1 },
    joints: structuredClone(MANNEQUIN_BODY_PRESETS.neutro),
    leftFingers: { ...HAND_FINGER_PRESETS.relaxada },
    rightFingers: { ...HAND_FINGER_PRESETS.relaxada },
  };
}
