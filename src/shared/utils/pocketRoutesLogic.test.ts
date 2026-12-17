import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KANTO_151,
  ROUTE_MAPS,
  ROUTE_ORDER,
  awardXpToMonster,
  calcBattleDamage,
  calculateCatchChance,
  chooseStarter,
  createInitialPocketState,
  createMonsterInstance,
  getSpecies,
  getTypeMultiplier,
  movePlayerOnRoute,
  rollWildEncounter,
  travelToRoute,
} from './pocketRoutesLogic';

test('KANTO_151 contains all 151 unique Kanto Pokémon (#001 Bulbasaur to #151 Mew)', () => {
  assert.equal(KANTO_151.length, 151);
  assert.equal(KANTO_151[0].dexNumber, 1);
  assert.equal(KANTO_151[0].name, 'Bulbasaur');
  assert.equal(KANTO_151[24].dexNumber, 25);
  assert.equal(KANTO_151[24].name, 'Pikachu');
  assert.equal(KANTO_151[149].dexNumber, 150);
  assert.equal(KANTO_151[149].name, 'Mewtwo');
  assert.equal(KANTO_151[150].dexNumber, 151);
  assert.equal(KANTO_151[150].name, 'Mew');

  const ids = new Set(KANTO_151.map((s) => s.id));
  assert.equal(ids.size, 151);

  // Verify every single one of the 151 Pokémon is reachable via wild encounters across the 8 Kanto routes or evolution
  const reachable = new Set<string>();
  for (const map of Object.values(ROUTE_MAPS)) {
    for (const enc of map.encounters) {
      reachable.add(enc.speciesId);
      // Follow evolution chain
      let sp = getSpecies(enc.speciesId);
      while (sp.evolvesTo) {
        reachable.add(sp.evolvesTo);
        sp = getSpecies(sp.evolvesTo);
      }
    }
  }
  assert.equal(reachable.size, 151, 'All 151 Kanto Pokémon must be obtainable across routes & evolutions');
});

test('starter selection and route transition from Pallet Town to Rota 1 & Viridian', () => {
  let state = createInitialPocketState();
  state = chooseStarter(state, 'charmander');
  assert.equal(state.starterChosen, true);
  assert.equal(state.party.length, 1);
  assert.equal(state.party[0].speciesId, 'charmander');

  for (let i = 0; i < 5; i++) {
    state = movePlayerOnRoute(state, 0, -1, () => 0.99);
  }
  assert.equal(state.mapId, 'rota_1_viridian');
  assert.equal(state.playerY, 8);
});

test('tall grass triggers wild encounter and fast travel works across all 8 Kanto routes', () => {
  let state = chooseStarter(createInitialPocketState(), 'squirtle');
  state = { ...state, mapId: 'rota_1_viridian', playerX: 2, playerY: 7 };
  const next = movePlayerOnRoute(state, 0, -1, () => 0.05);
  assert.ok(next.battle);
  assert.equal(next.battle.kind, 'wild');

  const travelled = travelToRoute({ ...state, battle: null }, 'victory_cerulean_cave');
  assert.equal(travelled.mapId, 'victory_cerulean_cave');
  assert.ok(rollWildEncounter('victory_cerulean_cave', () => 0.98));
  assert.equal(ROUTE_ORDER.length, 8);
});

test('dual-type effectiveness, Ultra Ball catch bonus, and evolution on level-up work properly', () => {
  // Water vs Rock/Ground (Onix) = 4x
  assert.equal(getTypeMultiplier('Água', 'Pedra', 'Terra'), 4);
  // Electric vs Water/Flying (Gyarados) = 4x
  assert.equal(getTypeMultiplier('Elétrico', 'Água', 'Voador'), 4);

  const charmander = createMonsterInstance('charmander', 15, 'evo_test');
  const bulbasaur = createMonsterInstance('bulbasaur', 10, 'def');
  const ember = getSpecies('charmander').moves[0];
  const hit = calcBattleDamage(charmander, bulbasaur, ember, 1);
  assert.equal(hit.multiplier, 2);
  assert.ok(hit.damage >= 18);

  const pokeChance = calculateCatchChance(bulbasaur, 'pokeball');
  const ultraChance = calculateCatchChance({ ...bulbasaur, hp: 4 }, 'ultraball');
  assert.ok(ultraChance > pokeChance);

  // Level Charmander from 15 -> 16 triggers evolution into Charmeleon
  const xpRes = awardXpToMonster(charmander, 500);
  assert.equal(xpRes.leveledUp, true);
  assert.equal(xpRes.evolvedFrom, 'Charmander');
  assert.equal(xpRes.evolvedTo, 'Charmeleon');
  assert.equal(xpRes.updated.speciesId, 'charmeleon');
});

test('getEffectiveRouteGrid procedurally varies tall grass while preserving roads, walls, portals, and trainers', async () => {
  const { getEffectiveRouteGrid } = await import('./pocketRoutesLogic');
  const base = ROUTE_MAPS.rota_1_viridian.grid;
  const variedA = getEffectiveRouteGrid('rota_1_viridian', 101);
  const variedB = getEffectiveRouteGrid('rota_1_viridian', 202);

  assert.equal(variedA.length, base.length);
  for (let y = 0; y < base.length; y++) {
    assert.equal(variedA[y].length, base[y].length);
    for (let x = 0; x < base[y].length; x++) {
      const orig = base[y][x];
      if (orig === '#' || orig === '.' || orig === 'P' || orig === 'H' || orig === '~') {
        assert.equal(variedA[y][x], orig, `Protected tile ${orig} at (${x},${y}) must remain intact`);
      }
    }
  }
  assert.notEqual(variedA.join('|'), variedB.join('|'), 'Different route seeds should produce distinct tall-grass layouts');
});
