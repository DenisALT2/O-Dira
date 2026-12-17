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

function resolveHairFills(ctx: HairRenderCtx) {
  const { c, uid, hair } = ctx;
  const mode = c.hairColorMode || (c.hairUseGradient ? 'ombre' : 'solido');
  const secCol = c.hairSecondaryColor || c.hairTipColor || hair.tip;
  const mainFill = mode === 'ombre' ? `url(#hairGrad_${uid})` : hair.base;
  const backFill =
    mode === 'mechas_internas'
      ? secCol
      : mode === 'ombre'
        ? `url(#hairBackGrad_${uid})`
        : hair.base;
  const isSplit = mode === 'meio_a_meio' || c.hairStreak === 'bicolor';
  return { mainFill, backFill, secCol, isSplit, ink: hair.ink };
}

/**
 * From-scratch chunky, bold-outlined flat-cel back hair silhouettes (Reference Images 5 & 7).
 * Authored in 200-centered head submodule space (crown ~94, temples 136..264, chin 256, shoulders 316).
 */
export function renderHairBack(ctx: HairRenderCtx) {
  const { c, uid, sw } = ctx;
  const id = c.hairBack;
  if (!id || id === 'nenhum') return null;

  const { backFill, secCol, isSplit, ink } = resolveHairFills(ctx);
  const dy = (c.hairOffsetY ?? 0) * 1.1;

  const renderMass = () => {
    // Shaved / buzz / undercut
    if (id.includes('raspado') || id.includes('buzz') || id.includes('undercut') || id.includes('fade')) {
      return (
        <path d="M132,172 C130,104 160,76 200,76 C240,76 270,104 268,172 L258,218 Q200,226 142,218 Z" />
      );
    }

    // Spiky / anime punk back (Image 5 row 2 #4 & row 3 #4)
    if (id.includes('espetad') || id.includes('punk') || id.includes('shonen') || id.includes('moicano') || id.includes('espinh')) {
      return (
        <path d="M120,176 L92,152 L116,134 L96,104 L132,102 L144,64 L176,80 L200,56 L224,80 L256,64 L268,102 L304,104 L284,134 L308,152 L280,176 L292,208 L266,220 L272,250 L246,244 L234,268 L200,254 L166,268 L154,244 L128,250 L134,220 L108,208 Z" />
      );
    }

    // Twin tails / marias-chiquinhas / pigtails (Image 5 row 1 #5 & row 2 #3)
    if (id.includes('maria') || id.includes('chiquinha') || id.includes('dupl') || id.includes('twin')) {
      const longTail = id.includes('long') || id.includes('ondul') || id.includes('cache');
      return (
        <g>
          <path d="M124,174 C122,100 156,70 200,70 C244,70 278,100 276,174 C274,218 256,244 200,248 C144,244 126,218 124,174 Z" />
          {longTail ? (
            <>
              <path d="M128,136 C90,128 66,162 72,216 C76,252 62,306 78,354 C94,336 108,308 112,268 C116,232 126,188 134,158 Z" />
              <path d="M272,136 C310,128 334,162 328,216 C324,252 338,306 322,354 C306,336 292,308 288,268 C284,232 274,188 266,158 Z" />
            </>
          ) : (
            <>
              <path d="M128,152 C92,146 70,174 64,214 L88,204 L78,236 L108,214 L124,196 Z" />
              <path d="M272,152 C308,146 330,174 336,214 L312,204 L322,236 L292,214 L276,196 Z" />
            </>
          )}
        </g>
      );
    }

    // Braids / tranças (Image 5 row 2 #1)
    if (id.includes('tranc') || id.includes('box_braid') || id.includes('dread') || id.includes('loc')) {
      return (
        <g>
          <path d="M122,174 C120,98 156,68 200,68 C244,68 280,98 278,174 C276,222 260,248 200,252 C140,248 124,222 122,174 Z" />
          <path d="M132,210 C116,244 126,272 114,306 C106,332 120,362 128,382 C142,364 148,334 142,304 C150,272 146,240 152,218 Z" />
          <path d="M268,210 C284,244 274,272 286,306 C294,332 280,362 272,382 C258,364 252,334 258,304 C250,272 254,240 248,218 Z" />
        </g>
      );
    }

    // Ponytail / rabo de cavalo (Image 5 row 1 #4)
    if (id.includes('rabo') || id.includes('ponytail') || id.includes('coque') || id.includes('preso')) {
      return (
        <g>
          <path d="M126,172 C124,100 156,70 200,70 C244,70 276,100 274,172 C272,214 252,240 200,244 C148,240 128,214 126,172 Z" />
          <path d="M142,216 C112,232 96,268 106,314 C112,338 124,358 136,368 C142,340 144,312 154,284 C162,262 164,238 160,220 Z" />
        </g>
      );
    }

    // Afro / puffs / big curls
    if (id.includes('afro') || id.includes('black') || id.includes('crespo') || id.includes('puff') || id.includes('cacheado_vol')) {
      return (
        <path d="M110,192 C86,176 82,134 102,108 C108,72 142,50 176,56 C192,42 208,42 224,56 C258,50 292,72 298,108 C318,134 314,176 290,192 C304,224 286,262 254,268 C236,282 164,282 146,268 C114,262 96,224 110,192 Z" />
      );
    }

    // Long hair (Image 5 row 1 #2, row 2 #5)
    if (id.includes('long') || id.includes('cascata') || id.includes('princesa') || id.includes('hime') || id.includes('sereia') || id.includes('ondulado')) {
      const wavy = id.includes('ondul') || id.includes('cache') || id.includes('sereia') || id.includes('cascata');
      return wavy ? (
        <path d="M112,174 C110,92 152,64 200,64 C248,64 290,92 288,174 C296,228 282,276 296,328 C306,368 292,412 272,434 L250,414 L234,438 Q200,424 166,438 L150,414 L128,434 C108,412 94,368 104,328 C118,276 104,228 112,174 Z" />
      ) : (
        <path d="M112,174 C110,92 152,64 200,64 C248,64 290,92 288,174 C294,244 296,332 284,412 L258,396 L246,422 L200,408 L154,422 L142,396 L116,412 C104,332 106,244 112,174 Z" />
      );
    }

    // Medium / wolf / shag / layered (Image 5 row 2 #2, row 3 #2 & Image 7!)
    if (id.includes('medio') || id.includes('wolf') || id.includes('shag') || id.includes('mullet') || id.includes('camada') || id.includes('repicado')) {
      return (
        <path d="M112,174 C108,92 150,64 200,64 C250,64 292,92 288,174 C294,228 288,276 298,312 L272,304 L264,334 L238,314 L224,338 L200,322 L176,338 L162,314 L136,334 L128,304 L102,312 C112,276 106,228 112,174 Z" />
      );
    }

    // Default: crisp chunky bob / short-medium silhouette (Image 5 row 1 #3 & Image 7!)
    return (
      <path d="M114,174 C110,92 152,64 200,64 C248,64 290,92 286,174 C290,224 282,268 264,296 L244,282 L232,304 Q200,294 168,304 L156,282 L136,296 C118,268 110,224 114,174 Z" />
    );
  };

  const renderInternalDepth = () => {
    const { hair, shadowScale } = ctx;
    if (shadowScale < 0.08) return null;
    return (
      <g pointerEvents="none" stroke="none">
        {/* Soft curved lower-interior depth shadow (smooth organic arc, no flat horizontal cut) */}
        <path
          d="M90,224 C140,256 260,256 310,224 L310,440 L90,440 Z"
          fill={hair.deep}
          opacity={Math.min(0.32, 0.22 * shadowScale)}
        />
      </g>
    );
  };

  const clipId = `hairBackClip_${uid}`;

  return (
    <g
      transform={dy ? `translate(0,${dy})` : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <clipPath id={clipId}>{renderMass()}</clipPath>
      </defs>
      <g fill={backFill} stroke="none">
        {renderMass()}
      </g>
      {isSplit && (
        <g clipPath={`url(#rightHalf_${uid})`} fill={secCol} stroke="none">
          {renderMass()}
        </g>
      )}
      <g clipPath={`url(#${clipId})`}>{renderInternalDepth()}</g>
      <g fill="none" stroke={ink} strokeWidth={sw}>
        {renderMass()}
      </g>
    </g>
  );
}

/**
 * From-scratch chunky, clean-outlined front bangs silhouettes (Reference Images 4 & 7).
 */
export function renderHairFront(ctx: HairRenderCtx) {
  const { c, uid, sw } = ctx;
  const id = c.hairFront;
  if (!id || id === 'nenhum') return null;

  const { mainFill, secCol, isSplit, ink } = resolveHairFills(ctx);
  const dy = (c.hairOffsetY ?? 0) * 1.1;

  const renderBangs = () => {
    // Blunt / straight choppy bangs (Image 4 row 1 #3 & row 2 #4)
    if (id.includes('reta') || id.includes('hime') || id.includes('franja_cheia') || id.includes('chata')) {
      return (
        <path d="M122,166 C120,94 156,66 200,66 C244,66 280,94 278,166 L264,178 L254,148 L238,166 L224,144 L208,168 L192,168 L176,144 L162,166 L146,148 L136,178 Z" />
      );
    }

    // Center-part / curtain bangs (Image 4 row 2 #1, row 3 #2, row 4 #1)
    if (id.includes('cortina') || id.includes('meio') || id.includes('dividid') || id.includes('abert')) {
      return (
        <path d="M120,174 C118,94 156,66 200,66 C244,66 282,94 280,174 C276,204 266,226 254,238 C252,202 246,162 222,126 Q200,110 178,126 C154,162 148,202 146,238 C134,226 124,204 120,174 Z" />
      );
    }

    // Side-swept bangs (Image 4 row 1 #2, row 3 #1)
    if (id.includes('lateral') || id.includes('lado') || id.includes('varrid') || id.includes('emo') || id.includes('tapa')) {
      return (
        <path d="M120,176 C118,94 156,66 200,66 C244,66 282,94 280,176 C276,204 264,226 250,234 C252,198 244,162 220,148 C194,168 164,176 142,168 C138,194 138,214 146,230 C130,218 122,198 120,176 Z" />
      );
    }

    // Spiky / jagged hairline (Image 4 row 3 #3 & #4)
    if (id.includes('espetad') || id.includes('punk') || id.includes('recuad') || id.includes('alto') || id.includes('para_tras')) {
      return (
        <path d="M122,172 C120,94 156,66 200,66 C244,66 280,94 278,172 L262,196 L252,150 L236,134 L222,148 L206,126 L190,146 L172,128 L156,148 L142,138 L136,196 Z" />
      );
    }

    // Curly / afro bangs
    if (id.includes('cache') || id.includes('crespo') || id.includes('ondul') || id.includes('afro')) {
      return (
        <path d="M118,170 C112,96 152,64 200,64 C248,64 288,96 282,170 C276,184 260,186 250,172 C242,184 222,182 214,166 C204,180 186,180 176,166 C168,182 148,184 140,172 C130,186 124,184 118,170 Z" />
      );
    }

    // Default: organic curved indie layered bangs with soft swooping clumps framing eyes (busto_com_cabelo.png & cabelo_camada_franja.png)
    return (
      <path d="M114,174 C112,88 152,58 200,58 C248,58 288,88 286,174 C284,206 274,230 258,242 C258,214 256,182 250,152 C244,160 234,164 226,154 C222,166 212,174 204,176 C206,164 206,152 202,140 C196,156 186,168 176,172 C178,158 178,146 174,136 C166,150 156,158 148,154 C144,182 142,214 142,242 C126,230 116,206 114,174 Z" />
    );
  };

  const clipId = `hairFrontClip_${uid}`;
  const { hair, shadowScale } = ctx;
  const shineOp = Math.min(0.65, 0.22 + (c.hairShine ?? 0) * 0.55);

  return (
    <g
      transform={dy ? `translate(0,${dy})` : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <clipPath id={clipId}>{renderBangs()}</clipPath>
      </defs>
      <g fill={mainFill} stroke="none">
        {renderBangs()}
      </g>
      {isSplit && (
        <g clipPath={`url(#rightHalf_${uid})`} fill={secCol} stroke="none">
          {renderBangs()}
        </g>
      )}
      <g clipPath={`url(#${clipId})`} pointerEvents="none">
        {/* Lower-tip cel-shading for layered clump volume */}
        {shadowScale > 0.08 && (
          <path
            d="M110,164 Q200,150 290,164 L290,256 L110,256 Z"
            fill={hair.midShade}
            opacity={Math.min(0.42, 0.28 * shadowScale)}
            stroke="none"
          />
        )}
        {/* Soft illustrated crown highlight ribbon */}
        <path
          d="M138,118 C156,94 182,86 200,88 C218,86 244,94 262,118 C242,106 220,100 200,102 C180,100 158,106 138,118 Z"
          fill={hair.highlight}
          opacity={shineOp}
          stroke="none"
        />
        {/* Clean internal strand crease lines matching cabelo_camada_franja.png */}
        <g fill="none" stroke={ink} strokeWidth={Math.max(1.2, sw * 0.48)} opacity="0.48">
          <path d="M168,86 C160,114 156,142 156,162" />
          <path d="M200,82 C198,112 198,142 200,174" />
          <path d="M232,86 C240,114 244,142 244,162" />
        </g>
      </g>
      <g fill="none" stroke={ink} strokeWidth={sw}>
        {renderBangs()}
      </g>
    </g>
  );
}

/**
 * Clean face-framing side locks (Layer 2) with crisp uniform outline.
 */
export function renderHairSide(ctx: HairRenderCtx) {
  const { c, uid, sw } = ctx;
  const id = c.hairSide;
  if (!id || id === 'nenhum') return null;

  const { mainFill, secCol, isSplit, ink } = resolveHairFills(ctx);
  const dy = (c.hairOffsetY ?? 0) * 1.1;
  const isLong = id.includes('long') || id.includes('hime') || id.includes('tranc');
  const tipY = isLong ? 324 : 254;

  const renderLocks = () => (
    <g>
      <path d={`M124,154 C114,186 116,226 ${isLong ? 124 : 132},${tipY} C144,${tipY - 24} 148,202 144,162 Z`} />
      <path d={`M276,154 C286,186 284,226 ${isLong ? 276 : 268},${tipY} C256,${tipY - 24} 252,202 256,162 Z`} />
    </g>
  );

  return (
    <g
      transform={dy ? `translate(0,${dy})` : undefined}
      fill={mainFill}
      stroke={ink}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {renderLocks()}
      {isSplit && (
        <g clipPath={`url(#rightHalf_${uid})`} fill={secCol} stroke={ink} strokeWidth={sw}>
          {renderLocks()}
        </g>
      )}
    </g>
  );
}

/**
 * Clean top ahoge / buns / puffs (Layer 4).
 */
export function renderHairAhoge(ctx: HairRenderCtx) {
  const { c, sw } = ctx;
  const id = c.hairTop && c.hairTop !== 'nenhum' ? c.hairTop : c.hairAhoge;
  if (!id || id === 'nenhum') return null;

  const { mainFill, ink } = resolveHairFills(ctx);
  const dy = (c.hairOffsetY ?? 0) * 1.1;

  return (
    <g
      transform={dy ? `translate(0,${dy})` : undefined}
      fill={mainFill}
      stroke={ink}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id.includes('coque_duplo') || id.includes('coques') || id.includes('puff') ? (
        <g>
          <circle cx="136" cy="76" r="28" />
          <circle cx="264" cy="76" r="28" />
        </g>
      ) : id.includes('coque') ? (
        <circle cx="200" cy="54" r="30" />
      ) : (
        <path d="M196,74 C188,42 212,26 232,42 C216,44 210,58 212,74 Z" />
      )}
    </g>
  );
}

/** Clean flat-cel crown-mounted animal ears */
export function renderAnimalEars(ctx: HairRenderCtx) {
  const { c, hair, skin, sw } = ctx;
  const e = c.ears;
  if (
    e !== 'gato' &&
    e !== 'lince' &&
    e !== 'lobo' &&
    e !== 'raposa' &&
    e !== 'coelho' &&
    e !== 'coelho_caido' &&
    e !== 'aquatico' &&
    e !== 'emplumado'
  ) {
    return null;
  }

  const fill = hair.base;
  const ink = hair.ink;
  const inner = skin.innerEar;

  if (e === 'coelho' || e === 'coelho_caido') {
    const droopy = e === 'coelho_caido';
    return (
      <g fill={fill} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        {droopy ? (
          <>
            <path d="M148,96 C118,108 102,162 114,226 C128,236 144,218 148,174 C150,144 156,116 164,96 Z" />
            <path d="M252,96 C282,108 298,162 286,226 C272,236 256,218 252,174 C250,144 244,116 236,96 Z" />
            <path d="M144,118 C126,134 116,176 122,212 C132,212 138,192 142,162 Z" fill={inner} stroke="none" />
            <path d="M256,118 C274,134 284,176 278,212 C268,212 262,192 258,162 Z" fill={inner} stroke="none" />
          </>
        ) : (
          <>
            <path d="M150,96 C130,36 144,-6 166,10 C182,22 178,66 172,96 Z" />
            <path d="M250,96 C270,36 256,-6 234,10 C218,22 222,66 228,96 Z" />
            <path d="M154,84 C144,44 150,20 162,24 C170,30 168,62 166,84 Z" fill={inner} stroke="none" />
            <path d="M246,84 C256,44 250,20 238,24 C230,30 232,62 234,84 Z" fill={inner} stroke="none" />
          </>
        )}
      </g>
    );
  }

  // Sculpted fluffy cat/wolf/fox ears matching hibridos_orelhas.png (organic curved silhouette + cream inner fluff)
  return (
    <g fill={fill} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M126,120 C116,90 118,62 130,44 C148,50 168,66 178,86 C162,96 144,108 126,120 Z" />
      <path d="M274,120 C284,90 282,62 270,44 C252,50 232,66 222,86 C238,96 256,108 274,120 Z" />
      <path d="M134,108 C128,86 129,68 136,56 C148,62 160,72 167,86 C156,94 146,100 134,108 Z" fill="#FBF2E6" stroke="none" />
      <path d="M266,108 C272,86 271,68 264,56 C252,62 240,72 233,86 C244,94 254,100 266,108 Z" fill="#FBF2E6" stroke="none" />
      <path d="M138,102 C136,88 138,76 144,70 C150,76 156,82 160,88 Z" fill={inner} opacity="0.6" stroke="none" />
      <path d="M262,102 C264,88 262,76 256,70 C250,76 244,82 240,88 Z" fill={inner} opacity="0.6" stroke="none" />
    </g>
  );
}

/** Subtle crisp cel cast shadow under bangs */
export function renderBangsShadow(ctx: HairRenderCtx) {
  const { c, skin, shadowScale } = ctx;
  if (!c.hairFront || c.hairFront === 'nenhum' || shadowScale < 0.08) return null;
  const dy = (c.hairOffsetY ?? 0) * 1.1;
  return (
    <path
      transform={dy ? `translate(0,${dy})` : undefined}
      d="M126,156 Q162,174 200,164 Q238,174 274,156 L274,132 L126,132 Z"
      fill={skin.midShade}
      opacity={Math.min(0.32, 0.24 * shadowScale)}
    />
  );
}
