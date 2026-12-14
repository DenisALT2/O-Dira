import type { CharacterAvatarConfig } from '../../types/vault';
import type { deriveMaterialRamp, deriveSkinRamp } from '../../utils/avatarColors';
import { deriveMaterialRamp as makeMat } from '../../utils/avatarColors';

export interface OutfitRenderCtx {
  c: CharacterAvatarConfig;
  uid: string;
  skin: ReturnType<typeof deriveSkinRamp>;
  outfit: ReturnType<typeof deriveMaterialRamp>;
  accent: ReturnType<typeof deriveMaterialRamp>;
  collar: ReturnType<typeof deriveMaterialRamp>;
  sw: number;
  rimSide: number;
  rimColor: string;
  rimOpacity: number;
  isHq: boolean;
  shadowScale: number;
}

/** Anatomical torso width parameters in unified 320×640 space (cx = 160, shoulderY = 178) */
export function getBodyMetrics(bodyType?: CharacterAvatarConfig['bodyType']) {
  switch (bodyType) {
    case 'esguio':
      return { neckW: 10.5, shoulderW: 52, chestW: 29, waistW: 23, chestY: 196, trapY: 170 };
    case 'atletico':
      return { neckW: 13.5, shoulderW: 68, chestW: 37, waistW: 28, chestY: 192, trapY: 168 };
    case 'robusto':
      return { neckW: 15.5, shoulderW: 74, chestW: 41, waistW: 33, chestY: 192, trapY: 168 };
    case 'padrao':
    default:
      return { neckW: 12, shoulderW: 60, chestW: 33, waistW: 26, chestY: 194, trapY: 170 };
  }
}

/** Exact left and right shoulder/neck contour paths respecting independent body_left / body_right sculpt offsets */
export function getBodyContourPaths(c: CharacterAvatarConfig) {
  const cx = 160;
  const m = getBodyMetrics(c.bodyType);
  const bL = c.sculptOffsets?.body_left;
  const bR = c.sculptOffsets?.body_right;
  const bLdx = bL?.dx ?? 0;
  const bLdy = bL?.dy ?? 0;
  const bRdx = bR?.dx ?? 0;
  const bRdy = bR?.dy ?? 0;

  const nL = cx - m.neckW;
  const nR = cx + m.neckW;
  const sL = cx - m.shoulderW + bLdx;
  const sR = cx + m.shoulderW + bRdx;
  const trapYL = m.trapY + bLdy * 0.55;
  const trapYR = m.trapY + bRdy * 0.55;
  const chestYL = m.chestY + bLdy;
  const chestYR = m.chestY + bRdy;

  const left = `M${sL - 8},266 C${sL - 4},228 ${sL + 4},${chestYL - 4} ${nL - 10 + bLdx * 0.25},${trapYL + 6} C${nL - 3},${trapYL - 2} ${nL},160 ${nL},148`;
  const right = `M${nR},148 C${nR},160 ${nR + 3},${trapYR - 2} ${nR + 10 + bRdx * 0.25},${trapYR + 6} C${sR - 4},${chestYR - 4} ${sR + 4},228 ${sR + 8},266`;

  return {
    left,
    right,
    leftAnchor: [sL + 12, chestYL + 2] as [number, number],
    rightAnchor: [sR - 12, chestYR + 2] as [number, number],
  };
}

/** Back accessories (wings, tails, halos, weapons, flowing capes) rendered behind hair & body */
export function renderBackAccessory(ctx: OutfitRenderCtx) {
  const { c, uid, sw, isHq } = ctx;
  if (c.backAccessory === 'nenhum') return null;
  const col = c.backAccessoryColor || '#7dd3fc';
  const mat = makeMat(col, c.outlineColor);
  const cx = 160;
  const shY = 178;
  const hipY = 248;

  switch (c.backAccessory) {
    case 'circulo_magico':
      return (
        <g transform={`translate(${cx},124)`} fill="none" stroke={col} opacity="0.62">
          <circle r="96" strokeWidth="1.1" opacity="0.4" />
          <circle r="88" strokeWidth="1.9" />
          <circle r="79" strokeWidth="1.0" strokeDasharray="4 5" />
          <circle r="58" strokeWidth="1.2" opacity="0.8" />
          <polygon points="0,-79 68,40 -68,40" strokeWidth="1.1" opacity="0.7" />
          <polygon points="0,79 68,-40 -68,-40" strokeWidth="1.1" opacity="0.7" />
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx={Math.cos((i * Math.PI) / 6) * 83.5}
              cy={Math.sin((i * Math.PI) / 6) * 83.5}
              r="1.9"
              fill={col}
              stroke="none"
            />
          ))}
        </g>
      );
    case 'halo_solar':
      return (
        <g transform={`translate(${cx},118)`} stroke={col} fill="none">
          <circle r="72" fill={col} opacity="0.08" stroke="none" />
          <circle r="66" strokeWidth="2.8" opacity="0.88" />
          <circle r="59" strokeWidth="1.1" opacity="0.6" />
          {Array.from({ length: 24 }, (_, i) => (
            <line
              key={i}
              x1="0"
              y1="-68"
              x2="0"
              y2={i % 3 === 0 ? '-96' : i % 3 === 1 ? '-82' : '-76'}
              strokeWidth={i % 3 === 0 ? 2.4 : 1.2}
              strokeLinecap="round"
              opacity={i % 3 === 0 ? 0.92 : 0.55}
              transform={`rotate(${i * 15})`}
            />
          ))}
        </g>
      );
    case 'lua_crescente':
      return (
        <g transform={`translate(${cx},116)`}>
          <circle r="72" fill={col} opacity="0.1" />
          <path d="M24,-64 A68,68 0 1 0 24,64 A54,54 0 1 1 24,-64 Z" fill={col} opacity="0.86" />
        </g>
      );
    case 'asas_anjo':
    case 'asas_corvo': {
      const featherShade = c.backAccessory === 'asas_corvo' ? mat.deep : mat.shade;
      return (
        <g stroke={mat.ink} strokeWidth={sw * 0.85} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <path
                d="M134,186 C78,158 34,94 48,58 C68,54 96,84 118,114 C86,96 50,92 46,112 C58,126 84,134 106,144 C76,138 54,146 56,162 C74,172 100,176 122,188 C96,184 76,192 82,208 C98,214 116,208 132,208 Z"
                fill={mat.base}
              />
              <path
                d="M130,184 C88,160 58,114 60,78 C78,86 98,108 118,132 C92,124 72,126 70,144 C90,154 110,164 126,180 Z"
                fill={featherShade}
                stroke="none"
                opacity="0.58"
              />
              <path
                d="M60,74 Q90,106 122,146 M56,112 Q88,134 120,164 M66,154 Q96,168 124,186"
                fill="none"
                stroke={mat.ink}
                strokeWidth={sw * 0.42}
                opacity="0.55"
              />
            </g>
          ))}
        </g>
      );
    }
    case 'asas_demo':
    case 'asas_dragao':
      return (
        <g stroke={mat.ink} strokeWidth={sw * 0.85} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <path
                d="M134,190 L52,68 L38,106 Q64,116 60,144 Q84,144 86,170 Q110,168 128,200 Z"
                fill={mat.deep}
              />
              <path
                d="M132,188 L56,80 L104,148 L56,108 M130,190 L84,160"
                fill="none"
                stroke={mat.highlight}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {c.backAccessory === 'asas_dragao' && (
                <path d="M52,68 L42,50 L62,72 Z" fill={mat.highlight} />
              )}
            </g>
          ))}
        </g>
      );
    case 'asas_fada':
      return (
        <g>
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <path
                d="M138,176 C88,136 40,86 52,64 C72,56 114,92 136,152 Z"
                fill={col}
                fillOpacity="0.28"
                stroke={col}
                strokeWidth="1.4"
              />
              <path
                d="M136,184 C94,176 62,190 68,210 C82,226 116,214 136,194 Z"
                fill={col}
                fillOpacity="0.24"
                stroke={col}
                strokeWidth="1.2"
              />
              <path
                d="M132,160 C104,130 78,100 60,78 M128,166 C104,148 80,134 64,126"
                stroke="#ffffff"
                strokeWidth="0.9"
                opacity="0.55"
              />
            </g>
          ))}
        </g>
      );
    case 'asas_cyber':
      return (
        <g stroke={col} strokeWidth="1.6" fill={col} fillOpacity="0.16">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <polygon points="130,178 44,80 62,80 136,156" />
              <polygon points="126,192 52,126 74,126 132,176" />
              <polygon points="124,204 70,168 88,168 128,194" />
              <line x1="54" y1="86" x2="128" y2="166" stroke="#ffffff" strokeWidth="0.9" opacity="0.65" />
            </g>
          ))}
        </g>
      );
    case 'cauda_gato':
      return (
        <g>
          <path
            d={`M192,${hipY} C244,${hipY - 4} 262,${hipY - 58} 242,${hipY - 92} C232,${hipY - 108} 216,${hipY - 100} 222,${hipY - 86}`}
            fill="none"
            stroke={mat.ink}
            strokeWidth={12 + sw * 1.7}
            strokeLinecap="round"
          />
          <path
            d={`M192,${hipY} C244,${hipY - 4} 262,${hipY - 58} 242,${hipY - 92} C232,${hipY - 108} 216,${hipY - 100} 222,${hipY - 86}`}
            fill="none"
            stroke={mat.base}
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d={`M198,${hipY - 4} C242,${hipY - 8} 256,${hipY - 58} 238,${hipY - 88}`}
            fill="none"
            stroke={mat.highlight}
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.4"
          />
        </g>
      );
    case 'cauda_raposa':
      return (
        <g stroke={mat.ink} strokeWidth={sw * 0.85} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <path
                d={`M122,${hipY + 8} C64,${hipY - 8} 44,${hipY - 76} 76,${hipY - 116} C104,${hipY - 100} 114,${hipY - 58} 134,${hipY - 4} Z`}
                fill={mat.base}
              />
              <path
                d={`M68,${hipY - 96} C74,${hipY - 110} 80,${hipY - 116} 90,${hipY - 106} C82,${hipY - 92} 76,${hipY - 88} 68,${hipY - 96} Z`}
                fill="#f8fafc"
                stroke="none"
              />
            </g>
          ))}
        </g>
      );
    case 'cauda_demo':
      return (
        <g>
          <path
            d={`M194,${hipY} C240,${hipY - 8} 258,${hipY - 56} 244,${hipY - 90}`}
            fill="none"
            stroke={mat.ink}
            strokeWidth={6 + sw * 1.4}
            strokeLinecap="round"
          />
          <path
            d={`M194,${hipY} C240,${hipY - 8} 258,${hipY - 56} 244,${hipY - 90}`}
            fill="none"
            stroke={mat.base}
            strokeWidth="6"
            strokeLinecap="round"
          />
          <polygon
            points={`244,${hipY - 108} 256,${hipY - 84} 244,${hipY - 90} 232,${hipY - 84}`}
            fill={mat.base}
            stroke={mat.ink}
            strokeWidth={sw * 0.75}
          />
        </g>
      );
    case 'capa_esvoacante': {
      // Full-length flowing cape reaching down to calves (y=545) in fullBody, never cut at waist!
      const botY = 288;
      const spreadX = 112;
      return (
        <g stroke={mat.ink} strokeWidth={sw * 0.85} strokeLinejoin="round">
          <path
            d={`M${cx - 56},${shY - 4} C${cx - 88},${shY + 34} ${cx - spreadX},230 ${cx - spreadX + 4},${botY} Q${cx - 48},${botY - 16} ${cx},${botY + 12} Q${cx + 48},${botY - 16} ${cx + spreadX - 4},${botY} C${cx + spreadX},230 ${cx + 88},${shY + 34} ${cx + 56},${shY - 4} Z`}
            fill={mat.shade}
          />
          <path
            d={`M${cx - 64},${shY + 18} C${cx - 82},230 ${cx - 84},${botY - 60} ${cx - 78},${botY - 8} M${cx + 64},${shY + 18} C${cx + 82},230 ${cx + 84},${botY - 60} ${cx + 78},${botY - 8}`}
            fill="none"
            stroke={mat.deep}
            strokeWidth="3"
            opacity="0.52"
          />
        </g>
      );
    }
    case 'estante_armas':
      return (
        <g transform={`translate(${cx},158) rotate(32)`} stroke={mat.ink} strokeWidth={sw * 0.75}>
          <rect x="-7" y="-114" width="14" height="148" rx="2.5" fill={mat.shade} />
          <line x1="0" y1="-110" x2="0" y2="20" stroke={mat.highlight} strokeWidth="2" opacity="0.7" />
          <rect x="-22" y="-84" width="44" height="7" rx="3" fill="#d4ad55" />
          <rect x="-4" y="-112" width="8" height="28" rx="2" fill="#4f3222" />
          <circle cx="0" cy="-115" r="5.5" fill="#d4ad55" />
        </g>
      );
    case 'espadas_flutuantes':
      return (
        <g stroke={mat.ink} strokeWidth="1.0" fill={mat.base}>
          {[-38, 38, -62, 62].map((ang, i) => (
            <g key={i} transform={`translate(${cx},154) rotate(${ang}) translate(0,-116)`}>
              <polygon points="0,0 -4.5,18 -3,74 3,74 4.5,18" fill={mat.highlight} />
              <line x1="0" y1="6" x2="0" y2="70" stroke="#ffffff" strokeWidth="0.9" opacity="0.65" />
              <rect x="-9.5" y="72" width="19" height="4.5" rx="1.5" fill="#d4ad55" />
              <rect x="-2" y="76" width="4" height="14" fill="#2f221b" />
            </g>
          ))}
        </g>
      );
    case 'galhos':
      return (
        <g stroke={mat.base} fill="none" strokeLinecap="round" opacity="0.75">
          <path
            d={`M122,190 C94,158 72,116 68,64 M84,132 C66,118 54,106 48,88 M98,148 C106,124 104,102 92,78`}
            strokeWidth="3.6"
          />
          <path
            d={`M198,190 C226,158 248,116 252,64 M236,132 C254,118 266,106 272,88 M222,148 C214,124 216,102 228,78`}
            strokeWidth="3.6"
          />
          <g fill={mat.highlight} stroke="none" opacity="0.85">
            {[[68, 62], [58, 84], [92, 76], [252, 62], [262, 84], [228, 76], [78, 106], [242, 106]].map(
              ([x, y], i) => (
                <ellipse
                  key={i}
                  cx={x}
                  cy={y}
                  rx="6"
                  ry="3"
                  transform={`rotate(${i % 2 === 0 ? -35 : 35} ${x} ${y})`}
                />
              )
            )}
          </g>
        </g>
      );
    case 'chamas':
      return (
        <g opacity={isHq ? 0.48 : 0.34} filter={`url(#softBlur_${uid})`}>
          <path
            d={`M${cx},18 C212,64 254,120 244,200 C234,248 198,270 ${cx},270 C122,270 86,248 76,200 C66,120 108,64 ${cx},18 Z`}
            fill={col}
          />
          <path
            d={`M${cx},48 C196,88 226,132 218,194 C208,232 184,250 ${cx},250 C136,250 112,232 102,194 C94,132 124,88 ${cx},48 Z`}
            fill={mat.highlight}
          />
        </g>
      );
    default:
      return null;
  }
}

/** Neck, clavicles, shoulders, contoured torso, outfits, necklaces & full-length flowing capes */
export function renderBodyAndOutfit(ctx: OutfitRenderCtx) {
  const { c, uid, skin, outfit, accent, collar, sw, rimSide, rimColor, rimOpacity, shadowScale } = ctx;
  const cx = 160;
  const m = getBodyMetrics(c.bodyType);
  const bL = c.sculptOffsets?.body_left;
  const bR = c.sculptOffsets?.body_right;
  const bLdx = bL?.dx ?? 0;
  const bLdy = bL?.dy ?? 0;
  const bRdx = bR?.dx ?? 0;
  const bRdy = bR?.dy ?? 0;
  const nL = cx - m.neckW;
  const nR = cx + m.neckW;
  const sL = cx - m.shoulderW + bLdx;
  const sR = cx + m.shoulderW + bRdx;
  const trapYL = m.trapY + bLdy * 0.55;
  const trapYR = m.trapY + bRdy * 0.55;
  const chestYL = m.chestY + bLdy;
  const chestYR = m.chestY + bRdy;
  const wL = cx - m.waistW;
  const wR = cx + m.waistW;
  const torsoEnd = 284;
  const outfitFill = `url(#outfitGrad_${uid})`;
  const neckColMat = makeMat(c.necklaceColor || c.earringsColor || '#d4ad55', c.outlineColor);

  const isBareMannequin = c.outfit === 'nenhum';
  const openNeckline =
    isBareMannequin ||
    c.outfit === 'regata' ||
    c.outfit === 'camiseta' ||
    c.outfit === 'camisa_aberta' ||
    c.outfit === 'vestido' ||
    c.outfit === 'gotico' ||
    c.outfit === 'tunica' ||
    c.outfit === 'pirata' ||
    c.outfit === 'kimono';

  // Contoured anatomical upper torso: shoulders -> chest curve -> tapered waist (y=265)
  const torsoPath = `M${sL - 8},${torsoEnd} C${sL - 4},228 ${sL + 4},${chestYL - 4} ${nL - 8 + bLdx * 0.25},${trapYL + 5} Q${cx},${(trapYL + trapYR) * 0.5 + 18} ${nR + 8 + bRdx * 0.25},${trapYR + 5} C${sR - 4},${chestYR - 4} ${sR + 4},228 ${sR + 8},${torsoEnd} Z`;

  const capeEnd = 286;
  const capeWing = 42;

  return (
    <g transform={`translate(${cx},186) scale(${c.bodyScale}) translate(${-cx},-186)`}>
      {/* Full-length flowing cloak / mantle behind torso & legs (extends past knees when fullBody) */}
      {(c.collar === 'capa' || c.collar === 'corrente_capa') && (
        <g stroke={collar.ink} strokeWidth={sw * 0.88} strokeLinejoin="round">
          <path
            d={`M${sL + 4},${trapYL + 6} C${sL - 24},220 ${sL - capeWing},236 ${sL - capeWing + 2},${capeEnd} Q${cx - 34},${capeEnd - 12} ${cx},${capeEnd + 10} Q${cx + 34},${capeEnd - 12} ${sR + capeWing - 2},${capeEnd} C${sR + capeWing},236 ${sR + 24},220 ${sR - 4},${trapYR + 6} Z`}
            fill={collar.shade}
          />
          <path
            d={`M${sL - 10},210 C${sL - 24},310 ${sL - 28},${capeEnd - 40} ${sL - 24},${capeEnd - 4} M${sR + 10},210 C${sR + 24},310 ${sR + 28},${capeEnd - 40} ${sR + 24},${capeEnd - 4}`}
            fill="none"
            stroke={collar.deep}
            strokeWidth="2.4"
            opacity="0.5"
          />
        </g>
      )}

      {/* High royal back collar (+ full mantle train when fullBody) */}
      {c.collar === 'manto_dragao' && (
        <g stroke={collar.ink} strokeWidth={sw * 0.88} strokeLinejoin="round">
          <path
            d={`M${nL - 26},144 C${nL - 10},136 ${cx},134 ${nR + 26},144 L${nR + 18},190 L${nL - 18},190 Z`}
            fill={collar.deep}
          />
        </g>
      )}

      {/* Trapezius + Neck + Base Shoulders & Torso */}
      {isBareMannequin ? (
        <>
          <path
            d={`M${sL - 8},${torsoEnd} C${sL - 4},228 ${sL + 4},${chestYL - 4} ${nL - 10 + bLdx * 0.25},${trapYL + 6} C${nL - 3},${trapYL - 2} ${nL},160 ${nL},144 L${nR},144 C${nR},160 ${nR + 3},${trapYR - 2} ${nR + 10 + bRdx * 0.25},${trapYR + 6} C${sR - 4},${chestYR - 4} ${sR + 4},228 ${sR + 8},${torsoEnd} Z`}
            fill={`url(#skinGrad_${uid})`}
            stroke={skin.ink}
            strokeWidth={sw * 0.9}
            strokeLinejoin="round"
          />
          {/* Crisp under-chin cast shadow onto neck */}
          <path
            d={`M${nL + 0.5},144 Q${cx},164 ${nR - 0.5},144 L${nR},161 Q${cx},173 ${nL},161 Z`}
            fill={skin.deepAO}
            opacity={Math.min(0.92, 0.42 * shadowScale)}
          />
          {/* Subtle neck tendon contours */}
          <path
            d={`M${nL + 2.5},156 Q${cx - m.neckW * 0.35},170 ${cx - 2.5},182`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth="1.15"
            opacity={Math.min(0.85, 0.42 * shadowScale)}
            strokeLinecap="round"
          />
          <path
            d={`M${nR - 2.5},156 Q${cx + m.neckW * 0.35},170 ${cx + 2.5},182`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth="1.15"
            opacity={Math.min(0.85, 0.42 * shadowScale)}
            strokeLinecap="round"
          />
          {c.faceDetail === 'pinta_pescoco' && (
            <circle cx={nR - 4} cy="166" r="1.4" fill={skin.ink} opacity="0.85" />
          )}
          {c.faceDetail === 'tatuagem_pescoco' && (
            <g stroke={c.faceDetailColor || '#1e293b'} strokeWidth="1.1" fill="none" opacity="0.72">
              <path d={`M${nL + 3},160 L${nL + 9},165 L${nL + 4},170 L${nL + 10},174`} />
              <circle cx={nL + 7.5} cy="165" r="1.6" />
            </g>
          )}
        </>
      ) : (
        <>
          <path
            d={`M${nL},144 L${nR},144 C${nR},160 ${nR + 4},${m.trapY - 2} ${nR + 18},${m.trapY + 10} L${nR + 12},198 L${nL - 12},198 L${nL - 18},${m.trapY + 10} C${nL - 4},${m.trapY - 2} ${nL},160 ${nL},144 Z`}
            fill={`url(#skinNeckGrad_${uid})`}
            stroke={skin.ink}
            strokeWidth={sw * 0.85}
          />

          {/* Crisp under-chin cast shadow onto neck */}
          <path
            d={`M${nL + 0.5},144 Q${cx},164 ${nR - 0.5},144 L${nR},161 Q${cx},173 ${nL},161 Z`}
            fill={skin.deepAO}
            opacity={Math.min(0.92, 0.42 * shadowScale)}
          />

          {/* Subtle neck tendon contours */}
          <path
            d={`M${nL + 2.5},156 Q${cx - m.neckW * 0.35},170 ${cx - 2.5},182`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth="1.2"
            opacity={Math.min(0.85, 0.52 * shadowScale)}
            strokeLinecap="round"
          />
          <path
            d={`M${nR - 2.5},156 Q${cx + m.neckW * 0.35},170 ${cx + 2.5},182`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth="1.2"
            opacity={Math.min(0.85, 0.52 * shadowScale)}
            strokeLinecap="round"
          />

          {c.faceDetail === 'pinta_pescoco' && (
            <circle cx={nR - 4} cy="166" r="1.4" fill={skin.ink} opacity="0.85" />
          )}
          {c.faceDetail === 'tatuagem_pescoco' && (
            <g stroke={c.faceDetailColor || '#1e293b'} strokeWidth="1.1" fill="none" opacity="0.72">
              <path d={`M${nL + 3},160 L${nL + 9},165 L${nL + 4},170 L${nL + 10},174`} />
              <circle cx={nL + 7.5} cy="165" r="1.6" />
            </g>
          )}

          {/* Base Shoulders & Torso */}
          <path
            d={torsoPath}
            fill={c.outfit === 'regata' ? `url(#skinGrad_${uid})` : outfitFill}
            stroke={c.outfit === 'regata' ? skin.ink : outfit.ink}
            strokeWidth={sw * 0.92}
            strokeLinejoin="round"
          />
        </>
      )}

      {/* Exposed chest skin & clavicles for open necklines */}
      {openNeckline && (
        <g>
          {!isBareMannequin && c.outfit !== 'regata' && (
            <path
              d={
                c.outfit === 'camisa_aberta' || c.outfit === 'pirata' || c.outfit === 'tunica'
                  ? `M${nL - 4},${m.trapY + 6} L${cx},212 L${nR + 4},${m.trapY + 6} Z`
                  : c.outfit === 'vestido' || c.outfit === 'gotico'
                    ? `M${nL - 14},${m.trapY + 8} Q${cx},214 ${nR + 14},${m.trapY + 8} Q${cx},${m.trapY + 2} ${nL - 14},${m.trapY + 8} Z`
                    : `M${nL - 5},${m.trapY + 5} Q${cx},202 ${nR + 5},${m.trapY + 5} Z`
              }
              fill={`url(#skinNeckGrad_${uid})`}
            />
          )}
          <path
            d={`M${cx - 4},184 Q${cx},187 ${cx + 4},184`}
            fill="none"
            stroke={skin.deepAO}
            strokeWidth={Math.min(1.4, Math.max(0.5, sw * 0.72))}
            opacity={Math.min(0.85, 0.45 * Math.max(0.25, shadowScale))}
            strokeLinecap="round"
          />
          <path
            d={`M${cx - 6},186 Q${cx - m.shoulderW * 0.34},189 ${cx - m.shoulderW * 0.54},183`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth={Math.min(1.5, Math.max(0.5, sw * 0.78))}
            opacity={Math.min(0.85, 0.55 * Math.max(0.25, shadowScale))}
            strokeLinecap="round"
          />
          <path
            d={`M${cx + 6},186 Q${cx + m.shoulderW * 0.34},189 ${cx + m.shoulderW * 0.54},183`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth={Math.min(1.5, Math.max(0.5, sw * 0.78))}
            opacity={Math.min(0.85, 0.55 * Math.max(0.25, shadowScale))}
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Subtle torso cel-shading side shadows */}
      {c.outfit !== 'regata' && !isBareMannequin && (
        <g stroke="none" opacity={Math.min(0.9, 0.32 * shadowScale)}>
          <path
            d={`M${wL + 1},${torsoEnd} C${wL},244 ${sL + 10},224 ${sL + 14},210 L${sL + 22},214 C${sL + 18},230 ${wL + 10},246 ${wL + 10},${torsoEnd} Z`}
            fill={outfit.deep}
          />
          <path
            d={`M${wR - 1},${torsoEnd} C${wR},244 ${sR - 10},224 ${sR - 14},210 L${sR - 22},214 C${sR - 18},230 ${wR - 10},246 ${wR - 10},${torsoEnd} Z`}
            fill={outfit.deep}
          />
        </g>
      )}
      {isBareMannequin && shadowScale > 0.01 && (
        <g stroke="none" opacity={Math.min(0.85, 0.28 * shadowScale)}>
          <path
            d={`M${wL + 1},${torsoEnd} C${wL},244 ${sL + 10},224 ${sL + 14},210 L${sL + 22},214 C${sL + 18},230 ${wL + 10},246 ${wL + 10},${torsoEnd} Z`}
            fill={skin.midShade}
          />
          <path
            d={`M${wR - 1},${torsoEnd} C${wR},244 ${sR - 10},224 ${sR - 14},210 L${sR - 22},214 C${sR - 18},230 ${wR - 10},246 ${wR - 10},${torsoEnd} Z`}
            fill={skin.midShade}
          />
        </g>
      )}

      {/* Outfit-specific sculpted details */}
      {c.outfit === 'regata' && (
        <path
          d={`M${wL + 2},${torsoEnd} L${sL + 20},182 L${nL - 2},178 Q${cx},202 ${nR + 2},178 L${sR - 20},182 L${wR - 2},${torsoEnd} Z`}
          fill={outfitFill}
          stroke={outfit.ink}
          strokeWidth={sw * 0.85}
        />
      )}
      {c.outfit === 'camiseta' && (
        <path
          d={`M${nL - 6},${m.trapY + 6} Q${cx},204 ${nR + 6},${m.trapY + 6}`}
          fill="none"
          stroke={accent.base}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      )}
      {c.outfit === 'camisa_aberta' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.7}>
          <path d={`M${nL - 5},${m.trapY + 4} L138,192 L150,204 L${cx},212`} fill={outfit.highlight} />
          <path d={`M${nR + 5},${m.trapY + 4} L182,192 L170,204 L${cx},212`} fill={outfit.highlight} />
          <line x1={cx} y1="212" x2={cx} y2={torsoEnd} stroke={outfit.deep} strokeWidth="1.3" />
          {[222, 238, 254].map((y) => (
            <circle key={y} cx={cx + 3} cy={y} r="1.7" fill={accent.base} stroke="none" />
          ))}
        </g>
      )}
      {c.outfit === 'gola_alta' && (
        <g>
          <path
            d={`M${nL - 2},160 Q${cx},166 ${nR + 2},160 L${nR + 5},182 Q${cx},188 ${nL - 5},182 Z`}
            fill={outfitFill}
            stroke={outfit.ink}
            strokeWidth={sw * 0.85}
          />
          <path d={`M${nL},170 Q${cx},174 ${nR},170`} fill="none" stroke={outfit.deep} strokeWidth="1.2" opacity="0.6" />
        </g>
      )}
      {c.outfit === 'sueter' && (
        <g>
          <path d={`M${nL - 7},${m.trapY + 6} Q${cx},198 ${nR + 7},${m.trapY + 6}`} fill="none" stroke={outfit.shade} strokeWidth="5.5" />
          <path d={`M${nL - 7},${m.trapY + 6} Q${cx},198 ${nR + 7},${m.trapY + 6}`} fill="none" stroke={accent.base} strokeWidth="1.2" strokeDasharray="2.5 2.5" opacity="0.55" />
          {[-20, -10, 0, 10, 20].map((dx) => (
            <line
              key={dx}
              x1={cx + dx}
              y1={194 + Math.abs(dx) * 0.25}
              x2={cx + dx}
              y2={torsoEnd}
              stroke={outfit.deep}
              strokeWidth="1.2"
              opacity="0.32"
            />
          ))}
        </g>
      )}
      {c.outfit === 'moletom' && (
        <g>
          <path
            d={`M${nL - 16},${m.trapY + 4} Q${cx},202 ${nR + 16},${m.trapY + 4} C${nR + 18},202 ${nR + 4},212 ${cx},212 C${nL - 4},212 ${nL - 18},202 ${nL - 16},${m.trapY + 4} Z`}
            fill={outfit.shade}
            stroke={outfit.ink}
            strokeWidth={sw * 0.8}
          />
          <path d="M150,204 C148,220 147,232 146,244" fill="none" stroke={accent.highlight} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M170,204 C172,220 173,232 174,244" fill="none" stroke={accent.highlight} strokeWidth="2.4" strokeLinecap="round" />
          <line x1={cx} y1="212" x2={cx} y2={torsoEnd} stroke={outfit.deep} strokeWidth="1.2" opacity="0.5" />
        </g>
      )}
      {c.outfit === 'esportivo' && (
        <g>
          <path d={`M${sL + 6},196 L${wL + 8},${torsoEnd} M${sR - 6},196 L${wR - 8},${torsoEnd}`} stroke={accent.base} strokeWidth="4.5" opacity="0.85" />
          <path d={`M${nL - 4},${m.trapY + 3} L${cx},204 L${nR + 4},${m.trapY + 3}`} fill="none" stroke={accent.base} strokeWidth="3" />
          <line x1={cx} y1="204" x2={cx} y2={torsoEnd} stroke="#e2e8f0" strokeWidth="1.8" />
        </g>
      )}
      {c.outfit === 'jaqueta' && (
        <g>
          <rect x="143" y="180" width="34" height={torsoEnd - 180} fill={accent.shade} />
          <path d={`M143,178 L131,196 L141,208 L134,218 L143,${torsoEnd}`} fill={outfit.highlight} stroke={outfit.ink} strokeWidth={sw * 0.7} />
          <path d={`M177,178 L189,196 L179,208 L186,218 L177,${torsoEnd}`} fill={outfit.highlight} stroke={outfit.ink} strokeWidth={sw * 0.7} />
          <line x1="143" y1="182" x2="143" y2={torsoEnd} stroke="#cbd5e1" strokeWidth="1.6" strokeDasharray="2.5 2" />
          <line x1="177" y1="182" x2="177" y2={torsoEnd} stroke="#cbd5e1" strokeWidth="1.6" strokeDasharray="2.5 2" />
        </g>
      )}
      {c.outfit === 'couro' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.75}>
          <polygon points="144,180 160,222 176,180" fill={accent.deep} />
          <path d={`M144,178 L122,196 L137,212 L127,218 L155,${torsoEnd} L145,180 Z`} fill={outfit.highlight} />
          <path d={`M176,178 L198,196 L183,212 L193,218 L165,${torsoEnd} L175,180 Z`} fill={outfit.highlight} />
          <circle cx="130" cy="198" r="1.9" fill="#d8dfe8" stroke="none" />
          <circle cx="190" cy="198" r="1.9" fill="#d8dfe8" stroke="none" />
          <path d={`M155,216 L149,${torsoEnd}`} stroke="#cbd5e1" strokeWidth="1.6" />
        </g>
      )}
      {c.outfit === 'trench' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.72}>
          <polygon points="144,176 160,234 176,176" fill="#f0ede6" />
          <path d={`M142,174 L120,196 L135,210 L126,218 L156,${torsoEnd} L144,178 Z`} fill={outfit.highlight} />
          <path d={`M178,174 L200,196 L185,210 L194,218 L164,${torsoEnd} L176,178 Z`} fill={outfit.highlight} />
          {[226, 248].map((y) => (
            <g key={y} fill={accent.base} stroke="none">
              <circle cx="146" cy={y} r="2.4" />
              <circle cx="174" cy={y} r="2.4" />
            </g>
          ))}
        </g>
      )}
      {(c.outfit === 'blazer' || c.outfit === 'colegial') && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.7}>
          <polygon points="144,176 160,242 176,176" fill="#f4f2ed" />
          <polygon points="142,174 126,198 138,208 132,214 157,248 145,178" fill={outfit.highlight} />
          <polygon points="178,174 194,198 182,208 188,214 163,248 175,178" fill={outfit.highlight} />
          {c.outfit === 'colegial' && (
            <polygon points="156,190 164,190 163,234 160,242 157,234" fill={accent.base} />
          )}
          <rect x="176" y="222" width="14" height="3" rx="1" fill={accent.base} stroke="none" />
        </g>
      )}
      {c.outfit === 'militar' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.75}>
          <path d={`M${nL - 4},168 L${nR + 4},168 L${nR + 6},186 L${nL - 6},186 Z`} fill={outfit.deep} />
          <path d={`M${nL - 4},170 L${nR + 4},170`} stroke={accent.base} strokeWidth="2" />
          <line x1={cx} y1="186" x2={cx} y2={torsoEnd} stroke={accent.base} strokeWidth="1.9" />
          {[198, 218, 238].map((y) => (
            <g key={y} fill={accent.highlight} stroke="none">
              <circle cx="145" cy={y} r="2.2" />
              <circle cx="175" cy={y} r="2.2" />
              <line x1="145" y1={y} x2="175" y2={y} stroke={accent.base} strokeWidth="1.1" opacity="0.6" />
            </g>
          ))}
          <rect x={sL + 4} y={m.chestY - 14} width="22" height="8" rx="3" transform={`rotate(-14 ${sL + 14} ${m.chestY - 10})`} fill={accent.base} />
          <rect x={sR - 26} y={m.chestY - 14} width="22" height="8" rx="3" transform={`rotate(14 ${sR - 14} ${m.chestY - 10})`} fill={accent.base} />
        </g>
      )}
      {(c.outfit === 'mago' || c.outfit === 'realeza' || c.outfit === 'sacerdote') && (
        <g>
          <path d={`M${nL - 5},${m.trapY + 5} L${cx},254 L${nR + 5},${m.trapY + 5}`} fill={outfit.deep} stroke={accent.base} strokeWidth="3.8" strokeLinejoin="round" />
          <polygon points="160,198 168,210 160,222 152,210" fill={accent.base} stroke={outfit.ink} strokeWidth="1" />
          <polygon points="160,202 164.5,210 160,218 155.5,210" fill={c.eyeColorLeft} opacity="0.85" />
          {c.outfit === 'realeza' && (
            <g stroke={outfit.ink} strokeWidth="0.95">
              <path d={`M${sL + 4},190 C${sL + 20},178 ${sL + 32},180 ${sL + 38},194 L${sL + 10},204 Z`} fill={accent.base} />
              <path d={`M${sR - 4},190 C${sR - 20},178 ${sR - 32},180 ${sR - 38},194 L${sR - 10},204 Z`} fill={accent.base} />
              <path d="M126,196 Q160,218 194,196" fill="none" stroke={accent.highlight} strokeWidth="1.8" strokeDasharray="3 2.5" />
            </g>
          )}
          {c.outfit === 'sacerdote' && (
            <g fill={accent.base} stroke="none">
              <rect x="158" y="226" width="4" height="22" rx="1" />
              <rect x="152" y="233" width="16" height="3.5" rx="1" />
            </g>
          )}
        </g>
      )}
      {(c.outfit === 'armadura' || c.outfit === 'paladino') && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.85} strokeLinejoin="round">
          <path
            d={`M${sL + 16},196 Q${cx},224 ${sR - 16},196 L${wR - 2},${torsoEnd} L${wL + 2},${torsoEnd} Z`}
            fill={`url(#metalGrad_${uid})`}
          />
          <line x1={cx} y1="210" x2={cx} y2={torsoEnd} stroke={outfit.ink} strokeWidth="1.3" opacity="0.55" />
          <path d={`M${sL - 6},208 C${sL - 2},180 ${sL + 22},174 ${sL + 40},190 L${sL + 30},216 Z`} fill={outfit.highlight} />
          <path d={`M${sR + 6},208 C${sR + 2},180 ${sR - 22},174 ${sR - 40},190 L${sR - 30},216 Z`} fill={outfit.highlight} />
          <path d={`M${sL - 4},206 L${sL + 28},214 M${sR + 4},206 L${sR - 28},214`} stroke={accent.base} strokeWidth="2.4" />
          <path d={`M${sL + 18},196 Q${cx},222 ${sR - 18},196`} fill="none" stroke={accent.base} strokeWidth="2.2" />
          <polygon points="160,214 168,230 160,246 152,230" fill={accent.base} />
        </g>
      )}
      {c.outfit === 'assassino' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.8}>
          <path d={`M${nL - 12},${m.trapY + 4} L172,${torsoEnd} L148,${torsoEnd} L${nL - 18},194 Z`} fill={outfit.deep} />
          <path d={`M${nR + 12},${m.trapY + 4} L148,${torsoEnd} L172,${torsoEnd} L${nR + 18},194 Z`} fill={outfit.shade} />
          <line x1={sL + 18} y1="188" x2={wR - 6} y2={torsoEnd} stroke={accent.base} strokeWidth="6" />
          <rect x="162" y="220" width="11" height="8" rx="1.5" fill="#d8dfe8" />
        </g>
      )}
      {c.outfit === 'pirata' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.72}>
          <path d={`M144,178 L160,214 L176,178 L184,${torsoEnd} L136,${torsoEnd} Z`} fill="#f0ede6" />
          <path d="M154,194 L166,200 M166,194 L154,200 M155,204 L165,210 M165,204 L155,210" stroke="#8d5736" strokeWidth="1.2" />
          <path d={`M${sL + 10},192 L144,178 L140,${torsoEnd} L${wL},${torsoEnd} Z`} fill={outfitFill} />
          <path d={`M${sR - 10},192 L176,178 L180,${torsoEnd} L${wR},${torsoEnd} Z`} fill={outfitFill} />
          <path d={`M142,184 L138,${torsoEnd} M178,184 L182,${torsoEnd}`} stroke={accent.base} strokeWidth="2.8" />
        </g>
      )}
      {(c.outfit === 'kimono' || c.outfit === 'samurai') && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.78}>
          <path d={`M184,176 L134,${torsoEnd} L152,${torsoEnd} L194,186 Z`} fill="#f0ede6" />
          <path d={`M136,176 L186,${torsoEnd} L168,${torsoEnd} L126,186 Z`} fill={accent.base} />
          <path d={`M132,180 L178,${torsoEnd}`} fill="none" stroke={outfit.highlight} strokeWidth="2.8" />
          {c.outfit === 'samurai' && (
            <g fill={outfit.deep}>
              <rect x={sL - 2} y="192" width="28" height="11" rx="2.5" transform={`rotate(-16 ${sL + 10} 197)`} />
              <rect x={sL - 5} y="204" width="30" height="10" rx="2.5" transform={`rotate(-14 ${sL + 8} 209)`} />
              <rect x={sR - 26} y="192" width="28" height="11" rx="2.5" transform={`rotate(16 ${sR - 10} 197)`} />
              <rect x={sR - 25} y="204" width="30" height="10" rx="2.5" transform={`rotate(14 ${sR - 8} 209)`} />
            </g>
          )}
        </g>
      )}
      {(c.outfit === 'vestido' || c.outfit === 'gotico') && (
        <g>
          <path d={`M${nL - 14},${m.trapY + 8} Q${cx},214 ${nR + 14},${m.trapY + 8}`} fill="none" stroke="#f0ede6" strokeWidth="3.2" strokeDasharray="3.5 2" />
          <rect x="152" y="202" width="16" height={torsoEnd - 202} fill={accent.shade} opacity="0.9" />
          {c.outfit === 'gotico' && (
            <g stroke="#f0ede6" strokeWidth="1.1" opacity="0.85">
              {[210, 224, 238, 252].map((y) => (
                <g key={y}>
                  <line x1="153" y1={y} x2="167" y2={y + 8} />
                  <line x1="167" y1={y} x2="153" y2={y + 8} />
                </g>
              ))}
            </g>
          )}
        </g>
      )}
      {c.outfit === 'tunica' && (
        <g>
          <path d={`M${nL - 4},${m.trapY + 6} L${cx},212 L${nR + 4},${m.trapY + 6}`} fill="none" stroke={accent.base} strokeWidth="2.6" />
          <rect x={wL + 2} y="242" width={m.waistW * 2 - 4} height="9" fill={accent.shade} stroke={outfit.ink} strokeWidth="0.9" />
          <rect x="155" y="240" width="10" height="13" rx="1.5" fill={accent.highlight} stroke={outfit.ink} strokeWidth="0.9" />
        </g>
      )}
      {c.outfit === 'cyber' && (
        <g stroke={accent.base} strokeWidth="1.7" fill="none">
          <path d={`M${sL + 22},186 L142,208 L178,208 L${sR - 22},186`} />
          <path d={`M${sL + 14},220 L144,220 L152,238 L168,238 L176,220 L${sR - 14},220`} />
          <circle cx={cx} cy="220" r="5.5" fill={accent.base} fillOpacity="0.25" />
          <circle cx={cx} cy="220" r="2.5" fill="#ffffff" stroke="none" />
          <path d={`M${nL - 6},168 L${nR + 6},168 L${nR + 10},184 L${nL - 10},184 Z`} fill={outfit.deep} stroke={accent.base} strokeWidth="1.1" />
        </g>
      )}

      {/* Necklaces */}
      {c.necklace !== 'nenhum' && (
        <g>
          {c.necklace === 'choker' && (
            <g>
              <path d={`M${nL - 1},164 Q${cx},169 ${nR + 1},164 L${nR + 2},171 Q${cx},176 ${nL - 2},171 Z`} fill="#14151a" stroke={neckColMat.ink} strokeWidth="0.85" />
              <circle cx={cx} cy="169" r="2.8" fill={neckColMat.highlight} stroke={neckColMat.ink} strokeWidth="0.75" />
            </g>
          )}
          {c.necklace === 'gargantilha_renda' && (
            <g>
              <path d={`M${nL - 1},162 Q${cx},168 ${nR + 1},162 L${nR + 2},171 Q${cx},177 ${nL - 2},171 Z`} fill="#191620" stroke={neckColMat.ink} strokeWidth="0.8" />
              <polygon points="160,167 163.5,173 160,179 156.5,173" fill={c.outfitAccent || '#8f242c'} stroke={neckColMat.highlight} strokeWidth="0.85" />
            </g>
          )}
          {c.necklace === 'pingente' && (
            <g>
              <path d={`M${nL + 1},171 Q${cx},196 ${nR - 1},171`} fill="none" stroke={neckColMat.highlight} strokeWidth="1.4" />
              <polygon points="160,185 165,193 160,201 155,193" fill={c.eyeColorLeft} stroke={neckColMat.highlight} strokeWidth="1.2" />
              <circle cx="158.5" cy="191" r="1.2" fill="#ffffff" opacity="0.8" />
            </g>
          )}
          {c.necklace === 'medalhao' && (
            <g>
              <path d={`M${nL},171 Q${cx},198 ${nR},171`} fill="none" stroke={neckColMat.base} strokeWidth="1.7" />
              <circle cx={cx} cy="194" r="6.5" fill={neckColMat.base} stroke={neckColMat.ink} strokeWidth="0.9" />
              <circle cx={cx} cy="194" r="4" fill="none" stroke={neckColMat.highlight} strokeWidth="0.9" />
            </g>
          )}
          {c.necklace === 'runa' && (
            <g>
              <path d={`M${nL + 1},171 Q${cx},196 ${nR - 1},171`} fill="none" stroke="#5e341e" strokeWidth="1.6" />
              <polygon points="160,185 166,192 164,202 156,202 154,192" fill="#1e293b" stroke={neckColMat.base} strokeWidth="1" />
              <path d="M160,189 L160,198 M157,192 L163,196" stroke={c.handPropColor || '#86efac'} strokeWidth="1.1" />
            </g>
          )}
          {c.necklace === 'perolas' && (
            <g fill="#f4f2ed" stroke={skin.ink} strokeWidth="0.55">
              {[-14, -9, -4.5, 0, 4.5, 9, 14].map((dx, i) => (
                <circle key={i} cx={cx + dx} cy={176 + (7.5 - Math.abs(dx) * 0.4)} r="2.4" />
              ))}
            </g>
          )}
          {c.necklace === 'corrente' && (
            <path d={`M${nL - 1},172 Q${cx},198 ${nR + 1},172`} fill="none" stroke={neckColMat.highlight} strokeWidth="2.8" strokeDasharray="3.5 2" strokeLinecap="round" />
          )}
          {c.necklace === 'lua' && (
            <g>
              <path d={`M${nL + 1},171 Q${cx},194 ${nR - 1},171`} fill="none" stroke={neckColMat.highlight} strokeWidth="1.4" />
              <path d="M163,185 A5.5,5.5 0 1 0 163,196 A4,4 0 1 1 163,185 Z" fill={neckColMat.highlight} />
            </g>
          )}
          {c.necklace === 'dogtag' && (
            <g>
              <path d={`M${nL + 1},171 Q${cx},196 ${nR - 1},171`} fill="none" stroke="#cbd5e1" strokeWidth="1.2" strokeDasharray="1.8 1.8" />
              <rect x="157" y="189" width="6.5" height="11" rx="1.8" fill="#94a3b8" stroke={neckColMat.ink} strokeWidth="0.8" />
              <rect x="159" y="191" width="6.5" height="11" rx="1.8" fill="#cbd5e1" stroke={neckColMat.ink} strokeWidth="0.8" />
            </g>
          )}
          {c.necklace === 'colar_presas' && (
            <g>
              <path d={`M${nL - 1},171 Q${cx},194 ${nR + 1},171`} fill="none" stroke="#4f3222" strokeWidth="1.6" />
              {[-9, -4.5, 0, 4.5, 9].map((dx, i) => (
                <polygon
                  key={i}
                  points={`${cx + dx - 1.6},${180 + (7 - Math.abs(dx) * 0.5)} ${cx + dx + 1.6},${180 + (7 - Math.abs(dx) * 0.5)} ${cx + dx},${189 + (7 - Math.abs(dx) * 0.5) + (i === 2 ? 3 : 0)}`}
                  fill="#f0ede6"
                  stroke={skin.ink}
                  strokeWidth="0.55"
                />
              ))}
            </g>
          )}
          {c.necklace === 'gravata_bolo' && (
            <g>
              <path d={`M${nL + 1},171 L${cx},192 L${nR - 1},171 M157,192 L154,218 M163,192 L166,218`} fill="none" stroke="#2f221b" strokeWidth="1.6" />
              <ellipse cx={cx} cy="190" rx="4.8" ry="6" fill={neckColMat.base} stroke={neckColMat.ink} strokeWidth="0.85" />
            </g>
          )}
        </g>
      )}

      {/* Front Collars / Scarves / Mantles */}
      {c.collar !== 'nenhum' && c.collar !== 'capa' && (
        <g stroke={collar.ink} strokeWidth={sw * 0.82} strokeLinejoin="round">
          {c.collar === 'corrente_capa' && (
            <g>
              <path d={`M${sL + 8},192 Q${cx},208 ${sR - 8},192`} fill="none" stroke={accent.highlight} strokeWidth="1.8" strokeDasharray="3 2" />
              <circle cx={sL + 18} cy="194" r="4.8" fill={accent.base} stroke={collar.ink} strokeWidth="1" />
              <circle cx={sR - 18} cy="194" r="4.8" fill={accent.base} stroke={collar.ink} strokeWidth="1" />
            </g>
          )}
          {c.collar === 'capuz' && (
            <g>
              <path d={`M${nL - 22},${m.trapY + 2} C${nL - 14},160 ${nR + 14},160 ${nR + 22},${m.trapY + 2} C${nR + 14},204 ${nL - 14},204 ${nL - 22},${m.trapY + 2} Z`} fill={collar.base} />
              <path d={`M${nL - 14},178 Q${cx},194 ${nR + 14},178`} fill="none" stroke={collar.deep} strokeWidth="1.6" opacity="0.65" />
            </g>
          )}
          {(c.collar === 'cachecol' || c.collar === 'cachecol_tricot') && (
            <g>
              <path
                d={`M${nL - 18},164 C${nL - 6},160 ${nR + 6},160 ${nR + 18},164 C${nR + 22},178 ${nR + 12},192 ${cx},194 C${nL - 12},192 ${nL - 22},178 ${nL - 18},164 Z`}
                fill={collar.base}
              />
              <path d="M168,184 L188,182 L195,236 L172,232 Z" fill={collar.shade} />
              <path d={`M${nL - 14},174 Q${cx},186 ${nR + 14},174`} fill="none" stroke={collar.deep} strokeWidth="1.5" opacity="0.55" />
              {c.collar === 'cachecol_tricot' && (
                <path d="M173,232 L172,242 M180,234 L179,243 M186,235 L186,244 M192,236 L193,245" stroke={collar.highlight} strokeWidth="1.8" strokeLinecap="round" />
              )}
            </g>
          )}
          {c.collar === 'manto_pele' && (
            <g>
              <path
                d={`M${sL - 2},194 L${sL + 4},178 L${sL + 12},180 L${sL + 18},168 L${nL - 12},172 L${nL - 6},166 L150,178 L${cx},173 L170,178 L${nR + 6},166 L${nR + 12},172 L${sR - 18},168 L${sR - 12},180 L${sR - 4},178 L${sR + 2},194 L${sR - 6},202 L${sR - 12},198 L${sR - 18},208 L${sR - 26},200 L182,208 L172,200 L164,208 L${cx},202 L156,208 L148,200 L138,208 L${sL + 26},200 L${sL + 18},208 L${sL + 12},198 L${sL + 6},202 Z`}
                fill={collar.base}
              />
              <path
                d={`M${sL + 8},196 L${sL + 22},205 L150,200 L${cx},200 L170,200 L${sR - 22},205 L${sR - 8},196 C${sR - 18},188 178,186 ${cx},189 C142,186 ${sL + 18},188 ${sL + 8},196 Z`}
                fill={collar.shade}
                opacity="0.48"
                stroke="none"
              />
            </g>
          )}
          {c.collar === 'xale' && (
            <g>
              <path d={`M${sL},198 Q${cx},168 ${sR},198 L${sR - 10},228 Q${cx},206 ${sL + 10},228 Z`} fill={collar.base} opacity="0.96" />
              <path d={`M${sL + 8},222 Q${cx},200 ${sR - 8},222`} fill="none" stroke={accent.base} strokeWidth="1.6" opacity="0.7" />
            </g>
          )}
          {c.collar === 'estola' && (
            <g>
              <path d={`M${nL - 12},${m.trapY + 2} L${nL - 2},${torsoEnd} L${nL + 14},${torsoEnd} L${nL + 4},${m.trapY + 8} Z`} fill={collar.base} />
              <path d={`M${nR + 12},${m.trapY + 2} L${nR + 2},${torsoEnd} L${nR - 14},${torsoEnd} L${nR - 4},${m.trapY + 8} Z`} fill={collar.base} />
              <path d={`M${nL - 4},208 L${nL + 4},208 M${nR - 4},208 L${nR + 4},208 M${nL - 3},226 L${nL + 5},226 M${nR - 5},226 L${nR + 3},226`} stroke={accent.highlight} strokeWidth="1.5" />
            </g>
          )}
          {c.collar === 'cinto_peito' && (
            <g>
              <path d={`M${sL + 10},186 L${sL + 22},180 L${wR - 4},${torsoEnd} L${wR - 18},${torsoEnd} Z`} fill={collar.base} />
              <rect x="164" y="212" width="12" height="15" rx="2.5" transform="rotate(-24 170 219)" fill={accent.base} />
            </g>
          )}
          {c.collar === 'laco' && (
            <g fill={collar.base}>
              <path d="M160,190 C148,180 136,178 138,190 C136,202 148,200 160,190 Z" />
              <path d="M160,190 C172,180 184,178 182,190 C184,202 172,200 160,190 Z" />
              <path d="M157,194 L148,218 L156,214 Z M163,194 L172,218 L164,214 Z" fill={collar.shade} />
              <circle cx="160" cy="190" r="4.2" fill={collar.highlight} />
            </g>
          )}
          {c.collar === 'gravata' && (
            <g fill={collar.base}>
              <polygon points="155,180 165,180 163,190 157,190" fill={collar.highlight} />
              <polygon points="157,190 163,190 167,236 160,248 153,236" />
            </g>
          )}
          {c.collar === 'gargantilha_laco' && (
            <g>
              <path d="M146,180 Q160,188 174,180 L170,224 Q160,232 150,224 Z" fill="#f0ede6" />
              <path d="M153,190 L152,220 M160,192 L160,224 M167,190 L168,220" stroke="#cbd5e1" strokeWidth="1.1" />
              <ellipse cx="160" cy="188" rx="4.8" ry="6" fill={collar.base} stroke={accent.highlight} strokeWidth="1.2" />
            </g>
          )}
          {c.collar === 'bandana' && (
            <g>
              <path d={`M${nL - 12},170 Q${cx},178 ${nR + 12},170 L${cx},214 Z`} fill={collar.base} />
              <path d={`M${nL - 5},181 Q${cx},190 ${nR + 5},181`} fill="none" stroke={collar.highlight} strokeWidth="1.3" opacity="0.55" />
            </g>
          )}
          {c.collar === 'ombreira' && (
            <g fill={collar.base}>
              <path d={`M${sL - 6},204 Q${sL + 10},174 ${sL + 38},184 L${sL + 26},210 Z`} />
              <path d={`M${sR + 6},204 Q${sR - 10},174 ${sR - 38},184 L${sR - 26},210 Z`} />
              <path d={`M${sL - 3},202 L${sL + 24},208 M${sR + 3},202 L${sR - 24},208`} stroke={accent.highlight} strokeWidth="1.8" />
            </g>
          )}
        </g>
      )}

      {/* Rim light along shadow shoulder */}
      {rimOpacity > 0.02 && rimSide !== 0 && (
        <path
          d={
            rimSide > 0
              ? `M${nR + 9},${m.trapY + 6} C${sR - 4},${m.chestY - 12} ${sR},${m.chestY + 8} ${sR - 8},242`
              : `M${nL - 9},${m.trapY + 6} C${sL + 4},${m.chestY - 12} ${sL},${m.chestY + 8} ${sL + 8},242`
          }
          fill="none"
          stroke={rimColor}
          strokeWidth={Math.max(1.5, sw * 1.1)}
          strokeLinecap="round"
          opacity={rimOpacity * 0.65}
        />
      )}
    </g>
  );
}

/** Foreground props anchored to right hand (fullBody: ~228, 336; bust portrait: ~240, 224) */
export function renderHandProp(ctx: OutfitRenderCtx) {
  const { c, uid, sw } = ctx;
  if (c.handProp === 'nenhum') return null;
  const col = c.handPropColor || '#d4ad55';
  const mat = makeMat(col, c.outlineColor);

  const px = 238;
  const py = 222;
  const sc = 0.64;

  const renderPropInner = () => {
    switch (c.handProp) {
      case 'orbe':
        return (
          <g>
            <circle r="34" fill={col} opacity="0.22" filter={`url(#softBlur_${uid})`} />
            <circle r="21" fill={mat.deep} stroke={mat.highlight} strokeWidth="1.4" />
            <circle r="18" fill={col} opacity="0.72" />
            <ellipse cx="-6" cy="-7" rx="6.5" ry="4" transform="rotate(-28 -6 -7)" fill="#ffffff" opacity="0.82" />
            <circle cx="7" cy="8" r="3" fill={mat.highlight} opacity="0.7" />
          </g>
        );
      case 'cristal':
        return (
          <g transform="rotate(10)" stroke={mat.ink} strokeWidth={sw * 0.9}>
            <polygon points="0,-34 18,-6 12,30 0,40 -12,30 -18,-6" fill={col} opacity="0.92" />
            <polygon points="0,-34 18,-6 0,40" fill={mat.shade} stroke="none" opacity="0.45" />
            <polygon points="0,-34 -18,-6 -4,-4" fill="#ffffff" stroke="none" opacity="0.48" />
          </g>
        );
      case 'espada':
        return (
          <g transform="translate(8,-28) rotate(12)" stroke={mat.ink} strokeWidth={sw * 0.9}>
            <polygon points="0,-122 -7,-96 -6,42 6,42 7,-96" fill={mat.highlight} />
            <polygon points="0,-122 0,42 6,42 7,-96" fill={mat.shade} stroke="none" opacity="0.55" />
            <rect x="-22" y="40" width="44" height="8" rx="3" fill="#d4ad55" />
            <rect x="-4.5" y="48" width="9" height="44" rx="2" fill="#3d2215" />
            <circle cx="0" cy="96" r="7" fill="#d4ad55" />
          </g>
        );
      case 'adaga':
        return (
          <g transform="rotate(-24)" stroke={mat.ink} strokeWidth={sw * 0.9}>
            <polygon points="0,-58 -8,-28 -5,14 5,14 8,-28" fill={mat.highlight} />
            <polygon points="0,-58 0,14 5,14 8,-28" fill={mat.shade} stroke="none" opacity="0.5" />
            <path d="M-16,14 Q0,20 16,14 L14,22 Q0,26 -14,22 Z" fill="#d4ad55" />
            <rect x="-4" y="22" width="8" height="32" rx="2" fill="#2f221b" />
          </g>
        );
      case 'foice':
        return (
          <g transform="translate(12,-28) rotate(10)" stroke={mat.ink} strokeWidth={sw}>
            <rect x="-4" y="-96" width="8" height="236" rx="2" fill="#242329" />
            <path d="M-2,-92 C-66,-100 -94,-58 -82,-18 C-62,-56 -32,-68 -2,-66 Z" fill={mat.highlight} />
            <path d="M-2,-92 C-56,-94 -82,-64 -82,-18 C-74,-52 -46,-76 -2,-78 Z" fill="#ffffff" stroke="none" opacity="0.45" />
          </g>
        );
      case 'arco':
        return (
          <g transform="translate(8,-18) rotate(8)" fill="none">
            <path d="M-14,-118 C36,-54 36,54 -14,118" stroke="#5e341e" strokeWidth="7.5" strokeLinecap="round" />
            <path d="M-14,-118 C36,-54 36,54 -14,118" stroke="#ba7a3e" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
            <line x1="-14" y1="-116" x2="-14" y2="116" stroke="#e2e8f0" strokeWidth="1.2" opacity="0.75" />
          </g>
        );
      case 'cajado':
        return (
          <g transform="translate(10,-32) rotate(8)" stroke={mat.ink} strokeWidth={sw * 0.9}>
            <rect x="-4.5" y="-58" width="9" height="216" rx="3" fill="#4f3222" />
            <path d="M0,-62 C-24,-70 -26,-106 0,-116 C26,-106 24,-70 0,-62 Z" fill="none" stroke="#d4ad55" strokeWidth="4.5" />
            <circle cx="0" cy="-89" r="11" fill={col} />
            <circle cx="-3" cy="-93" r="3.5" fill="#ffffff" stroke="none" opacity="0.8" />
          </g>
        );
      case 'pistola_arcane':
        return (
          <g transform="rotate(-14)" stroke={mat.ink} strokeWidth={sw * 0.85}>
            <rect x="-24" y="-12" width="54" height="16" rx="3" fill="#1d2432" />
            <rect x="-18" y="-8" width="38" height="4" rx="1" fill={col} stroke="none" />
            <path d="M12,4 L26,4 L34,34 L18,36 Z" fill="#4f3222" />
            <circle cx="10" cy="-4" r="3" fill="#d4ad55" stroke="none" />
          </g>
        );
      case 'livro':
        return (
          <g transform="translate(-8,6) rotate(-10)" stroke={mat.ink} strokeWidth={sw * 0.9}>
            <rect x="-30" y="-22" width="60" height="48" rx="4" fill={mat.deep} />
            <rect x="-26" y="-18" width="52" height="40" rx="2" fill="none" stroke="#d4ad55" strokeWidth="1.6" />
            <polygon points="0,-8 8,2 0,12 -8,2" fill="#d4ad55" stroke="none" />
            <rect x="-30" y="-22" width="10" height="48" rx="2" fill={mat.base} />
          </g>
        );
      case 'lanterna':
        return (
          <g transform="translate(4,12)" stroke={mat.ink} strokeWidth={sw * 0.85}>
            <circle cx="0" cy="4" r="34" fill={col} opacity="0.2" filter={`url(#softBlur_${uid})`} stroke="none" />
            <path d="M-8,-28 Q0,-42 8,-28" fill="none" stroke="#d4ad55" strokeWidth="2.5" />
            <polygon points="-16,-18 16,-18 10,-28 -10,-28" fill="#1d2432" />
            <rect x="-13" y="-18" width="26" height="36" rx="3" fill={col} opacity="0.88" />
            <circle cx="0" cy="0" r="7" fill="#ffffff" stroke="none" opacity="0.7" />
            <line x1="0" y1="-18" x2="0" y2="18" stroke="#1d2432" strokeWidth="2" />
            <rect x="-17" y="18" width="34" height="7" rx="2" fill="#1d2432" />
          </g>
        );
      case 'mascara':
        return (
          <g transform="rotate(14)" stroke={mat.ink} strokeWidth={sw * 0.9}>
            <path d="M-22,-24 L-18,-40 L-6,-28 Q0,-30 6,-28 L18,-40 L22,-24 C26,4 14,26 0,32 C-14,26 -26,4 -22,-24 Z" fill={mat.highlight} />
            <path d="M-14,-4 Q-8,-10 -3,-2 Q-8,2 -14,-4 Z M14,-4 Q8,-10 3,-2 Q8,2 14,-4 Z" fill="#14151a" stroke="none" />
            <path d="M-14,-14 L-6,-18 M14,-14 L6,-18 M-12,10 Q0,18 12,10" stroke="#a82a34" strokeWidth="2" fill="none" />
          </g>
        );
      case 'carta':
        return (
          <g transform="rotate(12)" stroke={mat.ink} strokeWidth={sw * 0.85}>
            <rect x="-20" y="-30" width="40" height="60" rx="4" fill="#f0ede6" />
            <rect x="-15" y="-25" width="30" height="50" rx="2" fill="none" stroke={col} strokeWidth="1.5" />
            <polygon points="0,-12 7,0 0,12 -7,0" fill={col} stroke="none" />
          </g>
        );
      case 'flor':
        return (
          <g transform="rotate(18)">
            <path d="M0,10 Q-6,36 -12,68" fill="none" stroke="#1f4d3a" strokeWidth="3.5" strokeLinecap="round" />
            <ellipse cx="-12" cy="40" rx="10" ry="4.5" transform="rotate(-30 -12 40)" fill="#2d8a64" />
            <circle cx="0" cy="0" r="14" fill={mat.shade} stroke={mat.ink} strokeWidth="1.2" />
            <circle cx="-3" cy="-3" r="9" fill={col} />
            <path d="M-6,-2 C-2,-8 6,-6 4,2 C1,6 -5,4 -3,-1" fill="none" stroke={mat.highlight} strokeWidth="1.6" />
          </g>
        );
      case 'cafe':
        return (
          <g stroke={mat.ink} strokeWidth={sw * 0.85}>
            <path d="M16,-6 C28,-6 28,12 16,12" fill="none" stroke={mat.highlight} strokeWidth="4" />
            <path d="M-18,-14 L18,-14 L14,20 C8,24 -8,24 -14,20 Z" fill={mat.highlight} />
            <ellipse cx="0" cy="-14" rx="18" ry="4" fill="#462819" />
            <path d="M-6,-24 Q-10,-32 -4,-40 M6,-22 Q2,-30 8,-38" fill="none" stroke="#ffffff" strokeWidth="1.8" opacity="0.45" strokeLinecap="round" />
          </g>
        );
      case 'violino':
        return (
          <g transform="rotate(-32)" stroke={mat.ink} strokeWidth="1.2">
            <rect x="-4" y="-68" width="8" height="128" rx="3" fill="#ba7a3e" />
            {[-42, -28, -14, 0, 14].map((y) => (
              <circle key={y} cx="0" cy={y} r="1.9" fill="#14151a" stroke="none" />
            ))}
          </g>
        );
      case 'pincel':
        return (
          <g transform="rotate(22)" stroke={mat.ink} strokeWidth="1.1">
            <path d="M-3,-42 L3,-42 L2,58 L-2,58 Z" fill="#5e341e" />
            <rect x="-4" y="-56" width="8" height="16" fill="#d8dfe8" />
            <path d="M-4,-56 C-7,-70 -2,-80 0,-84 C2,-80 7,-70 4,-56 Z" fill={col} />
          </g>
        );
      case 'corvo':
        return (
          <g transform="translate(-8,-26)" stroke={mat.ink} strokeWidth="1.1">
            <ellipse cx="0" cy="4" rx="18" ry="12" transform="rotate(-18 0 4)" fill="#181b24" />
            <circle cx="-14" cy="-12" r="9" fill="#1f2430" />
            <polygon points="-22,-13 -32,-10 -22,-7" fill="#525f75" />
            <circle cx="-17" cy="-14" r="1.6" fill={col} stroke="none" />
            <path d="M12,6 L30,22 L16,18 Z" fill="#12141c" />
          </g>
        );
      default:
        return null;
    }
  };

  return <g transform={`translate(${px},${py}) scale(${sc})`}>{renderPropInner()}</g>;
}
