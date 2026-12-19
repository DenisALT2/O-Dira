import { Coins, Pizza, Sparkles, X } from 'lucide-react';
import type { QuimeEconomyState } from '../../../core/types/vault';

interface QuimePizzeriaShopModalProps {
  economy: QuimeEconomyState;
  onUpdateEconomy: (updater: (eco: QuimeEconomyState) => QuimeEconomyState) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

const SNACK_PACKS = [
  {
    id: 'slice',
    name: 'Fatia PHP Calabresa',
    desc: '1x Pizza/Lanche para curar HP, PP e status de um Pokémon.',
    qty: 1,
    priceQ: 140,
  },
  {
    id: 'combo',
    name: 'Combo Família Quimê',
    desc: '3x Pizzas/Lanches com desconto especial do turno.',
    qty: 3,
    priceQ: 360,
  },
  {
    id: 'party_box',
    name: 'Caixa Festa da Banda',
    desc: '6x Pizzas/Lanches para expedições longas no Cânion Rubi.',
    qty: 6,
    priceQ: 650,
  },
] as const;

export function QuimePizzeriaShopModal({
  economy,
  onUpdateEconomy,
  onNotify,
  onClose,
}: QuimePizzeriaShopModalProps) {
  const handleBuySnack = (qty: number, priceQ: number, name: string) => {
    if (economy.coins < priceQ) {
      onNotify(`Q$ insuficientes! Precisa de ${priceQ} Q$.`);
      return;
    }
    onUpdateEconomy((eco) => ({
      ...eco,
      coins: eco.coins - priceQ,
      resources: {
        ...eco.resources,
        pizzaSnacks: eco.resources.pizzaSnacks + qty,
      },
    }));
    onNotify(`Comprou ${name}! (+${qty} Lanche${qty > 1 ? 's' : ''} na mochila)`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--text-primary)]">
            <Pizza className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>Cantina · Pizzaria PHP Extreme</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-mono tabular-nums">
              <Coins className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              {economy.coins} Q$
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar cantina da pizzaria"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="text-xs text-[var(--text-secondary)] flex items-center justify-between gap-2">
            <span>Lanches curam HP, PP e status dos seus Pokémon no menu Equipe.</span>
            <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold shrink-0">
              Na mochila: {economy.resources.pizzaSnacks}
            </span>
          </div>

          <div className="space-y-2">
            {SNACK_PACKS.map((pack) => (
              <div
                key={pack.id}
                className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    {pack.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">{pack.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleBuySnack(pack.qty, pack.priceQ, pack.name)}
                  aria-label={`Comprar ${pack.name} por ${pack.priceQ} Q$`}
                  className="px-3 py-1.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-bold tabular-nums hover:brightness-110 shrink-0 cursor-pointer transition"
                >
                  {pack.priceQ} Q$
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
