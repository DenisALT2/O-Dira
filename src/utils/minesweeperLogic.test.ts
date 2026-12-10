import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chordCell,
  createEmptyMinesweeperBoard,
  cycleCellMark,
  revealCell,
} from './minesweeperLogic';

test('first click never hits a mine and reveals safely', () => {
  const board = createEmptyMinesweeperBoard(9, 9, 10);
  const next = revealCell(board, 4, 4, () => 0.25);
  assert.equal(next.minesPlaced, true);
  assert.equal(next.cells[4][4].isMine, false);
  assert.equal(next.cells[4][4].revealed, true);
  assert.equal(next.status, 'playing');
});

test('cycleCellMark cycles none -> flag -> question -> none and tracks flag count', () => {
  let board = createEmptyMinesweeperBoard(9, 9, 10);
  board = cycleCellMark(board, 0, 0);
  assert.equal(board.cells[0][0].mark, 'flag');
  assert.equal(board.flagsPlaced, 1);

  board = cycleCellMark(board, 0, 0);
  assert.equal(board.cells[0][0].mark, 'question');
  assert.equal(board.flagsPlaced, 0);

  board = cycleCellMark(board, 0, 0);
  assert.equal(board.cells[0][0].mark, 'none');
  assert.equal(board.flagsPlaced, 0);
});

test('flood fill cascades across zero-adjacent cells and chording opens neighbors', () => {
  const board = createEmptyMinesweeperBoard(5, 5, 1);
  // Manually place a single mine at (4,4)
  board.cells[4][4].isMine = true;
  board.cells[4][4].adjacentMines = -1;
  board.cells[3][3].adjacentMines = 1;
  board.cells[3][4].adjacentMines = 1;
  board.cells[4][3].adjacentMines = 1;
  board.minesPlaced = true;
  board.status = 'playing';

  const afterClick = revealCell(board, 0, 0);
  assert.equal(afterClick.cells[0][0].revealed, true);
  assert.equal(afterClick.cells[3][3].revealed, true);
  assert.equal(afterClick.status, 'won');

  // Test chording on a non-won board with 2 mines
  const board2 = createEmptyMinesweeperBoard(5, 5, 2);
  board2.cells[0][1].isMine = true;
  board2.cells[0][1].adjacentMines = -1;
  board2.cells[4][4].isMine = true;
  board2.cells[4][4].adjacentMines = -1;
  board2.cells[0][0].adjacentMines = 1;
  board2.cells[1][0].adjacentMines = 1;
  board2.cells[1][1].adjacentMines = 1;
  board2.minesPlaced = true;
  board2.status = 'playing';

  let s = revealCell(board2, 0, 0);
  s = cycleCellMark(s, 0, 1);
  s = chordCell(s, 0, 0);
  assert.equal(s.cells[1][0].revealed, true);
  assert.equal(s.cells[1][1].revealed, true);
});
