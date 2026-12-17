import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addRopeConnection,
  applyExplosion,
  clearPlaygroundWorld,
  createPlaygroundWorld,
  healRagdollAt,
  spawnProp,
  spawnRagdoll,
  stepPlaygroundWorld,
  toggleFreezeAt,
} from './ragdollPlaygroundLogic';

test('createPlaygroundWorld initializes ragdoll and props with intact sticks', () => {
  const world = createPlaygroundWorld(900, 520);
  assert.equal(world.ragdolls.length, 1);
  assert.ok(world.props.length >= 3);
  assert.ok(world.points.length >= 12);
  assert.ok(world.sticks.length >= 11);
});

test('gravity pulls ragdoll down and floor contains it', () => {
  const world = createPlaygroundWorld(900, 520);
  const head = world.points.find((p) => p.id === world.ragdolls[0].pointIds.head)!;
  const startY = head.y;
  for (let i = 0; i < 60; i++) {
    stepPlaygroundWorld(world, 0.016);
  }
  assert.ok(head.y > startY);
  assert.ok(head.y <= world.height - 26);
});

test('applyExplosion damages nearby ragdoll and triggers hitstop/shake', () => {
  const world = createPlaygroundWorld(900, 520);
  const rag = world.ragdolls[0];
  const chest = world.points.find((p) => p.id === rag.pointIds.chest)!;
  const affected = applyExplosion(world, chest.x + 15, chest.y + 10, 200, 26);
  assert.ok(affected > 0);
  assert.ok(rag.health < rag.maxHealth);
  assert.ok(world.shake > 0);
  assert.ok(world.hitstop > 0);
});

test('rope, freeze, heal, and clear work deterministically', () => {
  const world = createPlaygroundWorld(900, 520);
  const secondRag = spawnRagdoll(world, 600, 240);
  const crate = spawnProp(world, 'crate', 500, 200);
  const rope = addRopeConnection(world, secondRag.pointIds.handL, crate.pointId);
  assert.ok(rope);
  assert.equal(rope.kind, 'rope');

  const chest = world.points.find((p) => p.id === secondRag.pointIds.chest)!;
  assert.equal(toggleFreezeAt(world, chest.x, chest.y), true);
  assert.equal(chest.frozen, true);

  secondRag.health = 25;
  assert.equal(healRagdollAt(world, chest.x, chest.y), true);
  assert.equal(secondRag.health, secondRag.maxHealth);

  clearPlaygroundWorld(world);
  assert.equal(world.ragdolls.length, 0);
  assert.equal(world.points.length, 0);
});

test('overlapping ragdolls and props separate solidly via collision solver', () => {
  const world = createPlaygroundWorld(900, 520);
  clearPlaygroundWorld(world);
  world.gravityEnabled = false;

  const r1 = spawnRagdoll(world, 300, 260);
  const r2 = spawnRagdoll(world, 305, 260);
  const c1 = spawnProp(world, 'crate', 600, 260);
  const c2 = spawnProp(world, 'crate', 610, 260);

  for (let i = 0; i < 12; i++) {
    stepPlaygroundWorld(world, 0.016);
  }

  const h1 = world.points.find((p) => p.id === r1.pointIds.head)!;
  const h2 = world.points.find((p) => p.id === r2.pointIds.head)!;
  assert.ok(Math.hypot(h2.x - h1.x, h2.y - h1.y) >= h1.radius + h2.radius - 2);

  const p1 = world.points.find((p) => p.id === c1.pointId)!;
  const p2 = world.points.find((p) => p.id === c2.pointId)!;
  assert.ok(Math.hypot(p2.x - p1.x, p2.y - p1.y) >= p1.radius + p2.radius - 2);
});

