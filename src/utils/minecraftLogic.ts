// Pure Voxel Sandbox engine for Minecraft (O-Craft 3D)
// Decoupled terrain generator, 3D DDA voxel raycaster, face-culled mesh builder & collision math.

export type BlockId =
  | 'grass'
  | 'dirt'
  | 'stone'
  | 'cobble'
  | 'wood'
  | 'planks'
  | 'leaves'
  | 'brick'
  | 'glass'
  | 'glowstone'
  | 'sand'
  | 'water'
  | 'tnt'
  | 'diamond_ore'
  | 'gold_block'
  | 'crafting_table'
  | 'bookshelf'
  | 'chest'
  | 'snow'
  | 'ice'
  | 'obsidian'
  | 'sea_lantern';

export interface BlockSpec {
  id: BlockId;
  name: string;
  transparent?: boolean;
  emissive?: boolean;
  emissiveColor?: string;
  explosive?: boolean;
  liquid?: boolean;
  hotbarIndex?: number; // 1..9
  topColor: string;
  sideColor: string;
  bottomColor: string;
  accentColor: string;
}

export const MINECRAFT_BLOCKS: BlockSpec[] = [
  {
    id: 'grass',
    name: 'Grama',
    hotbarIndex: 1,
    topColor: '#5BA83F',
    sideColor: '#866043',
    bottomColor: '#7A5438',
    accentColor: '#4A9332',
  },
  {
    id: 'dirt',
    name: 'Terra',
    hotbarIndex: 2,
    topColor: '#866043',
    sideColor: '#866043',
    bottomColor: '#724E34',
    accentColor: '#69472F',
  },
  {
    id: 'stone',
    name: 'Pedra',
    hotbarIndex: 3,
    topColor: '#8A8E94',
    sideColor: '#80848A',
    bottomColor: '#72767C',
    accentColor: '#63686E',
  },
  {
    id: 'cobble',
    name: 'Pedregulho',
    hotbarIndex: 4,
    topColor: '#7A7E84',
    sideColor: '#73777D',
    bottomColor: '#65696F',
    accentColor: '#52565C',
  },
  {
    id: 'wood',
    name: 'Tronco',
    hotbarIndex: 5,
    topColor: '#A98759',
    sideColor: '#6E4C2E',
    bottomColor: '#A98759',
    accentColor: '#4E341E',
  },
  {
    id: 'planks',
    name: 'Tábuas',
    hotbarIndex: 6,
    topColor: '#B89056',
    sideColor: '#B0874E',
    bottomColor: '#9E7843',
    accentColor: '#876434',
  },
  {
    id: 'brick',
    name: 'Tijolos',
    hotbarIndex: 7,
    topColor: '#A14E3E',
    sideColor: '#9B4838',
    bottomColor: '#8A3E30',
    accentColor: '#CBD5E1',
  },
  {
    id: 'glass',
    name: 'Vidro',
    transparent: true,
    hotbarIndex: 8,
    topColor: '#A5F3FC',
    sideColor: '#A5F3FC',
    bottomColor: '#A5F3FC',
    accentColor: '#E0F2FE',
  },
  {
    id: 'tnt',
    name: 'TNT',
    explosive: true,
    hotbarIndex: 9,
    topColor: '#78716C',
    sideColor: '#DC2626',
    bottomColor: '#991B1B',
    accentColor: '#F8FAFC',
  },
  {
    id: 'glowstone',
    name: 'Pedra Luminosa',
    emissive: true,
    emissiveColor: '#F59E0B',
    topColor: '#FDE047',
    sideColor: '#FACC15',
    bottomColor: '#EAB308',
    accentColor: '#FEF9C3',
  },
  {
    id: 'sea_lantern',
    name: 'Lanterna Marinha',
    emissive: true,
    emissiveColor: '#38BDF8',
    topColor: '#CCFBF1',
    sideColor: '#99F6E4',
    bottomColor: '#5EEAD4',
    accentColor: '#0284C7',
  },
  {
    id: 'diamond_ore',
    name: 'Minério de Diamante',
    topColor: '#80848A',
    sideColor: '#80848A',
    bottomColor: '#72767C',
    accentColor: '#22D3EE',
  },
  {
    id: 'gold_block',
    name: 'Bloco de Ouro',
    topColor: '#FACC15',
    sideColor: '#EAB308',
    bottomColor: '#CA8A04',
    accentColor: '#FEF08A',
  },
  {
    id: 'crafting_table',
    name: 'Bancada',
    topColor: '#B88B4E',
    sideColor: '#9C6D38',
    bottomColor: '#8A5F2F',
    accentColor: '#4A2E14',
  },
  {
    id: 'bookshelf',
    name: 'Estante',
    topColor: '#B89056',
    sideColor: '#8B6538',
    bottomColor: '#A17C46',
    accentColor: '#EF4444',
  },
  {
    id: 'chest',
    name: 'Baú',
    topColor: '#B47B34',
    sideColor: '#9D6726',
    bottomColor: '#7C4F1A',
    accentColor: '#FDE047',
  },
  {
    id: 'snow',
    name: 'Neve',
    topColor: '#F8FAFC',
    sideColor: '#F1F5F9',
    bottomColor: '#E2E8F0',
    accentColor: '#CBD5E1',
  },
  {
    id: 'ice',
    name: 'Gelo',
    transparent: true,
    topColor: '#93C5FD',
    sideColor: '#7DD3FC',
    bottomColor: '#60A5FA',
    accentColor: '#E0F2FE',
  },
  {
    id: 'obsidian',
    name: 'Obsidiana',
    topColor: '#1E1B2E',
    sideColor: '#191627',
    bottomColor: '#120F1D',
    accentColor: '#7C3AED',
  },
  {
    id: 'leaves',
    name: 'Folhas',
    transparent: false,
    topColor: '#3E8432',
    sideColor: '#36752B',
    bottomColor: '#2B6122',
    accentColor: '#539E44',
  },
  {
    id: 'sand',
    name: 'Areia',
    topColor: '#E6D396',
    sideColor: '#DFC988',
    bottomColor: '#CFB878',
    accentColor: '#C5AE6E',
  },
  {
    id: 'water',
    name: 'Água',
    transparent: true,
    liquid: true,
    topColor: '#2563EB',
    sideColor: '#1D4ED8',
    bottomColor: '#1E40AF',
    accentColor: '#60A5FA',
  },
];

export const HOTBAR_BLOCKS: BlockSpec[] = MINECRAFT_BLOCKS.filter(
  (b) => typeof b.hotbarIndex === 'number'
).sort((a, b) => (a.hotbarIndex || 0) - (b.hotbarIndex || 0));

export const BLOCK_MAP: Record<BlockId, BlockSpec> = Object.fromEntries(
  MINECRAFT_BLOCKS.map((b) => [b.id, b])
) as Record<BlockId, BlockSpec>;

export const WORLD_HALF_SIZE = 16; // 32x32 playable terrain footprint (-16..15)
export const WORLD_MAX_Y = 20;
export const WATER_LEVEL = 3;

export function voxelKey(x: number, y: number, z: number): string {
  return `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
}

export function parseVoxelKey(key: string): [number, number, number] {
  const parts = key.split(',');
  return [Number(parts[0]), Number(parts[1]), Number(parts[2])];
}

function hash2D(x: number, z: number, seed: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz, seed);
  const b = hash2D(ix + 1, iz, seed);
  const c = hash2D(ix, iz + 1, seed);
  const d = hash2D(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function sampleTerrainHeight(x: number, z: number, seed: number): number {
  // Keep starter clearing near origin gentle and welcoming
  const distOrigin = Math.hypot(x, z);
  const n1 = smoothNoise((x + 40) * 0.12, (z + 40) * 0.12, seed);
  const n2 = smoothNoise((x + 90) * 0.28, (z + 90) * 0.28, seed + 13);
  let h = 3.2 + n1 * 4.4 + n2 * 1.4;
  // Carve a scenic pond around (-7, -6)
  const pondDist = Math.hypot(x + 7, z + 6);
  if (pondDist < 5.2) {
    h -= (5.2 - pondDist) * 0.85;
  }
  // Gentle flat terrace for spawn & starter cabin around (0, 2) to (6, -4)
  if (distOrigin < 5) {
    h = h * 0.35 + 4.4 * 0.65;
  }
  return Math.max(1, Math.min(11, Math.round(h)));
}

export function generateVoxelWorld(seed = 42): Map<string, BlockId> {
  const world = new Map<string, BlockId>();
  const set = (x: number, y: number, z: number, id: BlockId) => {
    if (
      x < -WORLD_HALF_SIZE ||
      x >= WORLD_HALF_SIZE ||
      z < -WORLD_HALF_SIZE ||
      z >= WORLD_HALF_SIZE ||
      y < 0 ||
      y > WORLD_MAX_Y
    ) {
      return;
    }
    world.set(voxelKey(x, y, z), id);
  };

  // 1. Base terrain + stone bedrock + sand beaches + water pond
  for (let x = -WORLD_HALF_SIZE; x < WORLD_HALF_SIZE; x++) {
    for (let z = -WORLD_HALF_SIZE; z < WORLD_HALF_SIZE; z++) {
      const h = sampleTerrainHeight(x, z, seed);
      for (let y = 0; y <= h; y++) {
        if (y === 0 || y <= h - 3) {
          set(x, y, z, 'stone');
        } else if (y < h) {
          set(x, y, z, h <= WATER_LEVEL + 1 ? 'sand' : 'dirt');
        } else {
          set(x, y, z, h <= WATER_LEVEL ? 'sand' : 'grass');
        }
      }
      // Fill pond up to WATER_LEVEL
      if (h < WATER_LEVEL) {
        for (let y = h + 1; y <= WATER_LEVEL; y++) {
          set(x, y, z, 'water');
        }
      }
    }
  }

  // 2. Starter Timber & Glowstone Cabin Landmark at (x: 3..7, z: -5..-1) facing spawn!
  const cabinBaseY = sampleTerrainHeight(5, -3, seed) + 1;
  for (let cx = 3; cx <= 7; cx++) {
    for (let cz = -5; cz <= -1; cz++) {
      // Level cobble foundation beneath cabin
      for (let fy = 1; fy < cabinBaseY; fy++) {
        set(cx, fy, cz, 'cobble');
      }
      set(cx, cabinBaseY - 1, cz, 'planks');
      const isEdge = cx === 3 || cx === 7 || cz === -5 || cz === -1;
      const isCorner = (cx === 3 || cx === 7) && (cz === -5 || cz === -1);
      const isDoor = cx === 5 && cz === -1;
      for (let dy = 0; dy <= 2; dy++) {
        if (!isEdge) {
          world.delete(voxelKey(cx, cabinBaseY + dy, cz));
          continue;
        }
        if (isDoor && dy <= 1) {
          world.delete(voxelKey(cx, cabinBaseY + dy, cz));
          continue;
        }
        if (isCorner) {
          set(cx, cabinBaseY + dy, cz, 'wood');
        } else if (dy === 1 && (cx === 5 || cz === -3)) {
          set(cx, cabinBaseY + dy, cz, 'glass');
        } else {
          set(cx, cabinBaseY + dy, cz, 'planks');
        }
      }
      // Pitched brick roof + glowstone lantern
      set(cx, cabinBaseY + 3, cz, 'brick');
    }
  }
  for (let cx = 4; cx <= 6; cx++) {
    for (let cz = -4; cz <= -2; cz++) {
      set(cx, cabinBaseY + 4, cz, 'brick');
    }
  }
  // Warm porch glowstone lanterns flanking the cabin door & interior furnishings
  set(4, cabinBaseY + 2, 0, 'glowstone');
  set(6, cabinBaseY + 2, 0, 'glowstone');
  set(4, cabinBaseY, -4, 'crafting_table');
  set(5, cabinBaseY, -4, 'chest');
  set(6, cabinBaseY, -4, 'bookshelf');
  set(6, cabinBaseY + 1, -4, 'bookshelf');
  // Hidden underground diamond ore vein
  set(2, 1, 2, 'diamond_ore');
  set(3, 1, 2, 'diamond_ore');
  set(2, 2, 2, 'diamond_ore');

  // 3. Scenic Oak Trees around perimeter & hills (avoiding spawn & cabin)
  const treeSpots: Array<[number, number]> = [
    [-10, -10],
    [-12, 3],
    [-9, 9],
    [-3, 11],
    [10, 9],
    [12, -2],
    [11, -10],
    [2, -12],
    [-4, -12],
    [8, 5],
    [-13, -4],
  ];

  for (const [tx, tz] of treeSpots) {
    const groundY = sampleTerrainHeight(tx, tz, seed);
    if (groundY <= WATER_LEVEL) continue;
    const trunkH = 4 + (Math.abs(tx * 3 + tz) % 2);
    for (let dy = 1; dy <= trunkH; dy++) {
      set(tx, groundY + dy, tz, 'wood');
    }
    const topY = groundY + trunkH;
    for (let lx = -2; lx <= 2; lx++) {
      for (let lz = -2; lz <= 2; lz++) {
        for (let ly = -1; ly <= 1; ly++) {
          const dist = Math.abs(lx) + Math.abs(lz) + Math.abs(ly);
          if (dist > 3) continue;
          if (lx === 0 && lz === 0 && ly <= 0) continue;
          const k = voxelKey(tx + lx, topY + ly, tz + lz);
          if (!world.has(k)) {
            set(tx + lx, topY + ly, tz + lz, 'leaves');
          }
        }
      }
    }
  }

  return world;
}

export function getSpawnPosition(world: Map<string, BlockId>, seed = 42): [number, number, number] {
  const sx = 0;
  const sz = 4;
  let topY = sampleTerrainHeight(sx, sz, seed);
  for (let y = WORLD_MAX_Y; y >= 0; y--) {
    const b = world.get(voxelKey(sx, y, sz));
    if (b && !BLOCK_MAP[b].liquid) {
      topY = y;
      break;
    }
  }
  return [sx + 0.5, topY + 2.65, sz + 0.5];
}

export interface VoxelHit {
  block: [number, number, number];
  normal: [number, number, number];
  placePos: [number, number, number];
  distance: number;
}

// Fast 3D DDA Voxel Raycaster (Amanatides & Woo) — pure math, zero allocations
export function raycastVoxelGrid(
  world: Map<string, BlockId>,
  origin: [number, number, number],
  dir: [number, number, number],
  maxDist = 7.5
): VoxelHit | null {
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (len < 1e-6) return null;
  const dx = dir[0] / len;
  const dy = dir[1] / len;
  const dz = dir[2] / len;

  let x = Math.floor(origin[0]);
  let y = Math.floor(origin[1]);
  let z = Math.floor(origin[2]);

  const stepX = dx >= 0 ? 1 : -1;
  const stepY = dy >= 0 ? 1 : -1;
  const stepZ = dz >= 0 ? 1 : -1;

  const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;

  let tMaxX =
    dx !== 0 ? ((dx > 0 ? x + 1 - origin[0] : origin[0] - x) * tDeltaX) : Infinity;
  let tMaxY =
    dy !== 0 ? ((dy > 0 ? y + 1 - origin[1] : origin[1] - y) * tDeltaY) : Infinity;
  let tMaxZ =
    dz !== 0 ? ((dz > 0 ? z + 1 - origin[2] : origin[2] - z) * tDeltaZ) : Infinity;

  let dist = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;

  for (let iter = 0; iter < 96 && dist <= maxDist; iter++) {
    const id = world.get(voxelKey(x, y, z));
    if (id && !BLOCK_MAP[id].liquid) {
      return {
        block: [x, y, z],
        normal: [nx, ny, nz],
        placePos: [x + nx, y + ny, z + nz],
        distance: dist,
      };
    }

    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      dist = tMaxX;
      tMaxX += tDeltaX;
      x += stepX;
      nx = -stepX;
      ny = 0;
      nz = 0;
    } else if (tMaxY < tMaxZ) {
      dist = tMaxY;
      tMaxY += tDeltaY;
      y += stepY;
      nx = 0;
      ny = -stepY;
      nz = 0;
    } else {
      dist = tMaxZ;
      tMaxZ += tDeltaZ;
      z += stepZ;
      nx = 0;
      ny = 0;
      nz = -stepZ;
    }
  }
  return null;
}

export function isSolidVoxel(world: Map<string, BlockId>, x: number, y: number, z: number): boolean {
  const id = world.get(voxelKey(x, y, z));
  if (!id) return false;
  return !BLOCK_MAP[id].liquid;
}

export function isPlayerColliding(
  world: Map<string, BlockId>,
  px: number,
  py: number, // eye Y
  pz: number,
  radius = 0.28,
  eyeHeight = 1.62,
  headClearance = 0.18
): boolean {
  const minX = Math.floor(px - radius);
  const maxX = Math.floor(px + radius);
  const minY = Math.floor(py - eyeHeight);
  const maxY = Math.floor(py + headClearance);
  const minZ = Math.floor(pz - radius);
  const maxZ = Math.floor(pz + radius);
  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        if (isSolidVoxel(world, x, y, z)) return true;
      }
    }
  }
  return false;
}

export function canPlaceBlockAt(
  world: Map<string, BlockId>,
  bx: number,
  by: number,
  bz: number,
  playerEye: [number, number, number]
): boolean {
  if (
    bx < -WORLD_HALF_SIZE ||
    bx >= WORLD_HALF_SIZE ||
    bz < -WORLD_HALF_SIZE ||
    bz >= WORLD_HALF_SIZE ||
    by < 0 ||
    by > WORLD_MAX_Y
  ) {
    return false;
  }
  const existing = world.get(voxelKey(bx, by, bz));
  if (existing && !BLOCK_MAP[existing].liquid) return false;
  // Prevent placing a block inside the player's own AABB
  const [px, py, pz] = playerEye;
  const overlapX = px + 0.28 > bx && px - 0.28 < bx + 1;
  const overlapY = py + 0.18 > by && py - 1.62 < by + 1;
  const overlapZ = pz + 0.28 > bz && pz - 0.28 < bz + 1;
  return !(overlapX && overlapY && overlapZ);
}

// Face-culled geometry buffers per block type (top, side, bottom groups)
export interface CulledGeometryBuffers {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

interface FaceDef {
  dir: [number, number, number];
  corners: Array<[number, number, number]>;
  uvs: Array<[number, number]>;
  shade: number;
  faceKind: 'top' | 'bottom' | 'side';
}

const VOXEL_FACES: FaceDef[] = [
  {
    dir: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 1.0,
    faceKind: 'top',
  },
  {
    dir: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 0.58,
    faceKind: 'bottom',
  },
  {
    dir: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 0.84,
    faceKind: 'side',
  },
  {
    dir: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 0.8,
    faceKind: 'side',
  },
  {
    dir: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 0.9,
    faceKind: 'side',
  },
  {
    dir: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 0.74,
    faceKind: 'side',
  },
];

export function buildCulledVoxelMeshData(
  world: Map<string, BlockId>
): Map<string, CulledGeometryBuffers> {
  const buckets = new Map<string, CulledGeometryBuffers>();
  const getBucket = (key: string) => {
    let b = buckets.get(key);
    if (!b) {
      b = { positions: [], normals: [], uvs: [], colors: [], indices: [] };
      buckets.set(key, b);
    }
    return b;
  };

  for (const [key, blockId] of world.entries()) {
    const [x, y, z] = parseVoxelKey(key);
    const spec = BLOCK_MAP[blockId];
    for (const face of VOXEL_FACES) {
      const nx = x + face.dir[0];
      const ny = y + face.dir[1];
      const nz = z + face.dir[2];
      const neighbor = world.get(voxelKey(nx, ny, nz));
      // Hide face if neighbor is opaque (or same transparent type like water-water)
      if (neighbor) {
        const nSpec = BLOCK_MAP[neighbor];
        if (!nSpec.transparent) continue;
        if (spec.transparent && neighbor === blockId) continue;
      }
      // Separate top/side/bottom textures for multi-face blocks
      const multiFace =
        blockId === 'grass' ||
        blockId === 'wood' ||
        blockId === 'tnt' ||
        blockId === 'crafting_table' ||
        blockId === 'bookshelf' ||
        blockId === 'chest';
      const matKey = multiFace ? `${blockId}:${face.faceKind}` : `${blockId}:side`;
      const bucket = getBucket(matKey);
      const baseVertex = bucket.positions.length / 3;
      const yScale = spec.liquid ? 0.86 : 1;

      for (let i = 0; i < 4; i++) {
        const [cx, cy, cz] = face.corners[i];
        bucket.positions.push(x + cx, y + cy * yScale, z + cz);
        bucket.normals.push(face.dir[0], face.dir[1], face.dir[2]);
        bucket.uvs.push(face.uvs[i][0], face.uvs[i][1]);
        bucket.colors.push(face.shade, face.shade, face.shade);
      }
      bucket.indices.push(
        baseVertex,
        baseVertex + 1,
        baseVertex + 2,
        baseVertex,
        baseVertex + 2,
        baseVertex + 3
      );
    }
  }
  return buckets;
}

export interface TntDetonationResult {
  destroyed: Array<[number, number, number, BlockId]>;
  chainCount: number;
}

export function detonateTnt(
  world: Map<string, BlockId>,
  cx: number,
  cy: number,
  cz: number,
  radius = 2.6
): TntDetonationResult {
  const destroyed: Array<[number, number, number, BlockId]> = [];
  const queue: Array<[number, number, number]> = [[Math.floor(cx), Math.floor(cy), Math.floor(cz)]];
  const visited = new Set<string>([voxelKey(cx, cy, cz)]);
  let chainCount = 0;
  const rCeil = Math.ceil(radius);

  while (queue.length > 0 && chainCount < 24) {
    const [ox, oy, oz] = queue.shift()!;
    chainCount++;
    const centerKey = voxelKey(ox, oy, oz);
    const centerBlock = world.get(centerKey);
    if (centerBlock && oy > 0) {
      world.delete(centerKey);
      destroyed.push([ox, oy, oz, centerBlock]);
    }
    for (let dx = -rCeil; dx <= rCeil; dx++) {
      for (let dy = -rCeil; dy <= rCeil; dy++) {
        for (let dz = -rCeil; dz <= rCeil; dz++) {
          const dist = Math.hypot(dx, dy, dz);
          if (dist > radius) continue;
          const nx = ox + dx;
          const ny = oy + dy;
          const nz = oz + dz;
          if (ny <= 0 || ny > WORLD_MAX_Y) continue;
          const k = voxelKey(nx, ny, nz);
          const id = world.get(k);
          if (!id || id === 'obsidian') continue;
          if (id === 'tnt' && !visited.has(k)) {
            visited.add(k);
            queue.push([nx, ny, nz]);
          } else {
            world.delete(k);
            destroyed.push([nx, ny, nz, id]);
          }
        }
      }
    }
  }

  return { destroyed, chainCount };
}

export type StructurePresetKind = 'tree' | 'tower' | 'tnt_pyramid';

export function placeStructurePreset(
  world: Map<string, BlockId>,
  kind: StructurePresetKind,
  ox: number,
  oy: number,
  oz: number
): number {
  let placed = 0;
  const put = (x: number, y: number, z: number, id: BlockId) => {
    if (
      x < -WORLD_HALF_SIZE ||
      x >= WORLD_HALF_SIZE ||
      z < -WORLD_HALF_SIZE ||
      z >= WORLD_HALF_SIZE ||
      y < 1 ||
      y > WORLD_MAX_Y
    ) {
      return;
    }
    world.set(voxelKey(x, y, z), id);
    placed++;
  };

  const bx = Math.floor(ox);
  const by = Math.max(1, Math.floor(oy));
  const bz = Math.floor(oz);

  if (kind === 'tree') {
    for (let dy = 0; dy < 5; dy++) put(bx, by + dy, bz, 'wood');
    for (let lx = -2; lx <= 2; lx++) {
      for (let lz = -2; lz <= 2; lz++) {
        for (let ly = 3; ly <= 6; ly++) {
          const dist = Math.abs(lx) + Math.abs(lz) + Math.max(0, ly - 4);
          if (dist > 3) continue;
          if (lx === 0 && lz === 0 && ly < 5) continue;
          put(bx + lx, by + ly, bz + lz, 'leaves');
        }
      }
    }
  } else if (kind === 'tower') {
    for (let dy = 0; dy < 7; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const isEdge = Math.abs(dx) === 1 || Math.abs(dz) === 1;
          if (!isEdge && dy < 6) continue;
          if (dy === 0 || dy === 6) {
            put(bx + dx, by + dy, bz + dz, dy === 6 ? 'gold_block' : 'cobble');
          } else if (dy === 3 && (dx === 0 || dz === 0)) {
            put(bx + dx, by + dy, bz + dz, 'glass');
          } else {
            put(bx + dx, by + dy, bz + dz, 'stone');
          }
        }
      }
    }
    put(bx, by + 7, bz, 'sea_lantern');
  } else if (kind === 'tnt_pyramid') {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        put(bx + dx, by, bz + dz, 'tnt');
      }
    }
    put(bx, by + 1, bz, 'tnt');
    put(bx + 1, by + 1, bz, 'tnt');
    put(bx - 1, by + 1, bz, 'tnt');
    put(bx, by + 1, bz + 1, 'tnt');
    put(bx, by + 1, bz - 1, 'tnt');
    put(bx, by + 2, bz, 'tnt');
  }

  return placed;
}
