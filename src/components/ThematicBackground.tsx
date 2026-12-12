import { memo } from 'react';

export type ThematicBackgroundContext =
  | 'base'
  | 'biblioteca'
  | 'documentos'
  | 'worldbuilding'
  | 'personagens'
  | 'mapa_mental'
  | 'historia_arg'
  | 'visual'
  | 'musico'
  | 'cinematico'
  | 'casual'
  | 'pontual';

interface ThematicBackgroundProps {
  context: ThematicBackgroundContext;
  enabled?: boolean;
  hasCustomBackground?: boolean;
}

/**
 * Pure lightweight SVG thematic background pattern renderer covering all 10
 * O-Dirã workspace contexts with zero raster assets or heavy runtime cost.
 * Positioned as Layer 2 (z-[2]) above base theme and custom background layers,
 * and strictly below workspace content (z-10).
 */
export const ThematicBackground = memo(function ThematicBackground({
  context,
  enabled = true,
  hasCustomBackground = false,
}: ThematicBackgroundProps) {
  if (!enabled) return null;

  const patternId = `odira-svg-bg-${context}`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[2] overflow-hidden select-none transition-opacity duration-300 ${
        hasCustomBackground
          ? 'opacity-[0.11] dark:opacity-[0.13]'
          : 'opacity-[0.07] dark:opacity-[0.085]'
      }`}
    >
      <svg className="w-full h-full text-[var(--cg-ink)]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          {context === 'biblioteca' && (
            /* Biblioteca: estante com arcos */
            <pattern id={patternId} width="120" height="120" patternUnits="userSpaceOnUse">
              <path
                d="M12 112 V48 A48 48 0 0 1 108 48 V112 M4 112 H116 M18 76 H102 M28 76 V54 M38 76 V50 M48 76 V56 M72 76 V52 M84 76 V58"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </pattern>
          )}

          {context === 'documentos' && (
            /* Documentos: folhas pautadas */
            <pattern id={patternId} width="80" height="28" patternUnits="userSpaceOnUse">
              <line x1="0" y1="27" x2="80" y2="27" stroke="currentColor" strokeWidth="0.9" />
              <line x1="16" y1="0" x2="16" y2="28" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 4" />
            </pattern>
          )}

          {context === 'worldbuilding' && (
            /* Worldbuilding: rosa dos ventos */
            <pattern id={patternId} width="160" height="160" patternUnits="userSpaceOnUse">
              <circle cx="80" cy="80" r="38" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="4 4" />
              <path
                d="M80 28 L87 73 L132 80 L87 87 L80 132 L73 87 L28 80 L73 73 Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.1"
              />
              <path d="M56 56 L104 104 M104 56 L56 104" stroke="currentColor" strokeWidth="0.7" />
            </pattern>
          )}

          {context === 'personagens' && (
            /* Personagens: molduras */
            <pattern id={patternId} width="136" height="156" patternUnits="userSpaceOnUse">
              <rect x="18" y="16" width="100" height="124" rx="12" fill="none" stroke="currentColor" strokeWidth="1.1" />
              <rect x="26" y="24" width="84" height="108" rx="8" fill="none" stroke="currentColor" strokeWidth="0.7" strokeDasharray="5 4" />
              <circle cx="68" cy="64" r="14" fill="none" stroke="currentColor" strokeWidth="1" />
              <path d="M44 108 C44 92 92 92 92 108" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          )}

          {context === 'visual' && (
            /* Visual: grade de projeto */
            <pattern id={patternId} width="96" height="96" patternUnits="userSpaceOnUse">
              <path d="M96 0 H0 V96" fill="none" stroke="currentColor" strokeWidth="1" />
              <path d="M24 0 V96 M48 0 V96 M72 0 V96 M0 24 H96 M0 48 H96 M0 72 H96" fill="none" stroke="currentColor" strokeWidth="0.45" />
              <path d="M44 48 H52 M48 44 V52" stroke="currentColor" strokeWidth="1.2" />
            </pattern>
          )}

          {context === 'musico' && (
            /* Músico: pautas musicais e vinil */
            <pattern id={patternId} width="180" height="120" patternUnits="userSpaceOnUse">
              <path
                d="M0 24 H180 M0 32 H180 M0 40 H180 M0 48 H180 M0 56 H180"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.7"
              />
              <circle cx="134" cy="86" r="24" fill="none" stroke="currentColor" strokeWidth="1.1" />
              <circle cx="134" cy="86" r="15" fill="none" stroke="currentColor" strokeWidth="0.6" />
              <circle cx="134" cy="86" r="5" fill="none" stroke="currentColor" strokeWidth="1" />
              <circle cx="46" cy="40" r="4.5" fill="currentColor" />
              <path d="M50.5 40 V16 L66 20 V36" fill="none" stroke="currentColor" strokeWidth="1.2" />
              <circle cx="61.5" cy="36" r="4.5" fill="currentColor" />
            </pattern>
          )}

          {context === 'cinematico' && (
            /* Cinemático: película de filme */
            <pattern id={patternId} width="140" height="96" patternUnits="userSpaceOnUse">
              <rect x="6" y="10" width="128" height="76" rx="4" fill="none" stroke="currentColor" strokeWidth="1.1" />
              <rect x="26" y="18" width="88" height="60" rx="2" fill="none" stroke="currentColor" strokeWidth="0.8" />
              <rect x="11" y="18" width="9" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <rect x="11" y="43" width="9" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <rect x="11" y="68" width="9" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <rect x="120" y="18" width="9" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <rect x="120" y="43" width="9" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <rect x="120" y="68" width="9" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="0.9" />
            </pattern>
          )}

          {context === 'casual' && (
            /* Casual: ícones arcade/tabuleiro */
            <pattern id={patternId} width="144" height="144" patternUnits="userSpaceOnUse">
              <path d="M28 42 H48 M38 32 V52" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="62" cy="38" r="3" fill="currentColor" />
              <circle cx="70" cy="46" r="3" fill="currentColor" />
              <rect x="92" y="24" width="28" height="28" rx="6" fill="none" stroke="currentColor" strokeWidth="1.1" />
              <circle cx="100" cy="32" r="2" fill="currentColor" />
              <circle cx="112" cy="44" r="2" fill="currentColor" />
              <circle cx="106" cy="38" r="2" fill="currentColor" />
              <path d="M36 108 L46 88 L56 108 Z M94 94 H118 V118 H94 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          )}

          {context === 'base' && (
            /* Base / Início: grade Bento & bússola */
            <pattern id={patternId} width="144" height="144" patternUnits="userSpaceOnUse">
              <rect x="14" y="14" width="52" height="52" rx="10" fill="none" stroke="currentColor" strokeWidth="1" />
              <rect x="78" y="14" width="52" height="24" rx="7" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <rect x="78" y="46" width="52" height="20" rx="7" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <rect x="14" y="78" width="116" height="52" rx="10" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="4 4" />
              <circle cx="40" cy="40" r="8" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          )}

          {context === 'mapa_mental' && (
            /* Mapa Mental: nós conectados em constelação */
            <pattern id={patternId} width="144" height="144" patternUnits="userSpaceOnUse">
              <circle cx="32" cy="36" r="6" fill="none" stroke="currentColor" strokeWidth="1.2" />
              <circle cx="104" cy="28" r="5" fill="none" stroke="currentColor" strokeWidth="1.1" />
              <circle cx="72" cy="84" r="8" fill="none" stroke="currentColor" strokeWidth="1.3" />
              <circle cx="28" cy="116" r="4.5" fill="none" stroke="currentColor" strokeWidth="1" />
              <circle cx="118" cy="112" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.1" />
              <path d="M38 40 L65 78 M99 32 L78 77 M65 89 L32 113 M79 88 L113 108" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 3" />
            </pattern>
          )}

          {context === 'pontual' && (
            /* Pontual: grade pontilhada/relógio */
            <pattern id={patternId} width="128" height="128" patternUnits="userSpaceOnUse">
              <circle cx="16" cy="16" r="1.4" fill="currentColor" />
              <circle cx="48" cy="16" r="1.4" fill="currentColor" />
              <circle cx="80" cy="16" r="1.4" fill="currentColor" />
              <circle cx="112" cy="16" r="1.4" fill="currentColor" />
              <circle cx="16" cy="48" r="1.4" fill="currentColor" />
              <circle cx="16" cy="80" r="1.4" fill="currentColor" />
              <circle cx="16" cy="112" r="1.4" fill="currentColor" />
              <circle cx="80" cy="80" r="26" fill="none" stroke="currentColor" strokeWidth="1.1" />
              <path d="M80 64 V80 L92 86" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </pattern>
          )}
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
});
