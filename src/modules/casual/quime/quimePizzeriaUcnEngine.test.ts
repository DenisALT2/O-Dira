import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { QUIME_INTERIORS } from './quimeInteriors';
import {
  ALL_UCN_ANIMATRONIC_IDS,
  UCN_ANIMATRONIC_MAP,
  UCN_ANIMATRONICS,
  UCN_PRESETS,
  UNREACHABLE_DIST,
  calculateUcnRewardQ,
  calculateUcnTargetScore,
  chooseNextFlowStep,
  computeBfsFlowField,
  isPizzeriaTileWalkable,
  populateWalkableGrid,
} from './quimePizzeriaUcnEngine';
import {
  ANIMATRONIC_WORLD_H,
  ANIMATRONIC_WORLD_W,
  PLAYER_WORLD_H,
  PLAYER_WORLD_W,
  PhpExtremeNightController,
} from './quimePhpExtremeRuntime';

const MAP = QUIME_INTERIORS.fnaf1;

function traceFlowPath(
  startCol: number,
  startRow: number,
  walkable: Uint8Array,
  dist: Int16Array,
  cols: number,
  rows: number,
  maxSteps = 200
): Array<{ col: number; row: number }> {
  const path: Array<{ col: number; row: number }> = [{ col: startCol, row: startRow }];
  let col = startCol;
  let row = startRow;

  for (let i = 0; i < maxSteps; i++) {
    if (dist[row * cols + col] === 0) break;
    const step = chooseNextFlowStep(col, row, cols, rows, walkable, dist);
    assert.equal(step.reachable, true, `Path stuck at (${col}, ${row})`);
    assert.equal(
      walkable[step.nextRow * cols + step.nextCol],
      1,
      `Step entered non-walkable tile (${step.nextCol}, ${step.nextRow})`
    );
    // Verify diagonal never clips an orthogonal wall corner
    if (step.nextCol !== col && step.nextRow !== row) {
      assert.equal(walkable[row * cols + step.nextCol], 1, 'Diagonal clipped corner X');
      assert.equal(walkable[step.nextRow * cols + col], 1, 'Diagonal clipped corner Y');
    }
    col = step.nextCol;
    row = step.nextRow;
    path.push({ col, row });
  }

  return path;
}

describe('quimePizzeriaUcnEngine & PhpExtremeNightController', () => {
  it('defines all 12 animatronics on valid walkable spawn tiles and exact 1.25x sprite scale', () => {
    assert.equal(ALL_UCN_ANIMATRONIC_IDS.length, 12);
    assert.equal(UCN_ANIMATRONICS.length, 12);
    assert.equal(UCN_ANIMATRONIC_MAP.size, 12);

    for (const id of ALL_UCN_ANIMATRONIC_IDS) {
      const def = UCN_ANIMATRONIC_MAP.get(id);
      assert.ok(def, `Missing animatronic definition for ${id}`);
      const tile = MAP.grid[def.spawnY]?.[def.spawnX];
      assert.ok(tile, `Spawn out of bounds for ${id}: (${def.spawnX}, ${def.spawnY})`);
      assert.equal(
        isPizzeriaTileWalkable(tile, false, false),
        true,
        `${id} spawn (${def.spawnX}, ${def.spawnY}) is on non-walkable tile "${tile}"`
      );
    }

    assert.equal(ANIMATRONIC_WORLD_W / PLAYER_WORLD_W, 1.25);
    assert.equal(ANIMATRONIC_WORLD_H / PLAYER_WORLD_H, 1.25);

    const presetIds = new Set(UCN_PRESETS.map((p) => p.id));
    for (const expected of ['classica', 'corredores', 'dutos', 'show_completo', 'pesadelo_20']) {
      assert.equal(presetIds.has(expected), true, `Missing preset ${expected}`);
    }
    const pesadelo = UCN_PRESETS.find((p) => p.id === 'pesadelo_20')!;
    for (const id of ALL_UCN_ANIMATRONIC_IDS) {
      assert.equal(pesadelo.levels[id], 20, `pesadelo_20 should set ${id} to 20`);
    }
    assert.equal(calculateUcnTargetScore(pesadelo.levels), 2400);
    assert.ok(calculateUcnRewardQ(2400) > 1000);
  });

  it('computes shortest BFS flow fields from Stage, Kitchen, and Backstage and respects closed doors', () => {
    const cols = MAP.width;
    const rows = MAP.height;
    const walkable = new Uint8Array(cols * rows);
    const dist = new Int16Array(cols * rows);
    const queue = new Int16Array(cols * rows);

    // 1. Open doors -> Stage, Kitchen, Backstage all reach Office (16, 20)
    populateWalkableGrid(MAP, false, false, walkable);
    computeBfsFlowField(cols, rows, walkable, [{ col: 16, row: 20 }], dist, queue);

    const origins = [
      { name: 'Stage', col: 16, row: 5 },
      { name: 'Kitchen', col: 6, row: 4 },
      { name: 'Backstage', col: 28, row: 5 },
    ];

    for (const origin of origins) {
      const startDist = dist[origin.row * cols + origin.col];
      assert.ok(
        startDist > 0 && startDist < UNREACHABLE_DIST,
        `${origin.name} should have finite BFS distance to office`
      );
      const path = traceFlowPath(origin.col, origin.row, walkable, dist, cols, rows);
      const last = path[path.length - 1];
      assert.deepEqual(last, { col: 16, row: 20 }, `${origin.name} path should end at (16, 20)`);
    }

    // 2. Closed doors -> Office is unreachable from outside; doorOutsideFlow leads right outside doors
    populateWalkableGrid(MAP, true, true, walkable);
    computeBfsFlowField(cols, rows, walkable, [{ col: 16, row: 20 }], dist, queue);
    assert.equal(dist[5 * cols + 16], UNREACHABLE_DIST);
    assert.equal(dist[4 * cols + 6], UNREACHABLE_DIST);
    assert.equal(dist[5 * cols + 28], UNREACHABLE_DIST);

    const doorOutsideFlow = new Int16Array(cols * rows);
    computeBfsFlowField(
      cols,
      rows,
      walkable,
      [
        { col: 10, row: 18 },
        { col: 10, row: 19 },
        { col: 23, row: 18 },
        { col: 23, row: 19 },
      ],
      doorOutsideFlow,
      queue
    );

    const stageDoorPath = traceFlowPath(16, 5, walkable, doorOutsideFlow, cols, rows);
    const kitchenDoorPath = traceFlowPath(6, 4, walkable, doorOutsideFlow, cols, rows);
    const backstageDoorPath = traceFlowPath(28, 5, walkable, doorOutsideFlow, cols, rows);

    for (const path of [stageDoorPath, kitchenDoorPath, backstageDoorPath]) {
      const end = path[path.length - 1];
      const isAtDoorApproach =
        (end.col === 10 || end.col === 23) && (end.row === 18 || end.row === 19);
      assert.equal(isAtDoorApproach, true, `Expected door approach, got (${end.col}, ${end.row})`);
    }
  });

  it('steps PhpExtremeNightController for 20s without entering walls/tables or getting stuck', () => {
    // Part A: 20 seconds (1200 frames) with doors closed so all 4 roamers keep patrolling/chasing through doorways
    const controller = new PhpExtremeNightController({
      levels: {
        freddy_php: 15,
        bonnie_sql: 15,
        chica_css: 15,
        foxy_git: 15,
      },
    });

    controller.toggleLeftDoor();
    controller.toggleRightDoor();
    controller.toggleFlashlight(); // save power for sustained test
    controller.toggleFan();

    const idleInput = { up: false, down: false, left: false, right: false };
    const dt = 1 / 60;
    let nowMs = 0;

    const minYReached = new Map<string, number>();
    const maxYReached = new Map<string, number>();

    for (let frame = 0; frame < 1200; frame++) {
      // Keep battery topped up in Part A so doors remain active across the full 20s stress run
      controller.power = 100;
      nowMs += dt * 1000;
      controller.step(dt, nowMs, idleInput);

      assert.equal(controller.status, 'running');

      for (const entity of controller.entities) {
        const col = Math.floor(entity.x);
        const row = Math.floor(entity.y);
        assert.ok(
          col >= 0 && col < controller.cols && row >= 0 && row < controller.rows,
          `${entity.id} out of bounds at (${entity.x}, ${entity.y})`
        );
        const tile = MAP.grid[row][col];
        assert.equal(
          isPizzeriaTileWalkable(tile, controller.leftDoorClosed, controller.rightDoorClosed),
          true,
          `${entity.id} stepped on non-walkable tile "${tile}" at (${col}, ${row})`
        );

        minYReached.set(entity.id, Math.min(minYReached.get(entity.id) ?? entity.y, entity.y));
        maxYReached.set(entity.id, Math.max(maxYReached.get(entity.id) ?? entity.y, entity.y));
      }
    }

    // All 4 chasers must have navigated south past dining tables & corridor passages (y > 14)
    for (const entity of controller.entities) {
      const maxY = maxYReached.get(entity.id) ?? 0;
      assert.ok(
        maxY > 14,
        `${entity.id} should pass through south corridor doorways (maxY=${maxY.toFixed(2)})`
      );
    }

    // Part B: Open doors -> chaser completes full path through dining, corridor & doorway to reach player
    const openRun = new PhpExtremeNightController({
      levels: { freddy_php: 20, chica_css: 20 },
    });
    let simMs = 0;
    for (let frame = 0; frame < 1200; frame++) {
      simMs += dt * 1000;
      openRun.step(dt, simMs, idleInput);
      for (const entity of openRun.entities) {
        const tile = MAP.grid[Math.floor(entity.y)][Math.floor(entity.x)];
        assert.equal(
          isPizzeriaTileWalkable(tile, openRun.leftDoorClosed, openRun.rightDoorClosed),
          true
        );
      }
      if (openRun.status === 'jumpscare') break;
    }
    assert.equal(openRun.status, 'jumpscare');
    assert.ok(openRun.jumpscareBy === 'freddy_php' || openRun.jumpscareBy === 'chica_css');

    // Part C: One-shot blackout guard turns off powered systems cleanly when power reaches 0
    const blackoutRun = new PhpExtremeNightController({ levels: { freddy_php: 1 } });
    blackoutRun.toggleLeftDoor();
    blackoutRun.toggleAc();
    blackoutRun.setCamsOpen(true);
    blackoutRun.power = 0.01;
    blackoutRun.step(0.05, 50, idleInput);
    assert.equal(blackoutRun.power, 0);
    assert.equal(blackoutRun.blackoutApplied, true);
    assert.equal(blackoutRun.leftDoorClosed, false);
    assert.equal(blackoutRun.acOn, false);
    assert.equal(blackoutRun.camsOpen, false);
  });
});
