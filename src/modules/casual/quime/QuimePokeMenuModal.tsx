import { useMemo, useState } from 'react';
import { ArrowLeftRight, BookOpen, Coins, Compass, Flame, HardDrive, Heart, Pizza, ShoppingBag, Sparkles, X, Zap } from 'lucide-react';
import { KANTO_151, TYPE_COLORS } from '../../../core/data/kanto151';
import type { QuimeEconomyState, QuimePocketSave } from '../../../core/types/vault';
import { createPocketMonster, usePocketItemOnMonster, type PocketBagItemId } from '../../../shared/utils/pokeredEngine';
import {
  applyPizzaSnackToMonster,
  FOSSIL_EXCHANGE_SPECIES,
  QUIME_MART_EXTENDED_ITEMS,
  type QuimeMartExtendedItem,
} from '../../../shared/utils/quimeEconomy';
import { KantoSpriteRenderer } from '../modes/games/KantoSpriteRenderer';

interface QuimePokeMenuModalProps {
  initialTab?: 'party' | 'box' | 'pokedex' | 'shop';
  pocket: QuimePocketSave;
  economy?: QuimeEconomyState;
  onUpdatePocket: (next: QuimePocketSave) => void;
  onUpdateEconomy?: (updater: (eco: QuimeEconomyState) => QuimeEconomyState) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

const SPECIES_MAP = new Map(KANTO_151.map((s) => [s.id, s]));

const GYM_BADGE_SLOTS = [
  { name: 'Insígnia Broto', label: 'Broto', color: '#4ADE80' },
  { name: 'Insígnia Maré', label: 'Maré', color: '#38BDF8' },
  { name: 'Insígnia Brasa', label: 'Brasa', color: '#FB923C' },
  { name: 'Insígnia Faísca', label: 'Faísca', color: '#FACC15' },
  { name: 'Insígnia Véu', label: 'Véu', color: '#C084FC' },
  { name: 'Insígnia Coroa', label: 'Coroa', color: '#F472B6' },
] as const;

const MART_BADGE_REQUIREMENTS: Record<string, number> = {
  superball: 1,
  super_potion: 1,
  ultraball: 2,
  revive: 2,
  hyper_potion: 3,
  stone_fire: 3,
  stone_water: 3,
  stone_thunder: 3,
  stone_leaf: 3,
  tm_flamethrower: 4,
  tm_surf: 4,
  tm_psychic: 4,
  masterball: 5,
};

export function QuimePokeMenuModal({
  initialTab = 'party',
  pocket,
  economy,
  onUpdatePocket,
  onUpdateEconomy,
  onNotify,
  onClose,
}: QuimePokeMenuModalProps) {
  const [tab, setTab] = useState<'party' | 'box' | 'pokedex' | 'shop'>(initialTab);
  const [shopCategory, setShopCategory] = useState<QuimeMartExtendedItem['category'] | 'exchange'>('pokeballs');
  const [dexFilter, setDexFilter] = useState<'all' | 'caught'>('all');

  const seenSet = useMemo(() => new Set(pocket.seenIds), [pocket.seenIds]);
  const caughtSet = useMemo(() => new Set(pocket.caughtIds), [pocket.caughtIds]);

  const filteredDex = useMemo(() => {
    if (dexFilter === 'caught') return KANTO_151.filter((s) => caughtSet.has(s.id));
    return KANTO_151;
  }, [dexFilter, caughtSet]);

  const handleMoveToBox = (idx: number) => {
    if (pocket.party.length <= 1) {
      onNotify('Você precisa manter pelo menos 1 Pokémon na equipe!');
      return;
    }
    const target = pocket.party[idx];
    if (!target) return;
    onUpdatePocket({
      ...pocket,
      party: pocket.party.filter((_, i) => i !== idx),
      storage: [...pocket.storage, target],
    });
  };

  const handleMoveToParty = (idx: number) => {
    if (pocket.party.length >= 6) {
      onNotify('Equipe cheia (máximo 6)! Envie alguém para a Box primeiro.');
      return;
    }
    const target = pocket.storage[idx];
    if (!target) return;
    onUpdatePocket({
      ...pocket,
      party: [...pocket.party, target],
      storage: pocket.storage.filter((_, i) => i !== idx),
    });
  };

  const handleUsePotionOutBattle = (partyIdx: number, itemId: PocketBagItemId) => {
    if (pocket.inventory[itemId] <= 0) return;
    const mon = pocket.party[partyIdx];
    if (!mon) return;
    const res = usePocketItemOnMonster(mon, itemId);
    if (!res.applied) {
      onNotify(res.message);
      return;
    }
    const nextParty = [...pocket.party];
    nextParty[partyIdx] = res.monster;
    onUpdatePocket({
      ...pocket,
      party: nextParty,
      inventory: {
        ...pocket.inventory,
        [itemId]: pocket.inventory[itemId] - 1,
      },
    });
    onNotify(res.message);
  };

  const handleUsePizzaSnack = (partyIdx: number) => {
    if (!economy || economy.resources.pizzaSnacks <= 0 || !onUpdateEconomy) return;
    const mon = pocket.party[partyIdx];
    if (!mon) return;
    const res = applyPizzaSnackToMonster(mon);
    if (!res.applied) {
      onNotify(res.message);
      return;
    }
    const nextParty = [...pocket.party];
    nextParty[partyIdx] = res.monster;
    onUpdatePocket({ ...pocket, party: nextParty });
    onUpdateEconomy((eco) => ({
      ...eco,
      resources: { ...eco.resources, pizzaSnacks: Math.max(0, eco.resources.pizzaSnacks - 1) },
    }));
    onNotify(res.message);
  };

  const handleUseExtraBoost = (partyIdx: number, extraKey: string, label: string) => {
    if (!economy || !onUpdateEconomy || (economy.extraItems[extraKey] ?? 0) <= 0) return;
    const mon = pocket.party[partyIdx];
    if (!mon) return;
    const nextParty = [...pocket.party];
    if (extraKey.startsWith('stone_')) {
      nextParty[partyIdx] = {
        ...mon,
        level: Math.min(100, mon.level + 2),
        maxHp: mon.maxHp + 8,
        hp: mon.hp + 8,
        atk: mon.atk + 3,
        def: mon.def + 3,
        spd: mon.spd + 2,
      };
    } else if (extraKey === 'tm_flamethrower') {
      nextParty[partyIdx] = { ...mon, atk: mon.atk + 3 };
    } else if (extraKey === 'tm_surf') {
      nextParty[partyIdx] = { ...mon, spd: mon.spd + 3 };
    } else if (extraKey === 'tm_psychic') {
      nextParty[partyIdx] = { ...mon, def: mon.def + 3, maxHp: mon.maxHp + 6, hp: mon.hp + 6 };
    } else if (extraKey === 'tm_thunderbolt') {
      nextParty[partyIdx] = { ...mon, atk: mon.atk + 4, spd: mon.spd + 4 };
    }
    onUpdatePocket({ ...pocket, party: nextParty });
    onUpdateEconomy((eco) => ({
      ...eco,
      extraItems: {
        ...eco.extraItems,
        [extraKey]: Math.max(0, (eco.extraItems[extraKey] ?? 0) - 1),
      },
    }));
    onNotify(`${mon.nickname} recebeu ${label}!`);
  };

  const handleBuyExtendedItem = (item: QuimeMartExtendedItem) => {
    const coins = pocket.inventory.coins;
    if (coins < item.priceQ) {
      onNotify(`Q$ insuficientes! Precisa de ${item.priceQ} Q$.`);
      return;
    }
    if (item.upgradeKey === 'turboSneakers' && economy?.upgrades.turboSneakers) {
      onNotify('Você já possui o Tênis Turbo!');
      return;
    }
    if (item.upgradeKey === 'treasureDetector' && economy?.upgrades.treasureDetector) {
      onNotify('Você já possui o Detector de Tesouros!');
      return;
    }

    if (item.pocketKey) {
      onUpdatePocket({
        ...pocket,
        inventory: {
          ...pocket.inventory,
          coins: coins - item.priceQ,
          [item.pocketKey]: pocket.inventory[item.pocketKey] + 1,
        },
      });
    } else if (onUpdateEconomy) {
      onUpdateEconomy((eco) => {
        if (item.upgradeKey === 'turboSneakers') {
          return { ...eco, coins: coins - item.priceQ, upgrades: { ...eco.upgrades, turboSneakers: true } };
        }
        if (item.upgradeKey === 'treasureDetector') {
          return { ...eco, coins: coins - item.priceQ, upgrades: { ...eco.upgrades, treasureDetector: true } };
        }
        if (item.upgradeKey === 'repelSteps') {
          return { ...eco, coins: coins - item.priceQ, upgrades: { ...eco.upgrades, repelSteps: eco.upgrades.repelSteps + 40 } };
        }
        if (item.extraKey) {
          return {
            ...eco,
            coins: coins - item.priceQ,
            extraItems: {
              ...eco.extraItems,
              [item.extraKey]: (eco.extraItems[item.extraKey] ?? 0) + 1,
            },
          };
        }
        return { ...eco, coins: coins - item.priceQ };
      });
    }
    onNotify(`Comprou 1x ${item.name}!`);
  };

  const handleExchangeFossil = (speciesId: (typeof FOSSIL_EXCHANGE_SPECIES)[number]) => {
    if (!economy || !onUpdateEconomy || economy.resources.fossils <= 0) {
      onNotify('Você precisa de 1 Fóssil (dropado em Jurassir: Projeto Verão)!');
      return;
    }
    const sp = SPECIES_MAP.get(speciesId) ?? KANTO_151[0];
    const mon = createPocketMonster(sp.id, 18);
    const inParty = pocket.party.length < 6;
    onUpdatePocket({
      ...pocket,
      party: inParty ? [...pocket.party, mon] : pocket.party,
      storage: inParty ? pocket.storage : [...pocket.storage, mon],
      seenIds: Array.from(new Set([...pocket.seenIds, sp.id])),
      caughtIds: Array.from(new Set([...pocket.caughtIds, sp.id])),
    });
    onUpdateEconomy((eco) => ({
      ...eco,
      resources: { ...eco.resources, fossils: Math.max(0, eco.resources.fossils - 1) },
    }));
    onNotify(`Fóssil restaurado! ${sp.name} entrou para ${inParty ? 'sua equipe' : 'a Box'}!`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)]">
          <div className="flex items-center gap-3 text-sm font-bold text-[var(--cg-ink)]">
            <span>Poké Sabor · Kanto ({pocket.caughtIds.length}/151)</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-mono">
              <Coins className="w-3.5 h-3.5" />
              {pocket.inventory.coins}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu Poké Sabor"
            className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-x-auto">
          {(
            [
              { id: 'party', label: `Equipe (${pocket.party.length}/6)`, icon: Sparkles },
              { id: 'box', label: `PC Box (${pocket.storage.length})`, icon: HardDrive },
              { id: 'pokedex', label: `Pokédex (${pocket.caughtIds.length}/151)`, icon: BookOpen },
              { id: 'shop', label: 'Loja Poké Mart', icon: ShoppingBag },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-[#EC4899] text-white'
                    : 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'party' && (
            <div className="space-y-3">
              {/* Modo de Seguidor */}
              <div className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-[var(--cg-ink)]">
                    Seguidores no Mapa
                  </div>
                  <div className="text-[10px] text-[var(--cg-ink-muted)]">
                    {pocket.followerUid === 'ALL'
                      ? `Todos os ${pocket.party.filter((m) => m.hp > 0).length} Pokémon vivos da Equipe estão te seguindo em fila!`
                      : 'Apenas 1 Pokémon selecionado segue atrás de você.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePocket({
                      ...pocket,
                      followerUid:
                        pocket.followerUid === 'ALL'
                          ? (pocket.party[0]?.uid ?? null)
                          : 'ALL',
                    })
                  }
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                    pocket.followerUid === 'ALL'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50 hover:bg-emerald-500/30'
                      : 'bg-sky-500/15 text-sky-300 border-sky-400/40 hover:bg-sky-500/25'
                  }`}
                >
                  {pocket.followerUid === 'ALL' ? '✓ Seguindo: Todos (6)' : 'Seguir: Todos (6)'}
                </button>
              </div>

              {/* Porta-Insígnias */}
              <div className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--cg-ink)]">
                  Porta-Insígnias ({pocket.badges}/6)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {GYM_BADGE_SLOTS.map((b) => {
                    const earned = pocket.badgeNames.includes(b.name);
                    return (
                      <span
                        key={b.name}
                        title={earned ? `${b.name} (Conquistada)` : `${b.name} (Bloqueada)`}
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold border transition"
                        style={{
                          borderColor: earned ? b.color : 'rgba(148,163,184,0.25)',
                          backgroundColor: earned ? `${b.color}26` : 'transparent',
                          color: earned ? b.color : '#64748B',
                        }}
                      >
                        {earned ? `★ ${b.label}` : b.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {pocket.party.length === 0 ? (
                <div className="col-span-full text-xs text-[var(--cg-ink-muted)] text-center py-8">
                  Nenhum Pokémon na equipe ainda. Entre no gramado para escolher seu inicial!
                </div>
              ) : (
                pocket.party.map((mon, idx) => {
                  const sp = SPECIES_MAP.get(mon.speciesId) || KANTO_151[0];
                  const isFollower =
                    pocket.followerUid === mon.uid ||
                    (pocket.followerUid === undefined && idx === 0 && mon.hp > 0);
                  return (
                    <div
                      key={mon.uid}
                      className={`p-3 rounded-xl border flex items-center gap-3 ${
                        isFollower
                          ? 'border-pink-400/60 bg-pink-500/10'
                          : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)]'
                      }`}
                    >
                      <KantoSpriteRenderer species={sp} size={56} shiny={mon.isShiny} />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[var(--cg-ink)] truncate">
                            {mon.nickname}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onUpdatePocket({
                                  ...pocket,
                                  followerUid: isFollower ? null : mon.uid,
                                });
                                onNotify(
                                  isFollower
                                    ? `${mon.nickname} voltou para a Poké Bola.`
                                    : `${mon.nickname} agora anda atrás de você em Quimê!`
                                );
                              }}
                              title={isFollower ? 'Companheiro ativo (clique para recolher)' : 'Escolher como companheiro em Quimê'}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                                isFollower
                                  ? 'bg-pink-500/25 border-pink-400 text-pink-200'
                                  : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-pink-300'
                              }`}
                            >
                              <Heart className={`w-3 h-3 ${isFollower ? 'fill-pink-400 text-pink-400' : ''}`} />
                              <span>{isFollower ? 'Companheiro' : 'Seguir'}</span>
                            </button>
                            <span className="text-[11px] font-mono text-amber-300">Nv.{mon.level}</span>
                          </div>
                        </div>
                        <div className="text-[10px] font-mono text-[var(--cg-ink-muted)]">
                          HP {mon.hp}/{mon.maxHp} · ATK {mon.atk} · DEF {mon.def} · SPD {mon.spd}
                        </div>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {pocket.inventory.potion > 0 && mon.hp < mon.maxHp && mon.hp > 0 && (
                            <button
                              type="button"
                              onClick={() => handleUsePotionOutBattle(idx, 'potion')}
                              className="px-2 py-0.5 rounded bg-emerald-600/30 border border-emerald-500/40 text-[10px] text-emerald-200 cursor-pointer"
                            >
                              Poção ({pocket.inventory.potion})
                            </button>
                          )}
                          {pocket.inventory.revive > 0 && mon.hp <= 0 && (
                            <button
                              type="button"
                              onClick={() => handleUsePotionOutBattle(idx, 'revive')}
                              className="px-2 py-0.5 rounded bg-amber-600/30 border border-amber-500/40 text-[10px] text-amber-200 cursor-pointer"
                            >
                              Reviver ({pocket.inventory.revive})
                            </button>
                          )}
                          {economy && economy.resources.pizzaSnacks > 0 && mon.hp > 0 && (
                            <button
                              type="button"
                              onClick={() => handleUsePizzaSnack(idx)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-600/30 border border-orange-500/40 text-[10px] text-orange-200 cursor-pointer"
                            >
                              <Pizza className="w-2.5 h-2.5" />
                              <span>Pizza ({economy.resources.pizzaSnacks})</span>
                            </button>
                          )}
                          {economy &&
                            (['stone_fire', 'stone_water', 'stone_thunder', 'stone_leaf', 'tm_flamethrower', 'tm_surf', 'tm_psychic', 'tm_thunderbolt'] as const).map(
                              (extraKey) => {
                                const qty = economy.extraItems[extraKey] ?? 0;
                                if (qty <= 0) return null;
                                const shortLabel = extraKey.startsWith('stone_')
                                  ? `Pedra (${qty})`
                                  : `TM (${qty})`;
                                return (
                                  <button
                                    key={extraKey}
                                    type="button"
                                    onClick={() => handleUseExtraBoost(idx, extraKey, shortLabel)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-600/30 border border-violet-500/40 text-[10px] text-violet-200 cursor-pointer"
                                  >
                                    <Zap className="w-2.5 h-2.5" />
                                    <span>{shortLabel}</span>
                                  </button>
                                );
                              }
                            )}
                          <button
                            type="button"
                            onClick={() => handleMoveToBox(idx)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--cg-border)] text-[10px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                            <span>Box</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              </div>
            </div>
          )}

          {tab === 'box' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {pocket.storage.length === 0 ? (
                <div className="col-span-full text-xs text-[var(--cg-ink-muted)] text-center py-8">
                  Sua Box do PC está vazia.
                </div>
              ) : (
                pocket.storage.map((mon, idx) => {
                  const sp = SPECIES_MAP.get(mon.speciesId) || KANTO_151[0];
                  return (
                    <div
                      key={mon.uid}
                      className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex flex-col items-center gap-1.5 text-center"
                    >
                      <KantoSpriteRenderer species={sp} size={48} shiny={mon.isShiny} />
                      <div className="text-xs font-bold text-[var(--cg-ink)] truncate w-full">
                        {mon.nickname}
                      </div>
                      <div className="text-[10px] font-mono text-[var(--cg-ink-muted)]">
                        Nv.{mon.level}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleMoveToParty(idx)}
                        className="w-full py-1 rounded-lg bg-[#EC4899]/20 border border-[#EC4899]/40 text-[11px] font-semibold text-[#F472B6] hover:bg-[#EC4899] hover:text-white transition cursor-pointer"
                      >
                        Mover p/ Equipe
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'pokedex' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDexFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    dexFilter === 'all'
                      ? 'bg-[#EC4899] text-white'
                      : 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)]'
                  }`}
                >
                  Todos (151)
                </button>
                <button
                  type="button"
                  onClick={() => setDexFilter('caught')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    dexFilter === 'caught'
                      ? 'bg-[#EC4899] text-white'
                      : 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)]'
                  }`}
                >
                  Capturados ({pocket.caughtIds.length})
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {filteredDex.map((sp) => {
                  const caught = caughtSet.has(sp.id);
                  const seen = seenSet.has(sp.id) || caught;
                  return (
                    <div
                      key={sp.id}
                      className={`p-2 rounded-xl border text-center flex flex-col items-center gap-1 ${
                        caught
                          ? 'border-[#EC4899]/60 bg-[var(--cg-surface-soft)]'
                          : 'border-[var(--cg-border)] bg-[var(--cg-surface)] opacity-70'
                      }`}
                    >
                      <span className="text-[10px] font-mono text-[var(--cg-ink-muted)]">
                        #{String(sp.dexNumber).padStart(3, '0')}
                      </span>
                      <KantoSpriteRenderer
                        species={sp}
                        size={48}
                        silhouetteOnly={!seen}
                      />
                      <div className="text-[11px] font-semibold text-[var(--cg-ink)] truncate w-full">
                        {seen ? sp.name : '???'}
                      </div>
                      {seen && (
                        <span
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold text-slate-950"
                          style={{ backgroundColor: TYPE_COLORS[sp.type] }}
                        >
                          {sp.type}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'shop' && (
            <div className="space-y-3">
              {/* Sub-abas da Loja */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'pokeballs', label: 'Poké Bolas' },
                    { id: 'medicine', label: 'Poções & Revives' },
                    { id: 'stones', label: 'Pedras Evolutivas' },
                    { id: 'tms', label: 'TMs' },
                    { id: 'map', label: 'Itens de Mapa' },
                    { id: 'exchange', label: 'Fósseis & Cristais' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setShopCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                      shopCategory === cat.id
                        ? 'bg-[#EC4899] text-white'
                        : 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] border border-[var(--cg-border)]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {shopCategory === 'exchange' ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[var(--cg-ink)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-amber-400" />
                        Restaurar Fósseis (Jurassir: Projeto Verão)
                      </span>
                      <span className="font-mono text-amber-300">
                        Fósseis: {economy?.resources.fossils ?? 0}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {FOSSIL_EXCHANGE_SPECIES.map((spId) => {
                        const sp = SPECIES_MAP.get(spId);
                        if (!sp) return null;
                        return (
                          <button
                            key={spId}
                            type="button"
                            onClick={() => handleExchangeFossil(spId)}
                            className="p-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-amber-400/60 flex flex-col items-center gap-1 cursor-pointer"
                          >
                            <KantoSpriteRenderer species={sp} size={42} />
                            <span className="text-[11px] font-bold text-[var(--cg-ink)]">{sp.name}</span>
                            <span className="text-[10px] text-amber-300 font-semibold">1 Fóssil</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-[var(--cg-ink)] flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-orange-400" />
                        Cristais Elementais (SharkLava e BoyGirl)
                      </div>
                      <div className="text-[11px] text-[var(--cg-ink-muted)]">
                        Fogo: {economy?.resources.fireCrystals ?? 0} · Água: {economy?.resources.waterCrystals ?? 0} · Fragmentos de Alma: {economy?.resources.soulFragments ?? 0}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!economy || !onUpdateEconomy || !pocket.party[0]) return;
                        if (economy.resources.fireCrystals < 1 && economy.resources.waterCrystals < 1) {
                          onNotify('Jogue SharkLava e BoyGirl para obter Cristais Elementais!');
                          return;
                        }
                        const useFire = economy.resources.fireCrystals > 0;
                        const nextParty = [...pocket.party];
                        nextParty[0] = {
                          ...nextParty[0],
                          atk: nextParty[0].atk + (useFire ? 4 : 1),
                          def: nextParty[0].def + (useFire ? 1 : 4),
                          maxHp: nextParty[0].maxHp + 6,
                          hp: nextParty[0].hp + 6,
                        };
                        onUpdatePocket({ ...pocket, party: nextParty });
                        onUpdateEconomy((eco) => ({
                          ...eco,
                          resources: {
                            ...eco.resources,
                            fireCrystals: useFire ? eco.resources.fireCrystals - 1 : eco.resources.fireCrystals,
                            waterCrystals: !useFire ? eco.resources.waterCrystals - 1 : eco.resources.waterCrystals,
                          },
                        }));
                        onNotify(`${nextParty[0].nickname} absorveu 1 Cristal ${useFire ? 'de Fogo' : 'de Água'}!`);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold hover:bg-amber-500/30 cursor-pointer shrink-0"
                    >
                      Fundir no Líder
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QUIME_MART_EXTENDED_ITEMS.filter((it) => it.category === shopCategory).map((item) => {
                    const ownedCount = item.pocketKey
                      ? pocket.inventory[item.pocketKey]
                      : item.extraKey
                        ? economy?.extraItems[item.extraKey] ?? 0
                        : item.upgradeKey === 'turboSneakers'
                          ? economy?.upgrades.turboSneakers
                            ? 1
                            : 0
                          : item.upgradeKey === 'treasureDetector'
                            ? economy?.upgrades.treasureDetector
                              ? 1
                              : 0
                            : economy?.upgrades.repelSteps ?? 0;

                    const isMaxed =
                      (item.upgradeKey === 'turboSneakers' && Boolean(economy?.upgrades.turboSneakers)) ||
                      (item.upgradeKey === 'treasureDetector' && Boolean(economy?.upgrades.treasureDetector));
                    const reqBadges = MART_BADGE_REQUIREMENTS[item.id] ?? 0;
                    const badgeLocked = pocket.badges < reqBadges;

                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--cg-ink)]">
                            {item.name}{' '}
                            <span className="text-[10px] font-mono text-[var(--cg-ink-muted)]">
                              ({item.upgradeKey === 'repelSteps' ? `Passos: ${ownedCount}` : `Possui: ${ownedCount}`})
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--cg-ink-muted)]">{item.description}</div>
                        </div>
                        <button
                          type="button"
                          disabled={isMaxed || badgeLocked}
                          onClick={() => handleBuyExtendedItem(item)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 ${
                            isMaxed
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                              : badgeLocked
                                ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                                : 'bg-[#EC4899] text-white hover:brightness-110 cursor-pointer'
                          }`}
                        >
                          {isMaxed ? 'Adquirido' : badgeLocked ? `${reqBadges}★ Insíg.` : `${item.priceQ} Q$`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
