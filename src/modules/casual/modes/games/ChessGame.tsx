import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Crown,
  EyeOff,
  Flame,
  Loader2,
  Palette,
  RotateCcw,
  Sparkles,
  Swords,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  applyChessMove,
  CHESS_PIECE_VALUES,
  createInitialCastlingRights,
  createInitialChessBoard,
  formatChessMoveNotation,
  getAllLegalChessMoves,
  getLegalChessMovesForSquare,
  isKingInCheck,
  pickChessBotMove,
  updateCastlingRights,
  type ChessBoard,
  type ChessCastlingRights,
  type ChessColor,
  type ChessDifficulty,
  type ChessMove,
  type ChessPiece,
  type ChessPieceType,
} from '../../../../shared/utils/casualGamesLogic';
import { casualSfx, isCasualAudioMuted, setCasualAudioMuted } from '../../../../shared/utils/casualAudio';
import { generateAiJson, useAiAvailability } from '../../../../services/aiService';
import { pairToChessCoord, parseChessBotMoveJson } from '../../../../shared/utils/aiJsonLogic';
import { AccessibleTooltip } from '../../../../shared/ui';
import { GameAiToggle } from '../../shared/GameAiToggle';

type ChaosCardId = 'teleport_pawn' | 'queen_shield' | 'freeze_piece' | 'swap_pos';

interface ChaosCardDef {
  id: ChaosCardId;
  label: string;
  desc: string;
  emoji: string;
}

const CHAOS_CARDS: ChaosCardDef[] = [
  { id: 'teleport_pawn', label: 'Teleporte de Peão', desc: 'Teleporta um peão seu para uma casa livre avançada.', emoji: '⚡' },
  { id: 'queen_shield', label: 'Escudo na Rainha', desc: 'Protege sua Rainha contra captura no próximo turno.', emoji: '🛡️' },
  { id: 'freeze_piece', label: 'Congelar Peça', desc: 'Congela uma peça inimiga (não-Rei) por 1 turno.', emoji: '❄️' },
  { id: 'swap_pos', label: 'Troca de Posição', desc: 'Troca a posição de duas peças suas no tabuleiro.', emoji: '🔄' },
];

type ChessThemeId = 'madeira' | 'marmore' | 'neon';
type ChessClockMode = 'livre' | 'blitz5' | 'rapido10';
type ChessMatchStatus =
  | 'playing'
  | 'checkmate_w'
  | 'checkmate_b'
  | 'stalemate'
  | 'timeout_w'
  | 'timeout_b';

interface ChessBoardTheme {
  id: ChessThemeId;
  label: string;
  swatch: string;
  frameClass: string;
  innerBorderClass: string;
  lightSquare: string;
  darkSquare: string;
  lastLight: string;
  lastDark: string;
  selectedSquare: string;
  checkSquare: string;
  coordOnLight: string;
  coordOnDark: string;
  legalDot: string;
  lastRing: string;
}

const CHESS_THEMES: Record<ChessThemeId, ChessBoardTheme> = {
  madeira: {
    id: 'madeira',
    label: 'Madeira Nobre',
    swatch: '#9E6B47',
    frameClass: 'bg-gradient-to-br from-[#3A2416] via-[#2B1D14] to-[#1D120B] border-[#6E492F]',
    innerBorderClass: 'border-[#1E130C]',
    lightSquare: 'bg-[#EADBC0]',
    darkSquare: 'bg-[#9E6B47]',
    lastLight: 'bg-[#F3DF82]',
    lastDark: 'bg-[#C79A3F]',
    selectedSquare: 'bg-emerald-400/90',
    checkSquare: 'bg-rose-600',
    coordOnLight: 'text-[#8C5A37]',
    coordOnDark: 'text-[#EADBC0]',
    legalDot: 'bg-zinc-950/35',
    lastRing: 'ring-amber-300/80',
  },
  marmore: {
    id: 'marmore',
    label: 'Mármore',
    swatch: '#94A3B8',
    frameClass: 'bg-gradient-to-br from-[#334155] via-[#1E293B] to-[#0F172A] border-[#64748B]/70',
    innerBorderClass: 'border-[#0F172A]',
    lightSquare: 'bg-[#F1F5F9]',
    darkSquare: 'bg-[#64748B]',
    lastLight: 'bg-[#BAE6FD]',
    lastDark: 'bg-[#38BDF8]/80',
    selectedSquare: 'bg-teal-400/90',
    checkSquare: 'bg-rose-600',
    coordOnLight: 'text-[#475569]',
    coordOnDark: 'text-[#F1F5F9]',
    legalDot: 'bg-slate-900/35',
    lastRing: 'ring-sky-300/90',
  },
  neon: {
    id: 'neon',
    label: 'Neon',
    swatch: '#22D3EE',
    frameClass:
      'bg-gradient-to-br from-[#13112B] via-[#090B1A] to-[#05060F] border-cyan-400/50 shadow-[0_0_32px_rgba(34,211,238,0.18)]',
    innerBorderClass: 'border-cyan-500/40',
    lightSquare: 'bg-[#1D2542]',
    darkSquare: 'bg-[#0C1124]',
    lastLight: 'bg-[#2B3E70]',
    lastDark: 'bg-[#182952]',
    selectedSquare: 'bg-cyan-400/55',
    checkSquare: 'bg-fuchsia-600',
    coordOnLight: 'text-cyan-300/80',
    coordOnDark: 'text-fuchsia-300/70',
    legalDot: 'bg-cyan-300/75 shadow-[0_0_8px_rgba(34,211,238,0.8)]',
    lastRing: 'ring-cyan-300/85',
  },
};

const CLOCK_MODES: Array<{ id: ChessClockMode; label: string; seconds: number | null }> = [
  { id: 'livre', label: 'Livre', seconds: null },
  { id: 'blitz5', label: 'Blitz 5+0', seconds: 300 },
  { id: 'rapido10', label: 'Rápido 10+0', seconds: 600 },
];

function formatClockTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ========================
// Crisp Staunton SVG Chess Pieces
// ========================
function StauntonPieceSvg({
  piece,
  neonTheme = false,
}: {
  piece: ChessPiece;
  neonTheme?: boolean;
}) {
  const isW = piece.color === 'w';
  const fill = isW
    ? neonTheme
      ? '#ECFEFF'
      : '#FFFDF7'
    : neonTheme
      ? '#1E1B4B'
      : '#1E2430';
  const stroke = isW
    ? neonTheme
      ? '#0891B2'
      : '#292524'
    : neonTheme
      ? '#F472B6'
      : '#E2E8F0';
  const accent = isW
    ? neonTheme
      ? '#A5F3FC'
      : '#E7DEC8'
    : neonTheme
      ? '#312E81'
      : '#334155';

  return (
    <svg
      viewBox="0 0 45 45"
      className={`w-[82%] h-[82%] pointer-events-none select-none ${
        neonTheme
          ? isW
            ? 'drop-shadow-[0_0_5px_rgba(34,211,238,0.55)]'
            : 'drop-shadow-[0_0_5px_rgba(244,114,182,0.55)]'
          : 'drop-shadow-[0_2px_2px_rgba(0,0,0,0.42)]'
      }`}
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
  whiteClock: number;
  blackClock: number;
}

// ========================
// 7. XADREZ PREMIUM (Temas Visuais, Destaque Animado, Relógio Blitz/Rápido/Livre)
// ========================
export function ChessGamePanel({ wins, onWin }: { wins: number; onWin: () => void }) {
  const [board, setBoard] = useState<ChessBoard>(() => createInitialChessBoard());
  const [turn, setTurn] = useState<ChessColor>('w');
  const [castling, setCastling] = useState<ChessCastlingRights>(() => createInitialCastlingRights());
  const [vsBot, setVsBot] = useState(true);
  const [difficulty, setDifficulty] = useState<ChessDifficulty>('medio');
  const [themeId, setThemeId] = useState<ChessThemeId>('madeira');
  const [clockMode, setClockMode] = useState<ChessClockMode>('livre');
  const [whiteClock, setWhiteClock] = useState<number>(300);
  const [blackClock, setBlackClock] = useState<number>(300);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [lastMove, setLastMove] = useState<ChessMove | null>(null);
  const [moveAnimSeq, setMoveAnimSeq] = useState(0);
  const [history, setHistory] = useState<ChessSnapshot[]>([]);
  const [notation, setNotation] = useState<string[]>([]);
  const [capturedByWhite, setCapturedByWhite] = useState<ChessPieceType[]>([]);
  const [capturedByBlack, setCapturedByBlack] = useState<ChessPieceType[]>([]);
  const [pendingPromo, setPendingPromo] = useState<{ from: [number, number]; to: [number, number] } | null>(null);
  const [status, setStatus] = useState<ChessMatchStatus>('playing');
  const [muted, setMuted] = useState(isCasualAudioMuted());
  const { available: aiAvailable } = useAiAvailability();
  const [aiGemmaEnabled, setAiGemmaEnabled] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [botReaction, setBotReaction] = useState<string | null>(null);

  // Xadrez Caótico & Névoa de Guerra
  const [chaosMode, setChaosMode] = useState(false);
  const [fogOfWar, setFogOfWar] = useState(false);
  const [whiteCards, setWhiteCards] = useState<ChaosCardId[]>([]);
  const [blackCards, setBlackCards] = useState<ChaosCardId[]>([]);
  const [queenShieldColor, setQueenShieldColor] = useState<ChessColor | null>(null);
  const [frozenSq, setFrozenSq] = useState<[number, number] | null>(null);
  const [chaosNotice, setChaosNotice] = useState<string | null>(null);
  const [turnCount, setTurnCount] = useState(0);

  const onWinRef = useRef(onWin);
  useEffect(() => {
    onWinRef.current = onWin;
  }, [onWin]);

  const theme = CHESS_THEMES[themeId];
  const clockSpec = CLOCK_MODES.find((m) => m.id === clockMode) ?? CLOCK_MODES[0];

  const legalMoves = useMemo(() => {
    if (!selected) return [];
    if (frozenSq && frozenSq[0] === selected[0] && frozenSq[1] === selected[1]) return [];
    const raw = getLegalChessMovesForSquare(board, selected[0], selected[1], castling);
    if (!queenShieldColor) return raw;
    return raw.filter(([tr, tc]) => {
      const t = board[tr][tc];
      return !(t && t.type === 'Q' && t.color === queenShieldColor);
    });
  }, [board, selected, castling, frozenSq, queenShieldColor]);

  // Fog of War: visible squares for the human perspective (or active turn in 2P)
  const fogViewer: ChessColor = vsBot ? 'w' : turn;
  const visibleSquares = useMemo(() => {
    if (!fogOfWar) return null;
    const vis = new Set<string>();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p || p.color !== fogViewer) continue;
        vis.add(`${r}-${c}`);
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) vis.add(`${nr}-${nc}`);
          }
        }
        const moves = getLegalChessMovesForSquare(board, r, c, castling);
        for (const [mr, mc] of moves) vis.add(`${mr}-${mc}`);
      }
    }
    return vis;
  }, [board, castling, fogOfWar, fogViewer]);

  const materialDelta = useMemo(() => {
    const sum = (arr: ChessPieceType[]) =>
      arr.reduce((acc, p) => acc + Math.round(CHESS_PIECE_VALUES[p] / 100), 0);
    return sum(capturedByWhite) - sum(capturedByBlack);
  }, [capturedByWhite, capturedByBlack]);

  const useChaosCard = (cardId: ChaosCardId, idx: number) => {
    if (status !== 'playing' || (vsBot && turn === 'b')) return;
    const nextBoard = board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
    let applied = false;

    if (cardId === 'teleport_pawn') {
      const pawns: Array<[number, number]> = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (nextBoard[r][c]?.color === turn && nextBoard[r][c]?.type === 'P') {
            pawns.push([r, c]);
          }
        }
      }
      const dir = turn === 'w' ? -1 : 1;
      for (const [pr, pc] of pawns) {
        const tr = pr + dir * 2;
        if (tr >= 1 && tr <= 6 && !nextBoard[tr][pc]) {
          nextBoard[tr][pc] = nextBoard[pr][pc];
          nextBoard[pr][pc] = null;
          setBoard(nextBoard);
          setChaosNotice('⚡ Teleporte de Peão ativado! Peão avançou 2 casas.');
          applied = true;
          break;
        }
      }
      if (!applied) setChaosNotice('Nenhum peão com casa livre 2 passos à frente.');
    } else if (cardId === 'queen_shield') {
      setQueenShieldColor(turn);
      setChaosNotice('🛡️ Escudo na Rainha ativado por 1 turno!');
      applied = true;
    } else if (cardId === 'freeze_piece') {
      const opp: ChessColor = turn === 'w' ? 'b' : 'w';
      const targets: Array<[number, number]> = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = nextBoard[r][c];
          if (p && p.color === opp && p.type !== 'K') targets.push([r, c]);
        }
      }
      if (targets.length > 0) {
        const pick = targets[Math.floor(Math.random() * targets.length)];
        setFrozenSq(pick);
        setChaosNotice(`❄️ Peça inimiga em ${pairToChessCoord(pick)} congelada por 1 turno!`);
        applied = true;
      }
    } else if (cardId === 'swap_pos') {
      const mine: Array<[number, number]> = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = nextBoard[r][c];
          if (p && p.color === turn && p.type !== 'K') mine.push([r, c]);
        }
      }
      if (mine.length >= 2) {
        const [a, b] = [mine[0], mine[mine.length - 1]];
        const tmp = nextBoard[a[0]][a[1]];
        nextBoard[a[0]][a[1]] = nextBoard[b[0]][b[1]];
        nextBoard[b[0]][b[1]] = tmp;
        setBoard(nextBoard);
        setChaosNotice(
          `🔄 Troca de Posição entre ${pairToChessCoord(a)} e ${pairToChessCoord(b)}!`
        );
        applied = true;
      }
    }

    if (applied) {
      casualSfx.match();
      if (turn === 'w') {
        setWhiteCards((prev) => prev.filter((_, i) => i !== idx));
      } else {
        setBlackCards((prev) => prev.filter((_, i) => i !== idx));
      }
    }
  };

  const checkEndgame = useCallback(
    (nextBoard: ChessBoard, nextTurn: ChessColor, nextCastling: ChessCastlingRights) => {
      const nextLegal = getAllLegalChessMoves(nextBoard, nextTurn, nextCastling);
      if (nextLegal.length === 0) {
        if (isKingInCheck(nextBoard, nextTurn)) {
          if (nextTurn === 'b') {
            setStatus('checkmate_w');
            casualSfx.victory();
            onWinRef.current();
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
    []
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
            whiteClock,
            blackClock,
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
      setMoveAnimSeq((seq) => seq + 1);
      setNotation((prev) => [...prev, note]);
      setSelected(null);
      setTurn(nextTurn);
      if (frozenSq && board[frozenSq[0]][frozenSq[1]]?.color === turn) {
        setFrozenSq(null);
      }
      if (queenShieldColor === nextTurn) {
        setQueenShieldColor(null);
      }
      const nextCount = turnCount + 1;
      setTurnCount(nextCount);
      if (chaosMode && nextCount % 3 === 0) {
        const drawn = CHAOS_CARDS[Math.floor(Math.random() * CHAOS_CARDS.length)].id;
        if (nextTurn === 'w') {
          setWhiteCards((prev) => (prev.length < 3 ? [...prev, drawn] : prev));
        } else {
          setBlackCards((prev) => (prev.length < 3 ? [...prev, drawn] : prev));
        }
        setChaosNotice(`🃏 Nova carta tática comprada!`);
      }
      checkEndgame(nextBoard, nextTurn, nextCastling);
    },
    [
      blackClock,
      board,
      capturedByBlack,
      capturedByWhite,
      castling,
      chaosMode,
      checkEndgame,
      frozenSq,
      lastMove,
      notation,
      queenShieldColor,
      turn,
      turnCount,
      whiteClock,
    ]
  );

  // Match clock countdown (starts once first move is made)
  useEffect(() => {
    if (clockSpec.seconds === null || status !== 'playing' || notation.length === 0) return;

    const timer = window.setInterval(() => {
      if (turn === 'w') {
        setWhiteClock((prev) => {
          if (prev <= 1) {
            setStatus('timeout_w');
            casualSfx.defeat();
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackClock((prev) => {
          if (prev <= 1) {
            setStatus('timeout_b');
            casualSfx.victory();
            onWinRef.current();
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [clockSpec.seconds, notation.length, status, turn]);

  // Bot turn
  useEffect(() => {
    if (!vsBot || turn !== 'b' || status !== 'playing' || pendingPromo) return;

    if (!aiGemmaEnabled || !aiAvailable) {
      const timer = window.setTimeout(() => {
        const botMove = pickChessBotMove(board, 'b', difficulty, castling);
        if (!botMove) {
          checkEndgame(board, 'b', castling);
          return;
        }
        commitMove(botMove, false);
      }, 360);
      return () => window.clearTimeout(timer);
    }

    let cancelled = false;
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      const legalMoves = getAllLegalChessMoves(board, 'b', castling);
      if (legalMoves.length === 0) {
        checkEndgame(board, 'b', castling);
        return;
      }

      setAiThinking(true);
      try {
        const boardLines = board
          .map((row, r) => {
            const rank = 8 - r;
            const cells = row
              .map((cell) => (cell ? `${cell.color}${cell.type}` : '..'))
              .join(' ');
            return `${rank}: ${cells}`;
          })
          .join('\n');

        const moveList = legalMoves
          .slice(0, 48)
          .map((m) => `${pairToChessCoord(m.from)}->${pairToChessCoord(m.to)}`)
          .join(', ');

        const prompt = [
          `Você joga com as PRETAS (b) no Xadrez. Escolha um lance FORTE da lista de lances legais abaixo.`,
          `Tabuleiro (w=Brancas, b=Pretas):\n${boardLines}`,
          `Último lance: ${lastMove ? `${pairToChessCoord(lastMove.from)}->${pairToChessCoord(lastMove.to)}` : 'início'}`,
          `Lances legais disponíveis: ${moveList}`,
          `Responda APENAS JSON válido: {"from":"e7","to":"e5","reaction":"frase curta opcional (máx 8 palavras)"}`,
        ].join('\n');

        const res = await generateAiJson(
          {
            prompt,
            systemPrompt: 'Você é um enxadrista tático respondendo apenas em JSON válido.',
            temperature: 0.3,
            maxOutputTokens: 140,
            signal: ctrl.signal,
          },
          (raw) => parseChessBotMoveJson(raw, legalMoves)
        );

        if (cancelled) return;
        if (res.data.move) {
          setBotReaction(res.data.reaction || null);
          commitMove(res.data.move, false);
          return;
        }
      } catch {
        // silent deterministic fallback
      } finally {
        if (!cancelled) setAiThinking(false);
      }

      if (!cancelled) {
        const fallbackMove = pickChessBotMove(board, 'b', difficulty, castling);
        if (fallbackMove) commitMove(fallbackMove, false);
      }
    }, 260);

    return () => {
      cancelled = true;
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [
    vsBot,
    aiGemmaEnabled,
    aiAvailable,
    turn,
    status,
    pendingPromo,
    board,
    difficulty,
    castling,
    lastMove,
    commitMove,
    checkEndgame,
  ]);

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
    setWhiteClock(snap.whiteClock);
    setBlackClock(snap.blackClock);
    setHistory((prev) => prev.slice(0, -1));
    setSelected(null);
    setPendingPromo(null);
    setStatus('playing');
    setAiThinking(false);
    setBotReaction(null);
    casualSfx.click();
  };

  const resetChess = (nextClockMode?: ChessClockMode) => {
    const modeToUse = nextClockMode ?? clockMode;
    const targetSeconds = CLOCK_MODES.find((m) => m.id === modeToUse)?.seconds ?? 300;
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
    setWhiteClock(targetSeconds);
    setBlackClock(targetSeconds);
    setStatus('playing');
    setAiThinking(false);
    setBotReaction(null);
    setWhiteCards([]);
    setBlackCards([]);
    setQueenShieldColor(null);
    setFrozenSq(null);
    setChaosNotice(null);
    setTurnCount(0);
    casualSfx.switch();
  };

  const inCheckColor: ChessColor | null =
    status === 'playing' && isKingInCheck(board, turn) ? turn : null;

  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  return (
    <div className="w-full h-full flex items-center justify-center p-4 overflow-y-auto">
      <style>{`
        @keyframes chess-piece-pop {
          0% { transform: scale(0.84) translateY(-4px); opacity: 0.78; }
          65% { transform: scale(1.06) translateY(0); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes chess-check-pulse {
          0%, 100% { box-shadow: inset 0 0 0 2px rgba(254, 205, 211, 0.85), inset 0 0 18px rgba(244, 63, 94, 0.9); }
          50% { box-shadow: inset 0 0 0 4px rgba(255, 255, 255, 0.95), inset 0 0 26px rgba(225, 29, 72, 1); }
        }
        @keyframes chess-last-glow {
          0% { opacity: 0.95; }
          100% { opacity: 0.35; }
        }
      `}</style>
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-[minmax(0,512px)_1fr] gap-5 items-start">
        {/* Left: Tournament Chess Board + Optional Clocks */}
        <div className="relative mx-auto w-full max-w-[512px] space-y-2.5">
          {clockSpec.seconds !== null && (
            <div className="flex items-center justify-between gap-2 px-1">
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono font-bold transition-all ${
                  turn === 'b' && status === 'playing'
                    ? blackClock <= 30
                      ? 'bg-rose-500/20 border-rose-400 text-rose-200 animate-pulse'
                      : 'bg-amber-500/15 border-amber-400/70 text-amber-200'
                    : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{vsBot ? 'IA (Pretas)' : 'Pretas'}</span>
                <span className="text-sm font-black">{formatClockTime(blackClock)}</span>
              </div>

              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono font-bold transition-all ${
                  turn === 'w' && status === 'playing'
                    ? whiteClock <= 30
                      ? 'bg-rose-500/20 border-rose-400 text-rose-200 animate-pulse'
                      : 'bg-emerald-500/15 border-emerald-400/70 text-emerald-200'
                    : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Brancas</span>
                <span className="text-sm font-black">{formatClockTime(whiteClock)}</span>
              </div>
            </div>
          )}

          <div className={`rounded-2xl p-2.5 border-2 shadow-2xl transition-colors ${theme.frameClass}`}>
            <div className={`grid grid-cols-8 aspect-square rounded-lg overflow-hidden border ${theme.innerBorderClass}`}>
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const isLight = (r + c) % 2 === 0;
                  const isSelected = selected?.[0] === r && selected?.[1] === c;
                  const isLegal = legalMoves.some(([mr, mc]) => mr === r && mc === c);
                  const isLastFrom = lastMove?.from[0] === r && lastMove?.from[1] === c;
                  const isLastTo = lastMove?.to[0] === r && lastMove?.to[1] === c;
                  const isLast = isLastFrom || isLastTo;
                  const isCheckKing =
                    inCheckColor !== null && cell?.type === 'K' && cell.color === inCheckColor;
                  const isFogged = visibleSquares !== null && !visibleSquares.has(`${r}-${c}`);
                  const isFrozen = frozenSq !== null && frozenSq[0] === r && frozenSq[1] === c;
                  const isShieldedQueen =
                    queenShieldColor !== null && cell?.type === 'Q' && cell.color === queenShieldColor;

                  let bgClass = isLight ? theme.lightSquare : theme.darkSquare;
                  if (isLast && !isFogged) bgClass = isLight ? theme.lastLight : theme.lastDark;
                  if (isSelected) bgClass = theme.selectedSquare;
                  if (isCheckKing && !isFogged) bgClass = theme.checkSquare;

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleSquareClick(r, c)}
                      style={
                        isCheckKing && !isFogged
                          ? { animation: 'chess-check-pulse 1.15s ease-in-out infinite' }
                          : undefined
                      }
                      className={`relative flex items-center justify-center transition-colors duration-200 cursor-pointer ${bgClass}`}
                    >
                      {isFogged && (
                        <span className="pointer-events-none absolute inset-0 bg-zinc-950/88 z-20" />
                      )}
                      {isFrozen && !isFogged && (
                        <span className="pointer-events-none absolute inset-0 bg-cyan-400/30 ring-2 ring-inset ring-cyan-300 z-10" />
                      )}
                      {isShieldedQueen && !isFogged && (
                        <span className="pointer-events-none absolute inset-0 ring-2 ring-inset ring-amber-300 bg-amber-400/20 z-10" />
                      )}
                      {/* Subtle Last Move Animated Highlight Ring */}
                      {isLast && !isSelected && !isCheckKing && !isFogged && (
                        <span
                          key={`last-${moveAnimSeq}-${r}-${c}`}
                          className={`pointer-events-none absolute inset-0.5 rounded-sm ring-2 ring-inset ${theme.lastRing}`}
                          style={{ animation: 'chess-last-glow 0.7s ease-out forwards' }}
                        />
                      )}

                      {/* Coordinate labels */}
                      {c === 0 && (
                        <span
                          className={`absolute top-0.5 left-1 text-[9px] font-bold leading-none ${
                            isLight ? theme.coordOnLight : theme.coordOnDark
                          }`}
                        >
                          {8 - r}
                        </span>
                      )}
                      {r === 7 && (
                        <span
                          className={`absolute bottom-0.5 right-1 text-[9px] font-bold leading-none ${
                            isLight ? theme.coordOnLight : theme.coordOnDark
                          }`}
                        >
                          {files[c]}
                        </span>
                      )}

                      {cell && (
                        <div
                          key={isLastTo ? `moved-${moveAnimSeq}` : undefined}
                          className="w-full h-full flex items-center justify-center"
                          style={
                            isLastTo
                              ? { animation: 'chess-piece-pop 240ms cubic-bezier(0.22, 1, 0.36, 1)' }
                              : undefined
                          }
                        >
                          <StauntonPieceSvg piece={cell} neonTheme={themeId === 'neon'} />
                        </div>
                      )}

                      {/* Legal move indicator */}
                      {isLegal && !cell && (
                        <span className={`w-3.5 h-3.5 rounded-full pointer-events-none ${theme.legalDot}`} />
                      )}
                      {isLegal && cell && (
                        <span className="absolute inset-1 rounded-full border-[3px] border-rose-500/85 pointer-events-none" />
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
                      type="button"
                      onClick={() => {
                        const move: ChessMove = { ...pendingPromo, promotion: pt };
                        setPendingPromo(null);
                        commitMove(move, true);
                      }}
                      className="w-14 h-14 rounded-xl bg-zinc-800 hover:bg-amber-500/20 border border-white/15 hover:border-amber-400 flex items-center justify-center cursor-pointer"
                    >
                      <StauntonPieceSvg piece={{ color: turn, type: pt }} neonTheme={themeId === 'neon'} />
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
                type="button"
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

          {/* Board Theme Selector */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-[var(--cg-ink-muted)] flex items-center gap-1 mr-0.5">
              <Palette className="w-3 h-3" />
              Tema:
            </span>
            {(Object.keys(CHESS_THEMES) as ChessThemeId[]).map((id) => {
              const t = CHESS_THEMES[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setThemeId(id);
                    casualSfx.click();
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                    themeId === id
                      ? 'bg-amber-500/20 text-amber-200 border-amber-400'
                      : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/25"
                    style={{ backgroundColor: t.swatch }}
                  />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Clock Mode Selector */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-[var(--cg-ink-muted)] flex items-center gap-1 mr-0.5">
              <Clock className="w-3 h-3" />
              Relógio:
            </span>
            {CLOCK_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setClockMode(m.id);
                  resetChess(m.id);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                  clockMode === m.id
                    ? 'bg-sky-500 text-zinc-950 border-sky-300'
                    : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Mode & Difficulty */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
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
                  type="button"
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

            {vsBot && (
              <GameAiToggle
                enabled={aiGemmaEnabled}
                onChange={setAiGemmaEnabled}
                compact
              />
            )}

            <AccessibleTooltip content="Xadrez Caótico: compra 1 carta tática a cada 3 turnos (Teleporte, Escudo, Congelar, Troca)">
              <button
                type="button"
                onClick={() => {
                  setChaosMode((v) => !v);
                  casualSfx.click();
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                  chaosMode
                    ? 'bg-orange-500 text-zinc-950 border-orange-300'
                    : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                Caótico
              </button>
            </AccessibleTooltip>

            <AccessibleTooltip content="Névoa de Guerra: escurece casas fora do alcance/visão das suas peças">
              <button
                type="button"
                onClick={() => {
                  setFogOfWar((v) => !v);
                  casualSfx.click();
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                  fogOfWar
                    ? 'bg-indigo-500 text-white border-indigo-300'
                    : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                Névoa
              </button>
            </AccessibleTooltip>
          </div>

          {/* Chaos Mode Tactical Cards Hand */}
          {chaosMode && (
            <div className="rounded-xl bg-orange-950/25 border border-orange-500/30 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-orange-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Cartas Táticas ({turn === 'w' ? 'Brancas' : 'Pretas'})
                </span>
                <span className="text-[10px] text-zinc-400">
                  Próxima em {3 - (turnCount % 3)} turno(s)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(turn === 'w' ? whiteCards : blackCards).length === 0 ? (
                  <span className="text-[11px] text-zinc-400">
                    Jogue 3 turnos para comprar sua primeira carta de poder.
                  </span>
                ) : (
                  (turn === 'w' ? whiteCards : blackCards).map((cid, idx) => {
                    const def = CHAOS_CARDS.find((c) => c.id === cid)!;
                    return (
                      <AccessibleTooltip key={`${cid}-${idx}`} content={def.desc}>
                        <button
                          type="button"
                          onClick={() => useChaosCard(cid, idx)}
                          className="px-2 py-1 rounded-lg bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/50 text-orange-100 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <span>{def.emoji}</span>
                          <span>{def.label}</span>
                        </button>
                      </AccessibleTooltip>
                    );
                  })
                )}
              </div>
              {chaosNotice && (
                <div className="text-[10px] text-amber-200/90 font-medium">{chaosNotice}</div>
              )}
            </div>
          )}

          {/* Status Banner */}
          <div
            className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
              status === 'checkmate_w' || status === 'timeout_b'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : status === 'checkmate_b' || status === 'timeout_w'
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
                : status === 'timeout_b'
                  ? 'Tempo esgotado das Pretas! Vitória das Brancas!'
                  : status === 'timeout_w'
                    ? 'Tempo esgotado das Brancas! Vitória das Pretas.'
                    : status === 'stalemate'
                      ? 'Empate por Afogamento!'
                      : inCheckColor
                        ? `XEQUE no Rei das ${inCheckColor === 'w' ? 'Brancas' : 'Pretas'}!`
                        : `Turno: ${turn === 'w' ? 'Brancas (Você)' : vsBot ? (aiThinking ? 'Gemma pensando...' : 'IA pensando...') : 'Pretas'}`}
          </div>

          {vsBot && aiGemmaEnabled && (aiThinking || botReaction) && (
            <div className="rounded-xl px-3 py-2 text-[11px] bg-violet-500/10 border border-violet-400/30 text-violet-200 flex items-center gap-2">
              {aiThinking ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>Gemma analisando posição...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                  <span className="truncate">&ldquo;{botReaction}&rdquo;</span>
                </>
              )}
            </div>
          )}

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
                    <StauntonPieceSvg piece={{ color: 'b', type: p }} neonTheme={themeId === 'neon'} />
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
                    <StauntonPieceSvg piece={{ color: 'w', type: p }} neonTheme={themeId === 'neon'} />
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
            <div className="h-28 overflow-y-auto grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-mono text-[var(--cg-ink)] pr-1">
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
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="flex-1 py-2 rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-semibold text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Desfazer
            </button>
            <button
              type="button"
              onClick={() => resetChess()}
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

export default ChessGamePanel;
