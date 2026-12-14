import type { CharacterAvatarConfig } from '../../types/vault';
import type { deriveHairRamp, deriveSkinRamp } from '../../utils/avatarColors';

export interface HairRenderCtx {
  c: CharacterAvatarConfig;
  uid: string;
  hair: ReturnType<typeof deriveHairRamp>;
  skin: ReturnType<typeof deriveSkinRamp>;
  sw: number;
  rimSide: number;
  rimColor: string;
  rimOpacity: number;
  isHq: boolean;
}

/**
 * Multi-strand layered hair back layer (behind head & neck).
 * Master grid: cranium top ~y=94, temples x=136..264, chin y=256, shoulders y=316.
 */
export function renderHairBack(ctx: HairRenderCtx) {
  const { c, uid, hair, sw, rimSide, rimColor, rimOpacity, isHq } = ctx;
  if (c.hairBack === 'nenhum') return null;

  const mode = c.hairColorMode || (c.hairUseGradient ? 'ombre' : 'solido');
  const secCol = c.hairSecondaryColor || c.hairTipColor || hair.tip;
  const backFill =
    mode === 'mechas_internas'
      ? secCol
      : mode === 'ombre'
        ? `url(#hairBackGrad_${uid})`
        : hair.root;
  const streak = c.hairStreak || 'nenhum';
  const streakCol = c.hairStreakColor || secCol;
  const isSplit = mode === 'meio_a_meio' || streak === 'bicolor';
  const ink = hair.ink;
  const swOuter = sw * 1.02;
  const swStrand = Math.max(0.55, sw * 0.42);

  const renderShape = () => {
    switch (c.hairBack) {
      case 'curto':
        return (
          <g>
            <path d="M124,174 C120,104 156,74 200,74 C244,74 280,104 276,174 C274,208 264,230 248,240 L152,240 C136,230 126,208 124,174 Z" />
            <path d="M138,236 L146,252 L160,238 M262,236 L254,252 L240,238" fill={hair.deep} stroke="none" />
          </g>
        );
      case 'undercut':
        return (
          <g>
            <path d="M130,178 C128,108 160,78 200,78 C240,78 272,108 270,178 L256,222 L144,222 Z" fill={hair.root} />
            <path d="M126,154 C122,96 158,72 200,72 C242,72 278,96 274,154 C260,144 244,142 200,142 C156,142 140,144 126,154 Z" fill={backFill} />
          </g>
        );
      case 'bob':
        return (
          <g>
            <path d="M118,176 C116,96 154,72 200,72 C246,72 284,96 282,176 C286,236 270,276 238,284 C216,288 184,288 162,284 C130,276 114,236 118,176 Z" />
            <path d="M130,224 C128,256 140,274 158,280 M270,224 C272,256 260,274 242,280" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.6" />
          </g>
        );
      case 'ondulado_curto':
        return (
          <g>
            <path d="M116,174 C112,96 154,70 200,70 C246,70 288,96 284,174 C296,204 282,232 288,258 C272,276 254,286 236,280 C216,290 184,290 164,280 C146,286 128,276 112,258 C118,232 104,204 116,174 Z" />
            <path d="M124,198 Q116,226 130,256 M276,198 Q284,226 270,256" fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.2} opacity="0.32" />
          </g>
        );
      case 'medio':
        return (
          <g>
            <path d="M114,172 C112,94 152,70 200,70 C248,70 288,94 286,172 C298,242 296,304 268,334 L250,322 L238,342 L162,342 L150,322 L132,334 C104,304 102,242 114,172 Z" />
            <path d="M126,210 C120,264 122,302 138,326 M274,210 C280,264 278,302 262,326" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.3} opacity="0.55" />
          </g>
        );
      case 'mullet':
        return (
          <g>
            <path d="M120,168 C116,96 156,72 200,72 C244,72 284,96 280,168 C276,200 286,232 296,264 L276,272 L292,326 L262,312 L252,356 L226,336 L200,362 L174,336 L148,356 L138,312 L108,326 L124,272 L104,264 C114,232 124,200 120,168 Z" />
            <path d="M132,262 L120,314 M268,262 L280,314 M158,284 L152,340 M242,284 L248,340" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.55" />
          </g>
        );
      case 'wolfcut':
        return (
          <g>
            <path d="M114,166 C110,92 152,68 200,68 C248,68 290,92 286,166 L310,234 L284,244 L304,302 L274,296 L284,344 L246,326 L236,358 L164,358 L154,326 L116,344 L126,296 L96,302 L116,244 L90,234 Z" />
            <path d="M116,196 L104,232 M284,196 L296,232 M126,258 L112,296 M274,258 L288,296" fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.1} opacity="0.35" />
          </g>
        );
      case 'longo_liso':
        return (
          <g>
            <path d="M114,168 C112,90 150,68 200,68 C250,68 288,90 286,168 C296,248 308,334 304,414 L96,414 C92,334 104,248 114,168 Z" />
            <path d="M126,188 C118,266 114,344 112,412 M144,218 C138,286 134,352 132,412 M274,188 C282,266 286,344 288,412 M256,218 C262,286 266,352 268,412" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.15} opacity="0.48" />
          </g>
        );
      case 'longo_camadas':
        return (
          <g>
            <path d="M112,168 C108,88 150,66 200,66 C250,66 292,88 288,168 C302,226 306,274 294,308 L308,320 C306,358 298,392 286,416 L114,416 C102,392 94,358 92,320 L106,308 C94,274 98,226 112,168 Z" />
            <path d="M108,248 C100,282 104,312 118,336 M292,248 C300,282 296,312 282,336 M124,292 C116,336 120,378 134,412 M276,292 C284,336 280,378 266,412" fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.25} opacity="0.34" />
          </g>
        );
      case 'longo_ondulado':
        return (
          <g>
            <path d="M110,170 C106,90 148,66 200,66 C252,66 294,90 290,170 C308,218 284,254 304,302 C318,336 312,378 298,416 L102,416 C88,378 82,336 96,302 C116,254 92,218 110,170 Z" />
            <path d="M122,196 C106,236 126,272 108,318 C98,348 104,382 116,414 M278,196 C294,236 274,272 292,318 C302,348 296,382 284,414" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.48" />
            <path d="M114,226 C110,248 120,268 112,294 M286,226 C290,248 280,268 288,294" fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.8} opacity="0.28" strokeLinecap="round" />
          </g>
        );
      case 'cachos':
        return (
          <g>
            <path d="M108,166 C90,124 126,64 200,64 C274,64 310,124 292,166 C320,196 312,238 292,258 C316,288 304,334 274,352 C282,378 266,400 244,404 L156,404 C134,400 118,378 126,352 C96,334 84,288 108,258 C88,238 80,196 108,166 Z" />
            <g fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.6} opacity="0.5" strokeLinecap="round">
              <path d="M108,202 C96,216 106,238 124,234" />
              <path d="M112,282 C98,298 108,324 130,318" />
              <path d="M292,202 C304,216 294,238 276,234" />
              <path d="M288,282 C302,298 292,324 270,318" />
            </g>
          </g>
        );
      case 'afro':
        return (
          <g>
            <path d="M200,44 C228,42 250,52 268,66 C294,76 312,102 314,132 C330,158 326,192 310,214 C314,242 294,268 264,274 L136,274 C106,268 86,242 90,214 C74,192 70,158 86,132 C88,102 106,76 132,66 C150,52 172,42 200,44 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="2.2" opacity="0.22" strokeLinecap="round">
              <path d="M124,108 Q134,94 148,102" />
              <path d="M168,74 Q186,62 204,72" />
              <path d="M236,80 Q254,70 266,86" />
              <path d="M102,162 Q108,144 122,150" />
              <path d="M282,148 Q296,144 300,164" />
              <path d="M106,216 Q116,204 128,214" />
              <path d="M276,214 Q288,204 296,218" />
            </g>
          </g>
        );
      case 'dreads':
        return (
          <g>
            <path d="M120,164 C118,92 156,68 200,68 C244,68 282,92 280,164 Z" />
            {[-88, -72, -56, -40, 40, 56, 72, 88].map((dx, i) => {
              const x = 200 + dx;
              const bot = 338 + (i % 3) * 26;
              const curve = dx < 0 ? -12 : 12;
              return (
                <g key={i}>
                  <path
                    d={`M${x - 8},148 C${x - 10 + curve},224 ${x - 8 - curve * 0.4},290 ${x - 5},${bot} C${x},${bot + 10} ${x + 5},${bot + 10} ${x + 8},${bot} C${x + 10 - curve * 0.4},290 ${x + 10 + curve},224 ${x + 8},148 Z`}
                    fill={i % 2 === 0 ? backFill : hair.root}
                  />
                  {[195, 240, 285, 322].map((yy) =>
                    yy < bot ? (
                      <line key={yy} x1={x - 6} y1={yy} x2={x + 6} y2={yy + 4} stroke={hair.deep} strokeWidth="1.2" opacity="0.55" />
                    ) : null
                  )}
                  {i === 1 || i === 6 ? (
                    <rect x={x - 7} y={bot - 34} width="14" height="6" rx="2" fill="#d4ad55" stroke={ink} strokeWidth="0.9" />
                  ) : null}
                </g>
              );
            })}
          </g>
        );
      case 'trancas_box':
        return (
          <g>
            <path d="M122,162 C120,94 156,70 200,70 C244,70 280,94 278,162 Z" />
            {[-82, -68, -54, -40, 40, 54, 68, 82].map((dx, i) => {
              const x = 200 + dx;
              return (
                <g key={i}>
                  <path
                    d={`M${x - 6},152 L${x - 6},412 L${x + 6},412 L${x + 6},152 Z`}
                    fill={i % 2 === 0 ? backFill : hair.root}
                  />
                  {Array.from({ length: 12 }, (_, k) => (
                    <path
                      key={k}
                      d={`M${x - 5},${168 + k * 20} L${x + 5},${176 + k * 20} M${x + 5},${168 + k * 20} L${x - 5},${176 + k * 20}`}
                      stroke={hair.deep}
                      strokeWidth="1"
                      opacity="0.6"
                    />
                  ))}
                  {i === 0 || i === 7 ? (
                    <rect x={x - 6} y={292} width="12" height="5" rx="2" fill="#d4ad55" stroke="none" />
                  ) : null}
                </g>
              );
            })}
          </g>
        );
      case 'rabo_alto':
        return (
          <g>
            <path d="M124,170 C122,96 156,74 200,74 C244,74 278,96 276,170 L256,246 L144,246 Z" />
            <path d="M226,90 C296,68 352,138 340,264 C336,296 326,322 310,342 C298,304 304,252 292,202 C280,152 256,120 220,114 Z" />
            <path d="M242,106 C296,108 326,184 316,304 M254,124 C290,144 308,212 302,286" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.5" />
            <ellipse cx="234" cy="100" rx="11" ry="15" transform="rotate(-26 234 100)" fill={c.outfitAccent || '#d4ad55'} stroke={ink} strokeWidth={sw * 0.7} />
          </g>
        );
      case 'rabo_baixo':
        return (
          <g>
            <path d="M124,170 C122,96 156,74 200,74 C244,74 278,96 276,170 L258,256 L142,256 Z" />
            <path d="M242,238 C294,252 314,322 298,408 L244,408 C258,354 252,304 228,266 Z" />
            <path d="M256,258 C286,288 292,344 278,404" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.3} opacity="0.5" />
            <rect x="234" y="242" width="22" height="9" rx="4" transform="rotate(24 245 246)" fill={c.outfitAccent || '#d4ad55'} stroke={ink} strokeWidth={sw * 0.6} />
          </g>
        );
      case 'rabo_trancado':
        return (
          <g>
            <path d="M124,170 C122,96 156,74 200,74 C244,74 278,96 276,170 L256,248 L144,248 Z" />
            <path d="M236,92 C286,88 320,128 318,176 C300,152 276,126 230,114 Z" />
            {[172, 204, 236, 268, 300, 332].map((yy, i) => (
              <g key={yy}>
                <ellipse cx={306 + (i % 2 === 0 ? -4 : 4)} cy={yy} rx={16 - i * 1.1} ry={17 - i * 0.8} />
                <ellipse cx={312 - (i % 2 === 0 ? -2 : 4)} cy={yy + 6} rx={14 - i * 1.1} ry={14 - i * 0.8} fill={hair.root} />
              </g>
            ))}
            <path d="M298,346 L318,346 L308,384 Z" />
          </g>
        );
      case 'maria_chiquinha':
        return (
          <g>
            <path d="M124,170 C122,96 156,74 200,74 C244,74 278,96 276,170 L256,248 L144,248 Z" />
            <path d="M126,116 C62,126 38,236 66,374 C92,354 102,292 106,228 C110,182 118,150 132,134 Z" />
            <path d="M274,116 C338,126 362,236 334,374 C308,354 298,292 294,228 C290,182 282,150 268,134 Z" />
            <path d="M102,152 C74,202 68,282 78,354 M298,152 C326,202 332,282 322,354" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.3} opacity="0.5" />
            <circle cx="122" cy="124" r="9" fill={c.outfitAccent || '#d4ad55'} stroke={ink} strokeWidth={sw * 0.7} />
            <circle cx="278" cy="124" r="9" fill={c.outfitAccent || '#d4ad55'} stroke={ink} strokeWidth={sw * 0.7} />
          </g>
        );
      case 'coques_duplos':
        return (
          <g>
            <circle cx="116" cy="96" r="36" />
            <circle cx="284" cy="96" r="36" />
            <path d="M96,86 C108,74 128,74 136,88 M264,88 C272,74 292,74 304,86" fill="none" stroke={hair.strandLight} strokeWidth="2.2" opacity="0.32" strokeLinecap="round" />
            <path d="M124,170 C122,96 156,74 200,74 C244,74 278,96 276,170 L256,246 L144,246 Z" />
          </g>
        );
      case 'coque_alto':
        return (
          <g>
            <ellipse cx="200" cy="58" rx="44" ry="36" />
            <path d="M168,54 C182,36 218,36 232,54 M174,66 C188,52 212,52 226,66" fill="none" stroke={hair.strandLight} strokeWidth="2.2" opacity="0.3" strokeLinecap="round" />
            <path d="M124,170 C122,96 156,74 200,74 C244,74 278,96 276,170 L256,246 L144,246 Z" />
          </g>
        );
      case 'tranca_longa':
        return (
          <g>
            <path d="M120,170 C118,94 156,72 200,72 C244,72 282,94 280,170 L264,258 L136,258 Z" />
            {[268, 298, 328, 358].map((yy, i) => (
              <g key={yy}>
                <ellipse cx={260 + (i % 2 === 0 ? -5 : 5)} cy={yy} rx={17 - i * 1.2} ry={17} />
                <path d={`M${248},${yy - 6} Q262,${yy + 6} ${274},${yy - 6}`} fill="none" stroke={hair.deep} strokeWidth="1.4" opacity="0.55" />
              </g>
            ))}
            <rect x="250" y="370" width="22" height="7" rx="3" fill={c.outfitAccent || '#d4ad55'} stroke={ink} strokeWidth={sw * 0.6} />
            <path d="M252,377 L270,377 L262,412 Z" />
          </g>
        );
      case 'viking':
        return (
          <g>
            <path d="M122,166 C120,94 156,70 200,70 C244,70 280,94 278,166 C284,230 282,292 272,340 L128,340 C118,292 116,230 122,166 Z" />
            {[-72, 72].map((dx) => (
              <g key={dx}>
                {[220, 248, 276, 304, 332].map((yy) => (
                  <ellipse key={yy} cx={200 + dx} cy={yy} rx="11" ry="13" fill={hair.root} />
                ))}
                <rect x={200 + dx - 10} y="294" width="20" height="7" rx="2" fill="#d4ad55" stroke={ink} strokeWidth="0.9" />
                <path d={`M${200 + dx - 8},344 L${200 + dx + 8},344 L${200 + dx},382 Z`} />
              </g>
            ))}
          </g>
        );
      case 'espetado':
        return (
          <g>
            <path d="M116,184 L82,146 L118,132 L96,86 L146,96 L166,48 L200,76 L234,48 L254,96 L304,86 L282,132 L318,146 L284,184 L302,226 L262,232 L252,262 L148,262 L138,232 L98,226 Z" />
            <path d="M166,54 L178,96 M234,54 L222,96 M102,92 L138,118 M298,92 L262,118" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.5" />
          </g>
        );
      case 'afro_puff':
        return (
          <g>
            {/* Lush high afro puff silhouette with coiled outline bumps */}
            <path d="M200,32 C226,24 252,34 268,52 C294,54 314,76 312,104 C332,124 330,158 312,180 C316,208 294,234 268,240 L132,240 C106,234 84,208 88,180 C70,158 68,124 88,104 C86,76 106,54 132,52 C148,34 174,24 200,32 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="2.4" opacity="0.28" strokeLinecap="round">
              <path d="M118,92 Q132,76 148,86" />
              <path d="M174,56 Q198,42 222,56" />
              <path d="M250,82 Q268,72 280,90" />
              <path d="M98,146 Q106,126 122,134" />
              <path d="M280,134 Q296,126 304,146" />
            </g>
            {/* Accent hairband tying the high puff */}
            <path d="M126,118 Q200,98 274,118" fill="none" stroke={c.outfitAccent || '#d4ad55'} strokeWidth="8" strokeLinecap="round" />
          </g>
        );
      case 'rabo_lateral':
        return (
          <g>
            <path d="M124,170 C122,96 156,74 200,74 C244,74 278,96 276,170 L256,248 L144,248 Z" />
            {/* Full sweeping side ponytail cascading over left shoulder */}
            <path d="M254,126 C316,138 352,208 338,318 C332,354 314,382 288,396 C276,356 286,304 282,256 C278,214 264,182 246,162 Z" />
            <path d="M270,156 C308,194 318,266 302,364 M282,192 C304,226 308,284 294,344" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.52" />
            <ellipse cx="264" cy="144" rx="11" ry="15" transform="rotate(20 264 144)" fill={c.outfitAccent || '#d4ad55'} stroke={ink} strokeWidth={sw * 0.7} />
          </g>
        );
      case 'coque_baguncado':
        return (
          <g>
            {/* High messy bun with playful stray locks */}
            <path d="M156,64 C150,36 176,16 202,22 C228,16 254,36 246,64 C236,78 164,78 156,64 Z" />
            <path d="M154,48 C134,36 122,48 134,62 C142,56 148,54 156,56 Z" />
            <path d="M246,48 C266,34 280,46 268,62 C260,56 252,54 244,56 Z" />
            <path d="M174,38 C192,26 214,28 228,42 M170,54 C190,46 212,46 230,54" fill="none" stroke={hair.strandLight} strokeWidth="2.1" opacity="0.34" strokeLinecap="round" />
            <path d="M124,170 C122,96 156,74 200,74 C244,74 278,96 276,170 L256,248 L144,248 Z" />
            {/* Stray nape wisps */}
            <path d="M142,242 L130,274 L152,254 M258,242 L270,274 L248,254" />
          </g>
        );
      case 'assimetrico':
        return (
          <g>
            {/* Long dramatic sweep on one side, tapered short cut on the opposite */}
            <path d="M116,174 C114,92 154,68 200,68 C246,68 282,92 276,166 C272,204 260,234 242,244 L152,250 C140,308 128,354 102,386 C94,328 102,250 116,174 Z" />
            <path d="M128,196 C118,258 112,318 106,368 M142,226 C134,274 128,318 120,356" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.35} opacity="0.52" />
          </g>
        );
      default:
        return (
          <path d="M118,174 C116,96 154,72 200,72 C246,72 284,96 282,174 L262,260 L138,260 Z" />
        );
    }
  };

  return (
    <g
      transform={`translate(0,${c.hairOffsetY})`}
      fill={backFill}
      stroke={ink}
      strokeWidth={swOuter}
      strokeLinejoin="round"
    >
      {renderShape()}
      {/* Half-and-half split on back hair */}
      {isSplit && (
        <g clipPath={`url(#rightHalf_${uid})`} fill={mode === 'meio_a_meio' ? secCol : streakCol} opacity="0.95" stroke="none">
          {renderShape()}
        </g>
      )}
      {/* Deep cel-shaded occlusion behind neck (or inner dye peek-a-boo) */}
      <path
        d="M148,224 C166,246 234,246 252,224 L268,340 L132,340 Z"
        fill={mode === 'mechas_internas' ? secCol : hair.deep}
        opacity={mode === 'mechas_internas' ? 0.55 : isHq ? 0.65 : 0.44}
        stroke="none"
      />
      {/* Directional rim glow on outer hair silhouette */}
      {rimOpacity > 0.02 && rimSide !== 0 && (
        <path
          d={
            rimSide > 0
              ? 'M228,74 C268,84 292,126 286,184 C292,226 288,264 276,296'
              : 'M172,74 C132,84 108,126 114,184 C108,226 112,264 124,296'
          }
          fill="none"
          stroke={rimColor}
          strokeWidth={isHq ? 3.8 : 2.6}
          strokeLinecap="round"
          opacity={rimOpacity * 0.62}
        />
      )}
    </g>
  );
}

/**
 * Forehead cast shadow thrown by front hair / bangs onto skin.
 * Rendered clipped inside the face silhouette!
 */
export function renderBangsShadow(ctx: HairRenderCtx) {
  const { c, skin, isHq } = ctx;
  if (c.hairFront === 'nenhum' || c.hairFront === 'penteado_tras' || c.hairFront === 'buzz') {
    return null;
  }
  const op = isHq ? 0.56 : 0.34;
  return (
    <g transform={`translate(0,${c.hairOffsetY + 8})`} fill={skin.deepAO} opacity={op}>
      {c.hairFront === 'reta' || c.hairFront === 'hime' ? (
        <path d="M128,116 L272,116 L270,158 Q200,164 130,158 Z" />
      ) : c.hairFront === 'emo' ? (
        <path d="M128,112 L272,112 L272,150 Q216,174 134,204 Z" />
      ) : (
        <path d="M128,112 L272,112 L268,164 Q236,154 214,142 Q200,162 186,142 Q164,154 132,164 Z" />
      )}
    </g>
  );
}

/**
 * Layered side locks framing the cheeks and jawline.
 */
export function renderHairSide(ctx: HairRenderCtx) {
  const { c, uid, hair, sw } = ctx;
  if (c.hairSide === 'nenhum') return null;
  const mode = c.hairColorMode || (c.hairUseGradient ? 'ombre' : 'solido');
  const secCol = c.hairSecondaryColor || c.hairTipColor || hair.tip;
  const fill =
    mode === 'ombre'
      ? `url(#hairGrad_${uid})`
      : mode === 'mechas_frontais'
        ? secCol
        : hair.base;
  const ink = hair.ink;
  const swSide = sw * 0.88;
  const swStrand = Math.max(0.5, sw * 0.38);

  const renderSideGeometry = () => (
    <>
      {c.hairSide === 'fino' && (
        <>
          <path d="M138,144 C122,188 124,238 140,280 C138,246 138,200 148,162 Z" />
          <path d="M262,144 C278,188 276,238 260,280 C262,246 262,200 252,162 Z" />
        </>
      )}
      {c.hairSide === 'longo' && (
        <>
          <path d="M138,140 C116,198 116,282 138,348 C144,300 138,224 150,158 Z" />
          <path d="M262,140 C284,198 284,282 262,348 C256,300 262,224 250,158 Z" />
          <path d="M132,184 C124,238 126,288 136,332 M268,184 C276,238 274,288 264,332" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.5" />
        </>
      )}
      {c.hairSide === 'desfiado_lat' && (
        <>
          <path d="M138,140 C118,180 118,224 134,264 L126,234 L144,282 C142,242 140,196 150,156 Z" />
          <path d="M262,140 C282,180 282,224 266,264 L274,234 L256,282 C258,242 260,196 250,156 Z" />
        </>
      )}
      {c.hairSide === 'ondulado_lat' && (
        <>
          <path d="M140,140 C120,174 132,204 120,242 C112,268 124,296 142,316 C134,284 132,254 142,222 C146,196 142,172 152,152 Z" />
          <path d="M260,140 C280,174 268,204 280,242 C288,268 276,296 258,316 C266,284 268,254 258,222 C254,196 258,172 248,152 Z" />
          <path d="M132,176 C128,204 124,232 132,272 M268,176 C272,204 276,232 268,272" fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.2} opacity="0.38" />
        </>
      )}
      {c.hairSide === 'enrolado' && (
        <>
          <path d="M138,144 C112,172 140,206 116,242 C104,264 126,286 138,296 C144,274 130,256 140,232 C152,202 136,178 148,154 Z" />
          <path d="M262,144 C288,172 260,206 284,242 C296,264 274,286 262,296 C256,274 270,256 260,232 C248,202 264,178 252,154 Z" />
        </>
      )}
      {c.hairSide === 'dreads_lat' && (
        <>
          {[-68, -56, 56, 68].map((dx, i) => (
            <g key={dx}>
              <path
                d={`M${200 + dx - 5},142 C${200 + dx - 7},202 ${200 + dx - 4},258 ${200 + dx + (dx < 0 ? 4 : -4)},${294 + (i % 2) * 24} C${200 + dx + (dx < 0 ? 9 : 1)},${298 + (i % 2) * 24} ${200 + dx + 6},254 ${200 + dx + 5},142 Z`}
              />
              {i === 0 || i === 3 ? (
                <rect x={200 + dx - 5} y={248} width="10" height="5" rx="2" fill="#d4ad55" stroke={ink} strokeWidth="0.8" />
              ) : null}
            </g>
          ))}
        </>
      )}
      {c.hairSide === 'hime' && (
        <>
          <path d="M122,142 L148,142 L148,236 L124,236 Z" />
          <path d="M252,142 L278,142 L276,236 L252,236 Z" />
          <path d="M134,154 L134,230 M266,154 L266,230" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.45" />
        </>
      )}
      {c.hairSide === 'trancas' && (
        <>
          {[168, 194, 220, 246, 272].map((yy) => (
            <g key={yy}>
              <ellipse cx="132" cy={yy} rx="8" ry="12" />
              <ellipse cx="268" cy={yy} rx="8" ry="12" />
            </g>
          ))}
          <rect x="125" y="282" width="14" height="5" rx="2" fill={c.outfitAccent || '#d4ad55'} stroke={ink} strokeWidth="0.8" />
          <rect x="261" y="282" width="14" height="5" rx="2" fill={c.outfitAccent || '#d4ad55'} stroke={ink} strokeWidth="0.8" />
          <path d="M127,287 L137,287 L132,306 Z" />
          <path d="M263,287 L273,287 L268,306 Z" />
        </>
      )}
      {c.hairSide === 'curto_ponta' && (
        <>
          <path d="M138,144 C126,172 128,198 140,218 C142,196 142,174 148,154 Z" />
          <path d="M262,144 C274,172 272,198 260,218 C258,196 258,174 252,154 Z" />
        </>
      )}
      {c.hairSide === 'volumoso' && (
        <>
          <path d="M138,136 C106,178 104,242 134,284 C146,246 142,196 152,154 Z" />
          <path d="M262,136 C294,178 296,242 266,284 C254,246 258,196 248,154 Z" />
        </>
      )}
      {c.hairSide === 'aberto' && (
        <>
          <path d="M138,144 C122,188 106,226 94,254 C118,244 134,208 148,162 Z" />
          <path d="M262,144 C278,188 294,226 306,254 C282,244 266,208 252,162 Z" />
        </>
      )}
      {c.hairSide === 'assimetrico' && (
        <>
          <path d="M138,140 C118,196 120,268 138,324 C144,274 140,212 150,156 Z" />
          <path d="M262,144 C272,172 272,196 260,216 C258,194 258,174 252,154 Z" />
        </>
      )}
      {c.hairSide === 'mecha_unica' && (
        <path d="M140,142 C124,186 124,236 142,276 C140,242 140,196 150,158 Z" />
      )}
      {c.hairSide === 'presilhas' && (
        <>
          <path d="M138,142 C122,192 122,250 138,298 C142,258 140,204 148,158 Z" />
          <path d="M262,142 C278,192 278,250 262,298 C258,258 260,204 252,158 Z" />
          <g fill={c.outfitAccent || '#d4ad55'} stroke={ink} strokeWidth={sw * 0.6}>
            <polygon points="131,218 118,211 120,225" />
            <polygon points="131,218 144,211 142,225" />
            <circle cx="131" cy="218" r="3" />
            <polygon points="269,218 256,211 258,225" />
            <polygon points="269,218 282,211 280,225" />
            <circle cx="269" cy="218" r="3" />
          </g>
        </>
      )}
      {c.hairSide === 'pluma' && (
        <>
          <path d="M138,142 C112,176 114,218 128,242 L116,240 C122,262 132,276 144,284 C140,244 138,196 150,156 Z" />
          <path d="M262,142 C288,176 286,218 272,242 L284,240 C278,262 268,276 256,284 C260,244 262,196 250,156 Z" />
        </>
      )}
      {c.hairSide === 'undercut_raspado' && (
        <>
          {/* Shaved undercut temple fade with subtle clipped texture */}
          <path d="M134,146 L146,150 L144,196 L133,190 Z" fill={hair.deep} opacity="0.72" />
          <path d="M266,146 L254,150 L256,196 L267,190 Z" fill={hair.deep} opacity="0.72" />
          <path d="M136,162 L144,160 M136,174 L144,172 M264,162 L256,160 M264,174 L256,172" fill="none" stroke={hair.ink} strokeWidth={swStrand * 1.1} opacity="0.55" />
        </>
      )}
      {c.hairSide === 'afro_lateral' && (
        <>
          <path d="M140,136 C116,144 106,168 118,188 C108,204 114,228 134,234 C142,216 142,178 148,150 Z" />
          <path d="M260,136 C284,144 294,168 282,188 C292,204 286,228 266,234 C258,216 258,178 252,150 Z" />
          <path d="M122,168 Q128,160 134,168 M120,206 Q128,198 134,208 M278,168 Q272,160 266,168 M280,206 Q272,198 266,208" fill="none" stroke={hair.strandLight} strokeWidth="1.6" opacity="0.34" strokeLinecap="round" />
        </>
      )}
    </>
  );

  return (
    <g
      transform={`translate(0,${c.hairOffsetY})`}
      fill={fill}
      stroke={ink}
      strokeWidth={swSide}
      strokeLinejoin="round"
    >
      {renderSideGeometry()}
      {/* Half-and-half split on side hair */}
      {(mode === 'meio_a_meio' || c.hairStreak === 'bicolor') && (
        <g clipPath={`url(#rightHalf_${uid})`} fill={mode === 'meio_a_meio' ? secCol : (c.hairStreakColor || secCol)} stroke="none">
          {renderSideGeometry()}
        </g>
      )}
      {/* Colored temple / graying streak accents */}
      {c.hairStreak === 'grisalho' && (
        <g fill={c.hairStreakColor || '#d5dbe3'} opacity="0.65" stroke="none">
          <path d="M136,144 C128,166 130,188 136,204 C138,186 140,166 144,148 Z" />
          <path d="M264,144 C272,166 270,188 264,204 C262,186 260,166 256,148 Z" />
        </g>
      )}
    </g>
  );
}

/**
 * Front hair crown & sculpted bangs with multi-strand lines, optional streak,
 * and stylized semi-realistic specular highlight ribbon!
 */
export function renderHairFront(ctx: HairRenderCtx) {
  const { c, uid, hair, sw, rimSide, rimColor, rimOpacity, isHq } = ctx;
  if (c.hairFront === 'nenhum') return null;

  const mode = c.hairColorMode || (c.hairUseGradient ? 'ombre' : 'solido');
  const secCol = c.hairSecondaryColor || c.hairTipColor || hair.tip;
  const fill = mode === 'ombre' ? `url(#hairGrad_${uid})` : hair.base;
  const ink = hair.ink;
  const swFront = sw * 0.94;
  const swStrand = Math.max(0.5, sw * 0.36);
  const shineOpacity = (c.hairShine ?? 0.65) * (isHq ? 0.9 : 0.78);
  const streak = c.hairStreak || 'nenhum';
  const streakCol = c.hairStreakColor || secCol;
  const isSplit = mode === 'meio_a_meio' || streak === 'bicolor';

  if (c.hairFront === 'buzz') {
    return (
      <g transform={`translate(0,${c.hairOffsetY})`}>
        <path
          d="M134,160 C134,104 162,84 200,84 C238,84 266,104 266,160 C258,142 246,126 200,124 C154,126 142,142 134,160 Z"
          fill={hair.root}
          opacity="0.88"
        />
      </g>
    );
  }

  const renderCrownAndBangs = () => {
    switch (c.hairFront) {
      case 'penteado_tras':
        return (
          <g>
            <path d="M128,170 C123,100 156,70 200,68 C244,70 277,100 272,170 C264,146 254,132 242,126 C228,128 214,122 200,124 C186,122 172,128 158,126 C146,132 136,146 128,170 Z" />
            <path d="M150,128 C158,100 174,82 192,74 M172,124 C178,98 189,78 198,71 M200,122 C200,98 200,78 200,69 M228,124 C222,98 211,78 202,71 M250,128 C242,100 226,82 208,74" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.35} opacity="0.52" />
            <path d="M162,120 C168,98 181,82 194,75 M238,120 C232,98 219,82 206,75" fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.1} opacity="0.34" />
          </g>
        );
      case 'reta':
        return (
          <g>
            <path d="M126,166 C122,94 156,72 200,72 C244,72 278,94 274,166 L266,154 L236,157 L232,146 L224,158 L174,158 L168,146 L162,157 L134,154 Z" />
            <path d="M158,108 L152,154 M186,104 L184,156 M214,104 L216,156 M242,108 L248,154" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.45" />
          </g>
        );
      case 'cortina':
        return (
          <g>
            <path d="M124,174 C120,96 156,72 200,72 C244,72 280,96 276,174 C262,160 244,140 218,126 C210,122 204,116 200,108 C196,116 190,122 182,126 C156,140 138,160 124,174 Z" />
            <path d="M200,106 C192,130 176,154 148,176 C154,154 166,136 184,122" fill={fill} />
            <path d="M200,106 C208,130 224,154 252,176 C246,154 234,136 216,122" fill={fill} />
            <path d="M196,94 C174,112 152,134 136,160 M204,94 C226,112 248,134 264,160" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.48" />
          </g>
        );
      case 'lateral_esq':
        return (
          <g>
            <path d="M124,170 C122,94 156,72 200,72 C244,72 278,94 276,166 C264,146 246,130 224,124 C194,146 164,164 128,178 Z" />
            <path d="M234,112 C204,132 174,150 144,166 M224,96 C190,114 160,134 136,156" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.48" />
          </g>
        );
      case 'lateral_dir':
        return (
          <g>
            <path d="M124,166 C122,94 156,72 200,72 C244,72 278,94 276,170 L272,178 C236,164 206,146 176,124 C154,130 136,146 124,166 Z" />
            <path d="M166,112 C196,132 226,150 256,166 M176,96 C210,114 240,134 264,156" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.48" />
          </g>
        );
      case 'desfiada':
        return (
          <g>
            <path d="M124,170 C122,94 156,70 200,70 C244,70 278,94 276,170 L262,150 L254,170 L236,144 L224,168 L206,140 L196,169 L176,142 L162,168 L146,148 L136,170 Z" />
            <path d="M174,104 L166,154 M200,100 L198,158 M228,104 L232,154" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.45" />
          </g>
        );
      case 'baguncada':
        return (
          <g>
            <path d="M120,168 C114,96 154,66 200,66 C246,66 286,96 280,168 L266,146 L258,176 L242,148 L226,174 L212,138 L190,174 L178,142 L156,172 L146,144 L132,176 Z" />
            <path d="M148,108 Q162,136 158,162 M198,92 Q196,134 192,164 M246,104 Q236,134 232,162" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.5" />
          </g>
        );
      case 'repartida':
        return (
          <g>
            <path d="M126,166 C122,96 158,72 200,78 C242,72 278,96 274,166 C254,148 228,134 200,118 C172,134 146,148 126,166 Z" />
            <line x1="200" y1="80" x2="200" y2="118" stroke={hair.deep} strokeWidth={sw * 0.7} />
          </g>
        );
      case 'mecha_central':
        return (
          <g>
            <path d="M126,166 C122,96 156,72 200,72 C244,72 278,96 274,166 C258,140 236,124 212,122 C208,148 202,172 194,186 C190,162 190,140 190,122 C164,124 142,140 126,166 Z" />
          </g>
        );
      case 'franja_pluma':
        return (
          <g>
            <path d="M124,166 C122,94 156,70 200,70 C244,70 278,94 276,166 C260,152 248,148 238,162 C226,144 214,136 200,152 C186,136 174,144 162,162 C152,148 140,152 124,166 Z" />
          </g>
        );
      case 'espetada':
        return (
          <path d="M118,166 C116,90 156,66 200,66 C244,66 284,90 282,166 L262,138 L248,176 L224,134 L202,182 L178,134 L152,176 L138,138 Z" />
        );
      case 'emo':
        return (
          <g>
            <path d="M122,168 C122,90 158,68 200,68 C244,68 278,92 276,162 C258,140 238,128 214,128 C184,158 158,194 134,218 C124,200 122,184 122,168 Z" />
            <path d="M222,102 C188,132 162,166 140,204 M200,92 C170,120 148,152 132,186" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.25} opacity="0.52" />
          </g>
        );
      case 'topete':
        return (
          <g>
            <path d="M128,164 C118,98 150,56 202,52 C254,48 286,92 272,164 C262,134 242,118 200,118 C164,118 142,132 128,164 Z" />
            <path d="M150,116 C158,82 184,64 218,62 M176,114 C184,86 208,70 238,72" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.3} opacity="0.48" />
          </g>
        );
      case 'cachinhos':
        return (
          <g>
            <path d="M124,162 C118,96 154,68 200,68 C246,68 282,96 276,162 C264,174 244,170 238,154 C228,172 208,172 200,156 C192,172 172,172 162,154 C156,170 136,174 124,162 Z" />
            <path d="M144,148 Q152,160 160,148 M182,148 Q190,160 198,148 M218,148 Q226,160 234,148" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.48" />
          </g>
        );
      case 'dreads_frente':
        return (
          <g>
            <path d="M126,154 C124,94 156,70 200,70 C244,70 276,94 274,154 C248,136 152,136 126,154 Z" />
            {[-46, -24, -4, 18, 40].map((dx, i) => (
              <path
                key={dx}
                d={`M${200 + dx - 7},114 C${200 + dx - 8},142 ${200 + dx - 5},${156 + (i % 3) * 14} ${200 + dx},${162 + (i % 3) * 14} C${200 + dx + 6},${156 + (i % 3) * 14} ${200 + dx + 7},142 ${200 + dx + 6},114 Z`}
                fill={i % 2 === 0 ? fill : hair.root}
              />
            ))}
          </g>
        );
      case 'hime':
        return (
          <g>
            <path d="M122,164 C122,92 156,70 200,70 C244,70 278,92 278,164 L272,155 L238,156 L235,147 L231,156 L174,156 L170,148 L166,156 L128,155 Z" />
            <path d="M152,102 L148,154 M170,96 L170,148 M192,94 L191,155 M212,94 L214,155 M235,98 L235,147 M252,104 L256,154" fill="none" stroke={hair.deep} strokeWidth={swStrand * 0.95} opacity="0.38" />
          </g>
        );
      case 'curta_v':
        return (
          <path d="M126,156 C124,94 156,72 200,72 C244,72 276,94 274,156 L246,142 L200,174 L154,142 Z" />
        );
      case 'ondas':
        return (
          <g>
            <path d="M124,168 C120,94 156,70 200,70 C244,70 280,94 276,168 C258,150 238,162 220,146 C206,132 194,132 180,146 C162,162 142,150 124,168 Z" />
            <path d="M148,118 Q174,136 196,120 M252,118 Q226,136 204,120" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.45" />
          </g>
        );
      case 'arco':
        return (
          <path d="M126,170 C122,94 156,72 200,72 C244,72 278,94 274,170 Q200,118 126,170 Z" />
        );
      case 'mista':
      default:
        return (
          <g>
            <path d="M122,170 C120,92 156,70 200,70 C244,70 280,92 278,166 L262,148 L244,170 L226,138 L194,178 L174,142 L144,186 Z" />
          </g>
        );
    }
  };

  return (
    <g
      transform={`translate(0,${c.hairOffsetY})`}
      fill={fill}
      stroke={ink}
      strokeWidth={swFront}
      strokeLinejoin="round"
    >
      {renderCrownAndBangs()}

      {/* Optional colored hair streaks */}
      {streak === 'mecha_esq' && (
        <path
          d="M174,90 C158,112 144,138 138,166 L152,160 C158,136 170,114 186,92 Z"
          fill={streakCol}
          stroke={ink}
          strokeWidth={sw * 0.45}
          opacity="0.92"
        />
      )}
      {streak === 'mecha_dir' && (
        <path
          d="M226,90 C242,112 256,138 262,166 L248,160 C242,136 230,114 214,92 Z"
          fill={streakCol}
          stroke={ink}
          strokeWidth={sw * 0.45}
          opacity="0.92"
        />
      )}
      {(streak === 'frontal_dupla' || mode === 'mechas_frontais') && (
        <g fill={mode === 'mechas_frontais' ? secCol : streakCol} stroke={ink} strokeWidth={sw * 0.4} opacity="0.94">
          <path d="M188,92 C172,114 156,138 148,164 L162,158 C170,136 182,114 196,94 Z" />
          <path d="M212,92 C228,114 244,138 252,164 L238,158 C230,136 218,114 204,94 Z" />
        </g>
      )}
      {isSplit && (
        <g clipPath={`url(#rightHalf_${uid})`} fill={mode === 'meio_a_meio' ? secCol : streakCol} opacity="0.95" stroke="none">
          {renderCrownAndBangs()}
        </g>
      )}

      {/* Soft feathered multi-strand specular crown highlight (painterly hair cards) */}
      {shineOpacity > 0.03 && (
        <g stroke="none" opacity={shineOpacity * 0.48}>
          <path
            d="M152,115 C163,101 175,95 184,96 L179,104 C171,106 163,112 157,121 Z"
            fill={hair.shine}
          />
          <path
            d="M187,96 C191,94 195,94 198,95 L195,103 C192,103 189,103 186,104 Z"
            fill={hair.brightSpec}
            opacity="0.72"
          />
          <path
            d="M210,96 C220,96 232,101 244,114 L238,119 C229,110 219,105 210,104 Z"
            fill={hair.shine}
            opacity="0.65"
          />
          <path
            d="M161,108 C169,100 176,97 181,97 M189,96 C192,95 194,95 196,96 M218,98 C224,100 230,103 235,108"
            fill="none"
            stroke={hair.brightSpec}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.58"
          />
        </g>
      )}

      {/* Subtle rim light kissing top crown edge */}
      {rimOpacity > 0.02 && (
        <path
          d={
            rimSide > 0
              ? 'M208,73 C242,76 268,98 274,136'
              : rimSide < 0
                ? 'M192,73 C158,76 132,98 126,136'
                : 'M158,76 C182,69 218,69 242,76'
          }
          fill="none"
          stroke={rimColor}
          strokeWidth={isHq ? 3 : 2.1}
          strokeLinecap="round"
          opacity={rimOpacity * 0.72}
        />
      )}
    </g>
  );
}

/** Layer 4: Expressive Top Hair / Buns / Puffs / Braid Crown / Ahoge */
export function renderHairAhoge(ctx: HairRenderCtx) {
  const { c, uid, hair, sw } = ctx;
  const topStyle = c.hairTop && c.hairTop !== 'nenhum' ? c.hairTop : c.hairAhoge;
  if (!topStyle || topStyle === 'nenhum') return null;

  const mode = c.hairColorMode || (c.hairUseGradient ? 'ombre' : 'solido');
  const secCol = c.hairSecondaryColor || c.hairTipColor || hair.tip;
  const col = mode === 'ombre' ? `url(#hairGrad_${uid})` : hair.base;
  const ink = hair.ink;
  const accent = c.outfitAccent || '#d4ad55';

  const renderTopShape = (overrideFill?: string) => {
    const f = overrideFill || col;
    return (
      <>
        {topStyle === 'curvo' && (
          <path d="M198,74 C190,46 218,34 234,54 C216,46 204,54 204,74 Z" fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.72} />
        )}
        {topStyle === 'duplo' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.7}>
            <path d="M196,74 C180,48 164,44 156,58 C170,54 184,60 192,74 Z" />
            <path d="M204,74 C214,44 234,38 246,52 C230,48 214,56 208,74 Z" />
          </g>
        )}
        {topStyle === 'coracao' && (
          <path d="M200,72 C178,42 192,26 200,40 C208,26 222,42 200,72" fill="none" stroke={f} strokeWidth={sw * 2.1} />
        )}
        {topStyle === 'raio' && (
          <path d="M198,74 L188,52 L208,48 L196,26 L216,48 L198,55 L205,74 Z" fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.65} />
        )}
        {topStyle === 'folha' && !overrideFill && (
          <g>
            <path d="M200,74 Q198,52 200,44" fill="none" stroke="#15803d" strokeWidth="2.6" />
            <path d="M200,50 C184,38 184,26 198,34 C202,38 202,46 200,50 Z" fill="#4ade80" stroke={ink} strokeWidth="1" />
            <path d="M200,48 C216,36 220,26 206,34 C200,38 199,44 200,48 Z" fill="#22c55e" stroke={ink} strokeWidth="1" />
          </g>
        )}
        {topStyle === 'espiga' && (
          <path d="M194,74 L188,42 L201,56 L214,38 L207,74 Z" fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.68} />
        )}
        {topStyle === 'antena' && (
          <path d="M200,74 C196,54 208,38 220,34" fill="none" stroke={f} strokeWidth={sw * 1.4} />
        )}
        {topStyle === 'coque_baguncado' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.85}>
            <path d="M164,74 C156,42 178,24 200,28 C222,24 244,42 236,74 C224,80 176,80 164,74 Z" />
            <path d="M162,54 C146,44 136,56 148,66 M238,54 C254,44 264,56 252,66" fill="none" stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.72} />
            {!overrideFill && (
              <path d="M174,48 C190,38 210,38 226,48" fill="none" stroke={hair.shine} strokeWidth="2.4" opacity="0.55" />
            )}
          </g>
        )}
        {topStyle === 'coques_duplos' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.85}>
            <circle cx="136" cy="78" r="28" />
            <circle cx="264" cy="78" r="28" />
            {!overrideFill && (
              <>
                <path d="M120,70 Q136,56 150,70 M250,70 Q264,56 280,70" fill="none" stroke={hair.shine} strokeWidth="2.4" opacity="0.52" />
                <path d="M126,96 Q142,88 158,96 M242,96 Q258,88 274,96" fill="none" stroke={accent} strokeWidth="4.2" />
              </>
            )}
          </g>
        )}
        {topStyle === 'meio_coque' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.8}>
            <ellipse cx="200" cy="56" rx="28" ry="20" />
            {!overrideFill && (
              <>
                <path d="M180,52 Q200,40 220,52" fill="none" stroke={hair.shine} strokeWidth="2.2" opacity="0.52" />
                <path d="M176,70 Q200,64 224,70" fill="none" stroke={accent} strokeWidth="4" />
              </>
            )}
          </g>
        )}
        {topStyle === 'afro_puff_duplo' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.88}>
            <path d="M122,52 C136,36 160,40 166,60 C176,74 166,96 146,100 C128,108 106,96 106,76 C98,62 108,46 122,52 Z" />
            <path d="M278,52 C264,36 240,40 234,60 C224,74 234,96 254,100 C272,108 294,96 294,76 C302,62 292,46 278,52 Z" />
            {!overrideFill && (
              <>
                <path d="M134,94 Q150,86 164,96 M266,94 Q250,86 236,96" fill="none" stroke={accent} strokeWidth="5" />
                <path d="M122,68 Q134,58 144,68 M256,68 Q266,58 278,68" fill="none" stroke={hair.shine} strokeWidth="2" opacity="0.38" />
              </>
            )}
          </g>
        )}
        {topStyle === 'tranca_coroa' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.72}>
            {[146, 164, 182, 200, 218, 236, 254].map((xx, i) => (
              <ellipse
                key={xx}
                cx={xx}
                cy={80 - Math.sin((i / 6) * Math.PI) * 14}
                rx="13"
                ry="8.5"
                transform={`rotate(${(i - 3) * 8} ${xx} ${80 - Math.sin((i / 6) * Math.PI) * 14})`}
              />
            ))}
          </g>
        )}
      </>
    );
  };

  return (
    <g transform={`translate(0,${c.hairOffsetY})`} strokeLinecap="round" strokeLinejoin="round">
      {renderTopShape()}
      {(mode === 'meio_a_meio' || c.hairStreak === 'bicolor') && (
        <g clipPath={`url(#rightHalf_${uid})`}>
          {renderTopShape(mode === 'meio_a_meio' ? secCol : (c.hairStreakColor || secCol))}
        </g>
      )}
    </g>
  );
}

/** Animal ears mounted cleanly on top of the head crown with crisp cel-shading & fur tufts */
export function renderAnimalEars(ctx: HairRenderCtx) {
  const { c, hair, skin, sw } = ctx;
  const isAnimal =
    c.ears === 'gato' ||
    c.ears === 'lince' ||
    c.ears === 'lobo' ||
    c.ears === 'raposa' ||
    c.ears === 'coelho';
  if (!isAnimal) return null;
  const ink = hair.ink;
  const inner = skin.innerEar;

  return (
    <g transform={`translate(0,${c.hairOffsetY})`} stroke={ink} strokeWidth={sw * 0.92} strokeLinejoin="round">
      {c.ears === 'gato' && (
        <>
          <path d="M132,122 C122,84 128,54 140,46 C158,56 172,78 176,102 Z" fill={hair.base} />
          <path d="M138,110 C133,86 136,66 143,60 C155,68 164,84 167,100 Z" fill={inner} stroke="none" opacity="0.88" />
          <path d="M136,102 L146,96 L140,110" fill={hair.brightSpec} stroke="none" opacity="0.65" />
          <path d="M268,122 C278,84 272,54 260,46 C242,56 228,78 224,102 Z" fill={hair.base} />
          <path d="M262,110 C267,86 264,66 257,60 C245,68 236,84 233,100 Z" fill={inner} stroke="none" opacity="0.88" />
          <path d="M264,102 L254,96 L260,110" fill={hair.brightSpec} stroke="none" opacity="0.65" />
        </>
      )}
      {c.ears === 'lince' && (
        <>
          {/* Lynx ears with elongated silhouette & dark feathered ear-tip tufts */}
          <path d="M130,124 C118,84 122,48 136,36 C158,48 174,76 178,104 Z" fill={hair.base} />
          <path d="M136,36 L124,16 L142,32 L134,12 L148,38 Z" fill={hair.deep} />
          <path d="M136,112 C128,86 130,62 139,52 C154,64 164,84 168,102 Z" fill={inner} stroke="none" opacity="0.86" />
          <path d="M134,104 L148,94 L142,108 L154,104" fill="#f8fafc" stroke="none" opacity="0.78" />
          <path d="M270,124 C282,84 278,48 264,36 C242,48 226,76 222,104 Z" fill={hair.base} />
          <path d="M264,36 L276,16 L258,32 L266,12 L252,38 Z" fill={hair.deep} />
          <path d="M264,112 C272,86 270,62 261,52 C246,64 236,84 232,102 Z" fill={inner} stroke="none" opacity="0.86" />
          <path d="M266,104 L252,94 L258,108 L246,104" fill="#f8fafc" stroke="none" opacity="0.78" />
        </>
      )}
      {c.ears === 'lobo' && (
        <>
          <path d="M126,128 C110,88 112,44 126,34 C150,48 168,74 176,104 Z" fill={hair.base} />
          <path d="M132,114 C122,88 122,60 130,50 C146,62 158,82 164,104 Z" fill={hair.deep} stroke="none" opacity="0.7" />
          <path d="M130,104 L146,96 L138,110 L152,106" fill={hair.brightSpec} stroke="none" opacity="0.75" />
          <path d="M274,128 C290,88 288,44 274,34 C250,48 232,74 224,104 Z" fill={hair.base} />
          <path d="M268,114 C278,88 278,60 270,50 C254,62 242,82 236,104 Z" fill={hair.deep} stroke="none" opacity="0.7" />
          <path d="M270,104 L254,96 L262,110 L248,106" fill={hair.brightSpec} stroke="none" opacity="0.75" />
        </>
      )}
      {c.ears === 'raposa' && (
        <>
          <path d="M124,128 C102,86 106,36 122,26 C152,44 170,72 178,102 Z" fill={hair.base} />
          <path d="M122,26 C115,38 114,52 118,62 C126,56 132,48 136,40 Z" fill="#f8fafc" stroke="none" opacity="0.9" />
          <path d="M132,114 C120,86 122,56 130,48 C148,62 160,82 166,102 Z" fill={inner} stroke="none" opacity="0.88" />
          <path d="M130,106 L150,94 L142,110 L158,104" fill="#f8fafc" stroke="none" opacity="0.85" />
          <path d="M276,128 C298,86 294,36 278,26 C248,44 230,72 222,102 Z" fill={hair.base} />
          <path d="M278,26 C285,38 286,52 282,62 C274,56 268,48 264,40 Z" fill="#f8fafc" stroke="none" opacity="0.9" />
          <path d="M268,114 C280,86 278,56 270,48 C252,62 240,82 234,102 Z" fill={inner} stroke="none" opacity="0.88" />
          <path d="M270,106 L250,94 L258,110 L242,104" fill="#f8fafc" stroke="none" opacity="0.85" />
        </>
      )}
      {c.ears === 'coelho' && (
        <>
          <path d="M150,94 C132,54 132,10 150,8 C168,10 176,52 174,90 Z" fill={hair.base} />
          <path d="M153,84 C142,54 142,24 152,22 C162,24 167,52 166,82 Z" fill={inner} stroke="none" opacity="0.85" />
          <path d="M250,94 C268,54 268,10 250,8 C232,10 224,52 226,90 Z" fill={hair.base} />
          <path d="M247,84 C258,54 258,24 248,22 C238,24 233,52 234,82 Z" fill={inner} stroke="none" opacity="0.85" />
        </>
      )}
    </g>
  );
}
