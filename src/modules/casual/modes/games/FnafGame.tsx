import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Battery,
  Building2,
  Camera,
  Dices,
  DoorClosed,
  Eye,
  Gamepad2,
  Lightbulb,
  Music,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  ALL_ANIMATRONIC_IDS,
  ANIMATRONIC_ROSTER,
  buildRoomsFromCustomPizzeria,
  calculatePizzeriaStats,
  computeAiTotal,
  computePowerUsageBars,
  computeUcnPointValue,
  createDefaultCustomPizzeria,
  createInitialFnafState,
  createZeroAiLevels,
  FNAF_NIGHT_PRESETS,
  FNAF_UCN_ROOMS,
  formatFnafHour,
  loadFnafProgression,
  normalizeAiLevels,
  PIZZERIA_THEMES,
  recordFnafNightCompletion,
  stepFnafShift,
  windMusicBox,
  type AnimatronicId,
  type CustomPizzeriaConfig,
  type FnafAiLevels,
  type FnafProgressionState,
  type FnafRoomId,
  type FnafRoomMeta,
  type FnafShiftState,
  type FnafSoundCue,
} from '../../../../shared/utils/fnafLogic';
import { FnafAnimatronicPortrait, FnafCameraFeedScene } from './FnafAnimatronicArt';
import { FnafPizzeriaBuilder } from './FnafPizzeriaBuilder';
import { AccessibleTooltip } from '../../../../shared/ui';

const CUSTOM_PIZZERIA_STORAGE_KEY = 'odira_fnaf_custom_pizzeria_v1';
const UCN_BEST_POINTS_STORAGE_KEY = 'odira_fnaf_ucn_best_points_v1';
const ATARI_LORE_FRAGMENTS = [
  'REGISTRO #1987: "As câmeras da cozinha nunca falharam... alguém desligou o vídeo de propósito."',
  'REGISTRO #1993: "A caixa de música não acalma a Marionete — ela lembra quem a construiu."',
  'REGISTRO #2026: "Cinco chaves douradas escondidas sob o palco principal. Nunca abra o alçapão às 3 AM."',
];

function AtariLoreMinigame({ onClose }: { onClose: () => void }) {
  const [player, setPlayer] = useState({ x: 1, y: 4 });
  const [shadow, setShadow] = useState({ x: 10, y: 4, dir: -1 });
  const [orbs, setOrbs] = useState<Array<{ x: number; y: number; collected: boolean }>>([
    { x: 4, y: 1, collected: false },
    { x: 8, y: 6, collected: false },
    { x: 11, y: 2, collected: false },
  ]);
  const [loreText, setLoreText] = useState<string | null>(null);
  const [caught, setCaught] = useState(false);

  const movePlayer = useCallback(
    (dx: number, dy: number) => {
      if (caught) return;
      setPlayer((prev) => {
        const nx = Math.max(0, Math.min(12, prev.x + dx));
        const ny = Math.max(0, Math.min(7, prev.y + dy));
        setOrbs((curOrbs) =>
          curOrbs.map((o, i) => {
            if (!o.collected && o.x === nx && o.y === ny) {
              setLoreText(ATARI_LORE_FRAGMENTS[i % ATARI_LORE_FRAGMENTS.length]);
              return { ...o, collected: true };
            }
            return o;
          })
        );
        return { x: nx, y: ny };
      });
    },
    [caught]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); movePlayer(0, -1); }
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); movePlayer(0, 1); }
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); movePlayer(-1, 0); }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); movePlayer(1, 0); }
      else if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [movePlayer, onClose]);

  useEffect(() => {
    if (caught) return;
    const t = window.setInterval(() => {
      setShadow((s) => {
        const nx = s.x + s.dir;
        const nextDir = nx <= 2 || nx >= 11 ? -s.dir : s.dir;
        return { x: Math.max(1, Math.min(11, nx)), y: s.y, dir: nextDir };
      });
    }, 420);
    return () => window.clearInterval(t);
  }, [caught]);

  useEffect(() => {
    if (player.x === shadow.x && player.y === shadow.y) {
      setCaught(true);
    }
  }, [player, shadow]);

  const collectedCount = orbs.filter((o) => o.collected).length;

  return (
    <div className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center p-4 font-mono">
      <div className="w-full max-w-lg rounded-xl border-2 border-purple-500/70 bg-[#05030A] p-4 shadow-2xl space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-black tracking-widest text-purple-300 uppercase">
            🕹️ MINIGAME 8-BITS · FRAGMENTOS ({collectedCount}/3)
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded border border-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="grid gap-0.5 bg-[#0A0714] p-2 border border-purple-900/60"
          style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))', imageRendering: 'pixelated' }}
        >
          {Array.from({ length: 8 * 13 }, (_, idx) => {
            const r = Math.floor(idx / 13);
            const c = idx % 13;
            const isPlayer = player.x === c && player.y === r;
            const isShadow = shadow.x === c && shadow.y === r;
            const hasOrb = orbs.some((o) => !o.collected && o.x === c && o.y === r);
            return (
              <div
                key={idx}
                className={`aspect-square flex items-center justify-center text-[10px] ${
                  isPlayer
                    ? 'bg-amber-400 text-black font-black'
                    : isShadow
                      ? 'bg-purple-600 text-white animate-pulse'
                      : hasOrb
                        ? 'bg-emerald-400/25 border border-emerald-400 text-emerald-300'
                        : (r + c) % 2 === 0
                          ? 'bg-[#120D24]'
                          : 'bg-[#0E0A1B]'
                }`}
              >
                {isPlayer ? 'P' : isShadow ? 'X' : hasOrb ? '◆' : ''}
              </div>
            );
          })}
        </div>

        {loreText && (
          <div className="p-2.5 rounded bg-purple-950/60 border border-purple-400/40 text-[11px] text-amber-200 leading-relaxed">
            {loreText}
          </div>
        )}

        {caught && (
          <div className="text-xs font-black text-rose-400 text-center">
            SINAL PERDIDO... A SOMBRA ALCANÇOU VOCÊ.
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => movePlayer(-1, 0)} className="px-2.5 py-1 bg-zinc-900 border border-zinc-700 text-xs text-zinc-200 cursor-pointer">◀</button>
            <button type="button" onClick={() => movePlayer(0, -1)} className="px-2.5 py-1 bg-zinc-900 border border-zinc-700 text-xs text-zinc-200 cursor-pointer">▲</button>
            <button type="button" onClick={() => movePlayer(0, 1)} className="px-2.5 py-1 bg-zinc-900 border border-zinc-700 text-xs text-zinc-200 cursor-pointer">▼</button>
            <button type="button" onClick={() => movePlayer(1, 0)} className="px-2.5 py-1 bg-zinc-900 border border-zinc-700 text-xs text-zinc-200 cursor-pointer">▶</button>
          </div>
          <span className="text-[10px] text-zinc-400">WASD / Setas · Colete ◆</span>
        </div>
      </div>
    </div>
  );
}

interface FnafGameProps {
  nightsCleared: number;
  bestCustomTotal: number;
  onShiftVictory: (nightNumber: number, aiTotal: number) => void;
  onExit?: () => void;
}

function loadSavedUcnBestPoints(fallbackTotal: number): number {
  const propPoints = Math.max(0, fallbackTotal * 100);
  try {
    const raw = localStorage.getItem(UCN_BEST_POINTS_STORAGE_KEY);
    if (!raw) return propPoints;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return propPoints;
    return Math.max(propPoints, Math.floor(parsed));
  } catch {
    return propPoints;
  }
}

function CctvStaticCanvas({ intense }: { intense: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 200;
    const H = 120;
    const imageData = ctx.createImageData(W, H);
    const data = imageData.data;
    let rafId = 0;
    let lastDraw = 0;

    const render = (now: number) => {
      if (now - lastDraw >= 55) {
        lastDraw = now;
        const alpha = intense ? 92 : 34;
        for (let i = 0; i < data.length; i += 4) {
          const grain = Math.random() > 0.5 ? 235 : 25;
          data[i] = grain;
          data[i + 1] = grain;
          data[i + 2] = grain;
          data[i + 3] = Math.random() < (intense ? 0.55 : 0.24) ? alpha : 0;
        }
        ctx.putImageData(imageData, 0, 0);

        // Occasional horizontal CRT glitch tear
        if (intense || Math.random() < 0.22) {
          const bandY = Math.floor(Math.random() * H);
          const bandH = 2 + Math.floor(Math.random() * (intense ? 12 : 4));
          ctx.fillStyle = intense ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.12)';
          ctx.fillRect(0, bandY, W, bandH);
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [intense]);

  return (
    <canvas
      ref={canvasRef}
      width={200}
      height={120}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-10 mix-blend-screen opacity-80"
    />
  );
}

function loadSavedPizzeria(): CustomPizzeriaConfig {
  try {
    const raw = localStorage.getItem(CUSTOM_PIZZERIA_STORAGE_KEY);
    if (!raw) return createDefaultCustomPizzeria();
    const parsed = JSON.parse(raw) as CustomPizzeriaConfig;
    if (!parsed || !Array.isArray(parsed.cells) || parsed.cells.length !== 24) {
      return createDefaultCustomPizzeria();
    }
    return parsed;
  } catch {
    return createDefaultCustomPizzeria();
  }
}

function playUiBlip(ctx: AudioContext, kind: 'cam' | 'door' | 'light', trackedNodes?: Set<AudioNode>) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  trackedNodes?.add(osc);
  trackedNodes?.add(gain);

  if (kind === 'door') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.start(now);
    osc.stop(now + 0.16);
  } else if (kind === 'light') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.08);
  } else {
    osc.type = 'square';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.05);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
    trackedNodes?.delete(osc);
    trackedNodes?.delete(gain);
  };
}

function playFnafSynthCue(ctx: AudioContext, cue: FnafSoundCue, trackedNodes?: Set<AudioNode>) {
  const now = ctx.currentTime;

  if (cue === 'music_box') {
    // Toreador March motif
    const notes = [349.23, 392.0, 440.0, 349.23, 440.0, 392.0, 329.63, 349.23];
    notes.forEach((freq, idx) => {
      const note = ctx.createOscillator();
      const noteGain = ctx.createGain();
      note.type = 'sine';
      note.frequency.setValueAtTime(freq, now + idx * 0.24);
      noteGain.gain.setValueAtTime(0.09, now + idx * 0.24);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.24 + 0.22);
      note.connect(noteGain);
      noteGain.connect(ctx.destination);
      trackedNodes?.add(note);
      trackedNodes?.add(noteGain);
      note.start(now + idx * 0.24);
      note.stop(now + idx * 0.24 + 0.22);
      note.onended = () => {
        note.disconnect();
        noteGain.disconnect();
        trackedNodes?.delete(note);
        trackedNodes?.delete(noteGain);
      };
    });
    return;
  }

  if (cue === 'chime_6am') {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const note = ctx.createOscillator();
      const noteGain = ctx.createGain();
      note.type = 'triangle';
      note.frequency.setValueAtTime(freq, now + idx * 0.22);
      noteGain.gain.setValueAtTime(0.14, now + idx * 0.22);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.55);
      note.connect(noteGain);
      noteGain.connect(ctx.destination);
      trackedNodes?.add(note);
      trackedNodes?.add(noteGain);
      note.start(now + idx * 0.22);
      note.stop(now + idx * 0.22 + 0.55);
      note.onended = () => {
        note.disconnect();
        noteGain.disconnect();
        trackedNodes?.delete(note);
        trackedNodes?.delete(noteGain);
      };
    });
    return;
  }

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  trackedNodes?.add(osc);
  trackedNodes?.add(gain);

  if ((cue === 'footstep_left' || cue === 'footstep_right') && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(cue === 'footstep_left' ? -0.75 : 0.75, now);
    osc.connect(gain);
    gain.connect(panner);
    panner.connect(ctx.destination);
    trackedNodes?.add(panner);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.start(now);
    osc.stop(now + 0.12);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      panner.disconnect();
      trackedNodes?.delete(osc);
      trackedNodes?.delete(gain);
      trackedNodes?.delete(panner);
    };
    return;
  }

  osc.connect(gain);
  gain.connect(ctx.destination);

  if (cue === 'jumpscare') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.58);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    osc.start(now);
    osc.stop(now + 0.62);
  } else if (cue === 'kitchen_pots') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(460, now);
    osc.frequency.setValueAtTime(620, now + 0.06);
    osc.frequency.setValueAtTime(340, now + 0.13);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.22);
  } else if (cue === 'door_bang' || cue === 'vent_thud') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (cue === 'freddy_laugh' || cue === 'nightmare_laugh' || cue === 'bb_laugh') {
    osc.type = cue === 'bb_laugh' ? 'sine' : 'triangle';
    const base = cue === 'bb_laugh' ? 540 : cue === 'nightmare_laugh' ? 95 : 145;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.setValueAtTime(base * 0.85, now + 0.11);
    osc.frequency.setValueAtTime(base * 0.72, now + 0.22);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.start(now);
    osc.stop(now + 0.35);
  } else {
    osc.type = cue === 'static_burst' || cue === 'golden_appear' ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(cue === 'golden_appear' ? 88 : 220, now);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
    trackedNodes?.delete(osc);
    trackedNodes?.delete(gain);
  };
}

export const FnafGame: React.FC<FnafGameProps> = ({
  nightsCleared,
  bestCustomTotal,
  onShiftVictory,
  onExit,
}) => {
  const [menuTab, setMenuTab] = useState<'ucn' | 'builder'>('ucn');
  const [mapMode, setMapMode] = useState<'classic' | 'custom'>('classic');
  const [customPizzeria, setCustomPizzeria] = useState<CustomPizzeriaConfig>(loadSavedPizzeria);
  const [ai, setAi] = useState<FnafAiLevels>(() => FNAF_NIGHT_PRESETS[0].ai);
  const [selectedNight, setSelectedNight] = useState<number>(1);
  const [secondsPerHour, setSecondsPerHour] = useState<number>(30);
  const [hoveredAnimatronic, setHoveredAnimatronic] = useState<AnimatronicId | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [shift, setShift] = useState<FnafShiftState | null>(null);
  const [camStaticBurst, setCamStaticBurst] = useState<number>(0);
  const [introNightLabel, setIntroNightLabel] = useState<string | null>(null);
  const [officePanPx, setOfficePanPx] = useState<number>(0);
  const [progression, setProgression] = useState<FnafProgressionState>(() =>
    loadFnafProgression(nightsCleared, bestCustomTotal)
  );
  const [bestUcnPoints, setBestUcnPoints] = useState<number>(() =>
    Math.max(loadSavedUcnBestPoints(bestCustomTotal), loadFnafProgression(nightsCleared, bestCustomTotal).bestCustomPoints)
  );
  const [newRecordAchieved, setNewRecordAchieved] = useState<boolean>(false);
  const [showAtariMinigame, setShowAtariMinigame] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioNodesRef = useRef<Set<AudioNode>>(new Set());
  const ambientHumRef = useRef<{ osc: OscillatorNode; gain: GainNode } | null>(null);
  const intervalIdsRef = useRef<Set<number>>(new Set());
  const timeoutIdsRef = useRef<Set<number>>(new Set());
  const rafIdsRef = useRef<Set<number>>(new Set());
  const keydownHandlerRef = useRef<((e: KeyboardEvent) => void) | null>(null);
  const victoryReportedRef = useRef<boolean>(false);

  const stopAmbientHum = useCallback(() => {
    const hum = ambientHumRef.current;
    if (!hum) return;
    try {
      hum.osc.stop();
    } catch {
      // already stopped
    }
    try {
      hum.osc.disconnect();
      hum.gain.disconnect();
    } catch {
      // already disconnected
    }
    audioNodesRef.current.delete(hum.osc);
    audioNodesRef.current.delete(hum.gain);
    ambientHumRef.current = null;
  }, []);

  const cleanupAllResources = useCallback(() => {
    intervalIdsRef.current.forEach((id) => window.clearInterval(id));
    intervalIdsRef.current.clear();

    timeoutIdsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutIdsRef.current.clear();

    rafIdsRef.current.forEach((id) => window.cancelAnimationFrame(id));
    rafIdsRef.current.clear();

    if (keydownHandlerRef.current) {
      window.removeEventListener('keydown', keydownHandlerRef.current);
      keydownHandlerRef.current = null;
    }

    stopAmbientHum();

    audioNodesRef.current.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
      } catch {
        // ignore already stopped
      }
      try {
        node.disconnect();
      } catch {
        // ignore already disconnected
      }
    });
    audioNodesRef.current.clear();

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, [stopAmbientHum]);

  const handleExit = useCallback(() => {
    cleanupAllResources();
    onExit?.();
  }, [cleanupAllResources, onExit]);

  useEffect(() => {
    setBestUcnPoints((prev) => Math.max(prev, bestCustomTotal * 100));
  }, [bestCustomTotal]);

  // Deterministic cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupAllResources();
    };
  }, [cleanupAllResources]);

  // Decay CCTV static burst after camera switch
  useEffect(() => {
    if (camStaticBurst <= 0) return;
    const t = window.setTimeout(() => {
      timeoutIdsRef.current.delete(t);
      setCamStaticBurst(0);
    }, 220);
    timeoutIdsRef.current.add(t);
    return () => {
      window.clearTimeout(t);
      timeoutIdsRef.current.delete(t);
    };
  }, [camStaticBurst]);

  const handleSavePizzeria = useCallback((next: CustomPizzeriaConfig) => {
    setCustomPizzeria(next);
    try {
      localStorage.setItem(CUSTOM_PIZZERIA_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }, []);

  const activeRooms: FnafRoomMeta[] = useMemo(() => {
    if (mapMode === 'custom') {
      return buildRoomsFromCustomPizzeria(customPizzeria);
    }
    return FNAF_UCN_ROOMS;
  }, [mapMode, customPizzeria]);

  const ucnPoints = useMemo(() => computeUcnPointValue(ai), [ai]);
  const activeCount = useMemo(
    () => ALL_ANIMATRONIC_IDS.filter((id) => ai[id] > 0).length,
    [ai]
  );

  const ensureAudio = useCallback(() => {
    if (!soundEnabled || typeof window === 'undefined') return null;
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, [soundEnabled]);

  const launchShift = useCallback(
    (forceMode?: 'classic' | 'custom', overrideNight?: number, overrideAi?: FnafAiLevels) => {
      const mode = forceMode ?? mapMode;
      if (forceMode) setMapMode(forceMode);
      const nightToLaunch = overrideNight ?? selectedNight;
      const candidateAi = overrideAi ?? ai;
      const stats = calculatePizzeriaStats(customPizzeria);
      const rooms = mode === 'custom' ? buildRoomsFromCustomPizzeria(customPizzeria) : FNAF_UCN_ROOMS;
      const nextAi =
        computeAiTotal(candidateAi) > 0
          ? candidateAi
          : normalizeAiLevels({ freddy: 4, bonnie: 5, chica: 4, foxy: 3, puppet: 4 });

      if (computeAiTotal(candidateAi) === 0) {
        setAi(nextAi);
      }

      victoryReportedRef.current = false;
      setNewRecordAchieved(false);
      setOfficePanPx(0);
      const initial = createInitialFnafState(nextAi, nightToLaunch, secondsPerHour, {
        pizzeriaName: mode === 'custom' ? customPizzeria.name : "Freddy Fazbear's UCN",
        pizzeriaTheme: mode === 'custom' ? customPizzeria.theme : 'classic_87',
        powerBonus: mode === 'custom' ? stats.powerBonus : 0,
      });
      initial.activeCam = rooms[0]?.id ?? 'CAM_1A';
      setShift(initial);

      const label = nightToLaunch <= 6 ? `Noite ${nightToLaunch}` : nightToLaunch === 7 ? 'Custom Night' : 'UCN 12/20';
      setIntroNightLabel(label);
      const introTimer = window.setTimeout(() => {
        timeoutIdsRef.current.delete(introTimer);
        setIntroNightLabel(null);
      }, 1600);
      timeoutIdsRef.current.add(introTimer);
    },
    [ai, customPizzeria, mapMode, secondsPerHour, selectedNight]
  );

  // Ambient office fan hum while shift is playing and audio is enabled
  useEffect(() => {
    if (!soundEnabled || shift?.phase !== 'playing') {
      stopAmbientHum();
      return;
    }
    const ctx = ensureAudio();
    if (!ctx || ambientHumRef.current) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(58, ctx.currentTime);
      gain.gain.setValueAtTime(0.022, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      audioNodesRef.current.add(osc);
      audioNodesRef.current.add(gain);
      ambientHumRef.current = { osc, gain };
    } catch {
      // ignore audio init restrictions
    }

    return () => {
      stopAmbientHum();
    };
  }, [soundEnabled, shift?.phase, ensureAudio, stopAmbientHum]);

  // Simulation loop while shift is active
  useEffect(() => {
    if (!shift || (shift.phase !== 'playing' && shift.phase !== 'power_outage')) return;

    const interval = window.setInterval(() => {
      setShift((prev) => {
        if (!prev || (prev.phase !== 'playing' && prev.phase !== 'power_outage')) return prev;
        const next = stepFnafShift(prev, 0.25);
        if (next.lastEvents.length > 0 && soundEnabled) {
          const ctx = ensureAudio();
          if (ctx) {
            next.lastEvents.forEach((cue) => playFnafSynthCue(ctx, cue, audioNodesRef.current));
          }
        }
        return next;
      });
    }, 250);
    intervalIdsRef.current.add(interval);

    return () => {
      window.clearInterval(interval);
      intervalIdsRef.current.delete(interval);
    };
  }, [shift?.phase, soundEnabled, ensureAudio]);

  // Report 6 AM Victory once & persist progression + UCN high score
  useEffect(() => {
    if (shift?.phase === 'victory' && !victoryReportedRef.current) {
      victoryReportedRef.current = true;
      onShiftVictory(shift.nightNumber, computeAiTotal(shift.ai));
      setProgression((prev) => recordFnafNightCompletion(prev, shift.nightNumber, shift.ucnPoints));
      if (shift.ucnPoints > bestUcnPoints) {
        setBestUcnPoints(shift.ucnPoints);
        setNewRecordAchieved(true);
        try {
          localStorage.setItem(UCN_BEST_POINTS_STORAGE_KEY, String(shift.ucnPoints));
        } catch {
          // ignore quota errors
        }
      }
    }
  }, [bestUcnPoints, shift, onShiftVictory]);

  // Keyboard shortcuts during live shift
  useEffect(() => {
    if (!shift || shift.phase !== 'playing') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();
      if (e.code === 'ArrowLeft') {
        setOfficePanPx((p) => Math.max(-28, p - 14));
      } else if (e.code === 'ArrowRight') {
        setOfficePanPx((p) => Math.min(28, p + 14));
      } else if (key === 'a') {
        if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'door', audioNodesRef.current); }
        setShift((s) =>
          s && s.phase === 'playing'
            ? { ...s, leftDoorClosed: !s.leftDoorClosed, usageBars: computePowerUsageBars({ ...s, leftDoorClosed: !s.leftDoorClosed }) }
            : s
        );
      } else if (key === 'd') {
        if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'door', audioNodesRef.current); }
        setShift((s) =>
          s && s.phase === 'playing'
            ? { ...s, rightDoorClosed: !s.rightDoorClosed, usageBars: computePowerUsageBars({ ...s, rightDoorClosed: !s.rightDoorClosed }) }
            : s
        );
      } else if (key === 'w') {
        if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'door', audioNodesRef.current); }
        setShift((s) =>
          s && s.phase === 'playing'
            ? { ...s, ventClosed: !s.ventClosed, usageBars: computePowerUsageBars({ ...s, ventClosed: !s.ventClosed }) }
            : s
        );
      } else if (key === 'f' || key === 'm') {
        setShift((s) =>
          s && s.phase === 'playing'
            ? { ...s, maskOn: !s.maskOn, monitorOpen: false }
            : s
        );
      } else if (key === 'q') {
        if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'light', audioNodesRef.current); }
        setShift((s) =>
          s && s.phase === 'playing' && s.lightsDisabledSec <= 0
            ? { ...s, leftLightOn: !s.leftLightOn, rightLightOn: false }
            : s
        );
      } else if (key === 'e') {
        if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'light', audioNodesRef.current); }
        setShift((s) =>
          s && s.phase === 'playing' && s.lightsDisabledSec <= 0
            ? { ...s, rightLightOn: !s.rightLightOn, leftLightOn: false }
            : s
        );
      } else if (key === ' ') {
        e.preventDefault();
        if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'cam', audioNodesRef.current); }
        setShift((s) =>
          s && s.phase === 'playing'
            ? { ...s, monitorOpen: !s.monitorOpen, maskOn: false, leftLightOn: false, rightLightOn: false }
            : s
        );
      }
    };

    keydownHandlerRef.current = onKeyDown;
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (keydownHandlerRef.current === onKeyDown) {
        keydownHandlerRef.current = null;
      }
    };
  }, [shift?.phase, soundEnabled, ensureAudio]);

  const adjustAi = (id: AnimatronicId, delta: number) => {
    setAi((prev) => ({
      ...prev,
      [id]: Math.max(0, Math.min(20, prev[id] + delta)),
    }));
  };

  const cycleAiQuick = (id: AnimatronicId) => {
    setAi((prev) => {
      const cur = prev[id];
      const nextVal = cur === 0 ? 10 : cur < 20 ? 20 : 0;
      return { ...prev, [id]: nextVal };
    });
  };

  const applyRandomAi = () => {
    const next = createZeroAiLevels();
    for (const id of ALL_ANIMATRONIC_IDS) {
      next[id] = Math.random() < 0.68 ? Math.floor(Math.random() * 16) + 3 : 0;
    }
    setAi(next);
    setSelectedNight(9);
  };

  // Compute which animatronics appear on a given camera room
  const getAnimatronicsInRoom = (s: FnafShiftState, room: FnafRoomMeta): AnimatronicId[] => {
    const list: AnimatronicId[] = [];
    if (s.ai.freddy > 0 && s.freddyLoc === room.id) list.push('freddy');
    if (s.ai.bonnie > 0 && s.bonnieLoc === room.id) list.push('bonnie');
    if (s.ai.chica > 0 && s.chicaLoc === room.id) list.push('chica');
    if (s.ai.baby > 0 && s.babyLoc === room.id) list.push('baby');
    if (s.ai.foxy > 0 && (room.id === 'CAM_1C' || room.tileType === 'pirate_cove') && s.foxyStage >= 1 && s.foxyStage <= 2) {
      list.push('foxy');
    }
    if (s.ai.puppet > 0 && room.hasMusicBox && s.musicBoxPercent < 45) {
      list.push('puppet');
    }
    if (room.isVent) {
      if (s.ai.springtrap > 0 && s.springtrapStage >= 1) list.push('springtrap');
      if (s.ai.mangle > 0 && s.mangleStage >= 1) list.push('mangle');
      if (s.ai.balloon_boy > 0 && s.balloonBoyStage >= 1) list.push('balloon_boy');
    }
    return list;
  };

  // ======================== MENU & BUILDER VIEW ========================
  if (!shift) {
    const hoveredMeta = hoveredAnimatronic
      ? ANIMATRONIC_ROSTER.find((a) => a.id === hoveredAnimatronic)
      : null;

    return (
      <div className="w-full max-w-6xl mx-auto p-3 sm:p-5 space-y-4 text-zinc-100">
        {/* Clean Unified Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-white">PHP Extreme</h2>
              <p className="text-xs text-zinc-400">
                Ultimate Custom Night • 12 Animatrônicos &amp; Criador de Pizzaria
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-zinc-900 border border-zinc-800 p-1">
              <button
                type="button"
                onClick={() => setMenuTab('ucn')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  menuTab === 'ucn'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                Ultimate Custom Night
              </button>
              <button
                type="button"
                onClick={() => setMenuTab('builder')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  menuTab === 'builder'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Criar Pizzaria
              </button>
            </div>

            <div className="hidden md:flex items-center gap-3 pl-2 text-xs text-zinc-400 font-mono">
              <span title="Noites vencidas">
                <Trophy className="w-3.5 h-3.5 inline mr-1 text-amber-400" />
                {Math.max(nightsCleared, progression.completedNights.length)}
              </span>
              <span title="Maior pontuação UCN" className="text-amber-300 font-bold">
                Recorde: {bestUcnPoints.toLocaleString('pt-BR')} pts
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={soundEnabled ? 'Silenciar áudio' : 'Ativar áudio'}
              className="p-2 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {onExit && (
              <button
                type="button"
                onClick={handleExit}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-rose-950/60 hover:border-rose-500/60 text-xs font-bold text-zinc-200 hover:text-rose-200 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Sair
              </button>
            )}
          </div>
        </div>

        {menuTab === 'builder' ? (
          <FnafPizzeriaBuilder
            config={customPizzeria}
            onChange={handleSavePizzeria}
            onPlayCustomPizzeria={() => launchShift('custom')}
          />
        ) : (
          <div className="space-y-4">
            {/* Compact Shift Control Bar */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mr-1">
                  Local:
                </span>
                <button
                  type="button"
                  onClick={() => setMapMode('classic')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    mapMode === 'classic'
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Fazbear Clássica
                </button>
                <button
                  type="button"
                  onClick={() => setMapMode('custom')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    mapMode === 'custom'
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {customPizzeria.name || 'Minha Pizzaria'}
                </button>

                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 ml-2">
                  Hora:
                </span>
                {[20, 30, 45].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setSecondsPerHour(sec)}
                    className={`px-2 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                      secondsPerHour === sec
                        ? 'border-zinc-500 bg-zinc-800 text-white'
                        : 'border-zinc-800 text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 ml-auto">
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-semibold">
                    Pontuação UCN ({activeCount}/12)
                  </div>
                  <div className="text-base font-black font-mono text-amber-400">
                    {ucnPoints.toLocaleString('pt-BR')} PTS
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => launchShift()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs tracking-wider uppercase transition-colors cursor-pointer shadow-lg shadow-amber-500/20"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Iniciar Turno
                </button>
              </div>
            </div>

            {/* Quick Presets Bar */}
            <div className="flex flex-wrap items-center gap-1.5">
              {FNAF_NIGHT_PRESETS.map((preset) => {
                const isSelected = selectedNight === preset.night;
                const isCompleted = progression.completedNights.includes(preset.night);
                const isUnlocked = preset.night <= progression.unlockedNight || preset.night >= 6;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setAi(preset.ai);
                      setSelectedNight(preset.night);
                    }}
                    title={`${preset.description}${isCompleted ? ' • Concluída' : !isUnlocked ? ' • Modo Livre' : ''}`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-zinc-800 bg-zinc-900/80 hover:border-amber-400/60 hover:text-amber-200 text-zinc-300'
                    }`}
                  >
                    <span>{preset.label}</span>
                    {isCompleted && <span className="text-emerald-400 text-[10px]">★</span>}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={applyRandomAi}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 hover:border-indigo-400 text-xs font-semibold text-indigo-300 transition-colors cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5" />
                Aleatório
              </button>
              <button
                type="button"
                onClick={() => setAi(createZeroAiLevels())}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 hover:border-rose-400 text-xs font-semibold text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Zerar
              </button>
              <AccessibleTooltip content="Jogar minigame retrô 8-bits estilo Atari com fragmentos secretos de lore">
                <button
                  type="button"
                  onClick={() => setShowAtariMinigame(true)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 bg-purple-600/25 border border-purple-400/40 text-purple-200 hover:bg-purple-600/40 cursor-pointer transition-all"
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                  Minigame 8-Bits
                </button>
              </AccessibleTooltip>
            </div>
            {showAtariMinigame && (
              <AtariLoreMinigame onClose={() => setShowAtariMinigame(false)} />
            )}

            {/* 12-Animatronic UCN Roster Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {ANIMATRONIC_ROSTER.map((anim) => {
                const level = ai[anim.id];
                const isActive = level > 0;
                return (
                  <div
                    key={anim.id}
                    onMouseEnter={() => setHoveredAnimatronic(anim.id)}
                    onMouseLeave={() => setHoveredAnimatronic((cur) => (cur === anim.id ? null : cur))}
                    className={`rounded-xl border overflow-hidden transition-all flex flex-col ${
                      isActive
                        ? 'border-amber-500/70 bg-zinc-900 shadow-md shadow-black/40'
                        : 'border-zinc-800/90 bg-zinc-950/80 opacity-85 hover:opacity-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => cycleAiQuick(anim.id)}
                      aria-label={`Alternar nível de ${anim.name} (atual ${level})`}
                      className="relative aspect-square w-full overflow-hidden bg-black cursor-pointer group"
                    >
                      <FnafAnimatronicPortrait
                        id={anim.id}
                        className={`w-full h-full transition-transform duration-200 group-hover:scale-105 ${
                          isActive ? '' : 'grayscale opacity-65'
                        }`}
                      />
                      <span
                        className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded font-mono text-[11px] font-black ${
                          level === 20
                            ? 'bg-rose-600 text-white'
                            : isActive
                              ? 'bg-amber-500 text-zinc-950'
                              : 'bg-zinc-900/90 text-zinc-500'
                        }`}
                      >
                        {level}
                      </span>
                    </button>

                    <div className="p-2 flex flex-col gap-1.5">
                      <div className="truncate text-xs font-bold text-zinc-100">
                        {anim.shortName}
                      </div>
                      <div className="truncate text-[10px] text-zinc-400">
                        {anim.counterShort}
                      </div>
                      <div className="flex items-center justify-between gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => adjustAi(anim.id, -1)}
                          aria-label={`Diminuir IA de ${anim.name}`}
                          className="w-7 h-6 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs cursor-pointer"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustAi(anim.id, level === 20 ? -20 : 20 - level)}
                          aria-label={`Definir ${anim.name} no máximo ou zero`}
                          className="flex-1 h-6 rounded bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-mono text-zinc-300 cursor-pointer"
                        >
                          {level === 20 ? 'MAX' : `AI ${level}`}
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustAi(anim.id, 1)}
                          aria-label={`Aumentar IA de ${anim.name}`}
                          className="w-7 h-6 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Single Clean Contextual Tip Line */}
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3.5 py-2.5 text-xs text-zinc-400 flex items-center justify-between gap-3">
              <span>
                {hoveredMeta ? (
                  <>
                    <strong className="text-amber-300">{hoveredMeta.name}:</strong>{' '}
                    {hoveredMeta.mechanicTip}
                  </>
                ) : (
                  'Clique no retrato de qualquer animatrônico para alternar (0 → 10 → 20) ou passe o mouse para ver como se defender.'
                )}
              </span>
              <span className="hidden sm:inline font-mono text-[11px] text-zinc-500 shrink-0">
                Teclas: A/D Portas • W Duto • F Máscara • Espaço Câmeras
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ======================== ACTIVE SHIFT VIEW ========================
  const activeTheme =
    PIZZERIA_THEMES.find((t) => t.id === shift.pizzeriaTheme) ?? PIZZERIA_THEMES[0];
  const currentCamMeta =
    activeRooms.find((r) => r.id === shift.activeCam) ?? activeRooms[0];
  const camPresent = currentCamMeta ? getAnimatronicsInRoom(shift, currentCamMeta) : [];
  const ventThreatClose =
    (shift.ai.springtrap > 0 && shift.springtrapStage >= 2) ||
    (shift.ai.mangle > 0 && shift.mangleStage >= 2) ||
    (shift.ai.balloon_boy > 0 && shift.balloonBoyStage >= 2);

  const leftDoorAnimatronic: AnimatronicId | null =
    shift.nightmareSide === 'left'
      ? 'nightmare_fredbear'
      : shift.ai.bonnie > 0 && shift.bonnieLoc === 'LEFT_DOOR'
        ? 'bonnie'
        : null;

  const rightDoorAnimatronic: AnimatronicId | null =
    shift.nightmareSide === 'right'
      ? 'nightmare_fredbear'
      : shift.ai.chica > 0 && shift.chicaLoc === 'RIGHT_DOOR'
        ? 'chica'
        : shift.ai.baby > 0 && shift.babyLoc === 'RIGHT_DOOR'
          ? 'baby'
          : shift.ai.freddy > 0 && shift.freddyLoc === 'RIGHT_DOOR'
            ? 'freddy'
            : null;

  const killerMeta = shift.jumpscareBy
    ? ANIMATRONIC_ROSTER.find((a) => a.id === shift.jumpscareBy)
    : null;

  return (
    <div
      className="w-full max-w-6xl mx-auto p-3 sm:p-4 space-y-3 text-zinc-100 select-none"
      data-state={shift.phase}
    >
      {/* Shift Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/95 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: activeTheme.accent }}
          />
          <span className="text-sm font-bold text-white">{shift.pizzeriaName}</span>
          <span className="text-xs font-mono text-amber-300/90">
            {shift.ucnPoints.toLocaleString('pt-BR')} PTS
          </span>
          {bestUcnPoints > 0 && (
            <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-mono text-zinc-300 bg-zinc-900 border border-amber-500/30 px-2 py-0.5 rounded">
              <Trophy className="w-3 h-3 text-amber-400" />
              Recorde UCN: {bestUcnPoints.toLocaleString('pt-BR')}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Active Power Drain Breakdown per System */}
          <div className="hidden sm:flex items-center gap-1 text-[10px] font-mono">
            <span
              className={`px-1.5 py-0.5 rounded border ${
                shift.leftDoorClosed || shift.rightDoorClosed
                  ? 'border-rose-500/60 bg-rose-950/60 text-rose-300'
                  : 'border-zinc-800 bg-zinc-900/70 text-zinc-500'
              }`}
              title="Drenagem por portas fechadas"
            >
              PORTAS:{(shift.leftDoorClosed ? 1 : 0) + (shift.rightDoorClosed ? 1 : 0)}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded border ${
                shift.ventClosed
                  ? 'border-amber-500/60 bg-amber-950/60 text-amber-300'
                  : 'border-zinc-800 bg-zinc-900/70 text-zinc-500'
              }`}
              title="Drenagem do duto de ventilação"
            >
              DUTO:{shift.ventClosed ? 'ON' : 'OFF'}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded border ${
                shift.monitorOpen
                  ? 'border-sky-500/60 bg-sky-950/60 text-sky-300'
                  : 'border-zinc-800 bg-zinc-900/70 text-zinc-500'
              }`}
              title="Drenagem do monitor de câmeras"
            >
              CAM:{shift.monitorOpen ? 'ON' : 'OFF'}
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <Battery
              className={`w-4 h-4 ${
                shift.powerPercent < 20 ? 'text-rose-500 animate-pulse' : 'text-emerald-400'
              }`}
            />
            <span className="font-bold text-white">{Math.ceil(shift.powerPercent)}%</span>
            <div className="flex items-center gap-0.5 ml-1" aria-label={`Uso de energia ${shift.usageBars} de 5`}>
              {[1, 2, 3, 4, 5].map((bar) => (
                <span
                  key={bar}
                  className={`w-1.5 h-3.5 rounded-xs ${
                    bar <= shift.usageBars
                      ? bar >= 4
                        ? 'bg-rose-500'
                        : bar === 3
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                      : 'bg-zinc-800'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="font-mono text-base font-black text-amber-300 tracking-wider">
            {formatFnafHour(shift.hour)}
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? 'Silenciar áudio' : 'Ativar áudio'}
            className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setShift(null)}
            aria-label="Voltar ao menu"
            className="px-2.5 py-1 rounded-lg border border-zinc-800 bg-zinc-900 text-[11px] font-bold text-zinc-300 hover:text-white cursor-pointer"
          >
            Menu
          </button>

          {onExit && (
            <button
              type="button"
              onClick={handleExit}
              aria-label="Sair do jogo"
              className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-rose-300 hover:border-rose-500/50 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Office Viewport */}
      <div
        onMouseMove={(e) => {
          if (shift.phase !== 'playing' || shift.monitorOpen) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const norm = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
          setOfficePanPx(Math.round(norm * -52));
        }}
        onMouseLeave={() => setOfficePanPx(0)}
        className="relative rounded-2xl border border-zinc-800 overflow-hidden h-[470px] sm:h-[520px] flex flex-col justify-between"
        style={{
          background:
            shift.phase === 'power_outage'
              ? '#020203'
              : `radial-gradient(circle at 50% 44%, ${activeTheme.floorTint} 0%, ${activeTheme.wallBg} 52%, #030305 100%)`,
        }}
      >
        {/* Subtle CRT Scanlines & Vignette across Office */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[7]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 3px)',
          }}
        />
        {/* Dramatic Atmospheric Lighting Vignette & Emergency Red Pulse */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5]"
          style={{
            background:
              shift.phase === 'power_outage'
                ? 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.94) 70%)'
                : 'radial-gradient(circle at 50% 42%, rgba(0,0,0,0) 32%, rgba(0,0,0,0.72) 100%)',
          }}
        />
        {(shift.powerPercent < 20 || ventThreatClose) && shift.phase === 'playing' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[6] bg-rose-600/12 animate-pulse"
            style={{
              boxShadow: 'inset 0 0 70px rgba(225, 29, 72, 0.35)',
            }}
          />
        )}
        {/* Overhead Office Lamp Cone */}
        {shift.phase === 'playing' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-56 z-[4]"
            style={{
              background:
                'radial-gradient(ellipse 46% 80% at 50% 0%, rgba(254, 243, 199, 0.14) 0%, rgba(254, 243, 199, 0) 75%)',
            }}
          />
        )}

        {/* Top Vent Duct */}
        <div className="relative z-10 flex justify-center pt-3 px-4">
          <div
            className={`w-64 sm:w-80 h-14 rounded-b-xl border-x-2 border-b-2 flex items-center justify-between px-3 transition-all ${
              shift.ventClosed
                ? 'bg-slate-800 border-slate-500 text-emerald-300'
                : ventThreatClose
                  ? 'bg-rose-950/85 border-rose-500 text-rose-200 animate-pulse'
                  : 'bg-zinc-950/90 border-zinc-700 text-zinc-400'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-mono font-bold">
              <Wind className="w-4 h-4" />
              {shift.ventClosed
                ? 'DUTO TRAVADO'
                : ventThreatClose
                  ? 'PERIGO NO DUTO!'
                  : 'DUTO SUPERIOR'}
            </div>
            {!shift.ventClosed && ventThreatClose && (
              <span className="text-[10px] font-black uppercase bg-rose-600 text-white px-2 py-0.5 rounded">
                FECHE [W]
              </span>
            )}
          </div>
        </div>

        {/* Center Office Interior: Left Door | Desk & Threats | Right Door */}
        <div
          className="relative z-10 flex-1 grid grid-cols-12 items-stretch px-3 sm:px-5 py-2 gap-3 transition-transform duration-150 ease-out"
          style={{ transform: `translateX(${officePanPx}px)` }}
        >
          {/* Left Doorway & Controls */}
          <div className="col-span-3 flex items-center gap-2">
            <div className="flex flex-col gap-2 shrink-0">
              <button
                type="button"
                disabled={shift.phase !== 'playing'}
                onClick={() => {
                  if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'door', audioNodesRef.current); }
                  setShift((s) =>
                    s && s.phase === 'playing'
                      ? {
                          ...s,
                          leftDoorClosed: !s.leftDoorClosed,
                          usageBars: computePowerUsageBars({ ...s, leftDoorClosed: !s.leftDoorClosed }),
                        }
                      : s
                  );
                }}
                className={`px-2.5 py-2.5 rounded-xl border text-[11px] font-black uppercase tracking-wider flex flex-col items-center gap-1 cursor-pointer transition-all ${
                  shift.leftDoorClosed
                    ? 'bg-rose-600 border-rose-400 text-white shadow-lg shadow-rose-600/30'
                    : 'bg-zinc-900/90 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                }`}
              >
                <DoorClosed className="w-4 h-4" />
                Porta E
              </button>
              <button
                type="button"
                disabled={shift.phase !== 'playing' || shift.lightsDisabledSec > 0}
                onClick={() =>
                  setShift((s) =>
                    s && s.phase === 'playing' && s.lightsDisabledSec <= 0
                      ? { ...s, leftLightOn: !s.leftLightOn, rightLightOn: false }
                      : s
                  )
                }
                className={`px-2.5 py-2.5 rounded-xl border text-[11px] font-black uppercase tracking-wider flex flex-col items-center gap-1 cursor-pointer transition-all ${
                  shift.lightsDisabledSec > 0
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-600 cursor-not-allowed'
                    : shift.leftLightOn
                      ? 'bg-amber-400 border-amber-200 text-zinc-950 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                      : 'bg-zinc-900/90 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                }`}
              >
                <Lightbulb className="w-4 h-4" />
                Luz E
              </button>
            </div>

            {/* Left Door Frame */}
            <div className="relative flex-1 h-full max-h-[290px] my-auto rounded-xl border-2 border-zinc-700 bg-black overflow-hidden flex items-center justify-center shadow-[inset_0_0_32px_rgba(0,0,0,0.95)]">
              {shift.leftLightOn && (
                <div
                  className="absolute inset-0 pointer-events-none animate-pulse"
                  style={{
                    background:
                      'radial-gradient(ellipse 85% 95% at 50% 25%, rgba(254, 240, 138, 0.36) 0%, rgba(251, 191, 36, 0.14) 55%, rgba(0, 0, 0, 0.7) 100%)',
                  }}
                />
              )}
              {shift.phase === 'power_outage' && shift.outageTimerSec >= 1.5 && (
                <div className="w-24 h-24 opacity-90 animate-pulse drop-shadow-[0_0_14px_rgba(56,189,248,0.8)]">
                  <FnafAnimatronicPortrait id="freddy" />
                </div>
              )}
              {(shift.leftLightOn || shift.nightmareSide === 'left') && leftDoorAnimatronic && !shift.leftDoorClosed && (
                <div className="w-28 h-28 sm:w-32 sm:h-32 animate-pulse drop-shadow-[0_0_18px_rgba(0,0,0,0.95)]">
                  <FnafAnimatronicPortrait id={leftDoorAnimatronic} />
                </div>
              )}
              {/* Heavy Armored Steel Shutter */}
              <div
                className="absolute inset-x-0 top-0 border-b-4 border-amber-500/80 transition-all duration-200 flex items-end justify-center pb-3"
                style={{
                  height: shift.leftDoorClosed ? '100%' : '0%',
                  backgroundImage:
                    'repeating-linear-gradient(180deg, #3f3f46 0px, #3f3f46 12px, #27272a 12px, #27272a 16px)',
                }}
              >
                {shift.leftDoorClosed && (
                  <span className="font-mono text-[10px] font-bold text-amber-300 tracking-widest bg-black/70 px-2 py-0.5 rounded">
                    TRAVADA
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Center Office Space & Manifestation Zone */}
          <div className="col-span-6 relative flex flex-col items-center justify-between py-2">
            {/* Warnings Stack (Puppet / Balloon Boy / Foxy) */}
            <div className="flex flex-wrap items-center justify-center gap-2 min-h-[28px]">
              {shift.ai.puppet > 0 && shift.musicBoxPercent < 40 && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-950/90 border border-purple-400/60 text-purple-200 text-xs font-mono animate-pulse">
                  <Music className="w-3.5 h-3.5" />
                  Caixa de Música: {Math.round(shift.musicBoxPercent)}%
                </div>
              )}
              {shift.lightsDisabledSec > 0 && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-950/90 border border-sky-400/60 text-sky-200 text-xs font-mono">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Balloon Boy travou as luzes ({Math.ceil(shift.lightsDisabledSec)}s)
                </div>
              )}
              {shift.ai.foxy > 0 && shift.foxyStage >= 3 && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-950/90 border border-rose-500 text-rose-200 text-xs font-mono font-bold animate-bounce">
                  FOXY CORRENDO NO CORREDOR E!
                </div>
              )}
            </div>

            {/* Active Office Intruders: Golden Freddy / Toy Bonnie */}
            <div className="relative flex-1 w-full flex items-center justify-center">
              {shift.goldenThreatSec > 0 && (
                <div className="flex flex-col items-center gap-2 animate-pulse">
                  <div className="w-36 h-36 rounded-2xl overflow-hidden border-2 border-amber-400 shadow-2xl shadow-amber-500/30">
                    <FnafAnimatronicPortrait id="golden_freddy" />
                  </div>
                  <span className="px-3 py-1 rounded-lg bg-amber-500 text-zinc-950 text-xs font-black uppercase">
                    GOLDEN FREDDY! VISTA A MÁSCARA [F] OU ABRA O MONITOR!
                  </span>
                </div>
              )}

              {shift.toyBonnieThreatSec > 0 && shift.goldenThreatSec <= 0 && (
                <div className="flex flex-col items-center gap-2 animate-pulse">
                  <div className="w-36 h-36 rounded-2xl overflow-hidden border-2 border-sky-400 shadow-2xl shadow-sky-500/30">
                    <FnafAnimatronicPortrait id="toy_bonnie" />
                  </div>
                  <span className="px-3 py-1 rounded-lg bg-sky-400 text-zinc-950 text-xs font-black uppercase">
                    TOY BONNIE! COLOQUE A MÁSCARA [F] AGORA!
                  </span>
                </div>
              )}

              {shift.phase === 'power_outage' && (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-32 h-32 opacity-75 animate-pulse">
                    <FnafAnimatronicPortrait id="freddy" />
                  </div>
                  <span className="font-mono text-xs text-zinc-400 tracking-widest">
                    ENERGIA ESGOTADA...
                  </span>
                </div>
              )}
            </div>

            {/* Office Desk Silhouette with Animated Fan */}
            <div className="w-full max-w-md h-12 rounded-t-xl bg-zinc-900/90 border-t-2 border-x border-zinc-700/80 flex items-center justify-between px-4 text-[11px] font-mono text-zinc-500">
              <span>CELEBRATE!</span>
              <span className="text-zinc-400">{activeTheme.name}</span>
              <span className="inline-flex items-center gap-1.5 text-zinc-300">
                <svg
                  viewBox="0 0 24 24"
                  className={`w-4 h-4 text-zinc-400 ${shift.phase === 'playing' ? 'animate-spin' : ''}`}
                  style={{ animationDuration: '0.45s' }}
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="2.2" fill="currentColor" />
                  <path d="M12 2c2 0 3 3 1 7M22 12c0 2-3 3-7 1M12 22c-2 0-3-3-1-7M2 12c0-2 3-3 7-1" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
                </svg>
                FAN: {shift.phase === 'playing' ? 'ON' : 'OFF'}
              </span>
            </div>
          </div>

          {/* Right Doorway & Controls */}
          <div className="col-span-3 flex items-center gap-2">
            {/* Right Door Frame */}
            <div className="relative flex-1 h-full max-h-[290px] my-auto rounded-xl border-2 border-zinc-700 bg-black overflow-hidden flex items-center justify-center shadow-[inset_0_0_32px_rgba(0,0,0,0.95)]">
              {shift.rightLightOn && (
                <div
                  className="absolute inset-0 pointer-events-none animate-pulse"
                  style={{
                    background:
                      'radial-gradient(ellipse 85% 95% at 50% 25%, rgba(254, 240, 138, 0.36) 0%, rgba(251, 191, 36, 0.14) 55%, rgba(0, 0, 0, 0.7) 100%)',
                  }}
                />
              )}
              {(shift.rightLightOn || shift.nightmareSide === 'right') && rightDoorAnimatronic && !shift.rightDoorClosed && (
                <div className="w-28 h-28 sm:w-32 sm:h-32 animate-pulse drop-shadow-[0_0_18px_rgba(0,0,0,0.95)]">
                  <FnafAnimatronicPortrait id={rightDoorAnimatronic} />
                </div>
              )}
              <div
                className="absolute inset-x-0 top-0 border-b-4 border-amber-500/80 transition-all duration-200 flex items-end justify-center pb-3"
                style={{
                  height: shift.rightDoorClosed ? '100%' : '0%',
                  backgroundImage:
                    'repeating-linear-gradient(180deg, #3f3f46 0px, #3f3f46 12px, #27272a 12px, #27272a 16px)',
                }}
              >
                {shift.rightDoorClosed && (
                  <span className="font-mono text-[10px] font-bold text-amber-300 tracking-widest bg-black/70 px-2 py-0.5 rounded">
                    TRAVADA
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2 shrink-0">
              <button
                type="button"
                disabled={shift.phase !== 'playing'}
                onClick={() => {
                  if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'door', audioNodesRef.current); }
                  setShift((s) =>
                    s && s.phase === 'playing'
                      ? {
                          ...s,
                          rightDoorClosed: !s.rightDoorClosed,
                          usageBars: computePowerUsageBars({ ...s, rightDoorClosed: !s.rightDoorClosed }),
                        }
                      : s
                  );
                }}
                className={`px-2.5 py-2.5 rounded-xl border text-[11px] font-black uppercase tracking-wider flex flex-col items-center gap-1 cursor-pointer transition-all ${
                  shift.rightDoorClosed
                    ? 'bg-rose-600 border-rose-400 text-white shadow-lg shadow-rose-600/30'
                    : 'bg-zinc-900/90 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                }`}
              >
                <DoorClosed className="w-4 h-4" />
                Porta D
              </button>
              <button
                type="button"
                disabled={shift.phase !== 'playing' || shift.lightsDisabledSec > 0}
                onClick={() =>
                  setShift((s) =>
                    s && s.phase === 'playing' && s.lightsDisabledSec <= 0
                      ? { ...s, rightLightOn: !s.rightLightOn, leftLightOn: false }
                      : s
                  )
                }
                className={`px-2.5 py-2.5 rounded-xl border text-[11px] font-black uppercase tracking-wider flex flex-col items-center gap-1 cursor-pointer transition-all ${
                  shift.lightsDisabledSec > 0
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-600 cursor-not-allowed'
                    : shift.rightLightOn
                      ? 'bg-amber-400 border-amber-200 text-zinc-950'
                      : 'bg-zinc-900/90 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                }`}
              >
                <Lightbulb className="w-4 h-4" />
                Luz D
              </button>
            </div>
          </div>
        </div>

        {/* Freddy Mask First-Person Visor Overlay */}
        {shift.maskOn && shift.phase === 'playing' && (
          <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center bg-amber-950/60 backdrop-blur-[1px]">
            <svg viewBox="0 0 800 450" className="w-full h-full" preserveAspectRatio="none">
              <defs>
                <mask id="freddy-mask-holes">
                  <rect width="800" height="450" fill="white" />
                  <ellipse cx="285" cy="215" rx="115" ry="72" fill="black" />
                  <ellipse cx="515" cy="215" rx="115" ry="72" fill="black" />
                </mask>
              </defs>
              <rect width="800" height="450" fill="#2c1709" fillOpacity="0.93" mask="url(#freddy-mask-holes)" />
              <ellipse cx="285" cy="215" rx="115" ry="72" fill="none" stroke="#120903" strokeWidth="14" />
              <ellipse cx="515" cy="215" rx="115" ry="72" fill="none" stroke="#120903" strokeWidth="14" />
            </svg>
            <div className="absolute top-16 px-3 py-1 rounded-full bg-black/70 border border-amber-500/40 text-amber-300 text-xs font-mono">
              MÁSCARA FREDDY ATIVA — Pressione [F] para retirar
            </div>
          </div>
        )}

        {/* CCTV Security Camera Monitor Overlay */}
        {shift.monitorOpen && shift.phase === 'playing' && currentCamMeta && (
          <div className="absolute inset-0 z-30 bg-zinc-950/98 p-3 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* Camera Feed */}
            <div className="md:col-span-8 relative rounded-xl border border-zinc-700 overflow-hidden bg-black flex flex-col">
              <div className="absolute top-2.5 left-3 z-20 flex items-center gap-2 font-mono text-xs bg-black/75 px-2.5 py-1 rounded border border-white/15">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                <span className="font-bold text-white">
                  CAM {currentCamMeta.code} — {currentCamMeta.name}
                </span>
              </div>
              <div className="absolute top-2.5 right-3 z-20 font-mono text-[10px] tracking-widest text-rose-300 bg-black/70 px-2 py-1 rounded border border-rose-500/30">
                REC ● CCTV-0{Math.max(1, shift.nightNumber)}
              </div>

              {/* Animated Grainy CCTV Static + CRT Scanlines & Vignette */}
              <CctvStaticCanvas intense={camStaticBurst > 0 || shift.camInterferenceSec > 0} />
              <div
                className="pointer-events-none absolute inset-0 z-10"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(255,255,255,0.045) 0px, rgba(255,255,255,0.045) 1px, transparent 1px, transparent 3px)',
                  boxShadow: 'inset 0 0 60px rgba(0, 0, 0, 0.85)',
                }}
                aria-hidden="true"
              />
              {(camStaticBurst > 0 || shift.camInterferenceSec > 0) && (
                <div
                  className="pointer-events-none absolute inset-0 z-20 bg-zinc-200/25 mix-blend-screen flex items-center justify-center"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(0deg, rgba(255,255,255,0.35) 0px, rgba(0,0,0,0.4) 2px, rgba(255,255,255,0.2) 4px)',
                  }}
                  aria-hidden="true"
                >
                  <span className="font-mono text-xs font-black tracking-[0.3em] text-white/90 bg-black/75 px-3 py-1 rounded border border-white/20">
                    {shift.camInterferenceSec > 0 ? 'MOVIMENTO DETECTADO — SINAL INSTÁVEL' : 'SINCRONIZANDO SINAL...'}
                  </span>
                </div>
              )}

              <div className="flex-1">
                <FnafCameraFeedScene
                  roomName={currentCamMeta.name}
                  tileType={currentCamMeta.tileType}
                  themeId={shift.pizzeriaTheme}
                  audioOnly={currentCamMeta.audioOnly}
                  presentAnimatronics={camPresent}
                  foxyStage={shift.foxyStage}
                  musicBoxPercent={shift.musicBoxPercent}
                  hasMusicBox={currentCamMeta.hasMusicBox}
                  isVent={currentCamMeta.isVent}
                  ventClosed={shift.ventClosed}
                />
              </div>

              {/* Contextual Action Bar inside Monitor (Music Box & Vent Control) */}
              {(currentCamMeta.hasMusicBox || shift.ai.puppet > 0) && (
                <div className="p-2.5 bg-zinc-900/95 border-t border-zinc-800 flex items-center justify-between gap-3 relative z-20">
                  <div className="flex items-center gap-2.5 flex-1">
                    <Music className="w-4 h-4 text-purple-400 shrink-0" />
                    <div className="flex-1">
                      <div className="flex justify-between text-[11px] font-mono mb-1">
                        <span className="text-purple-200">Caixa de Música (Puppet)</span>
                        <span className="text-white font-bold">
                          {Math.round(shift.musicBoxPercent)}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            shift.musicBoxPercent < 30 ? 'bg-rose-500' : 'bg-purple-500'
                          }`}
                          style={{ width: `${shift.musicBoxPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShift((s) => (s ? windMusicBox(s, 22) : s))}
                    className="px-3.5 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    Dar Corda
                  </button>
                </div>
              )}
            </div>

            {/* Interactive Floorplan Map */}
            <div className="md:col-span-4 rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                  Mapa • {shift.pizzeriaName}
                </span>
                <button
                  type="button"
                  onClick={() => setShift((s) => (s ? { ...s, monitorOpen: false } : s))}
                  className="text-xs font-mono text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  Fechar
                </button>
              </div>

              <div className="relative flex-1 min-h-[210px] rounded-lg border border-zinc-800 bg-zinc-950/90 overflow-hidden">
                {activeRooms.map((room) => {
                  const selected = shift.activeCam === room.id;
                  const occupied = getAnimatronicsInRoom(shift, room).length > 0;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'cam', audioNodesRef.current); }
                        setCamStaticBurst((n) => n + 1);
                        setShift((s) => (s ? { ...s, activeCam: room.id as FnafRoomId } : s));
                      }}
                      style={{
                        left: `${room.mapX}%`,
                        top: `${room.mapY}%`,
                        transform: 'translate(-50%, -50%)',
                      }}
                      title={room.name}
                      className={`absolute px-1.5 py-1 rounded text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                        selected
                          ? 'bg-emerald-500 border-emerald-200 text-zinc-950 z-10 scale-105'
                          : occupied
                            ? 'bg-amber-950/90 border-amber-400/80 text-amber-200'
                            : 'bg-zinc-900/95 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                      }`}
                    >
                      {room.code}
                    </button>
                  );
                })}

                <div
                  className="absolute left-1/2 bottom-2 -translate-x-1/2 px-2 py-0.5 rounded bg-zinc-800 border border-zinc-600 text-[9px] font-mono text-zinc-300"
                >
                  VOCÊ
                </div>
              </div>

              <div className="pt-2 text-[11px] text-zinc-400 flex items-center justify-between">
                <span>
                  Duto: <strong className={shift.ventClosed ? 'text-emerald-400' : 'text-amber-300'}>{shift.ventClosed ? 'Fechado' : 'Aberto'}</strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setShift((s) =>
                      s ? { ...s, ventClosed: !s.ventClosed, usageBars: computePowerUsageBars({ ...s, ventClosed: !s.ventClosed }) } : s
                    )
                  }
                  className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-semibold cursor-pointer"
                >
                  {shift.ventClosed ? 'Abrir Duto' : 'Fechar Duto'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom 3-Button Office Dock */}
        <div className="relative z-40 px-4 pb-3 flex items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={shift.phase !== 'playing'}
            onClick={() => {
              if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'door', audioNodesRef.current); }
              setShift((s) =>
                s && s.phase === 'playing'
                  ? {
                      ...s,
                      ventClosed: !s.ventClosed,
                      usageBars: computePowerUsageBars({ ...s, ventClosed: !s.ventClosed }),
                    }
                  : s
              );
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-black uppercase tracking-wider cursor-pointer transition-all ${
              shift.ventClosed
                ? 'bg-emerald-500 border-emerald-300 text-zinc-950'
                : 'bg-zinc-900/95 border-zinc-700 text-zinc-200 hover:border-zinc-500'
            }`}
          >
            <Wind className="w-4 h-4" />
            Duto [W]
          </button>

          <button
            type="button"
            disabled={shift.phase !== 'playing'}
            onClick={() =>
              setShift((s) =>
                s && s.phase === 'playing'
                  ? { ...s, maskOn: !s.maskOn, monitorOpen: false }
                  : s
              )
            }
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-black uppercase tracking-wider cursor-pointer transition-all ${
              shift.maskOn
                ? 'bg-amber-500 border-amber-300 text-zinc-950'
                : 'bg-zinc-900/95 border-zinc-700 text-zinc-200 hover:border-zinc-500'
            }`}
          >
            <Shield className="w-4 h-4" />
            Máscara [F]
          </button>

          <button
            type="button"
            disabled={shift.phase !== 'playing'}
            onClick={() => {
              if (soundEnabled) { const ctx = ensureAudio(); if (ctx) playUiBlip(ctx, 'cam', audioNodesRef.current); }
              setShift((s) =>
                s && s.phase === 'playing'
                  ? {
                      ...s,
                      monitorOpen: !s.monitorOpen,
                      maskOn: false,
                      leftLightOn: false,
                      rightLightOn: false,
                      usageBars: computePowerUsageBars({ ...s, monitorOpen: !s.monitorOpen, leftLightOn: false, rightLightOn: false }),
                    }
                  : s
              );
            }}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-xs font-black uppercase tracking-wider cursor-pointer transition-all ${
              shift.monitorOpen
                ? 'bg-sky-500 border-sky-300 text-zinc-950'
                : 'bg-zinc-900/95 border-zinc-600 text-white hover:border-amber-400'
            }`}
          >
            <Eye className="w-4 h-4" />
            {shift.monitorOpen ? 'Fechar Monitor' : 'Monitor [Espaço]'}
          </button>
        </div>

        {/* Night Intro Card (12:00 AM - Noite X) */}
        {introNightLabel && shift.phase === 'playing' && (
          <button
            type="button"
            onClick={() => setIntroNightLabel(null)}
            className="absolute inset-0 z-50 bg-black/95 flex flex-col items-center justify-center text-center gap-2 cursor-pointer"
          >
            <span className="font-mono text-4xl sm:text-5xl font-black tracking-[0.2em] text-white">
              12:00 AM
            </span>
            <span className="font-mono text-lg sm:text-xl font-bold tracking-widest text-amber-400 uppercase">
              {introNightLabel}
            </span>
            <span className="text-[11px] font-mono text-zinc-500 mt-3">
              {shift.pizzeriaName} • Clique para pular
            </span>
          </button>
        )}

        {/* Jumpscare Overlay */}
        {shift.phase === 'jumpscare' && shift.jumpscareBy && (
          <div className="absolute inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-6 text-center gap-4 overflow-hidden">
            <CctvStaticCanvas intense />
            <div className="relative z-20 w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden border-2 border-rose-500 shadow-2xl shadow-rose-600/40 animate-bounce">
              <FnafAnimatronicPortrait id={shift.jumpscareBy} scare />
            </div>
            <div className="relative z-20">
              <div className="inline-flex items-center gap-2 text-rose-500 font-black text-xl uppercase tracking-widest">
                <Skull className="w-5 h-5" />
                GAME OVER — {killerMeta?.name ?? shift.jumpscareBy}
              </div>
              {killerMeta && (
                <p className="text-xs text-zinc-300 max-w-md mx-auto mt-1.5">
                  Dica: {killerMeta.mechanicTip}
                </p>
              )}
            </div>
            <div className="relative z-20 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => launchShift()}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                Tentar Novamente
              </button>
              <button
                type="button"
                onClick={() => setShowAtariMinigame(true)}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" />
                Minigame 8-Bits
              </button>
              <button
                type="button"
                onClick={() => setShift(null)}
                className="px-4 py-2.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-bold cursor-pointer"
              >
                Voltar ao Menu UCN
              </button>
              {onExit && (
                <button
                  type="button"
                  onClick={handleExit}
                  className="px-4 py-2.5 rounded-xl border border-rose-500/40 bg-rose-950/50 hover:bg-rose-900/60 text-rose-200 text-xs font-bold cursor-pointer"
                >
                  Sair
                </button>
              )}
            </div>
          </div>
        )}

        {/* 6 AM Victory Overlay */}
        {shift.phase === 'victory' && (
          <div className="absolute inset-0 z-50 bg-zinc-950/95 flex flex-col items-center justify-center p-6 text-center gap-4">
            <Trophy className="w-14 h-14 text-amber-400" />
            <div className="font-mono text-4xl font-black text-amber-300 tracking-widest">
              6:00 AM
            </div>
            <div className="text-sm text-zinc-300">
              Você sobreviveu ao turno em <strong>{shift.pizzeriaName}</strong>!
            </div>
            <div className="px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 font-mono text-lg font-black text-amber-300">
              +{shift.ucnPoints.toLocaleString('pt-BR')} PTS UCN
            </div>
            {newRecordAchieved && (
              <div className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-xs font-black tracking-wider uppercase animate-bounce">
                ★ NOVO RECORDE UCN! ★
              </div>
            )}
            <div className="text-xs font-mono text-zinc-400">
              Recorde Atual: <strong className="text-amber-300">{bestUcnPoints.toLocaleString('pt-BR')} PTS</strong>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
              {shift.nightNumber < 7 && (() => {
                const nextPreset = FNAF_NIGHT_PRESETS.find((p) => p.night === shift.nightNumber + 1);
                if (!nextPreset) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedNight(nextPreset.night);
                      setAi(nextPreset.ai);
                      launchShift(undefined, nextPreset.night, nextPreset.ai);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-black uppercase tracking-wider cursor-pointer"
                  >
                    Próxima Noite ({nextPreset.label})
                  </button>
                );
              })()}
              <button
                type="button"
                onClick={() => launchShift()}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                Jogar Outro Turno
              </button>
              <button
                type="button"
                onClick={() => setShowAtariMinigame(true)}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" />
                Minigame 8-Bits (Lore)
              </button>
              <button
                type="button"
                onClick={() => setShift(null)}
                className="px-4 py-2.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-bold cursor-pointer"
              >
                Voltar ao Menu
              </button>
              {onExit && (
                <button
                  type="button"
                  onClick={handleExit}
                  className="px-4 py-2.5 rounded-xl border border-rose-500/40 bg-rose-950/50 hover:bg-rose-900/60 text-rose-200 text-xs font-bold cursor-pointer"
                >
                  Sair
                </button>
              )}
            </div>
          </div>
        )}

        {showAtariMinigame && (
          <AtariLoreMinigame onClose={() => setShowAtariMinigame(false)} />
        )}
      </div>
    </div>
  );
};
