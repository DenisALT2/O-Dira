import type { AccessoryDirectTransform, CharacterAvatarConfig } from '../../core/types/vault';

export type EditableAccessoryId =
  | 'headgear'
  | 'glasses'
  | 'earrings'
  | 'faceMark'
  | 'faceDetail'
  | 'hybridHorns'
  | 'necklace'
  | 'collar'
  | 'beltStyle'
  | 'backAccessory'
  | 'hybridWings'
  | 'hybridTail';

export type AccessoryGizmoHandle =
  | 'move'
  | 'nw'
  | 'ne'
  | 'sw'
  | 'se'
  | 'n'
  | 's'
  | 'w'
  | 'e'
  | 'rotate';

export interface EditableAccessorySpec {
  id: EditableAccessoryId;
  label: string;
  configField: keyof CharacterAvatarConfig;
  parentBoneSvgId: string;
  ax: number;
  ay: number;
  boxW: number;
  boxH: number;
}

export const EDITABLE_ACCESSORY_SPECS: Record<EditableAccessoryId, EditableAccessorySpec> = {
  headgear: {
    id: 'headgear',
    label: 'Chapéu / Véu / Turbante',
    configField: 'headgear',
    parentBoneSvgId: 'rig-head',
    ax: 160,
    ay: 60,
    boxW: 94,
    boxH: 68,
  },
  glasses: {
    id: 'glasses',
    label: 'Óculos / Goggles',
    configField: 'glasses',
    parentBoneSvgId: 'rig-head',
    ax: 160,
    ay: 96,
    boxW: 70,
    boxH: 28,
  },
  earrings: {
    id: 'earrings',
    label: 'Brincos / Argolas',
    configField: 'earrings',
    parentBoneSvgId: 'rig-head',
    ax: 160,
    ay: 108,
    boxW: 96,
    boxH: 36,
  },
  faceMark: {
    id: 'faceMark',
    label: 'Pintura / Marca Facial',
    configField: 'faceMark',
    parentBoneSvgId: 'rig-head',
    ax: 160,
    ay: 104,
    boxW: 70,
    boxH: 48,
  },
  faceDetail: {
    id: 'faceDetail',
    label: 'Piercing / Detalhe',
    configField: 'faceDetail',
    parentBoneSvgId: 'rig-head',
    ax: 160,
    ay: 108,
    boxW: 66,
    boxH: 42,
  },
  hybridHorns: {
    id: 'hybridHorns',
    label: 'Chifres / Coroa Híbrida',
    configField: 'hybridHorns',
    parentBoneSvgId: 'rig-head',
    ax: 160,
    ay: 44,
    boxW: 98,
    boxH: 52,
  },
  necklace: {
    id: 'necklace',
    label: 'Colar / Choker / Fones',
    configField: 'necklace',
    parentBoneSvgId: 'rig-torso',
    ax: 160,
    ay: 164,
    boxW: 54,
    boxH: 42,
  },
  collar: {
    id: 'collar',
    label: 'Gola / Lenço / Camada',
    configField: 'collar',
    parentBoneSvgId: 'rig-torso',
    ax: 160,
    ay: 174,
    boxW: 82,
    boxH: 56,
  },
  beltStyle: {
    id: 'beltStyle',
    label: 'Cinto / Arnês',
    configField: 'beltStyle',
    parentBoneSvgId: 'rig-pelvis',
    ax: 160,
    ay: 266,
    boxW: 76,
    boxH: 26,
  },
  backAccessory: {
    id: 'backAccessory',
    label: 'Acessório nas Costas',
    configField: 'backAccessory',
    parentBoneSvgId: 'rig-torso',
    ax: 160,
    ay: 178,
    boxW: 140,
    boxH: 118,
  },
  hybridWings: {
    id: 'hybridWings',
    label: 'Asas Híbridas',
    configField: 'hybridWings',
    parentBoneSvgId: 'rig-torso',
    ax: 160,
    ay: 170,
    boxW: 148,
    boxH: 108,
  },
  hybridTail: {
    id: 'hybridTail',
    label: 'Cauda Híbrida',
    configField: 'hybridTail',
    parentBoneSvgId: 'rig-pelvis',
    ax: 204,
    ay: 292,
    boxW: 88,
    boxH: 82,
  },
};

export const DEFAULT_ACCESSORY_TRANSFORM: Required<AccessoryDirectTransform> = {
  dx: 0,
  dy: 0,
  sx: 1,
  sy: 1,
  rot: 0,
  flipX: false,
  layerOrder: 'front',
};

export function getAccessoryTransform(
  cfg: CharacterAvatarConfig,
  id: EditableAccessoryId
): Required<AccessoryDirectTransform> {
  const raw = cfg.accessoryTransforms?.[id];
  return {
    dx: Number(raw?.dx ?? 0),
    dy: Number(raw?.dy ?? 0),
    sx: Number(raw?.sx ?? 1),
    sy: Number(raw?.sy ?? 1),
    rot: Number(raw?.rot ?? 0),
    flipX: Boolean(raw?.flipX),
    layerOrder: raw?.layerOrder === 'back' ? 'back' : 'front',
  };
}

export function buildAccessoryTransformAttr(
  id: EditableAccessoryId,
  cfg: CharacterAvatarConfig
): string | undefined {
  const xf = getAccessoryTransform(cfg, id);
  if (
    Math.abs(xf.dx) < 0.01 &&
    Math.abs(xf.dy) < 0.01 &&
    Math.abs(xf.sx - 1) < 0.005 &&
    Math.abs(xf.sy - 1) < 0.005 &&
    Math.abs(xf.rot) < 0.05 &&
    !xf.flipX
  ) {
    return undefined;
  }
  const { ax, ay } = EDITABLE_ACCESSORY_SPECS[id];
  const signX = xf.flipX ? -1 : 1;
  return `translate(${(ax + xf.dx).toFixed(2)},${(ay + xf.dy).toFixed(2)}) rotate(${xf.rot.toFixed(1)}) scale(${(xf.sx * signX).toFixed(3)},${xf.sy.toFixed(3)}) translate(${(-ax).toFixed(2)},${(-ay).toFixed(2)})`;
}

export function isAccessoryEquipped(
  cfg: CharacterAvatarConfig,
  id: EditableAccessoryId
): boolean {
  const field = EDITABLE_ACCESSORY_SPECS[id].configField;
  const val = cfg[field];
  return typeof val === 'string' && val !== '' && val !== 'nenhum' && val !== 'nenhuma';
}

export function clampAccessoryTransform(
  next: AccessoryDirectTransform
): Required<AccessoryDirectTransform> {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  return {
    dx: Number(clamp(next.dx ?? 0, -90, 90).toFixed(1)),
    dy: Number(clamp(next.dy ?? 0, -90, 90).toFixed(1)),
    sx: Number(clamp(next.sx ?? 1, 0.35, 2.5).toFixed(2)),
    sy: Number(clamp(next.sy ?? 1, 0.35, 2.5).toFixed(2)),
    rot: Number(clamp(next.rot ?? 0, -180, 180).toFixed(1)),
    flipX: Boolean(next.flipX),
    layerOrder: next.layerOrder === 'back' ? 'back' : 'front',
  };
}
