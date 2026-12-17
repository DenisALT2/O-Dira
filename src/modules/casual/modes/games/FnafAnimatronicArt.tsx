import React from 'react';
import type { AnimatronicId, PizzeriaThemeId, PizzeriaTileType } from '../../../../shared/utils/fnafLogic';
import { PIZZERIA_THEMES } from '../../../../shared/utils/fnafLogic';

interface PortraitProps {
  id: AnimatronicId;
  className?: string;
  scare?: boolean;
}

/**
 * Distinct, high-contrast vector portraits for all 12 UCN animatronics.
 * Used in the UCN roster grid, live camera feeds, door reveals, and animated jumpscares.
 */
export const FnafAnimatronicPortrait: React.FC<PortraitProps> = ({
  id,
  className = 'w-full h-full',
  scare = false,
}) => {
  const glow = scare ? 1 : 0.85;

  switch (id) {
    case 'freddy':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`fg-freddy-${scare ? 's' : 'n'}`} cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#9a5c28" />
              <stop offset="65%" stopColor="#5c3012" />
              <stop offset="100%" stopColor="#261105" />
            </radialGradient>
          </defs>
          <rect width="160" height="160" fill="#0d0907" />
          {/* Ears */}
          <circle cx="38" cy="48" r="19" fill="#5c3012" stroke="#1e0f05" strokeWidth="3" />
          <circle cx="38" cy="48" r="10" fill="#2e1608" />
          <circle cx="122" cy="48" r="19" fill="#5c3012" stroke="#1e0f05" strokeWidth="3" />
          <circle cx="122" cy="48" r="10" fill="#2e1608" />
          {/* Top Hat */}
          <rect x="61" y="10" width="38" height="28" rx="3" fill="#18181b" stroke="#09090b" strokeWidth="2" />
          <rect x="49" y="34" width="62" height="8" rx="3" fill="#27272a" />
          <rect x="61" y="29" width="38" height="5" fill="#991b1b" />
          {/* Head */}
          <rect x="36" y="42" width="88" height="84" rx="30" fill={`url(#fg-freddy-${scare ? 's' : 'n'})`} stroke="#1a0d05" strokeWidth="3" />
          {/* Snout */}
          <ellipse cx="80" cy="96" rx="32" ry="20" fill="#b47842" stroke="#2c1608" strokeWidth="2" />
          <ellipse cx="80" cy="84" rx="13" ry="8" fill="#111111" />
          {/* Eye Sockets */}
          <ellipse cx="59" cy="70" rx="14" ry="11" fill="#060606" />
          <ellipse cx="101" cy="70" rx="14" ry="11" fill="#060606" />
          <circle cx="59" cy="70" r={scare ? 5.5 : 4.2} fill={scare ? '#fef08a' : '#38bdf8'} opacity={glow} />
          <circle cx="101" cy="70" r={scare ? 5.5 : 4.2} fill={scare ? '#fef08a' : '#38bdf8'} opacity={glow} />
          <circle cx="59" cy="70" r="1.8" fill="#ffffff" />
          <circle cx="101" cy="70" r="1.8" fill="#ffffff" />
          {/* Brows */}
          <path d="M44 57 Q59 50 72 58" stroke="#1c0d04" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M88 58 Q101 50 116 57" stroke="#1c0d04" strokeWidth="5" fill="none" strokeLinecap="round" />
          {/* Jaw & Teeth */}
          <rect x="52" y="108" width="56" height={scare ? 26 : 16} rx="8" fill="#09090b" stroke="#2e1608" strokeWidth="2" />
          {[58, 68, 78, 88, 98].map((tx) => (
            <rect key={tx} x={tx} y="109" width="7" height="8" rx="1.5" fill="#e7e5e4" />
          ))}
          {scare && [60, 70, 80, 90, 98].map((tx) => (
            <rect key={`b${tx}`} x={tx} y="125" width="7" height="8" rx="1.5" fill="#d6d3d1" />
          ))}
          {/* Bowtie */}
          <polygon points="80,141 61,132 61,150" fill="#18181b" />
          <polygon points="80,141 99,132 99,150" fill="#18181b" />
          <circle cx="80" cy="141" r="5" fill="#27272a" />
        </svg>
      );

    case 'bonnie':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="fg-bonnie" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="65%" stopColor="#3730a3" />
              <stop offset="100%" stopColor="#17143a" />
            </radialGradient>
          </defs>
          <rect width="160" height="160" fill="#0a0914" />
          {/* Articulated Rabbit Ears */}
          <rect x="44" y="8" width="22" height="50" rx="10" fill="#3730a3" stroke="#151238" strokeWidth="3" />
          <rect x="50" y="16" width="10" height="32" rx="5" fill="#818cf8" opacity="0.45" />
          <rect x="94" y="6" width="22" height="52" rx="10" transform="rotate(9 105 34)" fill="#3730a3" stroke="#151238" strokeWidth="3" />
          <rect x="100" y="16" width="10" height="32" rx="5" transform="rotate(9 105 34)" fill="#818cf8" opacity="0.45" />
          {/* Head */}
          <rect x="38" y="48" width="84" height="82" rx="28" fill="url(#fg-bonnie)" stroke="#151238" strokeWidth="3" />
          {/* Muzzle */}
          <ellipse cx="80" cy="99" rx="31" ry="18" fill="#a5b4fc" opacity="0.88" />
          <polygon points="80,82 70,92 90,92" fill="#111111" />
          {/* Sockets */}
          <ellipse cx="60" cy="74" rx="13" ry="11" fill="#05050a" />
          <ellipse cx="100" cy="74" rx="13" ry="11" fill="#05050a" />
          <circle cx="60" cy="74" r={scare ? 5.5 : 4.2} fill="#ef4444" opacity={glow} />
          <circle cx="100" cy="74" r={scare ? 5.5 : 4.2} fill="#ef4444" opacity={glow} />
          <circle cx="60" cy="74" r="1.6" fill="#fff" />
          <circle cx="100" cy="74" r="1.6" fill="#fff" />
          {/* Jaw */}
          <rect x="52" y="110" width="56" height={scare ? 24 : 15} rx="7" fill="#07070c" />
          {[58, 68, 78, 88, 98].map((tx) => (
            <rect key={tx} x={tx} y="111" width="7" height="8" rx="1" fill="#f1f5f9" />
          ))}
          {/* Red Bowtie */}
          <polygon points="80,143 60,134 60,152" fill="#dc2626" />
          <polygon points="80,143 100,134 100,152" fill="#dc2626" />
          <circle cx="80" cy="143" r="5" fill="#991b1b" />
        </svg>
      );

    case 'chica':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="fg-chica" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#facc15" />
              <stop offset="68%" stopColor="#ca8a04" />
              <stop offset="100%" stopColor="#422006" />
            </radialGradient>
          </defs>
          <rect width="160" height="160" fill="#100d05" />
          {/* Feather tuft */}
          <path d="M72 34 L80 14 L88 34 M64 38 L66 20 L76 36 M96 38 L94 20 L84 36" fill="#eab308" stroke="#422006" strokeWidth="2" />
          {/* Head */}
          <circle cx="80" cy="82" r="46" fill="url(#fg-chica)" stroke="#3f2704" strokeWidth="3" />
          {/* Eyes */}
          <circle cx="60" cy="70" r="13" fill="#09090b" />
          <circle cx="100" cy="70" r="13" fill="#09090b" />
          <circle cx="60" cy="70" r={scare ? 5.5 : 4.5} fill="#d946ef" opacity={glow} />
          <circle cx="100" cy="70" r={scare ? 5.5 : 4.5} fill="#d946ef" opacity={glow} />
          <circle cx="60" cy="70" r="1.8" fill="#ffffff" />
          <circle cx="100" cy="70" r="1.8" fill="#ffffff" />
          {/* Orange Beak */}
          <path d="M54 92 Q80 76 106 92 L98 106 Q80 112 62 106 Z" fill="#f97316" stroke="#7c2d12" strokeWidth="2.5" />
          <rect x="59" y="102" width="42" height={scare ? 20 : 12} rx="6" fill="#180b04" />
          {[64, 72, 80, 88, 94].map((tx) => (
            <rect key={tx} x={tx} y="103" width="5" height="7" rx="1" fill="#f5f5f4" />
          ))}
          {/* Bib */}
          <path d="M44 134 Q80 122 116 134 L112 158 L48 158 Z" fill="#f8fafc" stroke="#ca8a04" strokeWidth="2" />
          <text x="80" y="149" textAnchor="middle" fontSize="10" fontWeight="900" fill="#ca8a04">LET&apos;S EAT!</text>
        </svg>
      );

    case 'foxy':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="fg-foxy" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="68%" stopColor="#7f1d1d" />
              <stop offset="100%" stopColor="#280707" />
            </radialGradient>
          </defs>
          <rect width="160" height="160" fill="#120607" />
          {/* Fox Ears */}
          <polygon points="36,56 44,14 68,46" fill="#991b1b" stroke="#280707" strokeWidth="3" />
          <polygon points="124,56 116,14 92,46" fill="#991b1b" stroke="#280707" strokeWidth="3" />
          {/* Head */}
          <path d="M36 68 Q40 40 80 42 Q120 40 124 68 L114 114 Q80 132 46 114 Z" fill="url(#fg-foxy)" stroke="#280707" strokeWidth="3" />
          {/* Eye Patch (Right) & Glowing Yellow Eye (Left) */}
          <line x1="40" y1="54" x2="120" y2="78" stroke="#18181b" strokeWidth="5" />
          <ellipse cx="101" cy="72" rx="15" ry="12" fill="#09090b" stroke="#27272a" strokeWidth="2" />
          <ellipse cx="59" cy="70" rx="13" ry="10" fill="#050505" />
          <circle cx="59" cy="70" r={scare ? 5.5 : 4.2} fill="#facc15" opacity={glow} />
          <circle cx="59" cy="70" r="1.6" fill="#fff" />
          {/* Long Snout & Sharp Teeth */}
          <path d="M52 94 Q80 80 108 94 L100 110 L60 110 Z" fill="#fca5a5" opacity="0.72" />
          <ellipse cx="80" cy="88" rx="10" ry="6" fill="#09090b" />
          <rect x="52" y="108" width="56" height={scare ? 26 : 16} rx="6" fill="#09090b" />
          {[56, 66, 76, 86, 96].map((tx, idx) => (
            <polygon
              key={tx}
              points={`${tx},109 ${tx + 4},121 ${tx + 8},109`}
              fill={idx === 2 ? '#facc15' : '#f5f5f4'}
            />
          ))}
        </svg>
      );

    case 'golden_freddy':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="fg-golden" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="65%" stopColor="#92400e" />
              <stop offset="100%" stopColor="#261303" />
            </radialGradient>
          </defs>
          <rect width="160" height="160" fill="#090703" />
          <circle cx="38" cy="48" r="19" fill="#92400e" stroke="#1f1004" strokeWidth="3" />
          <circle cx="122" cy="48" r="19" fill="#92400e" stroke="#1f1004" strokeWidth="3" />
          <rect x="61" y="10" width="38" height="27" rx="3" fill="#111111" />
          <rect x="49" y="34" width="62" height="7" rx="3" fill="#18181b" />
          <rect x="36" y="42" width="88" height="86" rx="30" fill="url(#fg-golden)" stroke="#1f1004" strokeWidth="3" />
          <ellipse cx="80" cy="98" rx="32" ry="20" fill="#fde68a" opacity="0.72" />
          <ellipse cx="80" cy="85" rx="13" ry="8" fill="#0a0a0a" />
          {/* Hollow pitch-black eye sockets with tiny white pinpricks */}
          <ellipse cx="59" cy="70" rx="15" ry="12" fill="#000000" />
          <ellipse cx="101" cy="70" rx="15" ry="12" fill="#000000" />
          <circle cx="59" cy="70" r={scare ? 3.2 : 2.1} fill="#ffffff" />
          <circle cx="101" cy="70" r={scare ? 3.2 : 2.1} fill="#ffffff" />
          {/* Hanging jaw */}
          <rect x="48" y="108" width="64" height={scare ? 30 : 20} rx="9" fill="#000000" />
          {[56, 66, 76, 86, 96].map((tx) => (
            <rect key={tx} x={tx} y="109" width="7" height="8" rx="1" fill="#fef3c7" />
          ))}
          <text x="80" y="152" textAnchor="middle" fontSize="11" fontWeight="900" fill="#f59e0b" letterSpacing="3">IT&apos;S ME</text>
        </svg>
      );

    case 'puppet':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <rect width="160" height="160" fill="#07050c" />
          {/* Dark hood/head */}
          <ellipse cx="80" cy="82" rx="44" ry="56" fill="#0f0c18" />
          {/* White Porcelain Mask */}
          <path d="M44 64 Q44 30 80 30 Q116 30 116 64 Q116 112 80 132 Q44 112 44 64 Z" fill="#f8fafc" stroke="#1e1b4b" strokeWidth="3" />
          {/* Purple tear streaks */}
          <path d="M56 76 L54 106 L64 102 L65 76 Z" fill="#7e22ce" />
          <path d="M104 76 L106 106 L96 102 L95 76 Z" fill="#7e22ce" />
          {/* Hollow eyes */}
          <ellipse cx="60" cy="68" rx="10" ry="9" fill="#020617" />
          <ellipse cx="100" cy="68" rx="10" ry="9" fill="#020617" />
          {scare && (
            <>
              <circle cx="60" cy="68" r="2.8" fill="#e9d5ff" />
              <circle cx="100" cy="68" r="2.8" fill="#e9d5ff" />
            </>
          )}
          {/* Red rosy cheeks */}
          <circle cx="49" cy="88" r="8" fill="#dc2626" />
          <circle cx="111" cy="88" r="8" fill="#dc2626" />
          {/* Wide lipstick grin */}
          <path d="M56 104 Q80 124 104 104 Q80 112 56 104 Z" fill="#020617" stroke="#dc2626" strokeWidth="4" />
        </svg>
      );

    case 'springtrap':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="fg-spring" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#84a93c" />
              <stop offset="65%" stopColor="#4d6321" />
              <stop offset="100%" stopColor="#1b240b" />
            </radialGradient>
          </defs>
          <rect width="160" height="160" fill="#090d06" />
          {/* Broken & bent rabbit ears */}
          <rect x="44" y="10" width="20" height="44" rx="8" fill="#4d6321" stroke="#1b240b" strokeWidth="3" />
          <path d="M98 48 L104 20 L118 28 L112 50 Z" fill="#4d6321" stroke="#1b240b" strokeWidth="3" />
          <line x1="108" y1="22" x2="114" y2="10" stroke="#71717a" strokeWidth="3" />
          {/* Withered Head */}
          <rect x="38" y="44" width="84" height="86" rx="26" fill="url(#fg-spring)" stroke="#1b240b" strokeWidth="3" />
          {/* Damage cracks / exposed dark metal */}
          <polygon points="46,56 60,52 54,66" fill="#18181b" />
          <polygon points="104,96 118,90 114,108" fill="#271414" />
          {/* Sunken ghostly eyes */}
          <circle cx="60" cy="72" r="13" fill="#050705" />
          <circle cx="100" cy="72" r="13" fill="#050705" />
          <circle cx="60" cy="72" r={scare ? 5 : 3.8} fill="#d9f99d" opacity={glow} />
          <circle cx="100" cy="72" r={scare ? 5 : 3.8} fill="#d9f99d" opacity={glow} />
          <circle cx="60" cy="72" r="1.5" fill="#111" />
          <circle cx="100" cy="72" r="1.5" fill="#111" />
          {/* Rotting Grin */}
          <ellipse cx="80" cy="96" rx="28" ry="15" fill="#6d8731" />
          <ellipse cx="80" cy="86" rx="10" ry="6" fill="#111111" />
          <rect x="50" y="104" width="60" height={scare ? 26 : 18} rx="7" fill="#140909" />
          {[54, 63, 72, 81, 90, 99].map((tx) => (
            <rect key={tx} x={tx} y="106" width="6" height="9" rx="1" fill="#d9d2a6" />
          ))}
        </svg>
      );

    case 'mangle':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <rect width="160" height="160" fill="#100712" />
          {/* Tangled Endo Wires & Second Endo Head */}
          <path d="M20 130 Q50 96 140 120 M16 50 Q65 95 144 46" stroke="#52525b" strokeWidth="5" fill="none" />
          <circle cx="122" cy="112" r="16" fill="#3f3f46" stroke="#18181b" strokeWidth="2" />
          <circle cx="118" cy="110" r="4" fill="#facc15" />
          {/* Fox Ears */}
          <polygon points="34,54 44,14 68,46" fill="#f8fafc" stroke="#db2777" strokeWidth="3" />
          <polygon points="122,54 114,14 90,46" fill="#f8fafc" stroke="#db2777" strokeWidth="3" />
          {/* Porcelain Fox Head */}
          <path d="M36 66 Q40 40 78 42 Q116 40 120 66 L110 112 Q78 128 46 112 Z" fill="#f8fafc" stroke="#3f3f46" strokeWidth="2.5" />
          {/* Cheeks & Lipstick */}
          <circle cx="48" cy="90" r="8" fill="#ec4899" />
          <circle cx="108" cy="90" r="8" fill="#ec4899" />
          {/* One empty socket, one glowing amber eye */}
          <ellipse cx="60" cy="70" rx="12" ry="10" fill="#09090b" />
          <ellipse cx="96" cy="70" rx="12" ry="10" fill="#09090b" />
          <circle cx="96" cy="70" r={scare ? 5 : 3.8} fill="#facc15" />
          <ellipse cx="78" cy="88" rx="9" ry="6" fill="#09090b" />
          {/* Red Bowtie & Jaw */}
          <rect x="52" y="104" width="52" height={scare ? 24 : 14} rx="5" fill="#18181b" stroke="#ec4899" strokeWidth="2" />
          {[56, 66, 76, 86, 94].map((tx) => (
            <polygon key={tx} points={`${tx},105 ${tx + 4},116 ${tx + 8},105`} fill="#ffffff" />
          ))}
        </svg>
      );

    case 'balloon_boy':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <rect width="160" height="160" fill="#080d16" />
          {/* Propeller Cap */}
          <rect x="60" y="14" width="40" height="5" rx="2.5" fill="#facc15" />
          <rect x="78" y="18" width="4" height="10" fill="#94a3b8" />
          <path d="M40 56 Q44 24 80 24 Q116 24 120 56 Z" fill="#dc2626" />
          <path d="M58 56 Q62 24 80 24 Q98 24 102 56 Z" fill="#2563eb" />
          <rect x="34" y="54" width="92" height="8" rx="4" fill="#1d4ed8" />
          {/* Plastic Face */}
          <circle cx="80" cy="92" r="40" fill="#fed7aa" stroke="#7c2d12" strokeWidth="2.5" />
          {/* Big Blue Eyes */}
          <circle cx="64" cy="84" r="10" fill="#ffffff" stroke="#1e293b" strokeWidth="2" />
          <circle cx="96" cy="84" r="10" fill="#ffffff" stroke="#1e293b" strokeWidth="2" />
          <circle cx="64" cy="84" r="5" fill="#0284c7" />
          <circle cx="96" cy="84" r="5" fill="#0284c7" />
          <circle cx="64" cy="84" r="2.2" fill="#020617" />
          <circle cx="96" cy="84" r="2.2" fill="#020617" />
          {/* Red cheeks & triangle nose */}
          <circle cx="50" cy="98" r="8" fill="#ef4444" opacity="0.85" />
          <circle cx="110" cy="98" r="8" fill="#ef4444" opacity="0.85" />
          <polygon points="80,88 73,100 87,100" fill="#fb923c" />
          {/* Mischievous grin */}
          <path d="M62 108 Q80 124 98 108 Z" fill="#0f172a" />
          <rect x="66" y="109" width="28" height="5" rx="1" fill="#ffffff" />
          <text x="80" y="150" textAnchor="middle" fontSize="10" fontWeight="900" fill="#38bdf8" letterSpacing="2">HI! HELLO!</text>
        </svg>
      );

    case 'toy_bonnie':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="fg-tbonnie" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="68%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#0c4a6e" />
            </radialGradient>
          </defs>
          <rect width="160" height="160" fill="#050d14" />
          {/* Glossy Cyan Ears */}
          <rect x="44" y="8" width="20" height="48" rx="9" fill="#0284c7" stroke="#082f49" strokeWidth="2.5" />
          <rect x="96" y="8" width="20" height="48" rx="9" fill="#0284c7" stroke="#082f49" strokeWidth="2.5" />
          {/* Head */}
          <rect x="38" y="46" width="84" height="82" rx="30" fill="url(#fg-tbonnie)" stroke="#082f49" strokeWidth="2.5" />
          <ellipse cx="80" cy="98" rx="30" ry="18" fill="#bae6fd" />
          {/* Red Toy Cheeks */}
          <circle cx="48" cy="96" r="8" fill="#ef4444" />
          <circle cx="112" cy="96" r="8" fill="#ef4444" />
          {/* Bright Green Eyes with Lashes */}
          <circle cx="60" cy="72" r="12" fill="#ffffff" stroke="#082f49" strokeWidth="2" />
          <circle cx="100" cy="72" r="12" fill="#ffffff" stroke="#082f49" strokeWidth="2" />
          <circle cx="60" cy="72" r="6" fill="#22c55e" />
          <circle cx="100" cy="72" r="6" fill="#22c55e" />
          <circle cx="60" cy="72" r="2.5" fill="#020617" />
          <circle cx="100" cy="72" r="2.5" fill="#020617" />
          {/* Buck Teeth */}
          <polygon points="80,84 72,92 88,92" fill="#0f172a" />
          <rect x="64" y="106" width="32" height={scare ? 18 : 11} rx="4" fill="#09090b" />
          <rect x="72" y="106" width="7" height="8" rx="1" fill="#ffffff" />
          <rect x="81" y="106" width="7" height="8" rx="1" fill="#ffffff" />
          {/* Red Bowtie */}
          <polygon points="80,142 62,134 62,150" fill="#dc2626" />
          <polygon points="80,142 98,134 98,150" fill="#dc2626" />
        </svg>
      );

    case 'baby':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <rect width="160" height="160" fill="#12070c" />
          {/* Red Pigtails */}
          <circle cx="30" cy="64" r="20" fill="#dc2626" stroke="#450a0a" strokeWidth="3" />
          <circle cx="130" cy="64" r="20" fill="#dc2626" stroke="#450a0a" strokeWidth="3" />
          <path d="M40 52 Q80 20 120 52 Z" fill="#dc2626" />
          {/* Split-plate White Face */}
          <circle cx="80" cy="84" r="44" fill="#f8fafc" stroke="#475569" strokeWidth="2.5" />
          {/* Funtime Faceplate Seams */}
          <line x1="80" y1="40" x2="80" y2="128" stroke="#64748b" strokeWidth="2" />
          <line x1="36" y1="84" x2="124" y2="84" stroke="#64748b" strokeWidth="2" />
          {/* Glowing Emerald Eyes */}
          <circle cx="62" cy="70" r="11" fill="#09090b" />
          <circle cx="98" cy="70" r="11" fill="#09090b" />
          <circle cx="62" cy="70" r={scare ? 6 : 4.8} fill="#10b981" opacity={glow} />
          <circle cx="98" cy="70" r={scare ? 6 : 4.8} fill="#10b981" opacity={glow} />
          <circle cx="62" cy="70" r="1.8" fill="#ffffff" />
          <circle cx="98" cy="70" r="1.8" fill="#ffffff" />
          {/* Clown Nose & Cheeks */}
          <circle cx="80" cy="86" r="8" fill="#ef4444" />
          <circle cx="52" cy="96" r="7" fill="#f43f5e" opacity="0.8" />
          <circle cx="108" cy="96" r="7" fill="#f43f5e" opacity="0.8" />
          {/* Smile */}
          <path d="M56 106 Q80 126 104 106" fill="none" stroke="#e11d48" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );

    case 'nightmare_fredbear':
      return (
        <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="fg-nfred" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#a16207" />
              <stop offset="65%" stopColor="#422006" />
              <stop offset="100%" stopColor="#140902" />
            </radialGradient>
          </defs>
          <rect width="160" height="160" fill="#0b0303" />
          {/* Purple Hat */}
          <rect x="62" y="10" width="36" height="26" rx="2" fill="#581c87" />
          <rect x="50" y="32" width="60" height="7" rx="2" fill="#3b0764" />
          {/* Ears */}
          <circle cx="38" cy="48" r="18" fill="#713f12" stroke="#1c0d04" strokeWidth="3" />
          <circle cx="122" cy="48" r="18" fill="#713f12" stroke="#1c0d04" strokeWidth="3" />
          {/* Jagged Nightmare Head */}
          <rect x="34" y="42" width="92" height="88" rx="24" fill="url(#fg-nfred)" stroke="#1c0d04" strokeWidth="3" />
          {/* Glowing Red Nightmare Eyes */}
          <ellipse cx="58" cy="70" rx="15" ry="11" fill="#000000" />
          <ellipse cx="102" cy="70" rx="15" ry="11" fill="#000000" />
          <circle cx="58" cy="70" r={scare ? 6.5 : 4.8} fill="#ef4444" />
          <circle cx="102" cy="70" r={scare ? 6.5 : 4.8} fill="#ef4444" />
          <circle cx="58" cy="70" r="2" fill="#fef2f2" />
          <circle cx="102" cy="70" r="2" fill="#fef2f2" />
          {/* Double-Row Razor Jaw */}
          <rect x="44" y="96" width="72" height={scare ? 36 : 26} rx="8" fill="#090202" stroke="#7f1d1d" strokeWidth="2" />
          {[48, 57, 66, 75, 84, 93, 102].map((tx) => (
            <polygon key={`t${tx}`} points={`${tx},97 ${tx + 4},112 ${tx + 8},97`} fill="#e7e5e4" />
          ))}
          {[50, 59, 68, 77, 86, 95, 104].map((tx) => (
            <polygon key={`b${tx}`} points={`${tx},${scare ? 131 : 121} ${tx + 4},${scare ? 116 : 109} ${tx + 8},${scare ? 131 : 121}`} fill="#d6d3d1" />
          ))}
        </svg>
      );
  }
};

interface CameraFeedArtProps {
  roomName: string;
  tileType?: PizzeriaTileType;
  themeId: PizzeriaThemeId;
  audioOnly?: boolean;
  presentAnimatronics: AnimatronicId[];
  foxyStage?: number;
  musicBoxPercent?: number;
  hasMusicBox?: boolean;
  isVent?: boolean;
  ventClosed?: boolean;
}

/**
 * Renders the atmospheric CCTV camera feed for both classic rooms and custom user-built pizzeria rooms.
 */
export const FnafCameraFeedScene: React.FC<CameraFeedArtProps> = ({
  roomName,
  tileType = 'dining',
  themeId,
  audioOnly = false,
  presentAnimatronics,
  foxyStage = 0,
  musicBoxPercent = 100,
  hasMusicBox = false,
  isVent = false,
  ventClosed = false,
}) => {
  const theme = PIZZERIA_THEMES.find((t) => t.id === themeId) ?? PIZZERIA_THEMES[0];

  if (audioOnly) {
    return (
      <div className="relative w-full h-full flex flex-col items-center justify-center bg-zinc-950 text-zinc-400">
        <div className="text-sm font-mono tracking-widest uppercase text-amber-400">
          — SINAL DE VÍDEO DESATIVADO —
        </div>
        <div className="text-xs font-mono text-zinc-500 mt-1">
          SOMENTE ÁUDIO • {roomName}
        </div>
        {presentAnimatronics.length > 0 && (
          <div className="mt-3 px-3 py-1 rounded bg-amber-950/60 border border-amber-500/30 text-amber-300 font-mono text-xs animate-pulse">
            Barulho de panelas detectado na cozinha...
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-full overflow-hidden flex items-center justify-center"
      style={{
        background: `radial-gradient(circle at 50% 45%, ${theme.floorTint} 0%, #07080a 85%)`,
      }}
    >
      {/* Architectural room backdrop based on tileType */}
      <svg viewBox="0 0 640 320" className="absolute inset-0 w-full h-full opacity-55" preserveAspectRatio="none">
        {/* Perspective floor & ceiling grid */}
        <polygon points="0,0 640,0 520,88 120,88" fill="#09090b" opacity="0.7" />
        <polygon points="0,320 640,320 520,224 120,224" fill="#18181b" opacity="0.75" />
        <line x1="120" y1="88" x2="120" y2="224" stroke={theme.accent} strokeOpacity="0.22" strokeWidth="2" />
        <line x1="520" y1="88" x2="520" y2="224" stroke={theme.accent} strokeOpacity="0.22" strokeWidth="2" />
        <line x1="120" y1="224" x2="520" y2="224" stroke={theme.accent} strokeOpacity="0.3" strokeWidth="2" />

        {tileType === 'stage' && (
          <>
            <rect x="140" y="190" width="360" height="36" fill="#291d14" stroke={theme.accent} strokeOpacity="0.4" />
            <path d="M120 88 Q165 150 140 224 L120 224 Z" fill="#7f1d1d" opacity="0.65" />
            <path d="M520 88 Q475 150 500 224 L520 224 Z" fill="#7f1d1d" opacity="0.65" />
            <circle cx="240" cy="112" r="24" fill={theme.accent} opacity="0.12" />
            <circle cx="400" cy="112" r="24" fill={theme.accent} opacity="0.12" />
          </>
        )}

        {tileType === 'pirate_cove' && (
          <>
            <rect
              x="160"
              y="88"
              width={foxyStage === 0 ? 160 : foxyStage === 1 ? 120 : 72}
              height="140"
              fill="#581c87"
              opacity="0.78"
            />
            <rect
              x={foxyStage === 0 ? 320 : foxyStage === 1 ? 360 : 408}
              y="88"
              width={foxyStage === 0 ? 160 : foxyStage === 1 ? 120 : 72}
              height="140"
              fill="#581c87"
              opacity="0.78"
            />
            <rect x="260" y="210" width="120" height="36" rx="4" fill="#27272a" stroke="#a855f7" strokeWidth="2" />
            <text x="320" y="232" textAnchor="middle" fill="#e9d5ff" fontSize="13" fontFamily="monospace" fontWeight="bold">
              {foxyStage >= 3 ? "IT'S ME" : 'OUT OF ORDER'}
            </text>
          </>
        )}

        {tileType === 'prize_corner' && (
          <>
            <rect x="245" y="148" width="150" height="82" rx="6" fill="#3b0764" stroke="#c084fc" strokeWidth="3" />
            <rect x="245" y="182" width="150" height="14" fill="#ec4899" opacity="0.75" />
            <rect x="313" y="148" width="14" height="82" fill="#ec4899" opacity="0.75" />
          </>
        )}

        {tileType === 'arcade' && (
          <>
            {[160, 235, 345, 420].map((x) => (
              <g key={x}>
                <rect x={x} y="138" width="52" height="86" rx="4" fill="#1e1b4b" stroke={theme.accent} strokeWidth="2" />
                <rect x={x + 8} y="150" width="36" height="24" rx="2" fill={theme.accent} opacity="0.35" />
              </g>
            ))}
          </>
        )}

        {isVent && (
          <>
            <rect x="130" y="80" width="380" height="160" fill="#18181b" stroke="#52525b" strokeWidth="5" />
            {[170, 230, 290, 350, 410, 470].map((x) => (
              <line key={x} x1={x} y1="80" x2={x} y2="240" stroke="#3f3f46" strokeWidth="3" />
            ))}
            {ventClosed && (
              <rect x="130" y="80" width="380" height="160" fill="#0f172a" opacity="0.88" />
            )}
          </>
        )}
      </svg>

      {/* Theme Color Wash */}
      <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: theme.camTint }} />

      {/* Present Animatronics */}
      {presentAnimatronics.length > 0 ? (
        <div className="relative z-10 flex items-end justify-center gap-3 px-4">
          {presentAnimatronics.map((id) => (
            <div
              key={id}
              className="w-28 h-28 sm:w-36 sm:h-36 rounded-xl overflow-hidden border border-white/10 shadow-2xl bg-black/40"
            >
              <FnafAnimatronicPortrait id={id} />
            </div>
          ))}
        </div>
      ) : (
        <div className="relative z-10 text-center">
          <div className="font-mono text-xs uppercase tracking-widest text-zinc-400">
            {isVent && ventClosed
              ? 'COMPORTA DO DUTO FECHADA'
              : hasMusicBox
                ? `CAIXA DE MÚSICA: ${Math.round(musicBoxPercent)}%`
                : 'NENHUM MOVIMENTO DETECTADO'}
          </div>
        </div>
      )}

      {/* CCTV Scanlines Overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 3px)',
        }}
      />
    </div>
  );
};
