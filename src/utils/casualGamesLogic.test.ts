import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyChessMove,
  canPlaceTowerAt,
  checkTicTacToeWinner,
  createInitialChessBoard,
  createMemoryDeck,
  DINO_SKINS,
  getAllLegalChessMoves,
  getLegalChessMovesForSquare,
  pickTicTacToeBotMove,
  resolveUnlockedDinoSkins,
} from './casualGamesLogic';

test('Chess engine generates 20 opening legal moves and applies moves accurately', () => {
  const board = createInitialChessBoard();
  const whiteMoves = getAllLegalChessMoves(board, 'w');
  assert.equal(whiteMoves.length, 20);
  const e2Moves = getLegalChessMovesForSquare(board, 6, 4);
  assert.deepEqual(
    e2Moves.sort(),
    [
      [4, 4],
      [5, 4],
    ].sort()
  );
  const next = applyChessMove(board, { from: [6, 4], to: [4, 4] });
  assert.equal(next[6][4], null);
  assert.equal(next[4][4]?.type, 'P');
});

test('Dino Run unlocks progressive skins based on high score', () => {
  assert.deepEqual(resolveUnlockedDinoSkins(0), ['classico']);
  const unlocked600 = resolveUnlockedDinoSkins(600);
  assert.ok(unlocked600.includes('cyber'));
  assert.ok(unlocked600.includes('vulcao'));
  assert.ok(unlocked600.includes('arkanis'));
  assert.ok(DINO_SKINS.length >= 6);
});

test('TicTacToe detects wins, draws and defensive bot blocks', () => {
  assert.equal(
    checkTicTacToeWinner(['X', 'X', 'X', null, 'O', null, 'O', null, null]).winner,
    'X'
  );
  assert.equal(
    checkTicTacToeWinner(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X']).winner,
    'empate'
  );
  const blockMove = pickTicTacToeBotMove(['X', 'X', null, null, 'O', null, null, null, null], 'O');
  assert.equal(blockMove, 2);
});

test('Memory deck builds paired shuffled cards and Tower Defense guards path placement', () => {
  const deck = createMemoryDeck(8);
  assert.equal(deck.length, 16);
  assert.equal(canPlaceTowerAt(160, 80, []), false); // directly on path
  assert.equal(canPlaceTowerAt(80, 200, []), true); // clear buildable spot
  assert.equal(canPlaceTowerAt(80, 200, [{ x: 80, y: 200 }]), false); // overlapping tower
});
