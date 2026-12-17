import { useEffect, useMemo, useRef, useState } from 'react';
import { useCustomization } from '../../../core/contexts/CustomizationProvider';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Hand } from 'lucide-react';
import type { QuimeAvatarConfig } from '../../../core/types/vault';
import {
  QUIME_BUILDINGS,
  QUIME_GROUND_ITEMS,
  QUIME_GRID,
  QUIME_MAP_HEIGHT,
  QUIME_MAP_WIDTH,
  QUIME_SERVICE_SPOTS,
  QUIME_TILE_SIZE,
  QUIME_TRAINERS,
  type QuimeTileKind,
} from './quimeMapData';
import { QuimeAvatarSvg } from './QuimeAvatarSvg';

export interface QuimeNpcRenderItem {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  facing: 'up' | 'down' | 'left' | 'right';
  walkStep: 0 | 1;
  avatar: Pick<
    QuimeAvatarConfig,
    'skinTone' | 'hairStyle' | 'hairColor' | 'shirtColor' | 'pantsColor' | 'accentColor'
  >;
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

function tileColor(tile: QuimeTileKind): string {
  switch (tile) {
    case 'grass':
      return '#1D4D32';
    case 'path':
      return '#8B7355';
    case 'plaza':
      return '#475569';
    case 'water':
      return '#1D4ED8';
    case 'tall_grass':
      return '#14532D';
    case 'tall_grass_coast':
      return '#0E7490';
    case 'tall_grass_volcano':
      return '#7F1D1D';
    case 'tree':
      return '#0F2E1D';
    case 'flower':
      return '#1D4D32';
    case 'heal_pad':
      return '#991B1B';
    case 'mart_pad':
      return '#1E40AF';
    case 'studio_pad':
      return '#831843';
    case 'door':
      return '#451A03';
    case 'wall':
      return '#334155';
    case 'roof':
      return '#475569';
    default:
      return '#1D4D32';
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
  const [viewportSize, setViewportSize] = useState({ w: 800, h: 520 });

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      setViewportSize({
        w: el.clientWidth || 800,
        h: el.clientHeight || 520,
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const custom = useCustomization();
  const movementScheme = custom?.settings.casual?.movementScheme || 'both';
  const quimeGraphicsQuality = custom?.settings.casual?.quimeGraphicsQuality || 'alto';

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

  const mapPixelW = QUIME_MAP_WIDTH * QUIME_TILE_SIZE;
  const mapPixelH = QUIME_MAP_HEIGHT * QUIME_TILE_SIZE;

  const camX = useMemo(() => {
    const target = playerX * QUIME_TILE_SIZE + QUIME_TILE_SIZE / 2 - viewportSize.w / 2;
    return Math.max(0, Math.min(Math.max(0, mapPixelW - viewportSize.w), target));
  }, [playerX, viewportSize.w, mapPixelW]);

  const camY = useMemo(() => {
    const target = playerY * QUIME_TILE_SIZE + QUIME_TILE_SIZE / 2 - viewportSize.h / 2;
    return Math.max(0, Math.min(Math.max(0, mapPixelH - viewportSize.h), target));
  }, [playerY, viewportSize.h, mapPixelH]);

  const ambientOverlay =
    quimeGraphicsQuality === 'performance'
      ? 'rgba(255, 255, 255, 0)'
      : dayPhase === 'noite'
        ? 'rgba(15, 23, 42, 0.34)'
        : dayPhase === 'tarde'
          ? 'rgba(234, 88, 12, 0.08)'
          : 'rgba(255, 255, 255, 0)';

  const collectedSet = useMemo(() => new Set(collectedPickups), [collectedPickups]);
  const defeatedSet = useMemo(() => new Set(defeatedTrainers), [defeatedTrainers]);

  return (
    <div
      ref={viewportRef}
      className="relative w-full h-full overflow-hidden bg-[#0A1F14] select-none"
    >
      {/* Camera World Layer */}
      <div
        className="relative will-change-transform transition-transform duration-150 ease-out"
        style={{
          width: mapPixelW,
          height: mapPixelH,
          transform: `translate3d(${-camX}px, ${-camY}px, 0)`,
        }}
      >
        {/* Static Pixel-Art Tilemap SVG */}
        <svg
          width={mapPixelW}
          height={mapPixelH}
          viewBox={`0 0 ${mapPixelW} ${mapPixelH}`}
          shapeRendering="crispEdges"
          className="block"
          aria-label="Mapa de Quimê"
        >
          {QUIME_GRID.map((row, y) =>
            row.map((tile, x) => {
              const px = x * QUIME_TILE_SIZE;
              const py = y * QUIME_TILE_SIZE;
              return (
                <g key={`${x}_${y}`}>
                  <rect
                    x={px}
                    y={py}
                    width={QUIME_TILE_SIZE}
                    height={QUIME_TILE_SIZE}
                    fill={tileColor(tile)}
                  />
                  {tile === 'grass' && (x + y) % 5 === 0 && (
                    <rect x={px + 10} y={py + 14} width={4} height={4} fill="#256340" />
                  )}
                  {tile === 'path' && (x + y) % 2 === 0 && (
                    <rect x={px + 6} y={py + 8} width={6} height={4} fill="#786246" />
                  )}
                  {tile === 'plaza' && (
                    <rect
                      x={px + 1}
                      y={py + 1}
                      width={QUIME_TILE_SIZE - 2}
                      height={QUIME_TILE_SIZE - 2}
                      fill="none"
                      stroke="#64748B"
                      strokeWidth="1"
                      opacity="0.35"
                    />
                  )}
                  {tile === 'water' && (
                    <>
                      <rect x={px + 4} y={py + 10} width={12} height={3} fill="#60A5FA" opacity="0.65" />
                      <rect x={px + 14} y={py + 22} width={10} height={3} fill="#93C5FD" opacity="0.55" />
                    </>
                  )}
                  {tile === 'tree' && (
                    <>
                      <rect x={px + 4} y={py + 4} width={24} height={20} fill="#166534" />
                      <rect x={px + 8} y={py + 8} width={16} height={12} fill="#22C55E" opacity="0.35" />
                      <rect x={px + 13} y={py + 24} width={6} height={8} fill="#78350F" />
                    </>
                  )}
                  {tile === 'flower' && (
                    <>
                      <rect x={px + 8} y={py + 8} width={5} height={5} fill="#F472B6" />
                      <rect x={px + 18} y={py + 18} width={5} height={5} fill="#FACC15" />
                    </>
                  )}
                  {(tile === 'tall_grass' ||
                    tile === 'tall_grass_coast' ||
                    tile === 'tall_grass_volcano') && (
                    <>
                      <rect
                        x={px + 4}
                        y={py + 8}
                        width={5}
                        height={16}
                        fill={
                          tile === 'tall_grass_volcano'
                            ? '#EF4444'
                            : tile === 'tall_grass_coast'
                              ? '#22D3EE'
                              : '#22C55E'
                        }
                        opacity="0.85"
                      />
                      <rect
                        x={px + 13}
                        y={py + 6}
                        width={5}
                        height={18}
                        fill={
                          tile === 'tall_grass_volcano'
                            ? '#F97316'
                            : tile === 'tall_grass_coast'
                              ? '#38BDF8'
                              : '#4ADE80'
                        }
                        opacity="0.9"
                      />
                      <rect
                        x={px + 22}
                        y={py + 10}
                        width={5}
                        height={14}
                        fill={
                          tile === 'tall_grass_volcano'
                            ? '#DC2626'
                            : tile === 'tall_grass_coast'
                              ? '#06B6D4'
                              : '#16A34A'
                        }
                        opacity="0.85"
                      />
                    </>
                  )}
                </g>
              );
            })
          )}

          {/* 14 Themed Game Buildings */}
          {QUIME_BUILDINGS.map((b) => {
            const bx = b.x * QUIME_TILE_SIZE;
            const by = b.y * QUIME_TILE_SIZE;
            const bw = b.w * QUIME_TILE_SIZE;
            const bh = b.h * QUIME_TILE_SIZE;
            const dx = b.doorX * QUIME_TILE_SIZE;
            const dy = b.doorY * QUIME_TILE_SIZE;

            return (
              <g key={b.id}>
                {/* Roof */}
                <rect x={bx} y={by} width={bw} height={QUIME_TILE_SIZE * 2} fill={b.roofColor} />
                <rect x={bx} y={by} width={bw} height={6} fill={b.accentColor} />
                {/* Wall */}
                <rect
                  x={bx}
                  y={by + QUIME_TILE_SIZE * 2}
                  width={bw}
                  height={bh - QUIME_TILE_SIZE * 2}
                  fill={b.wallColor}
                />
                {/* Windows */}
                <rect x={bx + 12} y={by + QUIME_TILE_SIZE * 2 + 12} width={18} height={18} fill="#BAE6FD" opacity="0.85" />
                <rect x={bx + bw - 30} y={by + QUIME_TILE_SIZE * 2 + 12} width={18} height={18} fill="#BAE6FD" opacity="0.85" />
                {/* Door */}
                <rect x={dx + 4} y={dy + 2} width={QUIME_TILE_SIZE - 8} height={QUIME_TILE_SIZE - 2} fill="#0F172A" />
                <rect x={dx + 6} y={dy + 4} width={QUIME_TILE_SIZE - 12} height={QUIME_TILE_SIZE - 6} fill={b.accentColor} opacity="0.75" />
                <rect x={dx + QUIME_TILE_SIZE - 12} y={dy + 16} width={3} height={3} fill="#FACC15" />
                {/* Building Sign */}
                <rect x={bx + 8} y={by + 16} width={bw - 16} height={24} rx={4} fill="rgba(15,23,42,0.88)" stroke={b.accentColor} strokeWidth="1.5" />
                <text
                  x={bx + bw / 2}
                  y={by + 32}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {b.shortLabel}
                </text>
              </g>
            );
          })}

          {/* Plaza Service Pads */}
          {QUIME_SERVICE_SPOTS.map((spot) => {
            const sx = spot.x * QUIME_TILE_SIZE;
            const sy = spot.y * QUIME_TILE_SIZE;
            return (
              <g key={spot.id}>
                <rect
                  x={sx + 2}
                  y={sy + 2}
                  width={QUIME_TILE_SIZE - 4}
                  height={QUIME_TILE_SIZE - 4}
                  rx={4}
                  fill={spot.accentColor}
                  opacity="0.3"
                  stroke={spot.accentColor}
                  strokeWidth="2"
                />
                <text
                  x={sx + QUIME_TILE_SIZE / 2}
                  y={sy - 6}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="10"
                  fontWeight="700"
                >
                  {spot.label}
                </text>
              </g>
            );
          })}

          {/* Ground Item Poké Balls */}
          {QUIME_GROUND_ITEMS.filter((it) => !collectedSet.has(it.id)).map((it) => {
            const ix = it.x * QUIME_TILE_SIZE + 16;
            const iy = it.y * QUIME_TILE_SIZE + 16;
            return (
              <g key={it.id}>
                <circle cx={ix} cy={iy} r={8} fill="#F8FAFC" stroke="#0F172A" strokeWidth="2" />
                <path d={`M ${ix - 8} ${iy} A 8 8 0 0 1 ${ix + 8} ${iy} Z`} fill="#EF4444" stroke="#0F172A" strokeWidth="1.5" />
                <circle cx={ix} cy={iy} r={2.5} fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.5" />
              </g>
            );
          })}
        </svg>

        {/* Trainers on Map */}
        {QUIME_TRAINERS.map((tr) => {
          const defeated = defeatedSet.has(tr.id);
          return (
            <div
              key={tr.id}
              className="absolute pointer-events-none flex flex-col items-center"
              style={{
                left: tr.x * QUIME_TILE_SIZE,
                top: tr.y * QUIME_TILE_SIZE - 6,
                width: QUIME_TILE_SIZE,
              }}
            >
              <span className="px-1 py-0.5 rounded bg-black/75 text-[9px] font-bold text-amber-300 whitespace-nowrap mb-0.5">
                {tr.name} {defeated ? '✓' : '!'}
              </span>
              <QuimeAvatarSvg
                avatar={{
                  skinTone: '#F4C29F',
                  hairStyle: 'spiky',
                  hairColor: tr.hairColor,
                  shirtColor: tr.shirtColor,
                  pantsColor: '#1E293B',
                  accentColor: '#FACC15',
                }}
                facing={tr.facing}
                size={30}
              />
            </div>
          );
        })}

        {/* Autonomous AI NPCs */}
        {npcs.map((npc) => (
          <div
            key={npc.id}
            className="absolute pointer-events-none flex flex-col items-center transition-all duration-200"
            style={{
              left: npc.x * QUIME_TILE_SIZE,
              top: npc.y * QUIME_TILE_SIZE - 6,
              width: QUIME_TILE_SIZE,
              zIndex: 15,
            }}
          >
            {npc.bubbleText && (
              <div
                className={`mb-1 px-2 py-1 rounded-xl text-[10px] leading-tight max-w-[170px] shadow-lg border whitespace-normal text-center ${
                  npc.bubbleIsAi
                    ? 'bg-[#1E1B4B]/95 border-[#EC4899]/70 text-white'
                    : 'bg-slate-900/95 border-slate-600 text-slate-100'
                }`}
              >
                {npc.bubbleText}
              </div>
            )}
            <span className="px-1 rounded bg-black/65 text-[9px] font-semibold text-sky-200 whitespace-nowrap">
              {npc.name}
            </span>
            <QuimeAvatarSvg
              avatar={npc.avatar}
              facing={npc.facing}
              walkStep={npc.walkStep}
              size={30}
            />
          </div>
        ))}

        {/* Player Avatar */}
        <div
          className="absolute pointer-events-none flex flex-col items-center transition-all duration-100"
          style={{
            left: playerX * QUIME_TILE_SIZE,
            top: playerY * QUIME_TILE_SIZE - 8,
            width: QUIME_TILE_SIZE,
            zIndex: 20,
          }}
        >
          <span className="px-1.5 rounded bg-[#EC4899] text-[9px] font-bold text-white whitespace-nowrap shadow">
            {avatar.trainerName || 'Viajante'}
          </span>
          <QuimeAvatarSvg avatar={avatar} facing={facing} walkStep={walkStep} size={32} />
        </div>

        {/* Day/Night Ambient Layer */}
        <div
          className="absolute inset-0 pointer-events-none transition-colors duration-700"
          style={{ backgroundColor: ambientOverlay, zIndex: 25 }}
        />
      </div>

      {/* Proximity Action Prompt */}
      {interactionLabel && (
        <div className="absolute bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={onInteract}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EC4899] text-white text-xs font-bold shadow-xl border border-white/25 hover:brightness-110 active:scale-95 transition cursor-pointer animate-bounce"
          >
            <Hand className="w-3.5 h-3.5" />
            <span>{interactionLabel} (E / Espaço)</span>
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
