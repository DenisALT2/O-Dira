import { useState } from 'react';
import type { MonsterSpecies } from '../../data/kanto151';

interface KantoSpriteProps {
  species: MonsterSpecies;
  size?: number;
  flip?: boolean;
  hit?: boolean;
  silhouetteOnly?: boolean;
  animateIdle?: boolean;
}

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

export function KantoSpriteRenderer({
  species,
  size = 96,
  flip = false,
  hit = false,
  silhouetteOnly = false,
  animateIdle = false,
}: KantoSpriteProps) {
  const uid = `ks_${species.id}_${size}_${flip ? 'f' : 'n'}`;
  const main = silhouetteOnly ? '#1E293B' : hit ? '#FFFFFF' : species.primaryColor;
  const sub = silhouetteOnly ? '#1E293B' : hit ? '#FEF08A' : species.secondaryColor;
  const eye = silhouetteOnly ? '#334155' : species.eyeColor;
  const ink = silhouetteOnly ? '#0F172A' : '#0B1120';
  const id = species.id;
  const [srcIdx, setSrcIdx] = useState(0);

  const pathSuffix =
    size >= 56
      ? `sprites/pokemon/other/official-artwork/${id}.png`
      : `sprites/pokemon/${id}.png`;
  const spriteUrls = [
    `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/${pathSuffix}`,
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/${pathSuffix}`,
  ];

  if (srcIdx < spriteUrls.length) {
    return (
      <img
        src={spriteUrls[srcIdx]}
        alt={species.name}
        width={size}
        height={size}
        onError={() => setSrcIdx((i) => i + 1)}
        className={`object-contain select-none shrink-0 ${animateIdle ? 'animate-bounce' : ''}`}
        style={{
          width: size,
          height: size,
          transform: flip ? 'scaleX(-1)' : undefined,
          filter: silhouetteOnly
            ? 'brightness(0) saturate(100%)'
            : hit
              ? 'brightness(2.2) contrast(1.2)'
              : 'drop-shadow(0 4px 8px rgba(0,0,0,0.4))',
        }}
      />
    );
  }
  const arch = species.silhouette;

  const isLegendary = species.dexNumber >= 144 && species.dexNumber !== 147 && species.dexNumber !== 148;
  const isFinalStage = !species.evolvesTo && species.baseHp + species.baseAtk + species.baseDef + species.baseSpd >= 295;

  const renderEyes = (lx: number, rx: number, y: number, r = 4.2, angry = false) => {
    if (silhouetteOnly) return null;
    return (
      <g>
        <ellipse cx={lx} cy={y} rx={r} ry={r * 1.1} fill="#FFFFFF" stroke={ink} strokeWidth="1.4" />
        <ellipse cx={rx} cy={y} rx={r} ry={r * 1.1} fill="#FFFFFF" stroke={ink} strokeWidth="1.4" />
        <circle cx={lx - 0.6} cy={y + 0.3} r={r * 0.56} fill={eye} />
        <circle cx={rx - 0.6} cy={y + 0.3} r={r * 0.56} fill={eye} />
        <circle cx={lx - 1.5} cy={y - 1.3} r={r * 0.25} fill="#FFFFFF" />
        <circle cx={rx - 1.5} cy={y - 1.3} r={r * 0.25} fill="#FFFFFF" />
        {angry && (
          <>
            <path d={`M ${lx - r} ${y - r} L ${lx + r} ${y - r * 0.2}`} stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
            <path d={`M ${rx + r} ${y - r} L ${rx - r} ${y - r * 0.2}`} stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
          </>
        )}
      </g>
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      role="img"
      aria-label={silhouetteOnly ? 'Pokémon desconhecido' : species.name}
      style={{
        transform: flip ? 'scaleX(-1)' : undefined,
        filter: hit
          ? 'brightness(1.5)'
          : silhouetteOnly
            ? undefined
            : 'drop-shadow(0 4px 6px rgba(0,0,0,0.34))',
      }}
      className={`shrink-0 transition-transform duration-150 ${animateIdle ? 'animate-[bounce_2.6s_ease-in-out_infinite]' : ''}`}
    >
      <defs>
        <radialGradient id={`${uid}_body`} cx="30%" cy="24%" r="78%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={silhouetteOnly ? 0 : 0.62} />
          <stop offset="26%" stopColor={main} />
          <stop offset="76%" stopColor={main} />
          <stop offset="100%" stopColor="#090D16" stopOpacity={silhouetteOnly ? 0 : 0.42} />
        </radialGradient>
        <radialGradient id={`${uid}_sub`} cx="30%" cy="22%" r="78%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={silhouetteOnly ? 0 : 0.52} />
          <stop offset="32%" stopColor={sub} />
          <stop offset="80%" stopColor={sub} />
          <stop offset="100%" stopColor="#090D16" stopOpacity={silhouetteOnly ? 0 : 0.36} />
        </radialGradient>
        <linearGradient id={`${uid}_flame`} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="50%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>
        <radialGradient id={`${uid}_aura`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={sub} stopOpacity="0.52" />
          <stop offset="65%" stopColor={main} stopOpacity="0.18" />
          <stop offset="100%" stopColor={sub} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Legendary / high-tier subtle aura */}
      {(isLegendary || id === 'gengar' || id === 'dragonite') && !silhouetteOnly && (
        <circle cx="64" cy="64" r="54" fill={`url(#${uid}_aura)`} />
      )}

      {/* Ground cast shadow */}
      <ellipse cx="64" cy="112" rx="35" ry="8.5" fill="rgba(0,0,0,0.38)" />

      {/* BESPOKE ICONIC PIKACHU / RAICHU */}
      {(id === 'pikachu' || id === 'raichu') ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
          {/* Lightning tail */}
          <path d="M 80 86 L 98 68 L 91 64 L 112 36 L 90 52 L 96 58 L 76 78 Z" fill={id === 'raichu' ? '#D97706' : `url(#${uid}_body)`} />
          {/* Ears with black tips */}
          <path d="M 46 42 L 32 12 L 54 32 Z" fill={`url(#${uid}_body)`} />
          <path d="M 32 12 L 42 20 L 38 26 Z" fill="#18181B" stroke="none" />
          <path d="M 82 42 L 98 14 L 74 32 Z" fill={`url(#${uid}_body)`} />
          <path d="M 98 14 L 88 21 L 91 27 Z" fill="#18181B" stroke="none" />
          {/* Body */}
          <ellipse cx="64" cy="78" rx="24" ry="26" fill={`url(#${uid}_body)`} />
          {id === 'raichu' && <ellipse cx="64" cy="82" rx="14" ry="15" fill="#FEF3C7" stroke="none" />}
          {/* Head */}
          <circle cx="64" cy="48" r="21" fill={`url(#${uid}_body)`} />
          {/* Electric cheeks */}
          {!silhouetteOnly && (
            <>
              <circle cx="48" cy="54" r="5" fill={id === 'raichu' ? '#FEF08A' : '#EF4444'} stroke="none" />
              <circle cx="80" cy="54" r="5" fill={id === 'raichu' ? '#FEF08A' : '#EF4444'} stroke="none" />
            </>
          )}
          {renderEyes(55, 73, 46, 3.8)}
          {!silhouetteOnly && (
            <path d="M 59 55 Q 64 59 69 55" fill="none" stroke={ink} strokeWidth="2" />
          )}
          {/* Paws & feet */}
          <ellipse cx="48" cy="74" rx="6" ry="9" fill={`url(#${uid}_body)`} />
          <ellipse cx="80" cy="74" rx="6" ry="9" fill={`url(#${uid}_body)`} />
          <ellipse cx="52" cy="104" rx="9" ry="5" fill={`url(#${uid}_body)`} />
          <ellipse cx="76" cy="104" rx="9" ry="5" fill={`url(#${uid}_body)`} />
        </g>
      ) : id === 'snorlax' ? (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <ellipse cx="64" cy="76" rx="40" ry="34" fill={`url(#${uid}_body)`} />
          <ellipse cx="64" cy="80" rx="28" ry="24" fill={`url(#${uid}_sub)`} stroke="none" />
          <polygon points="40,34 36,16 54,28" fill={`url(#${uid}_body)`} />
          <polygon points="88,34 92,16 74,28" fill={`url(#${uid}_body)`} />
          <circle cx="64" cy="42" r="22" fill={`url(#${uid}_body)`} />
          <ellipse cx="64" cy="46" rx="16" ry="13" fill={`url(#${uid}_sub)`} stroke="none" />
          {!silhouetteOnly && (
            <>
              <path d="M 52 44 L 60 44 M 68 44 L 76 44" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
              <path d="M 56 52 Q 64 56 72 52" fill="none" stroke={ink} strokeWidth="2.2" />
            </>
          )}
          <ellipse cx="26" cy="76" rx="11" ry="16" fill={`url(#${uid}_body)`} />
          <ellipse cx="102" cy="76" rx="11" ry="16" fill={`url(#${uid}_body)`} />
          <ellipse cx="44" cy="106" rx="14" ry="9" fill={`url(#${uid}_sub)`} />
          <ellipse cx="84" cy="106" rx="14" ry="9" fill={`url(#${uid}_sub)`} />
        </g>
      ) : arch === 'bulb' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          {/* Dorsal bulb or blooming flower */}
          {id === 'bulbasaur' ? (
            <path d="M 46 56 Q 44 20 72 18 Q 98 22 92 58 Z" fill={`url(#${uid}_sub)`} />
          ) : (
            <g>
              <path d="M 38 52 Q 64 26 98 52 Q 68 62 38 52 Z" fill="#16A34A" />
              <circle cx="68" cy="34" r={id === 'venusaur' ? 20 : 14} fill={`url(#${uid}_sub)`} />
              <circle cx="68" cy="34" r="7" fill="#FDE047" stroke="none" />
            </g>
          )}
          <ellipse cx="64" cy="76" rx="34" ry="24" fill={`url(#${uid}_body)`} />
          {!silhouetteOnly && (
            <>
              <ellipse cx="78" cy="72" rx="6" ry="4" fill="#0F766E" opacity="0.45" stroke="none" />
              <ellipse cx="52" cy="84" rx="5" ry="3.5" fill="#0F766E" opacity="0.45" stroke="none" />
            </>
          )}
          {/* Head */}
          <ellipse cx="42" cy="64" rx="22" ry="19" fill={`url(#${uid}_body)`} />
          <polygon points="28,48 24,36 38,44" fill={`url(#${uid}_body)`} />
          <polygon points="52,46 58,34 62,48" fill={`url(#${uid}_body)`} />
          {renderEyes(33, 50, 62, 4.4)}
          {!silhouetteOnly && <path d="M 31 74 Q 42 79 52 74" fill="none" stroke={ink} strokeWidth="2.2" />}
          <rect x="30" y="92" width="14" height="16" rx="6" fill={`url(#${uid}_body)`} />
          <rect x="52" y="94" width="14" height="15" rx="6" fill={`url(#${uid}_body)`} />
          <rect x="78" y="92" width="14" height="16" rx="6" fill={`url(#${uid}_body)`} />
        </g>
      ) : arch === 'lizard' || arch === 'dragon' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          {/* Dragon wings for Charizard, Dragonite, Aerodactyl */}
          {arch === 'dragon' && (
            <>
              <path d="M 48 56 Q 8 20 14 70 Q 32 66 48 74 Z" fill={`url(#${uid}_sub)`} />
              <path d="M 80 56 Q 120 20 114 70 Q 96 66 80 74 Z" fill={`url(#${uid}_sub)`} />
            </>
          )}
          {/* Tail + flame for fire lizards/dragons */}
          <path d="M 78 88 Q 108 88 106 58 Q 98 74 78 78 Z" fill={`url(#${uid}_body)`} />
          {species.type === 'Fogo' && !silhouetteOnly && (
            <path d="M 106 60 Q 96 42 108 26 Q 120 44 106 60 Z" fill={`url(#${uid}_flame)`} stroke="#9A3412" strokeWidth="1.6" />
          )}
          {/* Torso */}
          <ellipse cx="62" cy="76" rx="24" ry="26" fill={`url(#${uid}_body)`} />
          <ellipse cx="58" cy="80" rx="14" ry="17" fill="#FEF3C7" stroke="none" opacity={silhouetteOnly ? 0 : 0.92} />
          {/* Head */}
          <ellipse cx="56" cy="40" rx="20" ry="18" fill={`url(#${uid}_body)`} />
          {(arch === 'dragon' || id === 'charmeleon') && (
            <>
              <polygon points="44,24 38,10 52,22" fill={`url(#${uid}_body)`} />
              <polygon points="64,24 74,10 68,26" fill={`url(#${uid}_body)`} />
            </>
          )}
          {renderEyes(47, 64, 38, 4.2, id !== 'charmander' && id !== 'dragonite')}
          {!silhouetteOnly && <path d="M 45 49 Q 55 54 64 49" fill="none" stroke={ink} strokeWidth="2" />}
          <ellipse cx="46" cy="102" rx="10" ry="7" fill={`url(#${uid}_body)`} />
          <ellipse cx="74" cy="102" rx="10" ry="7" fill={`url(#${uid}_body)`} />
        </g>
      ) : arch === 'turtle' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          {/* Curled water tail */}
          <path d="M 88 86 Q 114 78 106 56 Q 94 54 96 66 Q 102 68 88 76 Z" fill={`url(#${uid}_body)`} />
          {/* Shell */}
          <ellipse cx="70" cy="72" rx="28" ry="27" fill={`url(#${uid}_sub)`} />
          <ellipse cx="62" cy="74" rx="20" ry="22" fill="#FEF3C7" opacity={silhouetteOnly ? 0 : 0.88} stroke="none" />
          {/* Blastoise water cannons */}
          {id === 'blastoise' && (
            <>
              <rect x="46" y="34" width="10" height="20" rx="3" fill="#94A3B8" transform="rotate(-24 51 44)" />
              <rect x="82" y="34" width="10" height="20" rx="3" fill="#94A3B8" transform="rotate(24 87 44)" />
            </>
          )}
          {/* Head */}
          <circle cx="48" cy="46" r="19" fill={`url(#${uid}_body)`} />
          {renderEyes(40, 56, 44, 4.3, id === 'blastoise')}
          {!silhouetteOnly && <path d="M 40 55 Q 48 60 56 55" fill="none" stroke={ink} strokeWidth="2" />}
          <ellipse cx="48" cy="100" rx="10" ry="7" fill={`url(#${uid}_body)`} />
          <ellipse cx="76" cy="100" rx="10" ry="7" fill={`url(#${uid}_body)`} />
        </g>
      ) : arch === 'bird' || arch === 'legend_bird' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          {/* Swept wings */}
          <path d="M 46 66 Q 6 24 14 74 Q 28 84 48 76 Z" fill={arch === 'legend_bird' ? `url(#${uid}_sub)` : `url(#${uid}_body)`} />
          <path d="M 82 66 Q 122 24 114 74 Q 100 84 80 76 Z" fill={arch === 'legend_bird' ? `url(#${uid}_sub)` : `url(#${uid}_body)`} />
          {/* Tail plumes */}
          <path d="M 54 90 L 42 114 L 64 102 L 86 114 L 74 90 Z" fill={`url(#${uid}_sub)`} />
          {/* Body */}
          <ellipse cx="64" cy="68" rx="22" ry="26" fill={`url(#${uid}_body)`} />
          <ellipse cx="64" cy="74" rx="13" ry="16" fill={`url(#${uid}_sub)`} stroke="none" />
          {/* Head Crest */}
          <path d="M 52 38 L 64 14 L 76 38 Z" fill={`url(#${uid}_sub)`} />
          <circle cx="64" cy="46" r="17" fill={`url(#${uid}_body)`} />
          {renderEyes(56, 72, 44, 3.8, arch === 'legend_bird')}
          <polygon points="59,51 69,51 64,61" fill="#F59E0B" />
        </g>
      ) : arch === 'ghost' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path
            d="M 28 74 Q 26 24 64 24 Q 102 24 100 74 L 106 104 L 86 92 L 64 106 L 42 92 L 22 104 Z"
            fill={`url(#${uid}_body)`}
          />
          <polygon points="34,36 24,14 48,28" fill={`url(#${uid}_body)`} />
          <polygon points="94,36 104,14 80,28" fill={`url(#${uid}_body)`} />
          {!silhouetteOnly && (
            <>
              <path d="M 40 52 L 58 60 L 42 66 Z" fill={eye} stroke={ink} strokeWidth="1.5" />
              <path d="M 88 52 L 70 60 L 86 66 Z" fill={eye} stroke={ink} strokeWidth="1.5" />
              <path d="M 42 74 Q 64 90 86 74 Q 64 80 42 74 Z" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
            </>
          )}
        </g>
      ) : arch === 'mew' ? (
        <g stroke={ink} strokeWidth="2.4" strokeLinejoin="round">
          {/* Flowing psychic tail */}
          <path
            d="M 76 86 Q 112 96 108 54 Q 104 20 82 28"
            fill="none"
            stroke={id === 'mewtwo' ? sub : main}
            strokeWidth="8"
            strokeLinecap="round"
          />
          <ellipse cx="60" cy="74" rx="20" ry="25" fill={`url(#${uid}_body)`} />
          {id === 'mewtwo' && (
            <ellipse cx="60" cy="78" rx="13" ry="15" fill={`url(#${uid}_sub)`} stroke="none" />
          )}
          <polygon points="44,32 36,14 54,26" fill={`url(#${uid}_body)`} />
          <polygon points="74,32 82,14 64,26" fill={`url(#${uid}_body)`} />
          <circle cx="59" cy="40" r="18" fill={`url(#${uid}_body)`} />
          {renderEyes(51, 67, 40, 4.4, id === 'mewtwo')}
          <ellipse cx="48" cy="100" rx="8" ry="10" fill={`url(#${uid}_body)`} />
          <ellipse cx="72" cy="100" rx="8" ry="10" fill={`url(#${uid}_body)`} />
        </g>
      ) : arch === 'serpent' || arch === 'snake' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path
            d="M 96 96 C 110 70 76 82 80 58 C 84 36 44 46 46 34"
            fill="none"
            stroke={main}
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d="M 96 96 C 110 70 76 82 80 58 C 84 36 44 46 46 34"
            fill="none"
            stroke={sub}
            strokeWidth="8"
            strokeDasharray="6 10"
            strokeLinecap="round"
            opacity={silhouetteOnly ? 0 : 0.85}
          />
          <ellipse cx="44" cy="36" rx="18" ry="15" fill={`url(#${uid}_body)`} />
          {renderEyes(36, 51, 34, 4, true)}
          {!silhouetteOnly && <path d="M 30 46 L 22 52 M 30 46 L 26 55" stroke="#EF4444" strokeWidth="2" />}
        </g>
      ) : arch === 'orb' ? (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <circle cx="64" cy="64" r="36" fill={`url(#${uid}_sub)`} />
          <path d="M 28 64 A 36 36 0 0 1 100 64 Z" fill={`url(#${uid}_body)`} />
          <line x1="28" y1="64" x2="100" y2="64" stroke={ink} strokeWidth="3" />
          {renderEyes(50, 78, 54, 4.4, true)}
          {!silhouetteOnly && <path d="M 48 76 Q 64 84 80 76" fill="none" stroke={ink} strokeWidth="2.4" />}
        </g>
      ) : arch === 'star' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <polygon
            points="64,14 78,46 112,48 86,70 94,104 64,86 34,104 42,70 16,48 50,46"
            fill={`url(#${uid}_body)`}
          />
          <circle cx="64" cy="64" r="14" fill="#FACC15" />
          <circle cx="64" cy="64" r="8" fill={sub} />
        </g>
      ) : arch === 'golem' || arch === 'fossil' ? (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <polygon points="34,38 64,20 94,38 100,78 80,104 48,104 28,78" fill={`url(#${uid}_body)`} />
          <polygon points="46,42 64,30 82,42 74,64 54,64" fill={`url(#${uid}_sub)`} />
          {renderEyes(50, 78, 54, 4.6, true)}
          <rect x="14" y="54" width="16" height="28" rx="6" fill={`url(#${uid}_body)`} />
          <rect x="98" y="54" width="16" height="28" rx="6" fill={`url(#${uid}_body)`} />
        </g>
      ) : arch === 'fish' || arch === 'seal' || arch === 'tadpole' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M 86 68 L 116 44 L 108 68 L 116 92 Z" fill={`url(#${uid}_sub)`} />
          <path d="M 52 38 L 64 16 L 78 38 Z" fill={`url(#${uid}_sub)`} />
          <ellipse cx="58" cy="68" rx="32" ry="26" fill={`url(#${uid}_body)`} />
          {arch === 'tadpole' && !silhouetteOnly && (
            <path d="M 48 74 Q 58 62 68 74 Q 58 84 52 74" fill="none" stroke={ink} strokeWidth="2.5" />
          )}
          {renderEyes(44, 62, 58, 4.4)}
          {!silhouetteOnly && <ellipse cx="38" cy="74" rx="5" ry="3.5" fill="#F472B6" stroke={ink} strokeWidth="1.5" />}
        </g>
      ) : arch === 'winged_bug' || arch === 'bat' ? (
        <g stroke={ink} strokeWidth="2.5" strokeLinejoin="round">
          <ellipse cx="34" cy="54" rx="24" ry="18" fill={`url(#${uid}_sub)`} transform="rotate(-18 34 54)" />
          <ellipse cx="94" cy="54" rx="24" ry="18" fill={`url(#${uid}_sub)`} transform="rotate(18 94 54)" />
          <ellipse cx="38" cy="80" rx="16" ry="12" fill={`url(#${uid}_sub)`} transform="rotate(12 38 80)" />
          <ellipse cx="90" cy="80" rx="16" ry="12" fill={`url(#${uid}_sub)`} transform="rotate(-12 90 80)" />
          <ellipse cx="64" cy="68" rx="17" ry="24" fill={`url(#${uid}_body)`} />
          <circle cx="64" cy="44" r="14" fill={`url(#${uid}_body)`} />
          {renderEyes(57, 71, 44, 4.4)}
        </g>
      ) : arch === 'plant' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M 64 44 Q 32 10 22 34 Q 44 48 64 46 Z" fill={`url(#${uid}_sub)`} />
          <path d="M 64 44 Q 96 10 106 34 Q 84 48 64 46 Z" fill={`url(#${uid}_sub)`} />
          <path d="M 64 42 Q 52 8 64 12 Q 76 8 64 42 Z" fill={`url(#${uid}_sub)`} />
          <ellipse cx="64" cy="74" rx="28" ry="26" fill={`url(#${uid}_body)`} />
          {renderEyes(52, 76, 68, 4.5)}
          {!silhouetteOnly && <path d="M 56 80 Q 64 86 72 80" fill="none" stroke={ink} strokeWidth="2.2" />}
          <ellipse cx="48" cy="102" rx="10" ry="6" fill={`url(#${uid}_body)`} />
          <ellipse cx="80" cy="102" rx="10" ry="6" fill={`url(#${uid}_body)`} />
        </g>
      ) : arch === 'fox' || arch === 'dog' || arch === 'cat' || arch === 'horse' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          {/* Tail / Flame mane */}
          <path d="M 84 82 Q 116 64 106 34 Q 92 48 80 68 Z" fill={`url(#${uid}_sub)`} />
          <ellipse cx="60" cy="78" rx="28" ry="20" fill={`url(#${uid}_body)`} />
          {/* Fluffy collar */}
          <ellipse cx="48" cy="64" rx="17" ry="13" fill={`url(#${uid}_sub)`} />
          {/* Ears */}
          <polygon points="34,42 26,14 48,30" fill={`url(#${uid}_body)`} />
          <polygon points="62,40 72,14 52,30" fill={`url(#${uid}_body)`} />
          <circle cx="48" cy="46" r="19" fill={`url(#${uid}_body)`} />
          {renderEyes(40, 56, 44, 4.1)}
          {!silhouetteOnly && <path d="M 44 54 Q 48 58 52 54" fill="none" stroke={ink} strokeWidth="2" />}
          <rect x="38" y="92" width="10" height="16" rx="5" fill={`url(#${uid}_body)`} />
          <rect x="70" y="92" width="10" height="16" rx="5" fill={`url(#${uid}_body)`} />
        </g>
      ) : arch === 'magnet' ? (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M 18 46 H 38 V 82 H 18" fill="none" stroke="#94A3B8" strokeWidth="10" strokeLinecap="round" />
          <path d="M 110 46 H 90 V 82 H 110" fill="none" stroke="#94A3B8" strokeWidth="10" strokeLinecap="round" />
          <rect x="12" y="40" width="10" height="12" fill="#EF4444" />
          <rect x="12" y="76" width="10" height="12" fill="#3B82F6" />
          <rect x="106" y="40" width="10" height="12" fill="#3B82F6" />
          <rect x="106" y="76" width="10" height="12" fill="#EF4444" />
          <circle cx="64" cy="64" r="26" fill={`url(#${uid}_body)`} />
          <circle cx="64" cy="64" r="12" fill="#FFFFFF" />
          <circle cx="64" cy="64" r="5" fill={ink} />
        </g>
      ) : (
        /* General expressive biped / cute / crab / shell / worm / psychic / rodent / duck / egg / sludge */
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          {/* Crest or ears */}
          {arch !== 'sludge' && arch !== 'egg' && arch !== 'cocoon' && (
            <>
              <polygon points="42,38 32,16 54,30" fill={`url(#${uid}_sub)`} />
              <polygon points="86,38 96,16 74,30" fill={`url(#${uid}_sub)`} />
            </>
          )}
          {/* Main body */}
          <ellipse
            cx="64"
            cy={arch === 'round_cute' || arch === 'egg' ? 66 : 74}
            rx={arch === 'round_cute' ? 34 : 26}
            ry={arch === 'round_cute' ? 32 : 26}
            fill={`url(#${uid}_body)`}
          />
          <ellipse
            cx="64"
            cy={arch === 'round_cute' ? 74 : 78}
            rx="16"
            ry="15"
            fill={`url(#${uid}_sub)`}
            stroke="none"
            opacity={silhouetteOnly ? 0 : 0.85}
          />
          {arch !== 'round_cute' && arch !== 'egg' && arch !== 'sludge' && arch !== 'cocoon' && (
            <circle cx="64" cy="44" r="19" fill={`url(#${uid}_body)`} />
          )}
          {renderEyes(
            54,
            74,
            arch === 'round_cute' || arch === 'egg' || arch === 'sludge' || arch === 'cocoon' ? 58 : 42,
            4.3,
            isFinalStage
          )}
          {!silhouetteOnly && (
            <path
              d={
                arch === 'round_cute'
                  ? 'M 57 70 Q 64 76 71 70'
                  : 'M 57 52 Q 64 56 71 52'
              }
              fill="none"
              stroke={ink}
              strokeWidth="2.2"
            />
          )}
          {arch !== 'sludge' && arch !== 'cocoon' && arch !== 'egg' && (
            <>
              <ellipse cx="48" cy="102" rx="10" ry="6.5" fill={`url(#${uid}_body)`} />
              <ellipse cx="80" cy="102" rx="10" ry="6.5" fill={`url(#${uid}_body)`} />
            </>
          )}
        </g>
      )}
    </svg>
  );
}
