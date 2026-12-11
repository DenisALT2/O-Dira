import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Backpack,
  Clock,
  Compass,
  Feather,
  Flame,
  FolderOpen,
  Hammer,
  Heart,
  Moon,
  Pause,
  Play,
  RefreshCw,
  Save,
  Shield,
  Sun,
  Sunrise,
  Sword,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AccessibleTooltip } from '../ui';
import {
  BLOCK_MAP,
  buildCulledVoxelMeshData,
  canPlaceBlockAt,
  detonateTnt,
  generateVoxelWorld,
  getSpawnPosition,
  HOTBAR_BLOCKS,
  isPlayerColliding,
  MINECRAFT_BLOCKS,
  placeStructurePreset,
  raycastVoxelGrid,
  voxelKey,
  WORLD_HALF_SIZE,
  WORLD_MAX_Y,
  type BlockId,
  type StructurePresetKind,
  type VoxelHit,
} from '../../utils/minecraftLogic';
import { casualSfx, isCasualAudioMuted, setCasualAudioMuted } from '../../utils/casualAudio';

interface MinecraftGameProps {
  bestBlocksPlaced: number;
  onRecordBlocksPlaced: (count: number) => void;
}

type DayPhase = 'dia' | 'por_do_sol' | 'noite';
type GamePhase = 'title' | 'playing' | 'paused';
type VoxelBiome = 'planicie' | 'neve' | 'deserto' | 'floresta';

const BIOME_OPTIONS: Array<{ id: VoxelBiome; label: string; badge: string }> = [
  { id: 'planicie', label: 'Planície', badge: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' },
  { id: 'neve', label: 'Neve', badge: 'bg-sky-400/20 border-sky-300/50 text-sky-100' },
  { id: 'deserto', label: 'Deserto', badge: 'bg-amber-500/20 border-amber-400/50 text-amber-200' },
  { id: 'floresta', label: 'Floresta', badge: 'bg-lime-500/20 border-lime-400/50 text-lime-200' },
];

function applyBiomeToWorld(
  base: Map<string, BlockId>,
  biome: VoxelBiome,
  seed: number
): Map<string, BlockId> {
  if (biome === 'planicie') return base;
  const out = new Map<string, BlockId>();
  for (const [k, id] of base.entries()) {
    if (biome === 'neve') {
      if (id === 'grass') out.set(k, 'snow');
      else if (id === 'water') out.set(k, 'ice');
      else out.set(k, id);
    } else if (biome === 'deserto') {
      if (id === 'grass' || id === 'dirt') out.set(k, 'sand');
      else if (id === 'leaves') out.set(k, 'sand');
      else out.set(k, id);
    } else {
      out.set(k, id);
    }
  }
  if (biome === 'floresta') {
    const spots: Array<[number, number]> = [
      [-8, -7],
      [-7, 6],
      [9, -8],
      [8, 7],
      [-2, -9],
      [10, 0],
    ];
    for (let i = 0; i < spots.length; i++) {
      const [tx, tz] = spots[i];
      const ox = tx + ((seed + i * 3) % 3) - 1;
      const oz = tz + ((seed + i * 5) % 3) - 1;
      let topY = 3;
      for (let y = WORLD_MAX_Y; y >= 1; y--) {
        const b = out.get(voxelKey(ox, y, oz));
        if (b && !BLOCK_MAP[b].liquid) {
          topY = y + 1;
          break;
        }
      }
      placeStructurePreset(out, 'tree', ox, topY, oz);
    }
  }
  return out;
}

const WORLDS_STORAGE_KEY = 'odira_minecraft_worlds_v1';

interface SavedVoxelWorld {
  id: string;
  name: string;
  seed: number;
  biome?: VoxelBiome;
  savedAt: string;
  blockCount: number;
  blocksPlaced: number;
  blocksBroken: number;
  playerPos: [number, number, number];
  voxels: Array<[string, BlockId]>;
}

function loadSavedWorlds(): SavedVoxelWorld[] {
  try {
    const raw = localStorage.getItem(WORLDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (w): w is SavedVoxelWorld =>
        Boolean(
          w &&
            typeof w === 'object' &&
            typeof (w as SavedVoxelWorld).id === 'string' &&
            typeof (w as SavedVoxelWorld).name === 'string' &&
            Array.isArray((w as SavedVoxelWorld).voxels)
        )
    );
  } catch {
    return [];
  }
}

function persistSavedWorlds(list: SavedVoxelWorld[]): boolean {
  try {
    localStorage.setItem(WORLDS_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

function formatDayClock(dayTime: number): string {
  // dayTime 0..1 where 0.0 = 06:00, 0.25 = 12:00, 0.5 = 18:00, 0.75 = 00:00
  const totalMinutes = Math.floor(((dayTime + 0.25) % 1) * 24 * 60);
  const hh = String(Math.floor(totalMinutes / 60) % 24).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const baseRenderer = String(gl.getParameter(gl.RENDERER) || '');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const unmasked = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const combined = `${baseRenderer} ${unmasked}`;
    return /SwiftShader|llvmpipe|Software|Microsoft Basic Render|Mesa/i.test(combined);
  } catch {
    return true;
  }
}

function hashPixel(x: number, y: number, salt: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + salt * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

function createPixelCanvas(blockId: BlockId, faceKind: 'top' | 'side' | 'bottom'): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  const spec = BLOCK_MAP[blockId];
  const base =
    faceKind === 'top' ? spec.topColor : faceKind === 'bottom' ? spec.bottomColor : spec.sideColor;
  const salt = blockId.charCodeAt(0) * 17 + faceKind.charCodeAt(0) * 7;

  if (blockId === 'glass') {
    ctx.clearRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(3, 3, 2, 1);
    ctx.fillRect(4, 4, 2, 1);
    ctx.fillRect(10, 10, 2, 1);
    ctx.fillRect(11, 11, 1, 1);
    return canvas;
  }

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const h = hashPixel(x, y, salt);
      let color = shadeHex(base, 0.88 + h * 0.24);

      if (blockId === 'grass' && faceKind === 'side') {
        const overhang = 3 + Math.floor(hashPixel(x, 0, 99) * 3);
        if (y < overhang) {
          color = shadeHex(spec.topColor, 0.88 + h * 0.22);
        } else if (y === overhang) {
          color = shadeHex(spec.accentColor, 0.82);
        }
      } else if (blockId === 'wood' && faceKind === 'top') {
        const dist = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        if (dist > 6.5) color = shadeHex(spec.sideColor, 0.9);
        else if (Math.floor(dist) % 2 === 0) color = shadeHex(spec.topColor, 0.86);
        else color = shadeHex(spec.topColor, 1.06);
      } else if (blockId === 'wood' && faceKind === 'side') {
        const stripe = x % 4 === 0 || (x % 4 === 2 && h > 0.65);
        color = shadeHex(spec.sideColor, stripe ? 0.72 : 0.96 + h * 0.14);
      } else if (blockId === 'planks') {
        if (y % 4 === 0) color = shadeHex(spec.accentColor, 0.82);
        else if ((Math.floor(y / 4) % 2 === 0 && x === 8) || (Math.floor(y / 4) % 2 === 1 && x === 2)) {
          color = shadeHex(spec.accentColor, 0.78);
        }
      } else if (blockId === 'brick') {
        const row = Math.floor(y / 4);
        const mortarY = y % 4 === 0;
        const mortarX = (x + (row % 2) * 4) % 8 === 0;
        if (mortarY || mortarX) {
          color = shadeHex(spec.accentColor, 0.9 + h * 0.12);
        } else {
          color = shadeHex(spec.sideColor, 0.86 + h * 0.24);
        }
      } else if (blockId === 'cobble') {
        const seam = (x + y * 2) % 7 === 0 || (x * 3 - y + 32) % 9 === 0;
        color = seam ? shadeHex(spec.accentColor, 0.78) : shadeHex(spec.sideColor, 0.85 + h * 0.28);
      } else if (blockId === 'glowstone') {
        if (h > 0.72) color = '#FEF9C3';
        else if (h < 0.2) color = '#B45309';
        else color = shadeHex(spec.topColor, 0.92 + h * 0.16);
      } else if (blockId === 'leaves') {
        color = h > 0.65 ? shadeHex(spec.accentColor, 0.98) : h < 0.25 ? shadeHex(spec.bottomColor, 0.82) : shadeHex(spec.topColor, 0.94);
      } else if (blockId === 'water') {
        color = (x + y) % 5 === 0 ? '#60A5FA' : shadeHex(spec.topColor, 0.92 + h * 0.16);
      } else if (blockId === 'tnt') {
        if (faceKind === 'side') {
          if (y >= 5 && y <= 10) {
            // Crisp white band with dark pixel "TNT" dots
            const isLetter =
              (y === 6 && ((x >= 2 && x <= 4) || x === 6 || x === 9 || (x >= 11 && x <= 13))) ||
              (y >= 7 && y <= 9 && (x === 3 || x === 6 || x === 9 || (x === 7 && y === 7) || (x === 8 && y === 8) || x === 12));
            color = isLetter ? '#18181B' : shadeHex('#F8FAFC', 0.94 + h * 0.06);
          } else {
            color = x % 3 === 0 ? shadeHex('#B91C1C', 0.92) : shadeHex('#DC2626', 0.94 + h * 0.12);
          }
        } else if (faceKind === 'top') {
          const border = x === 0 || y === 0 || x === 15 || y === 15;
          const fuse = x >= 7 && x <= 8 && y >= 7 && y <= 8;
          color = fuse ? '#18181B' : border ? '#B91C1C' : shadeHex('#A8A29E', 0.88 + h * 0.2);
        }
      } else if (blockId === 'diamond_ore') {
        const isGem =
          (x >= 3 && x <= 5 && y >= 3 && y <= 4) ||
          (x >= 10 && x <= 12 && y >= 5 && y <= 7) ||
          (x >= 4 && x <= 6 && y >= 10 && y <= 12) ||
          (x >= 11 && x <= 12 && y >= 11 && y <= 12);
        color = isGem ? (h > 0.5 ? '#67E8F9' : '#06B6D4') : shadeHex(spec.sideColor, 0.86 + h * 0.24);
      } else if (blockId === 'gold_block') {
        const bevel = x === 0 || y === 0 ? 1.15 : x === 15 || y === 15 ? 0.72 : 1;
        const shine = x + y >= 6 && x + y <= 8 ? 1.16 : 1;
        color = shadeHex(spec.topColor, Math.min(1.22, (0.9 + h * 0.14) * bevel * shine));
      } else if (blockId === 'crafting_table') {
        if (faceKind === 'top') {
          const grid = x === 0 || x === 5 || x === 10 || x === 15 || y === 0 || y === 5 || y === 10 || y === 15;
          color = grid ? '#4A2E14' : shadeHex(spec.topColor, 0.92 + h * 0.14);
        } else {
          const tool = (x >= 3 && x <= 5 && y >= 4 && y <= 11) || (x >= 10 && x <= 12 && y >= 5 && y <= 11);
          color = y < 3 ? '#5C3A1B' : tool ? '#CBD5E1' : shadeHex(spec.sideColor, 0.88 + h * 0.18);
        }
      } else if (blockId === 'bookshelf') {
        if (faceKind === 'side') {
          const shelf = y <= 1 || y === 7 || y === 8 || y >= 14;
          if (shelf) {
            color = shadeHex('#B89056', 0.9 + h * 0.14);
          } else {
            const palette = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#A855F7', '#E2E8F0'];
            const bookIdx = Math.floor(x / 3) + (y > 8 ? 3 : 0);
            color = x % 3 === 0 ? '#3F2A18' : shadeHex(palette[bookIdx % palette.length], 0.88 + h * 0.2);
          }
        } else {
          color = y % 4 === 0 ? '#876434' : shadeHex(spec.topColor, 0.92 + h * 0.14);
        }
      } else if (blockId === 'chest') {
        if (faceKind === 'side') {
          const border = x === 0 || x === 15 || y === 0 || y === 15 || y === 5;
          const latch = x >= 6 && x <= 9 && y >= 4 && y <= 7;
          color = latch ? '#FDE047' : border ? '#3F2710' : shadeHex(spec.sideColor, 0.9 + h * 0.16);
        } else {
          const border = x === 0 || x === 15 || y === 0 || y === 15;
          color = border ? '#3F2710' : shadeHex(spec.topColor, 0.92 + h * 0.14);
        }
      } else if (blockId === 'snow') {
        color = shadeHex(spec.topColor, 0.94 + h * 0.08);
      } else if (blockId === 'ice') {
        const streak = (x - y + 16) % 7 === 0;
        color = streak ? '#E0F2FE' : shadeHex(spec.sideColor, 0.92 + h * 0.14);
      } else if (blockId === 'obsidian') {
        color = h > 0.83 ? '#6D28D9' : h > 0.72 ? '#4C1D95' : shadeHex(spec.sideColor, 0.82 + h * 0.28);
      } else if (blockId === 'sea_lantern') {
        const frame = x <= 1 || x >= 14 || y <= 1 || y >= 14;
        color = frame ? '#0E7490' : h > 0.6 ? '#F0FDFA' : shadeHex(spec.topColor, 0.92 + h * 0.14);
      }

      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

function makeVoxelTexture(blockId: BlockId, faceKind: 'top' | 'side' | 'bottom'): THREE.CanvasTexture {
  const canvas = createPixelCanvas(blockId, faceKind);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const SKY_PRESETS: Record<
  DayPhase,
  {
    bg: number;
    fog: number;
    fogDensity: number;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiInt: number;
    sunPos: [number, number, number];
    label: string;
  }
> = {
  dia: {
    bg: 0x7dd3fc,
    fog: 0x93c5fd,
    fogDensity: 0.018,
    sunColor: 0xfff7ed,
    sunIntensity: 2.0,
    hemiSky: 0xdbeafe,
    hemiGround: 0x3f5e36,
    hemiInt: 0.95,
    sunPos: [22, 30, 14],
    label: 'Dia',
  },
  por_do_sol: {
    bg: 0xfb923c,
    fog: 0xfdba74,
    fogDensity: 0.025,
    sunColor: 0xfef08a,
    sunIntensity: 1.75,
    hemiSky: 0xfed7aa,
    hemiGround: 0x451a03,
    hemiInt: 0.72,
    sunPos: [-28, 12, -18],
    label: 'Pôr do Sol',
  },
  noite: {
    bg: 0x0b1120,
    fog: 0x0f172a,
    fogDensity: 0.032,
    sunColor: 0x93c5fd,
    sunIntensity: 0.55,
    hemiSky: 0x1e293b,
    hemiGround: 0x090d16,
    hemiInt: 0.42,
    sunPos: [-16, 26, -20],
    label: 'Noite',
  },
};

export const MinecraftGame: React.FC<MinecraftGameProps> = ({
  bestBlocksPlaced,
  onRecordBlocksPlaced,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<GamePhase>('title');
  const [seed, setSeed] = useState(42);
  const [biome, setBiome] = useState<VoxelBiome>('planicie');
  const [selectedSlot, setSelectedSlot] = useState(0); // 0..8
  const [hotbarIds, setHotbarIds] = useState<BlockId[]>(() => HOTBAR_BLOCKS.map((b) => b.id));
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [worldsModalOpen, setWorldsModalOpen] = useState(false);
  const [savedWorlds, setSavedWorlds] = useState<SavedVoxelWorld[]>(() => loadSavedWorlds());
  const [worldNameInput, setWorldNameInput] = useState('');
  const [flyMode, setFlyMode] = useState(false);
  const [dayPhase, setDayPhase] = useState<DayPhase>('dia');
  const [dayCycleRunning, setDayCycleRunning] = useState(true);
  const [dayClock, setDayClock] = useState('12:00');
  const [blocksPlaced, setBlocksPlaced] = useState(0);
  const [blocksBroken, setBlocksBroken] = useState(0);
  const [coords, setCoords] = useState<[number, number, number]>([0, 6, 4]);
  const [targetBlockName, setTargetBlockName] = useState<string | null>(null);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [muted, setMuted] = useState(isCasualAudioMuted());
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const phaseRef = useRef<GamePhase>('title');
  const seedRef = useRef(42);
  const biomeRef = useRef<VoxelBiome>('planicie');
  const selectedSlotRef = useRef(0);
  const hotbarIdsRef = useRef<BlockId[]>(HOTBAR_BLOCKS.map((b) => b.id));
  const [gameMode, setGameMode] = useState<'criativo' | 'sobrevivencia'>('criativo');
  const gameModeRef = useRef<'criativo' | 'sobrevivencia'>('criativo');
  const [hearts, setHearts] = useState(10);
  const heartsRef = useRef(10);
  const [swordEquipped, setSwordEquipped] = useState(false);
  const swordEquippedRef = useRef(false);
  const [dimension, setDimension] = useState<'overworld' | 'nether'>('overworld');
  const dimensionRef = useRef<'overworld' | 'nether'>('overworld');
  const hurtCooldownRef = useRef(0);

  useEffect(() => {
    gameModeRef.current = gameMode;
    if (gameMode === 'criativo') {
      setHearts(10);
      heartsRef.current = 10;
    }
  }, [gameMode]);

  useEffect(() => {
    swordEquippedRef.current = swordEquipped;
  }, [swordEquipped]);

  useEffect(() => {
    dimensionRef.current = dimension;
  }, [dimension]);
  const inventoryOpenRef = useRef(false);
  const worldsModalOpenRef = useRef(false);
  const flyModeRef = useRef(false);
  const dayPhaseRef = useRef<DayPhase>('dia');
  const dayCycleRunningRef = useRef(true);
  const dayTimeRef = useRef(0.25); // 0.0=06:00, 0.25=12:00, 0.5=18:00, 0.75=00:00
  const worldRef = useRef<Map<string, BlockId>>(generateVoxelWorld(42));
  const rebuildWorldMeshRef = useRef<(() => void) | null>(null);
  const resetPlayerRef = useRef<((newSeed: number, targetBiome?: VoxelBiome) => void) | null>(null);
  const loadWorldRef = useRef<((world: SavedVoxelWorld) => void) | null>(null);
  const getPlayerPosRef = useRef<(() => [number, number, number]) | null>(null);
  const spawnPresetRef = useRef<((kind: StructurePresetKind) => void) | null>(null);
  const detonateNearestTntRef = useRef<(() => void) | null>(null);
  const bestBlocksRef = useRef(bestBlocksPlaced);
  const blocksPlacedRef = useRef(0);
  const blocksBrokenRef = useRef(0);
  const onRecordBlocksPlacedRef = useRef(onRecordBlocksPlaced);
  const toastTimerRef = useRef<number | null>(null);

  const flashToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    phaseRef.current = phase;
    document.body.dataset.state = phase;
    return () => {
      if (document.body.dataset.state === phase) {
        delete document.body.dataset.state;
      }
    };
  }, [phase]);

  useEffect(() => {
    seedRef.current = seed;
  }, [seed]);

  useEffect(() => {
    selectedSlotRef.current = selectedSlot;
  }, [selectedSlot]);

  useEffect(() => {
    hotbarIdsRef.current = hotbarIds;
  }, [hotbarIds]);

  useEffect(() => {
    inventoryOpenRef.current = inventoryOpen;
  }, [inventoryOpen]);

  useEffect(() => {
    worldsModalOpenRef.current = worldsModalOpen;
  }, [worldsModalOpen]);

  useEffect(() => {
    flyModeRef.current = flyMode;
  }, [flyMode]);

  useEffect(() => {
    dayPhaseRef.current = dayPhase;
  }, [dayPhase]);

  useEffect(() => {
    dayCycleRunningRef.current = dayCycleRunning;
  }, [dayCycleRunning]);

  useEffect(() => {
    bestBlocksRef.current = bestBlocksPlaced;
  }, [bestBlocksPlaced]);

  useEffect(() => {
    onRecordBlocksPlacedRef.current = onRecordBlocksPlaced;
  }, [onRecordBlocksPlaced]);

  // Pre-rendered 16x16 icons for ALL 22 blocks
  const blockIconMap = useMemo(() => {
    if (typeof document === 'undefined') return {} as Record<BlockId, string>;
    const map = {} as Record<BlockId, string>;
    for (const b of MINECRAFT_BLOCKS) {
      const face =
        b.id === 'grass' || b.id === 'tnt' || b.id === 'bookshelf' || b.id === 'chest'
          ? 'side'
          : 'top';
      map[b.id] = createPixelCanvas(b.id, face).toDataURL();
    }
    return map;
  }, []);

  const equipBlockInSlot = useCallback((blockId: BlockId) => {
    setHotbarIds((prev) => {
      const existing = prev.indexOf(blockId);
      if (existing !== -1) {
        setSelectedSlot(existing);
        return prev;
      }
      const next = [...prev];
      next[selectedSlotRef.current] = blockId;
      return next;
    });
    casualSfx.click();
    setInventoryOpen(false);
  }, []);

  const cycleDayPhase = useCallback(() => {
    casualSfx.click();
    setDayPhase((prev) => {
      const next = prev === 'dia' ? 'por_do_sol' : prev === 'por_do_sol' ? 'noite' : 'dia';
      dayTimeRef.current = next === 'dia' ? 0.25 : next === 'por_do_sol' ? 0.5 : 0.78;
      setDayClock(formatDayClock(dayTimeRef.current));
      return next;
    });
  }, []);

  const handleToggleDayCycle = useCallback(() => {
    casualSfx.click();
    setDayCycleRunning((prev) => {
      const next = !prev;
      flashToast(next ? 'Ciclo Dia/Noite retomado' : 'Ciclo Dia/Noite pausado');
      return next;
    });
  }, [flashToast]);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setCasualAudioMuted(next);
    setMuted(next);
    if (!next) casualSfx.click();
  }, [muted]);

  const handleSelectBiome = useCallback(
    (nextBiome: VoxelBiome) => {
      biomeRef.current = nextBiome;
      setBiome(nextBiome);
      casualSfx.click();
      resetPlayerRef.current?.(seedRef.current, nextBiome);
      const opt = BIOME_OPTIONS.find((b) => b.id === nextBiome);
      if (opt) flashToast(`Bioma alterado para ${opt.label}!`);
    },
    [flashToast]
  );

  const handleRegenerateWorld = useCallback(() => {
    casualSfx.switch();
    const nextSeed = Math.floor(Math.random() * 9000) + 100;
    setSeed(nextSeed);
    blocksPlacedRef.current = 0;
    blocksBrokenRef.current = 0;
    setBlocksPlaced(0);
    setBlocksBroken(0);
    resetPlayerRef.current?.(nextSeed, biomeRef.current);
  }, []);

  const handleSaveCurrentWorld = useCallback(
    (overwriteId?: string) => {
      const trimmed = worldNameInput.trim();
      const existing = overwriteId ? savedWorlds.find((w) => w.id === overwriteId) : undefined;
      const name = existing?.name || trimmed || `Mundo #${savedWorlds.length + 1}`;
      const pos = getPlayerPosRef.current?.() ?? [0, 7, 4];
      const voxels = Array.from(worldRef.current.entries());
      const entry: SavedVoxelWorld = {
        id: existing?.id || `mc_world_${Date.now()}`,
        name: name.slice(0, 28),
        seed: seedRef.current,
        biome: biomeRef.current,
        savedAt: new Date().toISOString(),
        blockCount: voxels.length,
        blocksPlaced: blocksPlacedRef.current,
        blocksBroken: blocksBrokenRef.current,
        playerPos: [
          Number(pos[0].toFixed(2)),
          Number(pos[1].toFixed(2)),
          Number(pos[2].toFixed(2)),
        ],
        voxels,
      };
      const nextList = existing
        ? savedWorlds.map((w) => (w.id === existing.id ? entry : w))
        : [entry, ...savedWorlds].slice(0, 8);
      if (!persistSavedWorlds(nextList)) {
        flashToast('Espaço local cheio — exclua um mundo antigo para salvar.');
        return;
      }
      setSavedWorlds(nextList);
      setWorldNameInput('');
      casualSfx.match();
      flashToast(`Mundo "${entry.name}" salvo (${entry.blockCount} blocos)!`);
    },
    [flashToast, savedWorlds, worldNameInput]
  );

  const handleLoadWorld = useCallback(
    (world: SavedVoxelWorld) => {
      loadWorldRef.current?.(world);
      setSeed(world.seed);
      const restoredBiome = world.biome || 'planicie';
      biomeRef.current = restoredBiome;
      setBiome(restoredBiome);
      blocksPlacedRef.current = world.blocksPlaced || 0;
      blocksBrokenRef.current = world.blocksBroken || 0;
      setBlocksPlaced(world.blocksPlaced || 0);
      setBlocksBroken(world.blocksBroken || 0);
      setWorldsModalOpen(false);
      setPhase('playing');
      casualSfx.match();
      flashToast(`Mundo "${world.name}" carregado!`);
    },
    [flashToast]
  );

  const handleDeleteWorld = useCallback(
    (worldId: string) => {
      const target = savedWorlds.find((w) => w.id === worldId);
      const nextList = savedWorlds.filter((w) => w.id !== worldId);
      persistSavedWorlds(nextList);
      setSavedWorlds(nextList);
      casualSfx.click();
      if (target) flashToast(`Mundo "${target.name}" removido.`);
    },
    [flashToast, savedWorlds]
  );

  const startPlaying = useCallback(() => {
    casualSfx.match();
    setPhase('playing');
  }, []);

  // Main Three.js Voxel Sandbox Setup
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyPreset = SKY_PRESETS[dayPhaseRef.current];
    scene.background = new THREE.Color(skyPreset.bg);
    scene.fog = new THREE.FogExp2(skyPreset.fog, skyPreset.fogDensity);

    let pmrem: THREE.PMREMGenerator | null = null;
    let envTarget: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl) {
      pmrem = new THREE.PMREMGenerator(renderer);
      envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.32;
    }

    const camera = new THREE.PerspectiveCamera(70, width / height, 0.1, 110);
    camera.rotation.order = 'YXZ';

    // Lights
    const hemiLight = new THREE.HemisphereLight(skyPreset.hemiSky, skyPreset.hemiGround, skyPreset.hemiInt);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(skyPreset.sunColor, skyPreset.sunIntensity);
    sunLight.position.set(...skyPreset.sunPos);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 70;
      sunLight.shadow.camera.left = -22;
      sunLight.shadow.camera.right = 22;
      sunLight.shadow.camera.top = 22;
      sunLight.shadow.camera.bottom = -22;
      sunLight.shadow.bias = -0.0012;
    }
    scene.add(sunLight);

    // Sun/Moon visual voxel disc in the sky
    const sunDiscGeo = new THREE.BoxGeometry(3.2, 3.2, 3.2);
    const sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false });
    const sunDisc = new THREE.Mesh(sunDiscGeo, sunDiscMat);
    sunDisc.position.set(...skyPreset.sunPos);
    scene.add(sunDisc);

    // Warm cabin glow light
    const cabinLight = new THREE.PointLight(0xfbbf24, 3.5, 11, 1.5);
    cabinLight.position.set(5.5, 7.5, 0.5);
    scene.add(cabinLight);

    // Build shared materials per (blockId:faceKind)
    const textures: THREE.CanvasTexture[] = [];
    const materials = new Map<string, THREE.MeshStandardMaterial>();

    const ensureMaterial = (matKey: string): THREE.MeshStandardMaterial => {
      const existing = materials.get(matKey);
      if (existing) return existing;
      const [blockIdRaw, faceKindRaw] = matKey.split(':') as [BlockId, 'top' | 'side' | 'bottom'];
      const spec = BLOCK_MAP[blockIdRaw];
      const tex = makeVoxelTexture(blockIdRaw, faceKindRaw);
      textures.push(tex);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        vertexColors: true,
        roughness:
          spec.id === 'glass' || spec.id === 'ice' || spec.liquid
            ? 0.16
            : spec.id === 'gold_block'
            ? 0.35
            : spec.id === 'stone' || spec.id === 'cobble' || spec.id === 'obsidian'
            ? 0.85
            : 0.92,
        metalness: spec.id === 'gold_block' ? 0.55 : spec.id === 'glass' ? 0.1 : 0.02,
        transparent: Boolean(spec.transparent),
        opacity: spec.liquid ? 0.72 : spec.id === 'glass' ? 0.65 : spec.id === 'ice' ? 0.78 : 1.0,
        emissive: spec.emissive ? new THREE.Color(spec.emissiveColor || '#F59E0B') : new THREE.Color(0x000000),
        emissiveIntensity: spec.emissive ? 0.85 : 0,
        depthWrite: !spec.liquid,
      });
      materials.set(matKey, mat);
      return mat;
    };

    // World voxel mesh group
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const disposeWorldGroup = () => {
      while (worldGroup.children.length > 0) {
        const child = worldGroup.children[0] as THREE.Mesh;
        worldGroup.remove(child);
        child.geometry.dispose();
      }
    };

    const rebuildWorldMesh = () => {
      disposeWorldGroup();
      const buckets = buildCulledVoxelMeshData(worldRef.current);
      for (const [matKey, data] of buckets.entries()) {
        if (data.indices.length === 0) continue;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
        geo.setIndex(data.indices);
        const mat = ensureMaterial(matKey);
        const mesh = new THREE.Mesh(geo, mat);
        const isLiquidOrGlass = matKey.startsWith('water:') || matKey.startsWith('glass:');
        mesh.castShadow = !isSoftwareGl && !isLiquidOrGlass;
        mesh.receiveShadow = !isSoftwareGl;
        mesh.renderOrder = matKey.startsWith('water:') ? 2 : matKey.startsWith('glass:') ? 3 : 0;
        worldGroup.add(mesh);
      }
    };
    rebuildWorldMeshRef.current = rebuildWorldMesh;
    rebuildWorldMesh();

    // Drifting blocky voxel clouds
    const cloudGroup = new THREE.Group();
    const cloudGeo = new THREE.BoxGeometry(1, 0.55, 1);
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 });
    const cloudEntries: Array<{ mesh: THREE.Mesh; speed: number }> = [];
    const cloudLayout: Array<[number, number, number, number, number]> = [
      [-10, 17.5, -8, 5.5, 3.2],
      [4, 18.2, -12, 6.2, 3.5],
      [11, 17.8, 4, 4.8, 2.8],
      [-6, 18.4, 9, 5.8, 3.0],
      [-14, 17.2, 2, 4.4, 2.6],
    ];
    for (const [cx, cy, cz, sx, sz] of cloudLayout) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set(cx, cy, cz);
      m.scale.set(sx, 1, sz);
      cloudGroup.add(m);
      cloudEntries.push({ mesh: m, speed: 0.32 + Math.random() * 0.25 });
    }
    scene.add(cloudGroup);

    // Wandering Voxel Mobs (2 Sheep + 2 Pigs)
    interface VoxelMob {
      group: THREE.Group;
      legs: THREE.Mesh[];
      x: number;
      z: number;
      yaw: number;
      timer: number;
      walking: boolean;
      speed: number;
      walkPhase: number;
      hostile: boolean;
    }
    const mobGeos: THREE.BufferGeometry[] = [];
    const mobMats: THREE.Material[] = [];
    const mobs: VoxelMob[] = [];

    const createMob = (
      kind: 'sheep' | 'pig' | 'zombie' | 'creeper',
      sx: number,
      sz: number
    ): VoxelMob => {
      const g = new THREE.Group();
      const hostile = kind === 'zombie' || kind === 'creeper';
      const bodyColor =
        kind === 'sheep'
          ? 0xf8fafc
          : kind === 'pig'
            ? 0xf9a8d4
            : kind === 'zombie'
              ? 0x0ea5e9
              : 0x22c55e;
      const headColor =
        kind === 'sheep'
          ? 0xe7d3bc
          : kind === 'pig'
            ? 0xf472b6
            : kind === 'zombie'
              ? 0x4d7c0f
              : 0x16a34a;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: bodyColor,
        roughness: 0.9,
      });
      const headMat = new THREE.MeshStandardMaterial({
        color: headColor,
        roughness: 0.88,
      });
      const eyeMat = new THREE.MeshBasicMaterial({ color: hostile ? 0x09090b : 0x111827 });
      mobMats.push(bodyMat, headMat, eyeMat);

      const bodyGeo = hostile
        ? new THREE.BoxGeometry(0.54, 0.95, 0.42)
        : new THREE.BoxGeometry(0.66, 0.56, 0.95);
      const headGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
      const legGeo = new THREE.BoxGeometry(0.16, 0.36, 0.16);
      const eyeGeo = new THREE.BoxGeometry(0.06, 0.06, 0.04);
      mobGeos.push(bodyGeo, headGeo, legGeo, eyeGeo);

      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.set(0, hostile ? 0.82 : 0.62, 0);
      g.add(body);

      const head = new THREE.Mesh(headGeo, headMat);
      head.position.set(0, hostile ? 1.48 : 0.82, hostile ? 0.05 : 0.56);
      g.add(head);

      const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
      leftEye.position.set(-0.11, hostile ? 1.52 : 0.88, hostile ? 0.27 : 0.77);
      const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
      rightEye.position.set(0.11, hostile ? 1.52 : 0.88, hostile ? 0.27 : 0.77);
      g.add(leftEye, rightEye);

      const legs: THREE.Mesh[] = [];
      const legCoords: Array<[number, number]> = hostile
        ? [
            [-0.14, 0],
            [0.14, 0],
          ]
        : [
            [-0.2, 0.32],
            [0.2, 0.32],
            [-0.2, -0.32],
            [0.2, -0.32],
          ];
      for (const [lx, lz] of legCoords) {
        const leg = new THREE.Mesh(legGeo, headMat);
        leg.position.set(lx, 0.2, lz);
        g.add(leg);
        legs.push(leg);
      }

      scene.add(g);
      return {
        group: g,
        legs,
        x: sx,
        z: sz,
        yaw: Math.random() * Math.PI * 2,
        timer: 1.5 + Math.random() * 2.5,
        walking: true,
        speed: kind === 'zombie' ? 1.65 : kind === 'creeper' ? 1.45 : kind === 'sheep' ? 0.95 : 1.15,
        walkPhase: Math.random() * 6,
        hostile,
      };
    };

    mobs.push(createMob('sheep', -3.5, 1.5));
    mobs.push(createMob('sheep', 8.5, 4.2));
    mobs.push(createMob('pig', -5.2, 6.8));
    mobs.push(createMob('pig', 2.4, -7.2));
    mobs.push(createMob('zombie', -9.5, -6.5));
    mobs.push(createMob('zombie', 9.2, -8.4));
    mobs.push(createMob('creeper', -7.8, 9.4));
    mobs.push(createMob('creeper', 10.4, 7.6));

    const findGroundTop = (wx: number, wz: number): number => {
      const ix = Math.floor(wx);
      const iz = Math.floor(wz);
      for (let y = WORLD_MAX_Y; y >= 0; y--) {
        const id = worldRef.current.get(voxelKey(ix, y, iz));
        if (id && !BLOCK_MAP[id].liquid) return y + 1;
      }
      return 3;
    };

    // First-Person Held-Block Swing Viewmodel attached to camera
    const heldGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const heldMesh = new THREE.Mesh(heldGeo, ensureMaterial(`${hotbarIdsRef.current[0] || 'grass'}:side`));
    heldMesh.position.set(0.46, -0.34, -0.62);
    heldMesh.rotation.set(0.25, -0.55, 0.1);
    heldMesh.visible = false;
    camera.add(heldMesh);
    scene.add(camera);
    let lastHeldBlockId: BlockId = hotbarIdsRef.current[0] || 'grass';
    let swingTimer = 0;

    // Target block highlight wireframe
    const cursorGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.015, 1.015, 1.015));
    const cursorMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    const cursorBox = new THREE.LineSegments(cursorGeo, cursorMat);
    cursorBox.visible = false;
    scene.add(cursorBox);

    // Pooled 3D break/explosion particles (32 reusable cubes, zero GC spikes)
    const particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const particles: BurstParticle[] = [];
    for (let i = 0; i < 32; i++) {
      const pMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
      const pMesh = new THREE.Mesh(particleGeo, pMat);
      pMesh.visible = false;
      scene.add(pMesh);
      particles.push({ mesh: pMesh, vx: 0, vy: 0, vz: 0, life: 0 });
    }

    const spawnBreakBurst = (bx: number, by: number, bz: number, blockId: BlockId, count = 8, explosive = false) => {
      const color = new THREE.Color(explosive ? '#F97316' : BLOCK_MAP[blockId].topColor);
      let spawned = 0;
      for (const p of particles) {
        if (p.life <= 0) {
          p.life = (explosive ? 0.6 : 0.42) + Math.random() * 0.28;
          p.mesh.position.set(
            bx + 0.2 + Math.random() * 0.6,
            by + 0.2 + Math.random() * 0.6,
            bz + 0.2 + Math.random() * 0.6
          );
          const spread = explosive ? 9.5 : 4.2;
          p.vx = (Math.random() - 0.5) * spread;
          p.vy = (explosive ? 3.2 : 1.8) + Math.random() * (explosive ? 5.2 : 3.1);
          p.vz = (Math.random() - 0.5) * spread;
          (p.mesh.material as THREE.MeshStandardMaterial).color.copy(
            explosive && spawned % 2 === 0 ? new THREE.Color('#FEF08A') : color
          );
          p.mesh.visible = true;
          spawned++;
          if (spawned >= count) break;
        }
      }
    };

    // Player physics state
    const spawn = getSpawnPosition(worldRef.current, seed);
    const player = {
      x: spawn[0],
      y: spawn[1],
      z: spawn[2],
      vy: 0,
      yaw: -0.45, // Face directly toward the starter timber cottage!
      pitch: -0.1,
      onGround: false,
    };

    resetPlayerRef.current = (newSeed: number, targetBiome?: VoxelBiome) => {
      const activeBiome = targetBiome ?? biomeRef.current;
      worldRef.current = applyBiomeToWorld(generateVoxelWorld(newSeed), activeBiome, newSeed);
      rebuildWorldMesh();
      const s = getSpawnPosition(worldRef.current, newSeed);
      player.x = s[0];
      player.y = s[1];
      player.z = s[2];
      player.vy = 0;
      player.yaw = -0.45;
      player.pitch = -0.1;
    };

    const triggerTntExplosion = (tx: number, ty: number, tz: number) => {
      const res = detonateTnt(worldRef.current, tx, ty, tz, 2.7);
      rebuildWorldMesh();
      spawnBreakBurst(tx, ty, tz, 'tnt', 24, true);
      casualSfx.explosion();
      setBlocksBroken((n) => n + res.destroyed.length);
      flashToast(`BOOM! ${res.destroyed.length} blocos detonados (${res.chainCount} TNT)`);
    };

    spawnPresetRef.current = (kind: StructurePresetKind) => {
      const forwardX = Math.round(player.x - Math.sin(player.yaw) * 4.5);
      const forwardZ = Math.round(player.z - Math.cos(player.yaw) * 4.5);
      const baseY = findGroundTop(forwardX, forwardZ);
      const placed = placeStructurePreset(worldRef.current, kind, forwardX, baseY, forwardZ);
      if (placed > 0) {
        rebuildWorldMesh();
        casualSfx.match();
        const next = blocksPlacedRef.current + placed;
        blocksPlacedRef.current = next;
        setBlocksPlaced(next);
        if (next > bestBlocksRef.current) {
          bestBlocksRef.current = next;
          onRecordBlocksPlacedRef.current(next);
        }
        const label = kind === 'tree' ? 'Árvore' : kind === 'tower' ? 'Torre Dourada' : 'Pirâmide de TNT';
        flashToast(`${label} construída (+${placed} blocos)!`);
      }
      setPresetMenuOpen(false);
    };

    detonateNearestTntRef.current = () => {
      let best: [number, number, number] | null = null;
      let bestDist = Infinity;
      for (const [k, id] of worldRef.current.entries()) {
        if (id !== 'tnt') continue;
        const [x, y, z] = k.split(',').map(Number);
        const d = Math.hypot(x - player.x, y - player.y, z - player.z);
        if (d < bestDist) {
          bestDist = d;
          best = [x, y, z];
        }
      }
      if (best) {
        triggerTntExplosion(best[0], best[1], best[2]);
      } else {
        flashToast('Coloque um bloco de TNT (tecla 9) primeiro!');
      }
    };

    // Input state
    const keys = new Set<string>();
    let currentHit: VoxelHit | null = null;
    let isDragging = false;
    let dragMoved = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let lastAppliedDay: DayPhase = dayPhaseRef.current;

    const performBreak = () => {
      if (!currentHit) return;
      const [bx, by, bz] = currentHit.block;
      if (by <= 0) return; // Protect bedrock layer
      const k = voxelKey(bx, by, bz);
      const removed = worldRef.current.get(k);
      if (!removed) return;
      swingTimer = 0.22;
      if (removed === 'tnt') {
        triggerTntExplosion(bx, by, bz);
        return;
      }
      worldRef.current.delete(k);
      rebuildWorldMesh();
      spawnBreakBurst(bx, by, bz, removed);
      casualSfx.blockBreak();
      setBlocksBroken((n) => n + 1);
    };

    const performPlace = () => {
      if (!currentHit) return;
      const [px, py, pz] = currentHit.placePos;
      if (!canPlaceBlockAt(worldRef.current, px, py, pz, [player.x, player.y, player.z])) return;
      const chosen = hotbarIdsRef.current[selectedSlotRef.current] || 'planks';
      swingTimer = 0.22;
      worldRef.current.set(voxelKey(px, py, pz), chosen);
      rebuildWorldMesh();
      spawnBreakBurst(px, py, pz, chosen, 6, false);
      if (chosen === 'tnt') {
        casualSfx.fuse();
        flashToast('TNT posicionada! Quebre-a ou clique em Detonar TNT');
      } else {
        casualSfx.blockPlace();
      }
      const next = blocksPlacedRef.current + 1;
      blocksPlacedRef.current = next;
      setBlocksPlaced(next);
      if (next > bestBlocksRef.current) {
        bestBlocksRef.current = next;
        onRecordBlocksPlacedRef.current(next);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        setPhase('playing');
        return;
      }
      if (e.code === 'KeyI' && phaseRef.current === 'playing') {
        e.preventDefault();
        setInventoryOpen((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement === renderer.domElement) {
            document.exitPointerLock?.();
          }
          return next;
        });
        casualSfx.click();
        return;
      }
      if (e.code === 'KeyP' || (e.code === 'Escape' && !document.pointerLockElement)) {
        if (inventoryOpenRef.current) {
          setInventoryOpen(false);
          return;
        }
        if (phaseRef.current === 'playing') {
          setPhase('paused');
        } else if (phaseRef.current === 'paused') {
          setPhase('playing');
        }
        return;
      }
      if (phaseRef.current !== 'playing' || inventoryOpenRef.current) return;

      if (e.code.startsWith('Digit')) {
        const digit = Number(e.code.replace('Digit', ''));
        if (digit >= 1 && digit <= 9) {
          setSelectedSlot(digit - 1);
          casualSfx.click();
        }
      } else if (e.code === 'KeyF') {
        setFlyMode((prev) => !prev);
        casualSfx.switch();
      } else if (e.code === 'KeyT') {
        setDayPhase((prev) => (prev === 'dia' ? 'por_do_sol' : prev === 'por_do_sol' ? 'noite' : 'dia'));
        casualSfx.click();
      } else if (e.code === 'KeyE') {
        performPlace();
      } else if (e.code === 'KeyQ') {
        performBreak();
      } else {
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
        keys.add(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const clearKeys = () => {
      keys.clear();
      isDragging = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (document.pointerLockElement === renderer.domElement) {
        if (e.button === 0) performBreak();
        else if (e.button === 2) performPlace();
        return;
      }
      isDragging = true;
      dragMoved = false;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (document.pointerLockElement === renderer.domElement) {
        player.yaw -= e.movementX * 0.0024;
        player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - e.movementY * 0.0024));
      } else if (isDragging) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        if (Math.abs(dx) + Math.abs(dy) > 2) dragMoved = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        player.yaw -= dx * 0.0045;
        player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - dy * 0.0045));
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (document.pointerLockElement !== renderer.domElement && isDragging) {
        isDragging = false;
        if (!dragMoved) {
          if (e.button === 0) {
            performBreak();
            // Offer seamless pointer lock on click when supported
            renderer.domElement.requestPointerLock?.();
          } else if (e.button === 2) {
            performPlace();
          }
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onWheel = (e: WheelEvent) => {
      if (phaseRef.current !== 'playing') return;
      e.preventDefault();
      setSelectedSlot((prev) => (prev + (e.deltaY > 0 ? 1 : -1) + 9) % 9);
    };

    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 10 || rect.height < 10) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height, false);
    });
    ro.observe(container);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    // Animation loop (paced cleanly for software WebGL)
    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;
    let prevTime = performance.now();
    let titleOrbit = 0;
    let hudTick = 0;
    const lookDir = new THREE.Vector3();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      // Sync Day/Sunset/Night lighting smoothly
      if (dayPhaseRef.current !== lastAppliedDay) {
        lastAppliedDay = dayPhaseRef.current;
        const p = SKY_PRESETS[lastAppliedDay];
        scene.background = new THREE.Color(p.bg);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(p.fog);
          scene.fog.density = p.fogDensity;
        }
        sunLight.color.setHex(p.sunColor);
        sunLight.intensity = p.sunIntensity;
        sunLight.position.set(...p.sunPos);
        sunDisc.position.set(...p.sunPos);
        sunDiscMat.color.setHex(lastAppliedDay === 'noite' ? 0xe2e8f0 : 0xfef08a);
        hemiLight.color.setHex(p.hemiSky);
        hemiLight.groundColor.setHex(p.hemiGround);
        hemiLight.intensity = p.hemiInt;
        cabinLight.intensity = lastAppliedDay === 'noite' ? 7.5 : 3.2;
      }

      if (phaseRef.current === 'title') {
        // Scenic live flyover looking at the starter cabin, pond & oak trees
        titleOrbit += dt * 0.24;
        const r = 13.5;
        camera.position.set(
          3.5 + Math.cos(titleOrbit) * r,
          10.8 + Math.sin(titleOrbit * 0.7) * 1.1,
          -1.5 + Math.sin(titleOrbit) * r
        );
        camera.lookAt(4.5, 5.2, -2.5);
        cursorBox.visible = false;
        heldMesh.visible = false;
      } else if (phaseRef.current === 'playing') {
        heldMesh.visible = !inventoryOpenRef.current;
        // First-person movement & collision (with Shift sprint on ground)
        const forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const strafe = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        const isSprinting = !flyModeRef.current && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && forward > 0;
        const speed = flyModeRef.current ? 8.8 : isSprinting ? 7.6 : 5.1;

        const sinY = Math.sin(player.yaw);
        const cosY = Math.cos(player.yaw);
        let mx = (-sinY * forward + cosY * strafe);
        let mz = (-cosY * forward - sinY * strafe);
        const mLen = Math.hypot(mx, mz);
        if (mLen > 0) {
          mx = (mx / mLen) * speed * dt;
          mz = (mz / mLen) * speed * dt;
        }

        // Clamp within world border
        const clampBound = (v: number) => Math.max(-WORLD_HALF_SIZE + 0.5, Math.min(WORLD_HALF_SIZE - 0.5, v));

        const nextX = clampBound(player.x + mx);
        if (!isPlayerColliding(worldRef.current, nextX, player.y, player.z)) {
          player.x = nextX;
        }
        const nextZ = clampBound(player.z + mz);
        if (!isPlayerColliding(worldRef.current, player.x, player.y, nextZ)) {
          player.z = nextZ;
        }

        if (flyModeRef.current) {
          const vert = (keys.has('Space') ? 1 : 0) - (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0);
          const nextY = Math.max(2, Math.min(WORLD_MAX_Y + 4, player.y + vert * 6.5 * dt));
          if (!isPlayerColliding(worldRef.current, player.x, nextY, player.z)) {
            player.y = nextY;
          }
          player.vy = 0;
        } else {
          if (keys.has('Space') && player.onGround) {
            player.vy = 7.9;
            player.onGround = false;
            casualSfx.jump();
          }
          player.vy = Math.max(-22, player.vy - 21.5 * dt);
          const nextY = player.y + player.vy * dt;
          if (!isPlayerColliding(worldRef.current, player.x, nextY, player.z)) {
            player.y = nextY;
            player.onGround = false;
          } else {
            if (player.vy < 0) player.onGround = true;
            player.vy = 0;
          }
          // Safety floor rescue
          if (player.y < 1.5) {
            const safe = getSpawnPosition(worldRef.current, seed);
            player.x = safe[0];
            player.y = safe[1];
            player.z = safe[2];
            player.vy = 0;
          }
        }

        camera.position.set(player.x, player.y, player.z);
        camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');

        // Raycast aimed voxel
        camera.getWorldDirection(lookDir);
        currentHit = raycastVoxelGrid(
          worldRef.current,
          [player.x, player.y, player.z],
          [lookDir.x, lookDir.y, lookDir.z],
          7.2
        );
        if (currentHit) {
          cursorBox.visible = true;
          cursorBox.position.set(
            currentHit.block[0] + 0.5,
            currentHit.block[1] + 0.5,
            currentHit.block[2] + 0.5
          );
        } else {
          cursorBox.visible = false;
        }

        hudTick += dt;
        if (hudTick >= 0.14) {
          hudTick = 0;
          setCoords([Math.floor(player.x), Math.floor(player.y), Math.floor(player.z)]);
          const hitId = currentHit
            ? worldRef.current.get(voxelKey(currentHit.block[0], currentHit.block[1], currentHit.block[2]))
            : null;
          setTargetBlockName(hitId ? BLOCK_MAP[hitId].name : null);
        }
      }

      // Update drifting clouds
      for (const c of cloudEntries) {
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > WORLD_HALF_SIZE + 6) {
          c.mesh.position.x = -WORLD_HALF_SIZE - 6;
        }
      }

      // Infernal Nether sky & fog override when inside Portal do Submundo
      if (dimensionRef.current === 'nether') {
        scene.background = new THREE.Color(0x2d0707);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(0x450a0a);
          scene.fog.density = 0.032;
        }
      }

      hurtCooldownRef.current = Math.max(0, hurtCooldownRef.current - dt);
      const isHostileActive =
        gameModeRef.current === 'sobrevivencia' &&
        (dayPhaseRef.current === 'noite' || dimensionRef.current === 'nether');

      // Update wandering & hostile voxel mobs (Sheep, Pigs, Zombies, Creepers)
      for (const mob of mobs) {
        if (mob.hostile) {
          mob.group.visible = isHostileActive;
          if (!isHostileActive) continue;
          const dx = camera.position.x - mob.x;
          const dz = camera.position.z - mob.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.4) {
            mob.yaw = Math.atan2(dx, dz);
            mob.walking = true;
          }
          if (dist < 1.35 && hurtCooldownRef.current <= 0) {
            if (swordEquippedRef.current) {
              // Sword knockback
              mob.x -= Math.sin(mob.yaw) * 4.5;
              mob.z -= Math.cos(mob.yaw) * 4.5;
              hurtCooldownRef.current = 0.45;
              casualSfx.click();
              flashToast('Mob repelido com a Espada!');
            } else {
              hurtCooldownRef.current = 1.25;
              const nextHp = Math.max(0, heartsRef.current - 1);
              heartsRef.current = nextHp;
              setHearts(nextHp);
              casualSfx.defeat();
              if (nextHp <= 0) {
                heartsRef.current = 10;
                setHearts(10);
                flashToast('Você desmaiou! Corações restaurados no ponto inicial.');
              }
            }
          }
        }
        mob.timer -= dt;
        if (mob.timer <= 0) {
          mob.walking = Math.random() > 0.28;
          mob.yaw += (Math.random() - 0.5) * 2.2;
          mob.timer = 1.6 + Math.random() * 2.8;
        }
        if (mob.walking) {
          const nx = mob.x + Math.sin(mob.yaw) * mob.speed * dt;
          const nz = mob.z + Math.cos(mob.yaw) * mob.speed * dt;
          const bound = WORLD_HALF_SIZE - 2.5;
          if (Math.abs(nx) < bound && Math.abs(nz) < bound) {
            const nextTop = findGroundTop(nx, nz);
            const curTop = findGroundTop(mob.x, mob.z);
            if (Math.abs(nextTop - curTop) <= 1.2) {
              mob.x = nx;
              mob.z = nz;
            } else {
              mob.yaw += 1.6;
            }
          } else {
            mob.yaw += Math.PI * 0.8;
          }
          mob.walkPhase += dt * 7;
          const swing = Math.sin(mob.walkPhase) * 0.52;
          mob.legs[0].rotation.x = swing;
          mob.legs[1].rotation.x = -swing;
          mob.legs[2].rotation.x = -swing;
          mob.legs[3].rotation.x = swing;
        } else {
          for (const leg of mob.legs) leg.rotation.x *= 0.85;
        }
        const gy = findGroundTop(mob.x, mob.z);
        mob.group.position.set(mob.x, gy, mob.z);
        mob.group.rotation.y = mob.yaw;
      }

      // Sync first-person held-block viewmodel & swing animation
      const activeHeldId = hotbarIdsRef.current[selectedSlotRef.current] || 'grass';
      if (activeHeldId !== lastHeldBlockId) {
        lastHeldBlockId = activeHeldId;
        heldMesh.material = ensureMaterial(`${activeHeldId}:side`);
      }
      if (swingTimer > 0) {
        swingTimer = Math.max(0, swingTimer - dt);
        const s = Math.sin((swingTimer / 0.22) * Math.PI);
        heldMesh.position.set(0.46 - s * 0.12, -0.34 - s * 0.1, -0.62 - s * 0.1);
        heldMesh.rotation.set(0.25 + s * 0.65, -0.55 - s * 0.35, 0.1);
      } else {
        const bob = Math.sin(now * 0.004) * 0.012;
        heldMesh.position.set(0.46, -0.34 + bob, -0.62);
        heldMesh.rotation.set(0.25, -0.55, 0.1);
      }

      // Update pooled break particles
      for (const p of particles) {
        if (p.life > 0) {
          p.life -= dt;
          p.vy -= 14 * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.rotation.x += 6 * dt;
          p.mesh.rotation.y += 5 * dt;
          if (p.life <= 0) p.mesh.visible = false;
        }
      }

      const renderStart = performance.now();
      renderer.render(scene, camera);
      const renderMs = performance.now() - renderStart;

      if (isSoftwareGl || renderMs > 32) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, Math.max(85, Math.min(220, renderMs * 2)));
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('wheel', onWheel);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      disposeWorldGroup();
      cloudGeo.dispose();
      cloudMat.dispose();
      heldGeo.dispose();
      mobGeos.forEach((g) => g.dispose());
      mobMats.forEach((m) => m.dispose());
      cursorGeo.dispose();
      cursorMat.dispose();
      sunDiscGeo.dispose();
      sunDiscMat.dispose();
      particleGeo.dispose();
      particles.forEach((p) => (p.mesh.material as THREE.Material).dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget?.dispose();
      pmrem?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [seed, flashToast]);

  return (
    <div className="relative w-full h-full min-h-[540px] flex flex-col bg-[#090d16] select-none overflow-hidden">
      {/* Live 3D Voxel Canvas */}
      <div ref={mountRef} className="relative flex-1 w-full h-full cursor-crosshair" />

      {/* Center Pixel Crosshair when Playing */}
      {phase === 'playing' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="11" y="4" width="2" height="16" fill="#000000" fillOpacity="0.55" />
            <rect x="4" y="11" width="16" height="2" fill="#000000" fillOpacity="0.55" />
            <rect x="11.2" y="5" width="1.6" height="14" fill="#FFFFFF" />
            <rect x="5" y="11.2" width="14" height="1.6" fill="#FFFFFF" />
          </svg>
        </div>
      )}

      {/* Compact Top HUD (solid dark fills, zero backdrop-blur over live WebGL) */}
      {phase !== 'title' && (
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
          <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0d1220]/95 border border-white/15 text-[11px] font-mono text-zinc-200">
            <Compass className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              X:{coords[0]} Y:{coords[1]} Z:{coords[2]}
            </span>
            {targetBlockName && (
              <span className="ml-1 pl-2 border-l border-white/15 text-amber-300 font-sans font-medium">
                {targetBlockName}
              </span>
            )}
            <span className="ml-1 pl-2 border-l border-white/15 text-zinc-400">
              +{blocksPlaced} / -{blocksBroken}
            </span>
            <AccessibleTooltip
              title="Modo Criativo / Sobrevivência"
              content="Em Sobrevivência, corações aparecem e Zumbis/Creepers perseguem você à noite ou no Submundo."
              side="bottom"
            >
              <button
                type="button"
                onClick={() => {
                  const next = gameMode === 'criativo' ? 'sobrevivencia' : 'criativo';
                  setGameMode(next);
                  flashToast(
                    next === 'sobrevivencia'
                      ? 'Modo Sobrevivência ativado! Equipe a Espada à noite.'
                      : 'Modo Criativo ativado.'
                  );
                }}
                className={`ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-sans font-bold cursor-pointer ${
                  gameMode === 'sobrevivencia'
                    ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                    : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                }`}
              >
                <Shield className="w-3 h-3" />
                {gameMode === 'sobrevivencia' ? 'Sobrevivência' : 'Criativo'}
              </button>
            </AccessibleTooltip>
            {gameMode === 'sobrevivencia' && (
              <>
                <span className="inline-flex items-center gap-0.5 text-rose-400" aria-label={`${hearts} corações`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Heart
                      key={i}
                      className={`w-3 h-3 ${i < Math.ceil(hearts / 2) ? 'fill-rose-500 text-rose-400' : 'text-zinc-600'}`}
                    />
                  ))}
                </span>
                <AccessibleTooltip
                  title="Espada de Diamante"
                  content="Equipe para repelir Zumbis e Creepers automaticamente ao contato."
                  side="bottom"
                >
                  <button
                    type="button"
                    onClick={() => setSwordEquipped((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-sans font-bold cursor-pointer ${
                      swordEquipped
                        ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                        : 'border-white/15 bg-white/5 text-zinc-300'
                    }`}
                  >
                    <Sword className="w-3 h-3" />
                    Espada
                  </button>
                </AccessibleTooltip>
              </>
            )}
            <AccessibleTooltip
              title="Portal do Submundo (Obsidiana)"
              content="Teleporta entre a Superfície e a Dimensão Infernal (céu rubro, névoa vulcânica e mobs hostis)."
              side="bottom"
            >
              <button
                type="button"
                onClick={() => {
                  const nextDim = dimension === 'overworld' ? 'nether' : 'overworld';
                  setDimension(nextDim);
                  casualSfx.switch();
                  flashToast(
                    nextDim === 'nether'
                      ? 'Portal do Submundo ativado! Bem-vindo à Dimensão Infernal.'
                      : 'Retornou à Superfície pelo Portal de Obsidiana.'
                  );
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-sans font-bold cursor-pointer ${
                  dimension === 'nether'
                    ? 'border-orange-400 bg-red-600/35 text-orange-200'
                    : 'border-purple-400/50 bg-purple-500/20 text-purple-200'
                }`}
              >
                <Flame className="w-3 h-3" />
                {dimension === 'nether' ? 'Voltar Superfície' : 'Ativar Portal'}
              </button>
            </AccessibleTooltip>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 relative">
            <button
              onClick={() => setInventoryOpen((o) => !o)}
              title="Inventário Criativo com 22 blocos (I)"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition cursor-pointer ${
                inventoryOpen
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : 'bg-[#0d1220]/95 text-zinc-200 border-white/15 hover:bg-zinc-800'
              }`}
            >
              <Backpack className="w-3.5 h-3.5 text-emerald-400" />
              Mochila
            </button>

            <div className="relative">
              <button
                onClick={() => setPresetMenuOpen((o) => !o)}
                title="Construir Estruturas Rápidas"
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#0d1220]/95 text-zinc-200 border border-white/15 hover:bg-zinc-800 flex items-center gap-1.5 cursor-pointer"
              >
                <Hammer className="w-3.5 h-3.5 text-amber-400" />
                Estruturas
              </button>
              {presetMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-44 rounded-xl bg-[#0d1220] border border-white/20 p-1.5 shadow-2xl z-30 flex flex-col gap-1">
                  <button
                    onClick={() => spawnPresetRef.current?.('tree')}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    Árvore Gigante
                  </button>
                  <button
                    onClick={() => spawnPresetRef.current?.('tower')}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    Torre Dourada
                  </button>
                  <button
                    onClick={() => spawnPresetRef.current?.('tnt_pyramid')}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                  >
                    Pirâmide de TNT
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => detonateNearestTntRef.current?.()}
              title="Detonar TNT mais próxima"
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-950/90 text-rose-200 border border-rose-500/40 hover:bg-rose-900 flex items-center gap-1 cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              TNT
            </button>

            <button
              onClick={() => {
                setFlyMode((f) => !f);
                casualSfx.switch();
              }}
              title="Alternar Modo Voar (F)"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition cursor-pointer ${
                flyMode
                  ? 'bg-sky-600 text-white border-sky-400'
                  : 'bg-[#0d1220]/95 text-zinc-300 border-white/15 hover:bg-zinc-800'
              }`}
            >
              <Feather className="w-3.5 h-3.5" />
              {flyMode ? 'Voando' : 'Chão'}
            </button>

            <button
              onClick={cycleDayPhase}
              title="Alterar Horário do Céu (T)"
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#0d1220]/95 text-zinc-200 border border-white/15 hover:bg-zinc-800 flex items-center gap-1.5 cursor-pointer"
            >
              {dayPhase === 'dia' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : dayPhase === 'por_do_sol' ? (
                <Sunrise className="w-3.5 h-3.5 text-orange-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-300" />
              )}
              {SKY_PRESETS[dayPhase].label}
            </button>

            <button
              onClick={handleRegenerateWorld}
              title="Gerar Novo Mundo Voxel"
              className="p-1.5 rounded-lg bg-[#0d1220]/95 text-zinc-300 border border-white/15 hover:bg-zinc-800 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={handleToggleMute}
              title={muted ? 'Ativar Som' : 'Silenciar Som'}
              className="p-1.5 rounded-lg bg-[#0d1220]/95 text-zinc-300 border border-white/15 hover:bg-zinc-800 cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={() => setPhase((p) => (p === 'paused' ? 'playing' : 'paused'))}
              title="Pausar (P)"
              className="p-1.5 rounded-lg bg-[#0d1220]/95 text-zinc-300 border border-white/15 hover:bg-zinc-800 cursor-pointer"
            >
              {phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}

      {/* Action Feedback Toast */}
      {toastMsg && phase === 'playing' && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-amber-500/95 text-zinc-950 font-semibold text-xs shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* Creative Inventory Drawer (All 22 Blocks) */}
      {phase === 'playing' && inventoryOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#0d1220] border border-white/20 p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-white">Inventário Criativo ({MINECRAFT_BLOCKS.length} blocos)</h3>
                <p className="text-[11px] text-zinc-400">
                  Clique em um bloco para equipá-lo no slot {selectedSlot + 1} da hotbar
                </p>
              </div>
              <button
                onClick={() => setInventoryOpen(false)}
                className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
                aria-label="Fechar inventário"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-72 overflow-y-auto pr-1">
              {MINECRAFT_BLOCKS.map((block) => {
                const isEquipped = hotbarIds[selectedSlot] === block.id;
                return (
                  <button
                    key={block.id}
                    onClick={() => equipBlockInSlot(block.id)}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 text-center transition cursor-pointer ${
                      isEquipped
                        ? 'bg-emerald-500/20 border-emerald-400 text-white'
                        : 'bg-zinc-900/90 border-white/10 text-zinc-300 hover:border-white/30'
                    }`}
                  >
                    {blockIconMap[block.id] && (
                      <img
                        src={blockIconMap[block.id]}
                        alt={block.name}
                        className="w-8 h-8 rounded-[3px] shadow"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    )}
                    <span className="text-[10px] leading-tight font-medium line-clamp-2">{block.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Pointer-Lock / Controls Hint & 9-Slot Voxel Hotbar */}
      {phase === 'playing' && (
        <div className="pointer-events-none absolute bottom-3 left-0 right-0 flex flex-col items-center gap-1.5 z-10 px-3">
          <div className="px-3 py-1 rounded-md bg-[#0d1220]/90 border border-white/10 text-[11px] text-zinc-300">
            {pointerLocked ? (
              <span>Mouse: olhar · Esq: quebrar/detonar · Dir/E: construir · Shift: correr · I: mochila · F: voar</span>
            ) : (
              <span>WASD + Shift: correr · Esq/Q: quebrar · Dir/E: construir · 1-9: blocos · I: 22 blocos</span>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-xl bg-[#0d1220]/95 border border-white/20 shadow-xl">
            {hotbarIds.map((blockId, idx) => {
              const block = BLOCK_MAP[blockId];
              const active = idx === selectedSlot;
              return (
                <button
                  key={`${idx}-${blockId}`}
                  onClick={() => {
                    setSelectedSlot(idx);
                    casualSfx.click();
                  }}
                  title={`${idx + 1}. ${block.name}`}
                  className={`relative w-11 h-11 rounded-lg flex flex-col items-center justify-center transition cursor-pointer ${
                    active
                      ? 'bg-emerald-500/25 border-2 border-emerald-400 scale-105'
                      : 'bg-zinc-900/90 border border-white/10 hover:border-white/30'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[9px] font-mono text-zinc-400">
                    {idx + 1}
                  </span>
                  {blockIconMap[blockId] && (
                    <img
                      src={blockIconMap[blockId]}
                      alt={block.name}
                      className="w-6 h-6 rounded-[2px] shadow-sm"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Title Screen Overlay over Live 3D Voxel Flyover */}
      {phase === 'title' && (
        <div className="absolute inset-0 flex items-center justify-center z-20 p-6">
          <div className="w-full max-w-md rounded-2xl bg-[#0b101d]/92 border border-emerald-400/30 p-7 text-center shadow-2xl">
            {/* Handcrafted Isometric Voxel Grass Block SVG Emblem */}
            <div className="mx-auto mb-4 w-16 h-16 flex items-center justify-center">
              <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
                <polygon points="32,6 56,19 32,32 8,19" fill="#5BA83F" stroke="#264D19" strokeWidth="2" />
                <polygon points="8,19 32,32 32,58 8,45" fill="#866043" stroke="#3F2B1D" strokeWidth="2" />
                <polygon points="56,19 32,32 32,58 56,45" fill="#6E4C32" stroke="#3F2B1D" strokeWidth="2" />
                <polygon points="8,19 32,32 32,39 8,26" fill="#4A9332" />
                <polygon points="56,19 32,32 32,39 56,26" fill="#3B7A27" />
              </svg>
            </div>

            <h2 className="text-3xl font-black tracking-tight text-white">MINECRAFT 3D</h2>
            <p className="mt-1.5 text-sm text-zinc-300">
              Sandbox voxel em 3D com 22 blocos (TNT, Diamante, Bancada, Baú), animais, nuvens, estruturas e ciclo dia/noite.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2 text-left text-[11px] text-zinc-300 bg-black/35 rounded-xl p-3 border border-white/10">
              <div><strong className="text-emerald-400">WASD / Shift</strong> — Andar e correr</div>
              <div><strong className="text-emerald-400">Esq / Dir (ou E)</strong> — Quebrar e construir</div>
              <div><strong className="text-emerald-400">1–9 / I</strong> — Hotbar e Mochila (22 blocos)</div>
              <div><strong className="text-emerald-400">F / T / TNT</strong> — Voar, Clima e Explosões</div>
            </div>

            <div className="mt-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                Escolher Bioma do Mundo
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {BIOME_OPTIONS.map((opt) => {
                  const active = biome === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectBiome(opt.id)}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        active
                          ? opt.badge
                          : 'bg-zinc-900/90 border-white/10 text-zinc-400 hover:text-zinc-200 hover:border-white/25'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              data-start="true"
              onClick={startPlaying}
              className="mt-5 w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              ENTRAR NO MUNDO
            </button>

            {bestBlocksPlaced > 0 && (
              <p className="mt-3 text-[11px] text-zinc-400">
                Recorde de construção: <span className="text-emerald-300 font-semibold">{bestBlocksPlaced} blocos</span>
              </p>
            )}
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {phase === 'paused' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 z-20 p-6">
          <div className="w-full max-w-xs rounded-2xl bg-[#0d1220] border border-white/15 p-6 text-center shadow-2xl">
            <h3 className="text-xl font-bold text-white">Jogo Pausado</h3>
            <p className="mt-1 text-xs text-zinc-400">
              {blocksPlaced} blocos construídos · {blocksBroken} quebrados
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                onClick={() => setPhase('playing')}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm cursor-pointer"
              >
                Continuar
              </button>
              <button
                onClick={() => {
                  handleRegenerateWorld();
                  setPhase('playing');
                }}
                className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
              >
                Gerar Novo Terreno
              </button>
              <button
                onClick={() => setPhase('title')}
                className="w-full py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 text-xs cursor-pointer"
              >
                Voltar ao Início
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
