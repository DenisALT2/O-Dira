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
} from 'lucide-react';
import { useCustomization } from '../../../core/contexts/CustomizationProvider';
import type { QuimeAvatarConfig } from '../../../core/types/vault';
import {
  QUIME_BUILDINGS,
  QUIME_GRID,
  QUIME_GROUND_ITEMS,
  QUIME_MAP_HEIGHT,
  QUIME_MAP_WIDTH,
  QUIME_PROPS,
  QUIME_SERVICE_SPOTS,
  QUIME_TILE_SIZE,
  QUIME_TRAINERS,
  type QuimeTileKind,
} from './quimeMapData';
import {
  getCharacterSprite,
  getQuimePixelAtlas,
  type AvatarAppearance,
  type QuimePixelAtlas,
} from './quimePixelAtlas';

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
}

export type QuimeDayPhase = 'manha' | 'tarde' | 'noite';

interface QuimeWorldRendererProps {
  playerX: number;
  playerY: number;
  facing: 'up' | 'down' | 'left' | 'right';
  walkStep: 0 | 1;
  avatar: QuimeAvatarConfig;
  npcs: QuimeNpcRenderItem[];
  collectedPickups: string[];
  defeatedTrainers: string[];
  dayPhase: QuimeDayPhase;
  interactionLabel: string | null;
  disabledInput?: boolean;
  onMoveDir: (dir: 'up' | 'down' | 'left' | 'right') => void;
  onInteract: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
}

function computeCardinalMask(
  x: number,
  y: number,
  matches: (t: QuimeTileKind | undefined) => boolean
): number {
  let mask = 0;
  if (matches(QUIME_GRID[y - 1]?.[x])) mask |= 1;
  if (matches(QUIME_GRID[y]?.[x + 1])) mask |= 2;
  if (matches(QUIME_GRID[y + 1]?.[x])) mask |= 4;
  if (matches(QUIME_GRID[y]?.[x - 1])) mask |= 8;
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
        (t) => t === 'dirt_path' || t === 'stone_path' || t === 'plaza' || t === 'stairs'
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
    case 'tall_grass':
      ctx.drawImage(atlas.tallGrass.bosque[(animFrame + (isRustled ? 1 : 0)) % 3], px, py);
      break;
    case 'tall_grass_coast':
      ctx.drawImage(atlas.tallGrass.coast[(animFrame + (isRustled ? 1 : 0)) % 3], px, py);
      break;
    case 'tall_grass_volcano':
      ctx.drawImage(atlas.tallGrass.volcano[(animFrame + (isRustled ? 1 : 0)) % 3], px, py);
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

export function QuimeWorldRenderer({
  playerX,
  playerY,
  facing,
  walkStep,
  avatar,
  npcs,
  collectedPickups,
  defeatedTrainers,
  dayPhase,
  interactionLabel,
  disabledInput = false,
  onMoveDir,
  onInteract,
}: QuimeWorldRendererProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  const [viewportSize, setViewportSize] = useState({ w: 800, h: 520 });
  const [zoom, setZoom] = useState(3.5);
  const [showMinimap, setShowMinimap] = useState(true);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);

  const custom = useCustomization();
  const movementScheme = custom?.settings.casual?.movementScheme || 'both';
  const quimeGraphicsQuality = custom?.settings.casual?.quimeGraphicsQuality || 'alto';

  const collectedSet = useMemo(() => new Set(collectedPickups), [collectedPickups]);
  const defeatedSet = useMemo(() => new Set(defeatedTrainers), [defeatedTrainers]);

  // Smooth visual player & camera state in refs for 60 FPS loop
  const visualPlayerRef = useRef({
    x: playerX,
    y: playerY,
    lastMoveAt: 0,
    facing,
    walkStep,
  });
  const cameraRef = useRef({
    x: playerX * QUIME_TILE_SIZE,
    y: playerY * QUIME_TILE_SIZE,
    initialized: false,
  });

  useEffect(() => {
    const vp = visualPlayerRef.current;
    if (vp.x !== playerX || vp.y !== playerY) {
      vp.lastMoveAt = performance.now();
    }
    vp.facing = facing;
    vp.walkStep = walkStep;
  }, [playerX, playerY, facing, walkStep]);

  // Keep latest props accessible inside rAF without restarting loop
  const stateRef = useRef({
    playerX,
    playerY,
    facing,
    walkStep,
    avatar,
    npcs,
    collectedSet,
    defeatedSet,
    dayPhase,
    zoom,
    quimeGraphicsQuality,
  });
  stateRef.current = {
    playerX,
    playerY,
    facing,
    walkStep,
    avatar,
    npcs,
    collectedSet,
    defeatedSet,
    dayPhase,
    zoom,
    quimeGraphicsQuality,
  };

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      setViewportSize({
        w: Math.max(320, el.clientWidth || 800),
        h: Math.max(240, el.clientHeight || 520),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keyboard listener (respects movementScheme: 'both' | 'wasd' | 'arrows')
  useEffect(() => {
    if (disabledInput) return;
    const allowWasd = movementScheme === 'both' || movementScheme === 'wasd';
    const allowArrows = movementScheme === 'both' || movementScheme === 'arrows';
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const key = e.key.toLowerCase();
      if ((allowWasd && key === 'w') || (allowArrows && e.key === 'ArrowUp')) {
        e.preventDefault();
        onMoveDir('up');
      } else if ((allowWasd && key === 's') || (allowArrows && e.key === 'ArrowDown')) {
        e.preventDefault();
        onMoveDir('down');
      } else if ((allowWasd && key === 'a') || (allowArrows && e.key === 'ArrowLeft')) {
        e.preventDefault();
        onMoveDir('left');
      } else if ((allowWasd && key === 'd') || (allowArrows && e.key === 'ArrowRight')) {
        e.preventDefault();
        onMoveDir('right');
      } else if (key === 'e' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onInteract();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabledInput, movementScheme, onMoveDir, onInteract]);

  // Ambient particles (petals/leaves by day, fireflies by night)
  const particlesRef = useRef<Particle[]>(
    Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 73) % (QUIME_MAP_WIDTH * QUIME_TILE_SIZE)),
      y: ((i * 41) % (QUIME_MAP_HEIGHT * QUIME_TILE_SIZE)),
      vx: 4 + (i % 5) * 1.5,
      vy: 3 + (i % 3) * 1.2,
      phase: i * 0.7,
      size: i % 3 === 0 ? 2 : 1,
    }))
  );

  // Main 60 FPS Crisp Pixel-Art Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const atlas = getQuimePixelAtlas();
    let rafId = 0;
    let lastTs = performance.now();

    const renderFrame = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const s = stateRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(viewportSize.w * dpr);
      const targetH = Math.round(viewportSize.h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;

      // Smooth player walk interpolation
      const vp = visualPlayerRef.current;
      const lerpAlpha = Math.min(1, dtSec * 16);
      vp.x += (s.playerX - vp.x) * lerpAlpha;
      vp.y += (s.playerY - vp.y) * lerpAlpha;
      if (Math.abs(s.playerX - vp.x) < 0.01) vp.x = s.playerX;
      if (Math.abs(s.playerY - vp.y) < 0.01) vp.y = s.playerY;
      const isMoving = now - vp.lastMoveAt < 180;

      // Camera target centered on player, clamped to map bounds
      const mapPxW = QUIME_MAP_WIDTH * QUIME_TILE_SIZE;
      const mapPxH = QUIME_MAP_HEIGHT * QUIME_TILE_SIZE;
      const viewWorldW = viewportSize.w / s.zoom;
      const viewWorldH = viewportSize.h / s.zoom;

      const targetCamX = Math.max(
        0,
        Math.min(
          Math.max(0, mapPxW - viewWorldW),
          vp.x * QUIME_TILE_SIZE + QUIME_TILE_SIZE / 2 - viewWorldW / 2
        )
      );
      const targetCamY = Math.max(
        0,
        Math.min(
          Math.max(0, mapPxH - viewWorldH),
          vp.y * QUIME_TILE_SIZE + QUIME_TILE_SIZE / 2 - viewWorldH / 2
        )
      );

      if (!cameraRef.current.initialized) {
        cameraRef.current.x = targetCamX;
        cameraRef.current.y = targetCamY;
        cameraRef.current.initialized = true;
      } else {
        const camLerp = Math.min(1, dtSec * 10);
        cameraRef.current.x += (targetCamX - cameraRef.current.x) * camLerp;
        cameraRef.current.y += (targetCamY - cameraRef.current.y) * camLerp;
      }

      const camX = Math.round(cameraRef.current.x * s.zoom) / s.zoom;
      const camY = Math.round(cameraRef.current.y * s.zoom) / s.zoom;

      ctx.save();
      ctx.scale(dpr * s.zoom, dpr * s.zoom);
      ctx.fillStyle = '#142419';
      ctx.fillRect(0, 0, viewWorldW + 2, viewWorldH + 2);
      ctx.translate(-camX, -camY);

      const minTx = Math.max(0, Math.floor(camX / QUIME_TILE_SIZE) - 1);
      const maxTx = Math.min(QUIME_MAP_WIDTH - 1, Math.ceil((camX + viewWorldW) / QUIME_TILE_SIZE) + 1);
      const minTy = Math.max(0, Math.floor(camY / QUIME_TILE_SIZE) - 1);
      const maxTy = Math.min(QUIME_MAP_HEIGHT - 1, Math.ceil((camY + viewWorldH) / QUIME_TILE_SIZE) + 2);

      const animFrame = Math.floor(now / 360) % 3;
      const blink = Math.floor(now / 150) % 24 === 0;

      // LAYER 1: Autotiled Ground + Water + Tall Grass
      const treeSpots: Array<{ x: number; y: number; kind: 'tree_oak' | 'tree_pine' | 'tree_cherry' | 'tree_autumn' | 'tree_palm' | 'bush' }> = [];
      for (let y = minTy; y <= maxTy; y++) {
        for (let x = minTx; x <= maxTx; x++) {
          const tile = QUIME_GRID[y][x];
          const isRustled = Math.round(vp.x) === x && Math.round(vp.y) === y;
          drawGroundTile(ctx, atlas, tile, x, y, animFrame, isRustled);
          if (
            tile === 'tree_oak' ||
            tile === 'tree_pine' ||
            tile === 'tree_cherry' ||
            tile === 'tree_autumn' ||
            tile === 'tree_palm' ||
            tile === 'bush'
          ) {
            treeSpots.push({ x, y, kind: tile });
          }
        }
      }

      // LAYER 2: Y-Sorted Entities (buildings lower, tree trunks, props, items, trainers, NPCs, player)
      interface DrawItem {
        baseY: number;
        draw: () => void;
      }
      const yList: DrawItem[] = [];

      // Service buildings + 12 Game buildings (lower walls)
      for (const sSpot of QUIME_SERVICE_SPOTS) {
        const bSprite = atlas.buildings[sSpot.id];
        if (!bSprite) continue;
        const bx = sSpot.bx * QUIME_TILE_SIZE;
        const by = sSpot.by * QUIME_TILE_SIZE;
        yList.push({
          baseY: by + bSprite.hPx,
          draw: () => ctx.drawImage(bSprite.lower, bx, by),
        });
      }
      for (const b of QUIME_BUILDINGS) {
        const bSprite = atlas.buildings[b.id];
        if (!bSprite) continue;
        const bx = b.x * QUIME_TILE_SIZE;
        const by = b.y * QUIME_TILE_SIZE;
        yList.push({
          baseY: by + bSprite.hPx,
          draw: () => ctx.drawImage(bSprite.lower, bx, by),
        });
      }

      // Tree trunks
      for (const t of treeSpots) {
        const ts = atlas.trees[t.kind];
        const px = t.x * QUIME_TILE_SIZE;
        const py = t.y * QUIME_TILE_SIZE;
        yList.push({
          baseY: py + QUIME_TILE_SIZE,
          draw: () => ctx.drawImage(ts.trunk, px, py),
        });
      }

      // Props
      for (const prop of QUIME_PROPS) {
        const px = prop.x * QUIME_TILE_SIZE;
        const py = prop.y * QUIME_TILE_SIZE;
        if (prop.kind === 'fountain') {
          yList.push({
            baseY: py + 32,
            draw: () => ctx.drawImage(atlas.fountain[animFrame], px, py),
          });
        } else if (prop.kind === 'lamp') {
          yList.push({
            baseY: py + 16,
            draw: () => ctx.drawImage(atlas.props.lamp, px, py - 8),
          });
        } else {
          const sprite = atlas.props[prop.kind];
          yList.push({
            baseY: prop.kind === 'lily_pad' ? py + 2 : py + 15,
            draw: () => ctx.drawImage(sprite, px, py),
          });
        }
      }

      // Ground Poké Ball pickups
      for (const it of QUIME_GROUND_ITEMS) {
        if (s.collectedSet.has(it.id)) continue;
        const px = it.x * QUIME_TILE_SIZE;
        const py = it.y * QUIME_TILE_SIZE;
        yList.push({
          baseY: py + 14,
          draw: () => ctx.drawImage(atlas.props.pokeball, px, py),
        });
      }

      // Trainers
      for (const tr of QUIME_TRAINERS) {
        const px = tr.x * QUIME_TILE_SIZE;
        const py = tr.y * QUIME_TILE_SIZE - 8;
        const defeated = s.defeatedSet.has(tr.id);
        const sprite = getCharacterSprite(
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
          blink
        );
        yList.push({
          baseY: tr.y * QUIME_TILE_SIZE + 16,
          draw: () => {
            ctx.drawImage(sprite, px, py);
            if (!defeated) {
              // Subtle floating challenge indicator above undefeated gym leader
              const bounce = Math.round(Math.sin(now / 260) * 1);
              ctx.fillStyle = '#FACC15';
              ctx.fillRect(px + 7, py - 5 + bounce, 2, 3);
              ctx.fillRect(px + 7, py - 1 + bounce, 2, 1);
            }
          },
        });
      }

      // NPCs
      for (const npc of s.npcs) {
        const px = npc.x * QUIME_TILE_SIZE;
        const py = npc.y * QUIME_TILE_SIZE - 8;
        const sprite = getCharacterSprite(npc.avatar, npc.facing, npc.walkStep, true, blink);
        yList.push({
          baseY: npc.y * QUIME_TILE_SIZE + 16,
          draw: () => ctx.drawImage(sprite, px, py),
        });
      }

      // Player
      {
        const px = vp.x * QUIME_TILE_SIZE;
        const py = vp.y * QUIME_TILE_SIZE - 8;
        const sprite = getCharacterSprite(s.avatar, vp.facing, vp.walkStep, isMoving, blink);
        yList.push({
          baseY: vp.y * QUIME_TILE_SIZE + 16,
          draw: () => ctx.drawImage(sprite, px, py),
        });
      }

      yList.sort((a, b) => a.baseY - b.baseY);
      for (const item of yList) {
        item.draw();
      }

      // LAYER 3: Upper Building Roofs + Animated Accents + Tree Canopies (true 2.5D walk-behind)
      for (const sSpot of QUIME_SERVICE_SPOTS) {
        const bSprite = atlas.buildings[sSpot.id];
        if (!bSprite) continue;
        ctx.drawImage(bSprite.upper, sSpot.bx * QUIME_TILE_SIZE, sSpot.by * QUIME_TILE_SIZE);
      }
      for (const b of QUIME_BUILDINGS) {
        const bSprite = atlas.buildings[b.id];
        if (!bSprite) continue;
        const bx = b.x * QUIME_TILE_SIZE;
        const by = b.y * QUIME_TILE_SIZE;
        ctx.drawImage(bSprite.upper, bx, by);

        // Animated facade accents (FNF equalizer, PHP Extreme neon pulse, Arkanyamon torches)
        if (b.id === 'fnf') {
          const eq = [3, 5, 2, 6];
          for (let i = 0; i < eq.length; i++) {
            const h = 2 + ((eq[i] + animFrame * 2) % 6);
            ctx.fillStyle = i % 2 === 0 ? '#F472B6' : '#22D3EE';
            ctx.fillRect(bx + 28 + i * 4, by + 22 - h, 2, h);
          }
        } else if (b.id === 'fnaf1' && animFrame === 1) {
          ctx.fillStyle = '#E879F9';
          ctx.fillRect(bx + 32, by + 12, 16, 1);
        } else if (b.id === 'arkanyamon') {
          ctx.fillStyle = animFrame === 1 ? '#FDE047' : '#FB923C';
          ctx.fillRect(bx + 9, by + 35, 2, 2);
          ctx.fillRect(bx + b.w * 16 - 11, by + 35, 2, 2);
        }
      }
      for (const t of treeSpots) {
        const ts = atlas.trees[t.kind];
        ctx.drawImage(
          ts.canopy,
          t.x * QUIME_TILE_SIZE + ts.canopyOffsetX,
          t.y * QUIME_TILE_SIZE + ts.canopyOffsetY
        );
      }

      // LAYER 4: NPC Autonomous Banter Speech Bubbles (only when actively speaking)
      for (const npc of s.npcs) {
        if (!npc.bubbleText) continue;
        const cx = npc.x * QUIME_TILE_SIZE + 8;
        const cy = npc.y * QUIME_TILE_SIZE - 14;
        ctx.font = 'bold 5px sans-serif';
        const text = npc.bubbleText.length > 48 ? `${npc.bubbleText.slice(0, 45)}...` : npc.bubbleText;
        const tw = Math.min(92, ctx.measureText(text).width + 8);
        const rx = Math.round(cx - tw / 2);
        const ry = Math.round(cy - 10);
        ctx.fillStyle = npc.bubbleIsAi ? 'rgba(30, 27, 75, 0.92)' : 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(rx, ry, tw, 11);
        ctx.strokeStyle = npc.bubbleIsAi ? '#EC4899' : '#64748B';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(rx, ry, tw, 11);
        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.fillText(text, cx, ry + 7.5, tw - 4);
      }

      // LAYER 5: Day / Dusk / Night Atmosphere + Warm Night Lights + Particles
      if (s.quimeGraphicsQuality !== 'performance') {
        if (s.dayPhase === 'tarde') {
          ctx.fillStyle = 'rgba(234, 88, 12, 0.14)';
          ctx.fillRect(camX, camY, viewWorldW + 2, viewWorldH + 2);
        } else if (s.dayPhase === 'noite') {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
          ctx.fillRect(camX, camY, viewWorldW + 2, viewWorldH + 2);

          // Warm glow from windows, street lamps, and autumn lanterns
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const sSpot of QUIME_SERVICE_SPOTS) {
            const bSprite = atlas.buildings[sSpot.id];
            if (bSprite) {
              ctx.globalAlpha = 0.55;
              ctx.drawImage(bSprite.nightGlow, sSpot.bx * QUIME_TILE_SIZE, sSpot.by * QUIME_TILE_SIZE);
            }
          }
          for (const b of QUIME_BUILDINGS) {
            const bSprite = atlas.buildings[b.id];
            if (bSprite) {
              ctx.globalAlpha = 0.55;
              ctx.drawImage(bSprite.nightGlow, b.x * QUIME_TILE_SIZE, b.y * QUIME_TILE_SIZE);
            }
          }
          ctx.globalAlpha = 1;
          for (const prop of QUIME_PROPS) {
            if (!prop.lightRadius) continue;
            const lx = prop.x * QUIME_TILE_SIZE + 8;
            const ly = prop.y * QUIME_TILE_SIZE + 4;
            const rad = prop.lightRadius * QUIME_TILE_SIZE;
            const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, rad);
            grad.addColorStop(0, 'rgba(253, 224, 71, 0.36)');
            grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(lx - rad, ly - rad, rad * 2, rad * 2);
          }
          ctx.restore();
        }

        // Drifting petals / fireflies
        for (const p of particlesRef.current) {
          p.x = (p.x + p.vx * dtSec) % mapPxW;
          p.y = (p.y + p.vy * dtSec) % mapPxH;
          if (p.x < camX - 8 || p.x > camX + viewWorldW + 8 || p.y < camY - 8 || p.y > camY + viewWorldH + 8) {
            continue;
          }
          if (s.dayPhase === 'noite') {
            const pulse = 0.4 + 0.6 * Math.abs(Math.sin(now / 500 + p.phase));
            ctx.fillStyle = `rgba(253, 224, 71, ${pulse.toFixed(2)})`;
          } else {
            ctx.fillStyle = s.dayPhase === 'tarde' ? 'rgba(251, 146, 60, 0.65)' : 'rgba(251, 207, 232, 0.72)';
          }
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [viewportSize]);

  // Minimap rendering
  useEffect(() => {
    if (!showMinimap) return;
    const mc = minimapRef.current;
    if (!mc) return;
    const ctx = mc.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const scale = 2;
    mc.width = QUIME_MAP_WIDTH * scale;
    mc.height = QUIME_MAP_HEIGHT * scale;

    for (let y = 0; y < QUIME_MAP_HEIGHT; y++) {
      for (let x = 0; x < QUIME_MAP_WIDTH; x++) {
        const t = QUIME_GRID[y][x];
        ctx.fillStyle =
          t === 'water'
            ? '#3B82F6'
            : t === 'plaza'
              ? '#94A3B8'
              : t === 'stone_path' || t === 'dirt_path' || t === 'bridge' || t === 'stairs'
                ? '#D6B183'
                : t === 'tall_grass'
                  ? '#16A34A'
                  : t === 'tall_grass_coast'
                    ? '#06B6D4'
                    : t === 'tall_grass_volcano'
                      ? '#EF4444'
                      : t === 'plateau_dirt'
                        ? '#B4654A'
                        : t.startsWith('tree_') || t === 'bush'
                          ? '#1E4620'
                          : '#4E9A51';
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }

    // Buildings
    for (const b of QUIME_BUILDINGS) {
      ctx.fillStyle = b.accentColor;
      ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
    }
    for (const sSpot of QUIME_SERVICE_SPOTS) {
      ctx.fillStyle = sSpot.accentColor;
      ctx.fillRect(sSpot.bx * scale, sSpot.by * scale, sSpot.bw * scale, sSpot.bh * scale);
    }

    // Player dot
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(playerX * scale - 1, playerY * scale - 1, 4, 4);
    ctx.fillStyle = '#EC4899';
    ctx.fillRect(playerX * scale, playerY * scale, 2, 2);
  }, [showMinimap, playerX, playerY]);

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const wx = cameraRef.current.x + sx / zoom;
    const wy = cameraRef.current.y + sy / zoom;
    const tx = Math.floor(wx / QUIME_TILE_SIZE);
    const ty = Math.floor(wy / QUIME_TILE_SIZE);

    const b = QUIME_BUILDINGS.find(
      (item) => tx >= item.x && tx < item.x + item.w && ty >= item.y && ty < item.y + item.h
    );
    if (b) {
      setHoverLabel(`${b.name} (${b.badgeText})`);
      return;
    }
    const svc = QUIME_SERVICE_SPOTS.find(
      (item) => tx >= item.bx && tx < item.bx + item.bw && ty >= item.by && ty < item.by + item.bh
    );
    if (svc) {
      setHoverLabel(svc.label);
      return;
    }
    const npc = npcs.find((n) => Math.hypot(n.x - tx, n.y - ty) < 1.2);
    if (npc) {
      setHoverLabel(`${npc.name} · ${npc.role}`);
      return;
    }
    setHoverLabel(null);
  };

  return (
    <div
      ref={viewportRef}
      className="relative w-full h-full overflow-hidden bg-[#142419] select-none"
    >
      <canvas
        ref={canvasRef}
        onMouseMove={handleCanvasMouseMove}
        onMouseLeave={() => setHoverLabel(null)}
        onClick={() => {
          if (interactionLabel) onInteract();
        }}
        className="block w-full h-full cursor-pointer"
        style={{ imageRendering: 'pixelated' }}
        aria-label="Mapa pixel art de Quimê"
      />

      {/* Subtle Hover Tooltip (only when hovering a building/NPC) */}
      {hoverLabel && (
        <div className="pointer-events-none absolute top-2.5 left-3 z-20 px-2.5 py-1 rounded-lg bg-slate-950/80 border border-white/15 text-[11px] font-medium text-slate-100 backdrop-blur-sm shadow">
          {hoverLabel}
        </div>
      )}

      {/* Collapsible Corner Minimap + Discrete Zoom Controls */}
      <div className="absolute top-2.5 right-2.5 z-20 flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1 bg-slate-950/80 backdrop-blur-sm border border-white/15 rounded-xl p-1 shadow-lg">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(2.5, Number((z - 0.5).toFixed(1))))}
            title="Diminuir zoom"
            aria-label="Diminuir zoom"
            className="p-1 rounded-lg text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="px-1 text-[10px] font-mono text-slate-300 tabular-nums">
            {zoom.toFixed(1)}x
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4.5, Number((z + 0.5).toFixed(1))))}
            title="Aumentar zoom"
            aria-label="Aumentar zoom"
            className="p-1 rounded-lg text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-3.5 bg-white/15 mx-0.5" />
          <button
            type="button"
            onClick={() => setShowMinimap((v) => !v)}
            title={showMinimap ? 'Recolher minimapa' : 'Mostrar minimapa'}
            aria-label="Alternar minimapa"
            className={`p-1 rounded-lg cursor-pointer ${
              showMinimap ? 'bg-[#EC4899]/80 text-white' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        {showMinimap && (
          <div className="rounded-xl overflow-hidden border border-white/20 bg-slate-950/85 p-1 shadow-xl">
            <canvas
              ref={minimapRef}
              className="block rounded-lg"
              style={{ width: 104, height: 80, imageRendering: 'pixelated' }}
              aria-label="Minimapa de Quimê"
            />
          </div>
        )}
      </div>

      {/* Clean Proximity Action Prompt */}
      {interactionLabel && (
        <div className="absolute bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={onInteract}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EC4899] text-white text-xs font-bold shadow-xl border border-white/25 hover:brightness-110 active:scale-95 transition cursor-pointer"
          >
            <Hand className="w-3.5 h-3.5" />
            <span>[E] {interactionLabel}</span>
          </button>
        </div>
      )}

      {/* Mobile / Touch On-Screen D-Pad */}
      <div className="md:hidden absolute bottom-3 left-3 z-30 grid grid-cols-3 gap-1 w-28 h-28 opacity-85">
        <div />
        <button
          type="button"
          aria-label="Mover para cima"
          onClick={() => onMoveDir('up')}
          className="rounded-lg bg-slate-900/85 border border-white/20 flex items-center justify-center text-white active:bg-[#EC4899]"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Mover para esquerda"
          onClick={() => onMoveDir('left')}
          className="rounded-lg bg-slate-900/85 border border-white/20 flex items-center justify-center text-white active:bg-[#EC4899]"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Interagir"
          onClick={onInteract}
          className="rounded-lg bg-[#EC4899] border border-white/30 flex items-center justify-center text-white text-[10px] font-bold"
        >
          OK
        </button>
        <button
          type="button"
          aria-label="Mover para direita"
          onClick={() => onMoveDir('right')}
          className="rounded-lg bg-slate-900/85 border border-white/20 flex items-center justify-center text-white active:bg-[#EC4899]"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Mover para baixo"
          onClick={() => onMoveDir('down')}
          className="rounded-lg bg-slate-900/85 border border-white/20 flex items-center justify-center text-white active:bg-[#EC4899]"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <div />
      </div>
    </div>
  );
}
