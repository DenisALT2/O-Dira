import type { CharacterAvatarConfig } from '../../../../../../core/types/vault';
import type { deriveHairRamp, deriveSkinRamp } from '../../../../../../shared/utils/avatarColors';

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
  shadowScale: number;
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
      case 'raspado_redondo':
        return (
          <g>
            <path d="M132,166 C130,104 160,76 200,76 C240,76 270,104 268,166 L256,216 C238,224 162,224 144,216 Z" fill={hair.root} />
            <path d="M148,202 Q200,214 252,202" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.3} opacity="0.48" strokeLinecap="round" />
          </g>
        );
      case 'curto':
        return (
          <g>
            <path d="M122,174 C118,100 156,70 200,70 C244,70 282,100 278,174 C276,208 266,232 250,242 L236,234 L224,244 L176,244 L164,234 L150,242 C134,232 124,208 122,174 Z" />
            <path d="M136,226 C140,238 148,244 158,244 M264,226 C260,238 252,244 242,244" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.52" strokeLinecap="round" />
          </g>
        );
      case 'pixie_baguncado':
        return (
          <g>
            <path d="M122,170 C114,122 138,70 200,68 C262,70 286,122 278,170 L294,190 L272,204 L282,226 L254,224 L244,246 L216,232 L200,248 L184,232 L156,246 L146,224 L118,226 L128,204 L106,190 Z" />
            <path d="M132,188 L118,208 M268,188 L282,208 M160,218 L152,238 M240,218 L248,238" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.52" strokeLinecap="round" />
          </g>
        );
      case 'pixie_espetado':
        return (
          <g>
            <path d="M126,166 L98,144 L126,128 L108,94 L148,96 L168,52 L200,72 L232,52 L252,96 L292,94 L274,128 L302,144 L274,166 L262,222 L238,214 L224,236 L200,218 L176,236 L162,214 L138,222 Z" />
            <path d="M168,62 L180,96 M232,62 L220,96" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.48" strokeLinecap="round" />
          </g>
        );
      case 'undercut':
        return (
          <g>
            <path d="M130,178 C128,108 160,78 200,78 C240,78 272,108 270,178 L256,222 L144,222 Z" fill={hair.root} />
            <path d="M124,152 C120,94 156,70 200,70 C244,70 280,94 276,152 C262,142 244,138 200,138 C156,138 138,142 124,152 Z" fill={backFill} />
          </g>
        );
      case 'bob':
        return (
          <g>
            <path d="M116,174 C114,94 154,68 200,68 C246,68 286,94 284,174 C290,234 274,276 240,284 C216,288 184,288 160,284 C126,276 110,234 116,174 Z" />
            <path d="M128,220 C126,254 138,274 158,280 M272,220 C274,254 262,274 242,280" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.56" strokeLinecap="round" />
          </g>
        );
      case 'chanel_arredondado':
        return (
          <g>
            <path d="M114,172 C110,92 152,66 200,66 C248,66 290,92 286,172 C292,226 276,266 244,274 C218,280 182,280 156,274 C124,266 108,226 114,172 Z" />
            <path d="M132,232 C142,258 160,268 184,272 M268,232 C258,258 240,268 216,272" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.52" strokeLinecap="round" />
          </g>
        );
      case 'chanel_pontas':
        return (
          <g>
            <path d="M120,170 C116,92 154,68 200,68 C246,68 284,92 280,170 C284,218 298,252 322,262 C302,278 276,278 256,264 L244,276 L156,276 L144,264 C124,278 98,278 78,262 C102,252 116,218 120,170 Z" />
            <path d="M126,210 C122,238 110,256 96,262 M274,210 C278,238 290,256 304,262" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.35} opacity="0.52" strokeLinecap="round" />
          </g>
        );
      case 'shag_curto':
        return (
          <g>
            <path d="M116,170 C110,94 152,66 200,66 C248,66 290,94 284,170 L306,208 L286,222 L302,256 L270,254 L262,284 L232,266 L200,286 L168,266 L138,284 L130,254 L98,256 L114,222 L94,208 Z" />
            <path d="M122,196 L108,214 M278,196 L292,214 M134,244 L118,254 M266,244 L282,254" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.5" strokeLinecap="round" />
          </g>
        );
      case 'ondulado_curto':
        return (
          <g>
            <path d="M124,154 C120,90 156,66 200,66 C244,66 280,90 276,154 C300,178 320,214 312,246 C306,256 296,262 288,262 L296,272 C280,280 264,278 254,268 L250,282 C236,284 224,280 214,270 L200,278 L186,270 C176,280 164,284 150,282 L146,268 C136,278 120,280 104,272 L112,262 C104,262 94,256 88,246 C80,214 100,178 124,154 Z" />
            <path d="M124,178 C108,208 110,238 124,260 M276,178 C292,208 290,238 276,260" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.54" strokeLinecap="round" />
            <path d="M140,234 C136,252 142,264 152,268 M260,234 C264,252 258,264 248,268" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.1} opacity="0.42" strokeLinecap="round" />
          </g>
        );
      case 'ondulado_medio':
        return (
          <g>
            <path d="M114,170 C110,90 150,66 200,66 C250,66 290,90 286,170 C306,216 288,252 302,292 C310,318 294,344 268,354 L244,338 L222,356 L178,356 L156,338 L132,354 C106,344 90,318 98,292 C112,252 94,216 114,170 Z" />
            <path d="M122,206 C108,242 126,276 110,316 M278,206 C292,242 274,276 290,316" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.5" strokeLinecap="round" />
            <path d="M118,246 C116,266 124,284 116,304 M282,246 C284,266 276,284 284,304" fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.6} opacity="0.28" strokeLinecap="round" />
          </g>
        );
      case 'medio':
        return (
          <g>
            <path d="M112,172 C110,92 150,68 200,68 C250,68 290,92 288,172 C300,242 296,308 268,338 L250,326 L238,346 L162,346 L150,326 L132,338 C104,308 100,242 112,172 Z" />
            <path d="M124,210 C118,266 120,304 136,330 M276,210 C282,266 280,304 264,330" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.35} opacity="0.54" strokeLinecap="round" />
          </g>
        );
      case 'repicado_medio':
        return (
          <g>
            <path d="M114,170 C110,92 152,68 200,68 C248,68 290,92 286,170 L300,256 L282,266 L290,326 L262,316 L248,354 L224,338 L200,362 L176,338 L152,354 L138,316 L110,326 L118,266 L100,256 Z" />
            <path d="M126,226 L116,308 M274,226 L284,308 M150,270 L144,334 M250,270 L256,334" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.15} opacity="0.5" strokeLinecap="round" />
          </g>
        );
      case 'mullet':
        return (
          <g>
            <path d="M120,168 C116,94 156,68 200,68 C244,68 284,94 280,168 C276,202 288,234 298,266 L278,274 L294,330 L264,316 L252,360 L226,340 L200,368 L174,340 L148,360 L136,316 L106,330 L122,274 L102,266 C112,234 124,202 120,168 Z" />
            <path d="M132,262 L120,318 M268,262 L280,318 M158,288 L152,344 M242,288 L248,344" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.55" strokeLinecap="round" />
          </g>
        );
      case 'wolfcut':
        return (
          <g>
            <path d="M112,166 C108,90 152,66 200,66 C248,66 292,90 288,166 L312,236 L286,246 L306,306 L274,298 L286,348 L248,330 L236,364 L164,364 L152,330 L114,348 L126,298 L94,306 L114,246 L88,236 Z" />
            <path d="M116,196 L102,234 M284,196 L298,234 M126,260 L110,298 M274,260 L290,298" fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.15} opacity="0.34" strokeLinecap="round" />
          </g>
        );
      case 'longo_liso':
        return (
          <g>
            <path d="M114,168 C112,88 150,66 200,66 C250,66 288,88 286,168 C298,248 310,336 306,418 L94,418 C90,336 102,248 114,168 Z" />
            <path d="M126,188 C118,268 114,346 112,414 M144,218 C138,288 134,354 132,414 M274,188 C282,268 286,346 288,414 M256,218 C262,288 266,354 268,414" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.15} opacity="0.48" strokeLinecap="round" />
          </g>
        );
      case 'longo_camadas':
        return (
          <g>
            <path d="M110,168 C106,86 150,64 200,64 C250,64 294,86 290,168 C304,226 308,276 296,310 L310,324 C306,360 298,394 286,418 L114,418 C102,394 94,360 90,324 L104,310 C92,276 96,226 110,168 Z" />
            <path d="M108,248 C100,282 104,312 118,336 M292,248 C300,282 296,312 282,336 M124,292 C116,336 120,378 134,414 M276,292 C284,336 280,378 266,414" fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.25} opacity="0.34" strokeLinecap="round" />
          </g>
        );
      case 'longo_v':
        return (
          <g>
            <path d="M114,168 C112,88 150,66 200,66 C250,66 288,88 286,168 C294,242 290,326 272,382 L200,432 L128,382 C110,326 106,242 114,168 Z" />
            <path d="M132,248 C134,308 148,364 176,406 M268,248 C266,308 252,364 224,406" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.48" strokeLinecap="round" />
          </g>
        );
      case 'longo_ondulado':
        return (
          <g>
            <path d="M108,170 C104,88 148,64 200,64 C252,64 296,88 292,170 C310,218 286,256 306,304 C320,338 314,380 298,418 L102,418 C86,380 80,338 94,304 C114,256 90,218 108,170 Z" />
            <path d="M120,196 C104,236 124,274 106,320 C96,350 102,384 114,416 M280,196 C296,236 276,274 294,320 C304,350 298,384 286,416" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.4} opacity="0.48" strokeLinecap="round" />
            <path d="M112,226 C108,248 118,268 110,294 M288,226 C292,248 282,268 290,294" fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.8} opacity="0.28" strokeLinecap="round" />
          </g>
        );
      case 'cachos':
        return (
          <g>
            <path d="M106,166 C88,122 126,62 200,62 C274,62 312,122 294,166 C322,196 314,240 292,260 C318,290 306,336 276,354 C284,380 268,402 246,406 L154,406 C132,402 116,380 124,354 C94,336 82,290 108,260 C86,240 78,196 106,166 Z" />
            <g fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.6} opacity="0.5" strokeLinecap="round">
              <path d="M108,202 C96,216 106,238 124,234" />
              <path d="M112,282 C98,298 108,324 130,318" />
              <path d="M292,202 C304,216 294,238 276,234" />
              <path d="M288,282 C302,298 292,324 270,318" />
            </g>
          </g>
        );
      case 'cacheado_ombro':
        return (
          <g>
            <path d="M108,166 C92,120 128,64 200,64 C272,64 308,120 292,166 C318,194 316,236 296,262 C308,290 294,324 266,336 L134,336 C106,324 92,290 104,262 C84,236 82,194 108,166 Z" />
            <g fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.5} opacity="0.48" strokeLinecap="round">
              <path d="M108,198 C94,218 108,242 128,236 M292,198 C306,218 292,242 272,236" />
              <path d="M116,278 C108,298 124,316 142,312 M284,278 C292,298 276,316 258,312" />
            </g>
          </g>
        );
      case 'cachos_cascata':
        return (
          <g>
            <path d="M106,168 C90,118 128,60 200,60 C272,60 310,118 294,168 C324,198 318,244 294,270 C324,304 318,354 292,382 C312,406 296,428 268,428 L132,428 C104,428 88,406 108,382 C82,354 76,304 106,270 C82,244 76,198 106,168 Z" />
            <g fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.55} opacity="0.5" strokeLinecap="round">
              <path d="M104,214 C92,232 104,254 124,248 M296,214 C308,232 296,254 276,248" />
              <path d="M98,314 C86,336 102,360 124,352 M302,314 C314,336 298,360 276,352" />
            </g>
            <g fill="none" stroke={hair.strandLight} strokeWidth={swStrand * 1.4} opacity="0.28" strokeLinecap="round">
              <path d="M114,274 Q124,264 134,276 M266,276 Q276,264 286,274" />
            </g>
          </g>
        );
      case 'afro_definido':
        return (
          <g>
            <path d="M200,44 C228,40 254,50 268,68 C294,76 312,102 310,134 C324,158 320,192 302,216 C302,242 282,262 256,266 L144,266 C118,262 98,242 98,216 C80,192 76,158 90,134 C88,102 106,76 132,68 C146,50 172,40 200,44 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="2.3" opacity="0.28" strokeLinecap="round">
              <path d="M124,102 C130,86 146,84 152,98 M176,68 C186,54 206,54 214,68 M242,84 C254,74 270,82 272,98" />
              <path d="M100,158 C102,142 118,140 124,154 M276,154 C282,140 298,142 300,158" />
              <path d="M108,212 C114,198 128,198 134,212 M266,212 C272,198 286,198 292,212" />
            </g>
          </g>
        );
      case 'taper_fade':
        return (
          <g>
            {/* Clean sculpted taper fade with tight coiled crown & soft tapered nape */}
            <path d="M132,162 C130,104 160,78 200,78 C240,78 270,104 268,162 L260,204 C244,218 156,218 140,204 Z" fill={hair.deep} opacity="0.58" stroke="none" />
            <path d="M128,144 C126,96 158,72 200,72 C242,72 274,96 272,144 C266,154 256,158 248,160 L152,160 C144,158 134,154 128,144 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="1.6" opacity="0.28" strokeLinecap="round">
              <path d="M156,92 Q166,84 176,92 M192,84 Q202,76 212,84 M224,92 Q234,84 244,92" />
            </g>
          </g>
        );
      case 'waves_360':
        return (
          <g>
            {/* Crisp close-cropped 360 waves with glossy concentric ripples */}
            <path d="M132,164 C130,102 158,80 200,80 C242,80 270,102 268,164 L256,216 L144,216 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="1.8" opacity="0.34" strokeLinecap="round">
              <path d="M154,96 Q200,84 246,96" />
              <path d="M142,110 Q200,96 258,110" />
              <path d="M136,126 Q200,112 264,126" />
              <path d="M134,142 Q200,128 266,142" />
            </g>
          </g>
        );
      case 'high_top_fade':
        return (
          <g>
            {/* Iconic sculpted flat-top high-top fade */}
            <path d="M134,168 L138,114 L262,114 L266,168 L254,214 L146,214 Z" fill={hair.deep} opacity="0.52" stroke="none" />
            <path d="M128,136 C126,104 130,62 138,48 C158,42 242,42 262,48 C270,62 274,104 272,136 C264,144 250,148 200,148 C150,148 136,144 128,136 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="2" opacity="0.26" strokeLinecap="round">
              <path d="M148,60 Q162,54 176,60 M188,58 Q202,52 216,58 M226,60 Q240,54 252,60" />
              <path d="M144,82 Q158,76 172,82 M224,82 Q238,76 252,82" />
            </g>
          </g>
        );
      case 'sponge_twists':
        return (
          <g>
            {/* Nudred / sponge coil peaks with clean faded sides */}
            <path d="M134,166 C132,112 160,84 200,84 C240,84 268,112 266,166 L254,214 L146,214 Z" fill={hair.deep} opacity="0.52" stroke="none" />
            <path d="M128,144 C118,128 122,106 134,98 C132,80 148,64 166,68 C174,52 194,48 204,58 C216,48 236,54 240,70 C258,66 272,82 268,100 C280,108 282,130 272,144 C264,156 136,156 128,144 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="1.9" opacity="0.3" strokeLinecap="round">
              <path d="M146,90 C150,82 158,82 160,90 M180,74 C184,66 194,66 196,74 M214,74 C218,66 226,66 228,74 M242,92 C246,84 254,84 256,92" />
            </g>
          </g>
        );
      case 'afro_curto':
        return (
          <g>
            {/* Tight sculpted Teeny Weeny Afro (TWA) */}
            <path d="M200,56 C220,54 238,60 250,72 C268,78 282,96 282,118 C292,136 288,162 276,178 C276,198 264,216 248,224 L152,224 C136,216 124,198 124,178 C112,162 108,136 118,118 C118,96 132,78 150,72 C162,60 180,54 200,56 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="2" opacity="0.26" strokeLinecap="round">
              <path d="M142,104 Q152,94 164,100 M188,74 Q200,66 214,74 M236,100 Q248,94 258,104 M124,148 Q130,136 140,142 M260,142 Q270,136 276,148" />
            </g>
          </g>
        );
      case 'afro':
        return (
          <g>
            <path d="M200,40 C228,36 254,48 272,64 C300,74 318,100 320,132 C336,158 332,194 314,218 C318,248 296,274 264,280 L136,280 C104,274 82,248 86,218 C68,194 64,158 80,132 C82,100 100,74 128,64 C146,48 172,36 200,40 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="2.3" opacity="0.24" strokeLinecap="round">
              <path d="M120,106 Q132,90 148,98" />
              <path d="M168,70 Q188,56 208,68" />
              <path d="M236,76 Q256,66 268,84" />
              <path d="M98,162 Q104,142 120,148" />
              <path d="M282,148 Q298,142 304,162" />
              <path d="M104,220 Q114,206 128,216" />
              <path d="M274,216 Q288,206 298,220" />
            </g>
          </g>
        );
      case 'afro_grande':
        return (
          <g>
            {/* Majestic voluminous Black Power Crown */}
            <path d="M200,22 C234,16 268,30 288,52 C322,60 346,92 346,128 C364,158 358,202 336,228 C342,262 320,296 286,304 L114,304 C80,296 58,262 64,228 C42,202 36,158 54,128 C54,92 78,60 112,52 C132,30 166,16 200,22 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="2.5" opacity="0.25" strokeLinecap="round">
              <path d="M108,92 Q124,72 144,82 M170,50 Q196,34 222,48 M250,76 Q272,64 288,84" />
              <path d="M74,156 Q84,132 104,140 M296,140 Q316,132 326,156" />
              <path d="M84,228 Q98,210 116,220 M284,220 Q302,210 316,228" />
              <path d="M108,274 Q124,262 140,274 M260,274 Q276,262 292,274" />
            </g>
          </g>
        );
      case 'nago_trancas':
        return (
          <g>
            {/* Cornrows / Tranças Nagô flowing cleanly back and curving down the nape */}
            <path d="M126,166 C124,96 156,72 200,72 C244,72 276,96 274,166 L262,250 L138,250 Z" />
            {[-54, -36, -18, 0, 18, 36, 54].map((dx, i) => {
              const x = 200 + dx;
              return (
                <g key={dx}>
                  <path
                    d={`M${x - 6},84 C${x - 9},140 ${x - 8},200 ${x - 5},264 C${x},270 ${x + 5},270 ${x + 6},264 C${x + 8},200 ${x + 9},140 ${x + 6},84 Z`}
                    fill={i % 2 === 0 ? backFill : hair.root}
                  />
                  {[120, 148, 176, 204, 232].map((yy) => (
                    <path
                      key={yy}
                      d={`M${x - 4},${yy} L${x},${yy + 6} L${x + 4},${yy}`}
                      fill="none"
                      stroke={hair.deep}
                      strokeWidth="1.15"
                      opacity="0.65"
                    />
                  ))}
                </g>
              );
            })}
          </g>
        );
      case 'bantu_knots':
        return (
          <g>
            {/* Sculpted coiled Bantu Knots arranged symmetrically around the crown */}
            <path d="M128,166 C126,98 158,76 200,76 C242,76 274,98 272,166 L256,232 L144,232 Z" fill={hair.root} />
            {[
              { x: 200, y: 58, r: 22 },
              { x: 146, y: 74, r: 21 },
              { x: 254, y: 74, r: 21 },
              { x: 112, y: 122, r: 20 },
              { x: 288, y: 122, r: 20 },
              { x: 114, y: 180, r: 19 },
              { x: 286, y: 180, r: 19 },
            ].map((k, idx) => (
              <g key={idx}>
                <circle cx={k.x} cy={k.y} r={k.r} fill={backFill} />
                <path
                  d={`M${k.x - k.r * 0.55},${k.y + 2} C${k.x - k.r * 0.45},${k.y - k.r * 0.6} ${k.x + k.r * 0.55},${k.y - k.r * 0.55} ${k.x + k.r * 0.45},${k.y + 4} C${k.x + k.r * 0.25},${k.y + k.r * 0.5} ${k.x - k.r * 0.2},${k.y + k.r * 0.3} ${k.x},${k.y}`}
                  fill="none"
                  stroke={hair.deep}
                  strokeWidth="1.6"
                  opacity="0.6"
                  strokeLinecap="round"
                />
                <path
                  d={`M${k.x - k.r * 0.35},${k.y - k.r * 0.38} Q${k.x},${k.y - k.r * 0.62} ${k.x + k.r * 0.35},${k.y - k.r * 0.35}`}
                  fill="none"
                  stroke={hair.strandLight}
                  strokeWidth="1.6"
                  opacity="0.34"
                  strokeLinecap="round"
                />
              </g>
            ))}
          </g>
        );
      case 'box_braids_curtas':
        return (
          <g>
            {/* Chin/shoulder-length Box Braids */}
            <path d="M122,162 C120,94 156,70 200,70 C244,70 280,94 278,162 Z" />
            {[-82, -68, -54, -40, 40, 54, 68, 82].map((dx, i) => {
              const x = 200 + dx;
              const bot = 282 + (i % 2) * 14;
              return (
                <g key={i}>
                  <path d={`M${x - 6},150 L${x - 6},${bot} Q${x},${bot + 8} ${x + 6},${bot} L${x + 6},150 Z`} fill={i % 2 === 0 ? backFill : hair.root} />
                  {Array.from({ length: 6 }, (_, k) => (
                    <path
                      key={k}
                      d={`M${x - 5},${164 + k * 19} L${x + 5},${172 + k * 19} M${x + 5},${164 + k * 19} L${x - 5},${172 + k * 19}`}
                      stroke={hair.deep}
                      strokeWidth="1"
                      opacity="0.62"
                    />
                  ))}
                  {(i === 0 || i === 7) && (
                    <rect x={x - 6} y={bot - 18} width="12" height="5.5" rx="2" fill="#d4ad55" stroke={ink} strokeWidth="0.7" />
                  )}
                </g>
              );
            })}
          </g>
        );
      case 'fulani_braids':
        return (
          <g>
            {/* Fulani braids with gold cuffs & ivory/amber beads */}
            <path d="M122,162 C120,94 156,70 200,70 C244,70 280,94 278,162 Z" />
            {[-86, -72, -58, -44, 44, 58, 72, 86].map((dx, i) => {
              const x = 200 + dx;
              const bot = 338 + (i % 3) * 16;
              return (
                <g key={i}>
                  <path d={`M${x - 5.5},150 L${x - 5.5},${bot} Q${x},${bot + 6} ${x + 5.5},${bot} L${x + 5.5},150 Z`} fill={i % 2 === 0 ? backFill : hair.root} />
                  {Array.from({ length: 9 }, (_, k) => (
                    <path
                      key={k}
                      d={`M${x - 4.5},${162 + k * 19} L${x + 4.5},${170 + k * 19} M${x + 4.5},${162 + k * 19} L${x - 4.5},${170 + k * 19}`}
                      stroke={hair.deep}
                      strokeWidth="1"
                      opacity="0.62"
                    />
                  ))}
                  {/* Beads near ends */}
                  <ellipse cx={x} cy={bot - 22} rx="6.5" ry="5" fill="#d4ad55" stroke={ink} strokeWidth="0.85" />
                  <ellipse cx={x} cy={bot - 11} rx="6" ry="4.8" fill="#f8fafc" stroke={ink} strokeWidth="0.85" />
                </g>
              );
            })}
          </g>
        );
      case 'twists_senegaleses':
        return (
          <g>
            {/* Lush medium-length Senegalese / Passion twists */}
            <path d="M118,164 C116,92 154,68 200,68 C246,68 284,92 282,164 Z" />
            {[-84, -68, -52, -36, 36, 52, 68, 84].map((dx, i) => {
              const x = 200 + dx;
              const bot = 342 + (i % 2) * 20;
              return (
                <g key={i}>
                  <path
                    d={`M${x - 7},148 C${x - 10},208 ${x - 6},282 ${x - 5},${bot} Q${x},${bot + 9} ${x + 5},${bot} C${x + 6},282 ${x + 10},208 ${x + 7},148 Z`}
                    fill={i % 2 === 0 ? backFill : hair.root}
                  />
                  {Array.from({ length: 9 }, (_, k) => (
                    <path
                      key={k}
                      d={`M${x - 6},${168 + k * 19} Q${x},${177 + k * 19} ${x + 6},${166 + k * 19}`}
                      fill="none"
                      stroke={hair.deep}
                      strokeWidth="1.35"
                      opacity="0.62"
                    />
                  ))}
                </g>
              );
            })}
          </g>
        );
      case 'dreads_curtos':
        return (
          <g>
            {/* Short vibrant locs framing crown and ears */}
            <path d="M122,164 C120,94 156,70 200,70 C244,70 280,94 278,164 Z" />
            {[-82, -66, -50, -34, 34, 50, 66, 82].map((dx, i) => {
              const x = 200 + dx;
              const bot = 248 + (i % 3) * 16;
              const flare = dx < 0 ? -10 : 10;
              return (
                <g key={i}>
                  <path
                    d={`M${x - 7},138 C${x - 9 + flare},182 ${x - 7 + flare * 0.6},218 ${x - 5 + flare * 0.4},${bot} Q${x + flare * 0.4},${bot + 9} ${x + 6 + flare * 0.4},${bot} C${x + 8 + flare * 0.6},218 ${x + 9 + flare},182 ${x + 7},138 Z`}
                    fill={i % 2 === 0 ? backFill : hair.root}
                  />
                  <line x1={x - 4 + flare * 0.4} y1={194} x2={x + 5 + flare * 0.4} y2={198} stroke={hair.deep} strokeWidth="1.2" opacity="0.58" />
                </g>
              );
            })}
          </g>
        );
      case 'freeform_locs':
        return (
          <g>
            {/* Organic sculptural freeform locs radiating with natural volume */}
            <path d="M118,168 C114,96 154,66 200,66 C246,66 286,96 282,168 Z" />
            {[
              { sx: 132, sy: 92, ex: 74, ey: 144 },
              { sx: 146, sy: 76, ex: 92, ey: 56 },
              { sx: 176, sy: 68, ex: 158, ey: 24 },
              { sx: 202, sy: 66, ex: 204, ey: 20 },
              { sx: 226, sy: 68, ex: 246, ey: 26 },
              { sx: 254, sy: 76, ex: 308, ey: 56 },
              { sx: 268, sy: 92, ex: 326, ey: 144 },
              { sx: 120, sy: 144, ex: 72, ey: 228 },
              { sx: 280, sy: 144, ex: 328, ey: 228 },
              { sx: 126, sy: 186, ex: 94, ey: 292 },
              { sx: 274, sy: 186, ex: 306, ey: 292 },
            ].map((l, idx) => (
              <path
                key={idx}
                d={`M${l.sx},${l.sy} Q${(l.sx + l.ex) * 0.5 + (idx % 2 ? 10 : -10)},${(l.sy + l.ey) * 0.5} ${l.ex},${l.ey}`}
                fill="none"
                stroke={idx % 2 === 0 ? backFill : hair.root}
                strokeWidth="16"
                strokeLinecap="round"
              />
            ))}
            {[
              { sx: 132, sy: 92, ex: 74, ey: 144 },
              { sx: 146, sy: 76, ex: 92, ey: 56 },
              { sx: 176, sy: 68, ex: 158, ey: 24 },
              { sx: 202, sy: 66, ex: 204, ey: 20 },
              { sx: 226, sy: 68, ex: 246, ey: 26 },
              { sx: 254, sy: 76, ex: 308, ey: 56 },
              { sx: 268, sy: 92, ex: 326, ey: 144 },
              { sx: 120, sy: 144, ex: 72, ey: 228 },
              { sx: 280, sy: 144, ex: 328, ey: 228 },
              { sx: 126, sy: 186, ex: 94, ey: 292 },
              { sx: 274, sy: 186, ex: 306, ey: 292 },
            ].map((l, idx) => (
              <path
                key={`o_${idx}`}
                d={`M${l.sx},${l.sy} Q${(l.sx + l.ex) * 0.5 + (idx % 2 ? 10 : -10)},${(l.sy + l.ey) * 0.5} ${l.ex},${l.ey}`}
                fill="none"
                stroke={hair.deep}
                strokeWidth="1.6"
                strokeDasharray="4 7"
                opacity="0.58"
                strokeLinecap="round"
              />
            ))}
          </g>
        );
      case 'dreads':
        return (
          <g>
            <path d="M120,164 C118,92 156,68 200,68 C244,68 282,92 280,164 Z" />
            {[-88, -72, -56, -40, 40, 56, 72, 88].map((dx, i) => {
              const x = 200 + dx;
              const bot = 338 + (i % 3) * 24;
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
      case 'dreads_longos':
        return (
          <g>
            <path d="M118,164 C116,92 154,68 200,68 C246,68 284,92 282,164 Z" />
            {[-92, -76, -60, -44, 44, 60, 76, 92].map((dx, i) => {
              const x = 200 + dx;
              const curve = dx < 0 ? -10 : 10;
              return (
                <g key={i}>
                  <path
                    d={`M${x - 8},148 C${x - 10 + curve},240 ${x - 8},330 ${x - 6},416 L${x + 6},416 C${x + 8},330 ${x + 10 + curve},240 ${x + 8},148 Z`}
                    fill={i % 2 === 0 ? backFill : hair.root}
                  />
                  {[190, 232, 274, 316, 358, 396].map((yy) => (
                    <line key={yy} x1={x - 6} y1={yy} x2={x + 6} y2={yy + 4} stroke={hair.deep} strokeWidth="1.25" opacity="0.55" />
                  ))}
                  {(i === 0 || i === 5) && (
                    <rect x={x - 7} y={326} width="14" height="6.5" rx="2" fill="#d4ad55" stroke={ink} strokeWidth="0.85" />
                  )}
                </g>
              );
            })}
          </g>
        );
      case 'cacheado_curto':
        return (
          <g>
            {/* Bouncy short curls hugging ears and nape */}
            <path d="M116,166 C100,124 130,68 200,68 C270,68 300,124 284,166 C302,190 294,226 272,240 C268,260 250,270 232,268 L168,268 C150,270 132,260 128,240 C106,226 98,190 116,166 Z" />
            <g fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.5} opacity="0.48" strokeLinecap="round">
              <path d="M116,190 C106,204 114,222 130,220 M284,190 C294,204 286,222 270,220" />
              <path d="M136,118 C126,130 132,146 146,144 M264,118 C274,130 268,146 254,144" />
            </g>
          </g>
        );
      case 'cacheado_volumoso':
        return (
          <g>
            {/* Big dramatic 3C/4A voluminous cascading curls */}
            <path d="M98,166 C76,116 116,52 200,52 C284,52 324,116 302,166 C336,196 332,246 308,274 C336,308 326,368 296,408 L104,408 C74,368 64,308 92,274 C68,246 64,196 98,166 Z" />
            <g fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.6} opacity="0.48" strokeLinecap="round">
              <path d="M96,196 C82,216 94,244 118,238 M304,196 C318,216 306,244 282,238" />
              <path d="M92,296 C78,318 90,348 116,342 M308,296 C322,318 310,348 284,342" />
            </g>
            <g fill="none" stroke={hair.strandLight} strokeWidth="2.1" opacity="0.26" strokeLinecap="round">
              <path d="M108,118 Q122,102 138,112 M262,112 Q278,102 292,118" />
            </g>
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
      case 'trancas_duplas_longas':
        return (
          <g>
            <path d="M122,166 C120,94 156,70 200,70 C244,70 280,94 278,166 L262,248 L138,248 Z" />
            {[-76, 76].map((dx, side) => {
              const x = 200 + dx;
              return (
                <g key={dx}>
                  {[196, 224, 252, 280, 308, 336, 364].map((yy, k) => (
                    <g key={yy}>
                      <ellipse cx={x + (side === 0 ? -4 : 4) + (k % 2 === 0 ? -2 : 2)} cy={yy} rx="12" ry="15" fill={k % 2 === 0 ? backFill : hair.root} />
                      <path d={`M${x - 9},${yy - 4} Q${x},${yy + 6} ${x + 9},${yy - 4}`} fill="none" stroke={hair.deep} strokeWidth="1.2" opacity="0.55" />
                    </g>
                  ))}
                  <rect x={x - 9} y="376" width="18" height="6" rx="2.5" fill={c.outfitAccent || '#d4ad55'} stroke={ink} strokeWidth={sw * 0.6} />
                  <path d={`M${x - 7},382 L${x + 7},382 L${x},416 Z`} />
                </g>
              );
            })}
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
  const { c, skin, shadowScale } = ctx;
  if (
    c.hairFront === 'nenhum' ||
    c.hairFront === 'penteado_tras' ||
    c.hairFront === 'entradas_marcadas' ||
    c.hairFront === 'topete_baguncado' ||
    c.hairFront === 'buzz' ||
    c.hairFront === 'baby_hair' ||
    c.hairFront === 'afro_linha' ||
    c.hairFront === 'nago_frontal'
  ) {
    return null;
  }
  const op = Math.min(0.82, 0.24 * shadowScale);
  if (op <= 0.01) return null;
  return (
    <g transform={`translate(0,${c.hairOffsetY + 5})`} fill={skin.deepAO} opacity={op}>
      {c.hairFront === 'reta' || c.hairFront === 'hime' || c.hairFront === 'franja_rala' ? (
        <path d="M126,76 L274,76 L268,162 C236,166 164,166 132,162 Z" />
      ) : c.hairFront === 'emo' || c.hairFront === 'franja_lateral_suave' ? (
        <path d="M126,76 L274,76 L268,144 C220,164 178,194 140,214 C132,188 128,152 126,76 Z" />
      ) : c.hairFront === 'cortina' || c.hairFront === 'cortina_curta' || c.hairFront === 'cachos_cortina' || c.hairFront === 'repartida' || c.hairFront === 'franja_ondulada_longa' || c.hairFront === 'dupla_ponta' ? (
        <>
          <path d="M126,76 L200,76 L200,116 C182,134 162,158 134,174 L126,174 Z" />
          <path d="M274,76 L200,76 L200,116 C218,134 238,158 266,174 L274,174 Z" />
        </>
      ) : (
        <path d="M126,76 L274,76 L266,158 C244,162 226,152 212,146 C200,160 188,160 176,146 C162,152 152,162 134,158 Z" />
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
          <path d="M136,136 C122,158 118,188 124,214 C132,212 136,196 138,176 C140,164 146,154 152,148 Z" />
          <path d="M264,136 C278,158 282,188 276,214 C268,212 264,196 262,176 C260,164 254,154 248,148 Z" />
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
      {c.hairSide === 'baby_hair_lat' && (
        <g fill="none" stroke={hair.base} strokeLinecap="round">
          <path d="M138,148 C136,160 144,168 148,164 C150,161 146,158 143,161" strokeWidth="2.4" />
          <path d="M136,172 C136,184 144,192 148,188 C150,185 146,182 143,185" strokeWidth="2.2" />
          <path d="M262,148 C264,160 256,168 252,164 C250,161 254,158 257,161" strokeWidth="2.4" />
          <path d="M264,172 C264,184 256,192 252,188 C250,185 254,182 257,185" strokeWidth="2.2" />
        </g>
      )}
      {c.hairSide === 'twists_lat' && (
        <>
          {[-64, -52, 52, 64].map((dx, i) => {
            const x = 200 + dx;
            const bot = 278 + (i % 2) * 20;
            return (
              <g key={dx}>
                <path d={`M${x - 5},144 C${x - 7},196 ${x - 5},244 ${x - 4},${bot} Q${x},${bot + 7} ${x + 4},${bot} C${x + 5},244 ${x + 7},196 ${x + 5},144 Z`} />
                {[170, 194, 218, 242, 264].map((yy) => (
                  <path key={yy} d={`M${x - 4.5},${yy} Q${x},${yy + 7} ${x + 4.5},${yy - 1}`} fill="none" stroke={hair.deep} strokeWidth="1.2" opacity="0.62" />
                ))}
              </g>
            );
          })}
        </>
      )}
      {c.hairSide === 'fulani_lat' && (
        <>
          {[-64, 64].map((dx) => {
            const x = 200 + dx;
            return (
              <g key={dx}>
                <path d={`M${x - 5},144 L${x - 4.5},284 Q${x},290 ${x + 4.5},284 L${x + 5},144 Z`} />
                {[162, 180, 198, 216, 234, 252].map((yy) => (
                  <path key={yy} d={`M${x - 4},${yy} L${x + 4},${yy + 7} M${x + 4},${yy} L${x - 4},${yy + 7}`} stroke={hair.deep} strokeWidth="0.95" opacity="0.6" />
                ))}
                <ellipse cx={x} cy={266} rx="6" ry="4.5" fill="#d4ad55" stroke={ink} strokeWidth="0.8" />
                <ellipse cx={x} cy={277} rx="5.5" ry="4.5" fill="#f8fafc" stroke={ink} strokeWidth="0.8" />
              </g>
            );
          })}
        </>
      )}
      {c.hairSide === 'cachos_longos_lat' && (
        <>
          <path d="M138,142 C112,166 136,196 112,226 C98,248 128,274 114,306 C108,324 126,342 140,348 C146,322 132,302 142,276 C152,248 134,224 146,196 C152,174 144,158 150,148 Z" />
          <path d="M262,142 C288,166 264,196 288,226 C302,248 272,274 286,306 C292,324 274,342 260,348 C254,322 268,302 258,276 C248,248 266,224 254,196 C248,174 256,158 250,148 Z" />
          <path d="M122,196 C116,208 124,220 134,218 M120,264 C112,276 122,290 134,286 M278,196 C284,208 276,220 266,218 M280,264 C288,276 278,290 266,286" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.3} opacity="0.52" strokeLinecap="round" />
        </>
      )}
      {c.hairSide === 'tranca_dupla_contas' && (
        <>
          {[-64, -52, 52, 64].map((dx, i) => {
            const x = 200 + dx;
            const bot = 286 + (i % 2) * 18;
            return (
              <g key={dx}>
                <path d={`M${x - 5.5},142 L${x - 4.5},${bot} Q${x},${bot + 6} ${x + 4.5},${bot} L${x + 5.5},142 Z`} />
                {[162, 182, 202, 222, 242, 262].map((yy) => (
                  <path key={yy} d={`M${x - 4.5},${yy} L${x + 4.5},${yy + 7} M${x + 4.5},${yy} L${x - 4.5},${yy + 7}`} stroke={hair.deep} strokeWidth="0.95" opacity="0.6" />
                ))}
                <ellipse cx={x} cy={bot - 16} rx="6" ry="4.5" fill="#d4ad55" stroke={ink} strokeWidth="0.8" />
                <ellipse cx={x} cy={bot - 6} rx="5.5" ry="4.2" fill="#f8fafc" stroke={ink} strokeWidth="0.8" />
              </g>
            );
          })}
        </>
      )}
      {c.hairSide === 'espiral_lateral' && (
        <>
          <path d="M138,142 C118,162 110,192 126,212 C110,236 116,272 134,292 C118,314 128,338 142,342 C146,322 136,304 146,282 C152,258 134,234 144,208 C148,186 142,166 150,150 Z" />
          <path d="M262,142 C282,162 290,192 274,212 C290,236 284,272 266,292 C282,314 272,338 258,342 C254,322 264,304 254,282 C248,258 266,234 256,208 C252,186 258,166 250,150 Z" />
          <path d="M126,184 C118,196 126,208 136,204 M124,254 C116,268 124,282 136,276 M274,184 C282,196 274,208 264,204 M276,254 C284,268 276,282 264,276" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.35} opacity="0.54" strokeLinecap="round" />
        </>
      )}
      {c.hairSide === 'ponta_virada' && (
        <>
          <path d="M138,144 C126,174 120,206 104,224 C122,226 138,208 148,162 Z" />
          <path d="M262,144 C274,174 280,206 296,224 C278,226 262,208 252,162 Z" />
        </>
      )}
      {c.hairSide === 'mecha_grossa_curva' && (
        <>
          <path d="M138,138 C110,168 106,216 122,258 C128,274 140,286 148,288 C144,258 136,224 146,186 C150,168 152,154 156,144 Z" />
          <path d="M262,138 C290,168 294,216 278,258 C272,274 260,286 252,288 C256,258 264,224 254,186 C250,168 248,154 244,144 Z" />
          <path d="M128,176 C120,206 124,242 136,272 M272,176 C280,206 276,242 264,272" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.3} opacity="0.48" strokeLinecap="round" />
        </>
      )}
      {c.hairSide === 'fio_fino_curto' && (
        <>
          <path d="M140,146 C132,168 134,192 142,204 C144,186 144,168 150,154 Z" />
          <path d="M260,146 C268,168 266,192 258,204 C256,186 256,168 250,154 Z" />
        </>
      )}
      {c.hairSide === 'hime_curto' && (
        <>
          <path d="M124,142 L146,142 L146,204 L126,204 Z" />
          <path d="M254,142 L276,142 L274,204 L254,204 Z" />
          <path d="M135,152 L135,198 M265,152 L265,198" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.45" />
        </>
      )}
      {c.hairSide === 'assimetrico_unico_longo' && (
        <>
          <path d="M138,140 C114,196 116,274 140,344 C146,294 140,218 150,154 Z" />
          <path d="M130,186 C122,238 124,290 136,330" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.48" />
        </>
      )}
      {c.hairSide === 'mecha_listrada' && (
        <>
          <path d="M138,140 C118,196 118,274 138,334 C144,286 140,214 150,156 Z" />
          <path d="M262,140 C282,196 282,274 262,334 C256,286 260,214 250,156 Z" />
          {[178, 206, 234, 262, 290].map((yy) => (
            <g key={yy} stroke={c.hairSecondaryColor || hair.shine} strokeWidth="5" opacity="0.88" strokeLinecap="round">
              <line x1="127" y1={yy} x2="140" y2={yy + 2} />
              <line x1="273" y1={yy} x2="260" y2={yy + 2} />
            </g>
          ))}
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
  const shineOpacity = (c.hairShine ?? 0) * (isHq ? 0.9 : 0.78);
  const streak = c.hairStreak || 'nenhum';
  const streakCol = c.hairStreakColor || secCol;
  const isSplit = mode === 'meio_a_meio' || streak === 'bicolor';

  const isTexturedFront =
    c.hairFront === 'buzz' ||
    c.hairFront === 'afro_linha' ||
    c.hairFront === 'baby_hair' ||
    c.hairFront === 'sponge_frente' ||
    c.hairFront === 'afro_franja' ||
    c.hairFront === 'nago_frontal' ||
    c.hairFront === 'fulani_frontal' ||
    c.hairFront === 'twists_frente' ||
    c.hairFront === 'box_braids_frente' ||
    c.hairFront === 'dreads_frente';

  if (c.hairFront === 'buzz') {
    return (
      <g transform={`translate(0,${c.hairOffsetY})`}>
        <path
          d="M134,162 C133,104 160,82 200,82 C240,82 267,104 266,162 C260,142 252,128 242,124 C228,122 172,122 158,124 C148,128 140,142 134,162 Z"
          fill={hair.root}
          stroke={ink}
          strokeWidth={sw * 0.5}
          opacity="0.9"
        />
      </g>
    );
  }

  const renderCrownAndBangs = () => {
    switch (c.hairFront) {
      case 'afro_linha':
        return (
          <g>
            {/* Clean sculpted Afro / Taper hairline with organic coiled upper crown */}
            <path d="M132,164 C128,108 144,76 172,72 C184,66 216,66 228,72 C256,76 272,108 268,164 C262,142 254,126 244,122 C226,119 174,119 156,122 C146,126 138,142 132,164 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="1.9" opacity="0.28" strokeLinecap="round">
              <path d="M154,96 Q164,86 176,94 M190,86 Q200,78 210,86 M224,94 Q236,86 246,96" />
              <path d="M146,116 Q156,108 166,114 M234,114 Q244,108 254,116" />
            </g>
          </g>
        );
      case 'baby_hair':
        return (
          <g>
            {/* Sleek laid hairline with sculpted artistic baby hairs / edges */}
            <path d="M132,160 C130,100 158,76 200,76 C242,76 270,100 268,160 C260,140 250,126 238,122 C222,120 178,120 162,122 C150,126 140,140 132,160 Z" />
            {/* Swooping edges along forehead & temples */}
            <g fill="none" stroke={hair.base} strokeLinecap="round">
              <path d="M144,132 C148,146 160,148 166,140 C168,136 164,133 160,136" strokeWidth="3.2" />
              <path d="M168,124 C174,138 188,140 194,132 C196,129 192,126 189,129" strokeWidth="2.8" />
              <path d="M232,124 C226,138 212,140 206,132 C204,129 208,126 211,129" strokeWidth="2.8" />
              <path d="M256,132 C252,146 240,148 234,140 C232,136 236,133 240,136" strokeWidth="3.2" />
              <path d="M136,148 C138,162 146,166 150,160" strokeWidth="2.4" />
              <path d="M264,148 C262,162 254,166 250,160" strokeWidth="2.4" />
            </g>
            <path d="M158,108 Q200,96 242,108" fill="none" stroke={hair.strandLight} strokeWidth="2" opacity="0.34" strokeLinecap="round" />
          </g>
        );
      case 'sponge_frente':
        return (
          <g>
            {/* Coiled sponge-twist front crown */}
            <path d="M132,158 C124,132 128,104 142,92 C146,74 166,64 184,72 C194,58 212,58 220,72 C238,64 256,76 258,94 C272,106 276,132 268,158 C258,142 246,132 232,134 C222,124 208,124 200,134 C192,124 178,124 168,134 C154,132 142,142 132,158 Z" />
            <g fill="none" stroke={hair.deep} strokeWidth="1.6" opacity="0.52" strokeLinecap="round">
              <path d="M152,104 C156,94 168,94 170,104 M186,92 C190,82 204,82 206,92 M224,96 C228,86 240,86 242,96" />
              <path d="M164,122 C168,114 178,114 180,122 M214,122 C218,114 228,114 230,122" />
            </g>
          </g>
        );
      case 'afro_franja':
        return (
          <g>
            {/* Textured 4C coiled afro bangs with soft natural cloud contour */}
            <path d="M126,168 C118,122 136,78 172,72 C188,64 212,64 228,72 C264,78 282,122 274,168 C264,174 250,168 242,158 C232,168 214,168 206,156 C198,168 180,168 170,156 C160,168 138,174 126,168 Z" />
            <g fill="none" stroke={hair.strandLight} strokeWidth="2" opacity="0.28" strokeLinecap="round">
              <path d="M148,108 Q158,98 170,106 M190,94 Q202,84 214,94 M232,106 Q244,98 254,108" />
              <path d="M142,144 Q152,134 162,142 M184,142 Q194,132 204,142 M226,142 Q236,134 246,144" />
            </g>
          </g>
        );
      case 'nago_frontal':
        return (
          <g>
            {/* Clean cornrow / Tranças Nagô scalp rows sweeping back */}
            <path d="M132,156 C132,100 160,76 200,76 C240,76 268,100 268,156 C258,138 246,126 200,124 C154,126 142,138 132,156 Z" fill={ctx.skin.midShade} stroke="none" opacity="0.55" />
            {[-46, -28, -10, 10, 28, 46].map((dx, i) => {
              const x = 200 + dx;
              const startY = 124 + Math.abs(dx) * 0.28;
              return (
                <g key={dx}>
                  <path
                    d={`M${x - 6},${startY} C${x - 8},104 ${x - 6},84 ${x * 0.88 + 24},76 C${x * 0.88 + 30},76 ${x + 6},84 ${x + 6},${startY} C${x + 2},${startY + 4} ${x - 2},${startY + 4} ${x - 6},${startY} Z`}
                    fill={i % 2 === 0 ? fill : hair.root}
                  />
                  {[0, 1, 2, 3].map((k) => {
                    const yy = startY - 8 - k * 11;
                    return (
                      <path
                        key={k}
                        d={`M${x - 4},${yy} L${x},${yy - 5} L${x + 4},${yy}`}
                        fill="none"
                        stroke={hair.deep}
                        strokeWidth="1.15"
                        opacity="0.65"
                      />
                    );
                  })}
                </g>
              );
            })}
          </g>
        );
      case 'fulani_frontal':
        return (
          <g>
            {/* Fulani center cornrow + framing beaded front braids */}
            <path d="M130,164 C128,98 158,74 200,74 C242,74 272,98 270,164 C260,142 248,128 232,124 C216,122 184,122 168,124 C152,128 140,142 130,164 Z" />
            {/* Central Fulani braid with gold beads */}
            <path d="M195,78 L195,152 Q200,158 205,152 L205,78 Z" fill={hair.root} />
            {[94, 110, 126, 140].map((yy) => (
              <path key={yy} d={`M196,${yy} L204,${yy + 6} M204,${yy} L196,${yy + 6}`} stroke={hair.deep} strokeWidth="1" opacity="0.65" />
            ))}
            <ellipse cx="200" cy="148" rx="5.5" ry="4.2" fill="#d4ad55" stroke={ink} strokeWidth="0.8" />
            {/* Left & Right framing beaded braids */}
            {[-54, 54].map((dx) => {
              const x = 200 + dx;
              return (
                <g key={dx}>
                  <path d={`M${x - 4.5},120 C${x - 6},152 ${x - 4},182 ${x + (dx < 0 ? 4 : -4)},204 C${x + (dx < 0 ? 9 : 1)},206 ${x + 5},182 ${x + 5},120 Z`} fill={fill} />
                  <ellipse cx={x + (dx < 0 ? 1 : -1)} cy={186} rx="5.5" ry="4.2" fill="#d4ad55" stroke={ink} strokeWidth="0.8" />
                  <ellipse cx={x + (dx < 0 ? 3 : -3)} cy={196} rx="5" ry="4.2" fill="#f8fafc" stroke={ink} strokeWidth="0.8" />
                </g>
              );
            })}
          </g>
        );
      case 'twists_frente':
        return (
          <g>
            {/* Layered rope-twist bangs */}
            <path d="M130,158 C128,96 158,72 200,72 C242,72 272,96 270,158 C246,134 154,134 130,158 Z" />
            {[-48, -28, -10, 10, 28, 48].map((dx, i) => {
              const x = 200 + dx;
              const bot = 160 + (i % 3) * 12;
              return (
                <g key={dx}>
                  <path
                    d={`M${x - 6},106 C${x - 8},132 ${x - 6},${bot - 10} ${x - 4},${bot} Q${x},${bot + 7} ${x + 4},${bot} C${x + 6},${bot - 10} ${x + 8},132 ${x + 6},106 Z`}
                    fill={i % 2 === 0 ? fill : hair.root}
                  />
                  {[122, 138, 152].map((yy) =>
                    yy < bot ? (
                      <path key={yy} d={`M${x - 5},${yy} Q${x},${yy + 6} ${x + 5},${yy - 1}`} fill="none" stroke={hair.deep} strokeWidth="1.2" opacity="0.6" />
                    ) : null
                  )}
                </g>
              );
            })}
          </g>
        );
      case 'box_braids_frente':
        return (
          <g>
            {/* Sleek box-braid front bangs with crisp weave & gold cuff accents */}
            <path d="M130,158 C128,96 158,72 200,72 C242,72 272,96 270,158 C248,136 152,136 130,158 Z" />
            {[-52, -34, -16, 4, 24, 44].map((dx, i) => {
              const x = 200 + dx;
              const bot = 164 + (i % 2) * 14 + (Math.abs(dx) > 40 ? 18 : 0);
              return (
                <g key={dx}>
                  <path d={`M${x - 5},106 L${x - 5},${bot} Q${x},${bot + 6} ${x + 5},${bot} L${x + 5},106 Z`} fill={i % 2 === 0 ? fill : hair.root} />
                  {[118, 132, 146, 160].map((yy) =>
                    yy < bot - 6 ? (
                      <path key={yy} d={`M${x - 4},${yy} L${x + 4},${yy + 6} M${x + 4},${yy} L${x - 4},${yy + 6}`} stroke={hair.deep} strokeWidth="0.95" opacity="0.62" />
                    ) : null
                  )}
                  {(i === 1 || i === 4) && (
                    <rect x={x - 5.5} y={bot - 16} width="11" height="4.8" rx="1.8" fill="#d4ad55" stroke={ink} strokeWidth="0.7" />
                  )}
                </g>
              );
            })}
          </g>
        );
      case 'dreads_frente':
        return (
          <g>
            {/* Dimensional textured locs draped naturally across forehead */}
            <path d="M128,158 C126,96 156,72 200,72 C244,72 274,96 272,158 C246,136 154,136 128,158 Z" />
            {[-50, -30, -10, 12, 32, 50].map((dx, i) => {
              const x = 200 + dx;
              const bot = 162 + (i % 3) * 13 + (Math.abs(dx) > 42 ? 16 : 0);
              const lean = dx * 0.14;
              return (
                <g key={dx}>
                  <path
                    d={`M${x - 6.5},106 C${x - 8 + lean},136 ${x - 6 + lean},${bot - 8} ${x - 4 + lean},${bot} Q${x + lean},${bot + 8} ${x + 5 + lean},${bot} C${x + 7 + lean},${bot - 8} ${x + 8 + lean},136 ${x + 6.5},106 Z`}
                    fill={i % 2 === 0 ? fill : hair.root}
                  />
                  {[126, 146, 164].map((yy) =>
                    yy < bot - 4 ? (
                      <line key={yy} x1={x - 4 + lean} y1={yy} x2={x + 5 + lean} y2={yy + 3} stroke={hair.deep} strokeWidth="1.2" opacity="0.58" />
                    ) : null
                  )}
                  {i === 2 && (
                    <rect x={x - 6 + lean} y={bot - 18} width="12" height="5" rx="2" fill="#d4ad55" stroke={ink} strokeWidth="0.7" />
                  )}
                </g>
              );
            })}
          </g>
        );
      case 'cachinhos':
        return (
          <g>
            {/* Lively bouncy 3B/3C spiral curls across the forehead */}
            <path d="M128,162 C124,96 156,72 200,72 C244,72 276,96 272,162 C258,144 238,136 200,136 C162,136 142,144 128,162 Z" />
            {[
              { x: 146, y: 148, r: 12 },
              { x: 168, y: 154, r: 13 },
              { x: 192, y: 156, r: 13 },
              { x: 214, y: 154, r: 13 },
              { x: 236, y: 152, r: 12 },
              { x: 254, y: 146, r: 11 },
            ].map((curl, idx) => (
              <g key={idx}>
                <path
                  d={`M${curl.x - curl.r},${curl.y - 10} C${curl.x - curl.r - 4},${curl.y + 4} ${curl.x - 4},${curl.y + curl.r} ${curl.x + 2},${curl.y + curl.r - 2} C${curl.x + curl.r},${curl.y + curl.r - 4} ${curl.x + curl.r + 3},${curl.y} ${curl.x + curl.r - 2},${curl.y - 10} Z`}
                  fill={idx % 2 === 0 ? fill : hair.root}
                />
                <path
                  d={`M${curl.x - 4},${curl.y + 2} C${curl.x - 2},${curl.y + 8} ${curl.x + 5},${curl.y + 7} ${curl.x + 5},${curl.y + 1}`}
                  fill="none"
                  stroke={hair.deep}
                  strokeWidth="1.35"
                  opacity="0.56"
                  strokeLinecap="round"
                />
              </g>
            ))}
          </g>
        );
      case 'cachos_franja':
        return (
          <g>
            {/* Full defined voluminous curly bangs framing brows */}
            <path d="M122,168 C116,96 154,68 200,68 C246,68 284,96 278,168 C264,150 240,140 200,140 C160,140 136,150 122,168 Z" />
            {[
              { x: 138, y: 156, h: 24 },
              { x: 160, y: 162, h: 26 },
              { x: 184, y: 164, h: 24 },
              { x: 208, y: 166, h: 26 },
              { x: 232, y: 162, h: 24 },
              { x: 256, y: 156, h: 24 },
            ].map((cItem, idx) => (
              <g key={idx}>
                <path
                  d={`M${cItem.x - 10},${cItem.y - 22} C${cItem.x - 18},${cItem.y - 6} ${cItem.x - 12},${cItem.y + cItem.h * 0.5} ${cItem.x},${cItem.y + cItem.h * 0.55} C${cItem.x + 12},${cItem.y + cItem.h * 0.5} ${cItem.x + 16},${cItem.y - 6} ${cItem.x + 10},${cItem.y - 22} Z`}
                  fill={idx % 2 === 0 ? fill : hair.root}
                />
                <path
                  d={`M${cItem.x - 5},${cItem.y - 4} C${cItem.x - 7},${cItem.y + 6} ${cItem.x + 5},${cItem.y + 8} ${cItem.x + 6},${cItem.y - 2}`}
                  fill="none"
                  stroke={hair.deep}
                  strokeWidth="1.4"
                  opacity="0.54"
                  strokeLinecap="round"
                />
              </g>
            ))}
          </g>
        );
      case 'cachos_cortina':
        return (
          <g>
            {/* Center-parted curly curtain tendrils framing both sides of the face */}
            <path d="M126,172 C122,96 156,70 200,76 C244,70 278,96 274,172 C258,154 236,134 200,114 C164,134 142,154 126,172 Z" />
            <path d="M196,108 C176,120 156,144 142,172 C132,188 144,200 154,190 C162,178 164,158 178,142 C188,132 194,122 198,114 Z" />
            <path d="M204,108 C224,120 244,144 258,172 C268,188 256,200 246,190 C238,178 236,158 222,142 C212,132 206,122 202,114 Z" />
            <path d="M150,162 C142,172 146,184 156,182 M250,162 C258,172 254,184 244,182" fill="none" stroke={hair.deep} strokeWidth="1.4" opacity="0.52" strokeLinecap="round" />
          </g>
        );
      case 'penteado_tras':
        return (
          <g>
            <path d="M130,168 C125,98 158,72 200,70 C242,72 275,98 270,168 C262,144 252,130 240,124 C226,126 214,120 200,122 C186,120 174,126 160,124 C148,130 138,144 130,168 Z" />
            <path d="M152,126 C160,98 176,82 192,74 M174,122 C180,98 190,80 198,72 M200,120 C200,98 200,80 200,72 M226,122 C220,98 210,80 202,72 M248,126 C240,98 224,82 208,74" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.48" strokeLinecap="round" />
          </g>
        );
      case 'reta':
        return (
          <g>
            {/* Refined anime/editorial straight blunt bangs with subtle air-gaps & curved temple hug */}
            <path d="M128,170 C124,96 156,72 200,72 C244,72 276,96 272,170 C266,158 260,152 252,150 C242,156 232,157 224,156 C221,148 218,142 216,136 C214,144 212,152 208,157 C198,158 190,158 182,156 C179,148 176,142 174,136 C172,144 170,152 166,156 C158,157 148,156 142,150 C136,154 132,160 128,170 Z" />
            <path d="M156,104 C154,122 152,140 150,152 M186,98 C185,120 184,138 184,154 M214,98 C215,120 216,138 216,154 M244,104 C246,122 248,140 250,152" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.38" strokeLinecap="round" />
          </g>
        );
      case 'cortina':
        return (
          <g>
            {/* Rounded Maddel_art center-parted curtain bangs with clean crown V-notch & soft temple frame */}
            <path d="M118,170 C112,116 144,72 184,76 C192,77 197,83 200,90 C203,83 208,77 216,76 C256,72 288,116 282,170 C274,174 264,170 256,162 C236,144 214,124 200,104 C186,124 164,144 144,162 C136,170 126,174 118,170 Z" />
            <path d="M188,106 C172,126 156,144 138,158 M212,106 C228,126 244,144 262,158" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.15} opacity="0.44" strokeLinecap="round" />
          </g>
        );
      case 'lateral_esq':
        return (
          <g>
            {/* Silky side-swept bangs curving smoothly left with tapered layers */}
            <path d="M128,174 C124,96 156,72 200,72 C244,72 276,96 272,166 C262,148 248,132 230,124 C208,144 178,162 138,176 C134,176 130,175 128,174 Z" />
            <path d="M236,110 C210,136 182,156 146,170 C166,166 196,154 224,132" fill={fill} />
            <path d="M226,96 C196,118 166,138 140,162 M242,116 C220,134 196,150 170,162" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.1} opacity="0.44" strokeLinecap="round" />
          </g>
        );
      case 'lateral_dir':
        return (
          <g>
            {/* Silky side-swept bangs curving smoothly right with tapered layers */}
            <path d="M128,166 C124,96 156,72 200,72 C244,72 276,96 272,174 C270,175 266,176 262,176 C222,162 192,144 170,124 C152,132 138,148 128,166 Z" />
            <path d="M164,110 C190,136 218,156 254,170 C234,166 204,154 176,132" fill={fill} />
            <path d="M174,96 C204,118 234,138 260,162 M158,116 C180,134 204,150 230,162" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.1} opacity="0.44" strokeLinecap="round" />
          </g>
        );
      case 'desfiada':
        return (
          <g>
            {/* Soft wispy feathered wolf bangs — curved tapered locks, zero sawtooth zig-zags */}
            <path d="M128,170 C124,96 156,72 200,72 C244,72 276,96 272,170 C264,158 256,144 246,136 C244,150 238,162 232,168 C228,154 224,142 216,132 C214,148 208,162 200,168 C194,154 192,142 186,132 C180,146 174,158 166,166 C162,154 158,142 152,136 C144,146 136,158 128,170 Z" />
            <path d="M166,102 C164,122 162,142 164,160 M198,96 C198,118 198,142 200,162 M232,102 C234,122 234,142 232,160" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.42" strokeLinecap="round" />
          </g>
        );
      case 'baguncada':
        return (
          <g>
            {/* Tousled airy windswept locks with organic curved swoops */}
            <path d="M124,168 C120,96 156,68 200,68 C244,68 280,96 276,168 C266,156 258,142 250,134 C248,152 240,166 230,172 C230,154 226,140 218,130 C212,148 202,164 190,170 C190,152 186,138 178,128 C170,144 160,158 148,166 C148,152 146,140 142,134 C136,146 130,158 124,168 Z" />
            <path d="M154,104 C162,126 160,144 152,160 M196,94 C202,118 198,142 192,164 M242,102 C238,124 236,144 232,164" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.1} opacity="0.44" strokeLinecap="round" />
          </g>
        );
      case 'repartida':
        return (
          <g>
            {/* Sleek natural middle-parted bangs with delicate side curve */}
            <path d="M128,168 C124,96 158,74 200,80 C242,74 276,96 272,168 C254,152 230,134 200,114 C170,134 146,152 128,168 Z" />
            <path d="M200,80 L200,114" fill="none" stroke={hair.deep} strokeWidth={sw * 0.65} strokeLinecap="round" />
            <path d="M188,104 C172,120 156,136 142,154 M212,104 C228,120 244,136 258,154" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.4" strokeLinecap="round" />
          </g>
        );
      case 'mecha_central':
        return (
          <g>
            {/* Elegant parted crown with a single graceful tapered center lock */}
            <path d="M128,166 C124,96 156,72 200,72 C244,72 276,96 272,166 C258,142 238,126 212,122 C210,146 204,168 196,184 C190,166 190,144 190,122 C162,126 142,142 128,166 Z" />
            <path d="M201,106 C200,132 198,158 196,178" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.42" strokeLinecap="round" />
          </g>
        );
      case 'franja_pluma':
        return (
          <g>
            {/* Feathered curved wisps sweeping outward softly */}
            <path d="M126,168 C124,96 156,72 200,72 C244,72 276,96 274,168 C258,154 246,144 234,156 C224,142 214,132 200,148 C186,132 176,142 166,156 C154,144 142,154 126,168 Z" />
            <path d="M196,102 C186,120 174,136 164,150 M204,102 C214,120 226,136 236,150" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.4" strokeLinecap="round" />
          </g>
        );
      case 'espetada':
        return (
          <g>
            {/* Dynamic anime-styled swept curved spikes (organic tapered arcs, not blocky triangles) */}
            <path d="M124,166 C120,94 156,68 200,68 C244,68 280,94 276,166 C266,152 258,140 248,132 C244,150 236,164 226,174 C224,154 220,138 212,126 C206,148 198,166 188,178 C184,156 182,140 176,128 C168,146 160,160 150,170 C148,154 146,140 142,132 C136,144 130,156 124,166 Z" />
            <path d="M174,102 C170,126 162,148 152,164 M206,96 C202,124 196,150 188,172 M234,104 C232,128 230,148 226,166" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.1} opacity="0.44" strokeLinecap="round" />
          </g>
        );
      case 'emo':
        return (
          <g>
            {/* Long dramatic sweeping fringe softly veiling one eye */}
            <path d="M124,170 C124,92 158,70 200,70 C244,70 276,94 274,162 C258,142 240,128 216,126 C188,154 162,188 136,214 C126,198 124,184 124,170 Z" />
            <path d="M222,100 C190,130 164,164 140,204 M200,90 C172,118 150,150 134,186" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.15} opacity="0.48" strokeLinecap="round" />
          </g>
        );
      case 'topete':
        return (
          <g>
            {/* Sculpted lifted quiff / pompadour with graceful swept flow */}
            <path d="M130,164 C120,98 152,58 202,54 C252,50 282,92 270,164 C260,136 240,120 200,120 C164,120 142,134 130,164 Z" />
            <path d="M150,116 C160,84 186,66 218,64 M176,114 C186,88 210,72 238,74" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.44" strokeLinecap="round" />
          </g>
        );
      case 'hime':
        return (
          <g>
            {/* Crisp Japanese Hime-cut straight fringe with delicate parting */}
            <path d="M126,166 C124,94 156,72 200,72 C244,72 276,94 274,166 C268,158 262,154 254,154 C236,156 226,156 220,155 C218,148 216,142 214,138 C212,144 210,150 208,156 L174,156 C172,150 170,144 168,138 C166,144 164,150 162,155 C154,156 146,155 138,154 C132,156 128,160 126,166 Z" />
            <path d="M152,102 L150,152 M186,96 L186,154 M214,96 L214,154 M248,102 L250,152" fill="none" stroke={hair.deep} strokeWidth={swStrand * 0.9} opacity="0.36" strokeLinecap="round" />
          </g>
        );
      case 'curta_v':
        return (
          <g>
            {/* Soft tapered V-shape short fringe with curved side transitions */}
            <path d="M128,162 C126,96 156,72 200,72 C244,72 274,96 272,162 C258,144 242,134 224,136 C214,148 206,160 200,168 C194,160 186,148 176,136 C158,134 142,144 128,162 Z" />
            <path d="M180,104 C186,124 192,144 200,162 M220,104 C214,124 208,144 200,162" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.38" strokeLinecap="round" />
          </g>
        );
      case 'ondas':
        return (
          <g>
            {/* Soft romantic wavy forehead locks */}
            <path d="M126,168 C122,96 156,72 200,72 C244,72 278,96 274,168 C258,152 240,160 222,146 C208,134 192,134 178,146 C160,160 142,152 126,168 Z" />
            <path d="M148,118 C166,134 182,134 196,120 M252,118 C234,134 218,134 204,120" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.42" strokeLinecap="round" />
          </g>
        );
      case 'arco':
        return (
          <g>
            {/* Chic arched micro-bangs curving neatly above the brows */}
            <path d="M128,166 C124,96 156,72 200,72 C244,72 276,96 272,166 C260,148 242,136 200,134 C158,136 140,148 128,166 Z" />
            <path d="M168,104 C166,116 164,126 162,134 M200,98 L200,132 M232,104 C234,116 236,126 238,134" fill="none" stroke={hair.deep} strokeWidth={swStrand * 0.9} opacity="0.35" strokeLinecap="round" />
          </g>
        );
      case 'tranca_tiara':
        return (
          <g>
            <path d="M128,162 C126,96 158,72 200,72 C242,72 274,96 272,162 C258,136 238,120 200,118 C162,120 142,136 128,162 Z" />
            {[146, 164, 182, 200, 218, 236, 254].map((xx, idx) => (
              <ellipse
                key={xx}
                cx={xx}
                cy={118 - Math.sin((idx / 6) * Math.PI) * 14}
                rx="11.5"
                ry="8"
                transform={`rotate(${(idx - 3) * 7} ${xx} ${118 - Math.sin((idx / 6) * Math.PI) * 14})`}
                fill={idx % 2 === 0 ? fill : hair.root}
              />
            ))}
          </g>
        );
      case 'locs_curtos_frente':
        return (
          <g>
            <path d="M130,156 C128,96 158,72 200,72 C242,72 272,96 270,156 C246,136 154,136 130,156 Z" />
            {[-48, -30, -12, 8, 26, 46].map((dx, i) => {
              const x = 200 + dx;
              const bot = 148 + (i % 3) * 10;
              return (
                <g key={dx}>
                  <path d={`M${x - 7},102 C${x - 9},124 ${x - 7},${bot - 6} ${x - 4},${bot} Q${x},${bot + 6} ${x + 4},${bot} C${x + 7},${bot - 6} ${x + 9},124 ${x + 7},102 Z`} fill={i % 2 === 0 ? fill : hair.root} />
                  <line x1={x - 4} y1={bot - 14} x2={x + 4} y2={bot - 11} stroke={hair.deep} strokeWidth="1.2" opacity="0.56" />
                </g>
              );
            })}
          </g>
        );
      case 'franja_enrolada':
        return (
          <g>
            <path d="M128,164 C124,96 156,72 200,72 C244,72 276,96 272,164 C254,144 234,136 200,136 C166,136 146,144 128,164 Z" />
            {[
              { x: 154, y: 146 },
              { x: 184, y: 150 },
              { x: 216, y: 150 },
              { x: 246, y: 146 },
            ].map((cPos, idx) => (
              <g key={idx}>
                <path
                  d={`M${cPos.x - 10},120 C${cPos.x - 14},142 ${cPos.x - 12},${cPos.y + 12} ${cPos.x},${cPos.y + 14} C${cPos.x + 12},${cPos.y + 12} ${cPos.x + 14},142 ${cPos.x + 10},120 Z`}
                  fill={idx % 2 === 0 ? fill : hair.root}
                />
                <path d={`M${cPos.x - 5},${cPos.y + 2} C${cPos.x - 3},${cPos.y + 9} ${cPos.x + 5},${cPos.y + 9} ${cPos.x + 5},${cPos.y + 2}`} fill="none" stroke={hair.deep} strokeWidth="1.35" opacity="0.56" strokeLinecap="round" />
              </g>
            ))}
          </g>
        );
      case 'cortina_curta':
        return (
          <g>
            <path d="M124,164 C120,98 156,72 194,76 C198,78 200,82 200,88 C200,82 202,78 206,76 C244,72 280,98 276,164 C264,148 242,134 200,114 C158,134 136,148 124,164 Z" />
            <path d="M192,106 C176,122 158,136 140,148 M208,106 C224,122 242,136 260,148" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.1} opacity="0.42" strokeLinecap="round" />
          </g>
        );
      case 'topete_baguncado':
        return (
          <g>
            <path d="M128,162 C118,104 146,60 184,56 L196,68 L212,48 L226,64 C260,64 282,98 272,162 C258,134 236,118 200,120 C164,118 142,134 128,162 Z" />
            <path d="M156,112 C166,86 184,68 206,62 M224,114 C232,90 242,74 252,72" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.15} opacity="0.44" strokeLinecap="round" />
          </g>
        );
      case 'franja_lateral_suave':
        return (
          <g>
            <path d="M124,174 C120,96 156,70 200,70 C244,70 280,96 276,170 C266,154 252,138 234,126 C216,148 184,168 136,184 C128,180 124,178 124,174 Z" />
            <path d="M236,102 C208,128 176,154 142,174 M248,118 C224,142 198,162 168,176" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.2} opacity="0.46" strokeLinecap="round" />
          </g>
        );
      case 'franja_ondulada_longa':
        return (
          <g>
            <path d="M118,196 C112,118 144,72 192,76 C197,77 200,83 200,88 C200,83 203,77 208,76 C256,72 288,118 282,196 C268,198 258,186 248,168 C236,146 218,126 200,104 C182,126 164,146 152,168 C142,186 132,198 118,196 Z" />
            <path d="M186,108 C166,134 156,162 136,188 M214,108 C234,134 244,162 264,188" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.25} opacity="0.44" strokeLinecap="round" />
          </g>
        );
      case 'entradas_marcadas':
        return (
          <g>
            <path d="M130,164 C126,96 158,72 200,72 C242,72 274,96 270,164 C264,144 256,128 242,114 C230,106 218,118 200,136 C182,118 170,106 158,114 C144,128 136,144 130,164 Z" />
            <path d="M174,104 C182,90 190,82 198,76 M226,104 C218,90 210,82 202,76" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.42" strokeLinecap="round" />
          </g>
        );
      case 'franja_coracao':
        return (
          <g>
            <path d="M124,168 C120,96 154,72 200,76 C246,72 280,96 276,168 C264,152 246,136 226,134 C212,146 204,158 200,168 C196,158 188,146 174,134 C154,136 136,152 124,168 Z" />
            <path d="M176,102 C184,124 192,144 200,162 M224,102 C216,124 208,144 200,162" fill="none" stroke={hair.deep} strokeWidth={swStrand} opacity="0.4" strokeLinecap="round" />
          </g>
        );
      case 'franja_rala':
        return (
          <g>
            <path d="M128,166 C126,96 156,72 200,72 C244,72 274,96 272,166 C264,148 256,134 246,128 L244,154 L236,130 C228,136 222,146 218,158 L212,130 C206,138 202,148 200,160 C198,148 194,138 188,130 L182,158 C178,146 172,136 164,130 L156,154 L154,128 C144,134 136,148 128,166 Z" />
            <path d="M170,104 L166,144 M200,98 L200,154 M230,104 L234,144" fill="none" stroke={hair.deep} strokeWidth={swStrand * 0.9} opacity="0.36" strokeLinecap="round" />
          </g>
        );
      case 'dupla_ponta':
        return (
          <g>
            <path d="M126,166 C122,94 156,72 200,74 C244,72 278,94 274,166 C260,146 244,130 222,124 C228,150 232,174 242,196 C224,186 212,162 206,132 L200,118 L194,132 C188,162 176,186 158,196 C168,174 172,150 178,124 C156,130 140,146 126,166 Z" />
            <path d="M186,112 C180,142 174,168 164,188 M214,112 C220,142 226,168 236,188" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.1} opacity="0.44" strokeLinecap="round" />
          </g>
        );
      case 'mista':
      default:
        return (
          <g>
            {/* Asymmetric layered sweeping locks with smooth curved flow */}
            <path d="M126,172 C122,94 156,70 200,70 C244,70 278,94 274,164 C262,148 250,136 236,132 C230,148 220,160 208,166 C206,150 202,136 196,128 C184,148 166,168 140,184 C132,180 128,176 126,172 Z" />
            <path d="M204,98 C186,124 168,150 146,174 M228,104 C224,126 218,144 210,160" fill="none" stroke={hair.deep} strokeWidth={swStrand * 1.1} opacity="0.44" strokeLinecap="round" />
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

      {/* Soft feathered multi-strand specular crown highlight (skipped on coiled/braided textures) */}
      {!isTexturedFront && shineOpacity > 0.03 && (
        <g stroke="none" opacity={shineOpacity * 0.44}>
          <path
            d="M154,113 C165,100 176,94 184,95 L180,103 C172,105 164,111 158,119 Z"
            fill={hair.shine}
          />
          <path
            d="M188,95 C192,94 195,94 198,95 L195,102 C192,102 189,102 187,103 Z"
            fill={hair.brightSpec}
            opacity="0.7"
          />
          <path
            d="M210,95 C220,95 231,100 242,112 L237,117 C228,108 219,104 210,103 Z"
            fill={hair.shine}
            opacity="0.62"
          />
        </g>
      )}

      {/* Subtle rim light kissing top crown edge */}
      {rimOpacity > 0.02 && (
        <path
          d={
            rimSide > 0
              ? 'M208,73 C242,76 266,98 272,136'
              : rimSide < 0
                ? 'M192,73 C158,76 134,98 128,136'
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
        {topStyle === 'afro_puff_topo' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.88}>
            <path d="M200,12 C222,10 244,22 250,42 C264,54 256,78 234,82 L166,82 C144,78 136,54 150,42 C156,22 178,10 200,12 Z" />
            {!overrideFill && (
              <>
                <path d="M166,78 Q200,70 234,78" fill="none" stroke={accent} strokeWidth="5.5" />
                <path d="M174,40 Q190,28 206,36 M214,44 Q228,36 236,48" fill="none" stroke={hair.shine} strokeWidth="2.1" opacity="0.34" />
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
        {topStyle === 'bantu_topo' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.8}>
            {[
              { x: 162, y: 64, r: 17 },
              { x: 200, y: 54, r: 19 },
              { x: 238, y: 64, r: 17 },
            ].map((k, idx) => (
              <g key={idx}>
                <circle cx={k.x} cy={k.y} r={k.r} />
                {!overrideFill && (
                  <path
                    d={`M${k.x - k.r * 0.5},${k.y + 1} C${k.x - k.r * 0.3},${k.y - k.r * 0.55} ${k.x + k.r * 0.5},${k.y - k.r * 0.4} ${k.x + k.r * 0.3},${k.y + 4}`}
                    fill="none"
                    stroke={hair.deep}
                    strokeWidth="1.5"
                    opacity="0.62"
                  />
                )}
              </g>
            ))}
          </g>
        )}
        {topStyle === 'locs_pineapple' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.82}>
            {[
              'M192,72 C178,42 152,24 134,34 C144,44 162,56 184,74 Z',
              'M198,70 C186,34 176,12 162,16 C168,32 178,52 192,72 Z',
              'M202,70 C200,32 204,10 216,14 C216,32 212,52 206,72 Z',
              'M208,72 C222,42 248,24 266,34 C256,44 238,56 216,74 Z',
            ].map((d, idx) => (
              <path key={idx} d={d} />
            ))}
            {!overrideFill && (
              <path d="M174,74 Q200,66 226,74" fill="none" stroke={accent} strokeWidth="5.5" />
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
        {topStyle === 'coques_trancados' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.85}>
            {[134, 266].map((cxBun) => (
              <g key={cxBun}>
                <circle cx={cxBun} cy="78" r="27" />
                {!overrideFill && (
                  <>
                    <path d={`M${cxBun - 14},74 Q${cxBun},58 ${cxBun + 14},74 M${cxBun - 16},84 Q${cxBun},72 ${cxBun + 16},84`} fill="none" stroke={hair.deep} strokeWidth="2.1" opacity="0.58" />
                    <path d={`M${cxBun - 16},96 Q${cxBun},88 ${cxBun + 16},96`} fill="none" stroke={accent} strokeWidth="4.2" />
                  </>
                )}
              </g>
            ))}
          </g>
        )}
        {topStyle === 'trancas_maria_chiquinha' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.82}>
            {[-1, 1].map((side) => {
              const bx = side < 0 ? 112 : 288;
              return (
                <g key={side}>
                  <path d={`M${side < 0 ? 132 : 268},112 C${bx - side * 14},118 ${bx},142 ${bx},172`} fill="none" stroke={overrideFill ? f : ink} strokeWidth="12" strokeLinecap="round" />
                  {[174, 200, 226, 252, 278].map((yy, k) => (
                    <ellipse key={yy} cx={bx + (k % 2 === 0 ? -3 : 3)} cy={yy} rx="11" ry="14" fill={k % 2 === 0 ? f : hair.root} />
                  ))}
                  <path d={`M${bx - 7},292 L${bx + 7},292 L${bx},320 Z`} />
                  {!overrideFill && (
                    <circle cx={side < 0 ? 124 : 276} cy="118" r="7.5" fill={accent} stroke={ink} strokeWidth={sw * 0.6} />
                  )}
                </g>
              );
            })}
          </g>
        )}
        {topStyle === 'trancao_baixo' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.85}>
            {[246, 276, 306, 336, 366].map((yy, k) => (
              <g key={yy}>
                <ellipse cx={274 + (k % 2 === 0 ? -5 : 5)} cy={yy} rx={17 - k * 1.1} ry={17} fill={k % 2 === 0 ? f : hair.root} />
                {!overrideFill && (
                  <path d={`M262,${yy - 5} Q274,${yy + 7} 286,${yy - 5}`} fill="none" stroke={hair.deep} strokeWidth="1.4" opacity="0.58" />
                )}
              </g>
            ))}
            <path d="M266,382 L284,382 L275,416 Z" />
            {!overrideFill && (
              <rect x="263" y="376" width="24" height="7" rx="3" fill={accent} stroke={ink} strokeWidth={sw * 0.6} />
            )}
          </g>
        )}
        {topStyle === 'maria_chiquinha_cacheada' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.86}>
            {[-1, 1].map((side) => {
              const bx = side < 0 ? 96 : 304;
              return (
                <g key={side}>
                  <path d={`M${bx},${96} C${bx + side * 38},92 ${bx + side * 52},142 ${bx + side * 42},186 C${bx + side * 58},214 ${bx + side * 44},262 ${bx + side * 14},274 C${bx - side * 14},262 ${bx - side * 18},220 ${bx - side * 8},184 C${bx - side * 18},148 ${bx - side * 14},104 ${bx},${96} Z`} />
                  {!overrideFill && (
                    <>
                      <path d={`M${bx + side * 14},148 C${bx + side * 26},162 ${bx + side * 18},182 ${bx + side * 6},178`} fill="none" stroke={hair.deep} strokeWidth="1.7" opacity="0.52" />
                      <circle cx={side < 0 ? 124 : 276} cy="112" r="8" fill={accent} stroke={ink} strokeWidth={sw * 0.6} />
                    </>
                  )}
                </g>
              );
            })}
          </g>
        )}
        {topStyle === 'coroa_desfiada' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.8}>
            <path d="M138,108 C126,76 146,42 178,44 L190,56 L202,34 L218,54 C244,40 272,68 262,108 C242,88 158,88 138,108 Z" />
            {!overrideFill && (
              <path d="M168,78 L178,52 M202,76 L202,44 M232,78 L222,52" fill="none" stroke={hair.deep} strokeWidth="1.5" opacity="0.46" />
            )}
          </g>
        )}
        {topStyle === 'coque_lateral' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.85}>
            <circle cx="272" cy="84" r="30" />
            {!overrideFill && (
              <>
                <path d="M256,74 Q272,58 288,74 M254,90 Q272,78 290,90" fill="none" stroke={hair.shine} strokeWidth="2.2" opacity="0.48" />
                <path d="M250,98 Q266,90 282,102" fill="none" stroke={accent} strokeWidth="4.5" />
              </>
            )}
          </g>
        )}
        {topStyle === 'rabo_alto_topo' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.85}>
            <path d="M212,68 C262,28 336,78 342,202 C346,248 336,286 318,312 C304,274 304,218 294,166 C284,116 254,84 214,84 Z" />
            {!overrideFill && (
              <>
                <path d="M244,72 C294,82 324,158 318,274" fill="none" stroke={hair.deep} strokeWidth="1.8" opacity="0.5" />
                <ellipse cx="222" cy="72" rx="10" ry="13" transform="rotate(-24 222 72)" fill={accent} stroke={ink} strokeWidth={sw * 0.65} />
              </>
            )}
          </g>
        )}
        {topStyle === 'rabo_lateral_topo' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.85}>
            <path d="M258,128 C312,134 344,196 332,304 C326,342 308,370 286,384 C276,342 284,284 280,236 C276,192 264,164 248,148 Z" />
            {!overrideFill && (
              <>
                <path d="M276,158 C308,196 314,264 300,350" fill="none" stroke={hair.deep} strokeWidth="1.8" opacity="0.5" />
                <ellipse cx="264" cy="140" rx="9.5" ry="13" transform="rotate(18 264 140)" fill={accent} stroke={ink} strokeWidth={sw * 0.65} />
              </>
            )}
          </g>
        )}
        {topStyle === 'rabo_baixo_topo' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.85}>
            <path d="M262,226 C306,244 324,316 306,396 L256,396 C268,342 264,290 244,252 Z" />
            {!overrideFill && (
              <>
                <path d="M272,254 C294,288 298,340 284,388" fill="none" stroke={hair.deep} strokeWidth="1.7" opacity="0.5" />
                <rect x="248" y="230" width="20" height="8" rx="3.5" transform="rotate(20 258 234)" fill={accent} stroke={ink} strokeWidth={sw * 0.6} />
              </>
            )}
          </g>
        )}
        {topStyle === 'maria_chiquinha_alta' && (
          <g fill={f} stroke={overrideFill ? 'none' : ink} strokeWidth={sw * 0.86}>
            <path d="M126,104 C62,102 36,194 62,334 C88,314 96,254 102,196 C106,156 116,130 132,118 Z" />
            <path d="M274,104 C338,102 364,194 338,334 C312,314 304,254 298,196 C294,156 284,130 268,118 Z" />
            {!overrideFill && (
              <>
                <path d="M100,136 C74,186 68,256 76,314 M300,136 C326,186 332,256 324,314" fill="none" stroke={hair.deep} strokeWidth="1.8" opacity="0.48" />
                <circle cx="122" cy="112" r="8.5" fill={accent} stroke={ink} strokeWidth={sw * 0.65} />
                <circle cx="278" cy="112" r="8.5" fill={accent} stroke={ink} strokeWidth={sw * 0.65} />
              </>
            )}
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
