import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCulledVoxelMeshData,
  canPlaceBlockAt,
  detonateTnt,
  generateVoxelWorld,
  getSpawnPosition,
  HOTBAR_BLOCKS,
  isPlayerColliding,
  MINECRAFT_BLOCKS,
  placeStructurePreset,
  raycastVoxelGrid,
  voxelKey,
  type BlockId,
} from './minecraftLogic';

test('Minecraft voxel world generates starter terrain, cabin, pond, trees, and safe spawn', () => {
  const world = generateVoxelWorld(42);
  assert.ok(world.size > 2000, 'Expected substantial starter voxel terrain');
  assert.equal(HOTBAR_BLOCKS.length, 9);
  assert.ok(MINECRAFT_BLOCKS.length >= 20, 'Expected expanded block catalog');

  // Confirm starter cabin glowstone, furnishings, water & leaves exist
  let hasGlowstone = false;
  let hasWater = false;
  let hasLeaves = false;
  let hasCrafting = false;
  for (const id of world.values()) {
    if (id === 'glowstone') hasGlowstone = true;
    if (id === 'water') hasWater = true;
    if (id === 'leaves') hasLeaves = true;
    if (id === 'crafting_table') hasCrafting = true;
  }
  assert.ok(hasGlowstone, 'Starter cabin should contain glowstone lanterns');
  assert.ok(hasWater, 'Terrain should include scenic water pond');
  assert.ok(hasLeaves, 'Terrain should include oak trees');
  assert.ok(hasCrafting, 'Starter cabin should contain a crafting table');

  // Spawn position must not be stuck inside solid blocks
  const [sx, sy, sz] = getSpawnPosition(world, 42);
  assert.equal(isPlayerColliding(world, sx, sy, sz), false);
});

test('3D DDA voxel raycaster hits block faces and computes adjacent placement coordinates', () => {
  const world = new Map<string, BlockId>();
  world.set(voxelKey(0, 2, -4), 'stone');

  const hit = raycastVoxelGrid(world, [0.5, 2.5, 0], [0, 0, -1], 8);
  assert.ok(hit !== null);
  assert.deepEqual(hit.block, [0, 2, -4]);
  assert.deepEqual(hit.normal, [0, 0, 1]);
  assert.deepEqual(hit.placePos, [0, 2, -3]);

  // Ray pointing away should miss
  const miss = raycastVoxelGrid(world, [0.5, 2.5, 0], [0, 0, 1], 8);
  assert.equal(miss, null);
});

test('Placement guard prevents trapping player inside their own AABB', () => {
  const world = new Map<string, BlockId>();
  const playerEye: [number, number, number] = [0.5, 3.62, 0.5];
  // Block occupying player feet at (0, 2, 0) must be blocked
  assert.equal(canPlaceBlockAt(world, 0, 2, 0, playerEye), false);
  // Block 2 units away must be allowed
  assert.equal(canPlaceBlockAt(world, 2, 2, 0, playerEye), true);
});

test('Face-culled mesher hides shared interior faces between adjacent solid voxels', () => {
  const single = new Map<string, BlockId>([[voxelKey(0, 0, 0), 'stone']]);
  const singleMesh = buildCulledVoxelMeshData(single);
  const singleStone = singleMesh.get('stone:side');
  assert.ok(singleStone);
  assert.equal(singleStone.indices.length, 36);

  const pair = new Map<string, BlockId>([
    [voxelKey(0, 0, 0), 'stone'],
    [voxelKey(1, 0, 0), 'stone'],
  ]);
  const pairMesh = buildCulledVoxelMeshData(pair);
  const pairStone = pairMesh.get('stone:side');
  assert.ok(pairStone);
  assert.equal(pairStone.indices.length, 60);
});

test('TNT detonation carves crater, preserves bedrock (y=0), and chain-detonates nearby TNT', () => {
  const world = new Map<string, BlockId>();
  for (let x = -3; x <= 6; x++) {
    for (let z = -3; z <= 3; z++) {
      world.set(voxelKey(x, 0, z), 'stone'); // bedrock
      world.set(voxelKey(x, 1, z), 'dirt');
      world.set(voxelKey(x, 2, z), 'grass');
    }
  }
  world.set(voxelKey(0, 2, 0), 'tnt');
  world.set(voxelKey(2, 2, 0), 'tnt'); // chain target

  const res = detonateTnt(world, 0, 2, 0, 2.5);
  assert.ok(res.destroyed.length > 12, 'Expected crater destruction');
  assert.equal(res.chainCount, 2, 'Expected second TNT to chain-detonate');
  assert.equal(world.get(voxelKey(0, 0, 0)), 'stone', 'Bedrock y=0 must survive');
  assert.equal(world.get(voxelKey(0, 2, 0)), undefined);
  assert.equal(world.get(voxelKey(2, 2, 0)), undefined);
});

test('Prefab structure builder spawns trees, towers, and TNT pyramids inside world bounds', () => {
  const world = new Map<string, BlockId>();
  const placedTree = placeStructurePreset(world, 'tree', 0, 4, 0);
  assert.ok(placedTree >= 15);
  assert.equal(world.get(voxelKey(0, 4, 0)), 'wood');

  const placedTower = placeStructurePreset(world, 'tower', 6, 4, 6);
  assert.ok(placedTower >= 30);

  const placedPyramid = placeStructurePreset(world, 'tnt_pyramid', -6, 4, -6);
  assert.ok(placedPyramid >= 14);
  assert.equal(world.get(voxelKey(-6, 6, -6)), 'tnt');
});
