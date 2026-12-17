import { useState } from 'react';
import type { MonsterSpecies } from '../../../../core/data/kanto151';

export interface KantoSpriteProps {
  species: MonsterSpecies;
  size?: number;
  flip?: boolean;
  hit?: boolean;
  silhouetteOnly?: boolean;
  animateIdle?: boolean;
  back?: boolean;
  shiny?: boolean;
}

const SPRITE_LOAD_CACHE = new Map<string, 'loaded' | 'error'>();

function buildPrimarySpriteUrl(dexNumber: number, back: boolean, shiny: boolean): string {
  const backSegment = back ? 'back/' : '';
  const shinySegment = shiny ? 'shiny/' : '';
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${backSegment}${shinySegment}${dexNumber}.png`;
}

function buildFallbackArtworkUrl(dexNumber: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexNumber}.png`;
}

/**
 * Renders a classic Pokéball, Superball, or Ultraball SVG icon.
 */
export function PokeballIconSvg({
  variant = 'pokeball',
  size = 22,
}: {
  variant?: 'pokeball' | 'superball' | 'ultraball';
  size?: number;
}) {
  const topColor =
    variant === 'ultraball' ? '#1E293B' : variant === 'superball' ? '#2563EB' : '#EF4444';
  const accentColor =
    variant === 'ultraball' ? '#FACC15' : variant === 'superball' ? '#EF4444' : '#FCA5A5';

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <circle cx="16" cy="16" r="13" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2.4" />
      <path d="M 3 16 A 13 13 0 0 1 29 16 Z" fill={topColor} stroke="#0F172A" strokeWidth="2.2" />
      {variant === 'superball' && (
        <>
          <path d="M 7 8 L 12 13" stroke={accentColor} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M 25 8 L 20 13" stroke={accentColor} strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
      {variant === 'ultraball' && (
        <path d="M 10 5 H 22 V 11 H 18 V 8 H 14 V 11 H 10 Z" fill={accentColor} />
      )}
      {variant === 'pokeball' && (
        <ellipse cx="11" cy="9" rx="3.2" ry="1.8" fill={accentColor} opacity="0.6" transform="rotate(-25 11 9)" />
      )}
      <line x1="3" y1="16" x2="29" y2="16" stroke="#0F172A" strokeWidth="2.8" />
      <circle cx="16" cy="16" r="4.5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2.2" />
      <circle cx="16" cy="16" r="1.8" fill="#CBD5E1" />
    </svg>
  );
}

/**
 * Renders official PokéAPI sprites with an in-memory load cache, official-artwork fallback,
 * and an offline badge fallback when both image sources fail.
 */
export function KantoSpriteRenderer({
  species,
  size = 96,
  flip = false,
  hit = false,
  silhouetteOnly = false,
  animateIdle = false,
  back = false,
  shiny = false,
}: KantoSpriteProps) {
  const [, setCacheVersion] = useState(0);

  const primaryUrl = buildPrimarySpriteUrl(species.dexNumber, back, shiny);
  const fallbackUrl = buildFallbackArtworkUrl(species.dexNumber);

  const primaryStatus = SPRITE_LOAD_CACHE.get(primaryUrl);
  const fallbackStatus = SPRITE_LOAD_CACHE.get(fallbackUrl);

  const activeUrl =
    primaryStatus !== 'error'
      ? primaryUrl
      : fallbackStatus !== 'error'
        ? fallbackUrl
        : null;

  const isClassicPixelSprite = activeUrl === primaryUrl;

  const filterValue = hit
    ? 'brightness(2.2) contrast(1.2)'
    : silhouetteOnly
      ? 'brightness(0) saturate(100%) opacity(0.75)'
      : 'drop-shadow(0 4px 6px rgba(0,0,0,0.34))';

  const sharedClassName = `shrink-0 select-none transition-transform duration-150 ${
    animateIdle ? 'animate-[bounce_2.6s_ease-in-out_infinite] motion-reduce:animate-none' : ''
  }`;

  if (!activeUrl) {
    const dexLabel = `#${String(species.dexNumber).padStart(3, '0')}`;
    const initial = silhouetteOnly ? '?' : (species.name[0] ?? '?').toUpperCase();
    const badgeFontSize = Math.max(12, Math.round(size * 0.34));
    const dexFontSize = Math.max(9, Math.round(size * 0.14));

    return (
      <div
        role="img"
        aria-label={silhouetteOnly ? 'Pokémon desconhecido' : species.name}
        className={`${sharedClassName} flex flex-col items-center justify-center rounded-xl border border-white/20 font-bold text-white shadow-inner`}
        style={{
          width: size,
          height: size,
          backgroundColor: species.primaryColor,
          transform: flip ? 'scaleX(-1)' : undefined,
          filter: filterValue,
        }}
      >
        <span style={{ fontSize: badgeFontSize, lineHeight: 1 }}>{initial}</span>
        <span
          className="mt-0.5 rounded bg-black/35 px-1 font-mono text-white/90"
          style={{ fontSize: dexFontSize, lineHeight: 1.2 }}
        >
          {dexLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={activeUrl}
      alt={silhouetteOnly ? 'Pokémon desconhecido' : species.name}
      width={size}
      height={size}
      draggable={false}
      loading="eager"
      decoding="async"
      className={sharedClassName}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        imageRendering: isClassicPixelSprite ? 'pixelated' : 'auto',
        transform: flip ? 'scaleX(-1)' : undefined,
        filter: filterValue,
      }}
      onLoad={() => {
        if (SPRITE_LOAD_CACHE.get(activeUrl) !== 'loaded') {
          SPRITE_LOAD_CACHE.set(activeUrl, 'loaded');
        }
      }}
      onError={() => {
        if (SPRITE_LOAD_CACHE.get(activeUrl) !== 'error') {
          SPRITE_LOAD_CACHE.set(activeUrl, 'error');
          setCacheVersion((prev) => prev + 1);
        }
      }}
    />
  );
}
