import type { ReactNode } from 'react';
import type { CharacterAvatarConfig } from '../../../../../../core/types/vault';
import {
  deriveIrisRamp,
  deriveMaterialRamp,
  mixHex,
  shiftColor,
  type HairRamp,
  type SkinRamp,
} from '../../../../../../shared/utils/avatarColors';

export interface HybridRenderCtx {
  cfg: CharacterAvatarConfig;
  uid: string;
  skin: SkinRamp;
  hair: HairRamp;
  sw: number;
}

/**
 * Bust-framed shoulder wings, feathered collars, and ethereal shoulder flames.
 * Authored in unified bust space (cx=160, shoulders ~ y=172..220, visible crop x=32..288, y=16..272).
 */
export function renderHybridShoulderWings({ cfg, uid, sw }: HybridRenderCtx): ReactNode {
  const kind = cfg.hybridWings || 'nenhum';
  if (kind === 'nenhum') return null;

  const col = cfg.hybridWingsColor || '#f0ede6';
  const mat = deriveMaterialRamp(col, cfg.outlineColor);
  const stroke = mat.ink;
  const wSw = sw * 0.92;

  switch (kind) {
    case 'asas_anjo':
    case 'asas_corvo': {
      const isDark = kind === 'asas_corvo';
      const fillBase = isDark ? shiftColor(col, -8, 12, -55) : mat.highlight;
      const fillMid = isDark ? shiftColor(col, -12, 14, -68) : mat.base;
      const fillShade = isDark ? '#11131d' : mat.shade;
      const wingInk = isDark ? '#0b0d14' : stroke;
      return (
        <g stroke={wingInk} strokeWidth={wSw} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,188) scale(${s},1)`}>
              {/* Outer upper wing sweep framed inside bust */}
              <path
                d="M28,-4 C58,-48 92,-70 116,-56 C108,-38 96,-24 84,-16 C100,-18 112,-14 118,-4 C102,4 86,8 74,10 C90,14 102,22 104,34 C86,34 68,28 54,22 C66,34 72,46 68,58 C50,52 36,38 24,22 Z"
                fill={fillBase}
              />
              {/* Cel-shaded secondary feather tier */}
              <path
                d="M28,2 C54,-26 80,-40 100,-34 C88,-18 74,-8 58,-2 C76,-2 90,2 98,10 C82,14 64,14 48,14 C62,22 72,30 74,40 C58,38 42,30 28,18 Z"
                fill={fillMid}
              />
              {/* Inner cel shadow */}
              <path
                d="M26,8 C46,-10 66,-16 80,-12 C68,2 50,12 28,18 Z"
                fill={fillShade}
                stroke="none"
                opacity="0.72"
              />
              {/* Crisp feather quill details */}
              <path
                d="M52,-18 L104,-48 M56,-2 L106,-2 M52,14 L92,26"
                fill="none"
                stroke={wingInk}
                strokeWidth={wSw * 0.55}
                opacity="0.5"
              />
            </g>
          ))}
        </g>
      );
    }

    case 'asas_morcego':
      return (
        <g stroke={stroke} strokeWidth={wSw} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,188) scale(${s},1)`}>
              {/* Leathery wing membrane */}
              <path
                d="M26,6 C48,-24 80,-56 114,-54 C104,-28 96,-12 108,4 C92,2 82,12 86,28 C70,22 58,28 56,46 C42,36 32,26 24,18 Z"
                fill={mat.shade}
              />
              {/* Crisp cel-shaded inner membrane highlight */}
              <path
                d="M34,2 C56,-22 82,-44 104,-44 C94,-24 88,-10 96,2 C82,0 74,8 76,20 C62,14 52,18 48,32 Z"
                fill={mat.base}
                stroke="none"
                opacity="0.82"
              />
              {/* Wing bone struts & top claw */}
              <path
                d="M24,6 C48,-26 78,-54 114,-54 M66,-34 L106,2 M50,-16 L84,26"
                fill="none"
                stroke={mat.deep}
                strokeWidth={wSw * 1.45}
                strokeLinecap="round"
              />
              <path
                d="M72,-44 L78,-58 L84,-42"
                fill={mat.highlight}
                stroke={stroke}
                strokeWidth={wSw * 0.8}
              />
            </g>
          ))}
        </g>
      );

    case 'asas_fada':
    case 'asas_inseto': {
      const isInsect = kind === 'asas_inseto';
      return (
        <g>
          <defs>
            <linearGradient id={`hybWing_${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={mat.highlight} stopOpacity="0.82" />
              <stop offset="55%" stopColor={col} stopOpacity="0.52" />
              <stop offset="100%" stopColor={shiftColor(col, 48, 22, 12)} stopOpacity="0.34" />
            </linearGradient>
          </defs>
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,186) scale(${s},1)`}>
              {/* Upper translucent wing */}
              <path
                d={
                  isInsect
                    ? 'M24,0 C54,-38 96,-54 118,-36 C122,-18 96,0 64,8 C46,12 32,10 24,0 Z'
                    : 'M24,4 C48,-42 94,-64 114,-44 C122,-22 104,4 74,14 C52,20 34,14 24,4 Z'
                }
                fill={`url(#hybWing_${uid})`}
                stroke={mat.highlight}
                strokeWidth={wSw * 0.95}
              />
              {/* Lower wing lobe */}
              <path
                d={
                  isInsect
                    ? 'M26,8 C56,6 92,16 102,32 C94,46 62,40 36,24 Z'
                    : 'M26,10 C56,12 86,28 84,52 C68,62 42,46 26,24 Z'
                }
                fill={`url(#hybWing_${uid})`}
                stroke={mat.highlight}
                strokeWidth={wSw * 0.85}
              />
              {/* Crisp filigree veins */}
              <path
                d="M32,-2 C58,-22 86,-36 104,-34 M42,4 C64,-6 84,-10 98,-8 M38,16 C56,22 70,32 76,42"
                fill="none"
                stroke="#ffffff"
                strokeWidth={wSw * 0.55}
                opacity="0.72"
              />
              {!isInsect && (
                <>
                  <circle cx="84" cy="-26" r="5" fill="#ffffff" opacity="0.55" />
                  <circle cx="64" cy="34" r="3.5" fill="#ffffff" opacity="0.48" />
                </>
              )}
            </g>
          ))}
        </g>
      );
    }

    case 'gola_plumas':
      return (
        <g stroke={stroke} strokeWidth={wSw * 0.88} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,174) scale(${s},1)`}>
              {/* Layered lush plume collar rising behind shoulders */}
              <path
                d="M14,2 C26,-20 44,-34 62,-26 C56,-12 50,-4 44,2 C62,-12 78,-12 88,4 C74,14 60,18 46,18 C64,20 76,28 80,42 C58,42 36,34 16,22 Z"
                fill={mat.base}
              />
              <path
                d="M18,6 C30,-10 46,-20 58,-14 C50,-2 40,6 32,10 C48,4 64,6 72,18 C54,24 36,24 18,18 Z"
                fill={mat.highlight}
                stroke="none"
                opacity="0.8"
              />
              <path
                d="M22,12 C34,6 52,12 66,26"
                fill="none"
                stroke={mat.shade}
                strokeWidth={wSw * 0.9}
              />
            </g>
          ))}
        </g>
      );

    case 'chamas_etereas':
      return (
        <g>
          <defs>
            <linearGradient id={`hybFlame_${uid}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor={mat.shade} />
              <stop offset="55%" stopColor={col} />
              <stop offset="100%" stopColor="#fef9c3" />
            </linearGradient>
          </defs>
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,186) scale(${s},1)`}>
              {/* Outer flame tongues */}
              <path
                d="M24,26 C32,-6 44,-26 40,-54 C54,-38 62,-18 62,-4 C72,-24 84,-34 86,-56 C96,-30 98,-4 84,18 C96,12 104,4 110,-12 C110,16 96,38 72,48 C50,50 32,40 24,26 Z"
                fill={`url(#hybFlame_${uid})`}
                stroke={mat.ink}
                strokeWidth={wSw * 0.72}
                strokeLinejoin="round"
              />
              {/* Bright inner core tongues */}
              <path
                d="M36,22 C44,2 50,-14 52,-30 C60,-14 66,0 64,12 C72,-2 80,-12 84,-24 C86,-2 78,20 62,32 C48,34 40,28 36,22 Z"
                fill="#ffffff"
                opacity="0.62"
              />
              {/* Floating embers */}
              <circle cx="56" cy="-58" r="2.6" fill="#fef08a" />
              <circle cx="96" cy="-42" r="2" fill={mat.highlight} />
              <circle cx="106" cy="-22" r="1.7" fill="#ffffff" opacity="0.85" />
            </g>
          ))}
        </g>
      );

    default:
      return null;
  }
}

/**
 * Combinable Horns, Antlers, Halos, and Crowns (separate from Headgear so users can layer freely!).
 * Rendered in unified head space (cx=160, crownY=48, forehead ~ y=66).
 */
export function renderHybridHorns({ cfg, uid, sw }: HybridRenderCtx): ReactNode {
  const kind = cfg.hybridHorns || 'nenhum';
  if (kind === 'nenhum') return null;

  const col = cfg.hybridHornsColor || '#d4ad55';
  const mat = deriveMaterialRamp(col, cfg.outlineColor);
  const hSw = sw * 0.92;

  switch (kind) {
    case 'chifres_demo':
      return (
        <g stroke={mat.ink} strokeWidth={hSw} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,64) scale(${s},1)`}>
              <path
                d="M18,4 C32,-4 44,-18 40,-38 C34,-26 26,-16 14,-8 Z"
                fill={mat.base}
              />
              <path
                d="M18,2 C30,-6 38,-18 37,-32 C30,-20 24,-12 16,-6 Z"
                fill={mat.highlight}
                stroke="none"
                opacity="0.55"
              />
              {/* Cel ridges */}
              <path
                d="M21,-2 L26,2 M26,-10 L32,-6 M32,-19 L37,-16"
                fill="none"
                stroke={mat.deep}
                strokeWidth={hSw * 0.75}
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
      );

    case 'chifres_oni':
      return (
        <g stroke={mat.ink} strokeWidth={hSw} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,64) scale(${s},1)`}>
              <path d="M13,2 L26,-36 L30,4 Z" fill={mat.base} />
              <path d="M16,1 L26,-34 L22,2 Z" fill={mat.highlight} stroke="none" opacity="0.65" />
              <path d="M23,2 L26,-34 L29,3 Z" fill={mat.shade} stroke="none" opacity="0.65" />
              <path d="M12,3 Q21,-2 31,4" fill="none" stroke={mat.ink} strokeWidth={hSw * 1.1} />
            </g>
          ))}
        </g>
      );

    case 'galhada':
      return (
        <g stroke={mat.ink} strokeWidth={hSw * 0.9} strokeLinecap="round" strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,58) scale(${s},1)`}>
              <path
                d="M16,2 C26,-8 38,-22 48,-40 M30,-14 C28,-26 30,-36 36,-44 M38,-24 C48,-26 56,-32 60,-40 M24,-6 C34,-6 44,-10 50,-16"
                fill="none"
                stroke={mat.ink}
                strokeWidth={hSw * 3.4}
              />
              <path
                d="M16,2 C26,-8 38,-22 48,-40 M30,-14 C28,-26 30,-36 36,-44 M38,-24 C48,-26 56,-32 60,-40 M24,-6 C34,-6 44,-10 50,-16"
                fill="none"
                stroke={mat.base}
                strokeWidth={hSw * 2.1}
              />
              <path
                d="M17,0 C27,-10 38,-24 47,-39 M30,-16 C29,-26 31,-35 35,-42"
                fill="none"
                stroke={mat.highlight}
                strokeWidth={hSw * 0.75}
                opacity="0.7"
              />
            </g>
          ))}
        </g>
      );

    case 'chifres_carneiro':
      return (
        <g stroke={mat.ink} strokeWidth={hSw} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,72) scale(${s},1)`}>
              {/* Thick curling ram horn wrapping around temples */}
              <path
                d="M28,-10 C48,-22 64,-6 60,16 C56,34 38,38 30,26 C26,18 32,8 40,10 C45,12 45,20 40,22 C44,26 50,20 50,10 C50,-2 40,-8 30,-2 Z"
                fill={mat.base}
              />
              <path
                d="M32,-6 C46,-14 56,-2 54,14 C50,24 42,28 36,24"
                fill="none"
                stroke={mat.highlight}
                strokeWidth={hSw * 0.9}
                opacity="0.6"
              />
              {/* Spiral ridges */}
              <path
                d="M42,-12 L40,-4 M54,-4 L48,0 M58,10 L51,10 M52,24 L46,20"
                fill="none"
                stroke={mat.deep}
                strokeWidth={hSw * 0.8}
              />
            </g>
          ))}
        </g>
      );

    case 'chifres_cristal':
      return (
        <g stroke={mat.ink} strokeWidth={hSw * 0.92} strokeLinejoin="round">
          <defs>
            <linearGradient id={`hybCrys_${uid}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor={mat.deep} />
              <stop offset="55%" stopColor={col} />
              <stop offset="100%" stopColor={mat.highlight} />
            </linearGradient>
          </defs>
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,62) scale(${s},1)`}>
              {/* Primary crystalline prism horn */}
              <polygon points="16,4 28,-38 36,-24 30,6" fill={`url(#hybCrys_${uid})`} />
              {/* Secondary side shard */}
              <polygon points="28,2 46,-22 44,-6 32,8" fill={mat.base} />
              {/* Sharp specular facets */}
              <polygon points="16,4 28,-38 25,-12" fill="#ffffff" stroke="none" opacity="0.52" />
              <polygon points="28,2 46,-22 36,-6" fill="#ffffff" stroke="none" opacity="0.38" />
            </g>
          ))}
        </g>
      );

    case 'aureola_astral':
      return (
        <g transform="translate(160,34)" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Outer celestial ring */}
          <ellipse cx="0" cy="0" rx="40" ry="10.5" stroke={mat.ink} strokeWidth={hSw * 2.2} opacity="0.5" />
          <ellipse cx="0" cy="0" rx="40" ry="10.5" stroke={mat.highlight} strokeWidth={hSw * 1.35} />
          <ellipse cx="0" cy="0" rx="28" ry="6.5" stroke={col} strokeWidth={hSw * 0.8} strokeDasharray="4 3" />
          {/* Geometric astral diamonds & rays */}
          <polygon
            points="0,-16 4,-10 0,-4 -4,-10"
            fill={mat.highlight}
            stroke={mat.ink}
            strokeWidth={hSw * 0.65}
          />
          <polygon
            points="-40,0 -36,-3 -32,0 -36,3"
            fill={mat.highlight}
            stroke={mat.ink}
            strokeWidth={hSw * 0.55}
          />
          <polygon
            points="40,0 36,-3 32,0 36,3"
            fill={mat.highlight}
            stroke={mat.ink}
            strokeWidth={hSw * 0.55}
          />
          <path d="M-22,-13 L-18,-7 M22,-13 L18,-7" stroke={mat.highlight} strokeWidth={hSw * 0.85} />
        </g>
      );

    case 'coroa_metal':
      return (
        <g transform="translate(160,54)" stroke={mat.ink} strokeWidth={hSw * 0.92} strokeLinejoin="round">
          <path
            d="M-30,6 L-34,-14 L-18,-2 L-10,-20 L0,-6 L10,-20 L18,-2 L34,-14 L30,6 Q0,11 -30,6 Z"
            fill={mat.base}
          />
          <path
            d="M-28,4 L-31,-10 L-18,0 L-10,-16 L0,-3 L10,-16 L18,0 L31,-10 L28,4 Z"
            fill={mat.highlight}
            stroke="none"
            opacity="0.45"
          />
          {/* Embedded crown gems */}
          <polygon points="0,-10 3.2,-5 0,0 -3.2,-5" fill="#e11d48" />
          <circle cx="-18" cy="-1" r="2.2" fill="#38bdf8" />
          <circle cx="18" cy="-1" r="2.2" fill="#38bdf8" />
        </g>
      );

    case 'coroa_espinhos':
      return (
        <g transform="translate(160,56)" stroke={mat.ink} strokeWidth={hSw * 0.9} strokeLinejoin="round">
          <path
            d="M-35,4 C-22,-4 22,-4 35,4 C22,8 -22,8 -35,4 Z"
            fill={mat.shade}
          />
          <path
            d="M-30,2 L-34,-12 L-22,1 L-18,-14 L-8,0 L0,-18 L8,0 L18,-14 L22,1 L34,-12 L30,2 Z"
            fill={mat.base}
          />
          <path
            d="M-24,4 L-26,10 M-8,5 L-10,12 M8,5 L10,12 M24,4 L26,10"
            stroke={mat.ink}
            strokeWidth={hSw * 1.1}
            strokeLinecap="round"
          />
        </g>
      );

    default:
      return null;
  }
}

/**
 * Combinable Hybrid & Mystical Facial Marks (Third Eye, Extra Cheek Eyes, Glowing Runes,
 * Facial Scales, Starry Freckles, Double Scars).
 * Authored in unified face space (cx=160, forehead ~ y=76, eyes y=104, cheeks y=118..126).
 */
export function renderHybridMarks({ cfg, sw }: HybridRenderCtx): ReactNode {
  const kind = cfg.hybridMark || 'nenhum';
  if (kind === 'nenhum') return null;

  const col = cfg.hybridMarkColor || '#7dd3fc';
  const iris = deriveIrisRamp(col);
  const mSw = sw * 0.85;

  switch (kind) {
    case 'terceiro_olho':
      return (
        <g transform="translate(160,77)">
          {/* Subtle mystical aura */}
          <ellipse cx="0" cy="0" rx="12" ry="6.5" fill={col} opacity="0.18" />
          {/* Almond third eye sclera */}
          <path
            d="M-9.5,0 Q0,-6.5 9.5,0 Q0,6.5 -9.5,0 Z"
            fill="#f8fafc"
            stroke={iris.limbalRing}
            strokeWidth={mSw * 1.05}
            strokeLinejoin="round"
          />
          {/* Gradient-like layered iris */}
          <circle cx="0" cy="0" r="3.9" fill={iris.base} stroke={iris.limbalRing} strokeWidth="0.8" />
          <path d="M-3.4,-1 A3.6,3.6 0 0,1 3.4,-1 L0,0 Z" fill={iris.upperDark} opacity="0.65" />
          <ellipse cx="0" cy="0" rx="1.15" ry="2.8" fill={iris.pupil} />
          <circle cx="-1.3" cy="-1.2" r="1.05" fill="#ffffff" />
          <circle cx="1.2" cy="1.1" r="0.5" fill="#ffffff" opacity="0.85" />
          {/* Upper brow accent */}
          <path d="M-10.5,-1 Q0,-7.8 10.5,-1" fill="none" stroke={iris.limbalRing} strokeWidth={mSw * 1.2} strokeLinecap="round" />
        </g>
      );

    case 'olhos_bochecha':
      return (
        <g>
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(${160 + s * 20},118) rotate(${s * -8})`}>
              <path
                d="M-6.2,0 Q0,-4.1 6.2,0 Q0,3.8 -6.2,0 Z"
                fill="#f8fafc"
                stroke={iris.limbalRing}
                strokeWidth={mSw * 0.9}
                strokeLinejoin="round"
              />
              <circle cx="0" cy="0" r="2.5" fill={iris.base} />
              <ellipse cx="0" cy="0" rx="0.8" ry="1.8" fill={iris.pupil} />
              <circle cx="-0.9" cy="-0.8" r="0.7" fill="#ffffff" />
              <path d="M-6.8,-0.5 Q0,-4.8 6.8,-0.5" fill="none" stroke={iris.limbalRing} strokeWidth={mSw * 1.05} strokeLinecap="round" />
            </g>
          ))}
        </g>
      );

    case 'runas_brilho':
      return (
        <g fill="none" stroke={col} strokeLinecap="round" strokeLinejoin="round">
          {/* Outer subtle glow */}
          <g opacity="0.32" strokeWidth={mSw * 2.8}>
            <path d="M160,70 L160,84 M156,75 L164,75 M157,80 L163,80" />
            <path d="M137,114 L142,122 L137,128 M183,114 L178,122 L183,128" />
          </g>
          {/* Crisp illuminated runes */}
          <g strokeWidth={mSw * 1.15}>
            <path d="M160,70 L160,84 M156,75 L164,75 M157,80 L163,80" />
            <path d="M137,114 L142,122 L137,128 M134,121 L145,121" />
            <path d="M183,114 L178,122 L183,128 M186,121 L175,121" />
          </g>
          <circle cx="160" cy="68" r="1.4" fill="#ffffff" stroke="none" />
          <circle cx="137" cy="112" r="1.1" fill="#ffffff" stroke="none" />
          <circle cx="183" cy="112" r="1.1" fill="#ffffff" stroke="none" />
        </g>
      );

    case 'tribal_brilho':
      return (
        <g>
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,0) scale(${s},1)`}>
              <path
                d="M14,116 L28,113 L24,119 L31,122 L18,124 Z"
                fill={col}
                opacity="0.88"
              />
              <path
                d="M17,117 L26,115 L23,120"
                fill="none"
                stroke="#ffffff"
                strokeWidth="0.9"
                opacity="0.7"
              />
            </g>
          ))}
          <path d="M160,71 L165,78 L160,85 L155,78 Z" fill={col} opacity="0.88" />
          <path d="M160,74 L162.5,78 L160,82 L157.5,78 Z" fill="#ffffff" opacity="0.65" />
        </g>
      );

    case 'escamas_sutis':
      return (
        <g fill="none" stroke={col} strokeWidth={mSw * 0.85} opacity="0.68">
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(160,0) scale(${s},1)`}>
              {/* Cheek & temple delicate scales */}
              <path d="M22,112 Q26,116 30,112 M26,116 Q30,120 33,116 M20,116 Q24,120 27,116 M24,121 Q27.5,124.5 31,121" />
              <path d="M26,88 Q29.5,91.5 33,88 M28,93 Q31.5,96.5 34,93" />
              <circle cx="26" cy="114" r="1.1" fill={shiftColor(col, 18, 10, 22)} stroke="none" opacity="0.6" />
              <circle cx="29" cy="118.5" r="1.0" fill={shiftColor(col, 18, 10, 22)} stroke="none" opacity="0.55" />
            </g>
          ))}
        </g>
      );

    case 'sardas_estelares':
      return (
        <g>
          {[
            [141, 114, 1.4],
            [146, 118, 1.0],
            [138, 120, 1.1],
            [151, 115, 0.9],
            [179, 114, 1.4],
            [174, 118, 1.0],
            [182, 120, 1.1],
            [169, 115, 0.9],
            [155, 116, 0.85],
            [165, 116, 0.85],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill={col} opacity="0.88" />
          ))}
          {/* 4-point mini stars on cheeks */}
          {[
            [143, 116, 3.2],
            [177, 117, 3.0],
            [160, 78, 2.6],
          ].map(([x, y, sz], i) => (
            <path
              key={`st_${i}`}
              d={`M${x},${y - sz} L${x + sz * 0.28},${y - sz * 0.28} L${x + sz},${y} L${x + sz * 0.28},${y + sz * 0.28} L${x},${y + sz} L${x - sz * 0.28},${y + sz * 0.28} L${x - sz},${y} L${x - sz * 0.28},${y - sz * 0.28} Z`}
              fill="#ffffff"
              stroke={col}
              strokeWidth="0.45"
            />
          ))}
        </g>
      );

    case 'cicatriz_dupla':
      return (
        <g fill="none" strokeLinecap="round">
          {/* Scar across bridge of nose & right eye */}
          <path d="M148,112 Q160,115 172,111" stroke={col} strokeWidth={mSw * 1.4} opacity="0.8" />
          <path d="M148,113 Q160,116 172,112" stroke="#ffffff" strokeWidth={mSw * 0.55} opacity="0.45" />
          <path d="M174,90 L181,123" stroke={col} strokeWidth={mSw * 1.5} opacity="0.82" />
          <path d="M175,90 L182,123" stroke="#ffffff" strokeWidth={mSw * 0.55} opacity="0.42" />
          {/* Crisp stitch cross-ticks */}
          <path
            d="M174,98 L179,97 M176,108 L181,107 M178,117 L183,116"
            stroke={col}
            strokeWidth={mSw * 0.8}
            opacity="0.7"
          />
        </g>
      );

    default:
      return null;
  }
}

/**
 * Combinable fangs / salient canines overlay positioned cleanly on the upper lip line.
 */
export function renderHybridFangs(
  cfg: CharacterAvatarConfig,
  mouthY: number,
  mouthScale: number,
  mouthTilt: number,
  ink: string
): ReactNode {
  const fangs = cfg.hybridFangs || 'nenhum';
  if (fangs !== 'presas' && fangs !== 'caninos_longos') return null;

  const len = fangs === 'caninos_longos' ? 5.2 : 3.2;
  const spread = fangs === 'caninos_longos' ? 6.4 : 5.4;

  return (
    <g
      transform={`translate(160,${mouthY}) rotate(${mouthTilt}) scale(${mouthScale})`}
      stroke={ink}
      strokeWidth="0.95"
      strokeLinejoin="round"
    >
      <polygon points={`${-spread - 1.5},-0.4 ${-spread + 1.5},-0.4 ${-spread},${len}`} fill="#ffffff" />
      <polygon points={`${spread - 1.5},-0.4 ${spread + 1.5},-0.4 ${spread},${len}`} fill="#ffffff" />
    </g>
  );
}

/**
 * Renders the newly added hybrid side ears (aquatic mermaid fins, feathered ears, drooping bunny ears)
 * in unified bust face space (temples at x=125 and x=195, ear center y=108).
 */
export function renderHybridExtraEars({ cfg, skin, hair, sw }: HybridRenderCtx): ReactNode {
  const ears = cfg.ears;
  if (ears !== 'aquatico' && ears !== 'emplumado' && ears !== 'coelho_caido') return null;

  const eSw = sw * 0.92;

  if (ears === 'aquatico') {
    const finMain = mixHex(skin.base, '#38bdf8', 0.42);
    const finHi = shiftColor(finMain, 12, 16, 18);
    const finShade = shiftColor(finMain, -10, 14, -18);
    const finInk = deriveMaterialRamp(finMain, cfg.outlineColor).ink;
    return (
      <g stroke={finInk} strokeWidth={eSw} strokeLinejoin="round">
        {[-1, 1].map((s) => (
          <g key={s} transform={`translate(${160 + s * 34},107) scale(${s},1)`}>
            {/* Fan-shaped translucent aquatic/mermaid fin ear */}
            <path
              d="M0,-8 C12,-22 24,-24 28,-14 C22,-8 20,-4 26,2 C20,8 18,12 22,18 C12,18 5,14 0,8 Z"
              fill={finMain}
            />
            <path
              d="M2,-4 C12,-14 20,-16 24,-10 C18,-4 16,2 20,8 C12,10 6,8 2,4 Z"
              fill={finHi}
              stroke="none"
              opacity="0.62"
            />
            <path
              d="M2,-2 L24,-14 M2,1 L22,2 M2,5 L18,14"
              fill="none"
              stroke={finShade}
              strokeWidth={eSw * 0.85}
            />
          </g>
        ))}
      </g>
    );
  }

  if (ears === 'emplumado') {
    const plBase = mixHex(hair.base, '#f8fafc', 0.25);
    const plMat = deriveMaterialRamp(plBase, cfg.outlineColor);
    return (
      <g stroke={plMat.ink} strokeWidth={eSw} strokeLinejoin="round">
        {[-1, 1].map((s) => (
          <g key={s} transform={`translate(${160 + s * 33},104) scale(${s},1)`}>
            {/* Layered feathered bird-folk ears */}
            <path
              d="M0,-6 C12,-18 24,-20 30,-10 C22,-4 16,-2 10,0 C20,-2 28,2 28,10 C18,12 10,10 0,8 Z"
              fill={plMat.base}
            />
            <path
              d="M2,-2 C10,-10 18,-12 24,-6 C16,0 10,2 2,4 Z"
              fill={plMat.highlight}
              stroke="none"
              opacity="0.72"
            />
            <path
              d="M2,2 L24,-8 M2,5 L22,6"
              fill="none"
              stroke={plMat.shade}
              strokeWidth={eSw * 0.75}
            />
          </g>
        ))}
      </g>
    );
  }

  // coelho_caido (long soft drooping lop-eared bunny ears)
  const earInner = mixHex(skin.subsurface, '#f9a8d4', 0.45);
  return (
    <g stroke={hair.ink} strokeWidth={eSw} strokeLinejoin="round">
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${160 + s * 33},88) scale(${s},1)`}>
          <path
            d="M0,-4 C12,-8 22,6 24,26 C26,46 18,64 8,62 C0,60 -2,40 0,18 Z"
            fill={hair.base}
          />
          <path
            d="M4,4 C12,6 18,22 18,38 C18,48 13,54 8,52 C4,50 4,34 4,18 Z"
            fill={earInner}
            stroke="none"
            opacity="0.65"
          />
          {/* Cel shadow under ear fold */}
          <path
            d="M0,-2 C8,-4 15,6 17,18 C11,10 6,6 0,8 Z"
            fill={hair.midShade}
            stroke="none"
            opacity="0.7"
          />
        </g>
      ))}
    </g>
  );
}
