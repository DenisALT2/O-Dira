import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Grid3X3,
  Grid2X2,
  Infinity as InfinityIcon,
  Layers,
  LayoutGrid,
  RotateCcw,
  Timer,
} from 'lucide-react';
import {
  applyBoltTicTacToeMove,
  checkTicTacToeWinner,
  pickTicTacToeBotMove,
  type TttCell,
  type TttDifficulty,
} from '../../../../shared/utils/casualGamesLogic';
import { casualSfx } from '../../../../shared/utils/casualAudio';
import { AccessibleTooltip } from '../../../../shared/ui';

// ========================
// 10. JOGO DA VELHA PREMIUM (Clássico 3x3/4x4, Infinito, Ultimate 9x9, Engole-Peça P/M/G)
// ========================
type TttGridSize = 3 | 4;
type TttWinLength = 3 | 4;
type TttVariant = 'classic' | 'ultimate' | 'gobblet';
type GobbletSize = 1 | 2 | 3;

interface GobbletPiece {
  owner: 'X' | 'O';
  size: GobbletSize;
}

type GobbletReserve = Record<GobbletSize, number>;

const GOBBLET_LABELS: Record<GobbletSize, string> = { 1: 'P', 2: 'M', 3: 'G' };

function createInitialReserve(): GobbletReserve {
  return { 1: 3, 2: 3, 3: 2 };
}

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
    const res = checkTicTacToeWinner(board);
    return { winner: res.winner, line: res.line ?? null };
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
  const [variant, setVariant] = useState<TttVariant>('classic');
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

  // Ultimate Tic-Tac-Toe state
  const [ultBoards, setUltBoards] = useState<TttCell[][]>(() =>
    Array.from({ length: 9 }, () => Array<TttCell>(9).fill(null))
  );
  const [ultMacro, setUltMacro] = useState<('X' | 'O' | 'empate' | null)[]>(() =>
    Array(9).fill(null)
  );
  const [activeSubBoard, setActiveSubBoard] = useState<number | null>(null);

  // Engole-Peça (Gobblet) state
  const [gobbletBoard, setGobbletBoard] = useState<(GobbletPiece | null)[]>(() =>
    Array(9).fill(null)
  );
  const [reserveX, setReserveX] = useState<GobbletReserve>(createInitialReserve);
  const [reserveO, setReserveO] = useState<GobbletReserve>(createInitialReserve);
  const [selectedSize, setSelectedSize] = useState<GobbletSize>(2);

  const effectiveWinLen: TttWinLength = gridSize === 3 ? 3 : winLen;
  const maxBoltMarks = effectiveWinLen;

  const classicResult = useMemo(
    () => evaluateBoard(board, gridSize, effectiveWinLen),
    [board, effectiveWinLen, gridSize]
  );

  const ultResult = useMemo<TttResult>(() => {
    const macroAsCells: TttCell[] = ultMacro.map((m) => (m === 'X' || m === 'O' ? m : null));
    const res = evaluateBoard(macroAsCells, 3, 3);
    if (res.winner === 'X' || res.winner === 'O') return res;
    if (ultMacro.every((m) => m !== null)) return { winner: 'empate', line: null };
    return { winner: null, line: null };
  }, [ultMacro]);

  const gobbletResult = useMemo<TttResult>(() => {
    const flat: TttCell[] = gobbletBoard.map((p) => (p ? p.owner : null));
    const res = evaluateBoard(flat, 3, 3);
    if (res.winner === 'X' || res.winner === 'O') return res;
    const xCanPlay = ([1, 2, 3] as GobbletSize[]).some(
      (s) => reserveX[s] > 0 && gobbletBoard.some((c) => !c || c.size < s)
    );
    const oCanPlay = ([1, 2, 3] as GobbletSize[]).some(
      (s) => reserveO[s] > 0 && gobbletBoard.some((c) => !c || c.size < s)
    );
    if (!xCanPlay && !oCanPlay) return { winner: 'empate', line: null };
    return { winner: null, line: null };
  }, [gobbletBoard, reserveO, reserveX]);

  const result: TttResult =
    variant === 'ultimate' ? ultResult : variant === 'gobblet' ? gobbletResult : classicResult;

  const fadingIdx = useMemo(() => {
    if (variant !== 'classic' || !boltMode || result.winner) return null;
    const activeQ = turn === 'X' ? queueX : queueO;
    return activeQ.length >= maxBoltMarks ? activeQ[0] : null;
  }, [boltMode, maxBoltMarks, queueO, queueX, result.winner, turn, variant]);

  const finishOutcome = useCallback(
    (winner: 'X' | 'O' | 'empate' | null, nextTurn: 'X' | 'O') => {
      if (winner === 'X') {
        casualSfx.victory();
        setScores((s) => ({ ...s, X: s.X + 1 }));
        setStreak((st) => st + 1);
        onWin();
      } else if (winner === 'O') {
        casualSfx.defeat();
        setScores((s) => ({ ...s, O: s.O + 1 }));
        setStreak(0);
      } else if (winner === 'empate') {
        casualSfx.switch();
        setScores((s) => ({ ...s, draws: s.draws + 1 }));
      } else {
        casualSfx.move();
        setTurn(nextTurn);
      }
    },
    [onWin]
  );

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
        finishOutcome(res.winner, mark === 'X' ? 'O' : 'X');
        return;
      }

      const nextBoard = [...board];
      nextBoard[idx] = mark;
      setBoard(nextBoard);
      const res = evaluateBoard(nextBoard, gridSize, effectiveWinLen);
      finishOutcome(res.winner, mark === 'X' ? 'O' : 'X');
    },
    [board, boltMode, effectiveWinLen, finishOutcome, gridSize, maxBoltMarks, queueO, queueX]
  );

  const applyUltimateMove = useCallback(
    (subIdx: number, cellIdx: number, mark: 'X' | 'O') => {
      if (ultResult.winner) return;
      if (activeSubBoard !== null && activeSubBoard !== subIdx) return;
      if (ultMacro[subIdx] !== null || ultBoards[subIdx][cellIdx] !== null) return;

      const nextBoards = ultBoards.map((b, i) =>
        i === subIdx ? b.map((c, j) => (j === cellIdx ? mark : c)) : b
      );
      const subEval = evaluateBoard(nextBoards[subIdx], 3, 3);
      const nextMacro = [...ultMacro];
      if (subEval.winner) {
        nextMacro[subIdx] = subEval.winner;
      }

      setUltBoards(nextBoards);
      setUltMacro(nextMacro);
      setActiveSubBoard(nextMacro[cellIdx] === null ? cellIdx : null);

      const macroCells: TttCell[] = nextMacro.map((m) => (m === 'X' || m === 'O' ? m : null));
      const macroEval = evaluateBoard(macroCells, 3, 3);
      const finalWinner =
        macroEval.winner === 'X' || macroEval.winner === 'O'
          ? macroEval.winner
          : nextMacro.every((m) => m !== null)
            ? 'empate'
            : null;
      finishOutcome(finalWinner, mark === 'X' ? 'O' : 'X');
    },
    [activeSubBoard, finishOutcome, ultBoards, ultMacro, ultResult.winner]
  );

  const applyGobbletMove = useCallback(
    (idx: number, mark: 'X' | 'O', size: GobbletSize) => {
      if (gobbletResult.winner) return;
      const reserve = mark === 'X' ? reserveX : reserveO;
      if (reserve[size] <= 0) return;
      const existing = gobbletBoard[idx];
      if (existing && existing.size >= size) return;

      const nextBoard = [...gobbletBoard];
      nextBoard[idx] = { owner: mark, size };
      setGobbletBoard(nextBoard);
      if (mark === 'X') {
        const nextRes = { ...reserveX, [size]: reserveX[size] - 1 };
        setReserveX(nextRes);
        if (nextRes[size] === 0) {
          const fallback = ([3, 2, 1] as GobbletSize[]).find((s) => nextRes[s] > 0);
          if (fallback) setSelectedSize(fallback);
        }
      } else {
        setReserveO((prev) => ({ ...prev, [size]: prev[size] - 1 }));
      }

      const flat: TttCell[] = nextBoard.map((p) => (p ? p.owner : null));
      const res = evaluateBoard(flat, 3, 3);
      finishOutcome(res.winner === 'X' || res.winner === 'O' ? res.winner : null, mark === 'X' ? 'O' : 'X');
    },
    [finishOutcome, gobbletBoard, gobbletResult.winner, reserveO, reserveX]
  );

  // Bot move (Classic, Ultimate & Gobblet)
  useEffect(() => {
    if (!vsBot || turn !== 'O' || result.winner) return;
    const timer = window.setTimeout(() => {
      if (variant === 'classic') {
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
        return;
      }

      if (variant === 'ultimate') {
        const allowedSubs =
          activeSubBoard !== null && ultMacro[activeSubBoard] === null
            ? [activeSubBoard]
            : ultMacro.map((m, i) => (m === null ? i : -1)).filter((i) => i >= 0);
        if (allowedSubs.length === 0) return;
        let chosenSub = allowedSubs[0];
        let chosenCell = -1;
        for (const sub of allowedSubs) {
          const move = pickTicTacToeBotMove(ultBoards[sub], 'O', difficulty);
          if (move !== -1) {
            chosenSub = sub;
            chosenCell = move;
            const test = [...ultBoards[sub]];
            test[move] = 'O';
            if (evaluateBoard(test, 3, 3).winner === 'O') break;
          }
        }
        if (chosenCell !== -1) {
          applyUltimateMove(chosenSub, chosenCell, 'O');
        }
        return;
      }

      if (variant === 'gobblet') {
        const moves: Array<{ idx: number; size: GobbletSize; score: number }> = [];
        for (const size of [1, 2, 3] as GobbletSize[]) {
          if (reserveO[size] <= 0) continue;
          for (let idx = 0; idx < 9; idx++) {
            const cur = gobbletBoard[idx];
            if (cur && cur.size >= size) continue;
            const testFlat: TttCell[] = gobbletBoard.map((p, i) =>
              i === idx ? 'O' : p ? p.owner : null
            );
            let score = idx === 4 ? 4 : 1;
            if (cur && cur.owner === 'X') score += 5;
            if (evaluateBoard(testFlat, 3, 3).winner === 'O') score += 100;
            // Check if X would win here
            const blockFlat: TttCell[] = gobbletBoard.map((p, i) =>
              i === idx ? 'X' : p ? p.owner : null
            );
            if (!cur && evaluateBoard(blockFlat, 3, 3).winner === 'X') score += 45;
            moves.push({ idx, size, score: score + Math.random() * 2 });
          }
        }
        if (moves.length > 0) {
          moves.sort((a, b) => b.score - a.score);
          const pick = difficulty === 'facil' && moves.length > 1 ? moves[Math.floor(Math.random() * Math.min(4, moves.length))] : moves[0];
          applyGobbletMove(pick.idx, 'O', pick.size);
        }
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [
    activeSubBoard,
    applyGobbletMove,
    applyMove,
    applyUltimateMove,
    board,
    boltMode,
    difficulty,
    effectiveWinLen,
    gobbletBoard,
    gridSize,
    maxBoltMarks,
    queueO,
    reserveO,
    result.winner,
    turn,
    ultBoards,
    ultMacro,
    variant,
    vsBot,
  ]);

  const resetRound = (nextSize: TttGridSize = gridSize) => {
    setBoard(Array(nextSize * nextSize).fill(null));
    setQueueX([]);
    setQueueO([]);
    setUltBoards(Array.from({ length: 9 }, () => Array<TttCell>(9).fill(null)));
    setUltMacro(Array(9).fill(null));
    setActiveSubBoard(null);
    setGobbletBoard(Array(9).fill(null));
    setReserveX(createInitialReserve());
    setReserveO(createInitialReserve());
    setSelectedSize(2);
    setTurn('X');
    casualSfx.click();
  };

  const strikeCoords =
    variant === 'classic' && result.line ? getLineSvgCoords(result.line, gridSize) : null;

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

      <div className="w-full max-w-md rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4 shadow-xl">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div>
            <h3 className="text-base font-bold text-[var(--cg-ink)]">Asilo</h3>
            <p className="text-[11px] text-[var(--cg-ink-muted)]">
              {variant === 'ultimate'
                ? 'Ultimate 9×9: jogue no sub-tabuleiro indicado pela última jogada'
                : variant === 'gobblet'
                  ? 'Engole-Peça: peças maiores (P < M < G) cobrem peças menores'
                  : boltMode
                    ? `Modo Infinito: máx. ${maxBoltMarks} peças por jogador`
                    : `Tabuleiro ${gridSize}×${gridSize} · ${effectiveWinLen} em linha`}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-bold shrink-0">
            {wins} vitórias · {streak}🔥
          </span>
        </div>

        {/* Variant & Grid Controls */}
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          <AccessibleTooltip content="Asilo clássico 3×3 ou 4×4">
            <button
              type="button"
              onClick={() => {
                setVariant('classic');
                setGridSize(3);
                setWinLen(3);
                resetRound(3);
              }}
              className={`px-2 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                variant === 'classic' && gridSize === 3
                  ? 'bg-emerald-500 text-zinc-950 border-emerald-300'
                  : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              3×3
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Tabuleiro expandido 4×4">
            <button
              type="button"
              onClick={() => {
                setVariant('classic');
                setGridSize(4);
                resetRound(4);
              }}
              className={`px-2 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                variant === 'classic' && gridSize === 4
                  ? 'bg-emerald-500 text-zinc-950 border-emerald-300'
                  : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
              }`}
            >
              <Grid2X2 className="w-3.5 h-3.5" />
              4×4
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Ultimate Tic-Tac-Toe: 9 tabuleiros internos interligados">
            <button
              type="button"
              onClick={() => {
                setVariant('ultimate');
                resetRound(3);
              }}
              className={`px-2 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                variant === 'ultimate'
                  ? 'bg-fuchsia-500 text-white border-fuchsia-300'
                  : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Ultimate
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Modo Engole-Peça: peças P, M e G podem cobrir peças menores">
            <button
              type="button"
              onClick={() => {
                setVariant('gobblet');
                resetRound(3);
              }}
              className={`px-2 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                variant === 'gobblet'
                  ? 'bg-amber-500 text-zinc-950 border-amber-300'
                  : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Engole-Peça
            </button>
          </AccessibleTooltip>

          {variant === 'classic' && gridSize === 4 && (
            <div className="flex items-center gap-1">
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
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          <button
            type="button"
            onClick={() => {
              setVsBot((v) => !v);
              resetRound();
            }}
            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] cursor-pointer"
          >
            {vsBot ? 'vs IA' : '2P Local'}
          </button>

          {variant === 'classic' && (
            <AccessibleTooltip content="Modo Infinito: peça mais antiga desaparece">
              <button
                type="button"
                onClick={() => {
                  setBoltMode((b) => !b);
                  resetRound();
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                  boltMode
                    ? 'bg-violet-600 text-white border-violet-400'
                    : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
                }`}
              >
                <InfinityIcon className="w-3.5 h-3.5" />
                Infinito
              </button>
            </AccessibleTooltip>
          )}

          {vsBot &&
            (['facil', 'medio', 'imbativel'] as TttDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDifficulty(d);
                  resetRound();
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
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
        {variant === 'classic' && boltMode && fadingIdx !== null && !result.winner && (
          <div className="mb-3 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-200 text-[11px] font-semibold flex items-center justify-center gap-1.5">
            <Timer className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            <span>
              A peça <strong>{turn}</strong> destacada vai sumir na próxima jogada!
            </span>
          </div>
        )}

        {/* Engole-Peça Size Picker */}
        {variant === 'gobblet' && (
          <div className="mb-3 flex items-center justify-center gap-2">
            {([1, 2, 3] as GobbletSize[]).map((size) => {
              const activeReserve = turn === 'X' ? reserveX : reserveO;
              const count = activeReserve[size];
              return (
                <AccessibleTooltip
                  key={size}
                  content={`Peça tamanho ${GOBBLET_LABELS[size]} (${count} restantes)`}
                >
                  <button
                    type="button"
                    disabled={count <= 0 || (vsBot && turn === 'O')}
                    onClick={() => setSelectedSize(size)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-black transition cursor-pointer disabled:opacity-35 ${
                      selectedSize === size
                        ? 'bg-sky-500 text-zinc-950 border-sky-300 scale-105'
                        : 'bg-[var(--cg-bg)] text-[var(--cg-ink)] border-[var(--cg-border)]'
                    }`}
                  >
                    {GOBBLET_LABELS[size]} <span className="opacity-75 font-mono">×{count}</span>
                  </button>
                </AccessibleTooltip>
              );
            })}
          </div>
        )}

        {/* ULTIMATE 9x9 BOARD */}
        {variant === 'ultimate' && (
          <div className="mx-auto w-full max-w-[312px] aspect-square grid grid-cols-3 gap-2">
            {ultBoards.map((sub, subIdx) => {
              const macroState = ultMacro[subIdx];
              const isAllowed =
                !ultResult.winner &&
                macroState === null &&
                (activeSubBoard === null || activeSubBoard === subIdx);
              return (
                <div
                  key={subIdx}
                  className={`relative rounded-xl p-1 border-2 grid grid-cols-3 gap-0.5 transition-all ${
                    macroState === 'X'
                      ? 'bg-sky-500/20 border-sky-400'
                      : macroState === 'O'
                        ? 'bg-rose-500/20 border-rose-400'
                        : isAllowed
                          ? 'bg-fuchsia-500/10 border-fuchsia-400 shadow-[0_0_12px_rgba(232,121,249,0.28)]'
                          : 'bg-[var(--cg-bg)] border-[var(--cg-border)] opacity-60'
                  }`}
                >
                  {macroState ? (
                    <div className="col-span-3 row-span-3 flex items-center justify-center text-3xl font-black">
                      <span className={macroState === 'X' ? 'text-sky-300' : macroState === 'O' ? 'text-rose-300' : 'text-zinc-500'}>
                        {macroState === 'empate' ? '—' : macroState}
                      </span>
                    </div>
                  ) : (
                    sub.map((cell, cellIdx) => (
                      <button
                        key={cellIdx}
                        type="button"
                        disabled={!isAllowed || cell !== null || (vsBot && turn === 'O')}
                        onClick={() => applyUltimateMove(subIdx, cellIdx, turn)}
                        className="rounded bg-black/30 hover:bg-white/10 flex items-center justify-center text-xs font-black cursor-pointer disabled:cursor-default"
                      >
                        <span className={cell === 'X' ? 'text-sky-400' : 'text-rose-400'}>
                          {cell ?? ''}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ENGOLE-PEÇA (GOBBLET) 3x3 BOARD */}
        {variant === 'gobblet' && (
          <div className="mx-auto w-full max-w-[300px] aspect-square grid grid-cols-3 gap-2.5">
            {gobbletBoard.map((piece, idx) => {
              const isWinCell = gobbletResult.line?.includes(idx);
              const activeReserve = turn === 'X' ? reserveX : reserveO;
              const canPlace =
                !gobbletResult.winner &&
                !(vsBot && turn === 'O') &&
                activeReserve[selectedSize] > 0 &&
                (!piece || piece.size < selectedSize);
              const sizeClass =
                piece?.size === 3
                  ? 'w-16 h-16 text-2xl'
                  : piece?.size === 2
                    ? 'w-12 h-12 text-lg'
                    : 'w-8 h-8 text-xs';
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canPlace}
                  onClick={() => applyGobbletMove(idx, turn, selectedSize)}
                  className={`relative rounded-2xl border-2 flex items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                    isWinCell
                      ? 'bg-emerald-500/20 border-emerald-400 scale-[1.03]'
                      : canPlace
                        ? 'bg-[var(--cg-bg)] border-[var(--cg-border)] hover:border-amber-400/70'
                        : 'bg-[var(--cg-bg)] border-[var(--cg-border)] opacity-75'
                  }`}
                >
                  {piece && (
                    <div
                      className={`${sizeClass} rounded-full border-2 flex items-center justify-center font-black shadow-lg ${
                        piece.owner === 'X'
                          ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                          : 'bg-rose-500/25 border-rose-400 text-rose-200'
                      }`}
                    >
                      {piece.owner}
                      <sub className="text-[9px] ml-0.5">{GOBBLET_LABELS[piece.size]}</sub>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* CLASSIC 3x3 or 4x4 BOARD */}
        {variant === 'classic' && (
          <div
            className={`relative mx-auto w-full max-w-[300px] aspect-square grid ${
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
        )}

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
