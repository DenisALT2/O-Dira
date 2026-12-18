import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  Bomb,
  Flag,
  Heart,
  LogOut,
  Radar,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import {
  chordCell,
  clampCustomMinesweeperConfig,
  createEmptyMinesweeperBoard,
  cycleCellMark,
  MINESWEEPER_PRESETS,
  revealCell,
  type MinesweeperBoardState,
  type MinesweeperPresetId,
} from '../../../../shared/utils/minesweeperLogic';
import { AccessibleTooltip } from '../../../../shared/ui';

type DungeonItemType = 'radar' | 'potion' | 'shield';

type DifficultyRecordKey = 'iniciante' | 'intermediario' | 'experiente';

interface MinesweeperRecords {
  iniciante: number | null;
  intermediario: number | null;
  experiente: number | null;
}

interface MinesweeperGameProps {
  records: MinesweeperRecords;
  onNewRecord: (preset: DifficultyRecordKey, seconds: number) => void;
  onWin?: (preset: DifficultyRecordKey, seconds: number) => void;
  onExit?: () => void;
}

const MINESWEEPER_RECORDS_STORAGE_KEY = 'odira_minesweeper_records_v1';

const NUMBER_COLORS: Record<number, string> = {
  1: 'text-[#38BDF8]',
  2: 'text-[#4ADE80]',
  3: 'text-[#FB7185]',
  4: 'text-[#A78BFA]',
  5: 'text-[#FBBF24]',
  6: 'text-[#22D3EE]',
  7: 'text-[#F472B6]',
  8: 'text-[#E2E8F0]',
};

// ========================
// Crisp 16x16 Pixel-Art Bunker Tático Sprites
// ========================
function PixelMineSvg({ blasted }: { blasted: boolean }) {
  const spike = blasted ? '#FDE047' : '#F43F5E';
  const body = blasted ? '#450A0A' : '#111827';
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="w-4 h-4 pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      {/* Cardinal & diagonal spikes */}
      <rect x="7" y="1" width="2" height="2" fill={spike} />
      <rect x="7" y="13" width="2" height="2" fill={spike} />
      <rect x="1" y="7" width="2" height="2" fill={spike} />
      <rect x="13" y="7" width="2" height="2" fill={spike} />
      <rect x="3" y="3" width="2" height="2" fill={spike} />
      <rect x="11" y="3" width="2" height="2" fill={spike} />
      <rect x="3" y="11" width="2" height="2" fill={spike} />
      <rect x="11" y="11" width="2" height="2" fill={spike} />
      {/* Spherical pixel hull */}
      <rect x="5" y="3" width="6" height="10" fill={spike} />
      <rect x="3" y="5" width="10" height="6" fill={spike} />
      <rect x="5" y="4" width="6" height="8" fill={body} />
      <rect x="4" y="5" width="8" height="6" fill={body} />
      {/* Specular pixel glint */}
      <rect x="5" y="5" width="2" height="2" fill="#FFFFFF" />
      <rect x="8" y="8" width="2" height="2" fill={blasted ? '#FB923C' : '#334155'} />
    </svg>
  );
}

function PixelFlagSvg() {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="w-4 h-4 pointer-events-none select-none drop-shadow-[1px_1px_0_#000]"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      {/* Pennant */}
      <rect x="5" y="2" width="3" height="5" fill="#EF4444" />
      <rect x="8" y="3" width="3" height="3" fill="#EF4444" />
      <rect x="11" y="4" width="2" height="1" fill="#FCA5A5" />
      <rect x="5" y="2" width="2" height="1" fill="#FCA5A5" />
      {/* Steel pole */}
      <rect x="4" y="2" width="1" height="11" fill="#E2E8F0" />
      {/* Base */}
      <rect x="3" y="12" width="5" height="1" fill="#94A3B8" />
      <rect x="2" y="13" width="7" height="2" fill="#64748B" />
    </svg>
  );
}

function PixelQuestionSvg() {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="w-3.5 h-3.5 pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      <rect x="5" y="2" width="6" height="2" fill="#FCD34D" />
      <rect x="4" y="3" width="2" height="2" fill="#FCD34D" />
      <rect x="10" y="3" width="2" height="4" fill="#FCD34D" />
      <rect x="8" y="7" width="3" height="2" fill="#FCD34D" />
      <rect x="7" y="8" width="2" height="2" fill="#FCD34D" />
      <rect x="7" y="12" width="2" height="2" fill="#FCD34D" />
    </svg>
  );
}

function PixelSkullSvg() {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="w-4 h-4 pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      <rect x="4" y="2" width="8" height="2" fill="#FDA4AF" />
      <rect x="3" y="4" width="10" height="6" fill="#FDA4AF" />
      <rect x="4" y="10" width="8" height="2" fill="#FB7185" />
      <rect x="5" y="12" width="2" height="2" fill="#FDA4AF" />
      <rect x="9" y="12" width="2" height="2" fill="#FDA4AF" />
      {/* Eyes & nose */}
      <rect x="5" y="6" width="2" height="2" fill="#18181B" />
      <rect x="9" y="6" width="2" height="2" fill="#18181B" />
      <rect x="7" y="9" width="2" height="1" fill="#18181B" />
    </svg>
  );
}

function mergeRecords(propRecs: MinesweeperRecords, stored: Partial<MinesweeperRecords>): MinesweeperRecords {
  const bestOf = (a: number | null | undefined, b: number | null | undefined): number | null => {
    const validA = typeof a === 'number' && Number.isFinite(a) && a > 0 ? a : null;
    const validB = typeof b === 'number' && Number.isFinite(b) && b > 0 ? b : null;
    if (validA === null) return validB;
    if (validB === null) return validA;
    return Math.min(validA, validB);
  };
  return {
    iniciante: bestOf(propRecs.iniciante, stored.iniciante),
    intermediario: bestOf(propRecs.intermediario, stored.intermediario),
    experiente: bestOf(propRecs.experiente, stored.experiente),
  };
}

function loadLocalRecords(propRecs: MinesweeperRecords): MinesweeperRecords {
  try {
    const raw = localStorage.getItem(MINESWEEPER_RECORDS_STORAGE_KEY);
    if (!raw) return propRecs;
    const parsed = JSON.parse(raw) as Partial<MinesweeperRecords>;
    return mergeRecords(propRecs, parsed);
  } catch {
    return propRecs;
  }
}

export function MinesweeperGame({ records, onNewRecord, onWin, onExit }: MinesweeperGameProps) {
  const [preset, setPreset] = useState<MinesweeperPresetId>('iniciante');
  const [customRows, setCustomRows] = useState(12);
  const [customCols, setCustomCols] = useState(14);
  const [customMines, setCustomMines] = useState(25);
  const [flagMode, setFlagMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [localRecords, setLocalRecords] = useState<MinesweeperRecords>(() =>
    loadLocalRecords(records)
  );
  const [justSetRecord, setJustSetRecord] = useState(false);
  const [chainDetonated, setChainDetonated] = useState<Set<string>>(() => new Set());
  const [boardShaking, setBoardShaking] = useState(false);

  // Modo Dungeon Roguelike state
  const [dungeonMode, setDungeonMode] = useState(false);
  const [hearts, setHearts] = useState(3);
  const [hasShield, setHasShield] = useState(false);
  const [radarCharges, setRadarCharges] = useState(1);
  const [radarActive, setRadarActive] = useState(false);
  const [dungeonLog, setDungeonLog] = useState('Explore a masmorra! Monstros ocultos causam 1 coração de dano.');
  const [discoveredItems, setDiscoveredItems] = useState<Record<string, DungeonItemType>>({});

  const [board, setBoard] = useState<MinesweeperBoardState>(() =>
    createEmptyMinesweeperBoard(9, 9, 10)
  );

  const audioCtxRef = useRef<AudioContext | null>(null);
  const chainTimersRef = useRef<number[]>([]);

  const clearChainTimers = useCallback(() => {
    for (const id of chainTimersRef.current) {
      window.clearTimeout(id);
    }
    chainTimersRef.current = [];
  }, []);

  // Cleanup AudioContext & pending chain timers on unmount
  useEffect(() => {
    return () => {
      clearChainTimers();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [clearChainTimers]);

  // Keep local records synced with incoming prop records
  useEffect(() => {
    setLocalRecords((prev) => mergeRecords(records, prev));
  }, [records]);

  const effectiveRecords = useMemo(
    () => mergeRecords(records, localRecords),
    [localRecords, records]
  );

  const playMineAudio = useCallback((kind: 'open' | 'flag' | 'win' | 'boom' | 'pop') => {
    try {
      if (typeof window === 'undefined') return;
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;
      if (kind === 'open') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(700, now + 0.05);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.06);
      } else if (kind === 'flag') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(560, now + 0.06);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.07);
      } else if (kind === 'win') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.1);
        osc.frequency.setValueAtTime(784, now + 0.2);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.start(now);
        osc.stop(now + 0.45);
      } else if (kind === 'pop') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(110, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.11);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.35);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.start(now);
        osc.stop(now + 0.38);
      }
    } catch {
      // Audio optional
    }
  }, []);

  const triggerChainExplosion = useCallback(
    (nextBoard: MinesweeperBoardState) => {
      clearChainTimers();
      let originR = Math.floor(nextBoard.rows / 2);
      let originC = Math.floor(nextBoard.cols / 2);
      const mineCoords: Array<{ r: number; c: number; key: string }> = [];

      for (let r = 0; r < nextBoard.rows; r++) {
        for (let c = 0; c < nextBoard.cols; c++) {
          const cell = nextBoard.cells[r][c];
          if (cell.exploded) {
            originR = r;
            originC = c;
          }
          if (cell.isMine) {
            mineCoords.push({ r, c, key: `${r}-${c}` });
          }
        }
      }

      const initialSet = new Set<string>([`${originR}-${originC}`]);
      setChainDetonated(initialSet);
      setBoardShaking(true);
      const shakeTimer = window.setTimeout(() => setBoardShaking(false), 380);
      chainTimersRef.current.push(shakeTimer);

      // Stagger radial chain detonations by distance from origin
      const sorted = mineCoords
        .map((m) => ({
          ...m,
          dist: Math.hypot(m.r - originR, m.c - originC),
        }))
        .sort((a, b) => a.dist - b.dist);

      let popCount = 0;
      for (const m of sorted) {
        if (m.r === originR && m.c === originC) continue;
        const delayMs = Math.min(950, Math.round(70 + m.dist * 58));
        const shouldSound = popCount < 7;
        popCount += 1;
        const tid = window.setTimeout(() => {
          setChainDetonated((prev) => {
            const next = new Set(prev);
            next.add(m.key);
            return next;
          });
          if (shouldSound) playMineAudio('pop');
        }, delayMs);
        chainTimersRef.current.push(tid);
      }
    },
    [clearChainTimers, playMineAudio]
  );

  const startPreset = useCallback(
    (nextPreset: MinesweeperPresetId, rows?: number, cols?: number, mines?: number) => {
      clearChainTimers();
      setChainDetonated(new Set());
      setBoardShaking(false);
      setJustSetRecord(false);
      setPreset(nextPreset);
      setElapsedSec(0);
      setHearts(3);
      setHasShield(false);
      setRadarCharges(1);
      setRadarActive(false);
      setDiscoveredItems({});
      setDungeonLog('Explore a masmorra! Monstros ocultos causam 1 coração de dano.');
      if (nextPreset === 'personalizado') {
        const cfg = clampCustomMinesweeperConfig(
          rows ?? customRows,
          cols ?? customCols,
          mines ?? customMines
        );
        setBoard(createEmptyMinesweeperBoard(cfg.rows, cfg.cols, cfg.mines));
      } else {
        const meta = MINESWEEPER_PRESETS.find((p) => p.id === nextPreset) || MINESWEEPER_PRESETS[0];
        setBoard(createEmptyMinesweeperBoard(meta.rows, meta.cols, meta.mines));
      }
    },
    [clearChainTimers, customRows, customCols, customMines]
  );

  // Running timer while actively playing
  useEffect(() => {
    if (board.status !== 'playing') return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => Math.min(999, s + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [board.status]);

  // Trigger record callback, local persistence & chain explosion upon transition
  const handleStatusTransition = useCallback(
    (prevStatus: MinesweeperBoardState['status'], next: MinesweeperBoardState) => {
      if (prevStatus !== 'won' && next.status === 'won') {
        playMineAudio('win');
        if (preset !== 'personalizado') {
          const finalSec = Math.max(1, elapsedSec);
          onWin?.(preset, finalSec);
          const cur = effectiveRecords[preset];
          if (cur === null || finalSec < cur) {
            setJustSetRecord(true);
            setLocalRecords((prev) => {
              const updated = { ...prev, [preset]: finalSec };
              try {
                localStorage.setItem(MINESWEEPER_RECORDS_STORAGE_KEY, JSON.stringify(updated));
              } catch {
                // ignore storage errors
              }
              return updated;
            });
            onNewRecord(preset, finalSec);
          }
        }
      } else if (prevStatus !== 'lost' && next.status === 'lost') {
        playMineAudio('boom');
        triggerChainExplosion(next);
      }
    },
    [effectiveRecords, elapsedSec, onNewRecord, onWin, playMineAudio, preset, triggerChainExplosion]
  );

  const maybeGrantDungeonLoot = useCallback((r: number, c: number) => {
    const key = `${r}-${c}`;
    const roll = Math.random();
    if (roll < 0.08) {
      setRadarCharges((v) => v + 1);
      setDiscoveredItems((prev) => ({ ...prev, [key]: 'radar' }));
      setDungeonLog('📡 Você encontrou um Radar 3×3! Ative na barra para escanear.');
    } else if (roll < 0.14) {
      setHearts((h) => Math.min(3, h + 1));
      setDiscoveredItems((prev) => ({ ...prev, [key]: 'potion' }));
      setDungeonLog('🧪 Poção de Vida encontrada! +1 coração restaurado.');
    } else if (roll < 0.2) {
      setHasShield(true);
      setDiscoveredItems((prev) => ({ ...prev, [key]: 'shield' }));
      setDungeonLog('🛡️ Escudo Arcano encontrado! Absorve o próximo ataque de monstro.');
    }
  }, []);

  const handleCellClick = (r: number, c: number) => {
    if (dungeonMode && radarActive && radarCharges > 0 && board.status === 'playing') {
      setRadarActive(false);
      setRadarCharges((v) => Math.max(0, v - 1));
      setBoard((prev) => {
        let cur = prev;
        let sealed = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= cur.rows || nc < 0 || nc >= cur.cols) continue;
            const cell = cur.cells[nr][nc];
            if (cell.revealed) continue;
            if (cell.isMine) {
              if (cell.mark !== 'flag') {
                cur = cycleCellMark(cur, nr, nc);
                sealed++;
              }
            } else {
              cur = revealCell(cur, nr, nc);
            }
          }
        }
        playMineAudio('win');
        setDungeonLog(`📡 Radar 3×3 concluído! ${sealed} monstro(s) selado(s) na área.`);
        handleStatusTransition(prev.status, cur);
        return cur;
      });
      return;
    }

    if (flagMode) {
      setBoard((prev) => {
        playMineAudio('flag');
        return cycleCellMark(prev, r, c);
      });
      return;
    }
    setBoard((prev) => {
      const target = prev.cells[r]?.[c];
      if (
        dungeonMode &&
        prev.status === 'playing' &&
        target &&
        !target.revealed &&
        target.mark !== 'flag' &&
        target.isMine
      ) {
        if (hasShield) {
          setHasShield(false);
          playMineAudio('flag');
          setDungeonLog('🛡️ Seu Escudo Arcano bloqueou o monstro e o selou!');
          return cycleCellMark(prev, r, c);
        }
        if (hearts > 1) {
          setHearts((h) => h - 1);
          setBoardShaking(true);
          window.setTimeout(() => setBoardShaking(false), 320);
          playMineAudio('pop');
          setDungeonLog(`👹 Monstro emboscou você! -1 coração (${hearts - 1} restante(s)). Monstro selado.`);
          return cycleCellMark(prev, r, c);
        }
        setHearts(0);
      }

      const next = revealCell(prev, r, c);
      if (next !== prev) {
        if (next.status === 'playing') {
          playMineAudio('open');
          if (dungeonMode) maybeGrantDungeonLoot(r, c);
        }
        handleStatusTransition(prev.status, next);
      }
      return next;
    });
  };

  const handleCellContextMenu = (e: MouseEvent, r: number, c: number) => {
    e.preventDefault();
    setBoard((prev) => {
      playMineAudio('flag');
      return cycleCellMark(prev, r, c);
    });
  };

  const handleCellChord = (r: number, c: number) => {
    setBoard((prev) => {
      const next = chordCell(prev, r, c);
      if (next !== prev) {
        if (next.status === 'playing') playMineAudio('open');
        handleStatusTransition(prev.status, next);
      }
      return next;
    });
  };

  const remainingMines = Math.max(-99, board.mineCount - board.flagsPlaced);
  const cellSizeClass =
    board.cols >= 24 ? 'w-6 h-6 text-[11px]' : board.cols >= 15 ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm';

  return (
    <div
      className="h-full overflow-y-auto px-4 py-5 flex flex-col items-center gap-3.5 font-mono"
      style={{ imageRendering: 'pixelated' }}
    >
      <style>{`
        @keyframes mine-flag-plant {
          0% { transform: translateY(-6px) scale(0.65); opacity: 0; }
          65% { transform: translateY(0) scale(1.12); opacity: 1; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        @keyframes mine-flag-wave {
          0%, 100% { transform: translateX(0); }
          50% { transform: translateX(1px); }
        }
        @keyframes mine-chain-blast {
          0% { transform: scale(0.75); box-shadow: 0 0 0 0 rgba(251, 146, 60, 0.95); }
          45% { transform: scale(1.14); box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.9); }
          100% { transform: scale(1); box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.6); }
        }
        @keyframes mine-board-shake {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(-4px, 2px); }
          40% { transform: translate(4px, -3px); }
          60% { transform: translate(-3px, -2px); }
          80% { transform: translate(3px, 2px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .mine-anim-reduce { animation: none !important; transition: none !important; }
        }
      `}</style>

      {/* Bunker Tático Header & Presets */}
      <div className="w-full max-w-4xl rounded-none bg-[#1B1918] border-2 border-[#785028] shadow-[4px_4px_0_0_#07080A] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-[#332B24]">
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 bg-[#B45309] border border-[#FBBF24] text-[10px] font-black uppercase text-[#FEF3C7]">
              BUNKER
            </span>
            <h3 className="text-sm font-black uppercase tracking-wider text-[#FDE68A]">
              Bunker Tático · Menção Honrosa
            </h3>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-[#D6C7B2] tabular-nums">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Inic: {effectiveRecords.iniciante ? `${effectiveRecords.iniciante}s` : '—'}</span>
            <span aria-hidden="true">·</span>
            <span>Inter: {effectiveRecords.intermediario ? `${effectiveRecords.intermediario}s` : '—'}</span>
            <span aria-hidden="true">·</span>
            <span>Exp: {effectiveRecords.experiente ? `${effectiveRecords.experiente}s` : '—'}</span>
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                title="Voltar"
                className="ml-1 px-2 py-0.5 rounded-none bg-[#292524] border-2 border-[#57534E] text-[#E7E5E4] hover:border-rose-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                Sair
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MINESWEEPER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => startPreset(p.id)}
              className={`px-3 py-1 rounded-none text-xs font-bold border-2 transition-colors whitespace-nowrap cursor-pointer ${
                preset === p.id
                  ? 'border-[#FBBF24] bg-[#B45309] text-[#FEF3C7] shadow-[2px_2px_0_0_#07080A]'
                  : 'border-[#44403C] bg-[#141211] text-[#A8A29E] hover:text-[#F5F5F4]'
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => startPreset('personalizado')}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-none text-xs font-bold border-2 transition-colors whitespace-nowrap cursor-pointer ${
              preset === 'personalizado'
                ? 'border-[#FBBF24] bg-[#B45309] text-[#FEF3C7] shadow-[2px_2px_0_0_#07080A]'
                : 'border-[#44403C] bg-[#141211] text-[#A8A29E] hover:text-[#F5F5F4]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Personalizado</span>
          </button>

          <AccessibleTooltip content="Modo Dungeon Roguelike: 3 corações, monstros, Selos Arcanos e itens ocultos (Radar 3×3, Poção, Escudo)">
            <button
              type="button"
              onClick={() => {
                setDungeonMode((v) => !v);
                startPreset(preset);
              }}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-none text-xs font-bold border-2 transition-colors whitespace-nowrap cursor-pointer ${
                dungeonMode
                  ? 'border-purple-300 bg-purple-600 text-white shadow-[2px_2px_0_0_#07080A]'
                  : 'border-[#44403C] bg-[#141211] text-[#A8A29E] hover:text-[#F5F5F4]'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Dungeon</span>
            </button>
          </AccessibleTooltip>
        </div>
      </div>

      {/* Dungeon Roguelike Status Strip */}
      {dungeonMode && (
        <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-none bg-[#1F122B] border-2 border-purple-400 shadow-[4px_4px_0_0_#07080A] text-xs">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 font-bold text-rose-300">
              {Array.from({ length: 3 }, (_, i) => (
                <Heart
                  key={i}
                  className={`w-3.5 h-3.5 ${i < hearts ? 'fill-rose-500 text-rose-400' : 'text-zinc-600'}`}
                />
              ))}
            </span>
            {hasShield && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-none bg-sky-950 border-2 border-sky-400 text-sky-300 font-bold text-[11px]">
                <Shield className="w-3 h-3" /> Escudo Ativo
              </span>
            )}
            <AccessibleTooltip content="Ative e clique em qualquer célula para revelar seguros e selar monstros numa área 3×3">
              <button
                type="button"
                disabled={radarCharges <= 0 || board.status !== 'playing'}
                onClick={() => setRadarActive((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-none border-2 text-[11px] font-bold transition cursor-pointer disabled:opacity-40 ${
                  radarActive
                    ? 'bg-cyan-400 text-zinc-950 border-cyan-200 animate-pulse shadow-[2px_2px_0_0_#07080A]'
                    : 'bg-[#0E242E] text-cyan-200 border-cyan-400 hover:bg-cyan-950'
                }`}
              >
                <Radar className="w-3.5 h-3.5" />
                Radar 3×3 ({radarCharges})
              </button>
            </AccessibleTooltip>
          </div>
          <span className="text-[11px] text-purple-200 font-bold">{dungeonLog}</span>
        </div>
      )}

      {/* Custom grid controls */}
      {preset === 'personalizado' && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-none bg-[#1B1918] border-2 border-[#57534E] shadow-[4px_4px_0_0_#07080A] text-xs text-[#E7E5E4]">
          <label className="flex items-center gap-1.5">
            <span className="text-[#A8A29E]">Linhas</span>
            <input
              type="number"
              min={5}
              max={24}
              value={customRows}
              onChange={(e) => setCustomRows(Number(e.target.value))}
              className="w-14 px-2 py-1 rounded-none bg-[#0D0C0B] border-2 border-[#44403C] tabular-nums"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-[#A8A29E]">Colunas</span>
            <input
              type="number"
              min={5}
              max={32}
              value={customCols}
              onChange={(e) => setCustomCols(Number(e.target.value))}
              className="w-14 px-2 py-1 rounded-none bg-[#0D0C0B] border-2 border-[#44403C] tabular-nums"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-[#A8A29E]">Minas</span>
            <input
              type="number"
              min={1}
              max={300}
              value={customMines}
              onChange={(e) => setCustomMines(Number(e.target.value))}
              className="w-16 px-2 py-1 rounded-none bg-[#0D0C0B] border-2 border-[#44403C] tabular-nums"
            />
          </label>
          <button
            type="button"
            onClick={() => startPreset('personalizado', customRows, customCols, customMines)}
            className="px-3 py-1 rounded-none bg-[#F59E0B] hover:bg-[#FBBF24] border-2 border-[#FEF3C7] text-[#1C1917] font-black shadow-[2px_2px_0_0_#07080A] cursor-pointer"
          >
            Aplicar grade
          </button>
        </div>
      )}

      {/* Tactical Radar LED HUD Strip */}
      <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-none bg-[#1F1D1B] border-2 border-[#785028] shadow-[4px_4px_0_0_#07080A]">
        <div className="flex items-center gap-2 px-3 py-1 rounded-none bg-[#080B0F] border-2 border-[#333A47] font-mono tabular-nums text-base font-black text-[#FB7185] shadow-[inset_2px_2px_0_#000]">
          <Bomb className="w-4 h-4 text-[#FB7185]" />
          <span aria-label="Minas restantes">{String(remainingMines).padStart(3, '0')}</span>
        </div>

        <button
          type="button"
          onClick={() => startPreset(preset)}
          aria-label="Reiniciar Menção Honrosa"
          title="Nova partida"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-none bg-[#292524] hover:bg-[#3A3533] border-2 border-[#78716C] text-xs font-black uppercase text-[#F5F5F4] shadow-[2px_2px_0_0_#07080A] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
          <span>
            {board.status === 'won'
              ? 'Vitória!'
              : board.status === 'lost'
                ? 'Explodiu'
                : 'Reiniciar'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFlagMode((v) => !v)}
          aria-pressed={flagMode}
          title="Alternar modo Bandeira / Abrir célula (ou use botão direito)"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none text-xs font-bold border-2 transition-colors cursor-pointer ${
            flagMode
              ? 'border-[#FBBF24] bg-[#B45309] text-[#FEF3C7] shadow-[2px_2px_0_0_#07080A]'
              : 'border-[#44403C] bg-[#141211] text-[#A8A29E] hover:text-[#F5F5F4]'
          }`}
        >
          {dungeonMode ? <Sparkles className="w-3.5 h-3.5 text-purple-300" /> : <Flag className="w-3.5 h-3.5" />}
          <span>{dungeonMode ? 'Selo Arcano' : 'Bandeira'}</span>
        </button>

        <div className="flex items-center gap-1.5 px-3 py-1 rounded-none bg-[#080B0F] border-2 border-[#333A47] font-mono tabular-nums text-base font-black text-[#4ADE80] shadow-[inset_2px_2px_0_#000]">
          <span className="w-2 h-2 bg-[#4ADE80] animate-pulse" aria-hidden="true" />
          <span aria-label="Tempo decorrido">{String(elapsedSec).padStart(3, '0')}s</span>
        </div>

        {board.status === 'ready' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-none bg-[#0F261A] border-2 border-[#4ADE80]/70 text-[#86EFAC] text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Zero Guess inicial
          </span>
        )}
      </div>

      {/* Victory / New Record Banner */}
      {board.status === 'won' && (
        <div className="px-4 py-2 rounded-none bg-[#0E271A] border-2 border-[#4ADE80] shadow-[4px_4px_0_0_#07080A] text-emerald-200 text-xs font-black flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-300" />
          <span>Campo limpo em {elapsedSec}s!</span>
          {justSetRecord && (
            <span className="px-2 py-0.5 rounded-none bg-amber-400 border border-[#1C1917] text-zinc-950 text-[10px] font-black uppercase">
              Novo Recorde!
            </span>
          )}
        </div>
      )}

      {/* Pixel-Art Bunker Tático Beveled Board Viewport */}
      <div className="max-w-full overflow-x-auto pb-2">
        <div
          role="grid"
          aria-label="Tabuleiro de Menção Honrosa"
          className="mine-anim-reduce relative inline-grid gap-0.5 p-3 rounded-none bg-[#161514] border-2 border-[#785028] shadow-[6px_6px_0_0_#07080A] select-none"
          style={{
            gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))`,
            animation: boardShaking ? 'mine-board-shake 340ms steps(4)' : undefined,
          }}
        >
          {/* Bunker corner bolts */}
          <span className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 bg-[#F59E0B]/70" />
          <span className="pointer-events-none absolute top-1 right-1 w-1.5 h-1.5 bg-[#F59E0B]/70" />
          <span className="pointer-events-none absolute bottom-1 left-1 w-1.5 h-1.5 bg-[#F59E0B]/70" />
          <span className="pointer-events-none absolute bottom-1 right-1 w-1.5 h-1.5 bg-[#F59E0B]/70" />

          {board.cells.map((row, rIdx) =>
            row.map((cell, cIdx) => {
              const key = `${rIdx}-${cIdx}`;
              const isChainBlasted = cell.isMine && chainDetonated.has(key);
              const revealedStyle = cell.exploded
                ? 'bg-[#DC2626] text-white border-[#FDE047] shadow-[inset_0_0_0_2px_#FB923C]'
                : isChainBlasted
                  ? 'bg-[#991B1B] text-white border-[#F87171]'
                  : cell.revealed
                    ? 'bg-[#0F1218] border-[#232936]'
                    : 'bg-[#363B46] hover:bg-[#444A58] border-t-[#6E778B] border-l-[#5E6678] border-b-[#171A21] border-r-[#1E222B] cursor-pointer active:bg-[#2A2E38]';

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCellClick(rIdx, cIdx)}
                  onDoubleClick={() => handleCellChord(rIdx, cIdx)}
                  onAuxClick={(e) => {
                    if (e.button === 1) {
                      e.preventDefault();
                      handleCellChord(rIdx, cIdx);
                    }
                  }}
                  onContextMenu={(e) => handleCellContextMenu(e, rIdx, cIdx)}
                  style={
                    isChainBlasted
                      ? { animation: 'mine-chain-blast 320ms steps(4) forwards' }
                      : undefined
                  }
                  aria-label={`Linha ${rIdx + 1} Coluna ${cIdx + 1}${
                    cell.revealed
                      ? cell.isMine
                        ? ' Mina'
                        : cell.adjacentMines > 0
                          ? ` ${cell.adjacentMines} minas vizinhas`
                          : ' Vazia'
                      : cell.mark === 'flag'
                        ? ' Bandeira'
                        : cell.mark === 'question'
                          ? ' Interrogação'
                          : ' Fechada'
                  }`}
                  className={`${cellSizeClass} rounded-none border-2 flex items-center justify-center font-black tabular-nums transition-colors ${revealedStyle}`}
                >
                  {cell.revealed ? (
                    cell.isMine ? (
                      dungeonMode ? (
                        <PixelSkullSvg />
                      ) : (
                        <PixelMineSvg blasted={Boolean(cell.exploded || isChainBlasted)} />
                      )
                    ) : cell.adjacentMines > 0 ? (
                      <span
                        className={`${NUMBER_COLORS[cell.adjacentMines] || ''} drop-shadow-[1px_1px_0_#000]`}
                      >
                        {cell.adjacentMines}
                      </span>
                    ) : dungeonMode && discoveredItems[key] ? (
                      <span className="text-[11px]" aria-hidden="true">
                        {discoveredItems[key] === 'radar'
                          ? '📡'
                          : discoveredItems[key] === 'potion'
                            ? '🧪'
                            : '🛡️'}
                      </span>
                    ) : null
                  ) : cell.mark === 'flag' ? (
                    dungeonMode ? (
                      <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
                    ) : (
                      <span
                        className="mine-anim-reduce inline-flex items-center justify-center"
                        style={{
                          animation:
                            'mine-flag-plant 200ms steps(4) forwards, mine-flag-wave 1.4s 220ms steps(2) infinite',
                          transformOrigin: '30% 85%',
                        }}
                      >
                        <PixelFlagSvg />
                      </span>
                    )
                  ) : cell.mark === 'question' ? (
                    <PixelQuestionSvg />
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      <p className="text-[11px] text-[#A8A29E] text-center">
        Clique esquerdo abre · Botão direito marca bandeira ou dúvida (?) · Duplo clique no número faz abertura rápida (Chording) · 1º clique sempre seguro (Zero Guess)
      </p>
    </div>
  );
}
