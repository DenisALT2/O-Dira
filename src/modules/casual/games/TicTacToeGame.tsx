import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Grid3X3,
  Grid2X2,
  Infinity as InfinityIcon,
  RotateCcw,
  Timer,
} from 'lucide-react';
import {
  applyBoltTicTacToeMove,
  checkTicTacToeWinner,
  pickTicTacToeBotMove,
  type TttCell,
  type TttDifficulty,
} from '../../../utils/casualGamesLogic';
import { casualSfx } from '../../../utils/casualAudio';

// ========================
// 10. JOGO DA VELHA PREMIUM (Neon Animado, Infinito c/ Indicação Clara, 3x3 & 4x4 (3 ou 4 em linha), IA Ajustável)
// ========================
type TttGridSize = 3 | 4;
type TttWinLength = 3 | 4;

interface TttResult {
  winner: 'X' | 'O' | 'empate' | null;
  line: number[] | null;
}

function buildWinningLines(size: TttGridSize, winLen: TttWinLength): number[][] {
  const lines: number[][] = [];
  // Rows
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size - winLen; c++) {
      const line: number[] = [];
      for (let k = 0; k < winLen; k++) line.push(r * size + (c + k));
      lines.push(line);
    }
  }
  // Cols
  for (let c = 0; c < size; c++) {
    for (let r = 0; r <= size - winLen; r++) {
      const line: number[] = [];
      for (let k = 0; k < winLen; k++) line.push((r + k) * size + c);
      lines.push(line);
    }
  }
  // Diagonal TL -> BR
  for (let r = 0; r <= size - winLen; r++) {
    for (let c = 0; c <= size - winLen; c++) {
      const line: number[] = [];
      for (let k = 0; k < winLen; k++) line.push((r + k) * size + (c + k));
      lines.push(line);
    }
  }
  // Diagonal TR -> BL
  for (let r = 0; r <= size - winLen; r++) {
    for (let c = winLen - 1; c < size; c++) {
      const line: number[] = [];
      for (let k = 0; k < winLen; k++) line.push((r + k) * size + (c - k));
      lines.push(line);
    }
  }
  return lines;
}

function evaluateBoard(board: TttCell[], size: TttGridSize, winLen: TttWinLength): TttResult {
  if (size === 3) {
    return checkTicTacToeWinner(board);
  }
  const lines = buildWinningLines(size, winLen);
  for (const line of lines) {
    const first = board[line[0]];
    if (first && line.every((idx) => board[idx] === first)) {
      return { winner: first, line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'empate', line: null };
  }
  return { winner: null, line: null };
}

function pick4x4BotMove(
  board: TttCell[],
  aiMark: 'X' | 'O',
  difficulty: TttDifficulty,
  winLen: TttWinLength
): number {
  const empty: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) empty.push(i);
  }
  if (empty.length === 0) return -1;

  const oppMark: 'X' | 'O' = aiMark === 'O' ? 'X' : 'O';
  const lines = buildWinningLines(4, winLen);

  // Easy: 55% random
  if (difficulty === 'facil' && Math.random() < 0.55) {
    return empty[Math.floor(Math.random() * empty.length)];
  }

  // 1. Immediate win
  for (const idx of empty) {
    const test = [...board];
    test[idx] = aiMark;
    if (evaluateBoard(test, 4, winLen).winner === aiMark) return idx;
  }

  // 2. Immediate block
  for (const idx of empty) {
    const test = [...board];
    test[idx] = oppMark;
    if (evaluateBoard(test, 4, winLen).winner === oppMark) return idx;
  }

  // Medium: 30% random after immediate checks
  if (difficulty === 'medio' && Math.random() < 0.3) {
    return empty[Math.floor(Math.random() * empty.length)];
  }

  // 3. Heuristic scoring across all candidate lines
  const centerBonus = new Set([5, 6, 9, 10]);
  let bestIdx = empty[0];
  let bestScore = -Infinity;

  for (const idx of empty) {
    let score = centerBonus.has(idx) ? 4 : 1;
    for (const line of lines) {
      if (!line.includes(idx)) continue;
      let aiCount = 0;
      let oppCount = 0;
      for (const cellIdx of line) {
        if (board[cellIdx] === aiMark) aiCount++;
        else if (board[cellIdx] === oppMark) oppCount++;
      }
      if (aiCount > 0 && oppCount > 0) continue;
      if (oppCount === 0) {
        score += (aiCount + 1) * (aiCount + 1) * 5;
      } else if (aiCount === 0) {
        score += oppCount * oppCount * 4;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }
  return bestIdx;
}

function getLineSvgCoords(line: number[], size: TttGridSize): [number, number, number, number] {
  const first = line[0];
  const last = line[line.length - 1];
  const cellSpan = 300 / size;
  const r1 = Math.floor(first / size);
  const c1 = first % size;
  const r2 = Math.floor(last / size);
  const c2 = last % size;
  return [
    c1 * cellSpan + cellSpan / 2,
    r1 * cellSpan + cellSpan / 2,
    c2 * cellSpan + cellSpan / 2,
    r2 * cellSpan + cellSpan / 2,
  ];
}

export function TicTacToePanel({ wins, onWin }: { wins: number; onWin: () => void }) {
  const [gridSize, setGridSize] = useState<TttGridSize>(3);
  const [winLen, setWinLen] = useState<TttWinLength>(3);
  const [board, setBoard] = useState<TttCell[]>(() => Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [vsBot, setVsBot] = useState(true);
  const [difficulty, setDifficulty] = useState<TttDifficulty>('imbativel');
  const [boltMode, setBoltMode] = useState(false);
  const [queueX, setQueueX] = useState<number[]>([]);
  const [queueO, setQueueO] = useState<number[]>([]);
  const [streak, setStreak] = useState(0);
  const [scores, setScores] = useState({ X: 0, O: 0, draws: 0 });

  const effectiveWinLen: TttWinLength = gridSize === 3 ? 3 : winLen;
  const maxBoltMarks = effectiveWinLen;

  const result = useMemo(
    () => evaluateBoard(board, gridSize, effectiveWinLen),
    [board, effectiveWinLen, gridSize]
  );

  const fadingIdx = useMemo(() => {
    if (!boltMode || result.winner) return null;
    const activeQ = turn === 'X' ? queueX : queueO;
    return activeQ.length >= maxBoltMarks ? activeQ[0] : null;
  }, [boltMode, maxBoltMarks, queueO, queueX, result.winner, turn]);

  const applyMove = useCallback(
    (idx: number, mark: 'X' | 'O') => {
      if (boltMode) {
        let nextBoard: TttCell[];
        let nextQX: number[];
        let nextQO: number[];

        if (gridSize === 3) {
          const next = applyBoltTicTacToeMove(board, queueX, queueO, idx, mark);
          nextBoard = next.board;
          nextQX = next.queueX;
          nextQO = next.queueO;
        } else {
          nextBoard = [...board];
          nextQX = [...queueX];
          nextQO = [...queueO];
          const activeQ = mark === 'X' ? nextQX : nextQO;
          if (activeQ.length >= maxBoltMarks) {
            const oldest = activeQ.shift()!;
            nextBoard[oldest] = null;
          }
          nextBoard[idx] = mark;
          activeQ.push(idx);
        }

        setBoard(nextBoard);
        setQueueX(nextQX);
        setQueueO(nextQO);
        const res = evaluateBoard(nextBoard, gridSize, effectiveWinLen);
        if (res.winner === 'X') {
          casualSfx.victory();
          setScores((s) => ({ ...s, X: s.X + 1 }));
          setStreak((st) => st + 1);
          onWin();
        } else if (res.winner === 'O') {
          casualSfx.defeat();
          setScores((s) => ({ ...s, O: s.O + 1 }));
          setStreak(0);
        } else {
          casualSfx.move();
          setTurn(mark === 'X' ? 'O' : 'X');
        }
        return;
      }

      const nextBoard = [...board];
      nextBoard[idx] = mark;
      setBoard(nextBoard);
      const res = evaluateBoard(nextBoard, gridSize, effectiveWinLen);
      if (res.winner === 'X') {
        casualSfx.victory();
        setScores((s) => ({ ...s, X: s.X + 1 }));
        setStreak((st) => st + 1);
        onWin();
      } else if (res.winner === 'O') {
        casualSfx.defeat();
        setScores((s) => ({ ...s, O: s.O + 1 }));
        setStreak(0);
      } else if (res.winner === 'empate') {
        casualSfx.switch();
        setScores((s) => ({ ...s, draws: s.draws + 1 }));
      } else {
        casualSfx.move();
        setTurn(mark === 'X' ? 'O' : 'X');
      }
    },
    [board, boltMode, effectiveWinLen, gridSize, maxBoltMarks, onWin, queueO, queueX]
  );

  // Bot move
  useEffect(() => {
    if (!vsBot || turn !== 'O' || result.winner) return;
    const timer = window.setTimeout(() => {
      const evalBoard = [...board];
      if (boltMode && queueO.length >= maxBoltMarks) {
        evalBoard[queueO[0]] = null;
      }
      const botIdx =
        gridSize === 3
          ? pickTicTacToeBotMove(evalBoard, 'O', difficulty)
          : pick4x4BotMove(evalBoard, 'O', difficulty, effectiveWinLen);
      if (botIdx !== -1 && board[botIdx] === null) {
        applyMove(botIdx, 'O');
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [
    applyMove,
    board,
    boltMode,
    difficulty,
    effectiveWinLen,
    gridSize,
    maxBoltMarks,
    queueO,
    result.winner,
    turn,
    vsBot,
  ]);

  const resetRound = (nextSize: TttGridSize = gridSize) => {
    setBoard(Array(nextSize * nextSize).fill(null));
    setQueueX([]);
    setQueueO([]);
    setTurn('X');
    casualSfx.click();
  };

  const strikeCoords = result.line ? getLineSvgCoords(result.line, gridSize) : null;

  return (
    <div className="w-full h-full flex items-center justify-center p-4 overflow-y-auto">
      <style>{`
        @keyframes ttt-draw-x {
          from { stroke-dashoffset: 110; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes ttt-draw-o {
          from { stroke-dashoffset: 140; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes ttt-strike-draw {
          from { stroke-dashoffset: 440; }
          to { stroke-dashoffset: 0; }
        }
      `}</style>

      <div className="w-full max-w-md rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-bold text-[var(--cg-ink)]">Jogo da Velha</h3>
            <p className="text-[11px] text-[var(--cg-ink-muted)]">
              {boltMode
                ? `Modo Infinito: máx. ${maxBoltMarks} peças por jogador`
                : `Tabuleiro ${gridSize}×${gridSize} · ${effectiveWinLen} em linha`}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-bold">
            {wins} vitórias · {streak}🔥
          </span>
        </div>

        {/* Grid Size & Win Length Controls */}
        <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
          <button
            type="button"
            onClick={() => {
              setGridSize(3);
              setWinLen(3);
              resetRound(3);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
              gridSize === 3
                ? 'bg-emerald-500 text-zinc-950 border-emerald-300'
                : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            3×3
          </button>

          <button
            type="button"
            onClick={() => {
              setGridSize(4);
              resetRound(4);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
              gridSize === 4
                ? 'bg-emerald-500 text-zinc-950 border-emerald-300'
                : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
            }`}
          >
            <Grid2X2 className="w-3.5 h-3.5" />
            4×4
          </button>

          {gridSize === 4 && (
            <div className="flex items-center gap-1 ml-1">
              {([3, 4] as TttWinLength[]).map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => {
                    setWinLen(len);
                    resetRound(4);
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    winLen === len
                      ? 'bg-amber-500 text-zinc-950 border-amber-300'
                      : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
                  }`}
                >
                  {len} em linha
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Mode & Difficulty Controls */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3.5">
          <button
            type="button"
            onClick={() => {
              setVsBot((v) => !v);
              resetRound();
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] cursor-pointer"
          >
            {vsBot ? 'vs IA' : '2P Local'}
          </button>

          <button
            type="button"
            onClick={() => {
              setBoltMode((b) => !b);
              resetRound();
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
              boltMode
                ? 'bg-violet-600 text-white border-violet-400'
                : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
            }`}
          >
            <InfinityIcon className="w-3.5 h-3.5" />
            Infinito
          </button>

          {vsBot &&
            (['facil', 'medio', 'imbativel'] as TttDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDifficulty(d);
                  resetRound();
                }}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                  difficulty === d
                    ? 'bg-sky-500 text-zinc-950 border-sky-300'
                    : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
                }`}
              >
                {d === 'facil' ? 'Fácil' : d === 'medio' ? 'Médio' : 'Imbatível'}
              </button>
            ))}
        </div>

        {/* Scoreboard */}
        <div className="grid grid-cols-3 gap-2 mb-3 text-center">
          <div className="rounded-xl bg-sky-500/10 border border-sky-500/25 py-1.5">
            <div className="text-[10px] text-sky-300 font-semibold">Você (X)</div>
            <div className="text-base font-black text-white">{scores.X}</div>
          </div>
          <div className="rounded-xl bg-zinc-800/70 border border-white/10 py-1.5">
            <div className="text-[10px] text-zinc-400 font-semibold">Empates</div>
            <div className="text-base font-black text-zinc-200">{scores.draws}</div>
          </div>
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 py-1.5">
            <div className="text-[10px] text-rose-300 font-semibold">{vsBot ? 'IA (O)' : 'P2 (O)'}</div>
            <div className="text-base font-black text-white">{scores.O}</div>
          </div>
        </div>

        {/* Explicit Infinite Mode Vanishing Warning */}
        {boltMode && fadingIdx !== null && !result.winner && (
          <div className="mb-3 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-200 text-[11px] font-semibold flex items-center justify-center gap-1.5">
            <Timer className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            <span>
              A peça <strong>{turn}</strong> destacada vai sumir na próxima jogada!
            </span>
          </div>
        )}

        {/* Interactive 3x3 or 4x4 Board with Animated Neon SVG Marks & Strike Line */}
        <div
          className={`relative mx-auto w-[300px] h-[300px] grid ${
            gridSize === 4 ? 'grid-cols-4 gap-2' : 'grid-cols-3 gap-2.5'
          }`}
        >
          {board.map((cell, idx) => {
            const isWinCell = result.line?.includes(idx);
            const isFading = fadingIdx === idx;
            return (
              <button
                key={idx}
                type="button"
                disabled={cell !== null || Boolean(result.winner) || (vsBot && turn === 'O')}
                onClick={() => applyMove(idx, turn)}
                className={`relative rounded-2xl border-2 flex items-center justify-center transition-all cursor-pointer ${
                  isWinCell
                    ? 'bg-emerald-500/20 border-emerald-400 scale-[1.03] shadow-[0_0_16px_rgba(52,211,153,0.35)]'
                    : isFading
                      ? 'bg-amber-500/10 border-dashed border-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.28)]'
                      : 'bg-[var(--cg-bg)] border-[var(--cg-border)] hover:border-sky-400/60'
                }`}
              >
                {cell === 'X' && (
                  <svg
                    viewBox="0 0 64 64"
                    className={`${gridSize === 4 ? 'w-10 h-10' : 'w-14 h-14'} ${
                      isFading ? 'opacity-50 animate-pulse' : ''
                    }`}
                    style={{
                      filter: 'drop-shadow(0 0 7px rgba(56, 189, 248, 0.85))',
                    }}
                  >
                    <path
                      d="M14 14 L50 50"
                      stroke="#38BDF8"
                      strokeWidth="7.5"
                      strokeLinecap="round"
                      strokeDasharray="110"
                      style={{ animation: 'ttt-draw-x 240ms ease-out forwards' }}
                    />
                    <path
                      d="M50 14 L14 50"
                      stroke="#7DD3FC"
                      strokeWidth="7.5"
                      strokeLinecap="round"
                      strokeDasharray="110"
                      style={{ animation: 'ttt-draw-x 280ms 70ms ease-out both' }}
                    />
                  </svg>
                )}
                {cell === 'O' && (
                  <svg
                    viewBox="0 0 64 64"
                    className={`${gridSize === 4 ? 'w-10 h-10' : 'w-14 h-14'} ${
                      isFading ? 'opacity-50 animate-pulse' : ''
                    }`}
                    style={{
                      filter: 'drop-shadow(0 0 7px rgba(244, 63, 94, 0.85))',
                    }}
                  >
                    <circle
                      cx="32"
                      cy="32"
                      r="20"
                      fill="none"
                      stroke="#FB7185"
                      strokeWidth="7.5"
                      strokeLinecap="round"
                      strokeDasharray="140"
                      style={{ animation: 'ttt-draw-o 300ms ease-out forwards' }}
                    />
                  </svg>
                )}

                {isFading && (
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-amber-400 text-zinc-950 text-[8px] font-black uppercase tracking-wider shadow whitespace-nowrap">
                    SUMIRÁ
                  </span>
                )}
              </button>
            );
          })}

          {strikeCoords && (
            <svg
              viewBox="0 0 300 300"
              className="pointer-events-none absolute inset-0 w-full h-full z-10"
              style={{ filter: 'drop-shadow(0 0 8px rgba(253, 224, 71, 0.9))' }}
            >
              <line
                x1={strikeCoords[0]}
                y1={strikeCoords[1]}
                x2={strikeCoords[2]}
                y2={strikeCoords[3]}
                stroke="#FDE047"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray="440"
                style={{ animation: 'ttt-strike-draw 340ms ease-out forwards' }}
              />
            </svg>
          )}
        </div>

        {/* Footer Status & Reset */}
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--cg-ink)]">
            {result.winner === 'X'
              ? 'Vitória do X!'
              : result.winner === 'O'
                ? vsBot
                  ? 'Vitória da IA!'
                  : 'Vitória do O!'
                : result.winner === 'empate'
                  ? 'Velha (Empate)!'
                  : `Vez de ${turn}`}
          </span>
          <button
            type="button"
            onClick={() => resetRound()}
            className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Jogar Novamente
          </button>
        </div>
      </div>
    </div>
  );
}

export default TicTacToePanel;
