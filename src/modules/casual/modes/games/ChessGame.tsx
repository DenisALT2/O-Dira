import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Crown,
  EyeOff,
  Flame,
  Loader2,
  LogOut,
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
    label: 'Casa de Repouso',
    swatch: '#9A633C',
    frameClass: 'bg-[#2B1B12] border-[#7A5033] shadow-[6px_6px_0_0_#0E0805]',
    innerBorderClass: 'border-[#160D08]',
    lightSquare:
      'bg-[#EDD9B4] shadow-[inset_2px_2px_0_rgba(255,252,240,0.45),inset_-2px_-2px_0_rgba(122,78,44,0.2)]',
    darkSquare:
      'bg-[#9A633C] shadow-[inset_2px_2px_0_rgba(255,215,175,0.18),inset_-2px_-2px_0_rgba(42,21,10,0.35)]',
    lastLight: 'bg-[#F5DE7A] shadow-[inset_2px_2px_0_rgba(255,255,255,0.4)]',
    lastDark: 'bg-[#C9963B] shadow-[inset_2px_2px_0_rgba(255,230,150,0.25)]',
    selectedSquare: 'bg-[#56C271]',
    checkSquare: 'bg-[#D93848]',
    coordOnLight: 'text-[#7B4B2A]',
    coordOnDark: 'text-[#F3E2C1]',
    legalDot: 'bg-[#2B1B12]/45',
    lastRing: 'ring-[#FDE047]',
  },
  marmore: {
    id: 'marmore',
    label: 'Mármore',
    swatch: '#94A3B8',
    frameClass: 'bg-[#1E293B] border-[#64748B] shadow-[6px_6px_0_0_#090D14]',
    innerBorderClass: 'border-[#0F172A]',
    lightSquare:
      'bg-[#E8EEF5] shadow-[inset_2px_2px_0_rgba(255,255,255,0.6),inset_-2px_-2px_0_rgba(71,85,105,0.18)]',
    darkSquare:
      'bg-[#64748B] shadow-[inset_2px_2px_0_rgba(226,232,240,0.2),inset_-2px_-2px_0_rgba(15,23,42,0.35)]',
    lastLight: 'bg-[#BAE6FD]',
    lastDark: 'bg-[#38BDF8]',
    selectedSquare: 'bg-[#2DD4BF]',
    checkSquare: 'bg-[#E11D48]',
    coordOnLight: 'text-[#475569]',
    coordOnDark: 'text-[#F1F5F9]',
    legalDot: 'bg-slate-900/45',
    lastRing: 'ring-sky-200',
  },
  neon: {
    id: 'neon',
    label: 'CRT Arcade',
    swatch: '#22D3EE',
    frameClass:
      'bg-[#0D1022] border-cyan-400 shadow-[6px_6px_0_0_#05060E,0_0_24px_rgba(34,211,238,0.18)]',
    innerBorderClass: 'border-cyan-500/70',
    lightSquare: 'bg-[#1D2646] shadow-[inset_2px_2px_0_rgba(56,189,248,0.18)]',
    darkSquare: 'bg-[#0C1124] shadow-[inset_2px_2px_0_rgba(15,23,42,0.5)]',
    lastLight: 'bg-[#2B3E70]',
    lastDark: 'bg-[#182952]',
    selectedSquare: 'bg-cyan-400/70',
    checkSquare: 'bg-fuchsia-600',
    coordOnLight: 'text-cyan-300',
    coordOnDark: 'text-fuchsia-300',
    legalDot: 'bg-cyan-300',
    lastRing: 'ring-cyan-300',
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
// Crisp 16x16 Pixel-Art Chess Pieces (Casa de Repouso)
// ========================
function PixelChessPieceSvg({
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
      : '#FBF3DF'
    : neonTheme
      ? '#1E1B4B'
      : '#2B221E';
  const stroke = isW
    ? neonTheme
      ? '#0891B2'
      : '#3B2314'
    : neonTheme
      ? '#F472B6'
      : '#E8D7BC';
  const shade = isW
    ? neonTheme
      ? '#A5F3FC'
      : '#DFC79C'
    : neonTheme
      ? '#312E81'
      : '#4A3A32';

  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`w-[82%] h-[82%] pointer-events-none select-none ${
        neonTheme
          ? isW
            ? 'drop-shadow-[2px_2px_0_rgba(8,145,178,0.8)]'
            : 'drop-shadow-[2px_2px_0_rgba(244,114,182,0.75)]'
          : 'drop-shadow-[2px_2px_0_rgba(12,7,4,0.65)]'
      }`}
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      {piece.type === 'P' && (
        <g>
          <rect x="6" y="3" width="4" height="1" fill={stroke} />
          <rect x="5" y="4" width="6" height="3" fill={stroke} />
          <rect x="6" y="7" width="4" height="1" fill={stroke} />
          <rect x="5" y="8" width="6" height="3" fill={stroke} />
          <rect x="4" y="11" width="8" height="1" fill={stroke} />
          <rect x="3" y="12" width="10" height="3" fill={stroke} />
          <rect x="6" y="4" width="4" height="3" fill={fill} />
          <rect x="7" y="7" width="2" height="1" fill={shade} />
          <rect x="6" y="8" width="4" height="3" fill={fill} />
          <rect x="8" y="8" width="2" height="3" fill={shade} />
          <rect x="4" y="12" width="8" height="2" fill={fill} />
          <rect x="5" y="12" width="6" height="1" fill={shade} />
        </g>
      )}
      {piece.type === 'R' && (
        <g>
          <rect x="3" y="2" width="3" height="3" fill={stroke} />
          <rect x="6" y="3" width="4" height="2" fill={stroke} />
          <rect x="10" y="2" width="3" height="3" fill={stroke} />
          <rect x="3" y="5" width="10" height="2" fill={stroke} />
          <rect x="4" y="7" width="8" height="4" fill={stroke} />
          <rect x="3" y="11" width="10" height="4" fill={stroke} />
          <rect x="4" y="3" width="1" height="2" fill={fill} />
          <rect x="7" y="4" width="2" height="1" fill={fill} />
          <rect x="11" y="3" width="1" height="2" fill={fill} />
          <rect x="4" y="5" width="8" height="1" fill={fill} />
          <rect x="5" y="6" width="6" height="5" fill={fill} />
          <rect x="9" y="6" width="2" height="5" fill={shade} />
          <rect x="4" y="12" width="8" height="2" fill={fill} />
          <rect x="4" y="11" width="8" height="1" fill={shade} />
        </g>
      )}
      {piece.type === 'N' && (
        <g>
          <rect x="7" y="2" width="3" height="1" fill={stroke} />
          <rect x="5" y="3" width="6" height="2" fill={stroke} />
          <rect x="3" y="5" width="9" height="3" fill={stroke} />
          <rect x="3" y="8" width="4" height="1" fill={stroke} />
          <rect x="6" y="8" width="6" height="3" fill={stroke} />
          <rect x="3" y="11" width="10" height="4" fill={stroke} />
          <rect x="8" y="3" width="2" height="1" fill={fill} />
          <rect x="6" y="4" width="4" height="2" fill={fill} />
          <rect x="4" y="6" width="7" height="1" fill={fill} />
          <rect x="4" y="7" width="2" height="1" fill={fill} />
          <rect x="7" y="7" width="4" height="4" fill={fill} />
          <rect x="9" y="5" width="2" height="6" fill={shade} />
          <rect x="6" y="5" width="1" height="1" fill={stroke} />
          <rect x="4" y="12" width="8" height="2" fill={fill} />
          <rect x="5" y="11" width="6" height="1" fill={shade} />
        </g>
      )}
      {piece.type === 'B' && (
        <g>
          <rect x="7" y="1" width="2" height="2" fill={stroke} />
          <rect x="6" y="3" width="4" height="2" fill={stroke} />
          <rect x="4" y="5" width="8" height="4" fill={stroke} />
          <rect x="5" y="9" width="6" height="2" fill={stroke} />
          <rect x="3" y="11" width="10" height="4" fill={stroke} />
          <rect x="7" y="2" width="2" height="1" fill={shade} />
          <rect x="7" y="4" width="2" height="1" fill={fill} />
          <rect x="5" y="5" width="6" height="4" fill={fill} />
          <rect x="9" y="5" width="2" height="4" fill={shade} />
          <rect x="7" y="6" width="2" height="2" fill={stroke} />
          <rect x="6" y="10" width="4" height="1" fill={shade} />
          <rect x="4" y="12" width="8" height="2" fill={fill} />
        </g>
      )}
      {piece.type === 'Q' && (
        <g>
          <rect x="2" y="3" width="2" height="2" fill={stroke} />
          <rect x="5" y="2" width="2" height="2" fill={stroke} />
          <rect x="9" y="2" width="2" height="2" fill={stroke} />
          <rect x="12" y="3" width="2" height="2" fill={stroke} />
          <rect x="3" y="4" width="10" height="5" fill={stroke} />
          <rect x="4" y="9" width="8" height="2" fill={stroke} />
          <rect x="3" y="11" width="10" height="4" fill={stroke} />
          <rect x="3" y="4" width="1" height="2" fill={fill} />
          <rect x="6" y="3" width="1" height="3" fill={fill} />
          <rect x="9" y="3" width="1" height="3" fill={fill} />
          <rect x="12" y="4" width="1" height="2" fill={fill} />
          <rect x="4" y="6" width="8" height="3" fill={fill} />
          <rect x="9" y="6" width="3" height="3" fill={shade} />
          <rect x="5" y="9" width="6" height="2" fill={fill} />
          <rect x="5" y="10" width="6" height="1" fill={shade} />
          <rect x="4" y="12" width="8" height="2" fill={fill} />
        </g>
      )}
      {piece.type === 'K' && (
        <g>
          <rect x="7" y="1" width="2" height="4" fill={stroke} />
          <rect x="5" y="2" width="6" height="2" fill={stroke} />
          <rect x="3" y="5" width="10" height="4" fill={stroke} />
          <rect x="4" y="9" width="8" height="2" fill={stroke} />
          <rect x="3" y="11" width="10" height="4" fill={stroke} />
          <rect x="7" y="2" width="2" height="2" fill={shade} />
          <rect x="4" y="6" width="8" height="3" fill={fill} />
          <rect x="9" y="6" width="3" height="3" fill={shade} />
          <rect x="5" y="9" width="6" height="2" fill={fill} />
          <rect x="5" y="10" width="6" height="1" fill={shade} />
          <rect x="4" y="12" width="8" height="2" fill={fill} />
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
export function ChessGamePanel({
  wins,
  onWin,
  onExit,
}: {
  wins: number;
  onWin: () => void;
  onExit?: () => void;
}) {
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
    <div
      className="w-full h-full flex items-center justify-center p-4 overflow-y-auto font-mono"
      style={{ imageRendering: 'pixelated' }}
    >
      <style>{`
        @keyframes chess-piece-pop {
          0% { transform: scale(0.84) translateY(-4px); opacity: 0.78; }
          65% { transform: scale(1.06) translateY(0); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes chess-check-pulse {
          0%, 100% { box-shadow: inset 0 0 0 2px #FECDD3, inset 0 0 0 4px rgba(244, 63, 94, 0.9); }
          50% { box-shadow: inset 0 0 0 3px #FFFFFF, inset 0 0 0 6px rgba(225, 29, 72, 1); }
        }
        @keyframes chess-last-glow {
          0% { opacity: 0.95; }
          100% { opacity: 0.45; }
        }
        @media (prefers-reduced-motion: reduce) {
          .chess-anim-reduce { animation: none !important; transition: none !important; }
        }
      `}</style>
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-[minmax(0,512px)_1fr] gap-5 items-start">
        {/* Left: Pixel-Art Casa de Repouso Chess Board + Optional Clocks */}
        <div className="relative mx-auto w-full max-w-[512px] space-y-2.5">
          {clockSpec.seconds !== null && (
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-none border-2 text-xs font-mono font-bold shadow-[3px_3px_0_0_#0A0705] ${
                  turn === 'b' && status === 'playing'
                    ? blackClock <= 30
                      ? 'bg-rose-950/90 border-rose-400 text-rose-200 animate-pulse'
                      : 'bg-[#362216] border-[#EAB308] text-[#FDE68A]'
                    : 'bg-[#1D1510] border-[#4F3728] text-[#A8927B]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{vsBot ? 'IA (Pretas)' : 'Pretas'}</span>
                <span className="text-sm font-black tabular-nums">{formatClockTime(blackClock)}</span>
              </div>

              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-none border-2 text-xs font-mono font-bold shadow-[3px_3px_0_0_#0A0705] ${
                  turn === 'w' && status === 'playing'
                    ? whiteClock <= 30
                      ? 'bg-rose-950/90 border-rose-400 text-rose-200 animate-pulse'
                      : 'bg-[#1B2C20] border-[#4ADE80] text-[#BBF7D0]'
                    : 'bg-[#1D1510] border-[#4F3728] text-[#A8927B]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Brancas</span>
                <span className="text-sm font-black tabular-nums">{formatClockTime(whiteClock)}</span>
              </div>
            </div>
          )}

          <div className={`relative rounded-none p-3 border-2 transition-colors ${theme.frameClass}`}>
            <span className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 bg-[#D4A373]/70" />
            <span className="pointer-events-none absolute top-1 right-1 w-1.5 h-1.5 bg-[#D4A373]/70" />
            <span className="pointer-events-none absolute bottom-1 left-1 w-1.5 h-1.5 bg-[#D4A373]/70" />
            <span className="pointer-events-none absolute bottom-1 right-1 w-1.5 h-1.5 bg-[#D4A373]/70" />
            <div className={`grid grid-cols-8 aspect-square rounded-none overflow-hidden border-2 ${theme.innerBorderClass}`}>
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
                          className={`chess-anim-reduce pointer-events-none absolute inset-0.5 rounded-none ring-2 ring-inset ${theme.lastRing}`}
                          style={{ animation: 'chess-last-glow 0.7s steps(4) forwards' }}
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
                          className="chess-anim-reduce w-full h-full flex items-center justify-center"
                          style={
                            isLastTo
                              ? { animation: 'chess-piece-pop 200ms steps(4)' }
                              : undefined
                          }
                        >
                          <PixelChessPieceSvg piece={cell} neonTheme={themeId === 'neon'} />
                        </div>
                      )}

                      {/* Pixel legal move indicator */}
                      {isLegal && !cell && (
                        <span className={`w-3 h-3 rounded-none pointer-events-none ${theme.legalDot}`} />
                      )}
                      {isLegal && cell && (
                        <span className="absolute inset-1 rounded-none border-[3px] border-rose-500 pointer-events-none" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Pawn Promotion Picker Overlay */}
          {pendingPromo && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/75 z-20">
              <div className="bg-[#231710] border-2 border-[#D99B52] rounded-none p-5 text-center shadow-[6px_6px_0_0_#0A0604]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#FDE68A] mb-3">
                  Promover Peão
                </p>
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
                      className="w-14 h-14 rounded-none bg-[#332218] hover:bg-[#4B3222] border-2 border-[#7A5033] hover:border-[#FBBF24] shadow-[2px_2px_0_0_#0A0604] flex items-center justify-center cursor-pointer"
                    >
                      <PixelChessPieceSvg piece={{ color: turn, type: pt }} neonTheme={themeId === 'neon'} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Pixel-Art Casa de Repouso Match Panel */}
        <div className="flex flex-col gap-3 rounded-none bg-[#1E1510] border-2 border-[#6B4830] shadow-[6px_6px_0_0_#0A0604] p-4 text-[#F3E5D0]">
          <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#3C281B]">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#FBBF24]" />
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#FBE7C6]">
                  Mesa de Xadrez
                </h3>
                <p className="text-[10px] text-[#B79B80]">Casa de Repouso</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-none bg-[#342318] border border-[#7A5033] text-[#FCD34D] text-[11px] font-bold">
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
                className="p-1.5 rounded-none bg-[#291C15] border-2 border-[#5D3F2A] text-[#D7BE9F] hover:text-white hover:border-[#D99B52] cursor-pointer"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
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

          {/* Board Theme Selector */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-[#B79B80] flex items-center gap-1 mr-0.5">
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
                  className={`px-2 py-1 rounded-none text-[11px] font-bold border-2 flex items-center gap-1.5 transition cursor-pointer ${
                    themeId === id
                      ? 'bg-[#462C1B] text-[#FDE68A] border-[#F59E0B] shadow-[2px_2px_0_0_#0A0604]'
                      : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-none border border-white/30"
                    style={{ backgroundColor: t.swatch }}
                  />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Clock Mode Selector */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-[#B79B80] flex items-center gap-1 mr-0.5">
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
                className={`px-2 py-1 rounded-none text-[11px] font-bold border-2 transition cursor-pointer ${
                  clockMode === m.id
                    ? 'bg-[#38BDF8] text-[#090D14] border-[#BAE6FD] shadow-[2px_2px_0_0_#0A0604]'
                    : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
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
              className="px-2.5 py-1.5 rounded-none text-xs font-bold bg-[#2A1D15] border-2 border-[#6B4830] text-[#F3E5D0] hover:border-[#F59E0B] shadow-[2px_2px_0_0_#0A0604] flex items-center gap-1.5 cursor-pointer"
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
                  className={`px-2.5 py-1.5 rounded-none text-xs font-bold capitalize border-2 cursor-pointer ${
                    difficulty === d
                      ? 'bg-[#F59E0B] text-[#1A1008] border-[#FDE68A] shadow-[2px_2px_0_0_#0A0604]'
                      : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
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
                className={`px-2 py-1 rounded-none text-[11px] font-bold border-2 inline-flex items-center gap-1 cursor-pointer ${
                  chaosMode
                    ? 'bg-orange-500 text-zinc-950 border-orange-200 shadow-[2px_2px_0_0_#0A0604]'
                    : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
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
                className={`px-2 py-1 rounded-none text-[11px] font-bold border-2 inline-flex items-center gap-1 cursor-pointer ${
                  fogOfWar
                    ? 'bg-indigo-500 text-white border-indigo-300 shadow-[2px_2px_0_0_#0A0604]'
                    : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                Névoa
              </button>
            </AccessibleTooltip>
          </div>

          {/* Chaos Mode Tactical Cards Hand */}
          {chaosMode && (
            <div className="rounded-none bg-[#2A170D] border-2 border-orange-500/70 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-orange-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Cartas Táticas ({turn === 'w' ? 'Brancas' : 'Pretas'})
                </span>
                <span className="text-[10px] text-[#B79B80]">
                  Próxima em {3 - (turnCount % 3)} turno(s)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(turn === 'w' ? whiteCards : blackCards).length === 0 ? (
                  <span className="text-[11px] text-[#B79B80]">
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
                          className="px-2 py-1 rounded-none bg-orange-500/20 hover:bg-orange-500/35 border-2 border-orange-400/70 text-orange-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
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
                <div className="text-[10px] text-amber-200 font-medium">{chaosNotice}</div>
              )}
            </div>
          )}

          {/* Status Banner */}
          <div
            className={`rounded-none px-3 py-2 text-xs font-bold border-2 ${
              status === 'checkmate_w' || status === 'timeout_b'
                ? 'bg-emerald-950/70 border-emerald-400 text-emerald-300'
                : status === 'checkmate_b' || status === 'timeout_w'
                  ? 'bg-rose-950/70 border-rose-400 text-rose-300'
                  : inCheckColor
                    ? 'bg-rose-950/70 border-rose-400 text-rose-200'
                    : 'bg-[#140E0B] border-[#4A3222] text-[#F3E5D0]'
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
            <div className="rounded-none px-3 py-2 text-[11px] bg-violet-950/40 border-2 border-violet-400/60 text-violet-200 flex items-center gap-2">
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
          <div className="rounded-none bg-[#140E0B] border-2 border-[#4A3222] p-2.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#B79B80]">Capturas Brancas</span>
              {materialDelta > 0 && (
                <span className="text-[11px] font-bold text-emerald-400">+{materialDelta}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-0.5 min-h-[20px]">
              {capturedByWhite.length === 0 ? (
                <span className="text-[10px] text-[#8E755C]">—</span>
              ) : (
                capturedByWhite.map((p, idx) => (
                  <div key={idx} className="w-5 h-5">
                    <PixelChessPieceSvg piece={{ color: 'b', type: p }} neonTheme={themeId === 'neon'} />
                  </div>
                ))
              )}
            </div>
            <div className="flex items-center justify-between pt-1 border-t-2 border-[#2D1E14]">
              <span className="text-[11px] text-[#B79B80]">Capturas Pretas</span>
              {materialDelta < 0 && (
                <span className="text-[11px] font-bold text-rose-400">+{Math.abs(materialDelta)}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-0.5 min-h-[20px]">
              {capturedByBlack.length === 0 ? (
                <span className="text-[10px] text-[#8E755C]">—</span>
              ) : (
                capturedByBlack.map((p, idx) => (
                  <div key={idx} className="w-5 h-5">
                    <PixelChessPieceSvg piece={{ color: 'w', type: p }} neonTheme={themeId === 'neon'} />
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Algebraic Move History */}
          <div className="rounded-none bg-[#140E0B] border-2 border-[#4A3222] p-2.5">
            <div className="text-[11px] font-bold text-[#B79B80] mb-1.5">
              Histórico ({notation.length} lances · Roque suportado)
            </div>
            <div className="h-28 overflow-y-auto grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-mono text-[#F3E5D0] pr-1">
              {notation.length === 0 ? (
                <span className="col-span-2 text-[11px] text-[#8E755C]">
                  Mova uma peça branca para começar.
                </span>
              ) : (
                Array.from({ length: Math.ceil(notation.length / 2) }).map((_, i) => (
                  <React.Fragment key={i}>
                    <div className="text-[#FCD34D]">
                      {i + 1}. {notation[i * 2]}
                    </div>
                    <div className="text-[#D7BE9F]">{notation[i * 2 + 1] || ''}</div>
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
              className="flex-1 py-2 rounded-none bg-[#291C15] border-2 border-[#5D3F2A] text-xs font-bold text-[#F3E5D0] hover:border-[#F59E0B] shadow-[2px_2px_0_0_#0A0604] active:translate-x-[1px] active:translate-y-[1px] disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Desfazer
            </button>
            <button
              type="button"
              onClick={() => resetChess()}
              className="flex-1 py-2 rounded-none bg-[#F59E0B] hover:bg-[#FBBF24] border-2 border-[#FEF3C7] text-[#1A1008] text-xs font-black shadow-[2px_2px_0_0_#0A0604] active:translate-x-[1px] active:translate-y-[1px] flex items-center justify-center gap-1.5 cursor-pointer"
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
