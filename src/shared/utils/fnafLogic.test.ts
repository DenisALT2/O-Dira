import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  ANIMATRONIC_ROSTER,
  buildRoomsFromCustomPizzeria,
  calculatePizzeriaStats,
  computePowerUsageBars,
  computeUcnPointValue,
  computeUsageBars,
  createDefaultCustomPizzeria,
  createInitialFnafState,
  createZeroAiLevels,
  FNAF_ROOMS,
  formatFnafHour,
  getEffectiveAiForHour,
  recordFnafNightCompletion,
  stepFnafShift,
  windMusicBox,
} from './fnafLogic';

test('FNAF map defines all 11 classic security camera rooms including audio-only Kitchen', () => {
  assert.equal(FNAF_ROOMS.length, 11);
  const kitchen = FNAF_ROOMS.find((r) => r.id === 'CAM_6');
  assert.ok(kitchen);
  assert.equal(kitchen.audioOnly, true);
});

test('UCN roster exposes 12 distinct animatronics and computes UCN score correctly', () => {
  assert.equal(ANIMATRONIC_ROSTER.length, 12);
  assert.equal(computeUcnPointValue({ freddy: 20, bonnie: 20, chica: 20, foxy: 20 }), 8000);
  assert.equal(computeUcnPointValue({ puppet: 15, springtrap: 10 }), 2500);
});

test('usage bars scale from 1 to 4 based on doors, vent, lights, and monitor', () => {
  assert.equal(
    computeUsageBars({
      leftDoorClosed: false,
      rightDoorClosed: false,
      ventClosed: false,
      leftLightOn: false,
      rightLightOn: false,
      monitorOpen: false,
    }),
    1
  );
  assert.equal(
    computeUsageBars({
      leftDoorClosed: true,
      rightDoorClosed: true,
      ventClosed: true,
      leftLightOn: true,
      rightLightOn: false,
      monitorOpen: true,
    }),
    4
  );
});

test('shift reaches 6 AM victory when surviving full shift duration', () => {
  let state = createInitialFnafState({ freddy: 0, bonnie: 0, chica: 0, foxy: 0 }, 1, 20);
  assert.equal(formatFnafHour(state.hour), '12 AM');
  state = stepFnafShift(state, 120, () => 0.99);
  assert.equal(state.phase, 'victory');
  assert.equal(state.hour, 6);
  assert.ok(state.lastEvents.includes('chime_6am'));
});

test('power depletion triggers power_outage and later Freddy jumpscare', () => {
  let state = createInitialFnafState({ freddy: 0, bonnie: 0, chica: 0, foxy: 0 }, 1, 60);
  state.powerPercent = 0.2;
  state.leftDoorClosed = true;
  state.rightDoorClosed = true;

  state = stepFnafShift(state, 1, () => 0.99);
  assert.equal(state.phase, 'power_outage');
  assert.equal(state.leftDoorClosed, false);
  assert.equal(state.monitorOpen, false);

  state = stepFnafShift(state, 10, () => 0.99);
  assert.equal(state.phase, 'jumpscare');
  assert.equal(state.jumpscareBy, 'freddy');
});

test('closed left door repels Foxy sprint and drains power with door_bang event', () => {
  let state = createInitialFnafState({ freddy: 0, bonnie: 0, chica: 0, foxy: 20 }, 1, 60);
  state.foxyStage = 3;
  state.leftDoorClosed = true;
  state.timers.foxy = 5.0;

  const beforePower = state.powerPercent;
  const next = stepFnafShift(state, 0.2, () => 0.01);
  assert.equal(next.phase, 'playing');
  assert.equal(next.foxyStage, 0);
  assert.equal(next.foxyDoorStrikes, 1);
  assert.ok(next.powerPercent < beforePower - 4);
  assert.ok(next.lastEvents.includes('door_bang'));
});

test('Puppet drains Music Box and windMusicBox restores it before jumpscare', () => {
  let state = createInitialFnafState({ puppet: 20 }, 1, 60);
  state = stepFnafShift(state, 5, () => 0.5);
  assert.ok(state.musicBoxPercent < 80);

  state = windMusicBox(state, 35);
  assert.ok(state.musicBoxPercent > 95);

  // Let it fully drain
  state.musicBoxPercent = 1;
  state = stepFnafShift(state, 2, () => 0.5);
  assert.equal(state.phase, 'jumpscare');
  assert.equal(state.jumpscareBy, 'puppet');
});

test('closed Vent repels Springtrap while Freddy Mask banishes Toy Bonnie and Golden Freddy', () => {
  let state = createInitialFnafState({ springtrap: 20, toy_bonnie: 20, golden_freddy: 20 }, 1, 60);
  state.springtrapStage = 2;
  state.ventClosed = true;
  state.timers.vent = 5.4;
  state.toyBonnieThreatSec = 1.5;
  state.goldenThreatSec = 1.5;
  state.maskOn = true;

  const next = stepFnafShift(state, 0.2, () => 0.01);
  assert.equal(next.phase, 'playing');
  assert.equal(next.springtrapStage, 0);
  assert.equal(next.toyBonnieThreatSec, 0);
  assert.equal(next.goldenThreatSec, 0);
  assert.ok(next.lastEvents.includes('vent_thud'));
  assert.ok(next.lastEvents.includes('mask_fooled'));
});

test('Balloon Boy jams lights when vent is left open', () => {
  let state = createInitialFnafState({ balloon_boy: 20 }, 1, 60);
  state.balloonBoyStage = 2;
  state.ventClosed = false;
  state.leftLightOn = true;
  state.timers.vent = 5.4;

  const next = stepFnafShift(state, 0.2, () => 0.01);
  assert.equal(next.phase, 'playing');
  assert.ok(next.lightsDisabledSec >= 9);
  assert.equal(next.leftLightOn, false);
  assert.ok(next.lastEvents.includes('bb_laugh'));
});

test('Custom Pizzeria builder calculates stats and generates playable security rooms', () => {
  const pizzeria = createDefaultCustomPizzeria();
  const stats = calculatePizzeriaStats(pizzeria);
  assert.ok(stats.roomCount >= 10);
  assert.equal(stats.hasStage, true);
  assert.equal(stats.hasPrizeCorner, true);
  assert.equal(stats.hasVent, true);

  const rooms = buildRoomsFromCustomPizzeria(pizzeria);
  assert.ok(rooms.length >= 6);
  assert.ok(rooms.some((r) => r.hasMusicBox));
  assert.ok(rooms.some((r) => r.isVent));
});

test('computePowerUsageBars scales 1 to 5 and getEffectiveAiForHour bumps at 2AM, 3AM, 4AM', () => {
  assert.equal(
    computePowerUsageBars({
      leftDoorClosed: true,
      rightDoorClosed: true,
      ventClosed: true,
      leftLightOn: true,
      rightLightOn: false,
      monitorOpen: true,
    }),
    5
  );

  const base = { ...createZeroAiLevels(), freddy: 2, bonnie: 3, chica: 4, foxy: 5 };
  const h2 = getEffectiveAiForHour(base, 2);
  assert.equal(h2.bonnie, 4);
  assert.equal(h2.chica, 4);
  assert.equal(h2.puppet, 0);

  const h4 = getEffectiveAiForHour(base, 4);
  assert.equal(h4.bonnie, 6);
  assert.equal(h4.chica, 6);
  assert.equal(h4.foxy, 7);
  assert.equal(h4.freddy, 3);
});

test('camera-movement static interference triggers when viewed camera occupancy changes', () => {
  let state = createInitialFnafState({ bonnie: 20 }, 1, 60);
  state.monitorOpen = true;
  state.activeCam = 'CAM_1A';
  state.timers.bonnie = 4.9;

  const next = stepFnafShift(state, 0.2, () => 0.01);
  assert.ok(next.camInterferenceSec > 0);
  assert.ok(next.lastEvents.includes('static_burst'));
});

test('power_outage can still survive to 6 AM victory if clock reaches 6 AM before Toreador ends', () => {
  let state = createInitialFnafState({ freddy: 0, bonnie: 0, chica: 0, foxy: 0 }, 1, 30);
  state.phase = 'power_outage';
  state.elapsedSec = 178;
  state.outageTimerSec = 2;

  const next = stepFnafShift(state, 3, () => 0.99);
  assert.equal(next.phase, 'victory');
  assert.equal(next.hour, 6);
});

test('recordFnafNightCompletion unlocks next night and tracks best custom points', () => {
  const initial = { unlockedNight: 1, completedNights: [], bestCustomPoints: 0 };
  const afterN1 = recordFnafNightCompletion(initial, 1, 600);
  assert.equal(afterN1.unlockedNight, 2);
  assert.deepEqual(afterN1.completedNights, [1]);
  assert.equal(afterN1.bestCustomPoints, 600);
});
