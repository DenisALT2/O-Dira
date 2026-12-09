// Pure game engines for Casual module (Xadrez, Snake, Dino Run, Jogo da Velha, Memória, Tower Defense)

// ========================
// 1. XADREZ (Chess Engine)
// ========================
export type ChessColor = 'w' | 'b';
export type ChessPieceType = 'P' | 'R' | 'N' | 'B' | 'Q' | 'K';

export interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}

export type ChessBoard = Array<Array<ChessPiece | null>>;

export interface ChessMove {
  from: [number, number];
  to: [number, number];
  promotion?: ChessPieceType;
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
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== opp) continue;
      if (getPseudoMoves(board, r, c).some(([mr, mc]) => mr === kr && mc === kc)) {
        return true;
      }
    }
  }
  return false;
}

export function applyChessMove(board: ChessBoard, move: ChessMove): ChessBoard {
  const next = cloneChessBoard(board);
  const piece = next[move.from[0]][move.from[1]];
  next[move.from[0]][move.from[1]] = null;
  if (!piece) return next;
  const promoRow = piece.color === 'w' ? 0 : 7;
  const finalType: ChessPieceType =
    piece.type === 'P' && move.to[0] === promoRow ? move.promotion || 'Q' : piece.type;
  next[move.to[0]][move.to[1]] = { color: piece.color, type: finalType };
  return next;
}

export function getLegalChessMovesForSquare(
  board: ChessBoard,
  r: number,
  c: number
): [number, number][] {
  const piece = board[r][c];
  if (!piece) return [];
  return getPseudoMoves(board, r, c).filter(([tr, tc]) => {
    const next = applyChessMove(board, { from: [r, c], to: [tr, tc] });
    return !isKingInCheck(next, piece.color);
  });
}

export function getAllLegalChessMoves(board: ChessBoard, color: ChessColor): ChessMove[] {
  const res: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color !== color) continue;
      for (const to of getLegalChessMovesForSquare(board, r, c)) {
        res.push({ from: [r, c], to });
      }
    }
  }
  return res;
}

const CHESS_VALUES: Record<ChessPieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

export function pickChessBotMove(board: ChessBoard, botColor: ChessColor): ChessMove | null {
  const moves = getAllLegalChessMoves(board, botColor);
  if (moves.length === 0) return null;
  let bestScore = -Infinity;
  let bestMoves: ChessMove[] = [];
  const opp: ChessColor = botColor === 'w' ? 'b' : 'w';

  for (const m of moves) {
    const captured = board[m.to[0]][m.to[1]];
    const next = applyChessMove(board, m);
    let score = captured ? CHESS_VALUES[captured.type] * 2 : 0;
    if (isKingInCheck(next, opp)) score += 65;
    // Slight preference for center squares
    const centerDist = Math.abs(3.5 - m.to[0]) + Math.abs(3.5 - m.to[1]);
    score += (7 - centerDist) * 4;
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (score === bestScore) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] || moves[0];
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
];

export function resolveUnlockedDinoSkins(bestScore: number): string[] {
  return DINO_SKINS.filter((s) => bestScore >= s.unlockScore).map((s) => s.id);
}

// ========================
// 3. JOGO DA VELHA
// ========================
export type TttCell = 'X' | 'O' | null;

export function checkTicTacToeWinner(board: TttCell[]): { winner: 'X' | 'O' | 'empate' | null; line?: number[] } {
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

export function pickTicTacToeBotMove(board: TttCell[], botMark: 'X' | 'O' = 'O'): number {
  const playerMark: 'X' | 'O' = botMark === 'O' ? 'X' : 'O';
  const empty = board
    .map((v, i) => (v === null ? i : -1))
    .filter((i) => i !== -1);
  if (empty.length === 0) return -1;

  // Win if possible
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = botMark;
    if (checkTicTacToeWinner(copy).winner === botMark) return idx;
  }
  // Block player win
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = playerMark;
    if (checkTicTacToeWinner(copy).winner === playerMark) return idx;
  }
  if (board[4] === null) return 4;
  return empty[Math.floor(Math.random() * empty.length)];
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

const MEMORY_SYMBOLS = [
  { symbol: '★', label: 'Estrela', color: '#FBBF24' },
  { symbol: '☽', label: 'Lua', color: '#60A5FA' },
  { symbol: '◈', label: 'Cristal', color: '#A78BFA' },
  { symbol: '✿', label: 'Flor', color: '#F472B6' },
  { symbol: '⚡', label: 'Raio', color: '#34D399' },
  { symbol: '♛', label: 'Coroa', color: '#FB923C' },
  { symbol: '⚔', label: 'Espadas', color: '#F87171' },
  { symbol: '♫', label: 'Nota', color: '#38BDF8' },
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
export type TowerKind = 'arqueiro' | 'canhao' | 'arcana';

export interface TdTowerSpec {
  kind: TowerKind;
  name: string;
  cost: number;
  range: number;
  damage: number;
  fireRateMs: number;
  color: string;
}

export const TD_TOWER_SPECS: Record<TowerKind, TdTowerSpec> = {
  arqueiro: {
    kind: 'arqueiro',
    name: 'Torre Veloz',
    cost: 40,
    range: 135,
    damage: 16,
    fireRateMs: 460,
    color: '#34D399',
  },
  canhao: {
    kind: 'canhao',
    name: 'Canhão Pesado',
    cost: 70,
    range: 110,
    damage: 44,
    fireRateMs: 1150,
    color: '#F59E0B',
  },
  arcana: {
    kind: 'arcana',
    name: 'Obelisco Arcano',
    cost: 90,
    range: 160,
    damage: 32,
    fireRateMs: 750,
    color: '#A78BFA',
  },
};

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
  minDistFromPath = 28
): boolean {
  if (px < 24 || px > 656 || py < 24 || py > 356) return false;
  for (let i = 0; i < TD_PATH_POINTS.length - 1; i++) {
    const [ax, ay] = TD_PATH_POINTS[i];
    const [bx, by] = TD_PATH_POINTS[i + 1];
    if (distanceToPathSegment(px, py, ax, ay, bx, by) < minDistFromPath) return false;
  }
  for (const t of existingTowers) {
    if (Math.hypot(px - t.x, py - t.y) < 34) return false;
  }
  return true;
}
