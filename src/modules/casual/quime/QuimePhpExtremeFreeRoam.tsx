import { useCallback, useEffect, useRef, useState } from 'react';
import { BatteryCharging, Camera, DoorClosed, Flashlight, LogOut, RotateCcw, ShieldAlert } from 'lucide-react';
import type { QuimeAvatarConfig } from '../../../core/types/vault';
import { QUIME_INTERIORS, isInteriorTileWalkable } from './quimeInteriors';
import { QUIME_TILE_SIZE } from './quimeMapData';
import {
  drawInteriorTile,
  getAnimatronicSprite,
  getCharacterSprite,
  type AnimatronicId,
} from './quimePixelAtlas';
import { casualSfx } from '../../../shared/utils/casualAudio';

interface AnimatronicEntity {
  id: AnimatronicId;
  name: string;
  x: number;
  y: number;
  waypoints: Array<{ x: number; y: number }>;
  wpIdx: number;
  speed: number;
  activateHour: number;
  walkStep: 0 | 1;
  color: string;
}

interface QuimePhpExtremeFreeRoamProps {
  playerAvatar: QuimeAvatarConfig;
  nightsCleared: number;
  onShiftVictory: (nightNumber: number) => void;
  onExit: () => void;
}

const PIZZARIA = QUIME_INTERIORS.fnaf1;
const HOUR_DURATION_MS = 14_000; // 6 hours = 84 seconds of intense free-roam survival

function createInitialAnimatronics(nightNumber: number): AnimatronicEntity[] {
  const boost = Math.min(0.45, (nightNumber - 1) * 0.08);
  return [
    {
      id: 'bonnie_sql',
      name: 'Bonnie SQL',
      x: 13,
      y: 3,
      waypoints: [
        { x: 13, y: 8 },
        { x: 5, y: 12 },
        { x: 5, y: 18 },
        { x: 10, y: 18 },
        { x: 15, y: 18 },
      ],
      wpIdx: 0,
      speed: 1.55 + boost,
      activateHour: 0,
      walkStep: 0,
      color: '#A855F7',
    },
    {
      id: 'chica_css',
      name: 'Chica CSS',
      x: 20,
      y: 3,
      waypoints: [
        { x: 20, y: 8 },
        { x: 28, y: 12 },
        { x: 28, y: 18 },
        { x: 23, y: 18 },
        { x: 18, y: 18 },
      ],
      wpIdx: 0,
      speed: 1.45 + boost,
      activateHour: 1,
      walkStep: 0,
      color: '#FACC15',
    },
    {
      id: 'foxy_git',
      name: 'Foxy Git',
      x: 4,
      y: 6,
      waypoints: [
        { x: 9, y: 7 },
        { x: 5, y: 14 },
        { x: 5, y: 19 },
        { x: 10, y: 19 },
        { x: 14, y: 19 },
      ],
      wpIdx: 0,
      speed: 1.95 + boost,
      activateHour: 2,
      walkStep: 0,
      color: '#EF4444',
    },
    {
      id: 'freddy_php',
      name: 'Freddy PHP',
      x: 16,
      y: 3,
      waypoints: [
        { x: 16, y: 10 },
        { x: 28, y: 13 },
        { x: 28, y: 19 },
        { x: 23, y: 19 },
        { x: 17, y: 19 },
      ],
      wpIdx: 0,
      speed: 1.65 + boost,
      activateHour: 3,
      walkStep: 0,
      color: '#D97706',
    },
  ];
}

export function QuimePhpExtremeFreeRoam({
  playerAvatar,
  nightsCleared,
  onShiftVictory,
  onExit,
}: QuimePhpExtremeFreeRoamProps) {
  const nightNumber = Math.max(1, nightsCleared + 1);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [status, setStatus] = useState<'playing' | 'jumpscare' | 'gameover' | 'victory'>('playing');
  const [killerName, setKillerName] = useState<string>('');
  const [killerId, setKillerId] = useState<AnimatronicId>('freddy_php');
  const [hour, setHour] = useState<number>(0);
  const [power, setPower] = useState<number>(100);
  const [leftDoorClosed, setLeftDoorClosed] = useState<boolean>(false);
  const [rightDoorClosed, setRightDoorClosed] = useState<boolean>(false);
  const [hallLightsOn, setHallLightsOn] = useState<boolean>(false);
  const [camsOpen, setCamsOpen] = useState<boolean>(false);
  const [selectedCamIdx, setSelectedCamIdx] = useState<number>(0);

  // Live simulation refs
  const playerRef = useRef<{
    x: number;
    y: number;
    facing: 'up' | 'down' | 'left' | 'right';
    walkStep: 0 | 1;
    stepAccum: number;
  }>({ x: 16, y: 20, facing: 'up', walkStep: 0, stepAccum: 0 });

  const keysRef = useRef<Set<string>>(new Set());
  const animsRef = useRef<AnimatronicEntity[]>(createInitialAnimatronics(nightNumber));
  const doorsRef = useRef({ left: false, right: false });
  const lightsRef = useRef(false);
  const camsRef = useRef(false);
  const powerRef = useRef(100);
  const elapsedRef = useRef(0);
  const statusRef = useRef<'playing' | 'jumpscare' | 'gameover' | 'victory'>('playing');
  const jumpscareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    doorsRef.current = { left: leftDoorClosed, right: rightDoorClosed };
  }, [leftDoorClosed, rightDoorClosed]);

  useEffect(() => {
    lightsRef.current = hallLightsOn;
  }, [hallLightsOn]);

  useEffect(() => {
    camsRef.current = camsOpen;
  }, [camsOpen]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const resetShift = useCallback(() => {
    if (jumpscareTimerRef.current) {
      window.clearTimeout(jumpscareTimerRef.current);
      jumpscareTimerRef.current = null;
    }
    playerRef.current = { x: 16, y: 20, facing: 'up', walkStep: 0, stepAccum: 0 };
    animsRef.current = createInitialAnimatronics(nightNumber);
    doorsRef.current = { left: false, right: false };
    lightsRef.current = false;
    camsRef.current = false;
    powerRef.current = 100;
    elapsedRef.current = 0;
    statusRef.current = 'playing';
    setLeftDoorClosed(false);
    setRightDoorClosed(false);
    setHallLightsOn(false);
    setCamsOpen(false);
    setPower(100);
    setHour(0);
    setKillerName('');
    setStatus('playing');
  }, [nightNumber]);

  const isPlayerInOffice = () => {
    const p = playerRef.current;
    return p.x >= 12 && p.x <= 21 && p.y >= 16 && p.y <= 21;
  };

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (statusRef.current !== 'playing') return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
      } else if (k === 'q') {
        if (powerRef.current > 0) setLeftDoorClosed((v) => !v);
      } else if (k === 'e') {
        if (powerRef.current > 0) setRightDoorClosed((v) => !v);
      } else if (k === 'l') {
        if (powerRef.current > 0) setHallLightsOn((v) => !v);
      } else if (k === 'c') {
        if (powerRef.current > 0) setCamsOpen((v) => !v);
      } else if (k === 'escape') {
        if (camsRef.current) setCamsOpen(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => keysRef.current.clear();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      if (jumpscareTimerRef.current) {
        window.clearTimeout(jumpscareTimerRef.current);
      }
    };
  }, []);

  // Main 60fps simulation + pixel-art render loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudSyncAccum = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (statusRef.current === 'playing') {
        elapsedRef.current += dt * 1000;
        const curHour = Math.min(6, Math.floor(elapsedRef.current / HOUR_DURATION_MS));
        if (curHour >= 6) {
          statusRef.current = 'victory';
          setHour(6);
          setStatus('victory');
          casualSfx.victory();
          onShiftVictory(nightNumber);
        } else {
          // Power drain
          let drainPerSec = 0.35;
          if (doorsRef.current.left) drainPerSec += 0.95;
          if (doorsRef.current.right) drainPerSec += 0.95;
          if (lightsRef.current) drainPerSec += 0.55;
          if (camsRef.current) drainPerSec += 0.5;
          powerRef.current = Math.max(0, powerRef.current - drainPerSec * dt);
          if (powerRef.current <= 0 && (doorsRef.current.left || doorsRef.current.right || lightsRef.current || camsRef.current)) {
            doorsRef.current = { left: false, right: false };
            lightsRef.current = false;
            camsRef.current = false;
            setLeftDoorClosed(false);
            setRightDoorClosed(false);
            setHallLightsOn(false);
            setCamsOpen(false);
          }

          // Player movement (free-roam everywhere in the Pizzaria!)
          if (!camsRef.current) {
            const keys = keysRef.current;
            let dx = 0;
            let dy = 0;
            if (keys.has('w') || keys.has('arrowup')) dy -= 1;
            if (keys.has('s') || keys.has('arrowdown')) dy += 1;
            if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
            if (keys.has('d') || keys.has('arrowright')) dx += 1;

            const p = playerRef.current;
            if (dx !== 0 || dy !== 0) {
              const len = Math.hypot(dx, dy);
              const speed = 4.6;
              const nx = p.x + (dx / len) * speed * dt;
              const ny = p.y + (dy / len) * speed * dt;

              if (Math.abs(dx) >= Math.abs(dy)) {
                p.facing = dx > 0 ? 'right' : 'left';
              } else {
                p.facing = dy > 0 ? 'down' : 'up';
              }

              if (isInteriorTileWalkable(PIZZARIA, Math.round(nx), Math.round(p.y), doorsRef.current)) {
                p.x = nx;
              }
              if (isInteriorTileWalkable(PIZZARIA, Math.round(p.x), Math.round(ny), doorsRef.current)) {
                p.y = ny;
              }

              p.stepAccum += dt;
              if (p.stepAccum >= 0.16) {
                p.stepAccum = 0;
                p.walkStep = p.walkStep === 0 ? 1 : 0;
              }
            }
          }

          // Animatronics AI patrol + hunting
          const p = playerRef.current;
          for (const anim of animsRef.current) {
            if (curHour < anim.activateHour) continue;

            // Decide target: if close to player & door isn't blocking, hunt player directly!
            const distToPlayer = Math.hypot(p.x - anim.x, p.y - anim.y);
            const target =
              distToPlayer < 8.5
                ? { x: p.x, y: p.y }
                : anim.waypoints[anim.wpIdx] ?? { x: 16, y: 18 };

            const adx = target.x - anim.x;
            const ady = target.y - anim.y;
            const adist = Math.hypot(adx, ady);

            if (adist < 0.25) {
              anim.wpIdx = (anim.wpIdx + 1) % anim.waypoints.length;
            } else {
              const step = anim.speed * dt;
              const anx = anim.x + (adx / adist) * step;
              const any = anim.y + (ady / adist) * step;
              let moved = false;

              if (isInteriorTileWalkable(PIZZARIA, Math.round(anx), Math.round(anim.y), doorsRef.current)) {
                anim.x = anx;
                moved = true;
              }
              if (isInteriorTileWalkable(PIZZARIA, Math.round(anim.x), Math.round(any), doorsRef.current)) {
                anim.y = any;
                moved = true;
              }

              if (!moved) {
                // Blocked by a closed security door! Retreat back to earlier patrol waypoint
                anim.wpIdx = Math.max(0, anim.wpIdx - 2);
              } else if (Math.floor(now / 260) % 2 === 0) {
                anim.walkStep = 1;
              } else {
                anim.walkStep = 0;
              }
            }

            // Catch player check
            if (Math.hypot(p.x - anim.x, p.y - anim.y) < 0.72) {
              statusRef.current = 'jumpscare';
              setKillerName(anim.name);
              setKillerId(anim.id);
              setCamsOpen(false);
              setStatus('jumpscare');
              casualSfx.defeat();
              jumpscareTimerRef.current = window.setTimeout(() => {
                statusRef.current = 'gameover';
                setStatus('gameover');
              }, 1250);
              break;
            }
          }

          hudSyncAccum += dt;
          if (hudSyncAccum >= 0.2) {
            hudSyncAccum = 0;
            setHour(curHour);
            setPower(Math.ceil(powerRef.current));
          }
        }
      }

      // Render 2D pixel-art Pizzaria canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          const viewW = canvas.width;
          const viewH = canvas.height;
          const zoom = 3;
          const p = playerRef.current;

          // Camera centered on player (or selected CCTV room when cams are open!)
          const rooms = PIZZARIA.rooms ?? [];
          const activeCam = rooms[selectedCamIdx] ?? rooms[0];
          const focusX = camsRef.current && activeCam ? activeCam.x : p.x;
          const focusY = camsRef.current && activeCam ? activeCam.y : p.y;

          const worldW = PIZZARIA.width * QUIME_TILE_SIZE;
          const worldH = PIZZARIA.height * QUIME_TILE_SIZE;
          const halfViewW = viewW / (2 * zoom);
          const halfViewH = viewH / (2 * zoom);

          const camX = Math.max(0, Math.min(worldW - viewW / zoom, focusX * QUIME_TILE_SIZE - halfViewW));
          const camY = Math.max(0, Math.min(worldH - viewH / zoom, focusY * QUIME_TILE_SIZE - halfViewH));

          ctx.fillStyle = '#07050C';
          ctx.fillRect(0, 0, viewW, viewH);

          ctx.save();
          ctx.scale(zoom, zoom);
          ctx.translate(-Math.round(camX), -Math.round(camY));

          const animFrame = Math.floor(now / 360);
          for (let ty = 0; ty < PIZZARIA.height; ty++) {
            for (let tx = 0; tx < PIZZARIA.width; tx++) {
              drawInteriorTile(
                ctx,
                PIZZARIA.grid[ty][tx],
                tx * QUIME_TILE_SIZE,
                ty * QUIME_TILE_SIZE,
                PIZZARIA.wallColor,
                animFrame,
                doorsRef.current
              );
            }
          }

          // Y-sorted entities (player + animatronics)
          const drawables: Array<{ sortY: number; draw: () => void }> = [];

          drawables.push({
            sortY: p.y,
            draw: () => {
              const sprite = getCharacterSprite(playerAvatar, p.facing, p.walkStep, true, false);
              ctx.drawImage(sprite, Math.round(p.x * QUIME_TILE_SIZE), Math.round(p.y * QUIME_TILE_SIZE - 8));
            },
          });

          for (const anim of animsRef.current) {
            drawables.push({
              sortY: anim.y,
              draw: () => {
                const sprite = getAnimatronicSprite(anim.id, anim.walkStep, true);
                ctx.drawImage(
                  sprite,
                  Math.round(anim.x * QUIME_TILE_SIZE),
                  Math.round(anim.y * QUIME_TILE_SIZE - 8)
                );
              },
            });
          }

          drawables.sort((a, b) => a.sortY - b.sortY);
          for (const d of drawables) d.draw();

          ctx.restore();

          // Dynamic Darkness + Directional Flashlight / CCTV Green Tint
          if (camsRef.current) {
            ctx.fillStyle = 'rgba(8, 30, 18, 0.35)';
            ctx.fillRect(0, 0, viewW, viewH);
            // Scanlines
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            for (let sy = 0; sy < viewH; sy += 4) {
              ctx.fillRect(0, sy, viewW, 1);
            }
          } else {
            const pxScreen = (p.x * QUIME_TILE_SIZE + 8 - camX) * zoom;
            const pyScreen = (p.y * QUIME_TILE_SIZE + 8 - camY) * zoom;
            const flicker = Math.sin(now * 0.025) > 0.96 ? 0.08 : 0;
            const darkAlpha = powerRef.current <= 0 ? 0.94 : lightsRef.current ? 0.52 : 0.84 + flicker;

            const grad = ctx.createRadialGradient(
              pxScreen,
              pyScreen,
              28,
              pxScreen,
              pyScreen,
              lightsRef.current ? 260 : 175
            );
            grad.addColorStop(0, 'rgba(0, 0, 0, 0.05)');
            grad.addColorStop(0.5, `rgba(6, 4, 14, ${Math.max(0.2, darkAlpha - 0.32)})`);
            grad.addColorStop(1, `rgba(4, 3, 10, ${darkAlpha})`);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, viewW, viewH);

            // Directional flashlight cone
            if (powerRef.current > 0) {
              const dirAngles: Record<'up' | 'down' | 'left' | 'right', number> = {
                right: 0,
                down: Math.PI / 2,
                left: Math.PI,
                up: -Math.PI / 2,
              };
              const ang = dirAngles[p.facing];
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
              ctx.beginPath();
              ctx.moveTo(pxScreen, pyScreen);
              ctx.arc(pxScreen, pyScreen, 185, ang - 0.42, ang + 0.42);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [nightNumber, onShiftVictory, playerAvatar, selectedCamIdx]);

  const rooms = PIZZARIA.rooms ?? [];
  const inOffice = isPlayerInOffice();

  return (
    <div className="relative w-full h-full flex flex-col bg-[#07050C] text-slate-100 select-none overflow-hidden">
      {/* Top Night Shift HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-950/95 border-b border-purple-500/30 z-10">
        <div className="flex items-center gap-3">
          <span className="px-2 py-0.5 rounded bg-purple-600/30 border border-purple-400/50 text-xs font-mono font-bold text-purple-200">
            NOITE {nightNumber} · {String(hour).padStart(2, '0')}:00 AM
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold">
            <BatteryCharging className={`w-4 h-4 ${power <= 20 ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`} />
            <span className={power <= 20 ? 'text-rose-300' : 'text-emerald-300'}>
              Energia {power}%
            </span>
          </span>
          <span className="hidden sm:inline text-[11px] text-slate-400">
            WASD/Setas: Andar pela Pizzaria · Q/E: Portas · L: Luzes · C: Câmeras
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={power <= 0}
            onClick={() => setLeftDoorClosed((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
              leftDoorClosed
                ? 'bg-rose-600/35 border-rose-400 text-rose-100'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-purple-400'
            }`}
          >
            <DoorClosed className="w-3.5 h-3.5" />
            <span>Porta Esq (Q)</span>
          </button>

          <button
            type="button"
            disabled={power <= 0}
            onClick={() => setRightDoorClosed((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
              rightDoorClosed
                ? 'bg-rose-600/35 border-rose-400 text-rose-100'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-purple-400'
            }`}
          >
            <DoorClosed className="w-3.5 h-3.5" />
            <span>Porta Dir (E)</span>
          </button>

          <button
            type="button"
            disabled={power <= 0}
            onClick={() => setHallLightsOn((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
              hallLightsOn
                ? 'bg-amber-500/30 border-amber-400 text-amber-100'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-amber-400'
            }`}
          >
            <Flashlight className="w-3.5 h-3.5" />
            <span>Luzes (L)</span>
          </button>

          <button
            type="button"
            disabled={power <= 0}
            onClick={() => setCamsOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
              camsOpen
                ? 'bg-emerald-600/35 border-emerald-400 text-emerald-100'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-emerald-400'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Câmeras (C)</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Encerrar Turno</span>
          </button>
        </div>
      </div>

      {/* Main Free-Roam Pixel Canvas */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden">
        <canvas
          ref={canvasRef}
          width={864}
          height={540}
          className="w-full h-full object-contain"
          style={{ imageRendering: 'pixelated' }}
        />

        {/* Subtle status pill */}
        {status === 'playing' && !camsOpen && (
          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-slate-950/85 border border-purple-500/40 text-[11px] font-mono text-purple-200">
            {inOffice
              ? 'Sala de Segurança — Portas e Câmeras prontas'
              : 'Explorando a Pizzaria — Cuidado nos corredores escuros!'}
          </div>
        )}

        {/* CCTV Camera Selector Overlay */}
        {status === 'playing' && camsOpen && (
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950/90 border border-emerald-500/50 backdrop-blur-sm">
            <div className="flex flex-wrap gap-1.5">
              {rooms.map((room, idx) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setSelectedCamIdx(idx)}
                  className={`px-2 py-1 rounded text-[11px] font-mono font-bold border ${
                    selectedCamIdx === idx
                      ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-emerald-500/60'
                  }`}
                >
                  {room.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCamsOpen(false)}
              className="px-2.5 py-1 rounded text-[11px] font-mono font-bold bg-rose-600/30 border border-rose-400/60 text-rose-100"
            >
              Fechar Monitor (C)
            </button>
          </div>
        )}

        {/* Pixel-Art Jumpscare Overlay */}
        {status === 'jumpscare' && (
          <div className="absolute inset-0 bg-rose-950/90 flex flex-col items-center justify-center z-30 animate-pulse">
            <div className="text-4xl font-mono font-black tracking-widest text-rose-300 drop-shadow">
              {killerName.toUpperCase()}!
            </div>
            <div className="mt-3 text-xs font-mono text-rose-200">
              [{killerId}] TE ALCANÇOU NO ESCURO!
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {status === 'gameover' && (
          <div className="absolute inset-0 bg-slate-950/92 flex flex-col items-center justify-center gap-4 z-30 p-6 text-center">
            <ShieldAlert className="w-12 h-12 text-rose-500" />
            <h3 className="text-2xl font-mono font-black text-rose-400 tracking-wider">
              FIM DE TURNO — {killerName} TE PEGOU
            </h3>
            <p className="text-xs text-slate-300 max-w-md">
              Você chegou até {String(hour).padStart(2, '0')}:00 AM. Use a Sala de Segurança, vigie as câmeras e feche as portas antes que entrem!
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={resetShift}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Tentar Novamente</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold"
              >
                <LogOut className="w-4 h-4" />
                <span>Voltar à Pizzaria Segura</span>
              </button>
            </div>
          </div>
        )}

        {/* 6:00 AM Victory Overlay */}
        {status === 'victory' && (
          <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-4 z-30 p-6 text-center">
            <div className="text-4xl font-mono font-black text-amber-300 tracking-widest">
              06:00 AM!
            </div>
            <p className="text-sm text-emerald-300 font-semibold">
              Você sobreviveu à Noite {nightNumber} na Pizzaria PHP Extreme!
            </p>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              <LogOut className="w-4 h-4" />
              <span>Voltar à Pizzaria</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
