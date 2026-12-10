import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBoltTicTacToeMove,
  applyChessMove,
  buildWaveEnemies,
  canPlaceTowerAt,
  checkTicTacToeWinner,
  createInitialCastlingRights,
  createInitialChessBoard,
  createMemoryDeck,
  DINO_SKINS,
  formatChessMoveNotation,
  generateRandomTdPath,
  getAllLegalChessMoves,
  getLegalChessMovesForSquare,
  getTowerUpgradeStats,
  pickChessBotMove,
  pickTicTacToeBotMove,
  resolveUnlockedDinoSkins,
  TD_DIFFICULTY_SPECS,
  TD_MAP_SIZE_SPECS,
  TD_TOWER_SPECS,
  type ChessBoard,
  type TdMapSize,
} from './casualGamesLogic';

test('Chess engine generates 20 opening legal moves, supports castling, and formats notation', () => {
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
  assert.equal(formatChessMoveNotation(board, { from: [6, 4], to: [4, 4] }, next), 'e4');

  // Test Kingside castling when f1 and g1 are clear
  const castleBoard = createInitialChessBoard();
  castleBoard[7][5] = null;
  castleBoard[7][6] = null;
  const kingMoves = getLegalChessMovesForSquare(castleBoard, 7, 4, createInitialCastlingRights());
  assert.ok(kingMoves.some(([r, c]) => r === 7 && c === 6), 'King should be able to castle O-O');
  const afterCastle = applyChessMove(castleBoard, { from: [7, 4], to: [7, 6] });
  assert.equal(afterCastle[7][6]?.type, 'K');
  assert.equal(afterCastle[7][5]?.type, 'R');
  assert.equal(formatChessMoveNotation(castleBoard, { from: [7, 4], to: [7, 6] }, afterCastle), 'O-O');
});

test('Chess Mestre minimax bot captures a hanging Queen', () => {
  const board: ChessBoard = Array.from({ length: 8 }, () => Array(8).fill(null));
  board[0][4] = { color: 'b', type: 'K' };
  board[7][4] = { color: 'w', type: 'K' };
  board[3][3] = { color: 'b', type: 'R' };
  board[3][6] = { color: 'w', type: 'Q' }; // Hanging white queen on rank 5

  const move = pickChessBotMove(board, 'b', 'mestre');
  assert.ok(move !== null);
  assert.deepEqual(move.to, [3, 6]);
});

test('Dino Run unlocks progressive skins including Tung Tung Tung Sahur final skin', () => {
  assert.deepEqual(resolveUnlockedDinoSkins(0), ['classico']);
  const unlocked600 = resolveUnlockedDinoSkins(600);
  assert.ok(unlocked600.includes('cyber'));
  assert.ok(unlocked600.includes('vulcao'));
  assert.ok(unlocked600.includes('arkanis'));
  assert.ok(DINO_SKINS.some((s) => s.id === 'tung_sahur'));
  assert.ok(resolveUnlockedDinoSkins(2000).includes('tung_sahur'));
});

test('TicTacToe minimax blocks threats and Bolt Infinite mode removes oldest 4th mark', () => {
  assert.equal(
    checkTicTacToeWinner(['X', 'X', 'X', null, 'O', null, 'O', null, null]).winner,
    'X'
  );
  assert.equal(
    checkTicTacToeWinner(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X']).winner,
    'empate'
  );
  const blockMove = pickTicTacToeBotMove(['X', 'X', null, null, 'O', null, null, null, null], 'O', 'imbativel');
  assert.equal(blockMove, 2);

  // Bolt mode: placing 4th X removes the earliest X (index 0)
  const bolt = applyBoltTicTacToeMove(
    ['X', 'X', null, 'X', null, null, null, null, null],
    [0, 1, 3],
    [],
    8,
    'X'
  );
  assert.equal(bolt.removedIndex, 0);
  assert.equal(bolt.board[0], null);
  assert.equal(bolt.board[8], 'X');
  assert.deepEqual(bolt.queueX, [1, 3, 8]);
});

test('Memory deck supports 12 pairs and Tower Defense supports sizes, difficulties, and random maps', () => {
  const deck12 = createMemoryDeck(12);
  assert.equal(deck12.length, 24);

  assert.ok(TD_TOWER_SPECS.tesla.chainCount === 3);
  const lv2 = getTowerUpgradeStats('tesla', 2);
  const lv1 = getTowerUpgradeStats('tesla', 1);
  assert.ok(lv2.damage > lv1.damage);
  assert.ok(lv2.range > lv1.range);

  const wave3 = buildWaveEnemies(3);
  assert.ok(wave3.some((e) => e.kind === 'chefe'), 'Wave 3 should spawn a Boss Golem');

  const easyWave = buildWaveEnemies(2, 'facil');
  const nightmareWave = buildWaveEnemies(2, 'pesadelo');
  assert.ok(nightmareWave[0].hp > easyWave[0].hp);
  assert.ok(TD_DIFFICULTY_SPECS.facil.startLives > TD_DIFFICULTY_SPECS.pesadelo.startLives);

  const sizes: TdMapSize[] = ['pequeno', 'medio', 'grande', 'gigante'];
  for (const sz of sizes) {
    const spec = TD_MAP_SIZE_SPECS[sz];
    const path = generateRandomTdPath(sz);
    assert.equal(path[0][0], 0);
    assert.equal(path[path.length - 1][0], spec.width);
    assert.ok(path.length >= 6);
  }

  assert.equal(canPlaceTowerAt(160, 80, []), false); // directly on path
  assert.equal(canPlaceTowerAt(80, 200, []), true); // clear buildable spot
  assert.equal(canPlaceTowerAt(80, 200, [{ x: 80, y: 200 }]), false); // overlapping tower
});
