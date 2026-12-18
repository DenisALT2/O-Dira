import { useState } from 'react';
import { Check, Coins, Lock, Palette, Sparkles, X } from 'lucide-react';
import type { QuimeAvatarConfig, QuimeEconomyState } from '../../../core/types/vault';
import { QUIME_AVATAR_COSMETICS, type QuimeCosmeticShopItem } from '../../../shared/utils/quimeEconomy';
import { QuimeAvatarSvg } from './QuimeAvatarSvg';

interface QuimeAvatarCustomizerModalProps {
  initialAvatar: QuimeAvatarConfig;
  economy?: QuimeEconomyState;
  onUpdateEconomy?: (updater: (eco: QuimeEconomyState) => QuimeEconomyState) => void;
  onNotify?: (msg: string) => void;
  onSave: (avatar: QuimeAvatarConfig) => void;
  onClose: () => void;
}

const SKIN_TONES = ['#FCE7D6', '#F4C29F', '#D99B66', '#A66E43', '#6E4228', '#A7F3D0'];
const HAIR_COLORS = ['#1E293B', '#7C2D12', '#D97706', '#FACC15', '#EC4899', '#38BDF8', '#A855F7', '#F8FAFC'];
const SHIRT_COLORS = ['#EC4899', '#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#1E293B', '#F8FAFC'];
const PANTS_COLORS = ['#1E3A8A', '#0F172A', '#334155', '#4C1D95', '#78350F', '#14532D'];
const ACCENT_COLORS = ['#FACC15', '#EC4899', '#38BDF8', '#22C55E', '#EF4444', '#FFFFFF'];

const HAIR_STYLES: Array<{ id: QuimeAvatarConfig['hairStyle']; label: string }> = [
  { id: 'spiky', label: 'Espetado' },
  { id: 'cap', label: 'Boné' },
  { id: 'bob', label: 'Curto' },
  { id: 'long', label: 'Longo' },
  { id: 'ponytail', label: 'Rabo' },
];

const SHOE_COLORS = ['#1E293B', '#7C2D12', '#DC2626', '#2563EB', '#FACC15', '#F8FAFC'];

export function QuimeAvatarCustomizerModal({
  initialAvatar,
  economy,
  onUpdateEconomy,
  onNotify,
  onSave,
  onClose,
}: QuimeAvatarCustomizerModalProps) {
  const [draft, setDraft] = useState<QuimeAvatarConfig>(initialAvatar);
  const [previewFacing, setPreviewFacing] = useState<'down' | 'left' | 'right' | 'up'>('down');

  const isCosmeticUnlocked = (item: QuimeCosmeticShopItem) => {
    if (item.freeByDefault || !economy) return true;
    return economy.unlockedCosmetics.includes(item.id);
  };

  const handleSelectOrBuyCosmetic = (item: QuimeCosmeticShopItem) => {
    if (isCosmeticUnlocked(item)) {
      setDraft((prev) => ({ ...prev, [item.slot]: item.value }));
      return;
    }
    if (!economy || !onUpdateEconomy) return;
    if (economy.coins < item.priceQ) {
      onNotify?.(`Q$ insuficientes! ${item.name} custa ${item.priceQ} Q$.`);
      return;
    }
    onUpdateEconomy((eco) => ({
      ...eco,
      coins: eco.coins - item.priceQ,
      unlockedCosmetics: Array.from(new Set([...eco.unlockedCosmetics, item.id])),
    }));
    setDraft((prev) => ({ ...prev, [item.slot]: item.value }));
    onNotify?.(`Comprou e equipou: ${item.name}!`);
  };

  const renderSwatchRow = (
    label: string,
    colors: string[],
    selected: string,
    onPick: (c: string) => void
  ) => (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
        {label}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onPick(c)}
            aria-label={`${label}: ${c}`}
            className={`w-6 h-6 rounded-lg border transition cursor-pointer ${
              selected === c
                ? 'border-white ring-2 ring-[#EC4899] scale-110'
                : 'border-[var(--cg-border)] hover:scale-105'
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)]">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--cg-ink)]">
            <Palette className="w-4 h-4 text-[#EC4899]" />
            <span>Estúdio Visual · Avatar de Quimê</span>
            {economy && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-mono">
                <Coins className="w-3 h-3" />
                {economy.coins} Q$
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar customizador"
            className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          {/* Preview + Name */}
          <div className="flex items-center gap-4 p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)]">
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-20 h-20 rounded-xl bg-[#0F172A] border border-[var(--cg-border)] flex items-center justify-center">
                <QuimeAvatarSvg avatar={draft} facing={previewFacing} size={64} />
              </div>
              <div className="flex gap-1">
                {(['down', 'left', 'right', 'up'] as const).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => setPreviewFacing(dir)}
                    className={`px-1.5 py-0.5 text-[10px] rounded border cursor-pointer ${
                      previewFacing === dir
                        ? 'border-[#EC4899] bg-[#EC4899]/20 text-[#F472B6]'
                        : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                    }`}
                  >
                    {dir === 'down' ? 'F' : dir === 'up' ? 'C' : dir === 'left' ? 'E' : 'D'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                Nome em Quimê
              </label>
              <input
                type="text"
                maxLength={18}
                value={draft.trainerName}
                onChange={(e) => setDraft((prev) => ({ ...prev, trainerName: e.target.value }))}
                placeholder="Viajante"
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-sm text-[var(--cg-ink)] focus:outline-none focus:border-[#EC4899]"
              />
              <button
                type="button"
                onClick={() => {
                  const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
                  setDraft((prev) => ({
                    ...prev,
                    skinTone: pick(SKIN_TONES),
                    hairStyle: pick(HAIR_STYLES).id,
                    hairColor: pick(HAIR_COLORS),
                    shirtColor: pick(SHIRT_COLORS),
                    pantsColor: pick(PANTS_COLORS),
                    accentColor: pick(ACCENT_COLORS),
                  }));
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[#EC4899]/50 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-[#EC4899]" />
                <span>Aleatório</span>
              </button>
            </div>
          </div>

          {/* Hair Style */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
              Estilo de Cabelo
            </div>
            <div className="flex flex-wrap gap-1.5">
              {HAIR_STYLES.map((hs) => (
                <button
                  key={hs.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, hairStyle: hs.id }))}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer transition ${
                    draft.hairStyle === hs.id
                      ? 'border-[#EC4899] bg-[#EC4899] text-white'
                      : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  {hs.label}
                </button>
              ))}
            </div>
          </div>

          {renderSwatchRow('Tom de Pele', SKIN_TONES, draft.skinTone, (c) =>
            setDraft((prev) => ({ ...prev, skinTone: c }))
          )}
          {renderSwatchRow('Cor do Cabelo', HAIR_COLORS, draft.hairColor, (c) =>
            setDraft((prev) => ({ ...prev, hairColor: c }))
          )}
          {renderSwatchRow('Camisa / Jaqueta', SHIRT_COLORS, draft.shirtColor, (c) =>
            setDraft((prev) => ({ ...prev, shirtColor: c }))
          )}
          {renderSwatchRow('Calça', PANTS_COLORS, draft.pantsColor, (c) =>
            setDraft((prev) => ({ ...prev, pantsColor: c }))
          )}
          {renderSwatchRow('Detalhe / Boné', ACCENT_COLORS, draft.accentColor, (c) =>
            setDraft((prev) => ({ ...prev, accentColor: c }))
          )}
          {renderSwatchRow('Botas / Tênis', SHOE_COLORS, draft.shoeColor ?? '#1E293B', (c) =>
            setDraft((prev) => ({ ...prev, shoeColor: c }))
          )}

          {/* Cosméticos Exclusivos do Estúdio Visual (compráveis com Q$) */}
          {(
            [
              { slot: 'outfitStyle', title: 'Roupas & Casacos' },
              { slot: 'hatStyle', title: 'Chapéus & Acessórios de Cabeça' },
              { slot: 'glassesStyle', title: 'Óculos & Visores' },
            ] as const
          ).map((group) => (
            <div key={group.slot} className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                {group.title}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUIME_AVATAR_COSMETICS.filter((c) => c.slot === group.slot).map((item) => {
                  const unlocked = isCosmeticUnlocked(item);
                  const currentVal =
                    draft[group.slot] ??
                    (group.slot === 'outfitStyle' ? 'casual' : 'none');
                  const active = currentVal === item.value;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.description}
                      onClick={() => handleSelectOrBuyCosmetic(item)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer transition ${
                        active
                          ? 'border-[#EC4899] bg-[#EC4899] text-white'
                          : unlocked
                            ? 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                            : 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                      }`}
                    >
                      {!unlocked && <Lock className="w-3 h-3 text-amber-400" />}
                      <span>{item.name}</span>
                      {!unlocked && (
                        <span className="text-[10px] font-mono text-amber-300">{item.priceQ}Q$</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-[var(--cg-border)] bg-[var(--cg-surface-soft)]">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl border border-[var(--cg-border)] text-xs font-medium text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() =>
              onSave({
                ...draft,
                trainerName: draft.trainerName.trim() || 'Viajante',
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#EC4899] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Salvar no Cofre</span>
          </button>
        </div>
      </div>
    </div>
  );
}
