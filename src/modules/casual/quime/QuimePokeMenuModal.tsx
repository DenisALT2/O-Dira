import { useMemo, useState } from 'react';
import { ArrowLeftRight, BookOpen, Coins, HardDrive, Heart, ShoppingBag, Sparkles, X } from 'lucide-react';
import { KANTO_151, TYPE_COLORS } from '../../../core/data/kanto151';
import type { QuimePocketSave } from '../../../core/types/vault';
import { SHOP_ITEMS, usePocketItemOnMonster, type PocketBagItemId } from '../../../shared/utils/pokeredEngine';
import { KantoSpriteRenderer } from '../modes/games/KantoSpriteRenderer';

interface QuimePokeMenuModalProps {
  initialTab?: 'party' | 'box' | 'pokedex' | 'shop';
  pocket: QuimePocketSave;
  onUpdatePocket: (next: QuimePocketSave) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

const SPECIES_MAP = new Map(KANTO_151.map((s) => [s.id, s]));

export function QuimePokeMenuModal({
  initialTab = 'party',
  pocket,
  onUpdatePocket,
  onNotify,
  onClose,
}: QuimePokeMenuModalProps) {
  const [tab, setTab] = useState<'party' | 'box' | 'pokedex' | 'shop'>(initialTab);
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

  const handleBuyItem = (itemId: PocketBagItemId, price: number, label: string) => {
    if (pocket.inventory.coins < price) {
      onNotify('Moedas insuficientes!');
      return;
    }
    onUpdatePocket({
      ...pocket,
      inventory: {
        ...pocket.inventory,
        coins: pocket.inventory.coins - price,
        [itemId]: pocket.inventory[itemId] + 1,
      },
    });
    onNotify(`Comprou 1x ${label}!`);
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SHOP_ITEMS.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--cg-ink)]">
                      {item.name}{' '}
                      <span className="text-[10px] font-mono text-[var(--cg-ink-muted)]">
                        (Possui: {pocket.inventory[item.id]})
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--cg-ink-muted)]">{item.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleBuyItem(item.id, item.price, item.name)}
                    className="px-3 py-1.5 rounded-xl bg-[#EC4899] text-white text-xs font-bold hover:brightness-110 shrink-0 cursor-pointer"
                  >
                    {item.price} 🪙
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
