export type MinesweeperPresetId = 'iniciante' | 'intermediario' | 'experiente' | 'personalizado';

export interface MinesweeperPreset {
  id: Exclude<MinesweeperPresetId, 'personalizado'>;
  label: string;
  rows: number;
  cols: number;
  mines: number;
}

export const MINESWEEPER_PRESETS: MinesweeperPreset[] = [
  { id: 'iniciante', label: 'Iniciante (9×9)', rows: 9, cols: 9, mines: 10 },
  { id: 'intermediario', label: 'Intermediário (16×16)', rows: 16, cols: 16, mines: 40 },
  { id: 'experiente', label: 'Experiente (30×16)', rows: 16, cols: 30, mines: 99 },
];

export type CellMark = 'none' | 'flag' | 'question';

export interface MinesweeperCell {
  row: number;
  col: number;
  isMine: boolean;
  revealed: boolean;
  mark: CellMark;
  adjacentMines: number;
  exploded?: boolean;
}

export type MinesweeperStatus = 'ready' | 'playing' | 'won' | 'lost';

export interface MinesweeperBoardState {
  rows: number;
  cols: number;
  mineCount: number;
  minesPlaced: boolean;
  status: MinesweeperStatus;
  cells: MinesweeperCell[][];
  flagsPlaced: number;
  revealedCount: number;
}

export function clampCustomMinesweeperConfig(rows: number, cols: number, mines: number): {
  rows: number;
  cols: number;
  mines: number;
} {
  const safeRows = Math.max(5, Math.min(24, Math.round(rows)));
  const safeCols = Math.max(5, Math.min(32, Math.round(cols)));
  const maxMines = Math.max(1, safeRows * safeCols - 9);
  const safeMines = Math.max(1, Math.min(maxMines, Math.round(mines)));
  return { rows: safeRows, cols: safeCols, mines: safeMines };
}

export function createEmptyMinesweeperBoard(
  rows: number,
  cols: number,
  mineCount: number
): MinesweeperBoardState {
  const clamped = clampCustomMinesweeperConfig(rows, cols, mineCount);
  const cells: MinesweeperCell[][] = [];
  for (let r = 0; r < clamped.rows; r++) {
    const rowArr: MinesweeperCell[] = [];
    for (let c = 0; c < clamped.cols; c++) {
      rowArr.push({
        row: r,
        col: c,
        isMine: false,
        revealed: false,
        mark: 'none',
        adjacentMines: 0,
      });
    }
    cells.push(rowArr);
  }
  return {
    rows: clamped.rows,
    cols: clamped.cols,
    mineCount: clamped.mines,
    minesPlaced: false,
    status: 'ready',
    cells,
    flagsPlaced: 0,
    revealedCount: 0,
  };
}

export function getNeighbors(rows: number, cols: number, r: number, c: number): Array<[number, number]> {
  const result: Array<[number, number]> = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        result.push([nr, nc]);
      }
    }
  }
  return result;
}

function cloneCells(cells: MinesweeperCell[][]): MinesweeperCell[][] {
  return cells.map((row) => row.map((cell) => ({ ...cell })));
}

/**
 * Dynamically places mines guaranteeing the first clicked cell (and its 3x3 neighborhood when space allows)
 * is completely mine-free.
 */
export function placeMinesSafely(
  state: MinesweeperBoardState,
  safeRow: number,
  safeCol: number,
  rng: () => number = Math.random
): MinesweeperBoardState {
  const cells = cloneCells(state.cells);
  const totalCells = state.rows * state.cols;
  const excludeNeighborhood = totalCells - state.mineCount >= 9;

  const candidates: Array<[number, number]> = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const isSame = r === safeRow && c === safeCol;
      const isNeighbor = Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1;
      if (isSame || (excludeNeighborhood && isNeighbor)) continue;
      candidates.push([r, c]);
    }
  }

  // Fisher-Yates shuffle with deterministic rng support
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const placed = Math.min(state.mineCount, candidates.length);
  for (let i = 0; i < placed; i++) {
    const [mr, mc] = candidates[i];
    cells[mr][mc].isMine = true;
  }

  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (cells[r][c].isMine) {
        cells[r][c].adjacentMines = -1;
      } else {
        let count = 0;
        for (const [nr, nc] of getNeighbors(state.rows, state.cols, r, c)) {
          if (cells[nr][nc].isMine) count++;
        }
        cells[r][c].adjacentMines = count;
      }
    }
  }

  return {
    ...state,
    cells,
    mineCount: placed,
    minesPlaced: true,
    status: 'playing',
  };
}

function finalizeWinLoss(state: MinesweeperBoardState, cells: MinesweeperCell[][]): MinesweeperBoardState {
  let revealedCount = 0;
  let flagsPlaced = 0;
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (cells[r][c].revealed) revealedCount++;
      if (cells[r][c].mark === 'flag') flagsPlaced++;
    }
  }
  const safeTotal = state.rows * state.cols - state.mineCount;
  if (revealedCount >= safeTotal) {
    // Auto-flag remaining mines on win
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (cells[r][c].isMine) cells[r][c].mark = 'flag';
      }
    }
    return {
      ...state,
      cells,
      status: 'won',
      revealedCount,
      flagsPlaced: state.mineCount,
    };
  }
  return {
    ...state,
    cells,
    revealedCount,
    flagsPlaced,
  };
}

export function revealCell(
  inputState: MinesweeperBoardState,
  row: number,
  col: number,
  rng: () => number = Math.random
): MinesweeperBoardState {
  if (inputState.status === 'won' || inputState.status === 'lost') return inputState;
  const target = inputState.cells[row]?.[col];
  if (!target || target.revealed || target.mark === 'flag') return inputState;

  const state = inputState.minesPlaced
    ? inputState
    : placeMinesSafely(inputState, row, col, rng);

  const cells = cloneCells(state.cells);
  const start = cells[row][col];

  if (start.isMine) {
    start.revealed = true;
    start.exploded = true;
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (cells[r][c].isMine) cells[r][c].revealed = true;
      }
    }
    return {
      ...state,
      cells,
      status: 'lost',
    };
  }

  // BFS Flood Fill cascade on empty (0 adjacent mines) cells
  const queue: Array<[number, number]> = [[row, col]];
  const visited = new Set<string>([`${row},${col}`]);

  while (queue.length > 0) {
    const [cr, cc] = queue.shift()!;
    const cell = cells[cr][cc];
    if (cell.mark === 'flag' || cell.isMine) continue;
    cell.revealed = true;
    cell.mark = 'none';

    if (cell.adjacentMines === 0) {
      for (const [nr, nc] of getNeighbors(state.rows, state.cols, cr, cc)) {
        const key = `${nr},${nc}`;
        if (!visited.has(key) && !cells[nr][nc].revealed && cells[nr][nc].mark !== 'flag') {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
  }

  return finalizeWinLoss(state, cells);
}

export function cycleCellMark(
  state: MinesweeperBoardState,
  row: number,
  col: number
): MinesweeperBoardState {
  if (state.status === 'won' || state.status === 'lost') return state;
  const target = state.cells[row]?.[col];
  if (!target || target.revealed) return state;

  const cells = cloneCells(state.cells);
  const nextMark: CellMark =
    target.mark === 'none' ? 'flag' : target.mark === 'flag' ? 'question' : 'none';
  cells[row][col].mark = nextMark;

  let flagsPlaced = 0;
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (cells[r][c].mark === 'flag') flagsPlaced++;
    }
  }

  return {
    ...state,
    cells,
    flagsPlaced,
  };
}

/**
 * Chording: if a revealed numbered cell has the exact number of flagged neighbors,
 * reveal all remaining unflagged neighbors in one action.
 */
export function chordCell(
  state: MinesweeperBoardState,
  row: number,
  col: number
): MinesweeperBoardState {
  if (state.status !== 'playing') return state;
  const cell = state.cells[row]?.[col];
  if (!cell || !cell.revealed || cell.adjacentMines <= 0) return state;

  const neighbors = getNeighbors(state.rows, state.cols, row, col);
  let flaggedNeighbors = 0;
  for (const [nr, nc] of neighbors) {
    if (state.cells[nr][nc].mark === 'flag') flaggedNeighbors++;
  }

  if (flaggedNeighbors !== cell.adjacentMines) return state;

  let nextState = state;
  for (const [nr, nc] of neighbors) {
    const nCell = nextState.cells[nr][nc];
    if (!nCell.revealed && nCell.mark !== 'flag') {
      nextState = revealCell(nextState, nr, nc);
      if (nextState.status === 'lost' || nextState.status === 'won') break;
    }
  }
  return nextState;
}
