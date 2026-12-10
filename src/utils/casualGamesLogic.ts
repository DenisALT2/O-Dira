// Pure game engines for Casual module (Xadrez, Snake, Dino Run, Jogo da Velha, Memória, Tower Defense)

// ========================
// 1. XADREZ (Chess Engine)
// ========================
export type ChessColor = 'w' | 'b';
export type ChessPieceType = 'P' | 'R' | 'N' | 'B' | 'Q' | 'K';
export type ChessDifficulty = 'facil' | 'medio' | 'mestre';

export interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}

export type ChessBoard = Array<Array<ChessPiece | null>>;

export interface ChessCastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  from: [number, number];
  to: [number, number];
  promotion?: ChessPieceType;
}

export function createInitialCastlingRights(): ChessCastlingRights {
  return { wK: true, wQ: true, bK: true, bQ: true };
}

export function createInitialChessBoard(): ChessBoard {
  const board: ChessBoard = Array.from({ length: 8 }, () => Array(8).fill(null));
  const backRow: ChessPieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRow[c] };
    board[1][c] = { color: 'b', type: 'P' };
    board[6][c] = { color: 'w', type: 'P' };
    board[7][c] = { color: 'w', type: backRow[c] };
  }
  return board;
}

export function cloneChessBoard(board: ChessBoard): ChessBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function insideBoard(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function getPseudoMoves(board: ChessBoard, r: number, c: number): [number, number][] {
  const piece = board[r][c];
  if (!piece) return [];
  const moves: [number, number][] = [];
  const opp: ChessColor = piece.color === 'w' ? 'b' : 'w';

  if (piece.type === 'P') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    if (insideBoard(r + dir, c) && !board[r + dir][c]) {
      moves.push([r + dir, c]);
      if (r === startRow && insideBoard(r + 2 * dir, c) && !board[r + 2 * dir][c]) {
        moves.push([r + 2 * dir, c]);
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (insideBoard(nr, nc) && board[nr][nc]?.color === opp) {
        moves.push([nr, nc]);
      }
    }
    return moves;
  }

  if (piece.type === 'N') {
    for (const [dr, dc] of [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ]) {
      const nr = r + dr;
      const nc = c + dc;
      if (insideBoard(nr, nc) && board[nr][nc]?.color !== piece.color) {
        moves.push([nr, nc]);
      }
    }
    return moves;
  }

  if (piece.type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (insideBoard(nr, nc) && board[nr][nc]?.color !== piece.color) {
          moves.push([nr, nc]);
        }
      }
    }
    return moves;
  }

  const dirs: [number, number][] = [];
  if (piece.type === 'R' || piece.type === 'Q') {
    dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
  }
  if (piece.type === 'B' || piece.type === 'Q') {
    dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  }
  for (const [dr, dc] of dirs) {
    let nr = r + dr;
    let nc = c + dc;
    while (insideBoard(nr, nc)) {
      const target = board[nr][nc];
      if (!target) {
        moves.push([nr, nc]);
      } else {
        if (target.color === opp) moves.push([nr, nc]);
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return moves;
}

export function isSquareAttackedBy(
  board: ChessBoard,
  targetR: number,
  targetC: number,
  attackerColor: ChessColor
): boolean {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== attackerColor) continue;
      if (p.type === 'P') {
        const dir = p.color === 'w' ? -1 : 1;
        if (r + dir === targetR && (c - 1 === targetC || c + 1 === targetC)) {
          return true;
        }
        continue;
      }
      if (getPseudoMoves(board, r, c).some(([mr, mc]) => mr === targetR && mc === targetC)) {
        return true;
      }
    }
  }
  return false;
}

export function isKingInCheck(board: ChessBoard, color: ChessColor): boolean {
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'K') {
        kr = r;
        kc = c;
        break;
      }
    }
  }
  if (kr === -1) return false;
  const opp: ChessColor = color === 'w' ? 'b' : 'w';
  return isSquareAttackedBy(board, kr, kc, opp);
}

export function applyChessMove(board: ChessBoard, move: ChessMove): ChessBoard {
  const next = cloneChessBoard(board);
  const [fr, fc] = move.from;
  const [tr, tc] = move.to;
  const piece = next[fr][fc];
  next[fr][fc] = null;
  if (!piece) return next;

  // Handle Castling rook slide when king moves 2 files
  if (piece.type === 'K' && Math.abs(tc - fc) === 2 && fr === tr) {
    if (tc === 6 && next[fr][7]?.type === 'R') {
      next[fr][5] = next[fr][7];
      next[fr][7] = null;
    } else if (tc === 2 && next[fr][0]?.type === 'R') {
      next[fr][3] = next[fr][0];
      next[fr][0] = null;
    }
  }

  const promoRow = piece.color === 'w' ? 0 : 7;
  const finalType: ChessPieceType =
    piece.type === 'P' && tr === promoRow ? move.promotion || 'Q' : piece.type;
  next[tr][tc] = { color: piece.color, type: finalType };
  return next;
}

export function updateCastlingRights(
  rights: ChessCastlingRights,
  move: ChessMove,
  movingPiece: ChessPiece | null
): ChessCastlingRights {
  const next = { ...rights };
  if (!movingPiece) return next;
  const [fr, fc] = move.from;
  const [tr, tc] = move.to;
  if (movingPiece.type === 'K') {
    if (movingPiece.color === 'w') {
      next.wK = false;
      next.wQ = false;
    } else {
      next.bK = false;
      next.bQ = false;
    }
  }
  if ((fr === 7 && fc === 7) || (tr === 7 && tc === 7)) next.wK = false;
  if ((fr === 7 && fc === 0) || (tr === 7 && tc === 0)) next.wQ = false;
  if ((fr === 0 && fc === 7) || (tr === 0 && tc === 7)) next.bK = false;
  if ((fr === 0 && fc === 0) || (tr === 0 && tc === 0)) next.bQ = false;
  return next;
}

export function getLegalChessMovesForSquare(
  board: ChessBoard,
  r: number,
  c: number,
  castling?: ChessCastlingRights
): [number, number][] {
  const piece = board[r][c];
  if (!piece) return [];
  const legal = getPseudoMoves(board, r, c).filter(([tr, tc]) => {
    const next = applyChessMove(board, { from: [r, c], to: [tr, tc] });
    return !isKingInCheck(next, piece.color);
  });

  // Add castling moves when rights are present and squares are clear & safe
  if (piece.type === 'K' && castling) {
    const homeRow = piece.color === 'w' ? 7 : 0;
    const opp: ChessColor = piece.color === 'w' ? 'b' : 'w';
    if (r === homeRow && c === 4 && !isKingInCheck(board, piece.color)) {
      const canK = piece.color === 'w' ? castling.wK : castling.bK;
      const canQ = piece.color === 'w' ? castling.wQ : castling.bQ;
      if (
        canK &&
        board[homeRow][7]?.type === 'R' &&
        board[homeRow][7]?.color === piece.color &&
        !board[homeRow][5] &&
        !board[homeRow][6] &&
        !isSquareAttackedBy(board, homeRow, 5, opp) &&
        !isSquareAttackedBy(board, homeRow, 6, opp)
      ) {
        legal.push([homeRow, 6]);
      }
      if (
        canQ &&
        board[homeRow][0]?.type === 'R' &&
        board[homeRow][0]?.color === piece.color &&
        !board[homeRow][1] &&
        !board[homeRow][2] &&
        !board[homeRow][3] &&
        !isSquareAttackedBy(board, homeRow, 3, opp) &&
        !isSquareAttackedBy(board, homeRow, 2, opp)
      ) {
        legal.push([homeRow, 2]);
      }
    }
  }

  return legal;
}

export function getAllLegalChessMoves(
  board: ChessBoard,
  color: ChessColor,
  castling?: ChessCastlingRights
): ChessMove[] {
  const res: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color !== color) continue;
      for (const to of getLegalChessMovesForSquare(board, r, c, castling)) {
        res.push({ from: [r, c], to });
      }
    }
  }
  return res;
}

export const CHESS_PIECE_VALUES: Record<ChessPieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

// Piece-Square Tables (from White's perspective, row 0 = rank 8)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 5, 16, 22, 22, 16, 5, -30],
  [-30, 0, 16, 22, 22, 16, 0, -30],
  [-30, 5, 12, 16, 16, 12, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 8, 12, 12, 8, 6, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

function getPstBonus(type: ChessPieceType, color: ChessColor, r: number, c: number): number {
  const row = color === 'w' ? r : 7 - r;
  if (type === 'P') return PAWN_PST[row][c];
  if (type === 'N') return KNIGHT_PST[row][c];
  if (type === 'B') return BISHOP_PST[row][c];
  if (type === 'Q' || type === 'R') {
    const centerDist = Math.abs(3.5 - r) + Math.abs(3.5 - c);
    return Math.round((7 - centerDist) * 2.5);
  }
  return 0;
}

export function evaluateChessBoard(board: ChessBoard, perspective: ChessColor): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = CHESS_PIECE_VALUES[p.type] + getPstBonus(p.type, p.color, r, c);
      score += p.color === perspective ? val : -val;
    }
  }
  return score;
}

function alphaBetaChess(
  board: ChessBoard,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  turn: ChessColor,
  rootColor: ChessColor
): number {
  const moves = getAllLegalChessMoves(board, turn);
  if (moves.length === 0) {
    if (isKingInCheck(board, turn)) {
      return turn === rootColor ? -99999 - depth : 99999 + depth;
    }
    return 0; // Stalemate
  }
  if (depth === 0) {
    return evaluateChessBoard(board, rootColor);
  }

  // Order captures first for faster alpha-beta pruning
  moves.sort((a, b) => {
    const capA = board[a.to[0]][a.to[1]] ? CHESS_PIECE_VALUES[board[a.to[0]][a.to[1]]!.type] : 0;
    const capB = board[b.to[0]][b.to[1]] ? CHESS_PIECE_VALUES[board[b.to[0]][b.to[1]]!.type] : 0;
    return capB - capA;
  });

  const nextTurn: ChessColor = turn === 'w' ? 'b' : 'w';
  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const val = alphaBetaChess(
        applyChessMove(board, m),
        depth - 1,
        alpha,
        beta,
        false,
        nextTurn,
        rootColor
      );
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const val = alphaBetaChess(
        applyChessMove(board, m),
        depth - 1,
        alpha,
        beta,
        true,
        nextTurn,
        rootColor
      );
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function pickChessBotMove(
  board: ChessBoard,
  botColor: ChessColor,
  difficulty: ChessDifficulty = 'medio',
  castling?: ChessCastlingRights
): ChessMove | null {
  const moves = getAllLegalChessMoves(board, botColor, castling);
  if (moves.length === 0) return null;

  if (difficulty === 'facil') {
    // Prefer captures sometimes, otherwise playful move
    const captures = moves.filter((m) => board[m.to[0]][m.to[1]] !== null);
    if (captures.length > 0 && Math.random() < 0.65) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const opp: ChessColor = botColor === 'w' ? 'b' : 'w';
  const searchDepth = difficulty === 'mestre' ? 1 : 0; // +1 ply below = depth 2 for mestre, depth 1 for medio
  let bestScore = -Infinity;
  let bestMoves: ChessMove[] = [];

  for (const m of moves) {
    const next = applyChessMove(board, m);
    let score =
      searchDepth === 0
        ? evaluateChessBoard(next, botColor) + (isKingInCheck(next, opp) ? 35 : 0)
        : alphaBetaChess(next, searchDepth, -Infinity, Infinity, false, opp, botColor);
    // Tiny tie-breaker jitter only in 'medio'
    if (difficulty === 'medio') score += Math.random() * 6;
    if (score > bestScore + 0.5) {
      bestScore = score;
      bestMoves = [m];
    } else if (Math.abs(score - bestScore) <= 0.5) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] || moves[0];
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PT_PIECE_SYMBOL: Record<ChessPieceType, string> = {
  P: '',
  N: 'C',
  B: 'B',
  R: 'T',
  Q: 'D',
  K: 'R',
};

export function formatChessSquare(r: number, c: number): string {
  return `${FILES[c]}${8 - r}`;
}

export function formatChessMoveNotation(
  boardBefore: ChessBoard,
  move: ChessMove,
  boardAfter: ChessBoard
): string {
  const piece = boardBefore[move.from[0]][move.from[1]];
  if (!piece) return '';
  if (piece.type === 'K' && Math.abs(move.to[1] - move.from[1]) === 2) {
    return move.to[1] === 6 ? 'O-O' : 'O-O-O';
  }
  const captured = boardBefore[move.to[0]][move.to[1]] !== null;
  const opp: ChessColor = piece.color === 'w' ? 'b' : 'w';
  const inCheck = isKingInCheck(boardAfter, opp);
  const noMoves = getAllLegalChessMoves(boardAfter, opp).length === 0;
  const suffix = inCheck ? (noMoves ? '#' : '+') : '';
  const promo = move.promotion ? `=${PT_PIECE_SYMBOL[move.promotion]}` : '';
  const prefix =
    piece.type === 'P' ? (captured ? FILES[move.from[1]] : '') : PT_PIECE_SYMBOL[piece.type];
  return `${prefix}${captured ? 'x' : ''}${formatChessSquare(move.to[0], move.to[1])}${promo}${suffix}`;
}

// ========================
// 2. DINO RUN (Extended w/ Skins)
// ========================
export interface DinoSkin {
  id: string;
  name: string;
  bodyColor: string;
  bellyColor: string;
  accentColor: string;
  unlockScore: number;
  trail?: string;
}

export const DINO_SKINS: DinoSkin[] = [
  {
    id: 'classico',
    name: 'T-Rex Clássico',
    bodyColor: '#34D399',
    bellyColor: '#A7F3D0',
    accentColor: '#059669',
    unlockScore: 0,
  },
  {
    id: 'cyber',
    name: 'Cyber Néon',
    bodyColor: '#06B6D4',
    bellyColor: '#67E8F9',
    accentColor: '#EC4899',
    unlockScore: 150,
    trail: '#22D3EE',
  },
  {
    id: 'vulcao',
    name: 'Magma Rubi',
    bodyColor: '#EF4444',
    bellyColor: '#FDE047',
    accentColor: '#991B1B',
    unlockScore: 300,
    trail: '#F97316',
  },
  {
    id: 'arkanis',
    name: 'Draco Arkanis',
    bodyColor: '#A855F7',
    bellyColor: '#E9D5FF',
    accentColor: '#F59E0B',
    unlockScore: 500,
    trail: '#C084FC',
  },
  {
    id: 'astral',
    name: 'Sombra Dourada',
    bodyColor: '#FBBF24',
    bellyColor: '#FEF3C7',
    accentColor: '#1E293B',
    unlockScore: 800,
    trail: '#FDE047',
  },
  {
    id: 'fantasma',
    name: 'Espectro Gélido',
    bodyColor: '#E2E8F0',
    bellyColor: '#93C5FD',
    accentColor: '#3B82F6',
    unlockScore: 1200,
    trail: '#BFDBFE',
  },
  {
    id: 'tung_sahur',
    name: 'Tung Tung Tung Sahur',
    bodyColor: '#C2854C',
    bellyColor: '#E8B982',
    accentColor: '#7C4A1D',
    unlockScore: 1600,
    trail: '#F59E0B',
  },
];

export function resolveUnlockedDinoSkins(bestScore: number): string[] {
  return DINO_SKINS.filter((s) => bestScore >= s.unlockScore).map((s) => s.id);
}

// ========================
// 3. JOGO DA VELHA (Minimax + Modo Infinito Bolt)
// ========================
export type TttCell = 'X' | 'O' | null;
export type TttDifficulty = 'facil' | 'medio' | 'imbativel';

export function checkTicTacToeWinner(board: TttCell[]): {
  winner: 'X' | 'O' | 'empate' | null;
  line?: number[];
} {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c] };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'empate' };
  }
  return { winner: null };
}

function tttMinimax(
  board: TttCell[],
  depth: number,
  isMax: boolean,
  botMark: 'X' | 'O',
  playerMark: 'X' | 'O'
): number {
  const res = checkTicTacToeWinner(board);
  if (res.winner === botMark) return 10 - depth;
  if (res.winner === playerMark) return depth - 10;
  if (res.winner === 'empate') return 0;

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = botMark;
        best = Math.max(best, tttMinimax(board, depth + 1, false, botMark, playerMark));
        board[i] = null;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = playerMark;
        best = Math.min(best, tttMinimax(board, depth + 1, true, botMark, playerMark));
        board[i] = null;
      }
    }
    return best;
  }
}

export function pickTicTacToeBotMove(
  board: TttCell[],
  botMark: 'X' | 'O' = 'O',
  difficulty: TttDifficulty = 'imbativel'
): number {
  const playerMark: 'X' | 'O' = botMark === 'O' ? 'X' : 'O';
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empty.length === 0) return -1;

  if (difficulty === 'facil') {
    return empty[Math.floor(Math.random() * empty.length)];
  }

  // Always take immediate win or block immediate threat in medio/imbativel
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = botMark;
    if (checkTicTacToeWinner(copy).winner === botMark) return idx;
  }
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = playerMark;
    if (checkTicTacToeWinner(copy).winner === playerMark) return idx;
  }

  if (difficulty === 'medio') {
    if (board[4] === null && Math.random() < 0.7) return 4;
    return empty[Math.floor(Math.random() * empty.length)];
  }

  // Unbeatable Minimax
  let bestScore = -Infinity;
  let bestIdx = empty[0];
  const copy = [...board];
  for (const idx of empty) {
    copy[idx] = botMark;
    const score = tttMinimax(copy, 0, false, botMark, playerMark);
    copy[idx] = null;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }
  return bestIdx;
}

export function applyBoltTicTacToeMove(
  board: TttCell[],
  queueX: number[],
  queueO: number[],
  idx: number,
  mark: 'X' | 'O'
): { board: TttCell[]; queueX: number[]; queueO: number[]; removedIndex: number | null } {
  const nextBoard = [...board];
  const nextX = [...queueX];
  const nextO = [...queueO];
  const targetQ = mark === 'X' ? nextX : nextO;
  let removedIndex: number | null = null;
  if (targetQ.length >= 3) {
    removedIndex = targetQ.shift() ?? null;
    if (removedIndex !== null) {
      nextBoard[removedIndex] = null;
    }
  }
  nextBoard[idx] = mark;
  targetQ.push(idx);
  return { board: nextBoard, queueX: nextX, queueO: nextO, removedIndex };
}

// ========================
// 4. JOGO DA MEMÓRIA
// ========================
export interface MemoryCard {
  id: string;
  symbol: string;
  label: string;
  color: string;
  flipped: boolean;
  matched: boolean;
}

export const MEMORY_SYMBOLS = [
  { symbol: '★', label: 'Estrela', color: '#FBBF24' },
  { symbol: '☽', label: 'Lua', color: '#60A5FA' },
  { symbol: '◈', label: 'Cristal', color: '#A78BFA' },
  { symbol: '✿', label: 'Flor', color: '#F472B6' },
  { symbol: '⚡', label: 'Raio', color: '#34D399' },
  { symbol: '♛', label: 'Coroa', color: '#FB923C' },
  { symbol: '⚔', label: 'Espadas', color: '#F87171' },
  { symbol: '♫', label: 'Nota', color: '#38BDF8' },
  { symbol: '☀', label: 'Sol', color: '#FACC15' },
  { symbol: '▲', label: 'Chama', color: '#F97316' },
  { symbol: '◆', label: 'Gota', color: '#22D3EE' },
  { symbol: '♣', label: 'Trevo', color: '#4ADE80' },
];

export function createMemoryDeck(pairs = 8): MemoryCard[] {
  const chosen = MEMORY_SYMBOLS.slice(0, Math.max(4, Math.min(MEMORY_SYMBOLS.length, pairs)));
  const cards: MemoryCard[] = [];
  chosen.forEach((item, idx) => {
    cards.push(
      { id: `mem_${idx}_a`, ...item, flipped: false, matched: false },
      { id: `mem_${idx}_b`, ...item, flipped: false, matched: false }
    );
  });
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

// ========================
// 5. TOWER DEFENSE LOGIC
// ========================
export type TowerKind = 'arqueiro' | 'canhao' | 'arcana' | 'tesla';

export interface TdTowerSpec {
  kind: TowerKind;
  name: string;
  role: string;
  cost: number;
  range: number;
  damage: number;
  fireRateMs: number;
  color: string;
  splashRadius?: number;
  slowFactor?: number;
  chainCount?: number;
}

export const TD_TOWER_SPECS: Record<TowerKind, TdTowerSpec> = {
  arqueiro: {
    kind: 'arqueiro',
    name: 'Torre Veloz',
    role: 'Disparo rápido de precisão',
    cost: 40,
    range: 140,
    damage: 18,
    fireRateMs: 420,
    color: '#34D399',
  },
  canhao: {
    kind: 'canhao',
    name: 'Canhão Pesado',
    role: 'Explosão em área (AoE)',
    cost: 75,
    range: 118,
    damage: 46,
    fireRateMs: 1100,
    color: '#F59E0B',
    splashRadius: 52,
  },
  arcana: {
    kind: 'arcana',
    name: 'Obelisco Gélido',
    role: 'Congela e reduz velocidade',
    cost: 85,
    range: 162,
    damage: 28,
    fireRateMs: 700,
    color: '#38BDF8',
    slowFactor: 0.48,
  },
  tesla: {
    kind: 'tesla',
    name: 'Torre Tesla',
    role: 'Raio em cadeia (3 alvos)',
    cost: 115,
    range: 145,
    damage: 34,
    fireRateMs: 680,
    color: '#C084FC',
    chainCount: 3,
  },
};

export function getTowerUpgradeStats(kind: TowerKind, level: number) {
  const base = TD_TOWER_SPECS[kind];
  const lvl = Math.max(1, Math.min(3, level));
  const mult = lvl === 1 ? 1 : lvl === 2 ? 1.55 : 2.25;
  return {
    damage: Math.round(base.damage * mult),
    range: Math.round(base.range + (lvl - 1) * 20),
    fireRateMs: Math.round(base.fireRateMs * (lvl === 1 ? 1 : lvl === 2 ? 0.86 : 0.74)),
    upgradeCost: lvl < 3 ? Math.round(base.cost * (lvl === 1 ? 0.85 : 1.35)) : null,
    sellValue: Math.round(base.cost * (lvl === 1 ? 0.7 : lvl === 2 ? 1.25 : 2.1)),
  };
}

export type TdEnemyKind = 'goblin' | 'guerreiro' | 'etereo' | 'chefe';

export interface TdEnemySpec {
  kind: TdEnemyKind;
  name: string;
  hpMult: number;
  speed: number;
  radius: number;
  reward: number;
  color: string;
  armorColor: string;
}

export const TD_ENEMY_SPECS: Record<TdEnemyKind, TdEnemySpec> = {
  goblin: {
    kind: 'goblin',
    name: 'Goblin Veloz',
    hpMult: 0.72,
    speed: 74,
    radius: 8,
    reward: 10,
    color: '#4ADE80',
    armorColor: '#166534',
  },
  guerreiro: {
    kind: 'guerreiro',
    name: 'Guerreiro Blindado',
    hpMult: 1.5,
    speed: 44,
    radius: 11,
    reward: 15,
    color: '#F43F5E',
    armorColor: '#881337',
  },
  etereo: {
    kind: 'etereo',
    name: 'Corredor Etéreo',
    hpMult: 1.0,
    speed: 92,
    radius: 9,
    reward: 16,
    color: '#38BDF8',
    armorColor: '#1E3A8A',
  },
  chefe: {
    kind: 'chefe',
    name: 'Golem Chefe',
    hpMult: 4.8,
    speed: 31,
    radius: 16,
    reward: 55,
    color: '#A855F7',
    armorColor: '#FACC15',
  },
};

export type TdMapSize = 'pequeno' | 'medio' | 'grande' | 'gigante';

export interface TdMapSizeSpec {
  id: TdMapSize;
  label: string;
  width: number;
  height: number;
  turns: number;
  bonusGold: number;
}

export const TD_MAP_SIZE_SPECS: Record<TdMapSize, TdMapSizeSpec> = {
  pequeno: { id: 'pequeno', label: 'Pequeno', width: 540, height: 320, turns: 3, bonusGold: 0 },
  medio: { id: 'medio', label: 'Médio', width: 680, height: 380, turns: 4, bonusGold: 20 },
  grande: { id: 'grande', label: 'Grande', width: 820, height: 450, turns: 5, bonusGold: 45 },
  gigante: { id: 'gigante', label: 'Gigante', width: 960, height: 520, turns: 6, bonusGold: 75 },
};

export type TdDifficulty = 'facil' | 'normal' | 'dificil' | 'pesadelo';

export interface TdDifficultySpec {
  id: TdDifficulty;
  label: string;
  startGold: number;
  startLives: number;
  hpMult: number;
  speedMult: number;
  rewardMult: number;
}

export const TD_DIFFICULTY_SPECS: Record<TdDifficulty, TdDifficultySpec> = {
  facil: {
    id: 'facil',
    label: 'Fácil',
    startGold: 185,
    startLives: 25,
    hpMult: 0.78,
    speedMult: 0.88,
    rewardMult: 1.25,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    startGold: 130,
    startLives: 15,
    hpMult: 1.0,
    speedMult: 1.0,
    rewardMult: 1.0,
  },
  dificil: {
    id: 'dificil',
    label: 'Difícil',
    startGold: 110,
    startLives: 10,
    hpMult: 1.38,
    speedMult: 1.15,
    rewardMult: 0.92,
  },
  pesadelo: {
    id: 'pesadelo',
    label: 'Pesadelo',
    startGold: 95,
    startLives: 6,
    hpMult: 1.85,
    speedMult: 1.3,
    rewardMult: 0.85,
  },
};

export function buildWaveEnemies(
  wave: number,
  difficulty: TdDifficulty = 'normal'
): Array<{ kind: TdEnemyKind; hp: number; speed: number; reward: number; radius: number }> {
  const diff = TD_DIFFICULTY_SPECS[difficulty];
  const extraCount = difficulty === 'pesadelo' ? 3 : difficulty === 'dificil' ? 2 : 0;
  const count = 6 + wave * 2 + extraCount;
  const baseHp = (48 + wave * 28) * diff.hpMult;
  const list: Array<{ kind: TdEnemyKind; hp: number; speed: number; reward: number; radius: number }> = [];
  for (let i = 0; i < count; i++) {
    let kind: TdEnemyKind = 'goblin';
    if (wave >= 2 && i % 3 === 1) kind = 'guerreiro';
    if (wave >= 3 && i % 4 === 2) kind = 'etereo';
    const spec = TD_ENEMY_SPECS[kind];
    list.push({
      kind,
      hp: Math.max(12, Math.round(baseHp * spec.hpMult)),
      speed: (spec.speed + wave * 2.2) * diff.speedMult,
      reward: Math.max(5, Math.round(spec.reward * diff.rewardMult)),
      radius: spec.radius,
    });
  }
  if (wave % 3 === 0 || (difficulty === 'pesadelo' && wave % 2 === 0)) {
    const boss = TD_ENEMY_SPECS.chefe;
    list.push({
      kind: 'chefe',
      hp: Math.max(60, Math.round(baseHp * boss.hpMult)),
      speed: (boss.speed + wave * 1.1) * diff.speedMult,
      reward: Math.max(25, Math.round(boss.reward * diff.rewardMult)),
      radius: boss.radius,
    });
  }
  return list;
}

export const TD_PATH_POINTS: Array<[number, number]> = [
  [0, 80],
  [160, 80],
  [160, 260],
  [360, 260],
  [360, 110],
  [540, 110],
  [540, 310],
  [680, 310],
];

export function generateRandomTdPath(
  size: TdMapSize = 'medio',
  rng: () => number = Math.random
): Array<[number, number]> {
  const { width, height, turns } = TD_MAP_SIZE_SPECS[size];
  const marginY = 58;
  const usableH = height - marginY * 2;
  const cols = turns;
  const colStep = width / (cols + 1);

  const pts: Array<[number, number]> = [];
  let upper = rng() < 0.5;
  let curY = Math.round(
    marginY + (upper ? rng() * usableH * 0.28 : usableH * 0.72 + rng() * usableH * 0.28)
  );
  pts.push([0, curY]);

  for (let i = 1; i <= cols; i++) {
    const jitterX = Math.round((rng() - 0.5) * Math.min(34, colStep * 0.22));
    const x = Math.max(82, Math.min(width - 82, Math.round(i * colStep + jitterX)));
    pts.push([x, curY]);

    upper = !upper;
    const nextY = Math.round(
      marginY + (upper ? rng() * usableH * 0.28 : usableH * 0.72 + rng() * usableH * 0.28)
    );
    curY = Math.max(marginY, Math.min(height - marginY, nextY));
    pts.push([x, curY]);
  }

  pts.push([width, curY]);
  return pts;
}

export function generateTdTrees(
  size: TdMapSize,
  pathPoints: Array<[number, number]>,
  rng: () => number = Math.random
): Array<[number, number, number]> {
  const { width, height } = TD_MAP_SIZE_SPECS[size];
  const targetCount = size === 'pequeno' ? 7 : size === 'medio' ? 10 : size === 'grande' ? 14 : 18;
  const trees: Array<[number, number, number]> = [];
  let attempts = 0;
  while (trees.length < targetCount && attempts < 220) {
    attempts++;
    const x = 30 + rng() * (width - 60);
    const y = 30 + rng() * (height - 60);
    const r = 13 + rng() * 6;
    let clear = true;
    for (let i = 0; i < pathPoints.length - 1; i++) {
      const [ax, ay] = pathPoints[i];
      const [bx, by] = pathPoints[i + 1];
      if (distanceToPathSegment(x, y, ax, ay, bx, by) < r + 28) {
        clear = false;
        break;
      }
    }
    if (clear) {
      for (const [tx, ty, tr] of trees) {
        if (Math.hypot(x - tx, y - ty) < r + tr + 14) {
          clear = false;
          break;
        }
      }
    }
    if (clear) trees.push([Math.round(x), Math.round(y), Math.round(r)]);
  }
  return trees;
}

export function distanceToPathSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function canPlaceTowerAt(
  px: number,
  py: number,
  existingTowers: Array<{ x: number; y: number }>,
  minDistFromPath = 28,
  pathPoints: Array<[number, number]> = TD_PATH_POINTS,
  mapWidth = 680,
  mapHeight = 380
): boolean {
  if (px < 24 || px > mapWidth - 24 || py < 24 || py > mapHeight - 24) return false;
  for (let i = 0; i < pathPoints.length - 1; i++) {
    const [ax, ay] = pathPoints[i];
    const [bx, by] = pathPoints[i + 1];
    if (distanceToPathSegment(px, py, ax, ay, bx, by) < minDistFromPath) return false;
  }
  for (const t of existingTowers) {
    if (Math.hypot(px - t.x, py - t.y) < 34) return false;
  }
  return true;
}
