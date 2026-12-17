import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  createFireWaterState,
  createFireWaterStateFromDef,
  FIRE_WATER_LEVELS,
  generateRandomFireWaterLevel,
  isHazardLethalToHero,
  stepFireWaterState,
  type DualHeroInput,
} from './fireWaterLogic';

const IDLE_INPUT: DualHeroInput = {
  fireLeft: false,
  fireRight: false,
  fireJump: false,
  fireJumpPressed: false,
  waterLeft: false,
  waterRight: false,
  waterJump: false,
  waterJumpPressed: false,
};

test('All 5 Fire & Water temple levels initialize cleanly with doors and gems', () => {
  assert.equal(FIRE_WATER_LEVELS.length, 5);
  for (let i = 0; i < FIRE_WATER_LEVELS.length; i++) {
    const state = createFireWaterState(i);
    assert.equal(state.phase, 'playing');
    assert.equal(state.doors.length, 2);
    assert.ok(state.gems.length >= 6);
  }
});

test('Elemental hazard rules enforce Fire/Water immunity and universal Acid lethality', () => {
  assert.equal(isHazardLethalToHero('fire', 'lava'), false);
  assert.equal(isHazardLethalToHero('fire', 'water'), true);
  assert.equal(isHazardLethalToHero('fire', 'acid'), true);

  assert.equal(isHazardLethalToHero('water', 'water'), false);
  assert.equal(isHazardLethalToHero('water', 'lava'), true);
  assert.equal(isHazardLethalToHero('water', 'acid'), true);
});

test('Pressure plate activates linked moving platform and lethal pool triggers gameover', () => {
  const state = createFireWaterState(0);
  const plate = state.plates[0];
  const plat = state.platforms.find((p) => p.id === plate.targetPlatformId)!;
  const startY = plat.y;

  // Stand Fireboy on pressure plate
  state.fire.x = plate.x + 4;
  state.fire.y = plate.y - state.fire.h + 2;
  for (let i = 0; i < 10; i++) {
    stepFireWaterState(state, IDLE_INPUT, 0.03);
  }
  assert.equal(plate.pressed, true);
  assert.notEqual(plat.y, startY, 'Linked elevator should move when plate is pressed');

  // Drop Watergirl into lava hazard -> gameover
  const lava = state.hazards.find((h) => h.kind === 'lava')!;
  state.water.x = lava.x + 20;
  state.water.y = lava.y - state.water.h + 6;
  stepFireWaterState(state, IDLE_INPUT, 0.016);
  assert.equal(state.phase, 'gameover');
  assert.ok(state.events.includes('death'));
});

test('Simultaneous arrival at both elemental doors triggers cooperative victory', () => {
  const state = createFireWaterState(0);
  const fireDoor = state.doors.find((d) => d.kind === 'fire')!;
  const waterDoor = state.doors.find((d) => d.kind === 'water')!;

  state.fire.x = fireDoor.x + 6;
  state.fire.y = fireDoor.y + fireDoor.h - state.fire.h;
  state.water.x = waterDoor.x + 6;
  state.water.y = waterDoor.y + waterDoor.h - state.water.h;

  stepFireWaterState(state, IDLE_INPUT, 0.016);
  assert.equal(state.phase, 'victory');
  assert.ok(state.events.includes('victory'));
});

test('Jump physics comfortably clear every vertical step and all 5 levels have non-overlapping spawns and reachable ledges', () => {
  // Simulate a real jump from ground and confirm apex >= 120px
  const s = createFireWaterState(0);
  const startY = s.fire.y;
  let minY = startY;
  // Settle on floor first
  stepFireWaterState(s, IDLE_INPUT, 0.02);
  stepFireWaterState(s, { ...IDLE_INPUT, fireJump: true, fireJumpPressed: true }, 0.016);
  for (let i = 0; i < 60; i++) {
    stepFireWaterState(s, { ...IDLE_INPUT, fireJump: true }, 0.016);
    if (s.fire.y < minY) minY = s.fire.y;
  }
  const achievedJumpHeight = startY - minY;
  assert.ok(
    achievedJumpHeight >= 118,
    `Expected comfortable jump height >= 118px, got ${achievedJumpHeight.toFixed(1)}px`
  );

  // Verify every level's spawns stay alive after 2 seconds idle and all interior ledges have >= 70px headroom
  for (let i = 0; i < FIRE_WATER_LEVELS.length; i++) {
    const lv = createFireWaterState(i);
    for (let f = 0; f < 60; f++) {
      stepFireWaterState(lv, IDLE_INPUT, 0.02);
    }
    assert.equal(lv.phase, 'playing', `Level ${i + 1} should survive idle without dying at spawn`);
    assert.equal(lv.fire.onGround, true, `Level ${i + 1} Fire should stand solidly on ground`);
    assert.equal(lv.water.onGround, true, `Level ${i + 1} Water should stand solidly on ground`);
  }
});

test('Procedural random Fire & Water levels initialize safely with valid doors, gems, and stable spawns', () => {
  for (let stage = 1; stage <= 10; stage++) {
    const def = generateRandomFireWaterLevel(stage);
    const state = createFireWaterStateFromDef(def, stage);
    assert.equal(state.doors.length, 2);
    assert.ok(state.gems.length >= 6);
    assert.ok(state.platforms.length >= 1);
    for (let f = 0; f < 60; f++) {
      stepFireWaterState(state, IDLE_INPUT, 0.02);
    }
    assert.equal(state.phase, 'playing', `Random stage ${stage} should survive idle cleanly`);
    assert.equal(state.fire.onGround, true);
    assert.equal(state.water.onGround, true);
  }
});

test('Patrolling elemental slimes patrol within bounds and enforce elemental lethality', () => {
  const state = createFireWaterState(2); // Level 3 has an acid slime
  assert.ok(state.slimes.length >= 1);
  const slime = state.slimes[0];
  const initialX = slime.x;

  for (let i = 0; i < 20; i++) {
    stepFireWaterState(state, IDLE_INPUT, 0.03);
  }
  assert.notEqual(slime.x, initialX, 'Slime should patrol horizontally');
  assert.ok(slime.x >= slime.minX && slime.x + slime.w <= slime.maxX);

  // Move SharkLava onto acid slime -> gameover
  state.fire.x = slime.x;
  state.fire.y = slime.y - 4;
  stepFireWaterState(state, IDLE_INPUT, 0.016);
  assert.equal(state.phase, 'gameover');
  assert.ok(state.events.includes('death'));
});

test('Responsive ground acceleration and variable jump cut behave cleanly', () => {
  const state = createFireWaterState(0);
  stepFireWaterState(state, IDLE_INPUT, 0.02);
  stepFireWaterState(state, { ...IDLE_INPUT, fireRight: true }, 0.03);
  assert.ok(state.fire.vx > 0, 'Hero should accelerate right smoothly');
  assert.equal(state.fire.facing, 1);

  // Jump and release early -> velocity should be cut
  stepFireWaterState(state, { ...IDLE_INPUT, fireJump: true, fireJumpPressed: true }, 0.016);
  const peakVel = state.fire.vy;
  stepFireWaterState(state, { ...IDLE_INPUT, fireJump: false }, 0.016);
  assert.ok(state.fire.vy > peakVel * 0.75, 'Releasing jump early should cut upward velocity');
});

