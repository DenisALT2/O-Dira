import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Hand,
  Map as MapIcon,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { useCustomization } from '../../../core/contexts/CustomizationProvider';
import type { QuimeAvatarConfig } from '../../../core/types/vault';
import { getPokemonOfficialSpriteUrl } from '../../../shared/utils/quimePokemonCatalog';
import {
  QUIME_BUILDINGS,
  QUIME_GROUND_ITEMS,
  QUIME_LEGENDARY_SHRINES,
  QUIME_MAP_GRID,
  QUIME_MAP_HEIGHT,
  QUIME_MAP_WIDTH,
  QUIME_PROPS,
  QUIME_SERVICE_SPOTS,
  QUIME_TILE_SIZE,
  QUIME_TRAINERS,
  QUIME_WORLD_ENCOUNTERS,
  resolveHighlightTargetOnMap,
  type QuimeTileKind,
} from './quimeMapData';
import type { QuimeInteriorMap } from './quimeInteriors';
import {
  getCachedInteriorTileCanvas,
  getCharacterSprite,
  getQuimePixelAtlas,
  type AvatarAppearance,
  type QuimePixelAtlas,
} from './quimePixelAtlas';
import type { TrailStep } from './quimeNpcEngine';

export interface QuimeNpcRenderItem {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  facing: 'up' | 'down' | 'left' | 'right';
  walkStep: 0 | 1;
  avatar: AvatarAppearance;
  bubbleText?: string;
  bubbleIsAi?: boolean;
  followerDexNumber?: number | null;
  trail?: TrailStep[];
}

export interface RemoteQuimePeer {
  peerId: string;
  name: string;
  x: number;
  y: number;
  facing: 'up' | 'down' | 'left' | 'right';
  state: 'idle' | 'walk' | 'run';
  scene: string;
  avatar: QuimeAvatarConfig;
  followerDex: number | null;
  bubbleText?: string;
  bubbleExpiresAt?: number;
  lastSeenAt?: number;
}

export type QuimeDayPhase = 'manha' | 'tarde' | 'noite';

interface QuimeWorldRendererProps {
  playerX: number;
  playerY: number;
  facing: 'up' | 'down' | 'left' | 'right';
  walkStep: 0 | 1;
  avatar: QuimeAvatarConfig;
  playerTrail: TrailStep[];
  playerFollowerDex: number | null;
  playerFollowersDex?: number[];
  playerFollowerEmote?: { symbol: string; expiresAt: number } | null;
  activeInterior: QuimeInteriorMap | null;
  npcs: QuimeNpcRenderItem[];
  remotePeers?: RemoteQuimePeer[];
  collectedPickups: string[];
  defeatedTrainers: string[];
  dayPhase: QuimeDayPhase;
  interactionLabel: string | null;
  highlightTarget?: { id: string; ts: number } | null;
  onClearHighlight?: () => void;
  disabledInput?: boolean;
  isRunning?: boolean;
  treasureDetectorActive?: boolean;
  playerEmote?: { symbol: string; expiresAt: number } | null;
  playerBubbleText?: string | null;
  onMoveDir: (dir: 'up' | 'down' | 'left' | 'right') => void;
  onInteract: () => void;
  onClickFollower?: () => void;
}

// Global cached HTMLImageElements for official PokéAPI pixel sprites (used by followers)
const FOLLOWER_IMG_CACHE = new Map<number, HTMLImageElement>();

function getFollowerImage(dexNumber: number): HTMLImageElement | null {
  const existing = FOLLOWER_IMG_CACHE.get(dexNumber);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = getPokemonOfficialSpriteUrl(dexNumber);
  FOLLOWER_IMG_CACHE.set(dexNumber, img);
  return null;
}

function drawPokemonFollower(
  ctx: CanvasRenderingContext2D,
  dexNumber: number,
  tileX: number,
  tileY: number,
  dir: 'up' | 'down' | 'left' | 'right',
  bobPhase: number,
  emoteSymbol?: string | null
): void {
  const pxX = Math.round(tileX * QUIME_TILE_SIZE);
  const pxY = Math.round(tileY * QUIME_TILE_SIZE);
  const hop = emoteSymbol ? -4 : Math.sin(bobPhase) > 0.25 ? -1 : 0;

  // Oval shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(pxX + 8, pxY + 14, 6, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const img = getFollowerImage(dexNumber);
  if (img) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const drawW = 20;
    const drawH = 20;
    if (dir === 'right') {
      ctx.translate(pxX + 8, pxY - 4 + hop);
      ctx.scale(-1, 1);
      ctx.drawImage(img, -drawW / 2, 0, drawW, drawH);
    } else {
      ctx.drawImage(img, pxX - 2, pxY - 4 + hop, drawW, drawH);
    }
    ctx.restore();
  } else {
    // Crisp pixel fallback dot while image loads
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(pxX + 4, pxY + 4 + hop, 8, 8);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(pxX + 6, pxY + 6 + hop, 1, 2);
    ctx.fillRect(pxX + 9, pxY + 6 + hop, 1, 2);
  }

  if (emoteSymbol) {
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fillRect(pxX + 2, pxY - 14, 12, 10);
    ctx.fillStyle = '#F472B6';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(emoteSymbol, pxX + 8, pxY - 6);
  }
}

function computeCardinalMask(
  x: number,
  y: number,
  matches: (t: QuimeTileKind | undefined) => boolean
): number {
  let mask = 0;
  if (matches(QUIME_MAP_GRID[y - 1]?.[x])) mask |= 1;
  if (matches(QUIME_MAP_GRID[y]?.[x + 1])) mask |= 2;
  if (matches(QUIME_MAP_GRID[y + 1]?.[x])) mask |= 4;
  if (matches(QUIME_MAP_GRID[y]?.[x - 1])) mask |= 8;
  return mask;
}

function drawGroundTile(
  ctx: CanvasRenderingContext2D,
  atlas: QuimePixelAtlas,
  tile: QuimeTileKind,
  x: number,
  y: number,
  animFrame: number,
  isRustled: boolean
): void {
  const px = x * QUIME_TILE_SIZE;
  const py = y * QUIME_TILE_SIZE;
  const hash = (x * 13 + y * 29) % 6;

  switch (tile) {
    case 'dirt_path': {
      const mask = computeCardinalMask(
        x,
        y,
        (t) => t === 'dirt_path' || t === 'stone_path' || t === 'plaza' || t === 'stairs' || t === 'ruin_stone'
      );
      ctx.drawImage(atlas.dirtPath[mask], px, py);
      break;
    }
    case 'stone_path': {
      const mask = computeCardinalMask(
        x,
        y,
        (t) => t === 'stone_path' || t === 'plaza' || t === 'door' || t === 'dirt_path'
      );
      ctx.drawImage(atlas.stonePath[mask], px, py);
      break;
    }
    case 'plaza':
      ctx.drawImage(atlas.plaza[(x + y) % 2], px, py);
      break;
    case 'ruin_stone':
      ctx.fillStyle = (x + y) % 2 === 0 ? '#475569' : '#334155';
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = '#64748B';
      ctx.fillRect(px + 1, py + 1, 6, 6);
      ctx.fillRect(px + 9, py + 9, 6, 6);
      break;
    case 'water': {
      const mask = computeCardinalMask(x, y, (t) => t === 'water' || t === 'bridge');
      ctx.drawImage(atlas.water[animFrame % 3][mask], px, py);
      break;
    }
    case 'bridge':
      ctx.drawImage(atlas.bridge, px, py);
      break;
    case 'plateau_dirt':
      ctx.drawImage(atlas.plateauDirt[(x + y) % 2], px, py);
      break;
    case 'stairs':
      ctx.drawImage(atlas.stairs, px, py);
      break;
    case 'flower':
      ctx.drawImage(atlas.flower[animFrame % 2], px, py);
      break;
    case 'golden_flower':
      ctx.drawImage(atlas.grass[hash], px, py);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(px + 3, py + 4 + (animFrame % 2), 4, 4);
      ctx.fillRect(px + 9, py + 9 - (animFrame % 2), 4, 4);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(px + 4, py + 5 + (animFrame % 2), 2, 2);
      ctx.fillRect(px + 10, py + 10 - (animFrame % 2), 2, 2);
      break;
    case 'tall_grass':
      ctx.drawImage(atlas.tallGrass.bosque[(animFrame + (isRustled ? 1 : 0)) % 3], px, py);
      break;
    case 'tall_grass_meadow':
      ctx.drawImage(atlas.tallGrass.bosque[(animFrame + (isRustled ? 1 : 0)) % 3], px, py);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.fillRect(px, py, 16, 16);
      break;
    case 'tall_grass_coast':
      ctx.drawImage(atlas.tallGrass.coast[(animFrame + (isRustled ? 1 : 0)) % 3], px, py);
      break;
    case 'tall_grass_ruins':
      ctx.drawImage(atlas.tallGrass.coast[(animFrame + (isRustled ? 1 : 0)) % 3], px, py);
      ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
      ctx.fillRect(px, py, 16, 16);
      break;
    case 'tall_grass_volcano':
      ctx.drawImage(atlas.tallGrass.volcano[(animFrame + (isRustled ? 1 : 0)) % 3], px, py);
      break;
    case 'tall_grass_neon':
      ctx.drawImage(atlas.tallGrass.coast[(animFrame + (isRustled ? 1 : 0)) % 3], px, py);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.fillRect(px, py, 16, 16);
      break;
    case 'tall_grass_celestial':
      ctx.drawImage(atlas.tallGrass.bosque[(animFrame + (isRustled ? 1 : 0)) % 3], px, py);
      ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
      ctx.fillRect(px, py, 16, 16);
      break;
    case 'door':
    case 'wall':
    case 'roof':
      ctx.drawImage(atlas.plaza[0], px, py);
      break;
    default:
      ctx.drawImage(atlas.grass[hash], px, py);
      break;
  }
}

interface CachedInteriorBg {
  canvas: HTMLCanvasElement;
  stageTiles: Array<{ tx: number; ty: number }>;
}

const interiorBgCache = new Map<string, CachedInteriorBg>();

function getOrBuildInteriorBg(interior: QuimeInteriorMap): CachedInteriorBg {
  const key = `${interior.id}|${interior.wallColor}`;
  const hit = interiorBgCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = interior.width * QUIME_TILE_SIZE;
  canvas.height = interior.height * QUIME_TILE_SIZE;
  const offCtx = canvas.getContext('2d')!;
  offCtx.imageSmoothingEnabled = false;

  const stageTiles: Array<{ tx: number; ty: number }> = [];
  for (let ty = 0; ty < interior.height; ty++) {
    for (let tx = 0; tx < interior.width; tx++) {
      const kind = interior.grid[ty][tx];
      if (kind === 'stage') {
        stageTiles.push({ tx, ty });
        continue;
      }
      const tileCanvas = getCachedInteriorTileCanvas(kind, interior.wallColor, 0);
      offCtx.drawImage(tileCanvas, tx * QUIME_TILE_SIZE, ty * QUIME_TILE_SIZE);
    }
  }

  const entry: CachedInteriorBg = { canvas, stageTiles };
  if (interiorBgCache.size >= 32) {
    const oldest = interiorBgCache.keys().next().value;
    if (oldest !== undefined) interiorBgCache.delete(oldest);
  }
  interiorBgCache.set(key, entry);
  return entry;
}

export function QuimeWorldRenderer({
  playerX,
  playerY,
  facing,
  walkStep,
  avatar,
  playerTrail,
  playerFollowerDex,
  playerFollowersDex = [],
  playerFollowerEmote,
  activeInterior,
  npcs,
  remotePeers = [],
  collectedPickups,
  defeatedTrainers,
  dayPhase,
  interactionLabel,
  highlightTarget,
  onClearHighlight,
  disabledInput = false,
  isRunning = false,
  treasureDetectorActive = false,
  playerEmote = null,
  playerBubbleText = null,
  onMoveDir,
  onInteract,
  onClickFollower,
}: QuimeWorldRendererProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  const [viewportSize, setViewportSize] = useState({ w: 800, h: 520 });
  const [zoom, setZoom] = useState(3.25);
  const [showMinimap, setShowMinimap] = useState(true);

  const custom = useCustomization();
  const movementScheme = custom?.settings.casual?.movementScheme || 'both';

  const collectedSet = useMemo(() => new Set(collectedPickups), [collectedPickups]);
  const defeatedSet = useMemo(() => new Set(defeatedTrainers), [defeatedTrainers]);

  const resolvedHighlight = useMemo(
    () => (highlightTarget?.id ? resolveHighlightTargetOnMap(highlightTarget.id) : null),
    [highlightTarget]
  );

  // Auto-open minimap when global search highlights a Quimê target
  useEffect(() => {
    if (highlightTarget?.id) {
      setShowMinimap(true);
    }
  }, [highlightTarget]);

  const visualPlayerRef = useRef({ x: playerX, y: playerY, camX: playerX * 16, camY: playerY * 16 });
  const visualFollowersRef = useRef<Array<{ x: number; y: number }>>([]);
  const visualPeersRef = useRef<Record<string, { x: number; y: number }>>({});

  // Snap camera immediately when switching between overworld and interior
  const prevSceneIdRef = useRef<string | null>(activeInterior?.id ?? 'overworld');
  useEffect(() => {
    const nextSceneId = activeInterior?.id ?? 'overworld';
    if (prevSceneIdRef.current !== nextSceneId) {
      prevSceneIdRef.current = nextSceneId;
      visualPlayerRef.current = {
        x: playerX,
        y: playerY,
        camX: playerX * QUIME_TILE_SIZE + 8,
        camY: playerY * QUIME_TILE_SIZE + 8,
      };
      visualFollowersRef.current = [];
    }
  }, [activeInterior, playerX, playerY, playerTrail]);

  // Measure viewport
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setViewportSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keyboard movement & interact
  useEffect(() => {
    if (disabledInput) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      const allowWasd = movementScheme === 'wasd' || movementScheme === 'both';
      const allowArrows = movementScheme === 'arrows' || movementScheme === 'both';

      if ((allowWasd && k === 'w') || (allowArrows && k === 'arrowup')) {
        e.preventDefault();
        onMoveDir('up');
      } else if ((allowWasd && k === 's') || (allowArrows && k === 'arrowdown')) {
        e.preventDefault();
        onMoveDir('down');
      } else if ((allowWasd && k === 'a') || (allowArrows && k === 'arrowleft')) {
        e.preventDefault();
        onMoveDir('left');
      } else if ((allowWasd && k === 'd') || (allowArrows && k === 'arrowright')) {
        e.preventDefault();
        onMoveDir('right');
      } else if (k === 'e' || k === ' ' || k === 'enter') {
        e.preventDefault();
        onInteract();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabledInput, movementScheme, onInteract, onMoveDir]);

  // Keep latest props in ref for smooth 60fps loop
  const propsRef = useRef({
    playerX,
    playerY,
    facing,
    walkStep,
    avatar,
    playerTrail,
    playerFollowerDex,
    playerFollowersDex,
    playerFollowerEmote,
    activeInterior,
    npcs,
    remotePeers,
    collectedSet,
    defeatedSet,
    dayPhase,
    isRunning,
    treasureDetectorActive,
    playerEmote,
    playerBubbleText,
    zoom,
    viewportSize,
  });
  propsRef.current = {
    playerX,
    playerY,
    facing,
    walkStep,
    avatar,
    playerTrail,
    playerFollowerDex,
    playerFollowersDex,
    playerFollowerEmote,
    activeInterior,
    npcs,
    remotePeers,
    collectedSet,
    defeatedSet,
    dayPhase,
    isRunning,
    treasureDetectorActive,
    playerEmote,
    playerBubbleText,
    zoom,
    viewportSize,
  };

  // Main 60fps canvas loop
  useEffect(() => {
    const atlas = getQuimePixelAtlas();
    let rafId = 0;

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const st = propsRef.current;
          const viewW = st.viewportSize.w;
          const viewH = st.viewportSize.h;
          if (canvas.width !== viewW || canvas.height !== viewH) {
            canvas.width = viewW;
            canvas.height = viewH;
          }
          ctx.imageSmoothingEnabled = false;

          // Smooth lerp player & up to 6 party followers
          const vp = visualPlayerRef.current;
          vp.x += (st.playerX - vp.x) * 0.28;
          vp.y += (st.playerY - vp.y) * 0.28;

          const activeFollowers =
            st.playerFollowersDex.length > 0
              ? st.playerFollowersDex.slice(0, 6)
              : st.playerFollowerDex
                ? [st.playerFollowerDex]
                : [];
          const vfList = visualFollowersRef.current;
          while (vfList.length < activeFollowers.length) {
            const idx = vfList.length;
            const t = st.playerTrail[idx] ?? { x: st.playerX, y: st.playerY };
            vfList.push({ x: t.x, y: t.y });
          }
          const followerTargets = activeFollowers.map((_, idx) => {
            const trailEntry = st.playerTrail[idx];
            if (trailEntry) return trailEntry;
            const dx = st.facing === 'left' ? 1 : st.facing === 'right' ? -1 : 0;
            const dy = st.facing === 'up' ? 1 : st.facing === 'down' ? -1 : 0;
            return {
              x: st.playerX + dx * (idx + 1),
              y: st.playerY + dy * (idx + 1),
              dir: st.facing,
            };
          });
          for (let i = 0; i < activeFollowers.length; i++) {
            vfList[i].x += (followerTargets[i].x - vfList[i].x) * 0.24;
            vfList[i].y += (followerTargets[i].y - vfList[i].y) * 0.24;
          }

          const worldW = (st.activeInterior ? st.activeInterior.width : QUIME_MAP_WIDTH) * QUIME_TILE_SIZE;
          const worldH = (st.activeInterior ? st.activeInterior.height : QUIME_MAP_HEIGHT) * QUIME_TILE_SIZE;

          const targetCamX = vp.x * QUIME_TILE_SIZE + 8;
          const targetCamY = vp.y * QUIME_TILE_SIZE + 8;
          vp.camX += (targetCamX - vp.camX) * 0.16;
          vp.camY += (targetCamY - vp.camY) * 0.16;

          const visibleW = viewW / st.zoom;
          const visibleH = viewH / st.zoom;

          let camLeft = vp.camX - visibleW / 2;
          let camTop = vp.camY - visibleH / 2;
          if (worldW <= visibleW) {
            camLeft = -(visibleW - worldW) / 2;
          } else {
            camLeft = Math.max(0, Math.min(worldW - visibleW, camLeft));
          }
          if (worldH <= visibleH) {
            camTop = -(visibleH - worldH) / 2;
          } else {
            camTop = Math.max(0, Math.min(worldH - visibleH, camTop));
          }

          ctx.fillStyle = st.activeInterior ? st.activeInterior.ambientBg : '#0F172A';
          ctx.fillRect(0, 0, viewW, viewH);

          ctx.save();
          ctx.scale(st.zoom, st.zoom);
          ctx.translate(-Math.round(camLeft), -Math.round(camTop));

          const animFrame = Math.floor(now / 360);
          const blink = Math.floor(now / 3200) % 7 === 0 && now % 3200 < 140;
          const bobPhase = now / 170;

          if (st.activeInterior) {
            // ================= INTERIOR 2D RENDER =================
            const interior = st.activeInterior;
            const cachedBg = getOrBuildInteriorBg(interior);
            ctx.drawImage(cachedBg.canvas, 0, 0);
            if (cachedBg.stageTiles.length > 0) {
              const stageTile = getCachedInteriorTileCanvas(
                'stage',
                interior.wallColor,
                animFrame % 8
              );
              for (const { tx, ty } of cachedBg.stageTiles) {
                ctx.drawImage(stageTile, tx * QUIME_TILE_SIZE, ty * QUIME_TILE_SIZE);
              }
            }

            // Interactive station markers
            for (const station of interior.stations) {
              const sx = station.x * QUIME_TILE_SIZE;
              const sy = station.y * QUIME_TILE_SIZE;
              const sw = (station.w ?? 1) * QUIME_TILE_SIZE;
              const pulse = Math.sin(now / 280) * 1.5;
              ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
              ctx.fillRect(sx - 2, sy - 13 + pulse, Math.max(sw + 4, 34), 10);
              ctx.strokeStyle = station.accentColor;
              ctx.lineWidth = 1;
              ctx.strokeRect(sx - 2, sy - 13 + pulse, Math.max(sw + 4, 34), 10);
              ctx.fillStyle = station.accentColor;
              ctx.font = 'bold 6px monospace';
              ctx.textAlign = 'center';
              ctx.fillText(station.iconLabel, sx + Math.max(sw, 30) / 2, sy - 6 + pulse);
            }

            // Exit rug label
            const firstExit = interior.exitTiles[0];
            if (firstExit) {
              ctx.fillStyle = '#FEF08A';
              ctx.font = 'bold 5px monospace';
              ctx.textAlign = 'center';
              ctx.fillText('SAÍDA', (firstExit.x + 1) * QUIME_TILE_SIZE, firstExit.y * QUIME_TILE_SIZE + 14);
            }

            // Y-sorted actors (Player + Player Follower + Interior OCs + OC Followers)
            const drawables: Array<{ sortY: number; draw: () => void }> = [];

            for (let i = 0; i < activeFollowers.length; i++) {
              const dex = activeFollowers[i];
              const vfItem = vfList[i];
              const dir = followerTargets[i].dir;
              const activeEmote =
                i === 0 && st.playerFollowerEmote && now < st.playerFollowerEmote.expiresAt
                  ? st.playerFollowerEmote.symbol
                  : null;
              drawables.push({
                sortY: vfItem.y - 0.05 - i * 0.01,
                draw: () =>
                  drawPokemonFollower(
                    ctx,
                    dex,
                    vfItem.x,
                    vfItem.y,
                    dir,
                    bobPhase,
                    activeEmote
                  ),
              });
            }

            const isPlayerMoving = Math.abs(vp.x - st.playerX) > 0.03 || Math.abs(vp.y - st.playerY) > 0.03;
            const walkFrame4 = (isPlayerMoving
              ? Math.floor(now / (st.isRunning ? 75 : 115)) % 4
              : 0) as 0 | 1 | 2 | 3;
            const idleBreath = !isPlayerMoving && Math.floor(now / 650) % 2 === 1;

            drawables.push({
              sortY: vp.y,
              draw: () => {
                // Running dust puffs
                if (st.isRunning && isPlayerMoving) {
                  const dustPhase = (now % 260) / 260;
                  ctx.fillStyle = `rgba(226, 232, 240, ${(1 - dustPhase) * 0.55})`;
                  const dx = st.facing === 'left' ? 14 : st.facing === 'right' ? -4 : 5;
                  ctx.fillRect(
                    Math.round(vp.x * QUIME_TILE_SIZE + dx - dustPhase * 3),
                    Math.round(vp.y * QUIME_TILE_SIZE + 12 - dustPhase * 3),
                    3,
                    2
                  );
                }
                const sprite = getCharacterSprite(
                  st.avatar,
                  st.facing,
                  walkFrame4,
                  isPlayerMoving,
                  blink,
                  st.isRunning,
                  idleBreath
                );
                ctx.drawImage(sprite, Math.round(vp.x * QUIME_TILE_SIZE - 4), Math.round(vp.y * QUIME_TILE_SIZE - 16));
                if (st.playerEmote && now < st.playerEmote.expiresAt) {
                  const hop = Math.sin(now / 150) * 1.5;
                  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                  ctx.fillRect(Math.round(vp.x * 16 + 2), Math.round(vp.y * 16 - 26 + hop), 12, 10);
                  ctx.fillStyle = '#FACC15';
                  ctx.font = 'bold 7px monospace';
                  ctx.textAlign = 'center';
                  ctx.fillText(st.playerEmote.symbol, Math.round(vp.x * 16 + 8), Math.round(vp.y * 16 - 18 + hop));
                }
              },
            });

            for (const npc of st.npcs) {
              if (npc.followerDexNumber && npc.trail && npc.trail[0]) {
                const nf = npc.trail[0];
                drawables.push({
                  sortY: nf.y - 0.05,
                  draw: () =>
                    drawPokemonFollower(ctx, npc.followerDexNumber!, nf.x, nf.y, nf.dir, bobPhase + 1),
                });
              }
              drawables.push({
                sortY: npc.y,
                draw: () => {
                  const sp = getCharacterSprite(npc.avatar, npc.facing, npc.walkStep, true, blink, false, idleBreath);
                  ctx.drawImage(sp, Math.round(npc.x * QUIME_TILE_SIZE - 4), Math.round(npc.y * QUIME_TILE_SIZE - 16));
                },
              });
            }

            // Remote P2P Friends in this interior
            const curSceneId = interior.id;
            for (const peer of st.remotePeers) {
              if (peer.scene !== curSceneId) continue;
              const vpPeer = visualPeersRef.current[peer.peerId] ?? { x: peer.x, y: peer.y };
              vpPeer.x += (peer.x - vpPeer.x) * 0.28;
              vpPeer.y += (peer.y - vpPeer.y) * 0.28;
              visualPeersRef.current[peer.peerId] = vpPeer;
              const peerMoving = peer.state !== 'idle' || Math.hypot(peer.x - vpPeer.x, peer.y - vpPeer.y) > 0.05;
              const peerWalk = (peerMoving ? Math.floor(now / 110) % 4 : 0) as 0 | 1 | 2 | 3;

              if (peer.followerDex) {
                const fx = peer.facing === 'left' ? vpPeer.x + 1 : peer.facing === 'right' ? vpPeer.x - 1 : vpPeer.x;
                const fy = peer.facing === 'up' ? vpPeer.y + 1 : peer.facing === 'down' ? vpPeer.y - 1 : vpPeer.y;
                drawables.push({
                  sortY: fy - 0.05,
                  draw: () => drawPokemonFollower(ctx, peer.followerDex!, fx, fy, peer.facing, bobPhase + 0.5),
                });
              }

              drawables.push({
                sortY: vpPeer.y,
                draw: () => {
                  const sp = getCharacterSprite(peer.avatar, peer.facing, peerWalk, peerMoving, blink, peer.state === 'run', idleBreath);
                  ctx.drawImage(sp, Math.round(vpPeer.x * QUIME_TILE_SIZE - 4), Math.round(vpPeer.y * QUIME_TILE_SIZE - 16));
                  // Name tag
                  ctx.font = 'bold 5px sans-serif';
                  ctx.textAlign = 'center';
                  ctx.fillStyle = 'rgba(15,23,42,0.85)';
                  const nw = ctx.measureText(peer.name).width + 6;
                  ctx.fillRect(Math.round(vpPeer.x * 16 + 8 - nw / 2), Math.round(vpPeer.y * 16 - 24), nw, 8);
                  ctx.fillStyle = '#38BDF8';
                  ctx.fillText(peer.name, Math.round(vpPeer.x * 16 + 8), Math.round(vpPeer.y * 16 - 18));
                  if (peer.bubbleText && (!peer.bubbleExpiresAt || now < peer.bubbleExpiresAt)) {
                    const msg = peer.bubbleText.slice(0, 32);
                    const bw = Math.min(110, ctx.measureText(msg).width + 8);
                    ctx.fillStyle = 'rgba(15,23,42,0.95)';
                    ctx.fillRect(Math.round(vpPeer.x * 16 + 8 - bw / 2), Math.round(vpPeer.y * 16 - 35), bw, 10);
                    ctx.strokeStyle = '#EC4899';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(Math.round(vpPeer.x * 16 + 8 - bw / 2), Math.round(vpPeer.y * 16 - 35), bw, 10);
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillText(msg, Math.round(vpPeer.x * 16 + 8), Math.round(vpPeer.y * 16 - 28));
                  }
                },
              });
            }

            // Gym Trainers (ZERO IA)
            for (const tr of interior.gymTrainers ?? []) {
              const defeated = st.defeatedSet.has(tr.id);
              drawables.push({
                sortY: tr.y,
                draw: () => {
                  const sp = getCharacterSprite(
                    {
                      skinTone: '#F4C29F',
                      hairStyle: 'spiky',
                      hairColor: tr.hairColor,
                      shirtColor: tr.shirtColor,
                      pantsColor: '#1E293B',
                      accentColor: tr.badgeName ? '#FACC15' : '#FFFFFF',
                      outfitStyle: tr.badgeName ? 'coat' : 'jacket',
                      hatStyle: tr.badgeName ? 'crown' : 'none',
                    },
                    tr.facing,
                    0,
                    false,
                    false,
                    false,
                    idleBreath
                  );
                  ctx.drawImage(sp, Math.round(tr.x * QUIME_TILE_SIZE - 4), Math.round(tr.y * QUIME_TILE_SIZE - 16));
                  if (!defeated) {
                    const hop = Math.sin(now / 220) * 1.5;
                    ctx.fillStyle = tr.badgeName ? '#F59E0B' : '#EF4444';
                    ctx.fillRect(tr.x * 16 + 5, tr.y * 16 - 24 + hop, 6, 8);
                    ctx.fillStyle = '#FFFFFF';
                    ctx.font = 'bold 7px monospace';
                    ctx.textAlign = 'center';
                    ctx.fillText('!', tr.x * 16 + 8, tr.y * 16 - 18 + hop);
                  }
                },
              });
            }

            drawables.sort((a, b) => a.sortY - b.sortY);
            for (const d of drawables) d.draw();

            // Diagonal window light beams + warm interior glow
            if (st.dayPhase !== 'noite') {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              for (let tx = 2; tx < interior.width - 2; tx += 5) {
                const wx = tx * QUIME_TILE_SIZE + 4;
                const grad = ctx.createLinearGradient(wx, 12, wx + 28, 76);
                grad.addColorStop(0, st.dayPhase === 'tarde' ? 'rgba(251, 146, 60, 0.16)' : 'rgba(186, 230, 253, 0.16)');
                grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.moveTo(wx, 12);
                ctx.lineTo(wx + 10, 12);
                ctx.lineTo(wx + 36, 76);
                ctx.lineTo(wx + 18, 76);
                ctx.closePath();
                ctx.fill();
              }
              ctx.restore();
            }

            // Speech bubbles in interior
            for (const npc of st.npcs) {
              if (!npc.bubbleText) continue;
              const bx = Math.round(npc.x * QUIME_TILE_SIZE + 8);
              const by = Math.round(npc.y * QUIME_TILE_SIZE - 22);
              const text = npc.bubbleText.slice(0, 44);
              ctx.font = 'bold 6px sans-serif';
              const tw = Math.min(130, ctx.measureText(text).width + 10);
              ctx.fillStyle = 'rgba(15,23,42,0.92)';
              ctx.fillRect(bx - tw / 2, by - 10, tw, 12);
              ctx.strokeStyle = npc.bubbleIsAi ? '#EC4899' : '#64748B';
              ctx.lineWidth = 1;
              ctx.strokeRect(bx - tw / 2, by - 10, tw, 12);
              ctx.fillStyle = '#F8FAFC';
              ctx.textAlign = 'center';
              ctx.fillText(text, bx, by - 2);
            }
          } else {
            // ================= OVERWORLD 84x62 RENDER =================
            const minTx = Math.max(0, Math.floor(camLeft / QUIME_TILE_SIZE) - 2);
            const maxTx = Math.min(QUIME_MAP_WIDTH - 1, Math.ceil((camLeft + visibleW) / QUIME_TILE_SIZE) + 2);
            const minTy = Math.max(0, Math.floor(camTop / QUIME_TILE_SIZE) - 2);
            const maxTy = Math.min(QUIME_MAP_HEIGHT - 1, Math.ceil((camTop + visibleH) / QUIME_TILE_SIZE) + 2);

            // Layer 1: Ground tiles
            for (let ty = minTy; ty <= maxTy; ty++) {
              for (let tx = minTx; tx <= maxTx; tx++) {
                const tile = QUIME_MAP_GRID[ty][tx];
                const isRustled = Math.round(vp.x) === tx && Math.round(vp.y) === ty;
                drawGroundTile(ctx, atlas, tile, tx, ty, animFrame, isRustled);
              }
            }

            // Ground items (uncollected Poké Balls + Treasure Detector sparkles)
            for (const item of QUIME_GROUND_ITEMS) {
              if (st.collectedSet.has(item.id)) continue;
              if (item.x < minTx || item.x > maxTx || item.y < minTy || item.y > maxTy) continue;
              ctx.drawImage(atlas.props.pokeball, item.x * QUIME_TILE_SIZE, item.y * QUIME_TILE_SIZE);
              if (st.treasureDetectorActive) {
                const pulse = 0.4 + Math.abs(Math.sin(now / 260 + item.x)) * 0.6;
                ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
                ctx.fillRect(item.x * 16 + 2, item.y * 16 - 2, 2, 2);
                ctx.fillRect(item.x * 16 + 12, item.y * 16 + 1, 2, 2);
              }
            }

            // Layer 2: Y-sorted entities (buildings lower, props, trees, trainers, world encounters, OCs, followers, player)
            const drawables: Array<{ sortY: number; draw: () => void }> = [];

            for (const b of QUIME_BUILDINGS) {
              const sprite = atlas.buildings[b.id];
              if (!sprite) continue;
              drawables.push({
                sortY: b.y + b.h - 0.1,
                draw: () => {
                  // Projected ground shadow (shifts by dayPhase)
                  const shadowDx = st.dayPhase === 'manha' ? -4 : st.dayPhase === 'tarde' ? 5 : 2;
                  ctx.fillStyle = st.dayPhase === 'noite' ? 'rgba(6, 10, 28, 0.35)' : 'rgba(15, 23, 42, 0.24)';
                  ctx.fillRect(b.x * 16 + shadowDx, (b.y + b.h) * 16 - 3, b.w * 16, 6);
                  ctx.drawImage(sprite.lower, b.x * QUIME_TILE_SIZE, b.y * QUIME_TILE_SIZE);
                  ctx.drawImage(sprite.upper, b.x * QUIME_TILE_SIZE, b.y * QUIME_TILE_SIZE);
                  if (st.dayPhase === 'noite') {
                    ctx.drawImage(sprite.nightGlow, b.x * QUIME_TILE_SIZE, b.y * QUIME_TILE_SIZE);
                  }
                  // Building nameplate
                  ctx.fillStyle = 'rgba(15,23,42,0.85)';
                  const labelW = Math.min(b.w * 16 + 12, b.shortLabel.length * 4.6 + 8);
                  const lx = b.x * 16 + (b.w * 16 - labelW) / 2;
                  const ly = b.y * 16 - 9;
                  ctx.fillRect(lx, ly, labelW, 9);
                  ctx.fillStyle = b.accentColor;
                  ctx.font = 'bold 6px monospace';
                  ctx.textAlign = 'center';
                  ctx.fillText(b.shortLabel, b.x * 16 + (b.w * 16) / 2, ly + 7);
                },
              });
            }

            for (const svc of QUIME_SERVICE_SPOTS) {
              const sprite = atlas.buildings[svc.id];
              if (!sprite) continue;
              drawables.push({
                sortY: svc.by + svc.bh - 0.1,
                draw: () => {
                  ctx.drawImage(sprite.lower, svc.bx * QUIME_TILE_SIZE, svc.by * QUIME_TILE_SIZE);
                  ctx.drawImage(sprite.upper, svc.bx * QUIME_TILE_SIZE, svc.by * QUIME_TILE_SIZE);
                },
              });
            }

            // Trees
            for (let ty = minTy; ty <= maxTy; ty++) {
              for (let tx = minTx; tx <= maxTx; tx++) {
                const tile = QUIME_MAP_GRID[ty][tx];
                if (
                  tile === 'tree_oak' ||
                  tile === 'tree_pine' ||
                  tile === 'tree_cherry' ||
                  tile === 'tree_autumn' ||
                  tile === 'tree_palm' ||
                  tile === 'bush'
                ) {
                  const tSet = atlas.trees[tile];
                  drawables.push({
                    sortY: ty + 0.4,
                    draw: () => {
                      // Projected tree shadow
                      const sdx = st.dayPhase === 'manha' ? -3 : st.dayPhase === 'tarde' ? 4 : 1;
                      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
                      ctx.beginPath();
                      ctx.ellipse(tx * 16 + 8 + sdx, ty * 16 + 13, 7, 3, 0, 0, Math.PI * 2);
                      ctx.fill();
                      ctx.drawImage(tSet.trunk, tx * QUIME_TILE_SIZE, ty * QUIME_TILE_SIZE);
                      ctx.drawImage(
                        tSet.canopy,
                        tx * QUIME_TILE_SIZE + tSet.canopyOffsetX,
                        ty * QUIME_TILE_SIZE + tSet.canopyOffsetY
                      );
                    },
                  });
                }
              }
            }

            // Props
            for (const prop of QUIME_PROPS) {
              if (prop.x < minTx - 2 || prop.x > maxTx + 2 || prop.y < minTy - 2 || prop.y > maxTy + 2) continue;
              drawables.push({
                sortY: prop.y + (prop.kind === 'fountain' ? 1.5 : 0.2),
                draw: () => {
                  if (prop.kind === 'fountain') {
                    ctx.drawImage(atlas.fountain[animFrame % 3], prop.x * QUIME_TILE_SIZE, prop.y * QUIME_TILE_SIZE);
                  } else {
                    ctx.drawImage(atlas.props[prop.kind], prop.x * QUIME_TILE_SIZE, prop.y * QUIME_TILE_SIZE);
                  }
                },
              });
            }

            // Poké Sabor Gym Trainers
            for (const tr of QUIME_TRAINERS) {
              const defeated = st.defeatedSet.has(tr.id);
              drawables.push({
                sortY: tr.y,
                draw: () => {
                  const sp = getCharacterSprite(
                    {
                      skinTone: '#F4C29F',
                      hairStyle: 'spiky',
                      hairColor: tr.hairColor,
                      shirtColor: tr.shirtColor,
                      pantsColor: '#1E293B',
                      accentColor: '#FACC15',
                    },
                    tr.facing,
                    0,
                    false,
                    false,
                    false,
                    Math.floor(now / 700 + tr.x) % 2 === 1
                  );
                  ctx.drawImage(sp, tr.x * QUIME_TILE_SIZE - 4, tr.y * QUIME_TILE_SIZE - 16);
                  if (!defeated) {
                    const hop = Math.sin(now / 220) * 1.5;
                    ctx.fillStyle = '#EF4444';
                    ctx.fillRect(tr.x * 16 + 5, tr.y * 16 - 17 + hop, 6, 8);
                    ctx.fillStyle = '#FFFFFF';
                    ctx.font = 'bold 7px monospace';
                    ctx.textAlign = 'center';
                    ctx.fillText('!', tr.x * 16 + 8, tr.y * 16 - 11 + hop);
                  }
                },
              });
            }

            // Legendary Shrines (Static overworld sprites with glowing aura!)
            const LEGEND_DEX: Record<string, number> = {
              articuno: 144,
              zapdos: 145,
              moltres: 146,
              dragonite: 149,
              mewtwo: 150,
              mew: 151,
            };
            for (const sh of QUIME_LEGENDARY_SHRINES) {
              if (sh.x < minTx - 3 || sh.x > maxTx + 3 || sh.y < minTy - 3 || sh.y > maxTy + 3) continue;
              drawables.push({
                sortY: sh.y + 0.1,
                draw: () => {
                  const sx = sh.x * QUIME_TILE_SIZE + 8;
                  const sy = sh.y * QUIME_TILE_SIZE + 8;
                  const pulse = 10 + Math.sin(now / 260) * 3;
                  ctx.save();
                  ctx.globalCompositeOperation = 'lighter';
                  const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, pulse);
                  grad.addColorStop(0, `${sh.auraColor}88`);
                  grad.addColorStop(1, `${sh.auraColor}00`);
                  ctx.fillStyle = grad;
                  ctx.beginPath();
                  ctx.arc(sx, sy, pulse, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.restore();

                  const dex = LEGEND_DEX[sh.speciesId] ?? 150;
                  const img = getFollowerImage(dex);
                  if (img) {
                    ctx.drawImage(img, sh.x * 16 - 4, sh.y * 16 - 10 + Math.sin(now / 320) * 1.5, 24, 24);
                  } else {
                    ctx.fillStyle = sh.auraColor;
                    ctx.fillRect(sh.x * 16 + 3, sh.y * 16 + 2, 10, 10);
                  }
                },
              });
            }

            // World Encounters (FNF Slá & Conto de Baixo directly on the overworld!)
            for (const enc of QUIME_WORLD_ENCOUNTERS) {
              drawables.push({
                sortY: enc.y,
                draw: () => {
                  // Subtle glowing ground ring
                  ctx.strokeStyle = enc.accentColor;
                  ctx.lineWidth = 1;
                  ctx.strokeRect(enc.x * 16 - 2, enc.y * 16 + 2, 20, 14);

                  const sp = getCharacterSprite(
                    enc.avatar,
                    enc.facing,
                    (Math.floor(now / 360) % 4) as 0 | 1 | 2 | 3,
                    true,
                    false
                  );
                  ctx.drawImage(sp, enc.x * QUIME_TILE_SIZE - 4, enc.y * QUIME_TILE_SIZE - 16);

                  const hop = Math.sin(now / 250 + enc.x) * 1.5;
                  ctx.fillStyle = 'rgba(15,23,42,0.9)';
                  ctx.fillRect(enc.x * 16 - 6, enc.y * 16 - 19 + hop, 28, 9);
                  ctx.fillStyle = enc.accentColor;
                  ctx.font = 'bold 6px monospace';
                  ctx.textAlign = 'center';
                  ctx.fillText(enc.kind === 'fnf' ? '♪ FNF' : '♥ ALMA', enc.x * 16 + 8, enc.y * 16 - 12 + hop);
                },
              });
            }

            // Player Followers (1 or up to 6)
            for (let i = 0; i < activeFollowers.length; i++) {
              const dex = activeFollowers[i];
              const vfItem = vfList[i];
              const dir = followerTargets[i].dir;
              const activeEmote =
                i === 0 && st.playerFollowerEmote && now < st.playerFollowerEmote.expiresAt
                  ? st.playerFollowerEmote.symbol
                  : null;
              drawables.push({
                sortY: vfItem.y - 0.05 - i * 0.01,
                draw: () =>
                  drawPokemonFollower(
                    ctx,
                    dex,
                    vfItem.x,
                    vfItem.y,
                    dir,
                    bobPhase,
                    activeEmote
                  ),
              });
            }

            // Player
            const isOverworldMoving = Math.abs(vp.x - st.playerX) > 0.03 || Math.abs(vp.y - st.playerY) > 0.03;
            const owWalkFrame = (isOverworldMoving
              ? Math.floor(now / (st.isRunning ? 75 : 115)) % 4
              : 0) as 0 | 1 | 2 | 3;
            const owIdleBreath = !isOverworldMoving && Math.floor(now / 650) % 2 === 1;

            drawables.push({
              sortY: vp.y,
              draw: () => {
                if (st.isRunning && isOverworldMoving) {
                  const dustPhase = (now % 260) / 260;
                  ctx.fillStyle = `rgba(241, 245, 249, ${(1 - dustPhase) * 0.6})`;
                  const dx = st.facing === 'left' ? 14 : st.facing === 'right' ? -4 : 5;
                  ctx.fillRect(
                    Math.round(vp.x * QUIME_TILE_SIZE + dx - dustPhase * 3),
                    Math.round(vp.y * QUIME_TILE_SIZE + 12 - dustPhase * 3),
                    3,
                    2
                  );
                }
                const sprite = getCharacterSprite(
                  st.avatar,
                  st.facing,
                  owWalkFrame,
                  isOverworldMoving,
                  blink,
                  st.isRunning,
                  owIdleBreath
                );
                ctx.drawImage(sprite, Math.round(vp.x * QUIME_TILE_SIZE - 4), Math.round(vp.y * QUIME_TILE_SIZE - 16));
                if (st.playerEmote && now < st.playerEmote.expiresAt) {
                  const hop = Math.sin(now / 150) * 1.5;
                  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                  ctx.fillRect(Math.round(vp.x * 16 + 2), Math.round(vp.y * 16 - 26 + hop), 12, 10);
                  ctx.fillStyle = '#FACC15';
                  ctx.font = 'bold 7px monospace';
                  ctx.textAlign = 'center';
                  ctx.fillText(st.playerEmote.symbol, Math.round(vp.x * 16 + 8), Math.round(vp.y * 16 - 18 + hop));
                }
              },
            });

            // OC NPCs + their Pokémon Followers
            for (const npc of st.npcs) {
              if (npc.followerDexNumber && npc.trail && npc.trail[0]) {
                const nf = npc.trail[0];
                drawables.push({
                  sortY: nf.y - 0.05,
                  draw: () =>
                    drawPokemonFollower(ctx, npc.followerDexNumber!, nf.x, nf.y, nf.dir, bobPhase + 1),
                });
              }
              drawables.push({
                sortY: npc.y,
                draw: () => {
                  const sp = getCharacterSprite(npc.avatar, npc.facing, npc.walkStep, true, blink, false, owIdleBreath);
                  ctx.drawImage(sp, Math.round(npc.x * QUIME_TILE_SIZE - 4), Math.round(npc.y * QUIME_TILE_SIZE - 16));
                },
              });
            }

            // Remote P2P Friends in Overworld
            for (const peer of st.remotePeers) {
              if (peer.scene !== 'overworld') continue;
              const vpPeer = visualPeersRef.current[peer.peerId] ?? { x: peer.x, y: peer.y };
              vpPeer.x += (peer.x - vpPeer.x) * 0.28;
              vpPeer.y += (peer.y - vpPeer.y) * 0.28;
              visualPeersRef.current[peer.peerId] = vpPeer;
              const peerMoving = peer.state !== 'idle' || Math.hypot(peer.x - vpPeer.x, peer.y - vpPeer.y) > 0.05;
              const peerWalk = (peerMoving ? Math.floor(now / 110) % 4 : 0) as 0 | 1 | 2 | 3;

              if (peer.followerDex) {
                const fx = peer.facing === 'left' ? vpPeer.x + 1 : peer.facing === 'right' ? vpPeer.x - 1 : vpPeer.x;
                const fy = peer.facing === 'up' ? vpPeer.y + 1 : peer.facing === 'down' ? vpPeer.y - 1 : vpPeer.y;
                drawables.push({
                  sortY: fy - 0.05,
                  draw: () => drawPokemonFollower(ctx, peer.followerDex!, fx, fy, peer.facing, bobPhase + 0.5),
                });
              }

              drawables.push({
                sortY: vpPeer.y,
                draw: () => {
                  const sp = getCharacterSprite(peer.avatar, peer.facing, peerWalk, peerMoving, blink, peer.state === 'run', owIdleBreath);
                  ctx.drawImage(sp, Math.round(vpPeer.x * QUIME_TILE_SIZE - 4), Math.round(vpPeer.y * QUIME_TILE_SIZE - 16));
                  ctx.font = 'bold 5px sans-serif';
                  ctx.textAlign = 'center';
                  ctx.fillStyle = 'rgba(15,23,42,0.85)';
                  const nw = ctx.measureText(peer.name).width + 6;
                  ctx.fillRect(Math.round(vpPeer.x * 16 + 8 - nw / 2), Math.round(vpPeer.y * 16 - 24), nw, 8);
                  ctx.fillStyle = '#38BDF8';
                  ctx.fillText(peer.name, Math.round(vpPeer.x * 16 + 8), Math.round(vpPeer.y * 16 - 18));
                  if (peer.bubbleText && (!peer.bubbleExpiresAt || now < peer.bubbleExpiresAt)) {
                    const msg = peer.bubbleText.slice(0, 32);
                    const bw = Math.min(110, ctx.measureText(msg).width + 8);
                    ctx.fillStyle = 'rgba(15,23,42,0.95)';
                    ctx.fillRect(Math.round(vpPeer.x * 16 + 8 - bw / 2), Math.round(vpPeer.y * 16 - 35), bw, 10);
                    ctx.strokeStyle = '#EC4899';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(Math.round(vpPeer.x * 16 + 8 - bw / 2), Math.round(vpPeer.y * 16 - 35), bw, 10);
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillText(msg, Math.round(vpPeer.x * 16 + 8), Math.round(vpPeer.y * 16 - 28));
                  }
                },
              });
            }

            drawables.sort((a, b) => a.sortY - b.sortY);
            for (const d of drawables) d.draw();

            // Streetlamp warm halos (tarde/noite) & ambient particles (leaves/butterflies/fireflies)
            if (st.dayPhase === 'tarde' || st.dayPhase === 'noite') {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              for (const prop of QUIME_PROPS) {
                if (prop.kind !== 'lamp' && prop.kind !== 'autumn_lantern') continue;
                if (prop.x < minTx - 3 || prop.x > maxTx + 3 || prop.y < minTy - 3 || prop.y > maxTy + 3) continue;
                const lx = prop.x * QUIME_TILE_SIZE + 8;
                const ly = prop.y * QUIME_TILE_SIZE + 2;
                const radius = st.dayPhase === 'noite' ? 32 : 20;
                const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, radius);
                grad.addColorStop(0, st.dayPhase === 'noite' ? 'rgba(253, 224, 71, 0.42)' : 'rgba(251, 191, 36, 0.22)');
                grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(lx, ly, radius, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.restore();
            }

            // Ambient particles in world space
            for (let pIdx = 0; pIdx < 16; pIdx++) {
              const seedX = ((pIdx * 173) % QUIME_MAP_WIDTH) * 16;
              const seedY = ((pIdx * 97) % QUIME_MAP_HEIGHT) * 16;
              const pxPos = seedX + Math.sin(now / 1200 + pIdx * 1.7) * 18 + (st.dayPhase !== 'noite' ? ((now / 60 + pIdx * 23) % 48) : 0);
              const pyPos = seedY + Math.cos(now / 1400 + pIdx * 2.3) * 12;
              if (pxPos < camLeft - 16 || pxPos > camLeft + visibleW + 16 || pyPos < camTop - 16 || pyPos > camTop + visibleH + 16) continue;
              if (st.dayPhase === 'noite') {
                // Glowing fireflies
                const alpha = 0.35 + Math.abs(Math.sin(now / 380 + pIdx)) * 0.65;
                ctx.fillStyle = `rgba(190, 242, 100, ${alpha})`;
                ctx.fillRect(Math.round(pxPos), Math.round(pyPos), 2, 2);
              } else if (pIdx % 3 === 0) {
                // Butterflies
                const wing = Math.floor(now / 140 + pIdx) % 2;
                ctx.fillStyle = pIdx % 2 === 0 ? '#F472B6' : '#FACC15';
                ctx.fillRect(Math.round(pxPos), Math.round(pyPos), 2 + wing, 2);
              } else {
                // Drifting leaves
                ctx.fillStyle = pIdx % 4 === 1 ? '#FB923C' : '#86EFAC';
                ctx.fillRect(Math.round(pxPos), Math.round(pyPos), 2, 1);
              }
            }

            // Speech bubbles
            for (const npc of st.npcs) {
              if (!npc.bubbleText) continue;
              const bx = Math.round(npc.x * QUIME_TILE_SIZE + 8);
              const by = Math.round(npc.y * QUIME_TILE_SIZE - 16);
              const text = npc.bubbleText.slice(0, 44);
              ctx.font = 'bold 6px sans-serif';
              const tw = Math.min(130, ctx.measureText(text).width + 10);
              ctx.fillStyle = 'rgba(15,23,42,0.92)';
              ctx.fillRect(bx - tw / 2, by - 10, tw, 12);
              ctx.strokeStyle = npc.bubbleIsAi ? '#EC4899' : '#64748B';
              ctx.lineWidth = 1;
              ctx.strokeRect(bx - tw / 2, by - 10, tw, 12);
              ctx.fillStyle = '#F8FAFC';
              ctx.textAlign = 'center';
              ctx.fillText(text, bx, by - 2);
            }
          }

          ctx.restore();

          // Day/night atmosphere overlay (only on overworld)
          if (!st.activeInterior) {
            if (st.dayPhase === 'tarde') {
              ctx.fillStyle = 'rgba(249, 115, 22, 0.12)';
              ctx.fillRect(0, 0, viewW, viewH);
            } else if (st.dayPhase === 'noite') {
              ctx.fillStyle = 'rgba(15, 23, 56, 0.34)';
              ctx.fillRect(0, 0, viewW, viewH);
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Minimap rendering (84x62 @ scale 2 = 168x124) with pulsing highlight beacon
  useEffect(() => {
    if (!showMinimap || activeInterior) return;
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = 2;
    canvas.width = QUIME_MAP_WIDTH * scale;
    canvas.height = QUIME_MAP_HEIGHT * scale;

    for (let y = 0; y < QUIME_MAP_HEIGHT; y++) {
      for (let x = 0; x < QUIME_MAP_WIDTH; x++) {
        const tile = QUIME_MAP_GRID[y][x];
        if (tile === 'water') ctx.fillStyle = '#0284C7';
        else if (tile === 'stone_path' || tile === 'plaza') ctx.fillStyle = '#CBD5E1';
        else if (tile === 'dirt_path' || tile === 'bridge') ctx.fillStyle = '#C69C6D';
        else if (tile === 'tall_grass') ctx.fillStyle = '#15803D';
        else if (tile === 'tall_grass_meadow') ctx.fillStyle = '#65A30D';
        else if (tile === 'tall_grass_coast') ctx.fillStyle = '#0D9488';
        else if (tile === 'tall_grass_ruins' || tile === 'ruin_stone') ctx.fillStyle = '#6D28D9';
        else if (tile === 'tall_grass_volcano' || tile === 'plateau_dirt') ctx.fillStyle = '#B91C1C';
        else if (tile.startsWith('tree') || tile === 'bush') ctx.fillStyle = '#14532D';
        else ctx.fillStyle = '#22C55E';
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }

    // 8 Buildings
    for (const b of QUIME_BUILDINGS) {
      ctx.fillStyle = b.accentColor;
      ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
    }
    // 3 Plaza services
    for (const s of QUIME_SERVICE_SPOTS) {
      ctx.fillStyle = s.accentColor;
      ctx.fillRect(s.bx * scale, s.by * scale, s.bw * scale, s.bh * scale);
    }
    // World Encounters (FNF pink, Conto de Baixo purple)
    for (const enc of QUIME_WORLD_ENCOUNTERS) {
      ctx.fillStyle = enc.kind === 'fnf' ? '#EC4899' : '#C084FC';
      ctx.fillRect(enc.x * scale - 1, enc.y * scale - 1, 4, 4);
    }
    // OCs
    for (const npc of npcs) {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(Math.round(npc.x) * scale, Math.round(npc.y) * scale, 3, 3);
    }
    // Remote P2P Friends on Minimap
    for (const peer of remotePeers) {
      ctx.fillStyle = '#EC4899';
      ctx.fillRect(Math.round(peer.x) * scale - 1, Math.round(peer.y) * scale - 1, 4, 4);
    }
    // Player
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(playerX * scale - 1, playerY * scale - 1, 4, 4);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(playerX * scale, playerY * scale, 2, 2);

    // Highlight beacon from Global Search
    if (resolvedHighlight) {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.strokeRect(
        resolvedHighlight.x * scale - 2,
        resolvedHighlight.y * scale - 2,
        resolvedHighlight.w * scale + 4,
        resolvedHighlight.h * scale + 4
      );
    }
  }, [showMinimap, activeInterior, npcs, remotePeers, playerX, playerY, resolvedHighlight]);

  return (
    <div
      ref={viewportRef}
      className="relative w-full h-full overflow-hidden select-none bg-slate-950"
    >
      <canvas
        ref={canvasRef}
        onClick={() => {
          if (onClickFollower && playerFollowerDex && playerTrail[0]) {
            const dx = playerX - playerTrail[0].x;
            const dy = playerY - playerTrail[0].y;
            const facingFollower =
              (facing === 'up' && dy > 0) ||
              (facing === 'down' && dy < 0) ||
              (facing === 'left' && dx > 0) ||
              (facing === 'right' && dx < 0);
            if (facingFollower && !interactionLabel) {
              onClickFollower();
              return;
            }
          }
          onInteract();
        }}
        className="w-full h-full block cursor-pointer"
        style={{ imageRendering: 'pixelated' }}
      />

      {/* Top-right Controls: Zoom + Minimap Toggle */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2 z-20">
        <div className="flex items-center gap-1 rounded-lg bg-slate-950/85 border border-white/15 p-1 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(2, Number((z - 0.5).toFixed(2))))}
            aria-label="Diminuir zoom"
            className="p-1 rounded hover:bg-white/10 text-slate-200"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="px-1.5 text-[10px] font-mono text-slate-300">{zoom.toFixed(1)}x</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4.5, Number((z + 0.5).toFixed(2))))}
            aria-label="Aumentar zoom"
            className="p-1 rounded hover:bg-white/10 text-slate-200"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          {!activeInterior && (
            <button
              type="button"
              onClick={() => setShowMinimap((v) => !v)}
              aria-label="Alternar minimapa"
              className={`p-1 rounded ${showMinimap ? 'bg-pink-500/30 text-pink-200' : 'hover:bg-white/10 text-slate-300'}`}
            >
              <MapIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Collapsible Minimap */}
        {showMinimap && !activeInterior && (
          <div className="rounded-xl bg-slate-950/90 border border-white/15 p-1.5 shadow-xl space-y-1">
            <canvas
              ref={minimapRef}
              className="block rounded-md border border-white/10"
              style={{ width: 168, height: 124, imageRendering: 'pixelated' }}
            />
            {resolvedHighlight && (
              <div className="flex items-center justify-between gap-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] text-amber-200 font-semibold max-w-[168px]">
                <span className="truncate">{resolvedHighlight.label}</span>
                {onClearHighlight && (
                  <button
                    type="button"
                    onClick={onClearHighlight}
                    aria-label="Limpar marcação"
                    className="hover:text-white shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Proximity Action Prompt */}
      {interactionLabel && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            onClick={onInteract}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-950/92 hover:bg-slate-900 border-2 border-pink-400/80 text-xs font-bold text-white shadow-2xl transition-transform active:scale-95"
          >
            <span className="px-1.5 py-0.5 rounded bg-pink-500 text-[10px] font-mono">E</span>
            <span>{interactionLabel}</span>
          </button>
        </div>
      )}

      {/* Touch D-Pad (Mobile < md) */}
      <div className="md:hidden absolute bottom-4 left-3 z-20 grid grid-cols-3 gap-1 w-28">
        <div />
        <button
          type="button"
          onClick={() => onMoveDir('up')}
          aria-label="Cima"
          className="h-9 rounded-lg bg-slate-900/85 border border-white/15 flex items-center justify-center text-white"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => onMoveDir('left')}
          aria-label="Esquerda"
          className="h-9 rounded-lg bg-slate-900/85 border border-white/15 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onInteract}
          aria-label="Interagir"
          className="h-9 rounded-lg bg-pink-600/90 border border-pink-300 flex items-center justify-center text-white"
        >
          <Hand className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onMoveDir('right')}
          aria-label="Direita"
          className="h-9 rounded-lg bg-slate-900/85 border border-white/15 flex items-center justify-center text-white"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => onMoveDir('down')}
          aria-label="Baixo"
          className="h-9 rounded-lg bg-slate-900/85 border border-white/15 flex items-center justify-center text-white"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <div />
      </div>
    </div>
  );
}
