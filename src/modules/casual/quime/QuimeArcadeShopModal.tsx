import { Coins, Gamepad2, Lock, Sparkles, Ticket, X } from 'lucide-react';
import type { QuimeEconomyState } from '../../../core/types/vault';
import { QUIME_ARCADE_PRIZE_ITEMS, type QuimeArcadePrizeItem } from '../../../shared/utils/quimeEconomy';

interface QuimeArcadeShopModalProps {
  economy: QuimeEconomyState;
  onUpdateEconomy: (updater: (eco: QuimeEconomyState) => QuimeEconomyState) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export function QuimeArcadeShopModal({
  economy,
  onUpdateEconomy,
  onNotify,
  onClose,
}: QuimeArcadeShopModalProps) {
  const handleRedeem = (item: QuimeArcadePrizeItem) => {
    if (economy.arcadeTokens < item.costTokens) {
      onNotify(`Fichas insuficientes! Jogue Lúcia, A Cobra para ganhar mais Fichas Arcade.`);
      return;
    }
    if (item.rewardCosmeticId && economy.unlockedCosmetics.includes(item.rewardCosmeticId)) {
      onNotify(`Você já desbloqueou ${item.name}!`);
      return;
    }

    onUpdateEconomy((eco) => {
      const next: QuimeEconomyState = {
        ...eco,
        arcadeTokens: eco.arcadeTokens - item.costTokens,
        unlockedArcadeItems: Array.from(new Set([...eco.unlockedArcadeItems, item.id])),
      };
      if (item.rewardExtraKey) {
        next.extraItems = {
          ...eco.extraItems,
          [item.rewardExtraKey]: (eco.extraItems[item.rewardExtraKey] ?? 0) + 1,
        };
      }
      if (item.rewardCosmeticId) {
        next.unlockedCosmetics = Array.from(new Set([...eco.unlockedCosmetics, item.rewardCosmeticId]));
      }
      if (item.rewardResource) {
        const k = item.rewardResource.key;
        next.resources = {
          ...eco.resources,
          [k]: eco.resources[k] + item.rewardResource.amount,
        };
      }
      return next;
    });
    onNotify(`Prêmio resgatado: ${item.name}!`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-xl rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)]">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--cg-ink)]">
            <Gamepad2 className="w-4 h-4 text-[#4ADE80]" />
            <span>Balcão de Prêmios · Fliperama</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-mono">
              <Ticket className="w-3.5 h-3.5" />
              {economy.arcadeTokens} Fichas
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar balcão do fliperama"
            className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5 overflow-y-auto">
          <p className="text-xs text-[var(--cg-ink-muted)]">
            Troque <strong className="text-emerald-300">Fichas Arcade</strong> ganhas em <em>Lúcia, A Cobra</em> por TMs raros de Pokémon, acessórios exclusivos, peças da Pizzaria e relíquias de Arkanyamon.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {QUIME_ARCADE_PRIZE_ITEMS.map((item) => {
              const isOwnedCosmetic = Boolean(
                item.rewardCosmeticId && economy.unlockedCosmetics.includes(item.rewardCosmeticId)
              );
              const canAfford = economy.arcadeTokens >= item.costTokens;
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--cg-ink)]">{item.name}</span>
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    </div>
                    <p className="text-[11px] text-[var(--cg-ink-muted)] leading-snug">{item.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isOwnedCosmetic || !canAfford}
                    onClick={() => handleRedeem(item)}
                    className={`w-full py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                      isOwnedCosmetic
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                        : canAfford
                          ? 'bg-emerald-500 text-slate-950 hover:brightness-110 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    {isOwnedCosmetic ? (
                      <span>Desbloqueado</span>
                    ) : (
                      <>
                        {!canAfford && <Lock className="w-3 h-3" />}
                        <Ticket className="w-3.5 h-3.5" />
                        <span>{item.costTokens} Fichas</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Conversão rápida de Q$ para Fichas */}
          <div className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex items-center justify-between gap-3">
            <div className="text-xs text-[var(--cg-ink-muted)]">
              Precisa de fichas extras? Converta <strong className="text-amber-300">200 Q$</strong> em <strong className="text-emerald-300">10 Fichas</strong>.
            </div>
            <button
              type="button"
              disabled={economy.coins < 200}
              onClick={() => {
                if (economy.coins < 200) return;
                onUpdateEconomy((eco) => ({
                  ...eco,
                  coins: eco.coins - 200,
                  arcadeTokens: eco.arcadeTokens + 10,
                }));
                onNotify('Converteu 200 Q$ em 10 Fichas Arcade!');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold hover:bg-amber-500/30 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>200 Q$ → 10 Fichas</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
