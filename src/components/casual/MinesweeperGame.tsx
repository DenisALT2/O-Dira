import { useCallback, useEffect, useState, type MouseEvent } from 'react';
import { Bomb, Flag, HelpCircle, RotateCcw, Sliders, Trophy } from 'lucide-react';
import {
  chordCell,
  clampCustomMinesweeperConfig,
  createEmptyMinesweeperBoard,
  cycleCellMark,
  MINESWEEPER_PRESETS,
  revealCell,
  type MinesweeperBoardState,
  type MinesweeperPresetId,
} from '../../utils/minesweeperLogic';

interface MinesweeperGameProps {
  records: {
    iniciante: number | null;
    intermediario: number | null;
    experiente: number | null;
  };
  onNewRecord: (preset: 'iniciante' | 'intermediario' | 'experiente', seconds: number) => void;
}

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

function playMineAudio(kind: 'open' | 'flag' | 'win' | 'boom') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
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
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.35);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.start(now);
      osc.stop(now + 0.38);
    }
    setTimeout(() => void ctx.close(), 600);
  } catch {
    // Audio optional
  }
}

export function MinesweeperGame({ records, onNewRecord }: MinesweeperGameProps) {
  const [preset, setPreset] = useState<MinesweeperPresetId>('iniciante');
  const [customRows, setCustomRows] = useState(12);
  const [customCols, setCustomCols] = useState(14);
  const [customMines, setCustomMines] = useState(25);
  const [flagMode, setFlagMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [board, setBoard] = useState<MinesweeperBoardState>(() =>
    createEmptyMinesweeperBoard(9, 9, 10)
  );

  const startPreset = useCallback(
    (nextPreset: MinesweeperPresetId, rows?: number, cols?: number, mines?: number) => {
      setPreset(nextPreset);
      setElapsedSec(0);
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
    [customRows, customCols, customMines]
  );

  // Running timer while actively playing
  useEffect(() => {
    if (board.status !== 'playing') return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => Math.min(999, s + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [board.status]);

  // Trigger record callback upon win
  const handleStatusTransition = useCallback(
    (prevStatus: MinesweeperBoardState['status'], next: MinesweeperBoardState) => {
      if (prevStatus !== 'won' && next.status === 'won') {
        playMineAudio('win');
        if (preset !== 'personalizado') {
          const cur = records[preset];
          if (cur === null || elapsedSec < cur) {
            onNewRecord(preset, Math.max(1, elapsedSec));
          }
        }
      } else if (prevStatus !== 'lost' && next.status === 'lost') {
        playMineAudio('boom');
      }
    },
    [elapsedSec, onNewRecord, preset, records]
  );

  const handleCellClick = (r: number, c: number) => {
    if (flagMode) {
      setBoard((prev) => {
        playMineAudio('flag');
        return cycleCellMark(prev, r, c);
      });
      return;
    }
    setBoard((prev) => {
      const next = revealCell(prev, r, c);
      if (next !== prev) {
        if (next.status === 'playing') playMineAudio('open');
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
      {/* Compact Preset & Custom Controls */}
      <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {MINESWEEPER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => startPreset(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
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
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              preset === 'personalizado'
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Personalizado</span>
          </button>
        </div>

        {/* Records strip */}
        <div className="flex items-center gap-3 text-xs text-[var(--cg-ink-muted)] tabular-nums">
          <Trophy className="w-3.5 h-3.5 text-amber-400" />
          <span>Inic: {records.iniciante ? `${records.iniciante}s` : '—'}</span>
          <span aria-hidden="true">·</span>
          <span>Inter: {records.intermediario ? `${records.intermediario}s` : '—'}</span>
          <span aria-hidden="true">·</span>
          <span>Exp: {records.experiente ? `${records.experiente}s` : '—'}</span>
        </div>
      </div>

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
            className="px-3 py-1 rounded-lg bg-[var(--cg-accent)] text-white font-medium hover:bg-[var(--cg-accent-hover)]"
          >
            Aplicar grade
          </button>
        </div>
      )}

      {/* Clean Unified Digital LED HUD Strip */}
      <div className="flex items-center gap-4 px-5 py-2.5 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] shadow-sm">
        <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-[#090D14] border border-[#1E2736] font-mono tabular-nums text-base font-bold text-rose-400 shadow-inner">
          <Bomb className="w-4 h-4 text-rose-400" />
          <span aria-label="Minas restantes">{String(remainingMines).padStart(3, '0')}</span>
        </div>

        <button
          type="button"
          onClick={() => startPreset(preset)}
          aria-label="Reiniciar Campo Minado"
          title="Nova partida"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--cg-surface-soft)] hover:bg-[var(--cg-border)] border border-[var(--cg-border)] text-xs font-semibold transition-colors shadow-xs"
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
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
            flagMode
              ? 'border-amber-500 bg-amber-500/20 text-amber-300'
              : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
          }`}
        >
          <Flag className="w-3.5 h-3.5" />
          <span>Bandeira</span>
        </button>

        <div className="px-3 py-1 rounded-lg bg-[#090D14] border border-[#1E2736] font-mono tabular-nums text-base font-bold text-sky-400 shadow-inner">
          <span aria-label="Tempo decorrido">{String(elapsedSec).padStart(3, '0')}s</span>
        </div>
      </div>

      {/* Tactile 3D Beveled Board Viewport */}
      <div className="max-w-full overflow-x-auto pb-2">
        <div
          role="grid"
          aria-label="Tabuleiro de Campo Minado"
          className="inline-grid gap-1 p-3 rounded-2xl bg-[#0D1119] border border-[#242C3D] shadow-xl select-none"
          style={{
            gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))`,
          }}
        >
          {board.cells.map((row, rIdx) =>
            row.map((cell, cIdx) => {
              const revealedStyle = cell.exploded
                ? 'bg-[radial-gradient(circle,#EF4444_0%,#991B1B_80%)] text-white border-rose-400 shadow-[0_0_12px_rgba(239,68,68,0.55)]'
                : cell.revealed
                  ? 'bg-[#111622] border-[#1D2433] shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]'
                  : 'bg-gradient-to-b from-[#252E42] to-[#1A2130] hover:from-[#2D3850] hover:to-[#212A3D] border-t-[#3C4A66] border-l-[#36435E] border-b-[#0E131D] border-r-[#111724] cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] active:translate-y-[0.5px]';
              return (
                <button
                  key={`${rIdx}-${cIdx}`}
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
                      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="12" cy="12" r="6" fill="#0F172A" stroke="#F43F5E" strokeWidth="1.5" />
                        <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke="#F43F5E" strokeWidth="1.8" strokeLinecap="round" />
                        <circle cx="10" cy="10" r="1.6" fill="#FFFFFF" opacity="0.85" />
                      </svg>
                    ) : cell.adjacentMines > 0 ? (
                      <span className={`${NUMBER_COLORS[cell.adjacentMines] || ''} drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]`}>
                        {cell.adjacentMines}
                      </span>
                    ) : null
                  ) : cell.mark === 'flag' ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M6 21V4" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" />
                      <path d="M7 4.5L19 9L7 13.5Z" fill="#F43F5E" stroke="#FB7185" strokeWidth="1" />
                      <rect x="4" y="19.5" width="7" height="2" rx="1" fill="#94A3B8" />
                    </svg>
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
        Clique esquerdo abre · Botão direito marca bandeira ou dúvida (?) · Duplo clique no número faz abertura rápida (Chording) · 1º clique sempre seguro
      </p>
    </div>
  );
}
