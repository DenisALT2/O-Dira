import type { QuimeAvatarConfig } from '../../../core/types/vault';
import type { InteriorTileKind } from './quimeInteriors';
import {
  QUIME_BUILDINGS,
  QUIME_SERVICE_SPOTS,
  QUIME_TILE_SIZE,
  type QuimeBuildingDef,
  type QuimeBuildingId,
  type QuimePropKind,
  type QuimeServiceSpot,
} from './quimeMapData';

export type AvatarAppearance = Pick<
  QuimeAvatarConfig,
  | 'skinTone'
  | 'hairStyle'
  | 'hairColor'
  | 'shirtColor'
  | 'pantsColor'
  | 'accentColor'
  | 'outfitStyle'
  | 'hatStyle'
  | 'glassesStyle'
  | 'shoeColor'
>;

export interface BuildingSpriteSet {
  wPx: number;
  hPx: number;
  roofSplitY: number;
  lower: HTMLCanvasElement;
  upper: HTMLCanvasElement;
  nightGlow: HTMLCanvasElement;
}

export interface TreeSpriteSet {
  trunk: HTMLCanvasElement;
  canopy: HTMLCanvasElement;
  canopyOffsetX: number;
  canopyOffsetY: number;
}

export interface QuimePixelAtlas {
  grass: HTMLCanvasElement[];
  dirtPath: HTMLCanvasElement[];
  stonePath: HTMLCanvasElement[];
  water: HTMLCanvasElement[][]; // [frame][mask]
  plaza: HTMLCanvasElement[];
  bridge: HTMLCanvasElement;
  plateauDirt: HTMLCanvasElement[];
  stairs: HTMLCanvasElement;
  flower: HTMLCanvasElement[];
  tallGrass: Record<'bosque' | 'coast' | 'volcano', HTMLCanvasElement[]>;
  trees: Record<'tree_oak' | 'tree_pine' | 'tree_cherry' | 'tree_autumn' | 'tree_palm' | 'bush', TreeSpriteSet>;
  fountain: HTMLCanvasElement[];
  props: Record<Exclude<QuimePropKind, 'fountain'> | 'pokeball', HTMLCanvasElement>;
  buildings: Record<string, BuildingSpriteSet>;
}

const OUTLINE = '#26243B';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, w = 1, h = 1): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const shadeHexCache = new Map<string, string>();

function shadeHex(hex: string, amount: number): string {
  const key = `${hex}|${amount}`;
  const cached = shadeHexCache.get(key);
  if (cached) return cached;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  const res = `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  if (shadeHexCache.size > 1000) shadeHexCache.clear();
  shadeHexCache.set(key, res);
  return res;
}

// ============================================================================
// TERRAIN TILES (16x16)
// ============================================================================

function buildGrassTile(variant: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  // 4-tone lush grass palette (HGSS / Stardew inspired)
  const gBase = '#4E9A51';
  const gDark = '#387A3E';
  const gMid = '#5CA85D';
  const gLight = '#7BD476';
  px(ctx, 0, 0, gBase, 16, 16);

  // Organic dithered 4-tone patches
  const patches: Array<[number, number, string]> = [
    [1, 2, gMid], [2, 2, gMid], [9, 10, gMid], [10, 11, gMid],
    [13, 3, gDark], [4, 13, gDark], [7, 6, gMid], [14, 12, gDark],
  ];
  for (const [x, y, col] of patches) {
    px(ctx, (x + variant * 3) % 15, (y + variant * 5) % 15, col);
  }
  if (variant === 1 || variant === 4) {
    // Layered grass tuft with shadow
    px(ctx, 4, 10, gDark, 4, 1);
    px(ctx, 5, 8, gDark);
    px(ctx, 5, 7, gLight);
    px(ctx, 6, 8, gMid);
    px(ctx, 7, 7, gLight);
    px(ctx, 8, 9, gDark);
  } else if (variant === 2) {
    // Clover + tiny pebble
    px(ctx, 10, 5, gMid);
    px(ctx, 11, 4, gLight);
    px(ctx, 11, 6, gDark);
    px(ctx, 3, 12, '#94A3B8', 2, 1);
    px(ctx, 3, 13, gDark, 2, 1);
  } else if (variant === 3) {
    // Wildflower with shadow
    px(ctx, 4, 12, gDark);
    px(ctx, 4, 11, gDark);
    px(ctx, 4, 10, '#FDE047');
    px(ctx, 3, 10, '#FEF9C3');
    px(ctx, 5, 10, '#FACC15');
  } else if (variant === 5) {
    // Blue-white wildflower + tuft
    px(ctx, 11, 10, gDark);
    px(ctx, 11, 9, gDark);
    px(ctx, 11, 8, '#BAE6FD');
    px(ctx, 12, 8, '#F8FAFC');
    px(ctx, 2, 5, gLight);
    px(ctx, 2, 6, gDark);
  }
  return c;
}

function buildAutotilePath(
  mask: number,
  base: string,
  highlight: string,
  shadow: string,
  edgeGrass: string,
  isStone: boolean
): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  // Fill grass base first so corners look naturally rounded
  px(ctx, 0, 0, edgeGrass, 16, 16);

  const hasN = (mask & 1) !== 0;
  const hasE = (mask & 2) !== 0;
  const hasS = (mask & 4) !== 0;
  const hasW = (mask & 8) !== 0;

  const top = hasN ? 0 : 2;
  const bottom = hasS ? 16 : 14;
  const left = hasW ? 0 : 2;
  const right = hasE ? 16 : 14;

  // Border curb/shadow
  px(ctx, left, top, shadow, right - left, bottom - top);
  // Inner path body
  const iTop = hasN ? 0 : 3;
  const iBot = hasS ? 16 : 13;
  const iLeft = hasW ? 0 : 3;
  const iRight = hasE ? 16 : 13;
  px(ctx, iLeft, iTop, base, iRight - iLeft, iBot - iTop);

  // Round outer corners when two adjacent sides are grass
  if (!hasN && !hasW) {
    px(ctx, left, top, edgeGrass, 2, 1);
    px(ctx, left, top + 1, edgeGrass, 1, 1);
  }
  if (!hasN && !hasE) {
    px(ctx, right - 2, top, edgeGrass, 2, 1);
    px(ctx, right - 1, top + 1, edgeGrass, 1, 1);
  }
  if (!hasS && !hasW) {
    px(ctx, left, bottom - 1, edgeGrass, 2, 1);
    px(ctx, left, bottom - 2, edgeGrass, 1, 1);
  }
  if (!hasS && !hasE) {
    px(ctx, right - 2, bottom - 1, edgeGrass, 2, 1);
    px(ctx, right - 1, bottom - 2, edgeGrass, 1, 1);
  }

  if (isStone) {
    // 4-tone cobblestone pavers + subtle sidewalk cracks
    px(ctx, 3, 3, highlight, 5, 3);
    px(ctx, 3, 6, shadow, 5, 1);
    px(ctx, 9, 3, shadeHex(base, 12), 4, 4);
    px(ctx, 3, 8, shadeHex(base, 14), 5, 3);
    px(ctx, 9, 8, highlight, 4, 3);
    px(ctx, 9, 11, shadow, 4, 1);
    px(ctx, 5, 12, highlight, 6, 2);
    // Subtle crack
    px(ctx, 7, 4, shadeHex(shadow, -10), 1, 2);
    px(ctx, 8, 6, shadeHex(shadow, -10), 1, 2);
  } else {
    // Warm dirt speckles + loose pebbles
    px(ctx, 4, 4, highlight, 2, 1);
    px(ctx, 10, 6, shadow, 2, 1);
    px(ctx, 6, 11, highlight, 2, 1);
    px(ctx, 11, 11, shadow, 1, 1);
    px(ctx, 3, 9, '#A8A29E', 2, 1);
    px(ctx, 12, 4, '#D6D3D1', 1, 1);
  }
  return c;
}

function buildWaterAutotile(mask: number, frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  px(ctx, 0, 0, '#4E9A51', 16, 16);

  const hasN = (mask & 1) !== 0;
  const hasE = (mask & 2) !== 0;
  const hasS = (mask & 4) !== 0;
  const hasW = (mask & 8) !== 0;

  const top = hasN ? 0 : 2;
  const bottom = hasS ? 16 : 14;
  const left = hasW ? 0 : 2;
  const right = hasE ? 16 : 14;

  // Sandy/mossy shore rim + shallow turquoise edge
  px(ctx, left, top, '#84A98C', right - left, bottom - top);
  const wTop = hasN ? 0 : 3;
  const wBot = hasS ? 16 : 13;
  const wLeft = hasW ? 0 : 3;
  const wRight = hasE ? 16 : 13;
  px(ctx, wLeft, wTop, '#0EA5E9', wRight - wLeft, wBot - wTop);
  // Deep water core
  px(ctx, wLeft + (hasW ? 0 : 1), wTop + (hasN ? 0 : 1), '#1D6FA5', Math.max(2, wRight - wLeft - (hasW ? 0 : 1) - (hasE ? 0 : 1)), Math.max(2, wBot - wTop - (hasN ? 0 : 1) - (hasS ? 0 : 1)));

  // Animated foam along non-water edges
  const foamCol = frame === 1 ? '#F0F9FF' : '#BAE6FD';
  if (!hasN) px(ctx, wLeft + 1, wTop, foamCol, Math.max(2, wRight - wLeft - 2), 1);
  if (!hasS) px(ctx, wLeft + 1, wBot - 1, '#1E4E8C', Math.max(2, wRight - wLeft - 2), 1);
  if (!hasW) px(ctx, wLeft, wTop + 1, foamCol, 1, Math.max(2, wBot - wTop - 2));
  if (!hasE) px(ctx, wRight - 1, wTop + 1, '#1E4E8C', 1, Math.max(2, wBot - wTop - 2));

  // Animated water ripples & specular sun glints
  const shift = frame * 3;
  px(ctx, 3 + (shift % 6), 5, '#38BDF8', 5, 1);
  px(ctx, 5 + ((shift + 2) % 5), 10, '#7DD3FC', 4, 1);
  if (frame === 0) {
    px(ctx, 4, 4, '#E0F2FE', 2, 1);
  } else if (frame === 1) {
    px(ctx, 10, 7, '#FFFFFF', 1, 1);
    px(ctx, 11, 7, '#BAE6FD', 1, 1);
  } else {
    px(ctx, 6, 12, '#E0F2FE', 2, 1);
  }
  return c;
}

function buildPlazaTile(variant: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  px(ctx, 0, 0, '#94A3B8', 16, 16);
  px(ctx, 0, 0, '#CBD5E1', 15, 1);
  px(ctx, 0, 0, '#CBD5E1', 1, 15);
  px(ctx, 1, 1, variant === 0 ? '#AEB9C9' : '#A3B1C2', 14, 14);
  px(ctx, 0, 15, '#64748B', 16, 1);
  px(ctx, 15, 0, '#64748B', 1, 16);
  // Inner mosaic bevel
  px(ctx, 3, 3, '#CBD5E1', 10, 1);
  px(ctx, 3, 3, '#CBD5E1', 1, 10);
  px(ctx, 4, 12, '#7E8CA0', 9, 1);
  px(ctx, 12, 4, '#7E8CA0', 1, 9);
  return c;
}

function buildBridgeTile(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  px(ctx, 0, 0, '#2B6CB0', 16, 16);
  // Wooden planks
  for (let y = 0; y < 16; y += 4) {
    px(ctx, 1, y, '#92400E', 14, 3);
    px(ctx, 2, y, '#B45309', 12, 2);
    px(ctx, 1, y + 3, '#451A03', 14, 1);
  }
  // Side rails
  px(ctx, 0, 0, '#78350F', 2, 16);
  px(ctx, 14, 0, '#78350F', 2, 16);
  px(ctx, 0, 2, '#D97706', 2, 2);
  px(ctx, 14, 2, '#D97706', 2, 2);
  px(ctx, 0, 10, '#D97706', 2, 2);
  px(ctx, 14, 10, '#D97706', 2, 2);
  return c;
}

function buildPlateauDirt(variant: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  px(ctx, 0, 0, '#B4654A', 16, 16);
  px(ctx, 0, 0, '#C97B5E', 16, 2);
  px(ctx, (3 + variant * 4) % 13, 5, '#D99174', 3, 2);
  px(ctx, (9 + variant * 3) % 13, 11, '#8C4A32', 3, 2);
  return c;
}

function buildStairsTile(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  px(ctx, 0, 0, '#64748B', 16, 16);
  for (let step = 0; step < 4; step++) {
    const sy = step * 4;
    px(ctx, 1, sy, '#CBD5E1', 14, 1);
    px(ctx, 1, sy + 1, '#94A3B8', 14, 2);
    px(ctx, 1, sy + 3, '#475569', 14, 1);
  }
  return c;
}

function buildFlowerTile(frame: number): HTMLCanvasElement {
  const c = buildGrassTile(0);
  const ctx = c.getContext('2d')!;
  const sway = frame === 1 ? 1 : 0;
  const spots: Array<[number, number, string]> = [
    [3 + sway, 4, '#F472B6'],
    [10 - sway, 5, '#FACC15'],
    [5 + sway, 11, '#FB7185'],
    [11, 11, '#FDE047'],
  ];
  for (const [fx, fy, col] of spots) {
    px(ctx, fx, fy + 2, '#2E6F34', 1, 2);
    px(ctx, fx - 1, fy, col, 3, 2);
    px(ctx, fx, fy - 1, '#FFFBEB', 1, 1);
  }
  return c;
}

function buildTallGrassTile(biome: 'bosque' | 'coast' | 'volcano', frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  const baseBg = biome === 'volcano' ? '#8C4A32' : biome === 'coast' ? '#3B8A68' : '#428A48';
  const darkCol = biome === 'volcano' ? '#991B1B' : biome === 'coast' ? '#0F766E' : '#166534';
  const midCol = biome === 'volcano' ? '#DC2626' : biome === 'coast' ? '#14B8A6' : '#22C55E';
  const tipCol = biome === 'volcano' ? '#FB923C' : biome === 'coast' ? '#5EEAD4' : '#86EFAC';

  px(ctx, 0, 0, baseBg, 16, 16);
  const sway = frame === 1 ? 1 : frame === 2 ? -1 : 0;
  const blades = [2, 6, 10, 13];
  for (let i = 0; i < blades.length; i++) {
    const bx = blades[i];
    const by = i % 2 === 0 ? 4 : 6;
    px(ctx, bx, by + 4, darkCol, 2, 6);
    px(ctx, bx + sway, by + 1, midCol, 2, 4);
    px(ctx, bx + sway, by, tipCol, 1, 2);
  }
  return c;
}

// ============================================================================
// TREES & PROPS
// ============================================================================

function buildTreeSprite(
  kind: 'tree_oak' | 'tree_pine' | 'tree_cherry' | 'tree_autumn' | 'tree_palm' | 'bush'
): TreeSpriteSet {
  if (kind === 'bush') {
    const [trunk, tCtx] = makeCanvas(16, 16);
    const [canopy, cCtx] = makeCanvas(16, 16);
    px(tCtx, 3, 10, '#27592D', 10, 4);
    px(cCtx, 3, 4, OUTLINE, 10, 9);
    px(cCtx, 4, 3, '#2E7D32', 8, 9);
    px(cCtx, 5, 4, '#4CAF50', 6, 5);
    px(cCtx, 6, 5, '#81C784', 3, 2);
    px(cCtx, 10, 7, '#F472B6', 1, 1);
    px(cCtx, 5, 8, '#FACC15', 1, 1);
    return { trunk, canopy, canopyOffsetX: 0, canopyOffsetY: 0 };
  }

  const [trunk, tCtx] = makeCanvas(16, 16);
  const [canopy, cCtx] = makeCanvas(28, 26);

  // Trunk base in 16x16 cell
  px(tCtx, 5, 6, '#5C3418', 6, 9);
  px(tCtx, 6, 6, '#8B5A2B', 3, 9);
  px(tCtx, 4, 13, '#3E2210', 8, 2);

  if (kind === 'tree_pine') {
    const layers = [
      { y: 1, w: 6, h: 6 },
      { y: 6, w: 12, h: 7 },
      { y: 12, w: 18, h: 8 },
    ];
    for (const l of layers) {
      const lx = Math.floor((28 - l.w) / 2);
      px(cCtx, lx - 1, l.y, OUTLINE, l.w + 2, l.h);
      px(cCtx, lx, l.y + 1, '#1B4D3E', l.w, l.h - 2);
      px(cCtx, lx + 1, l.y + 1, '#2D6A4F', l.w - 3, l.h - 3);
      px(cCtx, lx + 2, l.y + 1, '#52B788', Math.max(2, l.w - 6), 2);
    }
    return { trunk, canopy, canopyOffsetX: -6, canopyOffsetY: -12 };
  }

  if (kind === 'tree_palm') {
    px(tCtx, 6, 3, '#7C4D2B', 4, 12);
    px(tCtx, 7, 4, '#A47148', 2, 10);
    // Fronds
    px(cCtx, 4, 10, '#15803D', 20, 4);
    px(cCtx, 10, 4, '#16A34A', 8, 12);
    px(cCtx, 6, 7, '#4ADE80', 16, 4);
    px(cCtx, 12, 12, '#78350F', 4, 3); // coconuts
    return { trunk, canopy, canopyOffsetX: -6, canopyOffsetY: -14 };
  }

  const palette =
    kind === 'tree_cherry'
      ? { dark: '#BE185D', mid: '#F472B6', light: '#FBCFE8' }
      : kind === 'tree_autumn'
        ? { dark: '#9A3412', mid: '#EA580C', light: '#FDBA74' }
        : { dark: '#1E5631', mid: '#3A8E44', light: '#74C365' };

  // Rounded lush crown with 4-tone dappled foliage
  px(cCtx, 4, 4, OUTLINE, 20, 18);
  px(cCtx, 6, 2, OUTLINE, 16, 21);
  px(cCtx, 5, 4, palette.dark, 18, 17);
  px(cCtx, 7, 3, palette.dark, 14, 18);
  px(cCtx, 6, 4, palette.mid, 15, 13);
  px(cCtx, 8, 3, palette.mid, 11, 12);
  // Dappled leaf clusters
  px(cCtx, 7, 5, palette.light, 7, 5);
  px(cCtx, 15, 7, palette.light, 4, 4);
  px(cCtx, 9, 12, palette.dark, 4, 3);
  px(cCtx, 10, 4, '#FFFBEB', 3, 2);
  px(cCtx, 16, 8, '#FFFBEB', 2, 1);

  return { trunk, canopy, canopyOffsetX: -6, canopyOffsetY: -13 };
}

function buildFountainFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(32, 32);
  // Outer octagonal stone basin
  px(ctx, 3, 6, OUTLINE, 26, 22);
  px(ctx, 4, 7, '#64748B', 24, 20);
  px(ctx, 5, 8, '#CBD5E1', 22, 17);
  px(ctx, 7, 10, '#2B6CB0', 18, 13);
  // Animated water rings
  const ringCol = frame === 0 ? '#93C5FD' : frame === 1 ? '#E0F2FE' : '#60A5FA';
  px(ctx, 10, 14, ringCol, 12, 5);
  px(ctx, 12, 12, '#38BDF8', 8, 7);
  // Central stone pillar
  px(ctx, 13, 6, '#94A3B8', 6, 11);
  px(ctx, 14, 6, '#E2E8F0', 3, 10);
  // Water spray top
  const jetY = frame === 1 ? 2 : 3;
  px(ctx, 15, jetY, '#E0F2FE', 2, 4);
  px(ctx, 12, jetY + 2, '#BAE6FD', 2, 2);
  px(ctx, 18, jetY + 2, '#BAE6FD', 2, 2);
  return c;
}

function buildPropSprites(): Record<Exclude<QuimePropKind, 'fountain'> | 'pokeball', HTMLCanvasElement> {
  const out = {} as Record<Exclude<QuimePropKind, 'fountain'> | 'pokeball', HTMLCanvasElement>;

  // Bench
  {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 2, 6, '#451A03', 12, 7);
    px(ctx, 3, 7, '#B45309', 10, 2);
    px(ctx, 3, 10, '#D97706', 10, 2);
    px(ctx, 3, 13, '#334155', 2, 2);
    px(ctx, 11, 13, '#334155', 2, 2);
    out.bench = c;
  }
  // Street Lamp
  {
    const [c, ctx] = makeCanvas(16, 24);
    px(ctx, 6, 20, '#334155', 4, 3);
    px(ctx, 7, 7, '#475569', 2, 14);
    px(ctx, 5, 2, '#1E293B', 6, 6);
    px(ctx, 6, 3, '#FEF08A', 4, 4);
    px(ctx, 7, 4, '#FFFFFF', 2, 2);
    out.lamp = c;
  }
  // Fence
  {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 1, 6, '#CBD5E1', 3, 9);
    px(ctx, 7, 6, '#CBD5E1', 3, 9);
    px(ctx, 13, 6, '#CBD5E1', 2, 9);
    px(ctx, 0, 8, '#F8FAFC', 16, 2);
    px(ctx, 0, 12, '#E2E8F0', 16, 2);
    out.fence_h = c;
  }
  // Signpost
  {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 7, 9, '#78350F', 2, 6);
    px(ctx, 2, 3, '#451A03', 12, 7);
    px(ctx, 3, 4, '#D97706', 10, 5);
    px(ctx, 4, 5, '#FEF3C7', 7, 1);
    px(ctx, 4, 7, '#FEF3C7', 5, 1);
    out.signpost = c;
  }
  // Crate
  {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 2, 3, '#451A03', 12, 12);
    px(ctx, 3, 4, '#B45309', 10, 10);
    px(ctx, 4, 5, '#D97706', 8, 8);
    px(ctx, 4, 8, '#92400E', 8, 2);
    out.crate = c;
  }
  // Moss Rock
  {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 2, 6, OUTLINE, 12, 9);
    px(ctx, 3, 7, '#64748B', 10, 7);
    px(ctx, 4, 7, '#94A3B8', 7, 4);
    px(ctx, 4, 6, '#4ADE80', 5, 2);
    out.moss_rock = c;
  }
  // Fallen Log
  {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 1, 7, '#451A03', 14, 7);
    px(ctx, 2, 8, '#92400E', 11, 5);
    px(ctx, 12, 8, '#FDE68A', 2, 5);
    px(ctx, 5, 7, '#22C55E', 4, 2);
    out.log = c;
  }
  // Lily Pad
  {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 4, 6, '#15803D', 8, 6);
    px(ctx, 5, 7, '#4ADE80', 6, 4);
    px(ctx, 10, 8, '#2B6CB0', 2, 2);
    px(ctx, 6, 6, '#F472B6', 2, 2);
    out.lily_pad = c;
  }
  // Autumn Lantern
  {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 5, 11, '#475569', 6, 4);
    px(ctx, 6, 5, '#64748B', 4, 6);
    px(ctx, 7, 6, '#FDBA74', 2, 4);
    px(ctx, 4, 3, '#334155', 8, 3);
    out.autumn_lantern = c;
  }
  // Poké Ball item
  {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 4, 4, OUTLINE, 8, 8);
    px(ctx, 5, 5, '#EF4444', 6, 3);
    px(ctx, 5, 8, OUTLINE, 6, 1);
    px(ctx, 5, 9, '#F8FAFC', 6, 2);
    px(ctx, 7, 7, '#FFFFFF', 2, 2);
    out.pokeball = c;
  }

  return out;
}

// ============================================================================
// 15 UNIQUE BUILDING SPRITES (3 SERVICE + 12 GAME)
// ============================================================================

function drawBaseBuilding(
  wPx: number,
  hPx: number,
  roofMain: string,
  wallMain: string,
  trimCol: string,
  doorXLocal: number,
  style: QuimeBuildingId | QuimeServiceSpot['id']
): BuildingSpriteSet {
  const roofSplitY = 30;
  const [lower, lCtx] = makeCanvas(wPx, hPx);
  const [upper, uCtx] = makeCanvas(wPx, hPx);
  const [nightGlow, gCtx] = makeCanvas(wPx, hPx);

  const roofLight = shadeHex(roofMain, 26);
  const roofDark = shadeHex(roofMain, -24);
  const wallDark = shadeHex(wallMain, -18);

  // Upper roof silhouette
  px(uCtx, 1, 2, OUTLINE, wPx - 2, roofSplitY);
  px(uCtx, 2, 3, roofMain, wPx - 4, roofSplitY - 2);
  px(uCtx, 2, 3, roofLight, wPx - 4, 5);
  px(uCtx, 2, roofSplitY - 3, roofDark, wPx - 4, 3);
  // Roof shingles / trim
  for (let rx = 6; rx < wPx - 6; rx += 8) {
    px(uCtx, rx, 9, roofDark, 4, 2);
    px(uCtx, rx + 2, 16, roofLight, 4, 2);
  }
  px(uCtx, 2, roofSplitY - 1, trimCol, wPx - 4, 2);

  // Lower wall
  px(lCtx, 2, roofSplitY, OUTLINE, wPx - 4, hPx - roofSplitY);
  px(lCtx, 3, roofSplitY + 1, wallMain, wPx - 6, hPx - roofSplitY - 2);
  px(lCtx, 3, hPx - 5, wallDark, wPx - 6, 4); // stone foundation

  // Doorway
  const dx = doorXLocal * QUIME_TILE_SIZE + 2;
  const dy = hPx - 16;
  px(lCtx, dx, dy, OUTLINE, 12, 16);
  px(lCtx, dx + 1, dy + 1, '#3E2723', 10, 15);
  px(lCtx, dx + 2, dy + 2, trimCol, 8, 5);
  px(lCtx, dx + 8, dy + 9, '#FACC15', 2, 2);

  // Helper to place warm windows
  const addWindow = (wx: number, wy: number, w = 10, h = 10, glass = '#BAE6FD') => {
    px(lCtx, wx, wy, OUTLINE, w, h);
    px(lCtx, wx + 1, wy + 1, glass, w - 2, h - 2);
    px(lCtx, wx + 2, wy + 2, '#FFFFFF', 2, 3);
    px(gCtx, wx + 1, wy + 1, '#FDE047', w - 2, h - 2);
  };

  // Style-specific architectural identity (ZERO generic black signs!)
  switch (style) {
    case 'poke_center': {
      // Rounded red roof + Poké Ball crest + sliding glass doors
      px(uCtx, 0, 0, '#FFFFFF', wPx, 3);
      px(uCtx, 2, 2, '#EF4444', wPx - 4, roofSplitY - 3);
      px(uCtx, 4, 4, '#F87171', wPx - 8, 6);
      const cx = Math.floor(wPx / 2);
      px(uCtx, cx - 5, 11, OUTLINE, 10, 10);
      px(uCtx, cx - 4, 12, '#EF4444', 8, 4);
      px(uCtx, cx - 4, 16, '#F8FAFC', 8, 4);
      px(uCtx, cx - 1, 15, OUTLINE, 2, 2);
      px(lCtx, dx + 1, dy + 1, '#7DD3FC', 10, 14);
      px(gCtx, dx + 1, dy + 1, '#FEF08A', 10, 14);
      addWindow(6, roofSplitY + 6, 10, 9);
      addWindow(wPx - 16, roofSplitY + 6, 10, 9);
      break;
    }
    case 'avatar_studio': {
      // Striped magenta/cream awning + showcase window + palette/mirror emblem
      for (let sx = 4; sx < wPx - 4; sx += 6) {
        px(uCtx, sx, roofSplitY - 4, sx % 12 === 4 ? '#EC4899' : '#FFFBEB', 3, 5);
      }
      const cx = Math.floor(wPx / 2);
      px(uCtx, cx - 5, 10, '#FEF3C7', 10, 9);
      px(uCtx, cx - 3, 12, '#EC4899', 2, 2);
      px(uCtx, cx + 1, 12, '#38BDF8', 2, 2);
      px(uCtx, cx - 1, 15, '#FACC15', 2, 2);
      addWindow(6, roofSplitY + 5, 12, 10, '#FBCFE8');
      addWindow(wPx - 18, roofSplitY + 5, 12, 10, '#FBCFE8');
      break;
    }
    case 'poke_mart': {
      // Sky-blue Poké Mart roof + "MART" blue awning + visible shelves
      px(uCtx, 2, 4, '#0284C7', wPx - 4, roofSplitY - 5);
      px(uCtx, 4, 6, '#38BDF8', wPx - 8, 6);
      px(uCtx, Math.floor(wPx / 2) - 8, 14, '#FFFFFF', 16, 6);
      px(uCtx, Math.floor(wPx / 2) - 6, 16, '#0284C7', 12, 2);
      addWindow(6, roofSplitY + 5, 12, 10, '#E0F2FE');
      addWindow(wPx - 18, roofSplitY + 5, 12, 10, '#E0F2FE');
      // Colorful shelf items inside window
      px(lCtx, 8, roofSplitY + 9, '#EF4444', 3, 3);
      px(lCtx, 12, roofSplitY + 9, '#22C55E', 3, 3);
      break;
    }
    case 'arkanyamon': {
      // Arena / Coliseum battlements + crimson banners + torches
      for (let bx = 4; bx < wPx - 6; bx += 10) {
        px(uCtx, bx, 0, '#F43F5E', 6, 5);
      }
      // Banners flanking door
      px(lCtx, dx - 9, roofSplitY + 4, '#BE123C', 6, 18);
      px(lCtx, dx - 7, roofSplitY + 8, '#FACC15', 2, 6);
      px(lCtx, dx + 15, roofSplitY + 4, '#BE123C', 6, 18);
      px(lCtx, dx + 17, roofSplitY + 8, '#FACC15', 2, 6);
      // Wall torches
      px(lCtx, 8, roofSplitY + 8, '#F97316', 4, 5);
      px(lCtx, wPx - 12, roofSplitY + 8, '#F97316', 4, 5);
      px(gCtx, 6, roofSplitY + 6, '#FDBA74', 8, 8);
      px(gCtx, wPx - 14, roofSplitY + 6, '#FDBA74', 8, 8);
      break;
    }
    case 'fogo_agua': {
      // Split volcanic orange & ocean blue temple
      px(uCtx, 2, 3, '#EA580C', Math.floor(wPx / 2) - 2, roofSplitY - 3);
      px(uCtx, Math.floor(wPx / 2), 3, '#0284C7', Math.floor(wPx / 2) - 2, roofSplitY - 3);
      px(lCtx, 6, roofSplitY + 5, '#F97316', 10, 12);
      px(lCtx, wPx - 16, roofSplitY + 5, '#38BDF8', 10, 12);
      px(gCtx, 6, roofSplitY + 5, '#FB923C', 10, 12);
      px(gCtx, wPx - 16, roofSplitY + 5, '#7DD3FC', 10, 12);
      break;
    }
    case 'fnaf1': {
      // Dark purple pizzeria + neon pizza slice + wall security camera
      px(uCtx, Math.floor(wPx / 2) - 10, 10, '#1E1B2E', 20, 11);
      px(uCtx, Math.floor(wPx / 2) - 8, 12, '#FACC15', 8, 6);
      px(uCtx, Math.floor(wPx / 2) + 2, 13, '#C084FC', 6, 4);
      px(gCtx, Math.floor(wPx / 2) - 9, 11, '#E879F9', 18, 9);
      // Security camera on right wall
      px(lCtx, wPx - 12, roofSplitY + 4, '#94A3B8', 7, 4);
      px(lCtx, wPx - 7, roofSplitY + 5, '#EF4444', 2, 2);
      addWindow(7, roofSplitY + 6, 12, 9, '#C084FC');
      break;
    }
    case 'vizinho': {
      // Teal old apartment guardhouse + wooden porch + warm lantern
      px(lCtx, 4, hPx - 8, '#78350F', wPx - 8, 4);
      addWindow(6, roofSplitY + 5, 11, 10, '#99F6E4');
      addWindow(wPx - 17, roofSplitY + 5, 11, 10, '#99F6E4');
      px(lCtx, dx - 6, roofSplitY + 6, '#FACC15', 4, 5);
      px(gCtx, dx - 7, roofSplitY + 5, '#FEF08A', 6, 7);
      break;
    }
    case 'casa_repouso': {
      // Cozy warm chalet unifying Xadrez, Asilo & Alzheimer: chimney, warm glowing windows, porch & tea crest
      px(uCtx, wPx - 14, 1, '#7C2D12', 7, 11);
      px(uCtx, wPx - 15, 0, '#9A3412', 9, 3);
      // Warm porch
      px(lCtx, 4, hPx - 7, '#92400E', wPx - 8, 4);
      px(lCtx, 4, hPx - 8, '#D97706', wPx - 8, 1);
      // Cozy glowing windows
      addWindow(8, roofSplitY + 5, 14, 11, '#FDE68A');
      addWindow(wPx - 22, roofSplitY + 5, 14, 11, '#FDE68A');
      // Tea cup & chess emblem on roof
      const cx = Math.floor(wPx / 2);
      px(uCtx, cx - 5, 11, '#FEF3C7', 10, 7);
      px(uCtx, cx + 5, 12, '#FEF3C7', 2, 4);
      px(uCtx, cx - 3, 8, '#FDE68A', 2, 2);
      px(uCtx, cx + 1, 8, '#FDE68A', 2, 2);
      px(gCtx, cx - 6, 10, '#FDE68A', 12, 9);
      break;
    }
    case 'campo_minado': {
      // Rust bunker + red flag on roof + gear emblem
      px(uCtx, wPx - 14, 1, '#94A3B8', 2, 12);
      px(uCtx, wPx - 12, 1, '#EF4444', 7, 5);
      px(lCtx, 7, roofSplitY + 6, '#F59E0B', 9, 9);
      px(lCtx, 9, roofSplitY + 8, '#292524', 5, 5);
      addWindow(wPx - 17, roofSplitY + 6, 10, 8, '#FDBA74');
      break;
    }
    case 'snake': {
      // Emerald retro arcade + striped awning + pixel snake icon
      for (let sx = 4; sx < wPx - 4; sx += 6) {
        px(uCtx, sx, roofSplitY - 4, sx % 12 === 4 ? '#22C55E' : '#14532D', 3, 5);
      }
      const cx = Math.floor(wPx / 2);
      px(uCtx, cx - 6, 11, '#86EFAC', 10, 3);
      px(uCtx, cx + 4, 11, '#EF4444', 3, 3); // apple
      addWindow(6, roofSplitY + 5, 11, 10, '#4ADE80');
      addWindow(wPx - 17, roofSplitY + 5, 11, 10, '#4ADE80');
      break;
    }
    case 'dino': {
      // Ochre prehistoric museum + fossil skull/footprint emblem
      const cx = Math.floor(wPx / 2);
      px(uCtx, cx - 5, 10, '#FEF3C7', 10, 8);
      px(uCtx, cx - 3, 12, '#78350F', 2, 2);
      px(uCtx, cx + 1, 12, '#78350F', 2, 2);
      addWindow(6, roofSplitY + 5, 10, 10, '#FDE68A');
      addWindow(wPx - 16, roofSplitY + 5, 10, 10, '#FDE68A');
      break;
    }
  }

  return { wPx, hPx, roofSplitY, lower, upper, nightGlow };
}

function buildAllBuildings(): Record<string, BuildingSpriteSet> {
  const map: Record<string, BuildingSpriteSet> = {};
  for (const b of QUIME_BUILDINGS) {
    map[b.id] = drawBaseBuilding(
      b.w * QUIME_TILE_SIZE,
      b.h * QUIME_TILE_SIZE,
      b.roofColor,
      b.wallColor,
      b.accentColor,
      b.doorX - b.x,
      b.styleKey
    );
  }
  for (const s of QUIME_SERVICE_SPOTS) {
    const colors =
      s.id === 'poke_center'
        ? { roof: '#EF4444', wall: '#F8FAFC', accent: '#FCA5A5' }
        : s.id === 'avatar_studio'
          ? { roof: '#DB2777', wall: '#FFF1F2', accent: '#F472B6' }
          : { roof: '#0284C7', wall: '#F0F9FF', accent: '#38BDF8' };
    map[s.id] = drawBaseBuilding(
      s.bw * QUIME_TILE_SIZE,
      s.bh * QUIME_TILE_SIZE,
      colors.roof,
      colors.wall,
      colors.accent,
      s.doorX - s.bx,
      s.id
    );
  }
  return map;
}

// ============================================================================
// EXPRESSIVE 16x24 CHARACTER SPRITES
// ============================================================================

const charCache = new Map<string, HTMLCanvasElement>();

/**
 * Renders a crisp 24x32 pixel-art character sprite with 4-direction 4-frame walk cycle,
 * harmonic colored outlines, 4-tone shading, idle breathing, layered hair, and visible outfits/accessories.
 */
export function getCharacterSprite(
  avatar: AvatarAppearance,
  facing: 'up' | 'down' | 'left' | 'right',
  walkStep: 0 | 1 | 2 | 3,
  isMoving: boolean,
  blink: boolean,
  isRunning = false,
  idleBreath = false
): HTMLCanvasElement {
  const stepKey = isMoving ? walkStep : 0;
  const outfit = avatar.outfitStyle ?? 'casual';
  const hat = avatar.hatStyle ?? (avatar.hairStyle === 'cap' ? 'cap' : 'none');
  const glasses = avatar.glassesStyle ?? 'none';
  const shoes = avatar.shoeColor ?? '#28223A';
  const breathOffset = !isMoving && idleBreath ? 1 : 0;

  const key = [
    avatar.skinTone,
    avatar.hairStyle,
    avatar.hairColor,
    avatar.shirtColor,
    avatar.pantsColor,
    avatar.accentColor,
    outfit,
    hat,
    glasses,
    shoes,
    facing,
    stepKey,
    blink ? 1 : 0,
    isRunning ? 1 : 0,
    breathOffset,
  ].join('|');

  const cached = charCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(24, 32);

  // Harmonic colored outlines (never pure #000000)
  const skinOutline = shadeHex(avatar.skinTone, -72);
  const skinShadow = shadeHex(avatar.skinTone, -26);
  const skinLight = shadeHex(avatar.skinTone, 18);

  const shirtOutline = shadeHex(avatar.shirtColor, -75);
  const shirtDark = shadeHex(avatar.shirtColor, -28);
  const shirtLight = shadeHex(avatar.shirtColor, 22);

  const pantsOutline = shadeHex(avatar.pantsColor, -65);
  const pantsDark = shadeHex(avatar.pantsColor, -22);

  const hairOutline = shadeHex(avatar.hairColor, -70);
  const hairDark = shadeHex(avatar.hairColor, -24);
  const hairLight = shadeHex(avatar.hairColor, 26);

  const accentDark = shadeHex(avatar.accentColor, -28);
  const accentLight = shadeHex(avatar.accentColor, 24);
  const shoeOutline = shadeHex(shoes, -55);

  // 4-frame walk bob & stride offsets
  const walkBob = isMoving ? (stepKey === 1 || stepKey === 3 ? -1 : 0) : breathOffset;
  const hairSway = isMoving ? (stepKey === 0 ? -1 : stepKey === 2 ? 1 : 0) : 0;

  // Soft elliptical ground shadow
  ctx.fillStyle = 'rgba(20, 18, 38, 0.34)';
  ctx.fillRect(6, 29, 12, 2);
  ctx.fillRect(8, 28, 8, 1);
  ctx.fillRect(8, 31, 8, 1);

  // ---- LEGS & SHOES (4-frame stride) ----
  let leftLegY = 23;
  let rightLegY = 23;
  let leftLegX = 8;
  let rightLegX = 12;

  if (isMoving) {
    if (facing === 'left' || facing === 'right') {
      if (stepKey === 0) {
        leftLegX = 7;
        rightLegX = 13;
        leftLegY = 22;
      } else if (stepKey === 2) {
        leftLegX = 13;
        rightLegX = 7;
        rightLegY = 22;
      } else {
        leftLegX = 10;
        rightLegX = 11;
      }
    } else {
      if (stepKey === 0) {
        leftLegY = 22;
        rightLegY = 24;
      } else if (stepKey === 2) {
        leftLegY = 24;
        rightLegY = 22;
      }
    }
  }

  // Left leg
  px(ctx, leftLegX, leftLegY, pantsOutline, 4, 6);
  px(ctx, leftLegX + 1, leftLegY, avatar.pantsColor, 2, 4);
  px(ctx, leftLegX, leftLegY + 4, shoeOutline, 4, 3);
  px(ctx, leftLegX + 1, leftLegY + 4, shoes, 2, 2);

  // Right leg
  px(ctx, rightLegX, rightLegY, pantsOutline, 4, 6);
  px(ctx, rightLegX + 1, rightLegY, pantsDark, 2, 4);
  px(ctx, rightLegX, rightLegY + 4, shoeOutline, 4, 3);
  px(ctx, rightLegX + 1, rightLegY + 4, shoes, 2, 2);

  // ---- TORSO & ARMS ----
  const torsoY = 15 + walkBob;
  const armSwingL = isMoving ? (stepKey === 0 ? 2 : stepKey === 2 ? -1 : 0) : 0;
  const armSwingR = isMoving ? (stepKey === 0 ? -1 : stepKey === 2 ? 2 : 0) : 0;

  // Coat tails if coat outfit
  if (outfit === 'coat') {
    px(ctx, 6, torsoY + 6, shirtOutline, 12, 4);
    px(ctx, 7, torsoY + 6, shirtDark, 10, 3);
  }

  // Left Arm
  if (facing !== 'right') {
    px(ctx, 5, torsoY + 1 + armSwingL, shirtOutline, 3, 6);
    px(ctx, 6, torsoY + 1 + armSwingL, outfit === 'vest' ? avatar.skinTone : avatar.shirtColor, 1, 4);
    px(ctx, 6, torsoY + 5 + armSwingL, avatar.skinTone, 1, 2);
  }
  // Right Arm
  if (facing !== 'left') {
    px(ctx, 16, torsoY + 1 + armSwingR, shirtOutline, 3, 6);
    px(ctx, 17, torsoY + 1 + armSwingR, outfit === 'vest' ? avatar.skinTone : shirtDark, 1, 4);
    px(ctx, 17, torsoY + 5 + armSwingR, skinShadow, 1, 2);
  }

  // Torso base
  px(ctx, 7, torsoY, shirtOutline, 10, 9);
  px(ctx, 8, torsoY + 1, avatar.shirtColor, 8, 7);
  px(ctx, 8, torsoY + 1, shirtLight, 6, 2);
  px(ctx, 8, torsoY + 6, shirtDark, 8, 2);

  // Outfit details
  if (outfit === 'jacket') {
    px(ctx, 11, torsoY + 1, avatar.accentColor, 2, 7);
    px(ctx, 9, torsoY + 1, shirtDark, 1, 6);
    px(ctx, 14, torsoY + 1, shirtDark, 1, 6);
  } else if (outfit === 'hoodie') {
    px(ctx, 9, torsoY + 1, accentLight, 6, 1);
    px(ctx, 10, torsoY + 5, shirtDark, 4, 2);
    px(ctx, 10, torsoY + 2, avatar.accentColor, 1, 2);
    px(ctx, 13, torsoY + 2, avatar.accentColor, 1, 2);
  } else if (outfit === 'coat') {
    px(ctx, 10, torsoY + 1, avatar.accentColor, 4, 6);
    px(ctx, 11, torsoY + 2, accentDark, 2, 4);
  } else if (outfit === 'vest') {
    px(ctx, 9, torsoY + 1, avatar.accentColor, 6, 6);
    px(ctx, 11, torsoY + 1, shirtLight, 2, 6);
  } else {
    // Casual collar & emblem
    px(ctx, 10, torsoY + 1, avatar.accentColor, 4, 2);
    px(ctx, 11, torsoY + 3, accentLight, 2, 2);
  }

  // ---- HEAD (Expressive 24x32 proportions) ----
  const headY = 4 + walkBob;
  // Back hair layer (behind head for long/ponytail)
  if (avatar.hairStyle === 'long' && facing !== 'up') {
    px(ctx, 5, headY + 3, hairOutline, 14, 11);
    px(ctx, 6 + hairSway, headY + 4, hairDark, 12, 9);
  }

  // Head silhouette with rounded corners
  px(ctx, 6, headY + 1, skinOutline, 12, 11);
  px(ctx, 7, headY, skinOutline, 10, 13);
  // Face fill + 4-tone shading
  px(ctx, 7, headY + 2, avatar.skinTone, 10, 9);
  px(ctx, 8, headY + 1, avatar.skinTone, 8, 10);
  px(ctx, 7, headY + 10, skinShadow, 10, 1);
  px(ctx, 8, headY + 3, skinLight, 3, 2);

  // Ears on front/back
  if (facing === 'down' || facing === 'up') {
    px(ctx, 6, headY + 6, skinShadow, 1, 3);
    px(ctx, 17, headY + 6, skinShadow, 1, 3);
  }

  // ---- EYES, BROWS & BLINK ----
  if (facing !== 'up') {
    const eyeY = headY + 6;
    if (blink) {
      if (facing === 'down') {
        px(ctx, 8, eyeY + 1, skinOutline, 3, 1);
        px(ctx, 13, eyeY + 1, skinOutline, 3, 1);
      } else if (facing === 'left') {
        px(ctx, 8, eyeY + 1, skinOutline, 3, 1);
      } else {
        px(ctx, 13, eyeY + 1, skinOutline, 3, 1);
      }
    } else if (facing === 'down') {
      // Eyebrows
      px(ctx, 8, eyeY - 1, hairDark, 3, 1);
      px(ctx, 13, eyeY - 1, hairDark, 3, 1);
      // Left eye: sclera + dark iris + 1px catchlight
      px(ctx, 8, eyeY, '#FFFFFF', 3, 3);
      px(ctx, 9, eyeY, '#2A2344', 2, 3);
      px(ctx, 9, eyeY, '#FFFFFF', 1, 1);
      // Right eye
      px(ctx, 13, eyeY, '#FFFFFF', 3, 3);
      px(ctx, 13, eyeY, '#2A2344', 2, 3);
      px(ctx, 13, eyeY, '#FFFFFF', 1, 1);
      // Soft blush
      px(ctx, 7, eyeY + 3, '#F472B6', 2, 1);
      px(ctx, 15, eyeY + 3, '#F472B6', 2, 1);
    } else if (facing === 'left') {
      px(ctx, 8, eyeY - 1, hairDark, 3, 1);
      px(ctx, 8, eyeY, '#FFFFFF', 3, 3);
      px(ctx, 8, eyeY, '#2A2344', 2, 3);
      px(ctx, 8, eyeY, '#FFFFFF', 1, 1);
    } else {
      px(ctx, 13, eyeY - 1, hairDark, 3, 1);
      px(ctx, 13, eyeY, '#FFFFFF', 3, 3);
      px(ctx, 14, eyeY, '#2A2344', 2, 3);
      px(ctx, 14, eyeY, '#FFFFFF', 1, 1);
    }

    // Glasses / Visor
    if (glasses === 'round') {
      const gy = eyeY;
      if (facing === 'down') {
        px(ctx, 7, gy, '#334155', 4, 1);
        px(ctx, 13, gy, '#334155', 4, 1);
        px(ctx, 11, gy + 1, '#334155', 2, 1);
        px(ctx, 8, gy + 3, '#334155', 2, 1);
        px(ctx, 14, gy + 3, '#334155', 2, 1);
      } else {
        const gx = facing === 'left' ? 7 : 13;
        px(ctx, gx, gy, '#334155', 4, 1);
        px(ctx, gx, gy + 3, '#334155', 4, 1);
      }
    } else if (glasses === 'shades') {
      if (facing === 'down') {
        px(ctx, 7, eyeY, '#1E1B2E', 4, 2);
        px(ctx, 13, eyeY, '#1E1B2E', 4, 2);
        px(ctx, 11, eyeY, '#475569', 2, 1);
        px(ctx, 8, eyeY, '#94A3B8', 1, 1);
        px(ctx, 14, eyeY, '#94A3B8', 1, 1);
      } else {
        const gx = facing === 'left' ? 7 : 13;
        px(ctx, gx, eyeY, '#1E1B2E', 4, 2);
        px(ctx, gx + 1, eyeY, '#94A3B8', 1, 1);
      }
    } else if (glasses === 'visor') {
      if (facing === 'down') {
        px(ctx, 7, eyeY, '#0F172A', 10, 3);
        px(ctx, 8, eyeY + 1, '#38BDF8', 8, 1);
        px(ctx, 9, eyeY + 1, '#BAE6FD', 3, 1);
      } else {
        const gx = facing === 'left' ? 7 : 12;
        px(ctx, gx, eyeY, '#0F172A', 5, 3);
        px(ctx, gx + 1, eyeY + 1, '#38BDF8', 3, 1);
      }
    }
  }

  // ---- MULTI-LAYERED HAIR ----
  if (facing === 'up') {
    // Full back hair
    px(ctx, 6, headY, hairOutline, 12, 11);
    px(ctx, 7, headY + 1, avatar.hairColor, 10, 9);
    px(ctx, 8, headY + 2, hairLight, 8, 2);
    px(ctx, 7, headY + 8, hairDark, 10, 2);
    if (avatar.hairStyle === 'long') {
      px(ctx, 6, headY + 8, hairOutline, 12, 6);
      px(ctx, 7 + hairSway, headY + 8, avatar.hairColor, 10, 5);
    } else if (avatar.hairStyle === 'ponytail') {
      px(ctx, 10, headY + 6, avatar.accentColor, 4, 2);
      px(ctx, 9 + hairSway, headY + 8, avatar.hairColor, 6, 7);
      px(ctx, 10 + hairSway, headY + 13, hairDark, 4, 2);
    }
  } else {
    // Crown & bangs (franja)
    px(ctx, 6, headY - 1, hairOutline, 12, 5);
    px(ctx, 7, headY, avatar.hairColor, 10, 4);
    px(ctx, 8, headY + 1, hairLight, 7, 1);
    // Bangs
    px(ctx, 7, headY + 3, avatar.hairColor, 3, 2);
    px(ctx, 11, headY + 3, avatar.hairColor, 2, 2);
    px(ctx, 14, headY + 3, avatar.hairColor, 3, 2);

    if (avatar.hairStyle === 'spiky') {
      px(ctx, 7, headY - 2, avatar.hairColor, 2, 2);
      px(ctx, 11, headY - 3, avatar.hairColor, 3, 3);
      px(ctx, 15, headY - 2, avatar.hairColor, 2, 2);
      px(ctx, 11, headY - 3, hairLight, 2, 1);
    } else if (avatar.hairStyle === 'bob') {
      px(ctx, 5, headY + 3, avatar.hairColor, 2, 7);
      px(ctx, 17, headY + 3, avatar.hairColor, 2, 7);
      px(ctx, 5, headY + 8, hairDark, 2, 2);
      px(ctx, 17, headY + 8, hairDark, 2, 2);
    } else if (avatar.hairStyle === 'long') {
      px(ctx, 5, headY + 3, avatar.hairColor, 2, 11);
      px(ctx, 17, headY + 3, avatar.hairColor, 2, 11);
    } else if (avatar.hairStyle === 'ponytail') {
      const tailX = facing === 'left' ? 16 : 5;
      px(ctx, tailX + hairSway, headY + 4, avatar.hairColor, 3, 8);
      px(ctx, tailX, headY + 3, avatar.accentColor, 2, 2);
    }
  }

  // ---- HATS & HEAD ACCESSORIES ----
  if (hat === 'cap') {
    px(ctx, 6, headY - 1, accentDark, 12, 5);
    px(ctx, 7, headY - 1, avatar.accentColor, 10, 4);
    px(ctx, 8, headY, accentLight, 6, 1);
    const brimX = facing === 'left' ? 3 : facing === 'right' ? 11 : 7;
    px(ctx, brimX, headY + 3, accentDark, 10, 2);
  } else if (hat === 'beanie') {
    px(ctx, 6, headY - 2, accentDark, 12, 5);
    px(ctx, 7, headY - 1, avatar.accentColor, 10, 4);
    px(ctx, 10, headY - 3, accentLight, 4, 2);
    px(ctx, 6, headY + 2, accentLight, 12, 1);
  } else if (hat === 'headband') {
    px(ctx, 6, headY + 2, avatar.accentColor, 12, 2);
    px(ctx, 10, headY + 2, accentLight, 4, 1);
  } else if (hat === 'crown') {
    px(ctx, 7, headY - 3, '#B45309', 10, 4);
    px(ctx, 8, headY - 4, '#FACC15', 2, 3);
    px(ctx, 11, headY - 5, '#FACC15', 2, 4);
    px(ctx, 14, headY - 4, '#FACC15', 2, 3);
    px(ctx, 8, headY - 1, '#FEF08A', 8, 1);
    px(ctx, 11, headY - 2, '#EC4899', 2, 1);
  } else if (hat === 'cat_ears') {
    px(ctx, 6, headY - 3, hairOutline, 3, 3);
    px(ctx, 15, headY - 3, hairOutline, 3, 3);
    px(ctx, 7, headY - 2, avatar.accentColor, 1, 2);
    px(ctx, 16, headY - 2, avatar.accentColor, 1, 2);
  }

  if (charCache.size > 900) {
    charCache.clear();
  }
  charCache.set(key, c);
  return c;
}

// ============================================================================
// SINGLETON BOOT ATLAS
// ============================================================================

let cachedAtlas: QuimePixelAtlas | null = null;

export function getQuimePixelAtlas(): QuimePixelAtlas {
  if (cachedAtlas) return cachedAtlas;

  const grass = Array.from({ length: 6 }, (_, i) => buildGrassTile(i));
  const dirtPath = Array.from({ length: 16 }, (_, mask) =>
    buildAutotilePath(mask, '#C69C6D', '#DDB88C', '#9E7449', '#4E9A51', false)
  );
  const stonePath = Array.from({ length: 16 }, (_, mask) =>
    buildAutotilePath(mask, '#94A3B8', '#CBD5E1', '#64748B', '#4E9A51', true)
  );
  const water = [0, 1, 2].map((frame) =>
    Array.from({ length: 16 }, (_, mask) => buildWaterAutotile(mask, frame))
  );

  cachedAtlas = {
    grass,
    dirtPath,
    stonePath,
    water,
    plaza: [buildPlazaTile(0), buildPlazaTile(1)],
    bridge: buildBridgeTile(),
    plateauDirt: [buildPlateauDirt(0), buildPlateauDirt(1)],
    stairs: buildStairsTile(),
    flower: [buildFlowerTile(0), buildFlowerTile(1)],
    tallGrass: {
      bosque: [0, 1, 2].map((f) => buildTallGrassTile('bosque', f)),
      coast: [0, 1, 2].map((f) => buildTallGrassTile('coast', f)),
      volcano: [0, 1, 2].map((f) => buildTallGrassTile('volcano', f)),
    },
    trees: {
      tree_oak: buildTreeSprite('tree_oak'),
      tree_pine: buildTreeSprite('tree_pine'),
      tree_cherry: buildTreeSprite('tree_cherry'),
      tree_autumn: buildTreeSprite('tree_autumn'),
      tree_palm: buildTreeSprite('tree_palm'),
      bush: buildTreeSprite('bush'),
    },
    fountain: [buildFountainFrame(0), buildFountainFrame(1), buildFountainFrame(2)],
    props: buildPropSprites(),
    buildings: buildAllBuildings(),
  };

  return cachedAtlas;
}

// ============================================================================
// INTERIOR PIXEL-ART TILE RENDERER & ANIMATRONIC SPRITES
// ============================================================================

export function drawInteriorTile(
  ctx: CanvasRenderingContext2D,
  kind: InteriorTileKind,
  x: number,
  y: number,
  wallColor: string,
  frame: number,
  closedDoors?: { left: boolean; right: boolean }
): void {
  const s = QUIME_TILE_SIZE;
  const tx = Math.round(x / s);
  const ty = Math.round(y / s);
  const wallLight = shadeHex(wallColor, 26);
  const wallMid = shadeHex(wallColor, -12);
  const wallDark = shadeHex(wallColor, -34);

  switch (kind) {
    case 'void':
      px(ctx, x, y, '#070910', s, s);
      break;
    case 'wall': {
      px(ctx, x, y, wallColor, s, s);
      // Top cornice
      px(ctx, x, y, wallLight, s, 2);
      px(ctx, x, y + 2, wallMid, s, 1);
      // Subtle brick/panel texture
      px(ctx, x + 2, y + 5, wallMid, 5, 2);
      px(ctx, x + 9, y + 8, wallMid, 5, 2);
      // Baseboard (rodapé) at bottom
      px(ctx, x, y + s - 4, wallDark, s, 1);
      px(ctx, x, y + s - 3, shadeHex(wallColor, -48), s, 3);
      // Deterministic wall decor (windows / framed posters / plants)
      if (ty === 0 && tx % 5 === 2) {
        // Window letting light in
        px(ctx, x + 3, y + 3, wallDark, 10, 8);
        px(ctx, x + 4, y + 4, '#7DD3FC', 8, 6);
        px(ctx, x + 7, y + 4, wallDark, 2, 6);
        px(ctx, x + 4, y + 7, wallDark, 8, 1);
        px(ctx, x + 5, y + 5, '#E0F2FE', 2, 1);
      } else if (ty === 0 && tx % 7 === 4) {
        // Pixel art framed poster
        px(ctx, x + 4, y + 4, '#451A03', 8, 7);
        px(ctx, x + 5, y + 5, '#FACC15', 6, 5);
        px(ctx, x + 6, y + 6, '#EC4899', 4, 3);
      }
      break;
    }
    case 'floor_wood':
      px(ctx, x, y, '#85532F', s, s);
      px(ctx, x, y + 1, '#96613A', s, 2);
      px(ctx, x, y + 3, '#683D20', s, 1);
      px(ctx, x, y + 7, '#683D20', s, 1);
      px(ctx, x, y + 9, '#96613A', s, 2);
      px(ctx, x, y + 11, '#683D20', s, 1);
      px(ctx, x, y + 15, '#593319', s, 1);
      px(ctx, x + 8, y, '#683D20', 1, 7);
      px(ctx, x + 4, y + 8, '#683D20', 1, 7);
      px(ctx, x + 2, y + 2, '#593319', 1, 1);
      px(ctx, x + 12, y + 10, '#593319', 1, 1);
      break;
    case 'floor_checker': {
      const dark = '#1E1B2E';
      const darkHi = '#2B2742';
      const light = '#D8D4E8';
      const lightHi = '#EDEAF6';
      px(ctx, x, y, light, 8, 8);
      px(ctx, x, y, lightHi, 7, 1);
      px(ctx, x + 8, y, dark, 8, 8);
      px(ctx, x + 8, y, darkHi, 7, 1);
      px(ctx, x, y + 8, dark, 8, 8);
      px(ctx, x, y + 8, darkHi, 7, 1);
      px(ctx, x + 8, y + 8, light, 8, 8);
      px(ctx, x + 8, y + 8, lightHi, 7, 1);
      break;
    }
    case 'floor_stone':
      px(ctx, x, y, '#334155', s, s);
      px(ctx, x + 1, y + 1, '#475569', 6, 6);
      px(ctx, x + 1, y + 1, '#64748B', 5, 1);
      px(ctx, x + 9, y + 9, '#475569', 6, 6);
      px(ctx, x + 9, y + 9, '#64748B', 5, 1);
      px(ctx, x, y + 8, '#1E293B', s, 1);
      px(ctx, x + 8, y, '#1E293B', 1, s);
      break;
    case 'floor_metal':
      px(ctx, x, y, '#1E293B', s, s);
      px(ctx, x + 1, y + 1, '#283548', s - 2, s - 2);
      px(ctx, x + 1, y + 1, '#3B4D66', s - 2, 1);
      px(ctx, x + 2, y + 2, '#64748B', 2, 2);
      px(ctx, x + 12, y + 12, '#64748B', 2, 2);
      break;
    case 'floor_carpet_red':
      px(ctx, x, y, '#7F1D1D', s, s);
      px(ctx, x + 1, y + 1, '#991B1B', s - 2, s - 2);
      px(ctx, x + 2, y + 2, '#B91C1C', s - 4, s - 4);
      px(ctx, x + 6, y + 6, '#F59E0B', 4, 4);
      px(ctx, x + 7, y + 7, '#FDE047', 2, 2);
      break;
    case 'floor_carpet_purple':
      px(ctx, x, y, '#3B0764', s, s);
      px(ctx, x + 1, y + 1, '#4C1D95', s - 2, s - 2);
      px(ctx, x + 2, y + 2, '#5B21B6', s - 4, s - 4);
      px(ctx, x + 6, y + 6, '#C084FC', 4, 4);
      px(ctx, x + 7, y + 7, '#F3E8FF', 2, 2);
      break;
    case 'floor_neon':
      px(ctx, x, y, '#07151C', s, s);
      px(ctx, x, y + s - 1, '#0E3A4A', s, 1);
      px(ctx, x + s - 1, y, '#0E3A4A', 1, s);
      if ((x + y) % 32 === 0) px(ctx, x + 6, y + 6, frame % 2 === 0 ? '#22C55E' : '#38BDF8', 2, 2);
      break;
    case 'floor_lava': {
      const f = frame % 3;
      px(ctx, x, y, '#B91C1C', s, s);
      px(ctx, x + 1, y + 1, '#DC2626', s - 2, s - 2);
      px(ctx, x + 2 + f, y + 3, '#F97316', 6, 4);
      px(ctx, x + 7 - f, y + 10, '#FACC15', 5, 3);
      px(ctx, x + 3 + f, y + 4, '#FEF08A', 2, 1);
      break;
    }
    case 'floor_water': {
      const f = frame % 3;
      px(ctx, x, y, '#0369A1', s, s);
      px(ctx, x + 1, y + 1, '#0284C7', s - 2, s - 2);
      px(ctx, x + 2 + f, y + 4, '#38BDF8', 7, 2);
      px(ctx, x + 5 - f, y + 11, '#7DD3FC', 6, 2);
      break;
    }
    case 'rug_exit':
      px(ctx, x, y, '#991B1B', s, s);
      px(ctx, x + 1, y + 2, '#FACC15', s - 2, s - 4);
      px(ctx, x + 3, y + 4, '#DC2626', s - 6, s - 8);
      px(ctx, x + 6, y + 10, '#FEF08A', 4, 2);
      break;
    case 'counter':
      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x, y + s - 2, s, 2);
      px(ctx, x, y, '#334155', s, s - 1);
      px(ctx, x, y, '#E2E8F0', s, 5);
      px(ctx, x, y, '#F8FAFC', s, 1);
      px(ctx, x, y + 5, '#1E293B', s, 2);
      px(ctx, x + 2, y + 8, '#64748B', s - 4, 5);
      break;
    case 'table':
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 1, y + s - 2, s - 2, 2);
      px(ctx, x, y, '#5C3A21', s, s - 1);
      px(ctx, x + 1, y + 1, '#B45309', s - 2, s - 5);
      px(ctx, x + 2, y + 2, '#D97706', s - 4, s - 7);
      px(ctx, x + 3, y + 3, '#FDE68A', 4, 2);
      px(ctx, x + 2, y + s - 4, '#3F2312', 3, 3);
      px(ctx, x + s - 5, y + s - 4, '#3F2312', 3, 3);
      break;
    case 'stage': {
      const glow = frame % 2 === 0 ? '#FACC15' : '#F472B6';
      px(ctx, x, y, '#4C1D95', s, s);
      px(ctx, x, y, '#7E22CE', s, s - 3);
      px(ctx, x + 2, y + 4, glow, 3, 2);
      px(ctx, x + 10, y + 8, glow, 3, 2);
      break;
    }
    case 'curtain_purple':
      px(ctx, x, y, '#4C1D95', s, s);
      for (let cx = 0; cx < s; cx += 4) {
        px(ctx, x + cx, y, '#7E22CE', 2, s);
        px(ctx, x + cx + 1, y, '#A855F7', 1, s - 2);
      }
      px(ctx, x, y + s - 2, '#FACC15', s, 2);
      break;
    case 'fireplace': {
      const f = frame % 2;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x + 1, y + s - 2, s - 2, 2);
      px(ctx, x, y, '#57534E', s, s - 1);
      px(ctx, x + 1, y + 1, '#78716C', s - 2, 3);
      px(ctx, x + 2, y + 4, '#1C1917', s - 4, s - 5);
      px(ctx, x + 4, y + 8 - f, '#EF4444', s - 8, 6 + f);
      px(ctx, x + 6, y + 10 - f, '#FACC15', s - 12, 4 + f);
      break;
    }
    case 'bookshelf':
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x, y + s - 2, s, 2);
      px(ctx, x, y, '#78350F', s, s - 1);
      px(ctx, x + 1, y + 1, '#92400E', s - 2, 1);
      px(ctx, x + 2, y + 2, '#EF4444', 3, 4);
      px(ctx, x + 6, y + 2, '#3B82F6', 3, 4);
      px(ctx, x + 10, y + 2, '#22C55E', 4, 4);
      px(ctx, x + 2, y + 9, '#FACC15', 4, 4);
      px(ctx, x + 7, y + 9, '#EC4899', 3, 4);
      px(ctx, x + 11, y + 9, '#A855F7', 3, 4);
      break;
    case 'arcade_cab': {
      const glow = frame % 2 === 0 ? '#4ADE80' : '#38BDF8';
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(x + 1, y + s - 2, s - 2, 2);
      px(ctx, x, y, '#0F172A', s, s - 1);
      px(ctx, x + 2, y + 1, '#1E293B', s - 4, s - 3);
      px(ctx, x + 3, y + 3, glow, s - 6, 6);
      px(ctx, x + 4, y + 4, '#FFFFFF', 2, 1);
      px(ctx, x + 4, y + 11, '#EF4444', 2, 2);
      px(ctx, x + 9, y + 11, '#FACC15', 2, 2);
      break;
    }
    case 'fossil':
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 1, y + s - 2, s - 2, 2);
      px(ctx, x, y, '#292524', s, s - 1);
      px(ctx, x + 2, y + 2, '#44403C', s - 4, s - 5);
      px(ctx, x + 4, y + 4, '#FEF3C7', 8, 3);
      px(ctx, x + 6, y + 7, '#FEF3C7', 4, 5);
      break;
    case 'radar': {
      const ping = frame % 2 === 0 ? '#4ADE80' : '#16A34A';
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 1, y + s - 2, s - 2, 2);
      px(ctx, x, y, '#0F172A', s, s - 1);
      px(ctx, x + 2, y + 2, '#052E16', s - 4, s - 5);
      px(ctx, x + 4, y + 4, ping, s - 8, 1);
      px(ctx, x + 7, y + 3, ping, 2, s - 7);
      px(ctx, x + 10, y + 6, '#FACC15', 2, 2);
      break;
    }
    case 'security_door_left':
    case 'security_door_right': {
      const isClosed =
        kind === 'security_door_left' ? Boolean(closedDoors?.left) : Boolean(closedDoors?.right);
      if (isClosed) {
        px(ctx, x, y, '#475569', s, s);
        px(ctx, x + 1, y + 2, '#94A3B8', s - 2, 3);
        px(ctx, x + 1, y + 8, '#FACC15', s - 2, 2);
        px(ctx, x + 1, y + 12, '#0F172A', s - 2, 2);
      } else {
        px(ctx, x, y, '#1E293B', s, s);
        px(ctx, x + 6, y, '#334155', 4, s);
      }
      break;
    }
  }
}

const interiorTileCache = new Map<string, HTMLCanvasElement>();

export function getCachedInteriorTileCanvas(
  kind: InteriorTileKind,
  wallColor: string,
  frameBucket: number,
  leftDoorClosed = false,
  rightDoorClosed = false
): HTMLCanvasElement {
  const bucket = kind === 'stage' ? frameBucket % 8 : 0;
  const doorState =
    kind === 'security_door_left'
      ? leftDoorClosed
        ? 1
        : 0
      : kind === 'security_door_right'
        ? rightDoorClosed
          ? 1
          : 0
        : 0;
  const key = `${kind}|${wallColor}|${bucket}|${doorState}`;
  const hit = interiorTileCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(QUIME_TILE_SIZE, QUIME_TILE_SIZE);
  drawInteriorTile(ctx, kind, 0, 0, wallColor, bucket, {
    left: leftDoorClosed,
    right: rightDoorClosed,
  });

  if (interiorTileCache.size >= 400) {
    const oldest = interiorTileCache.keys().next().value;
    if (oldest !== undefined) interiorTileCache.delete(oldest);
  }
  interiorTileCache.set(key, c);
  return c;
}

export type AnimatronicId =
  | 'freddy_php'
  | 'bonnie_sql'
  | 'chica_css'
  | 'foxy_git'
  | 'mangle_react'
  | 'spring_ts'
  | 'puppet_async'
  | 'golden_pdo'
  | 'phantom_dom'
  | 'scrap_rust'
  | 'music_docker'
  | 'endo_jwt';

const animatronicCache = new Map<string, HTMLCanvasElement>();

export function getAnimatronicSprite(
  id: AnimatronicId,
  walkStep: 0 | 1,
  eyesGlowing = true,
  performInstrument?: string | null
): HTMLCanvasElement {
  const key = `${id}:${walkStep}:${eyesGlowing ? 1 : 0}:${performInstrument ?? 'none'}`;
  const hit = animatronicCache.get(key);
  if (hit) return hit;

  // 30x40 = exact 1.25x of the 24x32 player sprite
  const [c, ctx] = makeCanvas(30, 40);
  const bob = walkStep === 1 ? -1 : 0;

  const palettes: Record<
    AnimatronicId,
    { body: string; belly: string; accent: string; eye: string; ear: 'round' | 'tall' | 'tuft' | 'fox' | 'crown' | 'mask' | 'dj' | 'endo' }
  > = {
    freddy_php: { body: '#78350F', belly: '#B45309', accent: '#1E293B', eye: '#38BDF8', ear: 'round' },
    bonnie_sql: { body: '#4C1D95', belly: '#7C3AED', accent: '#EF4444', eye: '#F43F5E', ear: 'tall' },
    chica_css: { body: '#CA8A04', belly: '#FEF08A', accent: '#F97316', eye: '#EC4899', ear: 'tuft' },
    foxy_git: { body: '#991B1B', belly: '#DC2626', accent: '#1E293B', eye: '#FACC15', ear: 'fox' },
    mangle_react: { body: '#E2E8F0', belly: '#F472B6', accent: '#EC4899', eye: '#FACC15', ear: 'fox' },
    spring_ts: { body: '#365314', belly: '#65A30D', accent: '#1E293B', eye: '#BEF264', ear: 'tall' },
    puppet_async: { body: '#1E1B4B', belly: '#F8FAFC', accent: '#6366F1', eye: '#A855F7', ear: 'mask' },
    golden_pdo: { body: '#B45309', belly: '#FDE047', accent: '#1E293B', eye: '#FFFFFF', ear: 'crown' },
    phantom_dom: { body: '#064E3B', belly: '#10B981', accent: '#047857', eye: '#6EE7B7', ear: 'round' },
    scrap_rust: { body: '#7C2D12', belly: '#EA580C', accent: '#334155', eye: '#FDBA74', ear: 'fox' },
    music_docker: { body: '#0369A1', belly: '#38BDF8', accent: '#EC4899', eye: '#E0F2FE', ear: 'dj' },
    endo_jwt: { body: '#475569', belly: '#94A3B8', accent: '#38BDF8', eye: '#F87171', ear: 'endo' },
  };

  const p = palettes[id] ?? palettes.freddy_php;
  const bodyOutline = shadeHex(p.body, -68);
  const bodyDark = shadeHex(p.body, -24);
  const bodyLight = shadeHex(p.body, 20);
  const bellyLight = shadeHex(p.belly, 22);
  const endoDark = '#334155';
  const endoLight = '#94A3B8';

  // Ground shadow (y = 35..38, x = 7..23)
  ctx.fillStyle = 'rgba(15, 12, 28, 0.42)';
  ctx.fillRect(9, 35, 12, 1);
  ctx.fillRect(7, 36, 16, 2);
  ctx.fillRect(9, 38, 12, 1);

  // Articulated robotic legs + endo-joints + feet (y = 26..36)
  const leftStride = walkStep === 0 ? 0 : 1;
  const rightStride = walkStep === 1 ? 0 : 1;

  // Left leg (x = 9..13, foot x = 8..13)
  px(ctx, 9, 26 + leftStride, bodyOutline, 5, 4);
  px(ctx, 10, 26 + leftStride, p.body, 3, 3);
  px(ctx, 10, 26 + leftStride, bodyLight, 2, 1);
  px(ctx, 10, 30 + leftStride, endoDark, 3, 1);
  px(ctx, 11, 30 + leftStride, endoLight, 1, 1);
  px(ctx, 9, 31 + leftStride, bodyOutline, 5, 3);
  px(ctx, 10, 31 + leftStride, bodyDark, 3, 2);
  px(ctx, 8, 34 + leftStride, bodyOutline, 6, 3);
  px(ctx, 9, 34 + leftStride, bodyDark, 4, 2);
  px(ctx, 9, 35 + leftStride, p.belly, 1, 1);
  px(ctx, 11, 35 + leftStride, p.belly, 2, 1);

  // Right leg (x = 16..20, foot x = 16..21)
  px(ctx, 16, 26 + rightStride, bodyOutline, 5, 4);
  px(ctx, 17, 26 + rightStride, p.body, 3, 3);
  px(ctx, 17, 26 + rightStride, bodyLight, 2, 1);
  px(ctx, 17, 30 + rightStride, endoDark, 3, 1);
  px(ctx, 18, 30 + rightStride, endoLight, 1, 1);
  px(ctx, 16, 31 + rightStride, bodyOutline, 5, 3);
  px(ctx, 17, 31 + rightStride, bodyDark, 3, 2);
  px(ctx, 16, 34 + rightStride, bodyOutline, 6, 3);
  px(ctx, 17, 34 + rightStride, bodyDark, 4, 2);
  px(ctx, 17, 35 + rightStride, p.belly, 2, 1);
  px(ctx, 20, 35 + rightStride, p.belly, 1, 1);

  // Endo pelvis connector (y = 25..27 + bob)
  px(ctx, 10, 25 + bob, bodyOutline, 10, 3);
  px(ctx, 11, 25 + bob, endoDark, 8, 2);
  px(ctx, 12, 26 + bob, endoLight, 6, 1);

  // Broad animatronic torso + belly plate + chest accent/bowtie (x = 7..23, y = 15..27 + bob)
  px(ctx, 7, 15 + bob, bodyOutline, 16, 11);
  px(ctx, 8, 16 + bob, p.body, 14, 9);
  px(ctx, 8, 16 + bob, bodyLight, 14, 2);
  px(ctx, 8, 23 + bob, bodyDark, 14, 2);

  if (id === 'endo_jwt') {
    px(ctx, 10, 18 + bob, '#1E293B', 10, 6);
    px(ctx, 11, 18 + bob, '#CBD5E1', 8, 1);
    px(ctx, 11, 20 + bob, '#CBD5E1', 8, 1);
    px(ctx, 11, 22 + bob, '#CBD5E1', 8, 1);
    px(ctx, 14, 17 + bob, '#64748B', 2, 7);
    px(ctx, 13, 17 + bob, p.accent, 4, 2);
  } else if (id === 'puppet_async') {
    px(ctx, 10, 18 + bob, '#1E1B4B', 10, 6);
    px(ctx, 14, 18 + bob, '#F8FAFC', 2, 1);
    px(ctx, 14, 20 + bob, '#F8FAFC', 2, 1);
    px(ctx, 14, 22 + bob, '#F8FAFC', 2, 1);
  } else {
    px(ctx, 10, 18 + bob, bodyDark, 10, 6);
    px(ctx, 10, 18 + bob, p.belly, 10, 5);
    px(ctx, 11, 18 + bob, bellyLight, 8, 1);

    if (id === 'mangle_react' || id === 'scrap_rust') {
      px(ctx, 11, 21 + bob, endoDark, 3, 2);
      px(ctx, 12, 21 + bob, p.accent, 1, 2);
    }

    if (id === 'chica_css') {
      px(ctx, 10, 16 + bob, '#F8FAFC', 10, 4);
      px(ctx, 11, 17 + bob, '#EC4899', 2, 1);
      px(ctx, 14, 18 + bob, '#38BDF8', 2, 1);
      px(ctx, 17, 17 + bob, '#F97316', 2, 1);
    } else {
      // Classic bowtie + chest buttons
      px(ctx, 12, 16 + bob, p.accent, 2, 3);
      px(ctx, 14, 17 + bob, shadeHex(p.accent, 30), 2, 1);
      px(ctx, 16, 16 + bob, p.accent, 2, 3);
      px(ctx, 14, 20 + bob, bodyOutline, 2, 1);
      px(ctx, 14, 22 + bob, bodyOutline, 2, 1);
    }
  }

  // Articulated segmented arms + hands (x = 4..7 and x = 23..26, y = 16..26 + bob)
  const armLift = performInstrument ? (walkStep === 1 ? -2 : 0) : 0;
  const leftArmY = 16 + bob + armLift;
  const rightArmY = 16 + bob - armLift;

  // Left arm
  px(ctx, 6, leftArmY + 1, endoDark, 1, 2);
  px(ctx, 3, leftArmY, bodyOutline, 4, 4);
  px(ctx, 4, leftArmY + 1, p.body, 2, 3);
  px(ctx, 4, leftArmY + 1, bodyLight, 2, 1);
  px(ctx, 4, leftArmY + 4, endoDark, 2, 1);
  px(ctx, 4, leftArmY + 4, endoLight, 1, 1);
  px(ctx, 3, leftArmY + 5, bodyOutline, 4, 3);
  px(ctx, 4, leftArmY + 5, bodyDark, 2, 2);
  px(ctx, 3, leftArmY + 8, bodyOutline, 4, 3);
  px(ctx, 4, leftArmY + 8, p.belly, 2, 2);
  px(ctx, 4, leftArmY + 10, endoLight, 1, 1);
  if (id === 'puppet_async') {
    px(ctx, 4, leftArmY + 2, '#F8FAFC', 2, 1);
    px(ctx, 4, leftArmY + 6, '#F8FAFC', 2, 1);
  }

  // Right arm
  px(ctx, 23, rightArmY + 1, endoDark, 1, 2);
  px(ctx, 23, rightArmY, bodyOutline, 4, 4);
  px(ctx, 24, rightArmY + 1, p.body, 2, 3);
  px(ctx, 24, rightArmY + 1, bodyLight, 2, 1);
  px(ctx, 24, rightArmY + 4, endoDark, 2, 1);
  px(ctx, 25, rightArmY + 4, endoLight, 1, 1);
  px(ctx, 23, rightArmY + 5, bodyOutline, 4, 3);
  px(ctx, 24, rightArmY + 5, bodyDark, 2, 2);
  if (id === 'foxy_git') {
    px(ctx, 24, rightArmY + 8, '#CBD5E1', 2, 2);
    px(ctx, 25, rightArmY + 9, '#F8FAFC', 2, 2);
    px(ctx, 24, rightArmY + 11, '#94A3B8', 2, 1);
  } else {
    px(ctx, 23, rightArmY + 8, bodyOutline, 4, 3);
    px(ctx, 24, rightArmY + 8, p.belly, 2, 2);
    px(ctx, 25, rightArmY + 10, endoLight, 1, 1);
  }
  if (id === 'puppet_async') {
    px(ctx, 24, rightArmY + 2, '#F8FAFC', 2, 1);
    px(ctx, 24, rightArmY + 6, '#F8FAFC', 2, 1);
  }

  // Character-specific ears/hat/crown/antennae behind head (y = 0..6 + bob)
  if (p.ear === 'round' || p.ear === 'crown') {
    px(ctx, 5, 2 + bob, bodyOutline, 4, 4);
    px(ctx, 6, 3 + bob, p.body, 2, 2);
    px(ctx, 6, 3 + bob, p.belly, 1, 2);
    px(ctx, 21, 2 + bob, bodyOutline, 4, 4);
    px(ctx, 22, 3 + bob, p.body, 2, 2);
    px(ctx, 23, 3 + bob, p.belly, 1, 2);
    if (p.ear === 'crown') {
      px(ctx, 10, 4 + bob, bodyOutline, 10, 2);
      px(ctx, 11, 2 + bob, '#CA8A04', 8, 3);
      px(ctx, 11, 0 + bob, '#FACC15', 2, 3);
      px(ctx, 14, 0 + bob, '#FACC15', 2, 3);
      px(ctx, 17, 0 + bob, '#FACC15', 2, 3);
      px(ctx, 11, 3 + bob, '#FEF08A', 8, 1);
      px(ctx, 14, 2 + bob, '#EF4444', 2, 1);
    } else {
      px(ctx, 11, 4 + bob, bodyOutline, 8, 2);
      px(ctx, 11, 4 + bob, p.accent, 8, 1);
      px(ctx, 12, 1 + bob, bodyOutline, 6, 3);
      px(ctx, 13, 1 + bob, p.accent, 4, 3);
      px(ctx, 13, 3 + bob, shadeHex(p.accent, 35), 4, 1);
    }
  } else if (p.ear === 'tall') {
    px(ctx, 8, 0 + bob, bodyOutline, 4, 6);
    px(ctx, 9, 1 + bob, p.body, 2, 4);
    px(ctx, 9, 2 + bob, p.belly, 2, 2);
    px(ctx, 9, 3 + bob, endoDark, 2, 1);
    if (id === 'spring_ts') {
      px(ctx, 18, 2 + bob, bodyOutline, 4, 4);
      px(ctx, 19, 3 + bob, p.body, 2, 2);
      px(ctx, 20, 1 + bob, bodyOutline, 3, 2);
      px(ctx, 21, 1 + bob, endoDark, 1, 1);
    } else {
      px(ctx, 18, 0 + bob, bodyOutline, 4, 6);
      px(ctx, 19, 1 + bob, p.body, 2, 4);
      px(ctx, 19, 2 + bob, p.belly, 2, 2);
      px(ctx, 19, 3 + bob, endoDark, 2, 1);
    }
  } else if (p.ear === 'fox') {
    px(ctx, 6, 1 + bob, bodyOutline, 4, 5);
    px(ctx, 7, 2 + bob, p.body, 2, 3);
    px(ctx, 7, 3 + bob, p.belly, 1, 2);
    px(ctx, 20, 1 + bob, bodyOutline, 4, 5);
    px(ctx, 21, 2 + bob, p.body, 2, 3);
    px(ctx, 22, 3 + bob, p.belly, 1, 2);
  } else if (p.ear === 'dj') {
    px(ctx, 10, 0 + bob, '#38BDF8', 1, 2);
    px(ctx, 19, 0 + bob, '#38BDF8', 1, 2);
    px(ctx, 6, 2 + bob, bodyOutline, 18, 4);
    px(ctx, 7, 3 + bob, '#38BDF8', 16, 2);
    px(ctx, 9, 2 + bob, '#E0F2FE', 12, 1);
  } else if (p.ear === 'endo') {
    px(ctx, 9, 0 + bob, '#64748B', 2, 5);
    px(ctx, 9, 0 + bob, p.accent, 2, 2);
    px(ctx, 19, 0 + bob, '#64748B', 2, 5);
    px(ctx, 19, 0 + bob, p.accent, 2, 2);
  } else if (p.ear === 'tuft') {
    px(ctx, 12, 1 + bob, bodyOutline, 6, 4);
    px(ctx, 13, 1 + bob, p.body, 4, 4);
    px(ctx, 14, 2 + bob, p.belly, 2, 2);
  }

  // Detailed head (x = 7..23, y = 5..15 + bob)
  px(ctx, 7, 5 + bob, bodyOutline, 16, 11);
  px(ctx, 8, 6 + bob, p.body, 14, 9);
  px(ctx, 9, 6 + bob, bodyLight, 12, 1);
  px(ctx, 8, 13 + bob, bodyDark, 14, 2);
  // Cheekbone flares
  px(ctx, 6, 10 + bob, bodyOutline, 1, 4);
  px(ctx, 23, 10 + bob, bodyOutline, 1, 4);
  px(ctx, 7, 11 + bob, p.body, 1, 2);
  px(ctx, 22, 11 + bob, p.body, 1, 2);

  if (p.ear === 'dj') {
    // Oversized DJ ear cups
    px(ctx, 4, 6 + bob, bodyOutline, 4, 7);
    px(ctx, 5, 7 + bob, '#EC4899', 2, 5);
    px(ctx, 5, 8 + bob, '#38BDF8', 1, 3);
    px(ctx, 22, 6 + bob, bodyOutline, 4, 7);
    px(ctx, 23, 7 + bob, '#EC4899', 2, 5);
    px(ctx, 24, 8 + bob, '#38BDF8', 1, 3);
  } else if (p.ear === 'mask') {
    // Puppet mask faceplate
    px(ctx, 8, 6 + bob, '#F8FAFC', 14, 9);
    px(ctx, 10, 10 + bob, '#6366F1', 2, 4);
    px(ctx, 18, 10 + bob, '#6366F1', 2, 4);
    px(ctx, 8, 11 + bob, '#EC4899', 2, 2);
    px(ctx, 20, 11 + bob, '#EC4899', 2, 2);
  } else if (p.ear === 'endo') {
    px(ctx, 9, 6 + bob, '#CBD5E1', 12, 1);
    px(ctx, 14, 6 + bob, '#94A3B8', 2, 5);
  }

  // Dark eye sockets + glowing pupils + subtle highlight
  px(ctx, 9, 8 + bob, '#09090B', 4, 3);
  px(ctx, 17, 8 + bob, '#09090B', 4, 3);
  if (eyesGlowing) {
    px(ctx, 10, 8 + bob, p.eye, 2, 2);
    px(ctx, 11, 8 + bob, '#FFFFFF', 1, 1);
    px(ctx, 18, 8 + bob, p.eye, 2, 2);
    px(ctx, 19, 8 + bob, '#FFFFFF', 1, 1);
  } else {
    px(ctx, 10, 9 + bob, '#27272A', 2, 1);
    px(ctx, 18, 9 + bob, '#27272A', 2, 1);
  }

  if (id === 'foxy_git') {
    px(ctx, 17, 7 + bob, '#09090B', 4, 4);
    px(ctx, 16, 7 + bob, '#1E293B', 6, 1);
  } else if (id === 'mangle_react') {
    px(ctx, 8, 11 + bob, '#EC4899', 2, 2);
    px(ctx, 20, 11 + bob, '#EC4899', 2, 2);
  }

  // Snout & endo teeth (y = 11..14 + bob)
  if (p.ear === 'mask') {
    px(ctx, 11, 12 + bob, '#1E1B4B', 8, 2);
    px(ctx, 12, 11 + bob, '#1E1B4B', 1, 1);
    px(ctx, 17, 11 + bob, '#1E1B4B', 1, 1);
  } else if (p.ear === 'tuft') {
    px(ctx, 11, 11 + bob, '#EA580C', 8, 3);
    px(ctx, 12, 11 + bob, '#FB923C', 6, 2);
    px(ctx, 12, 13 + bob, '#09090B', 6, 1);
    px(ctx, 13, 13 + bob, '#F8FAFC', 1, 1);
    px(ctx, 16, 13 + bob, '#F8FAFC', 1, 1);
  } else {
    px(ctx, 11, 11 + bob, p.belly, 8, 2);
    px(ctx, 12, 11 + bob, bellyLight, 6, 1);
    px(ctx, 14, 11 + bob, '#09090B', 2, 1);
    px(ctx, 11, 13 + bob, '#09090B', 8, 2);
    px(ctx, 12, 13 + bob, '#F8FAFC', 1, 1);
    px(ctx, 14, 13 + bob, '#F8FAFC', 2, 1);
    px(ctx, 17, 13 + bob, '#F8FAFC', 1, 1);
    px(ctx, 11, 14 + bob, bodyDark, 8, 1);
    px(ctx, 13, 14 + bob, '#E2E8F0', 1, 1);
    px(ctx, 16, 14 + bob, '#E2E8F0', 1, 1);
  }

  // Stage Performance Instrument Overlay (scaled for 30x40)
  if (performInstrument === 'mic') {
    px(ctx, 24, 14 + bob - armLift, '#CBD5E1', 3, 3);
    px(ctx, 25, 14 + bob - armLift, '#F8FAFC', 1, 1);
    px(ctx, 25, 17 + bob - armLift, '#334155', 2, 6);
  } else if (performInstrument === 'guitar' || performInstrument === 'keytar' || performInstrument === 'bass') {
    const gCol = performInstrument === 'keytar' ? '#EC4899' : performInstrument === 'bass' ? '#10B981' : '#EF4444';
    px(ctx, 5, 20 + bob, gCol, 16, 4);
    px(ctx, 6, 21 + bob, '#F8FAFC', 4, 2);
    px(ctx, 21, 19 + bob, '#334155', 6, 2);
    px(ctx, 25, 18 + bob, '#F8FAFC', 3, 2);
  } else if (performInstrument === 'keyboard' || performInstrument === 'synth' || performInstrument === 'dj') {
    px(ctx, 3, 23 + bob, '#1E293B', 24, 5);
    px(ctx, 5, 23 + bob, performInstrument === 'dj' ? '#38BDF8' : '#F8FAFC', 20, 2);
    px(ctx, 6, 26 + bob, '#64748B', 3, 2);
    px(ctx, 21, 26 + bob, '#64748B', 3, 2);
  } else if (performInstrument === 'drums') {
    px(ctx, 3, 24, '#FACC15', 7, 6);
    px(ctx, 4, 24, '#FEF08A', 5, 2);
    px(ctx, 20, 24, '#FACC15', 7, 6);
    px(ctx, 21, 24, '#FEF08A', 5, 2);
    px(ctx, 10, 22, '#E2E8F0', 10, 7);
    px(ctx, 11, 23, '#94A3B8', 8, 2);
  } else if (performInstrument === 'sax') {
    px(ctx, 20, 14 + bob, '#FACC15', 3, 9);
    px(ctx, 22, 21 + bob, '#FEF08A', 4, 3);
  } else if (performInstrument === 'musicbox') {
    px(ctx, 7, 22 + bob, '#6366F1', 16, 6);
    px(ctx, 8, 23 + bob, '#818CF8', 14, 2);
    px(ctx, 12, 20 + bob, '#FACC15', 6, 2);
  }

  if (animatronicCache.size > 300) {
    animatronicCache.clear();
  }
  animatronicCache.set(key, c);
  return c;
}
