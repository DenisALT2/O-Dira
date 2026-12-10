import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDING_RESIDENTS,
  advanceToNextVisitor,
  calculateShiftRank,
  createShift,
  evaluateVisitorDecision,
} from './neighborLogic';

function seededRand(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('createShift generates valid mix of real residents and doppelgangers with anomalies', () => {
  const shift = createShift(1, seededRand(7));
  assert.ok(BUILDING_RESIDENTS.length >= 8);
  assert.equal(shift.visitors.length, 6);
  const doppels = shift.visitors.filter((v) => v.isDoppelganger);
  const reals = shift.visitors.filter((v) => !v.isDoppelganger);
  assert.ok(doppels.length >= 2);
  assert.ok(reals.length >= 2);
  for (const d of doppels) {
    assert.ok(d.anomalies.length >= 1, 'Doppelganger must have at least one anomaly');
  }
  for (const r of reals) {
    assert.equal(r.anomalies.length, 0);
    assert.equal(r.onTodayList, true);
  }
});

test('allowing a doppelganger triggers jumpscare; catching with D.D.D. increments caught count', () => {
  const shift = createShift(1, seededRand(19));
  const doppelIdx = shift.visitors.findIndex((v) => v.isDoppelganger);
  const realIdx = shift.visitors.findIndex((v) => !v.isDoppelganger);

  const allowedDoppel = evaluateVisitorDecision({ ...shift, currentIndex: doppelIdx }, 'allow');
  assert.equal(allowedDoppel.status, 'jumpscare');

  const caughtDoppel = evaluateVisitorDecision({ ...shift, currentIndex: doppelIdx }, 'ddd');
  assert.equal(caughtDoppel.status, 'resolved_ddd');
  assert.equal(caughtDoppel.doppelgangersCaught, 1);

  const allowedReal = evaluateVisitorDecision({ ...shift, currentIndex: realIdx }, 'allow');
  assert.equal(allowedReal.status, 'resolved_ok');
  assert.equal(allowedReal.correctCount, 1);

  const deniedReal = evaluateVisitorDecision({ ...shift, currentIndex: realIdx }, 'ddd');
  assert.equal(deniedReal.wronglyDeniedCount, 1);
  assert.equal(calculateShiftRank(deniedReal), 'A');
});

test('advanceToNextVisitor finishes shift on last visitor', () => {
  const shift = createShift(1, seededRand(99));
  const atEnd = advanceToNextVisitor({
    ...shift,
    currentIndex: shift.visitors.length - 1,
  });
  assert.equal(atEnd.status, 'shift_complete');
});
