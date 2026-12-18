import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Grid3X3,
  Grid2X2,
  Infinity as InfinityIcon,
  Layers,
  LayoutGrid,
  LogOut,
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

// ========================
// Crisp 16x16 Pixel-Art X & O Marks (Casa de Repouso)
// ========================
function PixelMarkX({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`${className} pointer-events-none select-none drop-shadow-[2px_2px_0_rgba(10,6,4,0.85)]`}
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      {/* Dark outline shadow */}
      <rect x="2" y="2" width="3" height="3" fill="#0C4A6E" />
      <rect x="11" y="2" width="3" height="3" fill="#0C4A6E" />
      <rect x="4" y="4" width="3" height="3" fill="#0C4A6E" />
      <rect x="9" y="4" width="3" height="3" fill="#0C4A6E" />
      <rect x="6" y="6" width="4" height="4" fill="#0C4A6E" />
      <rect x="4" y="9" width="3" height="3" fill="#0C4A6E" />
      <rect x="9" y="9" width="3" height="3" fill="#0C4A6E" />
      <rect x="2" y="11" width="3" height="3" fill="#0C4A6E" />
      <rect x="11" y="11" width="3" height="3" fill="#0C4A6E" />
      {/* Main sky pixel fill */}
      <rect x="2" y="2" width="2" height="2" fill="#38BDF8" />
      <rect x="12" y="2" width="2" height="2" fill="#38BDF8" />
      <rect x="4" y="4" width="2" height="2" fill="#38BDF8" />
      <rect x="10" y="4" width="2" height="2" fill="#38BDF8" />
      <rect x="6" y="6" width="4" height="4" fill="#38BDF8" />
      <rect x="4" y="10" width="2" height="2" fill="#38BDF8" />
      <rect x="10" y="10" width="2" height="2" fill="#38BDF8" />
      <rect x="2" y="12" width="2" height="2" fill="#38BDF8" />
      <rect x="12" y="12" width="2" height="2" fill="#38BDF8" />
      {/* Top-left pixel highlights */}
      <rect x="2" y="2" width="1" height="1" fill="#BAE6FD" />
      <rect x="4" y="4" width="1" height="1" fill="#BAE6FD" />
      <rect x="7" y="6" width="2" height="1" fill="#BAE6FD" />
      <rect x="12" y="2" width="1" height="1" fill="#BAE6FD" />
    </svg>
  );
}

function PixelMarkO({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`${className} pointer-events-none select-none drop-shadow-[2px_2px_0_rgba(10,6,4,0.85)]`}
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      {/* Dark outline shadow */}
      <rect x="5" y="2" width="6" height="3" fill="#881337" />
      <rect x="3" y="3" width="3" height="3" fill="#881337" />
      <rect x="10" y="3" width="3" height="3" fill="#881337" />
      <rect x="2" y="5" width="3" height="6" fill="#881337" />
      <rect x="11" y="5" width="3" height="6" fill="#881337" />
      <rect x="3" y="10" width="3" height="3" fill="#881337" />
      <rect x="10" y="10" width="3" height="3" fill="#881337" />
      <rect x="5" y="11" width="6" height="3" fill="#881337" />
      {/* Main coral pixel ring */}
      <rect x="5" y="2" width="6" height="2" fill="#FB7185" />
      <rect x="3" y="4" width="2" height="2" fill="#FB7185" />
      <rect x="11" y="4" width="2" height="2" fill="#FB7185" />
      <rect x="2" y="5" width="2" height="6" fill="#FB7185" />
      <rect x="12" y="5" width="2" height="6" fill="#FB7185" />
      <rect x="3" y="10" width="2" height="2" fill="#FB7185" />
      <rect x="11" y="10" width="2" height="2" fill="#FB7185" />
      <rect x="5" y="12" width="6" height="2" fill="#FB7185" />
      {/* Pixel highlights */}
      <rect x="5" y="2" width="4" height="1" fill="#FECDD3" />
      <rect x="3" y="4" width="1" height="1" fill="#FECDD3" />
      <rect x="2" y="6" width="1" height="3" fill="#FECDD3" />
    </svg>
  );
}

export function TicTacToePanel({
  wins,
  onWin,
  onExit,
}: {
  wins: number;
  onWin: () => void;
  onExit?: () => void;
}) {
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
    <div
      className="w-full h-full flex items-center justify-center p-4 overflow-y-auto font-mono"
      style={{ imageRendering: 'pixelated' }}
    >
      <style>{`
        @keyframes ttt-pixel-pop {
          0% { transform: scale(0.65); opacity: 0.6; }
          65% { transform: scale(1.08); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes ttt-strike-draw {
          from { stroke-dashoffset: 440; }
          to { stroke-dashoffset: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ttt-anim-reduce { animation: none !important; transition: none !important; }
        }
      `}</style>

      <div className="relative w-full max-w-md rounded-none bg-[#1E1510] border-2 border-[#6B4830] shadow-[6px_6px_0_0_#0A0604] p-4 text-[#F3E5D0]">
        {/* Pixel corner rivets */}
        <span className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 bg-[#D4A373]/70" />
        <span className="pointer-events-none absolute top-1 right-1 w-1.5 h-1.5 bg-[#D4A373]/70" />
        <span className="pointer-events-none absolute bottom-1 left-1 w-1.5 h-1.5 bg-[#D4A373]/70" />
        <span className="pointer-events-none absolute bottom-1 right-1 w-1.5 h-1.5 bg-[#D4A373]/70" />

        <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b-2 border-[#3C281B]">
          <div>
            <h3 className="text-base font-bold uppercase tracking-wider text-[#FBE7C6]">
              Mesa do Asilo
            </h3>
            <p className="text-[11px] text-[#B79B80]">
              {variant === 'ultimate'
                ? 'Ultimate 9×9: jogue no sub-tabuleiro indicado'
                : variant === 'gobblet'
                  ? 'Engole-Peça: P < M < G cobrem peças menores'
                  : boltMode
                    ? `Modo Infinito: máx. ${maxBoltMarks} peças por jogador`
                    : `Casa de Repouso · ${gridSize}×${gridSize} · ${effectiveWinLen} em linha`}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2.5 py-1 rounded-none bg-[#342318] border border-[#7A5033] text-[#FCD34D] text-xs font-bold">
              {wins} vit. · {streak}🔥
            </span>
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                title="Voltar"
                className="px-2 py-1 rounded-none bg-[#291C15] border-2 border-[#5D3F2A] text-[#D7BE9F] hover:text-white hover:border-rose-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                Sair
              </button>
            )}
          </div>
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
              className={`px-2 py-1 rounded-none text-xs font-bold border-2 flex items-center gap-1 cursor-pointer ${
                variant === 'classic' && gridSize === 3
                  ? 'bg-[#4ADE80] text-[#0B1E13] border-[#BBF7D0] shadow-[2px_2px_0_0_#0A0604]'
                  : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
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
              className={`px-2 py-1 rounded-none text-xs font-bold border-2 flex items-center gap-1 cursor-pointer ${
                variant === 'classic' && gridSize === 4
                  ? 'bg-[#4ADE80] text-[#0B1E13] border-[#BBF7D0] shadow-[2px_2px_0_0_#0A0604]'
                  : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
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
              className={`px-2 py-1 rounded-none text-xs font-bold border-2 flex items-center gap-1 cursor-pointer ${
                variant === 'ultimate'
                  ? 'bg-fuchsia-500 text-white border-fuchsia-300 shadow-[2px_2px_0_0_#0A0604]'
                  : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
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
              className={`px-2 py-1 rounded-none text-xs font-bold border-2 flex items-center gap-1 cursor-pointer ${
                variant === 'gobblet'
                  ? 'bg-[#F59E0B] text-[#1A1008] border-[#FDE68A] shadow-[2px_2px_0_0_#0A0604]'
                  : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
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
                  className={`px-2 py-1 rounded-none text-[11px] font-bold border-2 cursor-pointer ${
                    winLen === len
                      ? 'bg-[#F59E0B] text-[#1A1008] border-[#FDE68A] shadow-[2px_2px_0_0_#0A0604]'
                      : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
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
            className="px-2.5 py-1 rounded-none text-xs font-bold bg-[#291C15] border-2 border-[#5D3F2A] text-[#F3E5D0] hover:border-[#F59E0B] shadow-[2px_2px_0_0_#0A0604] cursor-pointer"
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
                className={`px-2.5 py-1 rounded-none text-xs font-bold border-2 flex items-center gap-1 cursor-pointer ${
                  boltMode
                    ? 'bg-violet-600 text-white border-violet-300 shadow-[2px_2px_0_0_#0A0604]'
                    : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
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
                className={`px-2 py-1 rounded-none text-[11px] font-bold border-2 cursor-pointer ${
                  difficulty === d
                    ? 'bg-[#38BDF8] text-[#090D14] border-[#BAE6FD] shadow-[2px_2px_0_0_#0A0604]'
                    : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
                }`}
              >
                {d === 'facil' ? 'Fácil' : d === 'medio' ? 'Médio' : 'Imbatível'}
              </button>
            ))}
        </div>

        {/* Pixel Scoreboard */}
        <div className="grid grid-cols-3 gap-2 mb-3 text-center">
          <div className="rounded-none bg-[#102230] border-2 border-[#38BDF8]/70 py-1.5 shadow-[2px_2px_0_0_#0A0604]">
            <div className="text-[10px] text-[#7DD3FC] font-bold uppercase">Você (X)</div>
            <div className="text-base font-black text-white tabular-nums">{scores.X}</div>
          </div>
          <div className="rounded-none bg-[#231913] border-2 border-[#5D3F2A] py-1.5 shadow-[2px_2px_0_0_#0A0604]">
            <div className="text-[10px] text-[#B79B80] font-bold uppercase">Empates</div>
            <div className="text-base font-black text-[#E8D5BD] tabular-nums">{scores.draws}</div>
          </div>
          <div className="rounded-none bg-[#2E131B] border-2 border-[#FB7185]/70 py-1.5 shadow-[2px_2px_0_0_#0A0604]">
            <div className="text-[10px] text-[#FDA4AF] font-bold uppercase">{vsBot ? 'IA (O)' : 'P2 (O)'}</div>
            <div className="text-base font-black text-white tabular-nums">{scores.O}</div>
          </div>
        </div>

        {/* Explicit Infinite Mode Vanishing Warning */}
        {variant === 'classic' && boltMode && fadingIdx !== null && !result.winner && (
          <div className="mb-3 px-3 py-1.5 rounded-none bg-[#33220D] border-2 border-amber-400 text-amber-200 text-[11px] font-bold flex items-center justify-center gap-1.5">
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
                    className={`px-3 py-1.5 rounded-none border-2 text-xs font-black transition cursor-pointer disabled:opacity-35 ${
                      selectedSize === size
                        ? 'bg-[#38BDF8] text-[#090D14] border-[#BAE6FD] shadow-[2px_2px_0_0_#0A0604]'
                        : 'bg-[#140E0B] text-[#F3E5D0] border-[#4A3222]'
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
          <div className="mx-auto w-full max-w-[316px] aspect-square p-2 bg-[#2B1B12] border-2 border-[#7A5033] shadow-[4px_4px_0_0_#0A0604] grid grid-cols-3 gap-2">
            {ultBoards.map((sub, subIdx) => {
              const macroState = ultMacro[subIdx];
              const isAllowed =
                !ultResult.winner &&
                macroState === null &&
                (activeSubBoard === null || activeSubBoard === subIdx);
              return (
                <div
                  key={subIdx}
                  className={`relative rounded-none p-1 border-2 grid grid-cols-3 gap-0.5 transition-all ${
                    macroState === 'X'
                      ? 'bg-[#10283A] border-[#38BDF8]'
                      : macroState === 'O'
                        ? 'bg-[#3A1420] border-[#FB7185]'
                        : isAllowed
                          ? 'bg-[#2C1A35] border-fuchsia-400 shadow-[2px_2px_0_0_#0A0604]'
                          : 'bg-[#17100C] border-[#4A3222] opacity-60'
                  }`}
                >
                  {macroState ? (
                    <div className="col-span-3 row-span-3 flex items-center justify-center">
                      {macroState === 'X' ? (
                        <PixelMarkX className="w-11 h-11" />
                      ) : macroState === 'O' ? (
                        <PixelMarkO className="w-11 h-11" />
                      ) : (
                        <span className="text-2xl font-black text-[#8E755C]">—</span>
                      )}
                    </div>
                  ) : (
                    sub.map((cell, cellIdx) => (
                      <button
                        key={cellIdx}
                        type="button"
                        disabled={!isAllowed || cell !== null || (vsBot && turn === 'O')}
                        onClick={() => applyUltimateMove(subIdx, cellIdx, turn)}
                        className="rounded-none bg-[#221711] hover:bg-[#332218] border border-[#3E2A1E] flex items-center justify-center cursor-pointer disabled:cursor-default"
                      >
                        {cell === 'X' && <PixelMarkX className="w-4 h-4" />}
                        {cell === 'O' && <PixelMarkO className="w-4 h-4" />}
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
          <div className="mx-auto w-full max-w-[308px] aspect-square p-2.5 bg-[#2B1B12] border-2 border-[#7A5033] shadow-[4px_4px_0_0_#0A0604] grid grid-cols-3 gap-2">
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
                  ? 'w-16 h-16 text-xl'
                  : piece?.size === 2
                    ? 'w-12 h-12 text-base'
                    : 'w-8 h-8 text-xs';
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canPlace}
                  onClick={() => applyGobbletMove(idx, turn, selectedSize)}
                  className={`relative rounded-none border-2 flex items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                    isWinCell
                      ? 'bg-emerald-950/80 border-emerald-400 shadow-[inset_0_0_0_2px_rgba(52,211,153,0.4)]'
                      : canPlace
                        ? 'bg-[#231710] border-[#5D3F2A] hover:border-[#FBBF24] shadow-[inset_2px_2px_0_rgba(255,215,175,0.08)]'
                        : 'bg-[#19110C] border-[#442D1E] opacity-80'
                  }`}
                >
                  {piece && (
                    <div
                      className={`ttt-anim-reduce ${sizeClass} rounded-none border-2 flex items-center justify-center font-black shadow-[3px_3px_0_0_#0A0604] ${
                        piece.owner === 'X'
                          ? 'bg-[#123146] border-[#38BDF8] text-[#BAE6FD]'
                          : 'bg-[#421523] border-[#FB7185] text-[#FECDD3]'
                      }`}
                      style={{ animation: 'ttt-pixel-pop 180ms steps(4)' }}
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
          <div className="mx-auto w-full max-w-[308px] aspect-square p-2.5 bg-[#2B1B12] border-2 border-[#7A5033] shadow-[4px_4px_0_0_#0A0604]">
            <div
              className={`relative w-full h-full grid ${
                gridSize === 4 ? 'grid-cols-4 gap-2' : 'grid-cols-3 gap-2'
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
                    className={`relative rounded-none border-2 flex items-center justify-center transition-colors cursor-pointer ${
                      isWinCell
                        ? 'bg-emerald-950/85 border-emerald-400 shadow-[inset_0_0_0_2px_rgba(52,211,153,0.45)]'
                        : isFading
                          ? 'bg-[#36240E] border-dashed border-amber-400'
                          : 'bg-[#231710] border-[#5D3F2A] hover:border-[#D99B52] shadow-[inset_2px_2px_0_rgba(255,215,175,0.08),inset_-2px_-2px_0_rgba(10,6,4,0.45)]'
                    }`}
                  >
                    {cell === 'X' && (
                      <div
                        className={`ttt-anim-reduce flex items-center justify-center ${
                          isFading ? 'opacity-50 animate-pulse' : ''
                        }`}
                        style={{ animation: 'ttt-pixel-pop 180ms steps(4)' }}
                      >
                        <PixelMarkX className={gridSize === 4 ? 'w-9 h-9' : 'w-12 h-12'} />
                      </div>
                    )}
                    {cell === 'O' && (
                      <div
                        className={`ttt-anim-reduce flex items-center justify-center ${
                          isFading ? 'opacity-50 animate-pulse' : ''
                        }`}
                        style={{ animation: 'ttt-pixel-pop 180ms steps(4)' }}
                      >
                        <PixelMarkO className={gridSize === 4 ? 'w-9 h-9' : 'w-12 h-12'} />
                      </div>
                    )}

                    {isFading && (
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-none bg-amber-400 border border-[#1A1008] text-zinc-950 text-[8px] font-black uppercase tracking-wider shadow-[1px_1px_0_0_#0A0604] whitespace-nowrap">
                        SUMIRÁ
                      </span>
                    )}
                  </button>
                );
              })}

              {strikeCoords && (
                <svg
                  viewBox="0 0 300 300"
                  shapeRendering="crispEdges"
                  className="pointer-events-none absolute inset-0 w-full h-full z-10"
                  style={{ filter: 'drop-shadow(2px 2px 0px #0A0604)' }}
                >
                  <line
                    x1={strikeCoords[0]}
                    y1={strikeCoords[1]}
                    x2={strikeCoords[2]}
                    y2={strikeCoords[3]}
                    stroke="#FDE047"
                    strokeWidth="8"
                    strokeDasharray="440"
                    style={{ animation: 'ttt-strike-draw 260ms steps(8) forwards' }}
                  />
                </svg>
              )}
            </div>
          </div>
        )}

        {/* Footer Status & Reset */}
        <div className="mt-4 pt-3 border-t-2 border-[#3C281B] flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#FBE7C6]">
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
            className="px-3.5 py-2 rounded-none bg-[#F59E0B] hover:bg-[#FBBF24] border-2 border-[#FEF3C7] text-[#1A1008] text-xs font-black shadow-[2px_2px_0_0_#0A0604] active:translate-x-[1px] active:translate-y-[1px] flex items-center gap-1.5 cursor-pointer"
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
