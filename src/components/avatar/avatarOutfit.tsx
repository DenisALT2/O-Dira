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
}

/** Anatomical torso width parameters driven by bodyType */
export function getBodyMetrics(bodyType?: CharacterAvatarConfig['bodyType']) {
  switch (bodyType) {
    case 'esguio':
      return { neckW: 19, shoulderW: 88, chestY: 318, trapY: 288 };
    case 'atletico':
      return { neckW: 25, shoulderW: 114, chestY: 312, trapY: 282 };
    case 'robusto':
      return { neckW: 29, shoulderW: 126, chestY: 310, trapY: 280 };
    case 'padrao':
    default:
      return { neckW: 22, shoulderW: 100, chestY: 315, trapY: 285 };
  }
}

/** Back accessories (wings, tails, halos, weapons, mantles) rendered behind hair & body */
export function renderBackAccessory(ctx: OutfitRenderCtx) {
  const { c, uid, sw, isHq } = ctx;
  if (c.backAccessory === 'nenhum') return null;
  const col = c.backAccessoryColor || '#7dd3fc';
  const mat = makeMat(col, c.outlineColor);

  switch (c.backAccessory) {
    case 'circulo_magico':
      return (
        <g transform="translate(200,192)" fill="none" stroke={col} opacity="0.62">
          <circle r="142" strokeWidth="1.2" opacity="0.4" />
          <circle r="132" strokeWidth="2.2" />
          <circle r="120" strokeWidth="1.1" strokeDasharray="4 6" />
          <circle r="90" strokeWidth="1.4" opacity="0.8" />
          <polygon points="0,-120 104,60 -104,60" strokeWidth="1.2" opacity="0.7" />
          <polygon points="0,120 104,-60 -104,-60" strokeWidth="1.2" opacity="0.7" />
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx={Math.cos((i * Math.PI) / 6) * 126}
              cy={Math.sin((i * Math.PI) / 6) * 126}
              r="2.4"
              fill={col}
              stroke="none"
            />
          ))}
        </g>
      );
    case 'halo_solar':
      return (
        <g transform="translate(200,180)" stroke={col} fill="none">
          <circle r="112" fill={col} opacity="0.08" stroke="none" />
          <circle r="102" strokeWidth="3.5" opacity="0.88" />
          <circle r="92" strokeWidth="1.2" opacity="0.6" />
          {Array.from({ length: 24 }, (_, i) => (
            <line
              key={i}
              x1="0"
              y1="-104"
              x2="0"
              y2={i % 3 === 0 ? '-148' : i % 3 === 1 ? '-128' : '-118'}
              strokeWidth={i % 3 === 0 ? 3 : 1.5}
              strokeLinecap="round"
              opacity={i % 3 === 0 ? 0.92 : 0.55}
              transform={`rotate(${i * 15})`}
            />
          ))}
        </g>
      );
    case 'lua_crescente':
      return (
        <g transform="translate(200,176)">
          <circle r="112" fill={col} opacity="0.1" />
          <path
            d="M36,-98 A104,104 0 1 0 36,98 A82,82 0 1 1 36,-98 Z"
            fill={col}
            opacity="0.86"
          />
        </g>
      );
    case 'asas_anjo':
    case 'asas_corvo': {
      const featherShade = c.backAccessory === 'asas_corvo' ? mat.deep : mat.shade;
      return (
        <g stroke={mat.ink} strokeWidth={sw * 0.85} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(400,0) scale(-1,1)'}>
              <path
                d="M158,278 C78,236 16,138 38,84 C68,78 106,122 138,166 C92,138 40,132 34,162 C52,182 88,194 120,208 C76,200 44,210 48,236 C74,250 112,256 144,274 C104,270 76,282 84,304 C108,312 134,306 156,306 Z"
                fill={mat.base}
              />
              <path
                d="M152,276 C92,240 50,172 52,118 C78,128 108,162 136,198 C98,186 68,190 66,214 C94,228 122,242 146,266 Z"
                fill={featherShade}
                stroke="none"
                opacity="0.58"
              />
              <path
                d="M52,110 Q96,158 142,216 M48,164 Q94,196 140,242 M62,226 Q104,248 146,272"
                fill="none"
                stroke={mat.ink}
                strokeWidth={sw * 0.45}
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
        <g stroke={mat.ink} strokeWidth={sw * 0.9} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(400,0) scale(-1,1)'}>
              <path
                d="M160,282 L44,104 L22,158 Q60,172 54,214 Q88,214 92,252 Q126,248 152,296 Z"
                fill={mat.deep}
              />
              <path
                d="M158,280 L50,120 L118,220 L48,162 M156,282 L88,236"
                fill="none"
                stroke={mat.highlight}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {c.backAccessory === 'asas_dragao' && (
                <path d="M44,104 L30,78 L58,108 Z" fill={mat.highlight} />
              )}
            </g>
          ))}
        </g>
      );
    case 'asas_fada':
      return (
        <g>
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(400,0) scale(-1,1)'}>
              <path
                d="M168,262 C92,202 18,128 38,94 C66,82 128,136 164,224 Z"
                fill={col}
                fillOpacity="0.28"
                stroke={col}
                strokeWidth="1.6"
              />
              <path
                d="M164,274 C102,262 56,282 64,312 C86,334 134,316 164,288 Z"
                fill={col}
                fillOpacity="0.24"
                stroke={col}
                strokeWidth="1.4"
              />
              <path
                d="M158,238 C118,192 78,148 52,114 M154,248 C116,220 82,198 60,186"
                stroke="#ffffff"
                strokeWidth="1"
                opacity="0.55"
              />
            </g>
          ))}
        </g>
      );
    case 'asas_cyber':
      return (
        <g stroke={col} strokeWidth="2" fill={col} fillOpacity="0.16">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(400,0) scale(-1,1)'}>
              <polygon points="154,264 26,118 54,118 162,232" />
              <polygon points="148,284 40,186 70,186 156,262" />
              <polygon points="144,302 64,248 92,248 150,288" />
              <line x1="40" y1="126" x2="152" y2="246" stroke="#ffffff" strokeWidth="1" opacity="0.65" />
            </g>
          ))}
        </g>
      );
    case 'cauda_gato':
      return (
        <g>
          <path
            d="M248,366 C328,366 356,286 326,236 C312,212 288,224 298,244"
            fill="none"
            stroke={mat.ink}
            strokeWidth={18 + sw * 2}
            strokeLinecap="round"
          />
          <path
            d="M248,366 C328,366 356,286 326,236 C312,212 288,224 298,244"
            fill="none"
            stroke={mat.base}
            strokeWidth="18"
            strokeLinecap="round"
          />
          <path
            d="M256,360 C324,358 346,286 320,242"
            fill="none"
            stroke={mat.highlight}
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.4"
          />
        </g>
      );
    case 'cauda_raposa':
      return (
        <g stroke={mat.ink} strokeWidth={sw * 0.85} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(400,0) scale(-1,1)'}>
              <path d="M138,376 C48,354 18,248 66,188 C108,210 124,274 156,356 Z" fill={mat.base} />
              <path d="M54,218 C62,196 72,188 86,202 C76,224 68,230 54,218 Z" fill="#f8fafc" stroke="none" />
              <path d="M74,230 C82,272 104,322 138,362" fill="none" stroke={mat.shade} strokeWidth="3" opacity="0.5" />
            </g>
          ))}
        </g>
      );
    case 'cauda_demo':
      return (
        <g>
          <path
            d="M252,356 C320,348 346,278 326,230"
            fill="none"
            stroke={mat.ink}
            strokeWidth={8 + sw * 1.5}
            strokeLinecap="round"
          />
          <path
            d="M252,356 C320,348 346,278 326,230"
            fill="none"
            stroke={mat.base}
            strokeWidth="8"
            strokeLinecap="round"
          />
          <polygon points="326,206 344,238 326,231 308,238" fill={mat.base} stroke={mat.ink} strokeWidth={sw * 0.8} />
        </g>
      );
    case 'capa_esvoacante':
      return (
        <g stroke={mat.ink} strokeWidth={sw * 0.85}>
          <path
            d="M116,296 C66,308 26,348 16,412 L384,412 C372,342 332,306 284,296 Z"
            fill={mat.shade}
          />
          <path
            d="M96,314 C64,344 50,378 44,412 M304,314 C336,344 350,378 356,412"
            fill="none"
            stroke={mat.deep}
            strokeWidth="4"
            opacity="0.55"
          />
        </g>
      );
    case 'estante_armas':
      return (
        <g transform="translate(200,250) rotate(32)" stroke={mat.ink} strokeWidth={sw * 0.8}>
          <rect x="-10" y="-176" width="20" height="220" rx="3" fill={mat.shade} />
          <line x1="0" y1="-170" x2="0" y2="30" stroke={mat.highlight} strokeWidth="2.5" opacity="0.7" />
          <rect x="-32" y="-128" width="64" height="10" rx="4" fill="#d4ad55" />
          <rect x="-6" y="-172" width="12" height="44" rx="2" fill="#4f3222" />
          <circle cx="0" cy="-176" r="8" fill="#d4ad55" />
        </g>
      );
    case 'espadas_flutuantes':
      return (
        <g stroke={mat.ink} strokeWidth="1.2" fill={mat.base}>
          {[-38, 38, -62, 62].map((ang, i) => (
            <g key={i} transform={`translate(200,254) rotate(${ang}) translate(0,-178)`}>
              <polygon points="0,0 -6,26 -4,112 4,112 6,26" fill={mat.highlight} />
              <line x1="0" y1="8" x2="0" y2="108" stroke="#ffffff" strokeWidth="1" opacity="0.65" />
              <rect x="-14" y="110" width="28" height="6" rx="2" fill="#d4ad55" />
              <rect x="-2.5" y="116" width="5" height="22" fill="#2f221b" />
            </g>
          ))}
        </g>
      );
    case 'galhos':
      return (
        <g stroke={mat.base} fill="none" strokeLinecap="round" opacity="0.75">
          <path d="M138,312 C96,264 62,196 58,116 M84,216 C56,196 38,180 30,152 M104,242 C116,204 114,174 96,136" strokeWidth="5" />
          <path d="M262,312 C304,264 338,196 342,116 M316,216 C344,196 362,180 370,152 M296,242 C284,204 286,174 304,136" strokeWidth="5" />
          <g fill={mat.highlight} stroke="none" opacity="0.85">
            {[[58, 112], [44, 146], [96, 134], [342, 112], [356, 146], [304, 134], [74, 178], [326, 178]].map(([x, y], i) => (
              <ellipse key={i} cx={x} cy={y} rx="8" ry="4" transform={`rotate(${i % 2 === 0 ? -35 : 35} ${x} ${y})`} />
            ))}
          </g>
        </g>
      );
    case 'chamas':
      return (
        <g opacity={isHq ? 0.5 : 0.36} filter={`url(#softBlur_${uid})`}>
          <path
            d="M200,26 C272,96 338,176 324,296 C308,368 258,398 200,398 C142,398 92,368 76,296 C62,176 128,96 200,26 Z"
            fill={col}
          />
          <path
            d="M200,72 C252,130 296,192 286,288 C272,344 238,370 200,370 C162,370 128,344 114,288 C104,192 148,130 200,72 Z"
            fill={mat.highlight}
          />
        </g>
      );
    default:
      return null;
  }
}

/** Neck with sternocleidomastoid tendons, clavicles, shoulders, outfits, necklaces & collars */
export function renderBodyAndOutfit(ctx: OutfitRenderCtx) {
  const { c, uid, skin, outfit, accent, collar, sw, rimSide, rimColor, rimOpacity, isHq } = ctx;
  const m = getBodyMetrics(c.bodyType);
  const nL = 200 - m.neckW;
  const nR = 200 + m.neckW;
  const sL = 200 - m.shoulderW;
  const sR = 200 + m.shoulderW;
  const outfitFill = `url(#outfitGrad_${uid})`;
  const neckColMat = makeMat(c.necklaceColor || c.earringsColor || '#d4ad55', c.outlineColor);

  const openNeckline =
    c.outfit === 'regata' ||
    c.outfit === 'camiseta' ||
    c.outfit === 'camisa_aberta' ||
    c.outfit === 'vestido' ||
    c.outfit === 'gotico' ||
    c.outfit === 'tunica' ||
    c.outfit === 'pirata' ||
    c.outfit === 'kimono';

  const torsoPath = `M${sL - 14},416 C${sL - 10},${m.chestY + 26} ${sL + 6},${m.chestY - 6} ${nL - 12},${m.trapY + 8} Q200,${m.trapY + 28} ${nR + 12},${m.trapY + 8} C${sR - 6},${m.chestY - 6} ${sR + 10},${m.chestY + 26} ${sR + 14},416 Z`;

  return (
    <g transform={`translate(200,320) scale(${c.bodyScale}) translate(-200,-320)`}>
      {/* Back cloak layer for cape collars */}
      {(c.collar === 'capa' || c.collar === 'corrente_capa') && (
        <g stroke={collar.ink} strokeWidth={sw * 0.9}>
          <path
            d={`M${sL + 4},${m.trapY + 8} C${sL - 44},326 ${sL - 64},372 ${sL - 72},418 L${sR + 72},418 C${sR + 64},372 ${sR + 44},326 ${sR - 4},${m.trapY + 8} Z`}
            fill={collar.shade}
          />
          <path
            d={`M${sL - 18},334 L${sL - 42},416 M${sR + 18},334 L${sR + 42},416`}
            stroke={collar.deep}
            strokeWidth="3"
            opacity="0.5"
          />
        </g>
      )}

      {/* High royal back collar */}
      {c.collar === 'manto_dragao' && (
        <path
          d={`M${nL - 42},248 C${nL - 18},236 200,234 ${nR + 42},248 L${nR + 28},314 L${nL - 28},314 Z`}
          fill={collar.deep}
          stroke={collar.ink}
          strokeWidth={sw * 0.9}
        />
      )}

      {/* Trapezius + Neck anatomy */}
      <path
        d={`M${nL},242 L${nR},242 C${nR},268 ${nR + 6},${m.trapY} ${nR + 28},${m.trapY + 14} L${nR + 18},332 L${nL - 18},332 L${nL - 28},${m.trapY + 14} C${nL - 6},${m.trapY} ${nL},268 ${nL},242 Z`}
        fill={`url(#skinNeckGrad_${uid})`}
        stroke={skin.ink}
        strokeWidth={sw * 0.85}
      />

      {/* Cast jaw shadow under chin with delicate warm SSS terminator rim */}
      <path
        d={`M${nL + 1},246 Q200,274 ${nR - 1},246 L${nR + 1},268 Q200,289 ${nL - 1},268 Z`}
        fill={skin.sss}
        opacity={isHq ? 0.16 : 0.22}
      />
      <path
        d={`M${nL + 1},242 Q200,268 ${nR - 1},242 L${nR},263 Q200,282 ${nL},263 Z`}
        fill={skin.deepAO}
        opacity={isHq ? 0.56 : 0.38}
      />

      {/* Sternocleidomastoid soft muscle planes */}
      <path
        d={`M${nL + 4},266 Q${200 - m.neckW * 0.35},286 196,304`}
        fill="none"
        stroke={skin.midShade}
        strokeWidth="1.6"
        opacity="0.55"
        strokeLinecap="round"
      />
      <path
        d={`M${nR - 4},266 Q${200 + m.neckW * 0.35},286 204,304`}
        fill="none"
        stroke={skin.midShade}
        strokeWidth="1.6"
        opacity="0.55"
        strokeLinecap="round"
      />

      {/* Secondary neck tattoo / mole */}
      {c.faceDetail === 'pinta_pescoco' && (
        <circle cx={nR - 8} cy="282" r="1.9" fill={skin.ink} opacity="0.85" />
      )}
      {c.faceDetail === 'tatuagem_pescoco' && (
        <g stroke={c.faceDetailColor || '#1e293b'} strokeWidth="1.4" fill="none" opacity="0.72">
          <path d={`M${nL + 6},274 L${nL + 16},282 L${nL + 8},290 L${nL + 18},296`} />
          <circle cx={nL + 13} cy="282" r="2.2" />
        </g>
      )}

      {/* Base Shoulders & Torso */}
      <path
        d={torsoPath}
        fill={c.outfit === 'regata' ? `url(#skinGrad_${uid})` : outfitFill}
        stroke={c.outfit === 'regata' ? skin.ink : outfit.ink}
        strokeWidth={sw * 0.95}
        strokeLinejoin="round"
      />

      {/* Exposed chest skin & sculpted clavicles for open necklines */}
      {openNeckline && (
        <g>
          {c.outfit !== 'regata' && (
            <path
              d={
                c.outfit === 'camisa_aberta' || c.outfit === 'pirata' || c.outfit === 'tunica'
                  ? `M${nL - 6},${m.trapY + 8} L200,348 L${nR + 6},${m.trapY + 8} Z`
                  : c.outfit === 'vestido' || c.outfit === 'gotico'
                    ? `M${nL - 22},${m.trapY + 12} Q200,348 ${nR + 22},${m.trapY + 12} Q200,${m.trapY + 2} ${nL - 22},${m.trapY + 12} Z`
                    : `M${nL - 8},${m.trapY + 6} Q200,334 ${nR + 8},${m.trapY + 6} Z`
              }
              fill={`url(#skinNeckGrad_${uid})`}
            />
          )}
          {/* Clavicle bones + hollow of throat */}
          <path d="M194,307 Q200,312 206,307" fill="none" stroke={skin.deepAO} strokeWidth="1.5" opacity="0.52" strokeLinecap="round" />
          <path
            d={`M191,310 Q${200 - m.shoulderW * 0.34},314 ${200 - m.shoulderW * 0.56},306`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth="1.8"
            opacity="0.65"
            strokeLinecap="round"
          />
          <path
            d={`M209,310 Q${200 + m.shoulderW * 0.34},314 ${200 + m.shoulderW * 0.56},306`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth="1.8"
            opacity="0.65"
            strokeLinecap="round"
          />
          <path
            d={`M190,308 Q${200 - m.shoulderW * 0.32},311 ${200 - m.shoulderW * 0.52},305`}
            fill="none"
            stroke={skin.highlight}
            strokeWidth="1.1"
            opacity="0.55"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Natural fabric shadow folds across shoulders & arms */}
      {c.outfit !== 'regata' && (
        <g stroke="none" opacity={isHq ? 0.55 : 0.32}>
          <path d={`M${sL + 22},356 C${sL + 30},378 ${sL + 34},396 ${sL + 34},416 L${sL + 16},416 C${sL + 16},394 ${sL + 18},374 ${sL + 22},356 Z`} fill={outfit.deep} />
          <path d={`M${sR - 22},356 C${sR - 30},378 ${sR - 34},396 ${sR - 34},416 L${sR - 16},416 C${sR - 16},394 ${sR - 18},374 ${sR - 22},356 Z`} fill={outfit.deep} />
          <path d={`M${sL + 34},336 Q${sL + 52},354 ${sL + 46},382`} fill="none" stroke={outfit.deep} strokeWidth="2.2" opacity="0.7" />
          <path d={`M${sR - 34},336 Q${sR - 52},354 ${sR - 46},382`} fill="none" stroke={outfit.deep} strokeWidth="2.2" opacity="0.7" />
        </g>
      )}

      {/* Outfit-specific sculpted details */}
      {c.outfit === 'regata' && (
        <path
          d={`M${sL + 32},416 L${sL + 38},302 L${nL - 4},296 Q200,334 ${nR + 4},296 L${sR - 38},302 L${sR - 32},416 Z`}
          fill={outfitFill}
          stroke={outfit.ink}
          strokeWidth={sw * 0.85}
        />
      )}
      {c.outfit === 'camiseta' && (
        <path
          d={`M${nL - 10},${m.trapY + 8} Q200,338 ${nR + 10},${m.trapY + 8}`}
          fill="none"
          stroke={accent.base}
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}
      {c.outfit === 'camisa_aberta' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.72}>
          <path d={`M${nL - 8},${m.trapY + 6} L168,318 L184,336 L200,348`} fill={outfit.highlight} />
          <path d={`M${nR + 8},${m.trapY + 6} L232,318 L216,336 L200,348`} fill={outfit.highlight} />
          <line x1="200" y1="348" x2="200" y2="416" stroke={outfit.deep} strokeWidth="1.6" />
          {[362, 384, 404].map((y) => (
            <circle key={y} cx="204" cy={y} r="2.2" fill={accent.base} stroke="none" />
          ))}
        </g>
      )}
      {c.outfit === 'gola_alta' && (
        <g>
          <path
            d={`M${nL - 4},272 Q200,280 ${nR + 4},272 L${nR + 8},304 Q200,312 ${nL - 8},304 Z`}
            fill={outfitFill}
            stroke={outfit.ink}
            strokeWidth={sw * 0.85}
          />
          <path d={`M${nL},286 Q200,292 ${nR},286`} fill="none" stroke={outfit.deep} strokeWidth="1.5" opacity="0.6" />
        </g>
      )}
      {c.outfit === 'sueter' && (
        <g>
          <path d={`M${nL - 12},${m.trapY + 8} Q200,328 ${nR + 12},${m.trapY + 8}`} fill="none" stroke={outfit.shade} strokeWidth="8" />
          <path d={`M${nL - 12},${m.trapY + 8} Q200,328 ${nR + 12},${m.trapY + 8}`} fill="none" stroke={accent.base} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.55" />
          {[-60, -40, -20, 0, 20, 40, 60].map((dx) => (
            <line key={dx} x1={200 + dx} y1={322 + Math.abs(dx) * 0.25} x2={200 + dx} y2="416" stroke={outfit.deep} strokeWidth="1.6" opacity="0.32" />
          ))}
        </g>
      )}
      {c.outfit === 'moletom' && (
        <g>
          <path
            d={`M${nL - 26},${m.trapY + 6} Q200,334 ${nR + 26},${m.trapY + 6} C${nR + 28},334 ${nR + 6},348 200,348 C${nL - 6},348 ${nL - 28},334 ${nL - 26},${m.trapY + 6} Z`}
            fill={outfit.shade}
            stroke={outfit.ink}
            strokeWidth={sw * 0.8}
          />
          <path d="M184,336 C182,356 180,374 178,392" fill="none" stroke={accent.highlight} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M216,336 C218,356 220,374 222,392" fill="none" stroke={accent.highlight} strokeWidth="3.2" strokeLinecap="round" />
          <line x1="200" y1="348" x2="200" y2="416" stroke={outfit.deep} strokeWidth="1.4" opacity="0.5" />
        </g>
      )}
      {c.outfit === 'esportivo' && (
        <g>
          <path d={`M${sL + 4},330 L${sL + 20},416 M${sR - 4},330 L${sR - 20},416`} stroke={accent.base} strokeWidth="7" opacity="0.85" />
          <path d={`M${nL - 6},${m.trapY + 4} L200,334 L${nR + 6},${m.trapY + 4}`} fill="none" stroke={accent.base} strokeWidth="4" />
          <line x1="200" y1="334" x2="200" y2="416" stroke="#e2e8f0" strokeWidth="2.4" />
        </g>
      )}
      {c.outfit === 'jaqueta' && (
        <g>
          <rect x="172" y="302" width="56" height="114" fill={accent.shade} />
          <path d="M172,300 L152,326 L168,342 L156,356 L172,416" fill={outfit.highlight} stroke={outfit.ink} strokeWidth={sw * 0.7} />
          <path d="M228,300 L248,326 L232,342 L244,356 L228,416" fill={outfit.highlight} stroke={outfit.ink} strokeWidth={sw * 0.7} />
          <line x1="172" y1="304" x2="172" y2="416" stroke="#cbd5e1" strokeWidth="2.2" strokeDasharray="3 2" />
          <line x1="228" y1="304" x2="228" y2="416" stroke="#cbd5e1" strokeWidth="2.2" strokeDasharray="3 2" />
        </g>
      )}
      {c.outfit === 'couro' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.75}>
          <polygon points="174,300 200,362 226,300" fill={accent.deep} />
          <path d="M174,296 L138,324 L162,346 L146,356 L192,416 L176,300 Z" fill={outfit.highlight} />
          <path d="M226,296 L262,324 L238,346 L254,356 L208,416 L224,300 Z" fill={outfit.highlight} />
          <circle cx="152" cy="326" r="2.6" fill="#d8dfe8" stroke="none" />
          <circle cx="248" cy="326" r="2.6" fill="#d8dfe8" stroke="none" />
          <path d="M192,354 L182,416" stroke="#cbd5e1" strokeWidth="2.2" />
        </g>
      )}
      {c.outfit === 'trench' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.72}>
          <polygon points="174,296 200,378 226,296" fill="#f0ede6" />
          <path d="M170,292 L134,322 L158,344 L144,356 L194,416 L174,296 Z" fill={outfit.highlight} />
          <path d="M230,292 L266,322 L242,344 L256,356 L206,416 L226,296 Z" fill={outfit.highlight} />
          <path d={`M${sL + 14},316 L${nL - 12},304 L${nL - 16},316 L${sL + 10},326 Z`} fill={outfit.shade} />
          <path d={`M${sR - 14},316 L${nR + 12},304 L${nR + 16},316 L${sR - 10},326 Z`} fill={outfit.shade} />
          {[366, 394].map((y) => (
            <g key={y} fill={accent.base} stroke="none">
              <circle cx="176" cy={y} r="3.5" />
              <circle cx="224" cy={y} r="3.5" />
            </g>
          ))}
        </g>
      )}
      {(c.outfit === 'blazer' || c.outfit === 'colegial') && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.7}>
          <polygon points="174,296 200,388 226,296" fill="#f4f2ed" />
          <polygon points="172,294 146,328 164,342 154,350 196,396 176,296" fill={outfit.highlight} />
          <polygon points="228,294 254,328 236,342 246,350 204,396 224,296" fill={outfit.highlight} />
          {c.outfit === 'colegial' && (
            <polygon points="194,316 206,316 204,376 200,388 196,376" fill={accent.base} />
          )}
          <rect x="234" y="362" width="22" height="4" rx="1" fill={accent.base} stroke="none" />
        </g>
      )}
      {c.outfit === 'militar' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.75}>
          <path d={`M${nL - 6},282 L${nR + 6},282 L${nR + 10},308 L${nL - 10},308 Z`} fill={outfit.deep} />
          <path d={`M${nL - 6},284 L${nR + 6},284`} stroke={accent.base} strokeWidth="2.5" />
          <line x1="200" y1="308" x2="200" y2="416" stroke={accent.base} strokeWidth="2.5" />
          {[328, 354, 380].map((y) => (
            <g key={y} fill={accent.highlight} stroke="none">
              <circle cx="176" cy={y} r="3.2" />
              <circle cx="224" cy={y} r="3.2" />
              <line x1="176" y1={y} x2="224" y2={y} stroke={accent.base} strokeWidth="1.4" opacity="0.6" />
            </g>
          ))}
          <rect x={sL + 6} y={m.chestY - 6} width="34" height="12" rx="4" transform={`rotate(-14 ${sL + 22} ${m.chestY})`} fill={accent.base} />
          <rect x={sR - 40} y={m.chestY - 6} width="34" height="12" rx="4" transform={`rotate(14 ${sR - 22} ${m.chestY})`} fill={accent.base} />
        </g>
      )}
      {(c.outfit === 'mago' || c.outfit === 'realeza' || c.outfit === 'sacerdote') && (
        <g>
          <path d={`M${nL - 8},${m.trapY + 8} L200,404 L${nR + 8},${m.trapY + 8}`} fill={outfit.deep} stroke={accent.base} strokeWidth="5.5" strokeLinejoin="round" />
          <path d={`M${nL - 16},${m.trapY + 12} L200,414 L${nR + 16},${m.trapY + 12}`} fill="none" stroke={accent.highlight} strokeWidth="1.2" opacity="0.7" />
          <polygon points="200,328 212,344 200,360 188,344" fill={accent.base} stroke={outfit.ink} strokeWidth="1.2" />
          <polygon points="200,333 207,344 200,355 193,344" fill={c.eyeColorLeft} opacity="0.85" />
          {c.outfit === 'realeza' && (
            <g stroke={outfit.ink} strokeWidth="1.1">
              <path d={`M${sL + 6},316 C${sL + 30},298 ${sL + 50},302 ${sL + 58},322 L${sL + 16},336 Z`} fill={accent.base} />
              <path d={`M${sR - 6},316 C${sR - 30},298 ${sR - 50},302 ${sR - 58},322 L${sR - 16},336 Z`} fill={accent.base} />
              <path d="M148,324 Q200,354 252,324" fill="none" stroke={accent.highlight} strokeWidth="2.5" strokeDasharray="4 3" />
            </g>
          )}
          {c.outfit === 'sacerdote' && (
            <g fill={accent.base} stroke="none">
              <rect x="197" y="366" width="6" height="32" rx="1" />
              <rect x="188" y="376" width="24" height="5" rx="1" />
            </g>
          )}
        </g>
      )}
      {(c.outfit === 'armadura' || c.outfit === 'paladino') && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.85} strokeLinejoin="round">
          {/* Metallic breastplate */}
          <path
            d={`M${sL + 24},326 Q200,364 ${sR - 24},326 L${sR - 32},416 L${sL + 32},416 Z`}
            fill={`url(#metalGrad_${uid})`}
          />
          <line x1="200" y1="344" x2="200" y2="416" stroke={outfit.ink} strokeWidth="1.6" opacity="0.55" />
          {/* Pauldrons */}
          <path d={`M${sL - 12},346 C${sL - 6},302 ${sL + 34},294 ${sL + 60},316 L${sL + 44},356 Z`} fill={outfit.highlight} />
          <path d={`M${sR + 12},346 C${sR + 6},302 ${sR - 34},294 ${sR - 60},316 L${sR - 44},356 Z`} fill={outfit.highlight} />
          {/* Trim & emblem */}
          <path d={`M${sL - 10},344 L${sL + 42},354 M${sR + 10},344 L${sR - 42},354`} stroke={accent.base} strokeWidth="3.5" />
          <path d={`M${sL + 26},326 Q200,362 ${sR - 26},326`} fill="none" stroke={accent.base} strokeWidth="3.2" />
          {c.outfit === 'paladino' ? (
            <g fill={accent.base} stroke={outfit.ink} strokeWidth="1">
              <polygon points="200,352 214,374 200,400 186,374" />
              <circle cx="200" cy="374" r="5" fill="#f8fafc" stroke="none" />
            </g>
          ) : (
            <polygon points="200,354 212,374 200,394 188,374" fill={accent.base} />
          )}
        </g>
      )}
      {c.outfit === 'assassino' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.8}>
          <path d={`M${nL - 18},${m.trapY + 6} L218,416 L182,416 L${nL - 28},320 Z`} fill={outfit.deep} />
          <path d={`M${nR + 18},${m.trapY + 6} L182,416 L218,416 L${nR + 28},320 Z`} fill={outfit.shade} />
          <line x1={sL + 24} y1="312" x2={sR - 18} y2="416" stroke={accent.base} strokeWidth="9" />
          <rect x="206" y="362" width="16" height="12" rx="2" fill="#d8dfe8" />
        </g>
      )}
      {c.outfit === 'pirata' && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.72}>
          <path d="M174,300 L200,350 L226,300 L238,416 L162,416 Z" fill="#f0ede6" />
          <path d="M190,322 L210,330 M210,322 L190,330 M192,336 L208,344 M208,336 L192,344" stroke="#8d5736" strokeWidth="1.6" />
          <path d={`M${sL + 10},318 L174,300 L166,416 L${sL - 10},416 Z`} fill={outfitFill} />
          <path d={`M${sR - 10},318 L226,300 L234,416 L${sR + 10},416 Z`} fill={outfitFill} />
          <path d="M170,308 L164,416 M230,308 L236,416" stroke={accent.base} strokeWidth="4" />
        </g>
      )}
      {(c.outfit === 'kimono' || c.outfit === 'samurai') && (
        <g stroke={outfit.ink} strokeWidth={sw * 0.8}>
          <path d="M236,296 L156,416 L184,416 L252,308 Z" fill="#f0ede6" />
          <path d="M164,296 L244,416 L214,416 L148,308 Z" fill={accent.base} />
          <path d="M158,302 L232,416" fill="none" stroke={outfit.highlight} strokeWidth="4" />
          {c.outfit === 'samurai' && (
            <g fill={outfit.deep}>
              <rect x={sL - 8} y="320" width="44" height="16" rx="3" transform={`rotate(-16 ${sL + 12} 328)`} />
              <rect x={sL - 12} y="338" width="46" height="14" rx="3" transform={`rotate(-14 ${sL + 10} 345)`} />
              <rect x={sR - 36} y="320" width="44" height="16" rx="3" transform={`rotate(16 ${sR - 12} 328)`} />
              <rect x={sR - 34} y="338" width="46" height="14" rx="3" transform={`rotate(14 ${sR - 10} 345)`} />
            </g>
          )}
        </g>
      )}
      {(c.outfit === 'vestido' || c.outfit === 'gotico') && (
        <g>
          <path d={`M${nL - 22},${m.trapY + 12} Q200,348 ${nR + 22},${m.trapY + 12}`} fill="none" stroke="#f0ede6" strokeWidth="4.5" strokeDasharray="5 3" />
          <rect x="188" y="334" width="24" height="82" fill={accent.shade} opacity="0.9" />
          {c.outfit === 'gotico' && (
            <g stroke="#f0ede6" strokeWidth="1.4" opacity="0.85">
              {[344, 364, 384, 404].map((y) => (
                <g key={y}>
                  <line x1="189" y1={y} x2="211" y2={y + 12} />
                  <line x1="211" y1={y} x2="189" y2={y + 12} />
                </g>
              ))}
            </g>
          )}
        </g>
      )}
      {c.outfit === 'tunica' && (
        <g>
          <path d={`M${nL - 6},${m.trapY + 8} L200,348 L${nR + 6},${m.trapY + 8}`} fill="none" stroke={accent.base} strokeWidth="3.5" />
          <rect x={sL + 10} y="384" width={m.shoulderW * 2 - 20} height="13" fill={accent.shade} stroke={outfit.ink} strokeWidth="1" />
          <rect x="192" y="381" width="16" height="19" rx="2" fill={accent.highlight} stroke={outfit.ink} strokeWidth="1" />
        </g>
      )}
      {c.outfit === 'cyber' && (
        <g stroke={accent.base} strokeWidth="2.2" fill="none">
          <path d={`M${sL + 36},310 L170,340 L230,340 L${sR - 36},310`} />
          <path d={`M${sL + 18},362 L174,362 L188,386 L212,386 L226,362 L${sR - 18},362`} />
          <circle cx="200" cy="360" r="8" fill={accent.base} fillOpacity="0.25" />
          <circle cx="200" cy="360" r="3.5" fill="#ffffff" stroke="none" />
          <path d={`M${nL - 10},282 L${nR + 10},282 L${nR + 16},304 L${nL - 16},304 Z`} fill={outfit.deep} stroke={accent.base} strokeWidth="1.4" />
        </g>
      )}

      {/* Necklaces */}
      {c.necklace !== 'nenhum' && (
        <g>
          {c.necklace === 'choker' && (
            <g>
              <path d={`M${nL - 2},278 Q200,285 ${nR + 2},278 L${nR + 3},288 Q200,295 ${nL - 3},288 Z`} fill="#14151a" stroke={neckColMat.ink} strokeWidth="1" />
              <circle cx="200" cy="286" r="4" fill={neckColMat.highlight} stroke={neckColMat.ink} strokeWidth="0.9" />
            </g>
          )}
          {c.necklace === 'gargantilha_renda' && (
            <g>
              <path d={`M${nL - 2},274 Q200,282 ${nR + 2},274 L${nR + 3},288 Q200,296 ${nL - 3},288 Z`} fill="#191620" stroke={neckColMat.ink} strokeWidth="0.9" />
              <path d={`M${nL},288 Q200,296 ${nR},288`} fill="none" stroke="#d8dfe8" strokeWidth="1.6" strokeDasharray="2 3" opacity="0.65" />
              <polygon points="200,282 205,291 200,300 195,291" fill={c.outfitAccent || '#8f242c'} stroke={neckColMat.highlight} strokeWidth="1" />
            </g>
          )}
          {c.necklace === 'pingente' && (
            <g>
              <path d={`M${nL + 1},288 Q200,322 ${nR - 1},288`} fill="none" stroke={neckColMat.highlight} strokeWidth="1.8" />
              <polygon points="200,308 207,319 200,330 193,319" fill={c.eyeColorLeft} stroke={neckColMat.highlight} strokeWidth="1.6" />
              <circle cx="198" cy="316" r="1.6" fill="#ffffff" opacity="0.8" />
            </g>
          )}
          {c.necklace === 'medalhao' && (
            <g>
              <path d={`M${nL},288 Q200,326 ${nR},288`} fill="none" stroke={neckColMat.base} strokeWidth="2.2" />
              <circle cx="200" cy="322" r="9.5" fill={neckColMat.base} stroke={neckColMat.ink} strokeWidth="1.1" />
              <circle cx="200" cy="322" r="6" fill="none" stroke={neckColMat.highlight} strokeWidth="1.1" />
            </g>
          )}
          {c.necklace === 'runa' && (
            <g>
              <path d={`M${nL + 1},288 Q200,324 ${nR - 1},288`} fill="none" stroke="#5e341e" strokeWidth="2" />
              <polygon points="200,309 208,318 205,332 195,332 192,318" fill="#1e293b" stroke={neckColMat.base} strokeWidth="1.3" />
              <path d="M200,314 L200,327 M196,319 L204,324" stroke={c.handPropColor || '#86efac'} strokeWidth="1.4" />
            </g>
          )}
          {c.necklace === 'perolas' && (
            <g fill="#f4f2ed" stroke={skin.ink} strokeWidth="0.6">
              {[-22, -15, -7.5, 0, 7.5, 15, 22].map((dx, i) => (
                <circle key={i} cx={200 + dx} cy={296 + (11 - Math.abs(dx) * 0.42)} r="3.6" />
              ))}
            </g>
          )}
          {c.necklace === 'corrente' && (
            <path d={`M${nL - 2},290 Q200,328 ${nR + 2},290`} fill="none" stroke={neckColMat.highlight} strokeWidth="3.8" strokeDasharray="5 2.5" strokeLinecap="round" />
          )}
          {c.necklace === 'lua' && (
            <g>
              <path d={`M${nL + 1},288 Q200,320 ${nR - 1},288`} fill="none" stroke={neckColMat.highlight} strokeWidth="1.7" />
              <path d="M204,308 A8,8 0 1 0 204,324 A5.8,5.8 0 1 1 204,308 Z" fill={neckColMat.highlight} />
            </g>
          )}
          {c.necklace === 'dogtag' && (
            <g>
              <path d={`M${nL + 1},288 Q200,326 ${nR - 1},288`} fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="2 2" />
              <rect x="195" y="314" width="10" height="16" rx="2.5" fill="#94a3b8" stroke={neckColMat.ink} strokeWidth="0.9" />
              <rect x="198" y="317" width="10" height="16" rx="2.5" fill="#cbd5e1" stroke={neckColMat.ink} strokeWidth="0.9" />
            </g>
          )}
          {c.necklace === 'colar_presas' && (
            <g>
              <path d={`M${nL - 1},288 Q200,322 ${nR + 1},288`} fill="none" stroke="#4f3222" strokeWidth="2.2" />
              {[-14, -7, 0, 7, 14].map((dx, i) => (
                <polygon
                  key={i}
                  points={`${200 + dx - 2.2},${302 + (10 - Math.abs(dx) * 0.5)} ${200 + dx + 2.2},${302 + (10 - Math.abs(dx) * 0.5)} ${200 + dx},${315 + (10 - Math.abs(dx) * 0.5) + (i === 2 ? 4 : 0)}`}
                  fill="#f0ede6"
                  stroke={skin.ink}
                  strokeWidth="0.6"
                />
              ))}
            </g>
          )}
          {c.necklace === 'gravata_bolo' && (
            <g>
              <path d={`M${nL + 2},288 L200,318 L${nR - 2},288 M196,318 L192,354 M204,318 L208,354`} fill="none" stroke="#2f221b" strokeWidth="2.2" />
              <ellipse cx="200" cy="316" rx="7" ry="9" fill={neckColMat.base} stroke={neckColMat.ink} strokeWidth="1" />
            </g>
          )}
        </g>
      )}

      {/* Front Collars / Scarves / Mantles */}
      {c.collar !== 'nenhum' && c.collar !== 'capa' && (
        <g stroke={collar.ink} strokeWidth={sw * 0.85} strokeLinejoin="round">
          {c.collar === 'corrente_capa' && (
            <g>
              <path d={`M${sL + 10},318 Q200,342 ${sR - 10},318`} fill="none" stroke={accent.highlight} strokeWidth="2.4" strokeDasharray="4 2.5" />
              <circle cx={sL + 28} cy="322" r="7" fill={accent.base} stroke={collar.ink} strokeWidth="1.2" />
              <circle cx={sR - 28} cy="322" r="7" fill={accent.base} stroke={collar.ink} strokeWidth="1.2" />
            </g>
          )}
          {c.collar === 'capuz' && (
            <g>
              <path d={`M${nL - 36},${m.trapY + 2} C${nL - 24},268 ${nR + 24},268 ${nR + 36},${m.trapY + 2} C${nR + 24},336 ${nL - 24},336 ${nL - 36},${m.trapY + 2} Z`} fill={collar.base} />
              <path d={`M${nL - 22},298 Q200,322 ${nR + 22},298`} fill="none" stroke={collar.deep} strokeWidth="2.2" opacity="0.65" />
            </g>
          )}
          {(c.collar === 'cachecol' || c.collar === 'cachecol_tricot') && (
            <g>
              <path
                d={`M${nL - 28},274 C${nL - 10},268 ${nR + 10},268 ${nR + 28},274 C${nR + 34},298 ${nR + 18},316 200,318 C${nL - 18},316 ${nL - 34},298 ${nL - 28},274 Z`}
                fill={collar.base}
              />
              <path d="M214,306 L246,304 L256,386 L220,380 Z" fill={collar.shade} />
              <path d={`M${nL - 22},292 Q200,308 ${nR + 22},292`} fill="none" stroke={collar.deep} strokeWidth="2" opacity="0.55" />
              {c.collar === 'cachecol_tricot' && (
                <path d="M222,380 L220,394 M232,382 L231,396 M242,384 L242,398 M252,385 L253,399" stroke={collar.highlight} strokeWidth="2.5" strokeLinecap="round" />
              )}
            </g>
          )}
          {c.collar === 'manto_pele' && (
            <g>
              {/* Layered wolf/noble fur mantle with jagged organic tuft silhouette */}
              <path
                d={`M${sL - 2},324 L${sL + 4},298 L${sL + 14},302 L${sL + 22},284 L${nL - 22},288 L${nL - 12},278 L184,296 L200,288 L216,296 L${nR + 12},278 L${nR + 22},288 L${sR - 22},284 L${sR - 14},302 L${sR - 4},298 L${sR + 2},324 L${sR - 8},334 L${sR - 14},328 L${sR - 26},342 L${sR - 36},332 L236,342 L222,332 L208,342 L200,334 L192,342 L178,332 L164,342 L${sL + 36},332 L${sL + 26},342 L${sL + 14},328 L${sL + 8},334 Z`}
                fill={collar.base}
              />
              {/* Shadowed under-fur tufts */}
              <path
                d={`M${sL + 8},328 L${sL + 26},339 L${sL + 36},329 L164,339 L178,329 L200,332 L222,329 L236,339 L${sR - 36},329 L${sR - 26},339 L${sR - 8},328 C${sR - 24},318 228,314 200,318 C172,314 ${sL + 24},318 ${sL + 8},328 Z`}
                fill={collar.shade}
                opacity="0.48"
                stroke="none"
              />
              {/* Individual painted fur strand hatch marks */}
              <g fill="none" stroke={collar.deep} strokeWidth="1.25" strokeLinecap="round" opacity="0.46">
                <path d={`M${sL + 18},296 L${sL + 14},316 M${sL + 32},290 L${sL + 28},314 M${sL + 48},294 L${sL + 46},316 M168,298 L164,320 M184,302 L182,324`} />
                <path d={`M${sR - 18},296 L${sR - 14},316 M${sR - 32},290 L${sR - 28},314 M${sR - 48},294 L${sR - 46},316 M232,298 L236,320 M216,302 L218,324`} />
              </g>
              <g fill="none" stroke={collar.highlight} strokeWidth="1.2" strokeLinecap="round" opacity="0.68">
                <path d={`M${sL + 24},292 L${sL + 20},308 M${sL + 40},290 L${sL + 38},308 M176,298 L174,314 M224,298 L226,314 M${sR - 40},290 L${sR - 38},308 M${sR - 24},292 L${sR - 20},308`} />
              </g>
            </g>
          )}
          {c.collar === 'xale' && (
            <g>
              <path d={`M${sL - 2},330 Q200,282 ${sR + 2},330 L${sR - 14},372 Q200,340 ${sL + 14},372 Z`} fill={collar.base} opacity="0.96" />
              <path d={`M${sL + 12},364 Q200,334 ${sR - 12},364`} fill="none" stroke={accent.base} strokeWidth="2.2" opacity="0.7" />
            </g>
          )}
          {c.collar === 'estola' && (
            <g>
              <path d={`M${nL - 18},${m.trapY + 4} L${nL - 2},416 L${nL + 22},416 L${nL + 6},${m.trapY + 12} Z`} fill={collar.base} />
              <path d={`M${nR + 18},${m.trapY + 4} L${nR + 2},416 L${nR - 22},416 L${nR - 6},${m.trapY + 12} Z`} fill={collar.base} />
              <path d={`M${nL - 6},342 L${nL + 6},342 M${nR - 6},342 L${nR + 6},342 M${nL - 4},368 L${nL + 8},368 M${nR - 8},368 L${nR + 4},368`} stroke={accent.highlight} strokeWidth="2" />
            </g>
          )}
          {c.collar === 'cinto_peito' && (
            <g>
              <path d={`M${sL + 14},308 L${sL + 34},300 L${sR - 10},416 L${sR - 34},416 Z`} fill={collar.base} />
              <rect x="206" y="346" width="18" height="22" rx="3" transform="rotate(-24 215 357)" fill={accent.base} />
            </g>
          )}
          {c.collar === 'laco' && (
            <g fill={collar.base}>
              <path d="M200,316 C182,300 162,296 164,316 C162,334 182,330 200,316 Z" />
              <path d="M200,316 C218,300 238,296 236,316 C238,334 218,330 200,316 Z" />
              <path d="M196,320 L182,356 L194,350 Z M204,320 L218,356 L206,350 Z" fill={collar.shade} />
              <circle cx="200" cy="316" r="6" fill={collar.highlight} />
            </g>
          )}
          {c.collar === 'gravata' && (
            <g fill={collar.base}>
              <polygon points="192,302 208,302 204,316 196,316" fill={collar.highlight} />
              <polygon points="196,316 204,316 210,382 200,398 190,382" />
            </g>
          )}
          {c.collar === 'gargantilha_laco' && (
            <g>
              <path d="M178,300 Q200,312 222,300 L216,364 Q200,376 184,364 Z" fill="#f0ede6" />
              <path d="M188,314 L186,360 M200,316 L200,366 M212,314 L214,360" stroke="#cbd5e1" strokeWidth="1.4" />
              <ellipse cx="200" cy="312" rx="7" ry="9" fill={collar.base} stroke={accent.highlight} strokeWidth="1.6" />
            </g>
          )}
          {c.collar === 'bandana' && (
            <g>
              <path d={`M${nL - 18},286 Q200,298 ${nR + 18},286 L200,350 Z`} fill={collar.base} />
              <path d={`M${nL - 8},302 Q200,314 ${nR + 8},302`} fill="none" stroke={collar.highlight} strokeWidth="1.8" opacity="0.55" />
            </g>
          )}
          {c.collar === 'ombreira' && (
            <g fill={collar.base}>
              <path d={`M${sL - 10},338 Q${sL + 14},290 ${sL + 58},306 L${sL + 38},346 Z`} />
              <path d={`M${sR + 10},338 Q${sR - 14},290 ${sR - 58},306 L${sR - 38},346 Z`} />
              <path d={`M${sL - 6},336 L${sL + 36},344 M${sR + 6},336 L${sR - 36},344`} stroke={accent.highlight} strokeWidth="2.5" />
            </g>
          )}
        </g>
      )}

      {/* Rim light kissing shoulder silhouette */}
      {rimOpacity > 0.02 && rimSide !== 0 && (
        <path
          d={
            rimSide > 0
              ? `M${nR + 14},${m.trapY + 9} C${sR - 6},${m.chestY - 5} ${sR + 8},${m.chestY + 26} ${sR + 12},392`
              : `M${nL - 14},${m.trapY + 9} C${sL + 6},${m.chestY - 5} ${sL - 8},${m.chestY + 26} ${sL - 12},392`
          }
          fill="none"
          stroke={rimColor}
          strokeWidth={isHq ? 3.5 : 2.4}
          strokeLinecap="round"
          opacity={rimOpacity * 0.65}
        />
      )}
    </g>
  );
}

/** Foreground props (weapons, grimoire, orb, raven, mask, cup, etc.) */
export function renderHandProp(ctx: OutfitRenderCtx) {
  const { c, uid, sw } = ctx;
  if (c.handProp === 'nenhum') return null;
  const col = c.handPropColor || '#d4ad55';
  const mat = makeMat(col, c.outlineColor);

  switch (c.handProp) {
    case 'orbe':
      return (
        <g transform="translate(310,318)">
          <circle r="34" fill={col} opacity="0.22" filter={`url(#softBlur_${uid})`} />
          <circle r="21" fill={mat.deep} stroke={mat.highlight} strokeWidth="1.4" />
          <circle r="18" fill={col} opacity="0.72" />
          <ellipse cx="-6" cy="-7" rx="6.5" ry="4" transform="rotate(-28 -6 -7)" fill="#ffffff" opacity="0.82" />
          <circle cx="7" cy="8" r="3" fill={mat.highlight} opacity="0.7" />
        </g>
      );
    case 'cristal':
      return (
        <g transform="translate(314,312) rotate(10)" stroke={mat.ink} strokeWidth={sw * 0.7}>
          <polygon points="0,-34 18,-6 12,30 0,40 -12,30 -18,-6" fill={col} opacity="0.92" />
          <polygon points="0,-34 18,-6 0,40" fill={mat.shade} stroke="none" opacity="0.45" />
          <polygon points="0,-34 -18,-6 -4,-4" fill="#ffffff" stroke="none" opacity="0.48" />
        </g>
      );
    case 'espada':
      return (
        <g transform="translate(324,274) rotate(12)" stroke={mat.ink} strokeWidth={sw * 0.75}>
          <polygon points="0,-122 -7,-96 -6,42 6,42 7,-96" fill={mat.highlight} />
          <polygon points="0,-122 0,42 6,42 7,-96" fill={mat.shade} stroke="none" opacity="0.55" />
          <rect x="-22" y="40" width="44" height="8" rx="3" fill="#d4ad55" />
          <rect x="-4.5" y="48" width="9" height="44" rx="2" fill="#3d2215" />
          <circle cx="0" cy="96" r="7" fill="#d4ad55" />
        </g>
      );
    case 'adaga':
      return (
        <g transform="translate(312,334) rotate(-24)" stroke={mat.ink} strokeWidth={sw * 0.75}>
          <polygon points="0,-58 -8,-28 -5,14 5,14 8,-28" fill={mat.highlight} />
          <polygon points="0,-58 0,14 5,14 8,-28" fill={mat.shade} stroke="none" opacity="0.5" />
          <path d="M-16,14 Q0,20 16,14 L14,22 Q0,26 -14,22 Z" fill="#d4ad55" />
          <rect x="-4" y="22" width="8" height="32" rx="2" fill="#2f221b" />
        </g>
      );
    case 'foice':
      return (
        <g transform="translate(332,272) rotate(10)" stroke={mat.ink} strokeWidth={sw * 0.8}>
          <rect x="-4" y="-96" width="8" height="236" rx="2" fill="#242329" />
          <path d="M-2,-92 C-66,-100 -94,-58 -82,-18 C-62,-56 -32,-68 -2,-66 Z" fill={mat.highlight} />
          <path d="M-2,-92 C-56,-94 -82,-64 -82,-18 C-74,-52 -46,-76 -2,-78 Z" fill="#ffffff" stroke="none" opacity="0.45" />
        </g>
      );
    case 'arco':
      return (
        <g transform="translate(328,284) rotate(8)" fill="none">
          <path d="M-14,-118 C36,-54 36,54 -14,118" stroke="#5e341e" strokeWidth="7.5" strokeLinecap="round" />
          <path d="M-14,-118 C36,-54 36,54 -14,118" stroke="#ba7a3e" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
          <line x1="-14" y1="-116" x2="-14" y2="116" stroke="#e2e8f0" strokeWidth="1.2" opacity="0.75" />
        </g>
      );
    case 'cajado':
      return (
        <g transform="translate(332,258) rotate(8)" stroke={mat.ink} strokeWidth={sw * 0.75}>
          <rect x="-4.5" y="-58" width="9" height="216" rx="3" fill="#4f3222" />
          <path d="M0,-62 C-24,-70 -26,-106 0,-116 C26,-106 24,-70 0,-62 Z" fill="none" stroke="#d4ad55" strokeWidth="4.5" />
          <circle cx="0" cy="-89" r="11" fill={col} />
          <circle cx="-3" cy="-93" r="3.5" fill="#ffffff" stroke="none" opacity="0.8" />
        </g>
      );
    case 'pistola_arcane':
      return (
        <g transform="translate(308,342) rotate(-14)" stroke={mat.ink} strokeWidth={sw * 0.7}>
          <rect x="-24" y="-12" width="54" height="16" rx="3" fill="#1d2432" />
          <rect x="-18" y="-8" width="38" height="4" rx="1" fill={col} stroke="none" />
          <path d="M12,4 L26,4 L34,34 L18,36 Z" fill="#4f3222" />
          <circle cx="10" cy="-4" r="3" fill="#d4ad55" stroke="none" />
        </g>
      );
    case 'livro':
      return (
        <g transform="translate(294,352) rotate(-10)" stroke={mat.ink} strokeWidth={sw * 0.75}>
          <rect x="-30" y="-22" width="60" height="48" rx="4" fill={mat.deep} />
          <rect x="-26" y="-18" width="52" height="40" rx="2" fill="none" stroke="#d4ad55" strokeWidth="1.6" />
          <polygon points="0,-8 8,2 0,12 -8,2" fill="#d4ad55" stroke="none" />
          <rect x="-30" y="-22" width="10" height="48" rx="2" fill={mat.base} />
        </g>
      );
    case 'lanterna':
      return (
        <g transform="translate(316,322)" stroke={mat.ink} strokeWidth={sw * 0.7}>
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
        <g transform="translate(312,334) rotate(14)" stroke={mat.ink} strokeWidth={sw * 0.75}>
          <path d="M-22,-24 L-18,-40 L-6,-28 Q0,-30 6,-28 L18,-40 L22,-24 C26,4 14,26 0,32 C-14,26 -26,4 -22,-24 Z" fill={mat.highlight} />
          <path d="M-14,-4 Q-8,-10 -3,-2 Q-8,2 -14,-4 Z M14,-4 Q8,-10 3,-2 Q8,2 14,-4 Z" fill="#14151a" stroke="none" />
          <path d="M-14,-14 L-6,-18 M14,-14 L6,-18 M-12,10 Q0,18 12,10" stroke="#a82a34" strokeWidth="2" fill="none" />
        </g>
      );
    case 'carta':
      return (
        <g transform="translate(312,334) rotate(12)" stroke={mat.ink} strokeWidth={sw * 0.7}>
          <rect x="-20" y="-30" width="40" height="60" rx="4" fill="#f0ede6" />
          <rect x="-15" y="-25" width="30" height="50" rx="2" fill="none" stroke={col} strokeWidth="1.5" />
          <polygon points="0,-12 7,0 0,12 -7,0" fill={col} stroke="none" />
        </g>
      );
    case 'flor':
      return (
        <g transform="translate(308,334) rotate(18)">
          <path d="M0,10 Q-6,36 -12,68" fill="none" stroke="#1f4d3a" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="-12" cy="40" rx="10" ry="4.5" transform="rotate(-30 -12 40)" fill="#2d8a64" />
          <circle cx="0" cy="0" r="14" fill={mat.shade} stroke={mat.ink} strokeWidth="1.2" />
          <circle cx="-3" cy="-3" r="9" fill={col} />
          <path d="M-6,-2 C-2,-8 6,-6 4,2 C1,6 -5,4 -3,-1" fill="none" stroke={mat.highlight} strokeWidth="1.6" />
        </g>
      );
    case 'cafe':
      return (
        <g transform="translate(306,350)" stroke={mat.ink} strokeWidth={sw * 0.7}>
          <path d="M16,-6 C28,-6 28,12 16,12" fill="none" stroke={mat.highlight} strokeWidth="4" />
          <path d="M-18,-14 L18,-14 L14,20 C8,24 -8,24 -14,20 Z" fill={mat.highlight} />
          <ellipse cx="0" cy="-14" rx="18" ry="4" fill="#462819" />
          <path d="M-6,-24 Q-10,-32 -4,-40 M6,-22 Q2,-30 8,-38" fill="none" stroke="#ffffff" strokeWidth="1.8" opacity="0.45" strokeLinecap="round" />
        </g>
      );
    case 'violino':
      return (
        <g transform="translate(310,336) rotate(-32)" stroke={mat.ink} strokeWidth="1.2">
          <rect x="-4" y="-68" width="8" height="128" rx="3" fill="#ba7a3e" />
          {[-42, -28, -14, 0, 14].map((y) => (
            <circle key={y} cx="0" cy={y} r="1.9" fill="#14151a" stroke="none" />
          ))}
        </g>
      );
    case 'pincel':
      return (
        <g transform="translate(314,334) rotate(22)" stroke={mat.ink} strokeWidth="1.1">
          <path d="M-3,-42 L3,-42 L2,58 L-2,58 Z" fill="#5e341e" />
          <rect x="-4" y="-56" width="8" height="16" fill="#d8dfe8" />
          <path d="M-4,-56 C-7,-70 -2,-80 0,-84 C2,-80 7,-70 4,-56 Z" fill={col} />
        </g>
      );
    case 'corvo':
      return (
        <g transform="translate(298,302)" stroke={mat.ink} strokeWidth="1.1">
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
}
