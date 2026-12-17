import { useState, type CSSProperties, type MouseEvent } from 'react';
import { Sparkles } from 'lucide-react';
import type { ArkCard, ArkEssenceCost, ArkEssenceId } from '../../../../../core/types/vault';
import {
  ARK_CARD_BACK_IMG,
  ARK_ESSENCE_MAP,
  getCardFranchiseBadge,
  migrateLegacyEssenceId,
  resolveCardBattleStats,
} from '../../../../../core/data/arkanyamonCatalog';

/**
 * Crisp inline SVG emblem orb for each of the 6 fundamental essences.
 */
export function EssenceGlyphOrb({
  essenceId,
  size = 'sm',
  title,
}: {
  essenceId: ArkEssenceId | string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  title?: string;
}) {
  const id = migrateLegacyEssenceId(essenceId);
  const ess = ARK_ESSENCE_MAP[id];
  const dim =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'lg'
        ? 'w-8 h-8'
        : size === 'md'
          ? 'w-5 h-5'
          : 'w-4 h-4';

  return (
    <span
      title={title || `${ess.nome} (${ess.elemento})`}
      className={`${dim} rounded-full inline-flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.85)] ring-1 ring-white/30 select-none`}
      style={{
        background: `radial-gradient(circle at 30% 25%, ${ess.cor}, ${ess.corFundo} 85%)`,
      }}
    >
      <svg viewBox="0 0 16 16" className="w-[65%] h-[65%] text-white" fill="none">
        {id === 'artifize' && (
          <path
            d="M8 13V7M8 7C8 4.2 10.2 2.5 13 2.5C13 5.5 11.2 7.5 8 7ZM8 8.5C8 6.2 5.8 4.5 3 4.5C3 7.3 4.8 9 8 8.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {id === 'silicia' && (
          <path
            d="M11.8 10.6A5 5 0 1 1 6.4 3.2A4 4 0 0 0 11.8 10.6Z"
            fill="currentColor"
          />
        )}
        {id === 'fervor' && (
          <path
            d="M8 2.2C10.5 5 12 6.8 12 9.4A4 4 0 0 1 4 9.4C4 7.4 5.2 5.9 6.5 4.8C6.6 6.2 7.3 6.8 8 6.8C8.3 5.3 8.1 3.7 8 2.2Z"
            fill="currentColor"
          />
        )}
        {id === 'vetor' && (
          <path
            d="M8 2L13.2 8L8 14L2.8 8L8 2ZM8 5.4L5.6 8L8 10.6L10.4 8L8 5.4Z"
            fill="currentColor"
          />
        )}
        {id === 'distincao' && (
          <path
            d="M3 4.5H13M8 3V13M4.5 7.5L3 10.5H6L4.5 7.5ZM11.5 7.5L10 10.5H13L11.5 7.5Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {id === 'transicao' && (
          <path
            d="M12.5 6.5A4.8 4.8 0 0 0 4 5M3.5 9.5A4.8 4.8 0 0 0 12 11M11 3.5L12.7 6.5L9.5 6.8M5 12.5L3.3 9.5L6.5 9.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </span>
  );
}

export function EssenceOrbsRow({
  cost,
  size = 'sm',
}: {
  cost: ArkEssenceCost[];
  size?: 'xs' | 'sm' | 'md';
}) {
  return (
    <span className="inline-flex items-center gap-[2.5px] flex-wrap">
      {cost.flatMap((entry) => {
        const id = migrateLegacyEssenceId(entry.tipo);
        const ess = ARK_ESSENCE_MAP[id];
        const title = `${ess.nome} (${ess.elemento}) ×${entry.qtd}`;
        return Array.from({ length: Math.max(0, entry.qtd) }).map((_, i) => (
          <EssenceGlyphOrb key={`${id}-${i}`} essenceId={id} size={size} title={title} />
        ));
      })}
    </span>
  );
}

interface SpecialistCardProps {
  card: ArkCard;
  size?: 'mini' | 'compacta' | 'medio' | 'grande';
  hpOverride?: number;
  atk1Override?: number;
  atk2Override?: number;
  showAttacks?: boolean;
  onAttack?: (attackNum: 1 | 2) => void;
  attacksDisabled?: boolean;
  attacksReady?: { 1?: boolean; 2?: boolean };
  inDeck?: boolean;
  selected?: boolean;
  aura?: 'essys' | 'medo' | 'hannya' | 'hugo' | 'monah' | '';
  interactiveHolo?: boolean;
  className?: string;
  onClick?: () => void;
  onDoubleClick?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}

const AURA_RING: Record<string, string> = {
  essys: 'ring-2 ring-fuchsia-400 shadow-[0_0_24px_rgba(232,121,249,0.55)]',
  medo: 'ring-2 ring-purple-500 shadow-[0_0_24px_rgba(168,85,247,0.6)]',
  hannya: 'ring-2 ring-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.6)]',
  hugo: 'ring-2 ring-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.55)]',
  monah: 'ring-2 ring-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.55)]',
};

export function SpecialistCard({
  card,
  size = 'medio',
  hpOverride,
  atk1Override,
  atk2Override,
  showAttacks = true,
  onAttack,
  attacksDisabled = false,
  attacksReady,
  inDeck = false,
  selected = false,
  aura = '',
  interactiveHolo,
  className = '',
  onClick,
  onDoubleClick,
  disabled = false,
  ariaLabel,
}: SpecialistCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [holoState, setHoloState] = useState({
    active: false,
    rotX: 0,
    rotY: 0,
    glareX: 50,
    glareY: 50,
  });

  const stats = resolveCardBattleStats(card);
  const hp = hpOverride ?? stats.hp;
  const atk1 = atk1Override ?? stats.atk1;
  const atk2 = atk2Override ?? stats.atk2;
  const badge = getCardFranchiseBadge(card);

  const isMini = size === 'mini';
  const isCompact = size === 'compacta';
  const isLarge = size === 'grande';
  const isPokemonArt = badge.franchise === 'pokemon';

  type RarityTier = 'entidade' | 'raro' | 'custom' | 'basico';
  const rarityTier: RarityTier = (() => {
    if (
      card.tcgRarity === 'ENTIDADE' ||
      /entidade|lend|m[ií]tico|supremo/i.test(card.rarity || '')
    ) {
      return 'entidade';
    }
    if (
      Boolean(card.foil) ||
      /raro|[eé]pico|foil|ex\b|holo/i.test(card.rarity || '')
    ) {
      return 'raro';
    }
    if (card.tcgRarity === 'CUSTOM' || card.customizada) {
      return 'custom';
    }
    return 'basico';
  })();

  const isRareCard = rarityTier === 'entidade' || rarityTier === 'raro' || rarityTier === 'custom';
  const holoEnabled = (interactiveHolo ?? !isMini) && !isMini && !disabled;

  const handleHoloMove = (e: MouseEvent<HTMLElement>) => {
    if (!holoEnabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const maxTilt = isLarge ? 10 : rarityTier === 'entidade' ? 8 : 6;
    setHoloState({
      active: true,
      rotX: (0.5 - py) * maxTilt * 2,
      rotY: (px - 0.5) * maxTilt * 2,
      glareX: Math.round(px * 100),
      glareY: Math.round(py * 100),
    });
  };

  const handleHoloLeave = () => {
    if (!holoState.active) return;
    setHoloState({ active: false, rotX: 0, rotY: 0, glareX: 50, glareY: 50 });
  };

  const tiltStyle: CSSProperties | undefined = holoEnabled
    ? {
        transform: holoState.active
          ? `perspective(760px) rotateX(${holoState.rotX.toFixed(2)}deg) rotateY(${holoState.rotY.toFixed(2)}deg) scale3d(1.022, 1.022, 1.022)`
          : 'perspective(760px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
        transition: holoState.active ? 'transform 75ms ease-out' : 'transform 280ms ease-out',
        willChange: holoState.active ? 'transform' : undefined,
      }
    : undefined;

  const rarityFrameClass =
    rarityTier === 'entidade'
      ? 'border-amber-300/90 ring-1 ring-amber-400/70 shadow-[0_10px_28px_rgba(251,191,36,0.32)] hover:border-amber-200'
      : rarityTier === 'raro'
        ? 'border-fuchsia-400/80 ring-1 ring-cyan-300/45 shadow-[0_10px_26px_rgba(192,132,252,0.28)] hover:border-fuchsia-300'
        : rarityTier === 'custom'
          ? 'border-emerald-400/75 ring-1 ring-teal-300/35 shadow-[0_8px_24px_rgba(16,185,129,0.24)] hover:border-emerald-300'
          : 'border-white/22 hover:border-white/50';

  const innerBezelClass =
    rarityTier === 'entidade'
      ? 'border-amber-200/45'
      : rarityTier === 'raro'
        ? 'border-fuchsia-200/35'
        : rarityTier === 'custom'
          ? 'border-emerald-200/30'
          : 'border-white/12';

  const borderClass = aura
    ? AURA_RING[aura]
    : selected
      ? 'ring-2 ring-[var(--cg-accent)] border-[var(--cg-accent)] shadow-[0_10px_28px_rgba(216,0,76,0.28)]'
      : inDeck
        ? 'ring-2 ring-emerald-400/85 border-emerald-400/90 shadow-[0_8px_22px_rgba(16,185,129,0.22)]'
        : rarityFrameClass;

  const holoOpacity = holoState.active
    ? rarityTier === 'entidade'
      ? 0.68
      : rarityTier === 'raro'
        ? 0.56
        : rarityTier === 'custom'
          ? 0.44
          : 0.24
    : 0;

  const holoAngle = 110 + (holoState.glareX - 50) * 1.6;
  const holoGradient =
    rarityTier === 'entidade'
      ? `radial-gradient(circle at ${holoState.glareX}% ${holoState.glareY}%, rgba(255,251,235,0.72) 0%, rgba(251,191,36,0.38) 22%, rgba(232,121,249,0.34) 46%, rgba(56,189,248,0.28) 68%, transparent 84%), linear-gradient(${holoAngle}deg, transparent 12%, rgba(253,224,71,0.34) 34%, rgba(244,114,182,0.32) 50%, rgba(56,189,248,0.3) 66%, transparent 88%)`
      : rarityTier === 'raro'
        ? `radial-gradient(circle at ${holoState.glareX}% ${holoState.glareY}%, rgba(255,255,255,0.6) 0%, rgba(192,132,252,0.32) 25%, rgba(56,189,248,0.28) 48%, rgba(251,191,36,0.2) 68%, transparent 84%), linear-gradient(${holoAngle}deg, transparent 15%, rgba(244,114,182,0.26) 38%, rgba(56,189,248,0.28) 54%, rgba(167,139,250,0.24) 70%, transparent 86%)`
        : rarityTier === 'custom'
          ? `radial-gradient(circle at ${holoState.glareX}% ${holoState.glareY}%, rgba(236,253,245,0.55) 0%, rgba(52,211,153,0.28) 28%, rgba(192,132,252,0.24) 56%, transparent 82%), linear-gradient(${holoAngle}deg, transparent 18%, rgba(52,211,153,0.24) 44%, rgba(232,121,249,0.2) 62%, transparent 84%)`
          : `radial-gradient(circle at ${holoState.glareX}% ${holoState.glareY}%, rgba(255,255,255,0.42) 0%, rgba(226,232,240,0.16) 34%, transparent 72%)`;

  const content = (
    <>
      {/* Full-bleed background artwork (with graceful fallback & no-referrer for external Fandom Wiki CDN) */}
      {card.artUrl && !imgFailed ? (
        <div
          className="absolute inset-0 pointer-events-none select-none"
          style={
            isPokemonArt
              ? {
                  background: `radial-gradient(circle at 50% 38%, ${stats.corHp}38, #14081e 72%)`,
                }
              : { backgroundColor: '#120816' }
          }
        >
          <img
            src={card.artUrl}
            alt={card.name || 'Especialista'}
            decoding="async"
            loading="lazy"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImgFailed(true)}
            className={
              isPokemonArt
                ? 'w-full h-full object-contain pt-5 pb-12 px-2'
                : 'w-full h-full object-cover object-[center_18%]'
            }
          />
        </div>
      ) : (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 pointer-events-none px-3 text-center"
          style={{
            background: `radial-gradient(circle at 30% 20%, ${badge.color}45, ${card.colorPrimary || '#1b0312'} 72%)`,
          }}
        >
          <Sparkles className="w-8 h-8 text-white/30" />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-white/45 truncate max-w-full">
            {badge.label}
          </span>
        </div>
      )}

      {/* Rarity ambient foil shimmer */}
      {isRareCard && (
        <div
          className="absolute inset-0 pointer-events-none mix-blend-screen"
          style={{
            opacity: rarityTier === 'entidade' ? 0.3 : 0.2,
            background:
              rarityTier === 'entidade'
                ? 'linear-gradient(125deg, transparent 14%, rgba(253,224,71,0.48) 38%, rgba(244,114,182,0.34) 55%, transparent 72%, rgba(251,191,36,0.42) 90%)'
                : rarityTier === 'custom'
                  ? 'linear-gradient(125deg, transparent 20%, rgba(52,211,153,0.42) 46%, transparent 66%, rgba(192,132,252,0.32) 88%)'
                  : 'linear-gradient(125deg, transparent 20%, rgba(255,215,240,0.45) 45%, transparent 65%, rgba(56,189,248,0.35) 88%)',
          }}
        />
      )}

      {/* Interactive prismatic holographic sheen following cursor */}
      {holoEnabled && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-[3] transition-opacity duration-200"
          style={{
            opacity: holoOpacity,
            mixBlendMode: 'color-dodge',
            background: holoGradient,
          }}
        />
      )}

      {/* Rarity metallic inner bezel & corner filigree */}
      <div className={`absolute inset-[2px] rounded-[10px] border pointer-events-none z-[1] ${innerBezelClass}`} />
      {!isMini && rarityTier === 'entidade' && (
        <>
          <span
            aria-hidden="true"
            className="absolute top-[3px] left-[3px] w-2.5 h-2.5 border-t-2 border-l-2 border-amber-300/90 rounded-tl-[6px] pointer-events-none z-[4]"
          />
          <span
            aria-hidden="true"
            className="absolute top-[3px] right-[3px] w-2.5 h-2.5 border-t-2 border-r-2 border-amber-300/90 rounded-tr-[6px] pointer-events-none z-[4]"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-[3px] left-[3px] w-2.5 h-2.5 border-b-2 border-l-2 border-amber-300/90 rounded-bl-[6px] pointer-events-none z-[4]"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-[3px] right-[3px] w-2.5 h-2.5 border-b-2 border-r-2 border-amber-300/90 rounded-br-[6px] pointer-events-none z-[4]"
          />
        </>
      )}

      {/* Translucent header: franchise tag + name + HP */}
      <div
        className={`relative z-[2] flex items-center justify-between gap-1 bg-gradient-to-b from-[#0b0108]/90 via-[#12030d]/72 to-[#12030d]/40 backdrop-blur-[4px] border-b border-white/15 ${
          isMini ? 'px-1 py-0.5' : isLarge ? 'px-2.5 py-1.5' : 'px-2 py-1'
        }`}
      >
        <div className="flex items-center gap-1 min-w-0">
          {!isMini && (
            <span
              className={`font-bold uppercase tracking-tight rounded border shrink-0 leading-none ${
                isLarge ? 'text-[8.5px] px-1.5 py-0.5' : 'text-[6.5px] px-1 py-[1.5px]'
              }`}
              style={{
                backgroundColor: `${badge.color}26`,
                borderColor: `${badge.color}88`,
                color: '#f8fafc',
              }}
            >
              {badge.label}
            </span>
          )}
          <span
            className={`font-bold text-white truncate leading-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${
              isMini ? 'text-[9px]' : isLarge ? 'text-[14px]' : isCompact ? 'text-[11px]' : 'text-[12px]'
            }`}
          >
            {card.name || 'Nova Carta'}
          </span>
        </div>

        <span className="inline-flex items-baseline gap-0.5 shrink-0">
          {!isMini && (
            <span
              className={`font-extrabold uppercase text-white/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                isLarge ? 'text-[8px]' : 'text-[7px]'
              }`}
            >
              HP
            </span>
          )}
          <span
            className={`font-extrabold tabular-nums leading-none drop-shadow-[0_1px_5px_rgba(0,0,0,0.98)] ${
              isMini ? 'text-[10px]' : isLarge ? 'text-[17px]' : isCompact ? 'text-[12px]' : 'text-[14px]'
            }`}
            style={{ color: stats.corHp }}
          >
            {hp}
          </span>
        </span>
      </div>

      {/* Bottom translucent attack rows */}
      {showAttacks && !isMini && (
        <div
          className={`relative z-[2] mt-auto flex flex-col justify-end bg-gradient-to-t from-[#0c0109]/88 via-[#0c0109]/48 to-transparent ${
            isLarge ? 'gap-1.5 px-2 pt-7 pb-2' : 'gap-1 px-1.5 pt-5 pb-1.5'
          }`}
        >
          {(
            [
              { num: 1 as const, nome: stats.nomeAtk1, dano: atk1, custo: stats.custo1 },
              ...(atk2 > 0 && stats.custo2.length > 0
                ? [{ num: 2 as const, nome: stats.nomeAtk2 || 'Ataque 2', dano: atk2, custo: stats.custo2 }]
                : []),
            ]
          ).map((golpe) => {
            const clickable = typeof onAttack === 'function';
            const ready = Boolean(!attacksDisabled && attacksReady?.[golpe.num]);
            const rowClasses = `w-full flex items-center justify-between gap-1.5 rounded-md border text-left text-white backdrop-blur-[2.5px] transition-all ${
              isLarge ? 'px-2 py-1.5' : 'px-1.5 py-1'
            } ${
              ready
                ? 'border-emerald-400 bg-emerald-950/70 shadow-[0_0_12px_rgba(74,222,128,0.35)] hover:bg-emerald-900/80 hover:-translate-y-[1px]'
                : 'border-white/20 bg-[#12020d]/60'
            } ${clickable && !attacksDisabled && !ready ? 'hover:border-white/45 hover:bg-[#2d0520]/75' : ''} ${
              clickable && attacksDisabled ? 'opacity-70 cursor-not-allowed' : clickable ? 'cursor-pointer' : ''
            }`;

            if (clickable) {
              return (
                <button
                  key={golpe.num}
                  type="button"
                  disabled={attacksDisabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAttack(golpe.num);
                  }}
                  aria-label={`Usar ataque ${golpe.nome} (${golpe.dano} de dano)`}
                  title={`${golpe.nome} — ${golpe.dano} de dano${ready ? ' (Pronto!)' : ''}`}
                  className={rowClasses}
                >
                  <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                    <EssenceOrbsRow cost={golpe.custo} size={isLarge ? 'sm' : 'xs'} />
                    <span
                      className={`font-bold text-white truncate leading-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${
                        isLarge ? 'text-[11px]' : 'text-[9.5px]'
                      }`}
                    >
                      {golpe.nome}
                    </span>
                  </div>
                  <strong
                    className={`font-extrabold tabular-nums shrink-0 leading-none drop-shadow-[0_1px_5px_rgba(0,0,0,0.98)] ${
                      isLarge ? 'text-[17px]' : isCompact ? 'text-[12px]' : 'text-[14px]'
                    }`}
                    style={{ color: stats.corHp }}
                  >
                    {golpe.dano}
                  </strong>
                </button>
              );
            }

            return (
              <div key={golpe.num} className={rowClasses}>
                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                  <EssenceOrbsRow cost={golpe.custo} size={isLarge ? 'sm' : 'xs'} />
                  <span
                    className={`font-bold text-white truncate leading-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${
                      isLarge ? 'text-[11px]' : isCompact ? 'text-[8.5px]' : 'text-[9.5px]'
                    }`}
                  >
                    {golpe.nome}
                  </span>
                </div>
                <strong
                  className={`font-extrabold tabular-nums shrink-0 leading-none drop-shadow-[0_1px_5px_rgba(0,0,0,0.98)] ${
                    isLarge ? 'text-[16px]' : isCompact ? 'text-[11px]' : 'text-[13px]'
                  }`}
                  style={{ color: stats.corHp }}
                >
                  {golpe.dano}
                </strong>
              </div>
            );
          })}
        </div>
      )}
    </>
  );

  const rootClass = `relative aspect-[5/7] w-full rounded-xl overflow-hidden flex flex-col justify-between bg-[#14020d] border shadow-[0_8px_22px_rgba(0,0,0,0.45)] transition-all duration-200 select-none ${borderClass} ${
    disabled
      ? 'opacity-45 cursor-default'
      : onClick || onDoubleClick
        ? 'cursor-pointer hover:-translate-y-1 hover:shadow-[0_14px_28px_rgba(0,0,0,0.58)]'
        : ''
  } ${className}`;

  if (onClick && !onAttack) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        onMouseMove={handleHoloMove}
        onMouseLeave={handleHoloLeave}
        style={tiltStyle}
        aria-label={ariaLabel || card.name}
        title={ariaLabel || card.name}
        className={rootClass}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      onClick={disabled ? undefined : onClick}
      onDoubleClick={disabled ? undefined : onDoubleClick}
      onMouseMove={handleHoloMove}
      onMouseLeave={handleHoloLeave}
      style={tiltStyle}
      aria-label={ariaLabel}
      className={rootClass}
    >
      {content}
    </div>
  );
}

export function CardBackSlot({
  label,
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={`relative aspect-[5/7] w-full rounded-xl overflow-hidden bg-[#14020d] border border-white/15 flex items-center justify-center select-none ${className}`}
    >
      <img
        src={ARK_CARD_BACK_IMG}
        alt=""
        decoding="async"
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
      />
      {label && (
        <span className="relative z-[2] px-2.5 py-1 rounded-lg bg-black/65 border border-white/15 text-[11px] font-semibold text-purple-100 text-center max-w-[90%]">
          {label}
        </span>
      )}
    </div>
  );
}
