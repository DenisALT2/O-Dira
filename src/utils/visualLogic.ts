import type {
  GalleryMediaItem,
  KritaBrushPresetId,
  MannequinFingerCurl,
  MoodBoard,
  Scene3DData,
  Scene3DModelInstance,
  VisualRecentFile,
} from '../types/vault';

export type VisualFormatMode = 'raster' | 'vector';

export interface KritaBrushPresetMeta {
  id: KritaBrushPresetId;
  label: string;
  hardness: number; // 0..100
  flow: number; // 1..100
  spacing: number; // 0.05..0.5
  taper: boolean;
  jitter: number; // 0..1
  tipShape: 'round' | 'flat' | 'grain';
  blendMode?: GlobalCompositeOperation;
}

export const KRITA_BRUSH_PRESETS: KritaBrushPresetMeta[] = [
  { id: 'hard_round', label: 'Redondo Duro', hardness: 92, flow: 100, spacing: 0.12, taper: false, jitter: 0, tipShape: 'round' },
  { id: 'airbrush_soft', label: 'Aerógrafo Suave', hardness: 12, flow: 45, spacing: 0.1, taper: false, jitter: 0, tipShape: 'round' },
  { id: 'ink_pen', label: 'Caneta Nanquim', hardness: 100, flow: 100, spacing: 0.08, taper: true, jitter: 0, tipShape: 'round' },
  { id: 'pencil_grain', label: 'Lápis Grafite', hardness: 74, flow: 72, spacing: 0.14, taper: true, jitter: 0.35, tipShape: 'grain' },
  { id: 'marker_flat', label: 'Marcador Chanfrado', hardness: 86, flow: 65, spacing: 0.08, taper: false, jitter: 0, tipShape: 'flat' },
  { id: 'watercolor_wet', label: 'Aquarela Úmida', hardness: 26, flow: 42, spacing: 0.14, taper: true, jitter: 0.16, tipShape: 'round' },
  { id: 'glow_fx', label: 'Brilho / Neon FX', hardness: 22, flow: 70, spacing: 0.1, taper: false, jitter: 0, tipShape: 'round', blendMode: 'lighter' },
  { id: 'smudge', label: 'Esfumar / Mistura', hardness: 35, flow: 55, spacing: 0.12, taper: false, jitter: 0.05, tipShape: 'round' },
];

export const MANNEQUIN_JOINT_META: Record<
  string,
  { label: string; min: [number, number, number]; max: [number, number, number]; dragAxisOrder: ['x' | 'y', 'x' | 'y'] }
> = {
  neck: { label: 'Pescoço & Cabeça', min: [-0.7, -1.2, -0.5], max: [0.8, 1.2, 0.5], dragAxisOrder: ['y', 'x'] },
  spine: { label: 'Tronco / Coluna', min: [-0.65, -1.1, -0.55], max: [0.95, 1.1, 0.55], dragAxisOrder: ['y', 'x'] },
  leftShoulder: { label: 'Ombro Esquerdo', min: [-2.7, -1.6, -0.5], max: [2.4, 1.6, 2.8], dragAxisOrder: ['y', 'x'] },
  leftElbow: { label: 'Cotovelo Esquerdo', min: [-2.55, -0.4, -0.4], max: [0.2, 0.4, 0.6], dragAxisOrder: ['y', 'x'] },
  leftWrist: { label: 'Punho Esquerdo', min: [-1.2, -1.1, -1.1], max: [1.2, 1.1, 1.1], dragAxisOrder: ['y', 'x'] },
  rightShoulder: { label: 'Ombro Direito', min: [-2.7, -1.6, -2.8], max: [2.4, 1.6, 0.5], dragAxisOrder: ['y', 'x'] },
  rightElbow: { label: 'Cotovelo Direito', min: [-2.55, -0.4, -0.6], max: [0.2, 0.4, 0.4], dragAxisOrder: ['y', 'x'] },
  rightWrist: { label: 'Punho Direito', min: [-1.2, -1.1, -1.1], max: [1.2, 1.1, 1.1], dragAxisOrder: ['y', 'x'] },
  leftHip: { label: 'Quadril / Coxa Esq.', min: [-1.8, -0.9, -0.4], max: [2.1, 0.9, 1.3], dragAxisOrder: ['y', 'x'] },
  leftKnee: { label: 'Joelho Esquerdo', min: [-2.45, -0.25, -0.25], max: [0.3, 0.25, 0.25], dragAxisOrder: ['y', 'x'] },
  leftAnkle: { label: 'Tornozelo Esquerdo', min: [-0.95, -0.5, -0.5], max: [0.95, 0.5, 0.5], dragAxisOrder: ['y', 'x'] },
  rightHip: { label: 'Quadril / Coxa Dir.', min: [-1.8, -0.9, -1.3], max: [2.1, 0.9, 0.4], dragAxisOrder: ['y', 'x'] },
  rightKnee: { label: 'Joelho Direito', min: [-2.45, -0.25, -0.25], max: [0.3, 0.25, 0.25], dragAxisOrder: ['y', 'x'] },
  rightAnkle: { label: 'Tornozelo Direito', min: [-0.95, -0.5, -0.5], max: [0.95, 0.5, 0.5], dragAxisOrder: ['y', 'x'] },
};

export function clampMannequinJoint(
  jointKey: string,
  euler: [number, number, number]
): [number, number, number] {
  const limits = MANNEQUIN_JOINT_META[jointKey];
  if (!limits) {
    return [
      Math.max(-3.14, Math.min(3.14, euler[0])),
      Math.max(-3.14, Math.min(3.14, euler[1])),
      Math.max(-3.14, Math.min(3.14, euler[2])),
    ];
  }
  return [
    Math.max(limits.min[0], Math.min(limits.max[0], euler[0])),
    Math.max(limits.min[1], Math.min(limits.max[1], euler[1])),
    Math.max(limits.min[2], Math.min(limits.max[2], euler[2])),
  ];
}

/**
 * Exponential moving average stabilizer used during live drawing (stabilizer 0..100).
 */
export function stabilizePoint(
  prev: { x: number; y: number },
  next: { x: number; y: number },
  stabilizerPercent: number
): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(95, stabilizerPercent));
  const follow = 1 - clamped / 100;
  return {
    x: prev.x + (next.x - prev.x) * follow,
    y: prev.y + (next.y - prev.y) * follow,
  };
}

/**
 * Subdivides jagged stroke samples using Chaikin corner-cutting smoothing.
 */
export function smoothStrokePoints<T extends { x: number; y: number }>(
  points: T[],
  iterations = 1
): Array<{ x: number; y: number }> {
  if (points.length < 3 || iterations <= 0) {
    return points.map((p) => ({ x: p.x, y: p.y }));
  }
  let current: Array<{ x: number; y: number }> = points.map((p) => ({ x: p.x, y: p.y }));
  for (let iter = 0; iter < iterations; iter++) {
    const next: Array<{ x: number; y: number }> = [current[0]];
    for (let i = 0; i < current.length - 1; i++) {
      const a = current[i];
      const b = current[i + 1];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    next.push(current[current.length - 1]);
    current = next;
  }
  return current;
}

export function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0, g = 0, b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return { h: 215, s: 0.75, v: 0.96 };
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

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

export function createMannequinInstance(
  name = 'Manequim',
  usdzPreset: NonNullable<Scene3DModelInstance['usdzPreset']> = 'mannequin_female'
): Scene3DModelInstance {
  return {
    id: `m3d_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    kind: 'mannequin',
    usdzPreset,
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
