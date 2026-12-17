import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  Bomb,
  Flag,
  Heart,
  HelpCircle,
  Radar,
  RotateCcw,
  Shield,
  ShieldCheck,
  Skull,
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
}

const MINESWEEPER_RECORDS_STORAGE_KEY = 'odira_minesweeper_records_v1';

const NUMBER_COLORS: Record<number, string> = {
  1: 'text-sky-400',
  2: 'text-emerald-400',
  3: 'text-rose-400',
  4: 'text-indigo-400',
  5: 'text-amber-400',
  6: 'text-cyan-400',
  7: 'text-fuchsia-400',
  8: 'text-slate-300',
};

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

export function MinesweeperGame({ records, onNewRecord }: MinesweeperGameProps) {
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
    [effectiveRecords, elapsedSec, onNewRecord, playMineAudio, preset, triggerChainExplosion]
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
    <div className="h-full overflow-y-auto px-4 py-5 flex flex-col items-center gap-4">
      <style>{`
        @keyframes mine-flag-plant {
          0% { transform: translateY(-6px) scale(0.65) rotate(-14deg); opacity: 0; }
          65% { transform: translateY(0) scale(1.14) rotate(5deg); opacity: 1; }
          100% { transform: translateY(0) scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes mine-flag-wave {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(4deg); }
        }
        @keyframes mine-chain-blast {
          0% { transform: scale(0.75); box-shadow: 0 0 0 0 rgba(251, 146, 60, 0.95); }
          45% { transform: scale(1.16); box-shadow: 0 0 18px 4px rgba(239, 68, 68, 0.85); }
          100% { transform: scale(1); box-shadow: 0 0 8px 1px rgba(239, 68, 68, 0.45); }
        }
        @keyframes mine-board-shake {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(-4px, 2px); }
          40% { transform: translate(4px, -3px); }
          60% { transform: translate(-3px, -2px); }
          80% { transform: translate(3px, 2px); }
        }
      `}</style>

      {/* Compact Preset & Custom Controls */}
      <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {MINESWEEPER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => startPreset(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                preset === p.id
                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => startPreset('personalizado')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
              preset === 'personalizado'
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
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
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap cursor-pointer ${
                dungeonMode
                  ? 'border-purple-400 bg-purple-600 text-white shadow-sm'
                  : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Dungeon</span>
            </button>
          </AccessibleTooltip>
        </div>

        {/* Records strip */}
        <div className="flex items-center gap-2.5 text-xs text-[var(--cg-ink-muted)] tabular-nums">
          <Trophy className="w-3.5 h-3.5 text-amber-400" />
          <span>Inic: {effectiveRecords.iniciante ? `${effectiveRecords.iniciante}s` : '—'}</span>
          <span aria-hidden="true">·</span>
          <span>Inter: {effectiveRecords.intermediario ? `${effectiveRecords.intermediario}s` : '—'}</span>
          <span aria-hidden="true">·</span>
          <span>Exp: {effectiveRecords.experiente ? `${effectiveRecords.experiente}s` : '—'}</span>
        </div>
      </div>

      {/* Dungeon Roguelike Status Strip */}
      {dungeonMode && (
        <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-xl bg-purple-950/40 border border-purple-500/35 text-xs">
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
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-300 font-bold text-[11px]">
                <Shield className="w-3 h-3" /> Escudo Ativo
              </span>
            )}
            <AccessibleTooltip content="Ative e clique em qualquer célula para revelar seguros e selar monstros numa área 3×3">
              <button
                type="button"
                disabled={radarCharges <= 0 || board.status !== 'playing'}
                onClick={() => setRadarActive((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer disabled:opacity-40 ${
                  radarActive
                    ? 'bg-cyan-400 text-zinc-950 border-cyan-200 animate-pulse'
                    : 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40 hover:bg-cyan-500/25'
                }`}
              >
                <Radar className="w-3.5 h-3.5" />
                Radar 3×3 ({radarCharges})
              </button>
            </AccessibleTooltip>
          </div>
          <span className="text-[11px] text-purple-200/90 font-medium">{dungeonLog}</span>
        </div>
      )}

      {/* Custom grid controls */}
      {preset === 'personalizado' && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-xs">
          <label className="flex items-center gap-1.5">
            <span className="text-[var(--cg-ink-muted)]">Linhas</span>
            <input
              type="number"
              min={5}
              max={24}
              value={customRows}
              onChange={(e) => setCustomRows(Number(e.target.value))}
              className="w-14 px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] tabular-nums"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-[var(--cg-ink-muted)]">Colunas</span>
            <input
              type="number"
              min={5}
              max={32}
              value={customCols}
              onChange={(e) => setCustomCols(Number(e.target.value))}
              className="w-14 px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] tabular-nums"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-[var(--cg-ink-muted)]">Minas</span>
            <input
              type="number"
              min={1}
              max={300}
              value={customMines}
              onChange={(e) => setCustomMines(Number(e.target.value))}
              className="w-16 px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] tabular-nums"
            />
          </label>
          <button
            type="button"
            onClick={() => startPreset('personalizado', customRows, customCols, customMines)}
            className="px-3 py-1 rounded-lg bg-[var(--cg-accent)] text-white font-medium hover:bg-[var(--cg-accent-hover)] cursor-pointer"
          >
            Aplicar grade
          </button>
        </div>
      )}

      {/* Clean Unified Digital LED HUD Strip */}
      <div className="flex flex-wrap items-center justify-center gap-3 px-5 py-2.5 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] shadow-sm">
        <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-[#090D14] border border-[#1E2736] font-mono tabular-nums text-base font-bold text-rose-400 shadow-inner">
          <Bomb className="w-4 h-4 text-rose-400" />
          <span aria-label="Minas restantes">{String(remainingMines).padStart(3, '0')}</span>
        </div>

        <button
          type="button"
          onClick={() => startPreset(preset)}
          aria-label="Reiniciar Menção Honrosa"
          title="Nova partida"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--cg-surface-soft)] hover:bg-[var(--cg-border)] border border-[var(--cg-border)] text-xs font-semibold transition-colors shadow-xs cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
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
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
            flagMode
              ? 'border-amber-500 bg-amber-500/20 text-amber-300'
              : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
          }`}
        >
          {dungeonMode ? <Sparkles className="w-3.5 h-3.5 text-purple-300" /> : <Flag className="w-3.5 h-3.5" />}
          <span>{dungeonMode ? 'Selo Arcano' : 'Bandeira'}</span>
        </button>

        <div className="px-3 py-1 rounded-lg bg-[#090D14] border border-[#1E2736] font-mono tabular-nums text-base font-bold text-sky-400 shadow-inner">
          <span aria-label="Tempo decorrido">{String(elapsedSec).padStart(3, '0')}s</span>
        </div>

        {board.status === 'ready' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Zero Guess inicial
          </span>
        )}
      </div>

      {/* Victory / New Record Banner */}
      {board.status === 'won' && (
        <div className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-emerald-200 text-xs font-bold flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-300" />
          <span>Campo limpo em {elapsedSec}s!</span>
          {justSetRecord && (
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-zinc-950 text-[10px] font-black uppercase">
              Novo Recorde!
            </span>
          )}
        </div>
      )}

      {/* Tactile 3D Beveled Board Viewport */}
      <div className="max-w-full overflow-x-auto pb-2">
        <div
          role="grid"
          aria-label="Tabuleiro de Menção Honrosa"
          className="inline-grid gap-1 p-3 rounded-2xl bg-[#0D1119] border border-[#242C3D] shadow-xl select-none"
          style={{
            gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))`,
            animation: boardShaking ? 'mine-board-shake 340ms ease-in-out' : undefined,
          }}
        >
          {board.cells.map((row, rIdx) =>
            row.map((cell, cIdx) => {
              const key = `${rIdx}-${cIdx}`;
              const isChainBlasted = cell.isMine && chainDetonated.has(key);
              const revealedStyle = cell.exploded
                ? 'bg-[radial-gradient(circle,#FB923C_0%,#EF4444_45%,#991B1B_90%)] text-white border-amber-300 shadow-[0_0_16px_rgba(239,68,68,0.75)]'
                : isChainBlasted
                  ? 'bg-[radial-gradient(circle,#F87171_0%,#B91C1C_75%)] text-white border-rose-400'
                  : cell.revealed
                    ? 'bg-[#111622] border-[#1D2433] shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]'
                    : 'bg-gradient-to-b from-[#2A354B] to-[#1B2333] hover:from-[#33405A] hover:to-[#222C40] border-t-[#475778] border-l-[#3E4D6B] border-b-[#0D121C] border-r-[#111724] cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_1px_2px_rgba(0,0,0,0.4)] active:translate-y-[0.5px]';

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
                      ? { animation: 'mine-chain-blast 380ms cubic-bezier(0.22, 1, 0.36, 1) forwards' }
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
                  className={`${cellSizeClass} rounded-md border flex items-center justify-center font-extrabold tabular-nums transition-all ${revealedStyle}`}
                >
                  {cell.revealed ? (
                    cell.isMine ? (
                      dungeonMode ? (
                        <Skull className="w-4 h-4 text-rose-300 drop-shadow-[0_0_6px_rgba(244,63,94,0.85)]" />
                      ) : (
                        <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                          <circle
                            cx="12"
                            cy="12"
                            r="6"
                            fill="#0F172A"
                            stroke={isChainBlasted ? '#FDE047' : '#F43F5E'}
                            strokeWidth="1.5"
                          />
                          <path
                            d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"
                            stroke={isChainBlasted ? '#FDE047' : '#F43F5E'}
                            strokeWidth="1.8"
                            strokeLinecap="round"
                          />
                          <circle cx="10" cy="10" r="1.6" fill="#FFFFFF" opacity="0.9" />
                        </svg>
                      )
                    ) : cell.adjacentMines > 0 ? (
                      <span
                        className={`${NUMBER_COLORS[cell.adjacentMines] || ''} drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]`}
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
                      <Sparkles className="w-3.5 h-3.5 text-fuchsia-300 drop-shadow-[0_0_6px_rgba(217,70,239,0.85)]" />
                    ) : (
                      <span
                        className="inline-flex items-center justify-center"
                        style={{
                          animation:
                            'mine-flag-plant 240ms cubic-bezier(0.22, 1, 0.36, 1) forwards, mine-flag-wave 1.8s 260ms ease-in-out infinite',
                          transformOrigin: '30% 85%',
                        }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 21V4" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" />
                          <path d="M7 4.5L19 9L7 13.5Z" fill="#F43F5E" stroke="#FB7185" strokeWidth="1" />
                          <rect x="4" y="19.5" width="7" height="2" rx="1" fill="#94A3B8" />
                        </svg>
                      </span>
                    )
                  ) : cell.mark === 'question' ? (
                    <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      <p className="text-[11px] text-[var(--cg-ink-muted)] text-center">
        Clique esquerdo abre · Botão direito marca bandeira ou dúvida (?) · Duplo clique no número faz abertura rápida (Chording) · 1º clique sempre seguro (Zero Guess)
      </p>
    </div>
  );
}
