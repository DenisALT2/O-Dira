import { Coins, Music, Pizza, Sparkles, X } from 'lucide-react';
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
  const popularity = economy.upgrades.musicalPopularity;
  const shiftRevenue = 120 + popularity * 45;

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

  const handleCollectDayShift = () => {
    onUpdateEconomy((eco) => ({
      ...eco,
      coins: eco.coins + shiftRevenue,
    }));
    onNotify(`Caixa diurno da Pizzaria coletado: +${shiftRevenue} Q$ (Popularidade Musical: ${popularity})!`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)]">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--cg-ink)]">
            <Pizza className="w-4 h-4 text-orange-400" />
            <span>Cantina · Pizzaria PHP Extreme</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-mono">
              <Coins className="w-3.5 h-3.5" />
              {economy.coins} Q$
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar cantina da pizzaria"
            className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Popularidade Musical & Receita Diurna */}
          <div className="p-3 rounded-xl border border-pink-500/30 bg-pink-500/10 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-pink-200 flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-pink-400" />
                Palco & Popularidade Musical ({popularity})
              </div>
              <div className="text-[11px] text-pink-100/75">
                Batalhas de <em>Five Night Fucking Slá</em> atraem mais clientes! Receita atual: +{shiftRevenue} Q$.
              </div>
            </div>
            <button
              type="button"
              onClick={handleCollectDayShift}
              className="px-3 py-1.5 rounded-xl bg-pink-500 text-white text-xs font-bold hover:brightness-110 shrink-0 cursor-pointer"
            >
              Receber +{shiftRevenue} Q$
            </button>
          </div>

          <div className="text-xs text-[var(--cg-ink-muted)] flex items-center justify-between">
            <span>Lanches curam HP, PP e status dos seus Pokémon no menu Equipe.</span>
            <span className="font-mono text-orange-300 font-semibold">
              Na mochila: {economy.resources.pizzaSnacks}
            </span>
          </div>

          <div className="space-y-2">
            {SNACK_PACKS.map((pack) => (
              <div
                key={pack.id}
                className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-[var(--cg-ink)] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                    {pack.name}
                  </div>
                  <div className="text-[11px] text-[var(--cg-ink-muted)]">{pack.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleBuySnack(pack.qty, pack.priceQ, pack.name)}
                  className="px-3 py-1.5 rounded-xl bg-orange-500 text-slate-950 text-xs font-bold hover:brightness-110 shrink-0 cursor-pointer"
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
