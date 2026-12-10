import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Infinity as InfinityIcon,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  applyBoltTicTacToeMove,
  applyChessMove,
  CHESS_PIECE_VALUES,
  checkTicTacToeWinner,
  createInitialCastlingRights,
  createInitialChessBoard,
  createMemoryDeck,
  formatChessMoveNotation,
  getAllLegalChessMoves,
  getLegalChessMovesForSquare,
  isKingInCheck,
  pickChessBotMove,
  pickTicTacToeBotMove,
  updateCastlingRights,
  type ChessBoard,
  type ChessCastlingRights,
  type ChessColor,
  type ChessDifficulty,
  type ChessMove,
  type ChessPiece,
  type ChessPieceType,
  type MemoryCard,
  type TttCell,
  type TttDifficulty,
} from '../../../utils/casualGamesLogic';
import { casualSfx, isCasualAudioMuted, setCasualAudioMuted } from '../../../utils/casualAudio';


// ========================
// 2. JOGO DA VELHA PREMIUM (Minimax + Modo Infinito Bolt)
// ========================
const LINE_COORDS: Record<string, [number, number, number, number]> = {
  '0,1,2': [12, 50, 288, 50],
  '3,4,5': [12, 150, 288, 150],
  '6,7,8': [12, 250, 288, 250],
  '0,3,6': [50, 12, 50, 288],
  '1,4,7': [150, 12, 150, 288],
  '2,5,8': [250, 12, 250, 288],
  '0,4,8': [18, 18, 282, 282],
  '2,4,6': [282, 18, 18, 282],
};

export function TicTacToePanel({ wins, onWin }: { wins: number; onWin: () => void }) {
  const [board, setBoard] = useState<TttCell[]>(() => Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [vsBot, setVsBot] = useState(true);
  const [difficulty, setDifficulty] = useState<TttDifficulty>('imbativel');
  const [boltMode, setBoltMode] = useState(false);
  const [queueX, setQueueX] = useState<number[]>([]);
  const [queueO, setQueueO] = useState<number[]>([]);
  const [streak, setStreak] = useState(0);
  const [scores, setScores] = useState({ X: 0, O: 0, draws: 0 });

  const result = useMemo(() => checkTicTacToeWinner(board), [board]);
  const fadingIdx = useMemo(() => {
    if (!boltMode || result.winner) return null;
    const activeQ = turn === 'X' ? queueX : queueO;
    return activeQ.length >= 3 ? activeQ[0] : null;
  }, [boltMode, queueO, queueX, result.winner, turn]);

  const applyMove = useCallback(
    (idx: number, mark: 'X' | 'O') => {
      if (boltMode) {
        const next = applyBoltTicTacToeMove(board, queueX, queueO, idx, mark);
        setBoard(next.board);
        setQueueX(next.queueX);
        setQueueO(next.queueO);
        const res = checkTicTacToeWinner(next.board);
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
      const res = checkTicTacToeWinner(nextBoard);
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
    [board, boltMode, onWin, queueO, queueX]
  );

  // Bot move
  useEffect(() => {
    if (!vsBot || turn !== 'O' || result.winner) return;
    const timer = window.setTimeout(() => {
      // In bolt mode, compute bot move considering the oldest O will vanish
      const evalBoard = [...board];
      if (boltMode && queueO.length >= 3) {
        evalBoard[queueO[0]] = null;
      }
      const botIdx = pickTicTacToeBotMove(evalBoard, 'O', difficulty);
      if (botIdx !== -1 && board[botIdx] === null) {
        applyMove(botIdx, 'O');
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [applyMove, board, boltMode, difficulty, queueO, result.winner, turn, vsBot]);

  const resetRound = () => {
    setBoard(Array(9).fill(null));
    setQueueX([]);
    setQueueO([]);
    setTurn('X');
    casualSfx.click();
  };

  const strikeCoords = result.line ? LINE_COORDS[result.line.join(',')] : null;

  return (
    <div className="w-full h-full flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-bold text-[var(--cg-ink)]">Jogo da Velha</h3>
            <p className="text-[11px] text-[var(--cg-ink-muted)]">
              {boltMode ? 'Modo Infinito: máx. 3 marcas por jogador' : 'Clássico com IA Minimax'}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-bold">
            {wins} vitórias · {streak}🔥
          </span>
        </div>

        {/* Mode & Difficulty Controls */}
        <div className="flex flex-wrap items-center gap-1.5 mb-4">
          <button
            onClick={() => {
              setVsBot((v) => !v);
              resetRound();
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] cursor-pointer"
          >
            {vsBot ? 'vs IA' : '2P Local'}
          </button>

          <button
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
        <div className="grid grid-cols-3 gap-2 mb-4 text-center">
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

        {/* Interactive 3x3 Board with Animated SVG Marks & Strike Line */}
        <div className="relative mx-auto w-[300px] h-[300px] grid grid-cols-3 gap-2.5">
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
                    ? 'bg-emerald-500/20 border-emerald-400 scale-[1.03]'
                    : 'bg-[var(--cg-bg)] border-[var(--cg-border)] hover:border-sky-400/60'
                } ${isFading ? 'opacity-40 animate-pulse' : ''}`}
              >
                {cell === 'X' && (
                  <svg viewBox="0 0 64 64" className="w-14 h-14">
                    <path
                      d="M14 14 L50 50 M50 14 L14 50"
                      stroke="#38BDF8"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
                {cell === 'O' && (
                  <svg viewBox="0 0 64 64" className="w-14 h-14">
                    <circle
                      cx="32"
                      cy="32"
                      r="20"
                      fill="none"
                      stroke="#F43F5E"
                      strokeWidth="8"
                    />
                  </svg>
                )}
              </button>
            );
          })}

          {strikeCoords && (
            <svg
              viewBox="0 0 300 300"
              className="pointer-events-none absolute inset-0 w-full h-full z-10"
            >
              <line
                x1={strikeCoords[0]}
                y1={strikeCoords[1]}
                x2={strikeCoords[2]}
                y2={strikeCoords[3]}
                stroke="#FDE047"
                strokeWidth="7"
                strokeLinecap="round"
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
            onClick={resetRound}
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
