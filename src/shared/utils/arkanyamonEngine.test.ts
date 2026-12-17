import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ARK_ESSENCES,
  ARK_ESSENCE_COMBINATIONS,
  ARK_ESSENCE_MAP,
  ARK_FRANCHISES,
  ARK_MAX_ESSENCES,
  ARK_SUPPORT_IDS,
  OFFICIAL_ARK_SPECIALISTS,
  migrateLegacyEssenceId,
  officialSpecialistToArkCard,
  suggestEssencesForCards,
} from '../../core/data/arkanyamonCatalog';
import {
  canPayCost,
  countActiveEssences,
  createBattleState,
  drawBattleItems,
  drawDeck3,
  executeAttack,
  executeSupport,
  instantiateBattleCard,
  passTurn,
  spendEssences,
  swapActiveCardInTurn,
  useAbility,
  type BattleItem,
  type BattlePlayerProfile,
} from './arkanyamonEngine';

function makeRng(seedStart = 42): () => number {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function makeProfiles(): [BattlePlayerProfile, BattlePlayerProfile] {
  return [
    {
      accountId: 'p1',
      nome: 'Alice',
      corTema: '#3a0842',
      cartasDeck: ['ark_off_bagi', 'ark_off_choke', 'ark_off_celinett'],
      essenciasDeck: ['artifize', 'silicia', 'fervor', 'vetor', 'distincao', 'transicao'],
    },
    {
      accountId: 'p2',
      nome: 'Bruno',
      corTema: '#0d314d',
      cartasDeck: ['ark_off_luiz', 'ark_off_meiaum', 'ark_off_yas'],
      essenciasDeck: ['fervor', 'vetor', 'distincao', 'transicao', 'artifize', 'silicia'],
    },
  ];
}

test('official Arkanyamon catalog has 6 essences, 3 pairs, 8 franchise folders, 8 supports, and 182 unique canonical cards', () => {
  assert.equal(ARK_ESSENCES.length, 6);
  assert.equal(ARK_ESSENCE_COMBINATIONS.length, 3);
  assert.equal(ARK_FRANCHISES.length, 8);
  assert.equal(ARK_SUPPORT_IDS.length, 8);
  assert.equal(OFFICIAL_ARK_SPECIALISTS.length, 182);

  // Verify legacy essence ID migration
  assert.equal(migrateLegacyEssenceId('horus'), 'fervor');
  assert.equal(migrateLegacyEssenceId('denix'), 'artifize');
  assert.equal(migrateLegacyEssenceId('amora'), 'silicia');
  assert.equal(migrateLegacyEssenceId('tucupi'), 'transicao');

  // Verify franchise card counts
  const byFranchise: Record<string, number> = {};
  const codes = new Set<string>();
  for (const spec of OFFICIAL_ARK_SPECIALISTS) {
    assert.equal(codes.has(spec.codigo), false, `Duplicate code ${spec.codigo}`);
    codes.add(spec.codigo);
    const fr = spec.franchise || 'arkanis';
    byFranchise[fr] = (byFranchise[fr] || 0) + 1;
    assert.ok(spec.hp >= 40 && spec.hp <= 400);
    assert.ok(spec.atk1 >= 10 && spec.atk1 <= 300);
    assert.ok(spec.custo1.length > 0);
    assert.ok(spec.img.length > 0, `Missing image for ${spec.codigo}`);
    for (const c of [...spec.custo1, ...spec.custo2]) {
      assert.ok(ARK_ESSENCE_MAP[c.tipo], `Unknown essence ${c.tipo}`);
      assert.ok(c.qtd > 0);
    }
    const card = officialSpecialistToArkCard(spec, '2026-01-01T00:00:00Z');
    assert.equal(card.hp, spec.hp);
    assert.equal(card.atk1, spec.atk1);
    assert.equal(card.franchise, spec.franchise);
  }
  assert.equal(byFranchise.arkanis, 27);
  assert.equal(byFranchise.pokemon, 44);
  assert.equal(byFranchise.fnaf, 35);
  assert.equal(byFranchise.steven_universo, 20);
  assert.equal(byFranchise.my_little_pony, 20);
  assert.equal(byFranchise.ordem_paranormal, 20);
  assert.equal(byFranchise.miraculous, 16);
});

test('essence counting, payment checks, spending, and deck suggestion work accurately', () => {
  const items: BattleItem[] = [
    { idItem: 1, categoria: 'essencia', tipo: 'fervor', zona: 'ativa' },
    { idItem: 2, categoria: 'essencia', tipo: 'fervor', zona: 'ativa' },
    { idItem: 3, categoria: 'essencia', tipo: 'fervor', zona: 'mao' }, // hand must NOT count
    { idItem: 4, categoria: 'essencia', tipo: 'vetor', zona: 'ativa' },
    { idItem: 5, categoria: 'suporte', tipo: 'leo', zona: 'mao' },
  ];

  assert.deepEqual(countActiveEssences(items), { fervor: 2, vetor: 1 });
  assert.equal(canPayCost(items, [{ tipo: 'fervor', qtd: 2 }]), true);
  assert.equal(canPayCost(items, [{ tipo: 'fervor', qtd: 3 }]), false);
  assert.equal(canPayCost(items, []), false);

  const remaining = spendEssences(items, [
    { tipo: 'fervor', qtd: 1 },
    { tipo: 'vetor', qtd: 1 },
  ]);
  assert.equal(remaining.length, 3);
  assert.deepEqual(countActiveEssences(remaining), { fervor: 1 });

  const bagi = officialSpecialistToArkCard(OFFICIAL_ARK_SPECIALISTS[0]);
  const suggested = suggestEssencesForCards([bagi]);
  assert.equal(suggested[0], 'fervor');
  assert.ok(suggested.length <= ARK_MAX_ESSENCES);
});

test('drawDeck3 and weighted drawBattleItems enforce bounds deterministically', () => {
  const pool = OFFICIAL_ARK_SPECIALISTS.slice(0, 6).map((s) => officialSpecialistToArkCard(s));
  const drawn = drawDeck3(pool, makeRng(123));
  assert.equal(drawn.filter(Boolean).length, 3);
  assert.equal(new Set(drawn.map((c) => c?.id)).size, 3);

  const small = drawDeck3(pool.slice(0, 1), makeRng(1));
  assert.equal(small[0]?.id, pool[0].id);
  assert.equal(small[1], null);
  assert.equal(small[2], null);

  let seq = 1;
  const hand = drawBattleItems(
    ARK_ESSENCES.map((e) => e.id),
    60,
    () => seq++,
    makeRng(99)
  );
  assert.equal(hand.length, 60);
  const allowedEss = new Set(ARK_ESSENCES.slice(0, ARK_MAX_ESSENCES).map((e) => e.id));
  for (const it of hand) {
    assert.equal(it.zona, 'mao');
    if (it.categoria === 'essencia') {
      assert.equal(allowedEss.has(it.tipo as typeof ARK_ESSENCES[number]['id']), true);
    }
  }
});

test('battle engine enforces pure base stats (no level scaling), turn swaps, shields, attacks, and victory', () => {
  const [p1, p2] = makeProfiles();
  const state = createBattleState(p1, p2);
  const bagi = officialSpecialistToArkCard(
    OFFICIAL_ARK_SPECIALISTS.find((s) => s.codigo === 'bagi')!
  );
  const celinett = officialSpecialistToArkCard(
    OFFICIAL_ARK_SPECIALISTS.find((s) => s.codigo === 'celinett')!
  );
  const luiz = officialSpecialistToArkCard(
    OFFICIAL_ARK_SPECIALISTS.find((s) => s.codigo === 'luiz')!
  );

  // Pure base stats — zero multiplier
  const instBagi = instantiateBattleCard(bagi);
  assert.equal(instBagi.hp, 200);
  assert.equal(instBagi.atk1, 130);
  assert.equal(instBagi.atk2, 45);

  state[1].deckSorteado = true;
  state[1].banco = [instBagi, instantiateBattleCard(celinett), null];
  state[2].deckSorteado = true;
  state[2].banco = [instantiateBattleCard(luiz), null, null];

  // Both can place initial active card freely (even P2 during P1's turn when P2 has no active)
  assert.equal(swapActiveCardInTurn(state, 1, 0).ok, true);
  assert.equal(swapActiveCardInTurn(state, 2, 0).ok, true);

  // Out-of-turn voluntary swap blocked
  state[2].banco[1] = instantiateBattleCard(celinett);
  const badSwap = swapActiveCardInTurn(state, 2, 1);
  assert.equal(badSwap.ok, false);
  state[2].banco[1] = null;

  // Give P2 a shield of 20 and P1 two fervor active for FERVOR (45 dmg)
  state[2].ativa!.escudo = 20;
  state[1].itens = [
    { idItem: 1, categoria: 'essencia', tipo: 'fervor', zona: 'ativa' },
    { idItem: 2, categoria: 'essencia', tipo: 'fervor', zona: 'ativa' },
  ];

  const atkRes = executeAttack(state, 1, 2);
  assert.equal(atkRes.ok, true);
  if (atkRes.ok) {
    assert.equal(atkRes.absorvido, 20);
    assert.equal(atkRes.dano, 25); // 45 - 20 shield
    assert.equal(atkRes.abate, false);
  }
  assert.equal(state[2].ativa?.hp, 110); // 135 - 25
  assert.equal(state[2].ativa?.escudo, 0);
  // Bagi is ofensiva -> +1 charge on attack
  assert.equal(state[1].ativa?.cargaHab, 1);
  // Turn passed to P2, Luiz gets +1 turn charge
  assert.equal(state.turno, 2);
  assert.equal(state[2].ativa?.cargaHab, 1);

  // Pass back to P1 (round 2) and finish Luiz with Obstinada Original (130 dmg) -> victory!
  const pass = passTurn(state);
  assert.equal(pass.ok, true);
  assert.equal(state.rodada, 2);
  assert.equal(state[1].ativa?.cargaHab, 2);

  state[1].itens = [
    { idItem: 10, categoria: 'essencia', tipo: 'artifize', zona: 'ativa' },
    { idItem: 11, categoria: 'essencia', tipo: 'silicia', zona: 'ativa' },
    { idItem: 12, categoria: 'essencia', tipo: 'fervor', zona: 'ativa' },
    { idItem: 13, categoria: 'essencia', tipo: 'fervor', zona: 'ativa' },
    { idItem: 14, categoria: 'essencia', tipo: 'fervor', zona: 'ativa' },
    { idItem: 15, categoria: 'essencia', tipo: 'fervor', zona: 'ativa' },
  ];
  const fin = executeAttack(state, 1, 1);
  assert.equal(fin.ok, true);
  if (fin.ok) {
    assert.equal(fin.abate, true);
    assert.equal(fin.vencedor, 1);
  }
  assert.equal(state.vencedor, 1);
});

test('passive ability auto-triggers on turn charge and active ability requires full charge', () => {
  const [p1, p2] = makeProfiles();
  const state = createBattleState(p1, p2);
  const choke = officialSpecialistToArkCard(
    OFFICIAL_ARK_SPECIALISTS.find((s) => s.codigo === 'choke')!
  );
  const luiz = officialSpecialistToArkCard(
    OFFICIAL_ARK_SPECIALISTS.find((s) => s.codigo === 'luiz')!
  );

  // Choke: passiva, cura 25, cargaMax 3
  state[1].ativa = instantiateBattleCard(choke);
  state[1].ativa.cargaHab = 2;
  // Luiz: ativa, cura 30, cargaMax 2
  state[2].ativa = instantiateBattleCard(luiz);
  state[2].ativa.cargaHab = 1;

  let seq = 1;
  // Pass P1 -> P2 (Luiz charges to 2/2)
  passTurn(state, () => seq++);
  assert.equal(state[2].ativa.cargaHab, 2);
  const useLuiz = useAbility(state, 2, () => seq++);
  assert.equal(useLuiz.ok, true);
  assert.equal(state[2].ativa.hp, 165); // 135 + 30
  assert.equal(state[2].ativa.cargaHab, 0);

  // Pass P2 -> P1 (Choke reaches 3/3 and auto-triggers Chá Revigorante +25 HP!)
  const pBack = passTurn(state, () => seq++);
  assert.equal(pBack.ok, true);
  if (pBack.ok) {
    assert.ok(pBack.passiva);
    assert.equal(pBack.passiva?.nomeHab, 'Chá Revigorante');
  }
  assert.equal(state[1].ativa.hp, 175); // 150 + 25
  assert.equal(state[1].ativa.cargaHab, 0);
});

test('all 8 official supports apply exact rules including Leo mercy threshold and Clara KO', () => {
  const [p1, p2] = makeProfiles();
  const bagi = officialSpecialistToArkCard(
    OFFICIAL_ARK_SPECIALISTS.find((s) => s.codigo === 'bagi')!
  );
  const beatriz = officialSpecialistToArkCard(
    OFFICIAL_ARK_SPECIALISTS.find((s) => s.codigo === 'beatriz')!
  );

  let seq = 100;
  const nextId = () => seq++;
  const rng = makeRng(7);

  const setup = () => {
    const s = createBattleState(p1, p2);
    s[1].deckSorteado = true;
    s[2].deckSorteado = true;
    s[1].ativa = instantiateBattleCard(beatriz); // hp 130, atk1 40, atk2 65
    s[2].ativa = instantiateBattleCard(bagi); // hp 200, atk1 130, atk2 45
    return s;
  };

  // Leonardo mercy threshold (HP <= 30)
  const sLeoLow = setup();
  sLeoLow[2].ativa!.hp = 30;
  sLeoLow[1].itens = [{ idItem: 1, categoria: 'suporte', tipo: 'leo', zona: 'mao' }];
  const rLeoLow = executeSupport(sLeoLow, 1, 1, nextId, rng);
  assert.equal(rLeoLow.ok, true);
  if (rLeoLow.ok) assert.ok(rLeoLow.mensagem.includes('INDIGNO DE MORTE'));
  assert.equal(sLeoLow[2].ativa!.hp, 30);

  // Leonardo normal steal (HP > 30)
  const sLeo = setup();
  sLeo[1].itens = [{ idItem: 1, categoria: 'suporte', tipo: 'leo', zona: 'mao' }];
  executeSupport(sLeo, 1, 1, nextId, rng);
  assert.equal(sLeo[1].ativa!.hp, 160);
  assert.equal(sLeo[2].ativa!.hp, 170);

  // MEDO: +40 HP & discards up to 4 hand items (keeps active essences)
  const sMedo = setup();
  sMedo[1].itens = [
    { idItem: 1, categoria: 'suporte', tipo: 'MEDO', zona: 'mao' },
    { idItem: 2, categoria: 'essencia', tipo: 'artifize', zona: 'mao' },
    { idItem: 3, categoria: 'essencia', tipo: 'artifize', zona: 'mao' },
    { idItem: 4, categoria: 'essencia', tipo: 'artifize', zona: 'ativa' },
  ];
  executeSupport(sMedo, 1, 1, nextId, rng);
  assert.equal(sMedo[1].ativa!.hp, 170);
  assert.equal(sMedo[1].itens.length, 1);
  assert.equal(sMedo[1].itens[0].zona, 'ativa');

  // Ruth: +4 items (works even without active specialist)
  const sRuth = setup();
  sRuth[1].ativa = null;
  sRuth[1].itens = [{ idItem: 1, categoria: 'suporte', tipo: 'ruth', zona: 'mao' }];
  executeSupport(sRuth, 1, 1, nextId, rng);
  assert.equal(sRuth[1].itens.length, 4);

  // Hugo: copies opponent ATK1 & ATK2
  const sHugo = setup();
  sHugo[1].itens = [{ idItem: 1, categoria: 'suporte', tipo: 'hugo', zona: 'mao' }];
  executeSupport(sHugo, 1, 1, nextId, rng);
  assert.equal(sHugo[1].ativa!.atk1, 130);
  assert.equal(sHugo[1].ativa!.atk2, 45);

  // Monah: +30% of opponent HP (floor(200 * 0.3) = 60)
  const sMonah = setup();
  sMonah[1].itens = [{ idItem: 1, categoria: 'suporte', tipo: 'monah', zona: 'mao' }];
  executeSupport(sMonah, 1, 1, nextId, rng);
  assert.equal(sMonah[1].ativa!.hp, 190);

  // Hannya: +30 ATK1 & ATK2
  const sHannya = setup();
  sHannya[1].itens = [{ idItem: 1, categoria: 'suporte', tipo: 'hannya', zona: 'mao' }];
  executeSupport(sHannya, 1, 1, nextId, rng);
  assert.equal(sHannya[1].ativa!.atk1, 70);
  assert.equal(sHannya[1].ativa!.atk2, 95);

  // Araldo: halves enemy HP (min 1) and ATKs
  const sAraldo = setup();
  sAraldo[1].itens = [{ idItem: 1, categoria: 'suporte', tipo: 'araldo', zona: 'mao' }];
  executeSupport(sAraldo, 1, 1, nextId, rng);
  assert.equal(sAraldo[2].ativa!.hp, 100);
  assert.equal(sAraldo[2].ativa!.atk1, 65);
  assert.equal(sAraldo[2].ativa!.atk2, 22);

  // Clara: direct damage ATK1 + ATK2 (40 + 65 = 105) -> KO & victory!
  const sClara = setup();
  sClara[2].ativa!.hp = 100;
  sClara[1].itens = [{ idItem: 1, categoria: 'suporte', tipo: 'clara', zona: 'mao' }];
  const rClara = executeSupport(sClara, 1, 1, nextId, rng);
  assert.equal(rClara.ok, true);
  if (rClara.ok) {
    assert.equal(rClara.abate, true);
    assert.equal(rClara.vencedor, 1);
  }
  assert.equal(sClara.vencedor, 1);
});
