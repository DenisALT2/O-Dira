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
} from '../../utils/casualGamesLogic';
import { casualSfx, isCasualAudioMuted, setCasualAudioMuted } from '../../utils/casualAudio';

// ========================
// Crisp Staunton SVG Chess Pieces
// ========================
function StauntonPieceSvg({ piece }: { piece: ChessPiece }) {
  const isW = piece.color === 'w';
  const fill = isW ? '#FFFDF7' : '#1E2430';
  const stroke = isW ? '#292524' : '#E2E8F0';
  const accent = isW ? '#E7DEC8' : '#334155';

  return (
    <svg
      viewBox="0 0 45 45"
      className="w-[82%] h-[82%] drop-shadow-[0_2px_2px_rgba(0,0,0,0.42)] pointer-events-none select-none"
      aria-hidden="true"
    >
      {piece.type === 'P' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round">
          <circle cx="22.5" cy="14" r="5.5" />
          <path d="M17 21c2 3 2 6-2 10h15c-4-4-4-7-2-10z" />
          <rect x="11" y="31" width="23" height="4.5" rx="2" fill={accent} />
          <rect x="9" y="35.5" width="27" height="4" rx="1.5" />
        </g>
      )}
      {piece.type === 'R' && (
        <g fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round">
          <path d="M11 10h5v4h4v-4h5v4h4v-4h5v8H11z" />
          <path d="M14 18h17l-1.5 13h-14z" />
          <rect x="11" y="31" width="23" height="4" rx="1.5" fill={accent} />
          <rect x="9" y="35" width="27" height="4.5" rx="1.5" />
        </g>
      )}
      {piece.type === 'N' && (
        <g fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round">
          <path d="M14 35c1-7 4-11 7-14-3 0-6 1-9 2l-2-4c2-4 7-9 12-10l2-3 3 3c5 2 8 8 8 17 0 4-1 7-3 9H14z" />
          <circle cx="19" cy="15.5" r="1.4" fill={stroke} stroke="none" />
          <rect x="10" y="35" width="25" height="4.5" rx="1.5" fill={accent} />
        </g>
      )}
      {piece.type === 'B' && (
        <g fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round">
          <circle cx="22.5" cy="9" r="2.6" />
          <path d="M22.5 12c-5 4-7.5 8-6.5 13.5 1 2 3 3.5 6.5 3.5s5.5-1.5 6.5-3.5c1-5.5-1.5-9.5-6.5-13.5z" />
          <path d="M19 20h7M22.5 16.5v7" stroke={stroke} strokeWidth="1.8" />
          <path d="M15 29h15l2 5H13z" fill={accent} />
          <rect x="10" y="34.5" width="25" height="4.5" rx="1.5" />
        </g>
      )}
      {piece.type === 'Q' && (
        <g fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round">
          <circle cx="9" cy="14" r="2.3" />
          <circle cx="16" cy="10.5" r="2.3" />
          <circle cx="22.5" cy="9" r="2.5" />
          <circle cx="29" cy="10.5" r="2.3" />
          <circle cx="36" cy="14" r="2.3" />
          <path d="M10 16.5l5 13.5h15l5-13.5-6.5 6-6-9-6 9z" />
          <rect x="12" y="30" width="21" height="4.5" rx="1.8" fill={accent} />
          <rect x="9.5" y="34.5" width="26" height="4.5" rx="1.5" />
        </g>
      )}
      {piece.type === 'K' && (
        <g fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round">
          <path d="M22.5 5v8M18.5 8.5h8" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M13 29c-4-4-4-11 2-13 3.5-1 6 1.5 7.5 3.5 1.5-2 4-4.5 7.5-3.5 6 2 6 9 2 13H13z" />
          <rect x="12" y="29.5" width="21" height="5" rx="2" fill={accent} />
          <rect x="9.5" y="34.5" width="26" height="4.5" rx="1.5" />
        </g>
      )}
    </svg>
  );
}

interface ChessSnapshot {
  board: ChessBoard;
  turn: ChessColor;
  castling: ChessCastlingRights;
  lastMove: ChessMove | null;
  notation: string[];
  capturedByWhite: ChessPieceType[];
  capturedByBlack: ChessPieceType[];
}

// ========================
// 1. XADREZ PREMIUM
// ========================
export function ChessGamePanel({ wins, onWin }: { wins: number; onWin: () => void }) {
  const [board, setBoard] = useState<ChessBoard>(() => createInitialChessBoard());
  const [turn, setTurn] = useState<ChessColor>('w');
  const [castling, setCastling] = useState<ChessCastlingRights>(() => createInitialCastlingRights());
  const [vsBot, setVsBot] = useState(true);
  const [difficulty, setDifficulty] = useState<ChessDifficulty>('medio');
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [lastMove, setLastMove] = useState<ChessMove | null>(null);
  const [history, setHistory] = useState<ChessSnapshot[]>([]);
  const [notation, setNotation] = useState<string[]>([]);
  const [capturedByWhite, setCapturedByWhite] = useState<ChessPieceType[]>([]);
  const [capturedByBlack, setCapturedByBlack] = useState<ChessPieceType[]>([]);
  const [pendingPromo, setPendingPromo] = useState<{ from: [number, number]; to: [number, number] } | null>(null);
  const [status, setStatus] = useState<'playing' | 'checkmate_w' | 'checkmate_b' | 'stalemate'>('playing');
  const [muted, setMuted] = useState(isCasualAudioMuted());

  const legalMoves = useMemo(() => {
    if (!selected) return [];
    return getLegalChessMovesForSquare(board, selected[0], selected[1], castling);
  }, [board, selected, castling]);

  const materialDelta = useMemo(() => {
    const sum = (arr: ChessPieceType[]) =>
      arr.reduce((acc, p) => acc + Math.round(CHESS_PIECE_VALUES[p] / 100), 0);
    return sum(capturedByWhite) - sum(capturedByBlack);
  }, [capturedByWhite, capturedByBlack]);

  const checkEndgame = useCallback(
    (nextBoard: ChessBoard, nextTurn: ChessColor, nextCastling: ChessCastlingRights) => {
      const nextLegal = getAllLegalChessMoves(nextBoard, nextTurn, nextCastling);
      if (nextLegal.length === 0) {
        if (isKingInCheck(nextBoard, nextTurn)) {
          if (nextTurn === 'b') {
            setStatus('checkmate_w');
            casualSfx.victory();
            onWin();
          } else {
            setStatus('checkmate_b');
            casualSfx.defeat();
          }
        } else {
          setStatus('stalemate');
          casualSfx.switch();
        }
        return true;
      }
      if (isKingInCheck(nextBoard, nextTurn)) {
        casualSfx.check();
      }
      return false;
    },
    [onWin]
  );

  const commitMove = useCallback(
    (move: ChessMove, saveUndo = true) => {
      const movingPiece = board[move.from[0]][move.from[1]];
      const targetPiece = board[move.to[0]][move.to[1]];
      if (!movingPiece) return;

      if (saveUndo) {
        setHistory((prev) => [
          ...prev.slice(-24),
          {
            board,
            turn,
            castling,
            lastMove,
            notation,
            capturedByWhite,
            capturedByBlack,
          },
        ]);
      }

      const nextBoard = applyChessMove(board, move);
      const nextCastling = updateCastlingRights(castling, move, movingPiece);
      const note = formatChessMoveNotation(board, move, nextBoard);
      const nextTurn: ChessColor = turn === 'w' ? 'b' : 'w';

      if (targetPiece) {
        casualSfx.capture();
        if (movingPiece.color === 'w') {
          setCapturedByWhite((prev) => [...prev, targetPiece.type]);
        } else {
          setCapturedByBlack((prev) => [...prev, targetPiece.type]);
        }
      } else {
        casualSfx.move();
      }

      setBoard(nextBoard);
      setCastling(nextCastling);
      setLastMove(move);
      setNotation((prev) => [...prev, note]);
      setSelected(null);
      setTurn(nextTurn);
      checkEndgame(nextBoard, nextTurn, nextCastling);
    },
    [board, capturedByBlack, capturedByWhite, castling, checkEndgame, lastMove, notation, turn]
  );

  // Bot turn
  useEffect(() => {
    if (!vsBot || turn !== 'b' || status !== 'playing' || pendingPromo) return;
    const timer = window.setTimeout(() => {
      const botMove = pickChessBotMove(board, 'b', difficulty, castling);
      if (!botMove) {
        checkEndgame(board, 'b', castling);
        return;
      }
      commitMove(botMove, false);
    }, 360);
    return () => window.clearTimeout(timer);
  }, [vsBot, turn, status, pendingPromo, board, difficulty, castling, commitMove, checkEndgame]);

  const handleSquareClick = (r: number, c: number) => {
    if (status !== 'playing' || pendingPromo) return;
    if (vsBot && turn === 'b') return;

    const isLegal = legalMoves.some(([mr, mc]) => mr === r && mc === c);
    if (selected && isLegal) {
      const piece = board[selected[0]][selected[1]];
      const promoRow = turn === 'w' ? 0 : 7;
      if (piece?.type === 'P' && r === promoRow) {
        setPendingPromo({ from: selected, to: [r, c] });
        return;
      }
      commitMove({ from: selected, to: [r, c] }, true);
      return;
    }

    const piece = board[r][c];
    if (piece && piece.color === turn) {
      setSelected([r, c]);
      casualSfx.click();
    } else {
      setSelected(null);
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const snap = history[history.length - 1];
    setBoard(snap.board);
    setTurn(snap.turn);
    setCastling(snap.castling);
    setLastMove(snap.lastMove);
    setNotation(snap.notation);
    setCapturedByWhite(snap.capturedByWhite);
    setCapturedByBlack(snap.capturedByBlack);
    setHistory((prev) => prev.slice(0, -1));
    setSelected(null);
    setPendingPromo(null);
    setStatus('playing');
    casualSfx.click();
  };

  const resetChess = () => {
    setBoard(createInitialChessBoard());
    setTurn('w');
    setCastling(createInitialCastlingRights());
    setSelected(null);
    setLastMove(null);
    setHistory([]);
    setNotation([]);
    setCapturedByWhite([]);
    setCapturedByBlack([]);
    setPendingPromo(null);
    setStatus('playing');
    casualSfx.switch();
  };

  const inCheckColor: ChessColor | null =
    status === 'playing' && isKingInCheck(board, turn) ? turn : null;

  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  return (
    <div className="w-full h-full flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-[minmax(0,512px)_1fr] gap-5 items-start">
        {/* Left: Tournament Chess Board */}
        <div className="relative mx-auto w-full max-w-[512px]">
          <div className="rounded-2xl p-2.5 bg-[#2B1D14] border-2 border-[#5C3D28] shadow-2xl">
            <div className="grid grid-cols-8 aspect-square rounded-lg overflow-hidden border border-[#1E130C]">
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const isLight = (r + c) % 2 === 0;
                  const isSelected = selected?.[0] === r && selected?.[1] === c;
                  const isLegal = legalMoves.some(([mr, mc]) => mr === r && mc === c);
                  const isLast =
                    (lastMove?.from[0] === r && lastMove?.from[1] === c) ||
                    (lastMove?.to[0] === r && lastMove?.to[1] === c);
                  const isCheckKing =
                    inCheckColor && cell?.type === 'K' && cell.color === inCheckColor;

                  let bgClass = isLight ? 'bg-[#EADBC0]' : 'bg-[#9E6B47]';
                  if (isLast) bgClass = isLight ? 'bg-[#F3E28A]' : 'bg-[#C49A45]';
                  if (isSelected) bgClass = 'bg-emerald-400/90';
                  if (isCheckKing) bgClass = 'bg-rose-600';

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleSquareClick(r, c)}
                      className={`relative flex items-center justify-center transition-colors cursor-pointer ${bgClass}`}
                    >
                      {/* Coordinate labels */}
                      {c === 0 && (
                        <span
                          className={`absolute top-0.5 left-1 text-[9px] font-bold leading-none ${
                            isLight ? 'text-[#8C5A37]' : 'text-[#EADBC0]'
                          }`}
                        >
                          {8 - r}
                        </span>
                      )}
                      {r === 7 && (
                        <span
                          className={`absolute bottom-0.5 right-1 text-[9px] font-bold leading-none ${
                            isLight ? 'text-[#8C5A37]' : 'text-[#EADBC0]'
                          }`}
                        >
                          {files[c]}
                        </span>
                      )}

                      {cell && <StauntonPieceSvg piece={cell} />}

                      {/* Legal move indicator */}
                      {isLegal && !cell && (
                        <span className="w-3.5 h-3.5 rounded-full bg-zinc-950/35 pointer-events-none" />
                      )}
                      {isLegal && cell && (
                        <span className="absolute inset-1 rounded-full border-[3px] border-rose-500/80 pointer-events-none" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Pawn Promotion Picker Overlay */}
          {pendingPromo && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/70 rounded-2xl z-20">
              <div className="bg-[#171923] border border-amber-400/40 rounded-2xl p-5 text-center shadow-2xl">
                <p className="text-sm font-bold text-white mb-3">Promover Peão</p>
                <div className="flex items-center gap-2">
                  {(['Q', 'R', 'B', 'N'] as ChessPieceType[]).map((pt) => (
                    <button
                      key={pt}
                      onClick={() => {
                        const move: ChessMove = { ...pendingPromo, promotion: pt };
                        setPendingPromo(null);
                        commitMove(move, true);
                      }}
                      className="w-14 h-14 rounded-xl bg-zinc-800 hover:bg-amber-500/20 border border-white/15 hover:border-amber-400 flex items-center justify-center cursor-pointer"
                    >
                      <StauntonPieceSvg piece={{ color: turn, type: pt }} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Clean Match Panel */}
        <div className="flex flex-col gap-3 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold text-[var(--cg-ink)]">Xadrez Clássico</h3>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-[11px] font-semibold">
                {wins} vitórias
              </span>
              <button
                onClick={() => {
                  const next = !muted;
                  setCasualAudioMuted(next);
                  setMuted(next);
                }}
                title={muted ? 'Ativar som' : 'Silenciar'}
                className="p-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Mode & Difficulty */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => {
                setVsBot((v) => !v);
                resetChess();
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] flex items-center gap-1.5 cursor-pointer"
            >
              {vsBot ? <Swords className="w-3.5 h-3.5 text-amber-400" /> : <Users className="w-3.5 h-3.5 text-sky-400" />}
              {vsBot ? 'vs IA' : '2P Local'}
            </button>

            {vsBot &&
              (['facil', 'medio', 'mestre'] as ChessDifficulty[]).map((d) => (
                <button
                  key={d}
                  onClick={() => {
                    setDifficulty(d);
                    casualSfx.click();
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                    difficulty === d
                      ? 'bg-amber-500 text-zinc-950 border-amber-400'
                      : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  {d === 'facil' ? 'Fácil' : d === 'medio' ? 'Médio' : 'Mestre'}
                </button>
              ))}
          </div>

          {/* Status Banner */}
          <div
            className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
              status === 'checkmate_w'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : status === 'checkmate_b'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : inCheckColor
                ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                : 'bg-[var(--cg-bg)] border-[var(--cg-border)] text-[var(--cg-ink)]'
            }`}
          >
            {status === 'checkmate_w'
              ? 'Xeque-Mate! Vitória das Brancas!'
              : status === 'checkmate_b'
              ? 'Xeque-Mate! Vitória das Pretas.'
              : status === 'stalemate'
              ? 'Empate por Afogamento!'
              : inCheckColor
              ? `XEQUE no Rei das ${inCheckColor === 'w' ? 'Brancas' : 'Pretas'}!`
              : `Turno: ${turn === 'w' ? 'Brancas (Você)' : vsBot ? 'IA pensando...' : 'Pretas'}`}
          </div>

          {/* Captured Material */}
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] p-2.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[var(--cg-ink-muted)]">Capturas Brancas</span>
              {materialDelta > 0 && (
                <span className="text-[11px] font-bold text-emerald-400">+{materialDelta}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-0.5 min-h-[20px]">
              {capturedByWhite.length === 0 ? (
                <span className="text-[10px] text-[var(--cg-ink-muted)]">—</span>
              ) : (
                capturedByWhite.map((p, idx) => (
                  <div key={idx} className="w-5 h-5">
                    <StauntonPieceSvg piece={{ color: 'b', type: p }} />
                  </div>
                ))
              )}
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-[var(--cg-border)]">
              <span className="text-[11px] text-[var(--cg-ink-muted)]">Capturas Pretas</span>
              {materialDelta < 0 && (
                <span className="text-[11px] font-bold text-rose-400">+{Math.abs(materialDelta)}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-0.5 min-h-[20px]">
              {capturedByBlack.length === 0 ? (
                <span className="text-[10px] text-[var(--cg-ink-muted)]">—</span>
              ) : (
                capturedByBlack.map((p, idx) => (
                  <div key={idx} className="w-5 h-5">
                    <StauntonPieceSvg piece={{ color: 'w', type: p }} />
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Algebraic Move History */}
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] p-2.5">
            <div className="text-[11px] font-semibold text-[var(--cg-ink-muted)] mb-1.5">
              Histórico ({notation.length} lances · Roque suportado)
            </div>
            <div className="h-32 overflow-y-auto grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-mono text-[var(--cg-ink)] pr-1">
              {notation.length === 0 ? (
                <span className="col-span-2 text-[11px] font-sans text-[var(--cg-ink-muted)]">
                  Mova uma peça branca para começar.
                </span>
              ) : (
                Array.from({ length: Math.ceil(notation.length / 2) }).map((_, i) => (
                  <React.Fragment key={i}>
                    <div className="text-amber-300/90">
                      {i + 1}. {notation[i * 2]}
                    </div>
                    <div className="text-zinc-300">{notation[i * 2 + 1] || ''}</div>
                  </React.Fragment>
                ))
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleUndo}
              disabled={history.length === 0}
              className="flex-1 py-2 rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-semibold text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Desfazer
            </button>
            <button
              onClick={resetChess}
              className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Nova Partida
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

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

// ========================
// 3. JOGO DA MEMÓRIA PREMIUM (3D Flip, 3 Tamanhos, Combo, ★★★)
// ========================
type MemoryPreset = { id: '4x3' | '4x4' | '6x4'; label: string; pairs: number; colsClass: string };
const MEMORY_PRESETS: MemoryPreset[] = [
  { id: '4x3', label: '4×3 (Fácil)', pairs: 6, colsClass: 'grid-cols-4' },
  { id: '4x4', label: '4×4 (Padrão)', pairs: 8, colsClass: 'grid-cols-4' },
  { id: '6x4', label: '6×4 (Mestre)', pairs: 12, colsClass: 'grid-cols-6' },
];

export function MemoryGamePanel({
  bestMoves,
  onComplete,
}: {
  bestMoves: number;
  onComplete: (moves: number) => void;
}) {
  const [preset, setPreset] = useState<MemoryPreset>(MEMORY_PRESETS[1]);
  const [cards, setCards] = useState<MemoryCard[]>(() => createMemoryDeck(8));
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [locked, setLocked] = useState(false);

  const allMatched = cards.length > 0 && cards.every((c) => c.matched);

  useEffect(() => {
    if (allMatched || moves === 0) return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [allMatched, moves]);

  const startDeck = (nextPreset: MemoryPreset) => {
    setPreset(nextPreset);
    setCards(createMemoryDeck(nextPreset.pairs));
    setFlippedIds([]);
    setMoves(0);
    setCombo(0);
    setScore(0);
    setSeconds(0);
    setLocked(false);
    casualSfx.switch();
  };

  const handleCardClick = (id: string) => {
    if (locked || allMatched) return;
    const clicked = cards.find((c) => c.id === id);
    if (!clicked || clicked.flipped || clicked.matched) return;

    casualSfx.flip();
    const nextCards = cards.map((c) => (c.id === id ? { ...c, flipped: true } : c));
    const nextFlipped = [...flippedIds, id];
    setCards(nextCards);
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      setLocked(true);
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [idA, idB] = nextFlipped;
      const cardA = nextCards.find((c) => c.id === idA)!;
      const cardB = nextCards.find((c) => c.id === idB)!;

      if (cardA.symbol === cardB.symbol) {
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setScore((s) => s + 100 * nextCombo);
        window.setTimeout(() => {
          const matched = nextCards.map((c) =>
            c.id === idA || c.id === idB ? { ...c, matched: true } : c
          );
          setCards(matched);
          setFlippedIds([]);
          setLocked(false);
          if (matched.every((c) => c.matched)) {
            casualSfx.victory();
            onComplete(nextMoves);
          } else {
            casualSfx.match();
          }
        }, 280);
      } else {
        setCombo(0);
        window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c) => (c.id === idA || c.id === idB ? { ...c, flipped: false } : c))
          );
          setFlippedIds([]);
          setLocked(false);
        }, 680);
      }
    }
  };

  const stars =
    moves <= preset.pairs + 4 ? 3 : moves <= preset.pairs * 2 ? 2 : 1;

  return (
    <div className="w-full h-full flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h3 className="text-base font-bold text-[var(--cg-ink)]">Jogo da Memória</h3>
          </div>
          <div className="flex items-center gap-1.5">
            {MEMORY_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => startDeck(p)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                  preset.id === p.id
                    ? 'bg-violet-500 text-white border-violet-300'
                    : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Telemetry */}
        <div className="grid grid-cols-4 gap-2 mb-4 text-center text-xs">
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-2">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Jogadas</div>
            <div className="font-bold text-[var(--cg-ink)]">{moves}</div>
          </div>
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-2">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Tempo</div>
            <div className="font-bold font-mono text-[var(--cg-ink)]">{seconds}s</div>
          </div>
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-2">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Pontos</div>
            <div className="font-bold text-amber-300">
              {score} {combo > 1 ? `(${combo}x)` : ''}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-2">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Recorde</div>
            <div className="font-bold text-emerald-400">
              {bestMoves > 0 ? `${bestMoves} jog.` : '—'}
            </div>
          </div>
        </div>

        {/* 3D Flip Card Grid */}
        <div className={`grid ${preset.colsClass} gap-2.5`} style={{ perspective: '900px' }}>
          {cards.map((card) => {
            const revealed = card.flipped || card.matched;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleCardClick(card.id)}
                className="relative aspect-square rounded-xl cursor-pointer focus:outline-none"
                style={{
                  transformStyle: 'preserve-3d',
                  transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                  transform: revealed ? 'rotateY(180deg)' : 'rotateY(0deg)',
                }}
              >
                {/* Card Back */}
                <div
                  className="absolute inset-0 rounded-xl bg-gradient-to-br from-indigo-900 to-slate-900 border-2 border-indigo-400/30 flex items-center justify-center shadow-md hover:border-indigo-300/60"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <Sparkles className="w-5 h-5 text-indigo-300/60" />
                </div>

                {/* Card Front */}
                <div
                  className={`absolute inset-0 rounded-xl border-2 flex flex-col items-center justify-center shadow-lg ${
                    card.matched
                      ? 'bg-emerald-950/80 border-emerald-400'
                      : 'bg-[#181C2A] border-amber-400/60'
                  }`}
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  <span className="text-3xl leading-none" style={{ color: card.color }}>
                    {card.symbol}
                  </span>
                  <span className="mt-1 text-[10px] font-medium text-zinc-300">{card.label}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Victory Banner */}
        {allMatched && (
          <div className="mt-4 rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-black text-emerald-300">
                Memória Completa! {'★'.repeat(stars)}{'☆'.repeat(3 - stars)}
              </div>
              <div className="text-xs text-zinc-300">
                {moves} jogadas · {seconds}s · {score} pontos
              </div>
            </div>
            <button
              onClick={() => startDeck(preset)}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer"
            >
              Jogar Novamente
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
