import type { ReactNode } from 'react';
import type {
  CharacterAvatarConfig,
  CustomHairExtra,
  CustomHairStrand,
} from '../../../../../../core/types/vault';
import type { deriveHairRamp, deriveSkinRamp } from '../../../../../../shared/utils/avatarColors';
import { deriveHairRamp as makeHairRamp } from '../../../../../../shared/utils/avatarColors';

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

const f1 = (n: number) => Number(n.toFixed(1));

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
 * Generates a lush scalloped cloud path around an ellipse for Afro / Crespo silhouettes.
 */
function buildScallopedCloudPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  lobes: number,
  bump: number,
  startAngle = -Math.PI,
  endAngle = Math.PI
): string {
  const pts: Array<{ x: number; y: number }> = [];
  const step = (endAngle - startAngle) / lobes;
  for (let i = 0; i <= lobes; i++) {
    const a = startAngle + i * step;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  const segs: string[] = [`M${f1(pts[0].x)},${f1(pts[0].y)}`];
  for (let i = 0; i < lobes; i++) {
    const p1 = pts[i + 1];
    const midA = startAngle + (i + 0.5) * step;
    const ctrlX = cx + Math.cos(midA) * (rx + bump);
    const ctrlY = cy + Math.sin(midA) * (ry + bump);
    segs.push(`Q${f1(ctrlX)},${f1(ctrlY)} ${f1(p1.x)},${f1(p1.y)}`);
  }
  segs.push('Z');
  return segs.join(' ');
}

/** Crisp coil/spiral texture arcs for Afro/Crespo volume */
function renderCoilTexture(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  count: number,
  ink: string,
  highlight: string,
  sw: number
) {
  const nodes: ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count);
    const angle = -Math.PI * 0.92 + t * Math.PI * 1.84;
    const ring = i % 2 === 0 ? 0.68 : 0.42;
    const x = cx + Math.cos(angle) * rx * ring;
    const y = cy + Math.sin(angle) * ry * ring;
    const r = 7 + (i % 3) * 2.2;
    nodes.push(
      <path
        key={`coil_${i}`}
        d={`M${f1(x - r)},${f1(y)} C${f1(x - r * 0.6)},${f1(y - r)} ${f1(x + r * 0.6)},${f1(y - r)} ${f1(x + r)},${f1(y)} C${f1(x + r * 0.6)},${f1(y + r * 0.7)} ${f1(x - r * 0.3)},${f1(y + r * 0.5)} ${f1(x)},${f1(y - r * 0.15)}`}
        fill="none"
        stroke={i % 3 === 0 ? highlight : ink}
        strokeWidth={Math.max(1.2, sw * 0.46)}
        opacity={i % 3 === 0 ? 0.38 : 0.42}
      />
    );
  }
  return <g pointerEvents="none">{nodes}</g>;
}

/** Draws a single realistic segmented box braid or Fulani braid with optional bead */
function renderBraidStrand(
  key: string,
  xTop: number,
  yTop: number,
  xBot: number,
  yBot: number,
  width: number,
  links: number,
  fill: string,
  ink: string,
  sw: number,
  beadColor?: string
) {
  const dx = xBot - xTop;
  const dy = yBot - yTop;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const half = width * 0.5;
  const segs: ReactNode[] = [];

  for (let i = 0; i < links; i++) {
    const t0 = i / links;
    const t1 = (i + 1) / links;
    const mx = xTop + dx * ((t0 + t1) * 0.5);
    const my = yTop + dy * ((t0 + t1) * 0.5);
    const x0 = xTop + dx * t0;
    const y0 = yTop + dy * t0;
    const x1 = xTop + dx * t1;
    const y1 = yTop + dy * t1;
    const taper = 1 - t1 * 0.22;
    const hw = half * taper;
    segs.push(
      <path
        key={`${key}_l${i}`}
        d={`M${f1(x0 + nx * hw)},${f1(y0 + ny * hw)} Q${f1(mx + nx * (hw * 1.25))},${f1(my + ny * (hw * 1.25))} ${f1(x1 + nx * hw * 0.85)},${f1(y1 + ny * hw * 0.85)} L${f1(x1 - nx * hw * 0.85)},${f1(y1 - ny * hw * 0.85)} Q${f1(mx - nx * (hw * 1.25))},${f1(my - ny * (hw * 1.25))} ${f1(x0 - nx * hw)},${f1(y0 - ny * hw)} Z`}
        fill={fill}
        stroke={ink}
        strokeWidth={sw * 0.82}
      />
    );
  }
  if (beadColor) {
    segs.push(
      <ellipse
        key={`${key}_bead`}
        cx={f1(xBot)}
        cy={f1(yBot)}
        rx={f1(half * 1.15)}
        ry={f1(half * 1.35)}
        fill={beadColor}
        stroke={ink}
        strokeWidth={sw * 0.72}
      />
    );
  }
  return <g key={key}>{segs}</g>;
}

/** Draws a textured organic loc / dreadlock strand */
function renderLocStrand(
  key: string,
  xTop: number,
  yTop: number,
  cx1: number,
  cy1: number,
  xBot: number,
  yBot: number,
  width: number,
  fill: string,
  ink: string,
  sw: number,
  cuffColor?: string
) {
  const hw = width * 0.5;
  const path = `M${f1(xTop - hw)},${f1(yTop)} Q${f1(cx1 - hw * 1.1)},${f1(cy1)} ${f1(xBot - hw * 0.82)},${f1(yBot)} A${f1(hw * 0.82)},${f1(hw * 0.9)} 0 0 0 ${f1(xBot + hw * 0.82)},${f1(yBot)} Q${f1(cx1 + hw * 1.1)},${f1(cy1)} ${f1(xTop + hw)},${f1(yTop)} Z`;
  const midX = (xTop + 2 * cx1 + xBot) * 0.25;
  const midY = (yTop + 2 * cy1 + yBot) * 0.25;
  return (
    <g key={key}>
      <path d={path} fill={fill} stroke={ink} strokeWidth={sw * 0.85} />
      {/* Organic loc wrap creases */}
      <path
        d={`M${f1(midX - hw * 0.7)},${f1(midY - 16)} Q${f1(midX)},${f1(midY - 12)} ${f1(midX + hw * 0.7)},${f1(midY - 16)} M${f1(midX - hw * 0.7)},${f1(midY + 6)} Q${f1(midX)},${f1(midY + 10)} ${f1(midX + hw * 0.7)},${f1(midY + 6)}`}
        fill="none"
        stroke={ink}
        strokeWidth={Math.max(1.1, sw * 0.48)}
        opacity="0.6"
      />
      {cuffColor && (
        <rect
          x={f1(midX - hw * 0.95)}
          y={f1(midY - 4)}
          width={f1(hw * 1.9)}
          height="7"
          rx="2"
          fill={cuffColor}
          stroke={ink}
          strokeWidth={sw * 0.65}
        />
      )}
    </g>
  );
}

/** Draws a spiral Bantu Knot */
function renderBantuKnot(
  key: string,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  shade: string,
  ink: string,
  sw: number
) {
  return (
    <g key={key}>
      <circle cx={f1(cx)} cy={f1(cy)} r={f1(r)} fill={fill} stroke={ink} strokeWidth={sw} />
      <path
        d={`M${f1(cx - r * 0.65)},${f1(cy + r * 0.25)} A${f1(r * 0.65)},${f1(r * 0.65)} 0 1 1 ${f1(cx + r * 0.55)},${f1(cy + r * 0.35)}`}
        fill="none"
        stroke={shade}
        strokeWidth={sw * 1.2}
        opacity="0.55"
      />
      <path
        d={`M${f1(cx - r * 0.5)},${f1(cy)} C${f1(cx - r * 0.5)},${f1(cy - r * 0.6)} ${f1(cx + r * 0.5)},${f1(cy - r * 0.6)} ${f1(cx + r * 0.45)},${f1(cy + r * 0.15)} C${f1(cx + r * 0.3)},${f1(cy + r * 0.55)} ${f1(cx - r * 0.2)},${f1(cy + r * 0.45)} ${f1(cx)},${f1(cy + r * 0.05)}`}
        fill="none"
        stroke={ink}
        strokeWidth={Math.max(1.2, sw * 0.62)}
      />
    </g>
  );
}

/* ============================================================
 * LAYER 1 — BACK HAIR (All 55+ catalog IDs with distinct silhouettes)
 * Authored in 200-centered head submodule space (crown ~94, temples 136..264, chin 256)
 * ============================================================ */
export function renderHairBack(ctx: HairRenderCtx) {
  const { c, uid, hair, sw, shadowScale } = ctx;
  const id = c.hairBack;
  if (!id || id === 'nenhum') return null;

  const { backFill, secCol, isSplit, ink } = resolveHairFills(ctx);
  const dy = (c.hairOffsetY ?? 0) * 1.1;
  const beadCol = c.hairSecondaryColor || '#EAB308';
  const tieCol = c.outfitAccent || '#EF4444';

  // --- SPECIAL MULTI-STRAND / PROCEDURAL STYLES (Braids, Locs, Bantu Knots, Waves, Afro Puffs) ---
  if (id === 'bantu_knots') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M128,170 C126,98 158,72 200,72 C242,72 274,98 272,170 C270,210 250,234 200,238 C150,234 130,210 128,170 Z"
          fill={backFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {renderBantuKnot('bk1', 124, 122, 22, backFill, hair.deep, ink, sw)}
        {renderBantuKnot('bk2', 276, 122, 22, backFill, hair.deep, ink, sw)}
        {renderBantuKnot('bk3', 150, 74, 24, backFill, hair.deep, ink, sw)}
        {renderBantuKnot('bk4', 250, 74, 24, backFill, hair.deep, ink, sw)}
        {renderBantuKnot('bk5', 200, 56, 25, backFill, hair.deep, ink, sw)}
        {renderBantuKnot('bk6', 124, 184, 19, backFill, hair.deep, ink, sw)}
        {renderBantuKnot('bk7', 276, 184, 19, backFill, hair.deep, ink, sw)}
      </g>
    );
  }

  if (id === 'nago_trancas') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M128,172 C126,98 158,70 200,70 C242,70 274,98 272,172 C270,214 252,238 200,242 C148,238 130,214 128,172 Z"
          fill={backFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {[-52, -32, -12, 12, 32, 52].map((ox, i) => (
          <path
            key={i}
            d={`M${200 + ox * 0.5},74 Q${200 + ox * 1.1},156 ${200 + ox * 0.9},242`}
            fill="none"
            stroke={hair.highlight}
            strokeWidth={Math.max(1.2, sw * 0.45)}
            opacity="0.34"
          />
        ))}
        {/* Short cornrow tail ends at nape */}
        {[-44, -22, 0, 22, 44].map((ox, i) =>
          renderBraidStrand(
            `nago_${i}`,
            200 + ox,
            228,
            200 + ox * 1.08,
            274,
            11,
            4,
            backFill,
            ink,
            sw * 0.85
          )
        )}
      </g>
    );
  }

  if (id === 'box_braids_curtas' || id === 'trancas_box' || id === 'fulani_braids' || id === 'twists_senegaleses') {
    const isLong = id === 'trancas_box';
    const isFulani = id === 'fulani_braids';
    const isTwists = id === 'twists_senegaleses';
    const botY = isLong ? 410 : isFulani || isTwists ? 344 : 292;
    const links = isLong ? 11 : isFulani || isTwists ? 8 : 6;
    const strandXs = [-72, -56, -40, -24, -8, 8, 24, 40, 56, 72];
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M122,170 C120,94 156,66 200,66 C244,66 280,94 278,170 C276,216 258,242 200,246 C142,242 124,216 122,170 Z"
          fill={backFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {strandXs.map((ox, i) => {
          const xTop = 200 + ox;
          const xBot = 200 + ox * (isLong ? 1.24 : 1.12);
          const yEnd = botY - Math.abs(ox) * 0.18 + (i % 2 === 0 ? 6 : -4);
          return renderBraidStrand(
            `bb_${i}`,
            xTop,
            148 + Math.abs(ox) * 0.3,
            xBot,
            yEnd,
            isTwists ? 13 : 12.5,
            links,
            isSplit && ox > 0 ? secCol : backFill,
            ink,
            sw * 0.85,
            isFulani ? beadCol : undefined
          );
        })}
      </g>
    );
  }

  if (id === 'dreads_curtos' || id === 'dreads' || id === 'dreads_longos' || id === 'freeform_locs') {
    const isShort = id === 'dreads_curtos';
    const isLong = id === 'dreads_longos';
    const isFreeform = id === 'freeform_locs';
    const botY = isLong ? 404 : isShort ? 276 : 338;
    const locs = [
      { ox: -74, w: 15, c: -16, dyEnd: -20 },
      { ox: -54, w: 16, c: -10, dyEnd: -6 },
      { ox: -34, w: 15, c: -5, dyEnd: 4 },
      { ox: -14, w: 16, c: -2, dyEnd: 8 },
      { ox: 14, w: 16, c: 2, dyEnd: 8 },
      { ox: 34, w: 15, c: 5, dyEnd: 4 },
      { ox: 54, w: 16, c: 10, dyEnd: -6 },
      { ox: 74, w: 15, c: 16, dyEnd: -20 },
    ];
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        <path
          d={
            isFreeform
              ? buildScallopedCloudPath(200, 148, 86, 84, 14, 14)
              : 'M120,168 C118,92 156,64 200,64 C244,64 282,92 280,168 C278,216 258,242 200,246 C142,242 122,216 120,168 Z'
          }
          fill={backFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {locs.map((l, i) =>
          renderLocStrand(
            `loc_${i}`,
            200 + l.ox,
            136 + Math.abs(l.ox) * 0.25,
            200 + l.ox + l.c,
            (150 + botY) * 0.5,
            200 + l.ox * (isLong ? 1.2 : 1.12),
            botY + l.dyEnd + (isFreeform && i % 2 === 0 ? -18 : 0),
            isFreeform ? l.w + (i % 3) * 3 : l.w,
            isSplit && l.ox > 0 ? secCol : backFill,
            ink,
            sw * 0.9,
            i === 1 || i === 6 ? beadCol : undefined
          )
        )}
      </g>
    );
  }

  if (id === 'trancas_duplas_longas' || id === 'tranca_longa' || id === 'viking') {
    const single = id === 'tranca_longa';
    const isViking = id === 'viking';
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M122,172 C120,96 156,68 200,68 C244,68 280,96 278,172 C276,218 258,244 200,248 C142,244 124,218 122,172 Z"
          fill={backFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {renderBraidStrand('tr_l', 132, 214, 118, 396, 26, 9, backFill, ink, sw, isViking ? '#D4AF37' : undefined)}
        {!single &&
          renderBraidStrand(
            'tr_r',
            268,
            214,
            282,
            396,
            26,
            9,
            isSplit ? secCol : backFill,
            ink,
            sw,
            isViking ? '#D4AF37' : undefined
          )}
      </g>
    );
  }

  if (id === 'afro_puff') {
    const puffPath = buildScallopedCloudPath(200, 42, 66, 52, 14, 12);
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        {/* Sleek base */}
        <path
          d="M126,170 C124,98 156,70 200,70 C244,70 276,98 274,170 C272,214 252,238 200,242 C148,238 128,214 126,170 Z"
          fill={backFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {/* High pineapple puff */}
        <path d={puffPath} fill={backFill} stroke={ink} strokeWidth={sw} />
        {renderCoilTexture(200, 42, 56, 44, 10, ink, hair.highlight, sw)}
        {/* Hair band */}
        <path
          d="M170,84 Q200,92 230,84 L228,94 Q200,102 172,94 Z"
          fill={tieCol}
          stroke={ink}
          strokeWidth={sw * 0.85}
        />
      </g>
    );
  }

  if (id === 'high_top_fade') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        {/* Clean faded lower sides */}
        <path
          d="M134,176 L132,126 L268,126 L266,176 L256,216 Q200,224 144,216 Z"
          fill={hair.midShade}
          stroke={ink}
          strokeWidth={sw}
        />
        {/* Iconic sculpted high-top box crown with coiled top edge */}
        <path
          d="M128,126 L124,62 Q144,50 164,56 Q182,46 200,54 Q218,46 236,56 Q256,50 276,62 L272,126 Z"
          fill={backFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {renderCoilTexture(200, 90, 64, 28, 10, ink, hair.highlight, sw)}
      </g>
    );
  }

  if (id === 'sponge_twists') {
    const spongePath = buildScallopedCloudPath(200, 128, 86, 76, 18, 14);
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        <path d={spongePath} fill={backFill} stroke={ink} strokeWidth={sw} />
        {renderCoilTexture(200, 122, 72, 62, 14, ink, hair.highlight, sw)}
      </g>
    );
  }

  if (id === 'afro_curto' || id === 'afro_definido' || id === 'afro' || id === 'afro_grande') {
    const rx = id === 'afro_grande' ? 132 : id === 'afro' ? 116 : id === 'afro_definido' ? 102 : 86;
    const ry = id === 'afro_grande' ? 120 : id === 'afro' ? 104 : id === 'afro_definido' ? 92 : 76;
    const cy = id === 'afro_grande' ? 136 : id === 'afro' ? 142 : 148;
    const lobes = id === 'afro_grande' ? 20 : id === 'afro' ? 18 : 16;
    const bump = id === 'afro_grande' ? 16 : 13;
    const afroPath = buildScallopedCloudPath(200, cy, rx, ry, lobes, bump);
    const clipId = `afroClip_${uid}`;
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        <defs>
          <clipPath id={clipId}>
            <path d={afroPath} />
          </clipPath>
        </defs>
        <path d={afroPath} fill={backFill} stroke="none" />
        {isSplit && (
          <path d={afroPath} clipPath={`url(#rightHalf_${uid})`} fill={secCol} stroke="none" />
        )}
        <g clipPath={`url(#${clipId})`}>
          {shadowScale > 0.08 && (
            <path
              d={`M${200 - rx - 20},${cy + ry * 0.25} Q200,${cy + ry * 0.65} ${200 + rx + 20},${cy + ry * 0.25} L${200 + rx + 20},${cy + ry + 30} L${200 - rx - 20},${cy + ry + 30} Z`}
              fill={hair.deep}
              opacity={Math.min(0.36, 0.24 * shadowScale)}
            />
          )}
          {renderCoilTexture(200, cy, rx * 0.88, ry * 0.88, id === 'afro_grande' ? 18 : 14, ink, hair.highlight, sw)}
        </g>
        <path d={afroPath} fill="none" stroke={ink} strokeWidth={sw} />
      </g>
    );
  }

  // --- STANDARD MASS RENDERER WITH CLIPPED CEL-SHADING & TEXTURE ---
  const renderMass = () => {
    // Close-cropped / waves / taper / undercut
    if (id === 'raspado_redondo' || id === 'taper_fade' || id === 'waves_360' || id === 'undercut') {
      return (
        <path d="M130,174 C128,100 158,72 200,72 C242,72 272,100 270,174 L260,222 Q200,232 140,222 Z" />
      );
    }

    // Spiky / Punk / Pixie Espetado
    if (id === 'espetado' || id === 'pixie_espetado') {
      return (
        <path d="M120,176 L90,150 L116,132 L94,100 L132,98 L142,60 L176,76 L200,50 L224,76 L258,60 L268,98 L306,100 L284,132 L310,150 L280,176 L292,208 L266,220 L272,250 L246,244 L234,268 L200,254 L166,268 L154,244 L128,250 L134,220 L108,208 Z" />
      );
    }

    // Coque Alto / Coque Bagunçado / Coques Duplos
    if (id === 'coque_alto' || id === 'coque_baguncado') {
      return (
        <g>
          <path d="M124,174 C122,98 156,68 200,68 C244,68 278,98 276,174 C274,218 254,242 200,246 C146,242 126,218 124,174 Z" />
          <path
            d={
              id === 'coque_baguncado'
                ? 'M162,74 C150,42 174,16 202,22 C230,16 254,42 238,74 Q200,84 162,74 Z'
                : 'M168,72 C164,34 182,18 200,18 C218,18 236,34 232,72 Z'
            }
          />
        </g>
      );
    }

    if (id === 'coques_duplos') {
      return (
        <g>
          <path d="M124,174 C122,98 156,68 200,68 C244,68 278,98 276,174 C274,218 254,242 200,246 C146,242 126,218 124,174 Z" />
          <circle cx="132" cy="78" r="34" />
          <circle cx="268" cy="78" r="34" />
        </g>
      );
    }

    // Ponytails (High / Low / Side / Braided)
    if (id === 'rabo_alto' || id === 'rabo_baixo' || id === 'rabo_lateral' || id === 'rabo_trancado') {
      const isSide = id === 'rabo_lateral';
      const isHigh = id === 'rabo_alto';
      return (
        <g>
          <path d="M124,172 C122,98 156,68 200,68 C244,68 278,98 276,172 C274,216 254,242 200,246 C146,242 126,216 124,172 Z" />
          {isHigh ? (
            <path d="M180,68 C160,34 218,18 252,48 C294,84 316,172 296,264 C284,234 282,194 274,158 C264,116 244,82 216,74 Z" />
          ) : isSide ? (
            <path d="M262,184 C296,196 322,248 312,324 C304,358 290,382 276,392 C272,352 274,312 262,276 C252,246 244,214 252,192 Z" />
          ) : (
            <path d="M150,218 C124,244 114,296 126,356 C134,388 154,412 200,418 C246,412 266,388 274,356 C286,296 276,244 250,218 Z" />
          )}
        </g>
      );
    }

    // Twin tails / Maria-Chiquinha
    if (id === 'maria_chiquinha') {
      return (
        <g>
          <path d="M124,174 C122,98 156,68 200,68 C244,68 278,98 276,174 C274,218 256,244 200,248 C144,244 126,218 124,174 Z" />
          <path d="M128,136 C86,126 60,164 68,224 C74,264 58,324 76,374 C94,352 108,320 112,276 C116,236 126,188 134,158 Z" />
          <path d="M272,136 C314,126 340,164 332,224 C326,264 342,324 324,374 C306,352 292,320 288,276 C284,236 274,188 266,158 Z" />
        </g>
      );
    }

    // Curly 3A-3C styles (distinct bouncy spiral clusters)
    if (id === 'cacheado_curto' || id === 'cachos' || id === 'cacheado_ombro' || id === 'cacheado_volumoso' || id === 'cachos_cascata') {
      const botY = id === 'cachos_cascata' ? 416 : id === 'cacheado_volumoso' ? 378 : id === 'cacheado_ombro' ? 326 : id === 'cachos' ? 298 : 254;
      const spread = id === 'cacheado_volumoso' || id === 'cachos_cascata' ? 108 : id === 'cacheado_curto' ? 84 : 96;
      return (
        <path
          d={`M${200 - spread + 10},172 C${200 - spread - 12},128 ${200 - spread + 4},72 200,60 C${200 + spread - 4},72 ${200 + spread + 12},128 ${200 + spread - 10},172 C${200 + spread + 14},210 ${200 + spread - 6},246 ${200 + spread + 8},${f1(botY * 0.78)} C${200 + spread + 10},${f1(botY - 12)} ${200 + spread - 18},${f1(botY + 14)} ${200 + spread * 0.56},${f1(botY)} C${200 + spread * 0.34},${f1(botY + 18)} ${200 + 10},${f1(botY + 14)} 200,${f1(botY - 2)} C${200 - 10},${f1(botY + 14)} ${200 - spread * 0.34},${f1(botY + 18)} ${200 - spread * 0.56},${f1(botY)} C${200 - spread + 18},${f1(botY + 14)} ${200 - spread - 10},${f1(botY - 12)} ${200 - spread - 8},${f1(botY * 0.78)} C${200 - spread + 6},246 ${200 - spread - 14},210 ${200 - spread + 10},172 Z`}
        />
      );
    }

    // Wolf Cut / Mullet / Shag
    if (id === 'wolfcut' || id === 'mullet' || id === 'shag_curto') {
      const botY = id === 'shag_curto' ? 292 : id === 'mullet' ? 356 : 338;
      return (
        <path
          d={`M114,174 C106,92 150,60 200,60 C250,60 294,92 286,174 L304,226 L282,238 L302,${f1(botY - 38)} L274,${f1(botY - 26)} L266,${f1(botY)} L238,${f1(botY - 20)} L224,${f1(botY + 8)} L200,${f1(botY - 10)} L176,${f1(botY + 8)} L162,${f1(botY - 20)} L134,${f1(botY)} L126,${f1(botY - 26)} L98,${f1(botY - 38)} L118,238 L96,226 Z`}
        />
      );
    }

    // Long straight / layered / V-cut / wavy
    if (id === 'longo_liso' || id === 'longo_camadas' || id === 'longo_v' || id === 'longo_ondulado') {
      if (id === 'longo_ondulado') {
        return (
          <path d="M110,174 C108,90 152,60 200,60 C248,60 292,90 290,174 C300,232 282,282 298,336 C308,378 294,420 272,442 L248,420 L232,446 Q200,432 168,446 L152,420 L128,442 C106,420 92,378 102,336 C118,282 100,232 110,174 Z" />
        );
      }
      if (id === 'longo_v') {
        return (
          <path d="M112,174 C110,90 152,60 200,60 C248,60 290,90 288,174 C292,250 288,334 268,402 L200,456 L132,402 C112,334 108,250 112,174 Z" />
        );
      }
      return (
        <path d="M110,174 C108,90 152,60 200,60 C248,60 292,90 290,174 C296,248 296,340 284,424 L256,408 L244,434 L200,420 L156,434 L144,408 L116,424 C104,340 104,248 110,174 Z" />
      );
    }

    // Asymmetric
    if (id === 'assimetrico') {
      return (
        <path d="M114,174 C110,92 152,62 200,62 C248,62 290,92 286,174 C290,224 282,258 264,274 L232,268 L178,304 L144,348 C118,312 108,244 114,174 Z" />
      );
    }

    // Flipped-ends Chanel / Bob / Pixie / Medium
    if (id === 'chanel_pontas') {
      return (
        <path d="M114,174 C110,92 152,62 200,62 C248,62 290,92 286,174 C288,218 298,256 314,274 C290,280 264,272 246,282 Q200,276 154,282 C136,272 110,280 86,274 C102,256 112,218 114,174 Z" />
      );
    }

    if (id === 'bob' || id === 'chanel_arredondado') {
      return (
        <path d="M112,174 C108,90 152,60 200,60 C248,60 292,90 288,174 C288,226 272,268 242,278 Q200,286 158,278 C128,268 112,226 112,174 Z" />
      );
    }

    if (id === 'medio' || id === 'ondulado_medio' || id === 'repicado_medio') {
      return (
        <path d="M112,174 C108,92 152,62 200,62 C248,62 292,92 288,174 C296,232 290,286 278,334 L252,320 L238,342 Q200,328 162,342 L148,320 L122,334 C110,286 104,232 112,174 Z" />
      );
    }

    // Short / Pixie / Classic short
    return (
      <path d="M118,174 C114,94 154,64 200,64 C246,64 286,94 282,174 C282,214 270,248 248,264 L232,252 L218,268 Q200,260 182,268 L168,252 L152,264 C130,248 118,214 118,174 Z" />
    );
  };

  const clipId = `hairBackClip_${uid}`;
  const isWaves = id === 'waves_360';
  const isCurly = id.includes('cach');

  return (
    <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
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
      <g clipPath={`url(#${clipId})`} pointerEvents="none">
        {shadowScale > 0.08 && (
          <path
            d="M70,224 C140,260 260,260 330,224 L330,470 L70,470 Z"
            fill={hair.deep}
            opacity={Math.min(0.34, 0.24 * shadowScale)}
          />
        )}
        {isWaves && (
          <g fill="none" stroke={ink} strokeWidth={Math.max(1.2, sw * 0.5)} opacity="0.45">
            {[94, 110, 126, 142].map((wy) => (
              <path key={wy} d={`M132,${wy} Q166,${wy - 10} 200,${wy} Q234,${wy - 10} 268,${wy}`} />
            ))}
          </g>
        )}
        {isCurly && (
          <g fill="none" stroke={ink} strokeWidth={Math.max(1.2, sw * 0.5)} opacity="0.4">
            <path d="M126,232 C116,254 134,274 126,296 M274,232 C284,254 266,274 274,296" />
            <path d="M148,266 C138,292 158,314 148,340 M252,266 C262,292 242,314 252,340" />
          </g>
        )}
      </g>
      <g fill="none" stroke={ink} strokeWidth={sw}>
        {renderMass()}
      </g>
    </g>
  );
}

/* ============================================================
 * LAYER 3 — FRONT HAIR / BANGS (Distinct illustrated shapes for every style)
 * ============================================================ */
export function renderHairFront(ctx: HairRenderCtx) {
  const { c, uid, hair, sw, shadowScale } = ctx;
  const id = c.hairFront;
  if (!id || id === 'nenhum') return null;

  const { mainFill, secCol, isSplit, ink } = resolveHairFills(ctx);
  const dy = (c.hairOffsetY ?? 0) * 1.1;
  const beadCol = c.hairSecondaryColor || '#EAB308';

  // --- SPECIAL TEXTURED FRONT STYLES ---
  if (id === 'baby_hair') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M126,160 C124,94 158,68 200,68 C242,68 276,94 274,160 Q238,118 200,114 Q162,118 126,160 Z"
          fill={mainFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {/* Delicate stylized baby hairs / edges swoops along the forehead */}
        <g fill="none" stroke={ink} strokeWidth={Math.max(1.6, sw * 0.72)}>
          <path d="M138,144 C144,126 160,124 166,136" />
          <path d="M168,124 C178,112 192,114 196,124" />
          <path d="M232,124 C222,112 208,114 204,124" />
          <path d="M262,144 C256,126 240,124 234,136" />
        </g>
      </g>
    );
  }

  if (id === 'box_braids_frente' || id === 'fulani_frontal' || id === 'twists_frente' || id === 'dreads_frente' || id === 'locs_curtos_frente') {
    const isLoc = id === 'dreads_frente' || id === 'locs_curtos_frente';
    const isShort = id === 'locs_curtos_frente';
    const isFulani = id === 'fulani_frontal';
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        {/* Braided crown cap */}
        <path
          d="M124,158 C122,90 156,64 200,64 C244,64 278,90 276,158 Q238,116 200,112 Q162,116 124,158 Z"
          fill={mainFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {[-52, -32, -12, 12, 32, 52].map((ox, i) =>
          isLoc
            ? renderLocStrand(
                `floc_${i}`,
                200 + ox,
                104,
                200 + ox * 1.12,
                isShort ? 132 : 156,
                200 + ox * 1.18,
                isShort ? 154 + Math.abs(ox) * 0.25 : 194 + Math.abs(ox) * 0.2,
                13,
                isSplit && ox > 0 ? secCol : mainFill,
                ink,
                sw * 0.85,
                i === 0 || i === 5 ? beadCol : undefined
              )
            : renderBraidStrand(
                `fbr_${i}`,
                200 + ox,
                102,
                200 + ox * 1.15,
                isFulani ? 196 : 178 + Math.abs(ox) * 0.2,
                11,
                5,
                isSplit && ox > 0 ? secCol : mainFill,
                ink,
                sw * 0.8,
                isFulani ? beadCol : undefined
              )
        )}
      </g>
    );
  }

  if (id === 'nago_frontal' || id === 'tranca_tiara') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M124,158 C122,90 156,64 200,64 C244,64 278,90 276,158 Q238,118 200,114 Q162,118 124,158 Z"
          fill={mainFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {id === 'tranca_tiara' ? (
          <g>
            {[-48, -32, -16, 0, 16, 32, 48].map((ox, i) => (
              <ellipse
                key={i}
                cx={200 + ox}
                cy={102 + Math.abs(ox) * 0.36}
                rx="11"
                ry="7"
                transform={`rotate(${ox * 0.4} ${200 + ox} ${102 + Math.abs(ox) * 0.36})`}
                fill={mainFill}
                stroke={ink}
                strokeWidth={sw * 0.85}
              />
            ))}
          </g>
        ) : (
          <g fill="none" stroke={hair.highlight} strokeWidth={Math.max(1.2, sw * 0.5)} opacity="0.45">
            {[-40, -20, 0, 20, 40].map((ox, i) => (
              <path key={i} d={`M${200 + ox * 0.65},68 Q${200 + ox},92 ${200 + ox * 1.15},120`} />
            ))}
          </g>
        )}
      </g>
    );
  }

  const renderBangs = () => {
    // Buzz / Fade / Afro line-up
    if (id === 'buzz' || id === 'afro_linha') {
      return (
        <path d="M128,154 C126,92 158,68 200,68 C242,68 274,92 272,154 L262,126 L138,126 Z" />
      );
    }

    // Sponge / Nudred / Curly-Afro 4C bangs
    if (id === 'sponge_frente' || id === 'afro_franja' || id === 'cachinhos' || id === 'franja_enrolada' || id === 'cachos_franja') {
      const low = id === 'cachos_franja' || id === 'afro_franja' ? 174 : 156;
      return (
        <path
          d={`M116,166 C110,92 152,58 200,58 C248,58 290,92 284,166 C276,${low + 8} 258,${low + 10} 248,${low - 4} C240,${low + 12} 220,${low + 10} 212,${low - 6} C202,${low + 10} 184,${low + 10} 176,${low - 6} C166,${low + 10} 148,${low + 12} 140,${low - 4} C130,${low + 10} 122,${low + 8} 116,166 Z`}
        />
      );
    }

    // Straight / Blunt / Hime / Micro Arched
    if (id === 'reta' || id === 'hime' || id === 'arco') {
      const yB = id === 'arco' ? 142 : 168;
      return (
        <path
          d={`M118,166 C116,90 154,60 200,60 C246,60 284,90 282,166 L266,${yB + 8} L254,${yB - 14} L236,${yB + 2} L222,${yB - 14} L206,${yB + 4} L194,${yB + 4} L178,${yB - 14} L164,${yB + 2} L146,${yB - 14} L134,${yB + 8} Z`}
        />
      );
    }

    // Curtain / Center-part / Curly curtain
    if (id === 'cortina' || id === 'cortina_curta' || id === 'cachos_cortina' || id === 'repartida') {
      const drop = id === 'cortina_curta' ? 196 : 238;
      return (
        <path
          d={`M116,174 C114,90 154,60 200,60 C246,60 286,90 284,174 C280,204 268,${drop - 12} 254,${drop} C252,202 246,158 218,122 Q200,104 182,122 C154,158 148,202 146,${drop} C132,${drop - 12} 120,204 116,174 Z`}
        />
      );
    }

    // Side-swept Left / Right / Emo / Asymmetric
    if (id === 'lateral_esq' || id === 'lateral_dir' || id === 'emo' || id === 'mista' || id === 'franja_lateral_suave') {
      const flip = id === 'lateral_dir';
      return (
        <path
          transform={flip ? 'translate(400,0) scale(-1,1)' : undefined}
          d={
            id === 'emo'
              ? 'M116,176 C114,90 154,60 200,60 C246,60 286,90 284,176 C282,204 268,224 256,232 C256,192 246,144 220,126 C188,162 156,194 128,214 C122,200 118,188 116,176 Z'
              : 'M118,174 C116,90 154,60 200,60 C246,60 286,90 284,174 C280,204 266,226 252,234 C254,198 244,160 220,144 C194,166 164,176 142,166 C138,194 138,214 146,230 C130,218 120,198 118,174 Z'
          }
        />
      );
    }

    // Slicked back / Pompadour / Widow's peak / Spiky
    if (id === 'penteado_tras' || id === 'entradas_marcadas' || id === 'topete' || id === 'topete_baguncado' || id === 'espetada') {
      if (id === 'topete' || id === 'topete_baguncado') {
        return (
          <path d="M122,168 C118,92 144,44 202,42 C258,40 286,86 278,168 L262,150 Q232,102 184,106 Q152,112 138,150 Z" />
        );
      }
      return (
        <path d="M122,172 C120,92 156,62 200,62 C244,62 280,92 278,172 L262,190 L252,144 L236,128 L220,144 L204,120 L188,142 L172,124 L156,144 L142,134 L136,190 Z" />
      );
    }

    // Center lock / V-bangs / Heart bangs / Hook bangs / Wispy
    if (id === 'mecha_central' || id === 'curta_v' || id === 'franja_coracao') {
      return (
        <path d="M118,172 C116,90 154,60 200,60 C246,60 284,90 282,172 C278,198 266,214 254,222 L248,148 Q226,136 212,148 L200,192 L188,148 Q174,136 152,148 L146,222 C134,214 122,198 118,172 Z" />
      );
    }

    // Default: lush organic layered indie bangs (desfiada, baguncada, ondas, franja_pluma, franja_rala, etc.)
    return (
      <path d="M114,174 C112,88 152,58 200,58 C248,58 288,88 286,174 C284,206 274,230 258,242 C258,214 256,182 250,152 C244,160 234,164 226,154 C222,166 212,174 204,176 C206,164 206,152 202,140 C196,156 186,168 176,172 C178,158 178,146 174,136 C166,150 156,158 148,154 C144,182 142,214 142,242 C126,230 116,206 114,174 Z" />
    );
  };

  const clipId = `hairFrontClip_${uid}`;
  const shineOp = Math.min(0.68, 0.24 + (c.hairShine ?? 0) * 0.52);

  return (
    <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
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
        {shadowScale > 0.08 && (
          <path
            d="M110,164 Q200,150 290,164 L290,256 L110,256 Z"
            fill={hair.midShade}
            opacity={Math.min(0.42, 0.28 * shadowScale)}
            stroke="none"
          />
        )}
        {/* Glossy illustrated crown highlight ribbon */}
        <path
          d="M138,118 C156,94 182,86 200,88 C218,86 244,94 262,118 C242,106 220,100 200,102 C180,100 158,106 138,118 Z"
          fill={hair.highlight}
          opacity={shineOp}
          stroke="none"
        />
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

/* ============================================================
 * LAYER 2 — FACE-FRAMING SIDE LOCKS (Distinct silhouettes per style)
 * ============================================================ */
export function renderHairSide(ctx: HairRenderCtx) {
  const { c, uid, hair, sw } = ctx;
  const id = c.hairSide;
  if (!id || id === 'nenhum') return null;

  const { mainFill, secCol, isSplit, ink } = resolveHairFills(ctx);
  const dy = (c.hairOffsetY ?? 0) * 1.1;
  const beadCol = c.hairSecondaryColor || '#EAB308';

  if (id === 'undercut_raspado') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} opacity="0.55">
        <path d="M126,154 L138,154 L136,194 L124,186 Z" fill={hair.midShade} stroke={ink} strokeWidth={sw * 0.7} />
        <path d="M274,154 L262,154 L264,194 L276,186 Z" fill={hair.midShade} stroke={ink} strokeWidth={sw * 0.7} />
      </g>
    );
  }

  if (id === 'baby_hair_lat') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} fill="none" stroke={ink} strokeWidth={sw * 0.8} strokeLinecap="round">
        <path d="M132,162 C126,174 132,188 140,192 M134,174 C128,186 134,196 142,198" />
        <path d="M268,162 C274,174 268,188 260,192 M266,174 C272,186 266,196 258,198" />
      </g>
    );
  }

  if (id === 'afro_lateral') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} fill={mainFill} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <path d={buildScallopedCloudPath(122, 188, 22, 36, 8, 6)} />
        <path d={buildScallopedCloudPath(278, 188, 22, 36, 8, 6)} fill={isSplit ? secCol : mainFill} />
      </g>
    );
  }

  if (id === 'trancas' || id === 'fulani_lat' || id === 'twists_lat' || id === 'tranca_dupla_contas') {
    const hasBead = id === 'fulani_lat' || id === 'tranca_dupla_contas';
    const w = id === 'tranca_dupla_contas' ? 16 : 12;
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        {renderBraidStrand('sl', 128, 152, 126, 308, w, 7, mainFill, ink, sw * 0.85, hasBead ? beadCol : undefined)}
        {renderBraidStrand('sr', 272, 152, 274, 308, w, 7, isSplit ? secCol : mainFill, ink, sw * 0.85, hasBead ? beadCol : undefined)}
      </g>
    );
  }

  if (id === 'dreads_lat') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        {renderLocStrand('dl_l', 128, 150, 118, 232, 126, 314, 15, mainFill, ink, sw * 0.85, beadCol)}
        {renderLocStrand('dl_r', 272, 150, 282, 232, 274, 314, 15, isSplit ? secCol : mainFill, ink, sw * 0.85, beadCol)}
      </g>
    );
  }

  if (id === 'enrolado' || id === 'cachos_longos_lat' || id === 'espiral_lateral') {
    const long = id !== 'enrolado';
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} fill={mainFill} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <path
          d={
            long
              ? 'M126,154 C108,176 138,196 116,222 C102,244 134,264 118,296 C112,312 126,326 136,316 C148,294 130,270 144,244 C154,220 132,192 146,162 Z'
              : 'M126,154 C110,174 136,196 118,224 C112,242 126,256 136,246 C146,228 134,204 146,162 Z'
          }
        />
        <path
          fill={isSplit ? secCol : mainFill}
          d={
            long
              ? 'M274,154 C292,176 262,196 284,222 C298,244 266,264 282,296 C288,312 274,326 264,316 C252,294 270,270 256,244 C246,220 268,192 254,162 Z'
              : 'M274,154 C290,174 264,196 282,224 C288,242 274,256 264,246 C254,228 266,204 254,162 Z'
          }
        />
      </g>
    );
  }

  if (id === 'hime' || id === 'hime_curto') {
    const yBot = id === 'hime_curto' ? 236 : 272;
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} fill={mainFill} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <path d={`M122,150 L118,${yBot} L144,${yBot} L146,156 Z`} />
        <path d={`M278,150 L282,${yBot} L256,${yBot} L254,156 Z`} fill={isSplit ? secCol : mainFill} />
      </g>
    );
  }

  const isLong = id === 'longo' || id === 'ondulado_lat' || id === 'mecha_listrada' || id === 'assimetrico' || id === 'assimetrico_unico_longo';
  const isSingle = id === 'mecha_unica' || id === 'assimetrico_unico_longo';
  const tipL = isLong ? 330 : 256;
  const tipR = id === 'assimetrico' ? 248 : tipL;

  return (
    <g
      transform={dy ? `translate(0,${dy})` : undefined}
      fill={mainFill}
      stroke={ink}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={`M124,152 C112,188 114,228 ${isLong ? 122 : 130},${tipL} C144,${tipL - 24} 148,202 144,160 Z`} />
      {!isSingle && (
        <path
          fill={isSplit ? secCol : mainFill}
          d={`M276,152 C288,188 286,228 ${isLong ? 278 : 270},${tipR} C256,${tipR - 24} 252,202 256,160 Z`}
        />
      )}
    </g>
  );
}

/* ============================================================
 * LAYER 4 — TOP / AHOGE / BUNS / PUFFS
 * ============================================================ */
export function renderHairAhoge(ctx: HairRenderCtx) {
  const { c, hair, sw } = ctx;
  const id = c.hairTop && c.hairTop !== 'nenhum' ? c.hairTop : c.hairAhoge;
  if (!id || id === 'nenhum') return null;

  const { mainFill, ink } = resolveHairFills(ctx);
  const dy = (c.hairOffsetY ?? 0) * 1.1;
  const tieCol = c.outfitAccent || '#EF4444';

  return (
    <g
      transform={dy ? `translate(0,${dy})` : undefined}
      fill={mainFill}
      stroke={ink}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id === 'afro_puff_duplo' || id === 'maria_chiquinha_cacheada' ? (
        <g>
          <path d={buildScallopedCloudPath(122, 66, 40, 36, 12, 8)} />
          <path d={buildScallopedCloudPath(278, 66, 40, 36, 12, 8)} />
          {renderCoilTexture(122, 66, 30, 26, 6, ink, hair.highlight, sw)}
          {renderCoilTexture(278, 66, 30, 26, 6, ink, hair.highlight, sw)}
        </g>
      ) : id === 'afro_puff_topo' ? (
        <g>
          <path d={buildScallopedCloudPath(200, 34, 52, 42, 14, 10)} />
          {renderCoilTexture(200, 34, 42, 32, 8, ink, hair.highlight, sw)}
          <rect x="176" y="66" width="48" height="9" rx="4" fill={tieCol} />
        </g>
      ) : id === 'bantu_topo' ? (
        <g>
          {renderBantuKnot('bt1', 156, 64, 20, mainFill, hair.deep, ink, sw)}
          {renderBantuKnot('bt2', 200, 50, 22, mainFill, hair.deep, ink, sw)}
          {renderBantuKnot('bt3', 244, 64, 20, mainFill, hair.deep, ink, sw)}
        </g>
      ) : id === 'locs_pineapple' ? (
        <g>
          {[-34, -18, 0, 18, 34].map((ox, i) =>
            renderLocStrand(
              `lp_${i}`,
              200 + ox * 0.35,
              72,
              200 + ox * 1.1,
              32,
              200 + ox * 1.7,
              64 + Math.abs(ox) * 0.4,
              13,
              mainFill,
              ink,
              sw * 0.85
            )
          )}
          <rect x="178" y="64" width="44" height="9" rx="4" fill={tieCol} />
        </g>
      ) : id === 'coques_trancados' ? (
        <g>
          {renderBantuKnot('ct1', 132, 70, 28, mainFill, hair.deep, ink, sw)}
          {renderBantuKnot('ct2', 268, 70, 28, mainFill, hair.deep, ink, sw)}
        </g>
      ) : id === 'meio_coque' || id === 'coque_baguncado' ? (
        <g>
          <path d="M168,70 C162,32 184,18 200,20 C216,18 238,32 232,70 Z" />
          <path d="M180,38 Q200,28 220,38" fill="none" stroke={ink} strokeWidth={sw * 0.65} opacity="0.55" />
        </g>
      ) : id === 'coque_lateral' ? (
        <circle cx="268" cy="76" r="28" />
      ) : id === 'duplo' ? (
        <g>
          <path d="M196,72 C184,38 208,18 230,36 C214,38 208,54 210,72 Z" />
          <path d="M198,74 C186,48 164,34 152,52 C166,52 178,60 184,74 Z" />
        </g>
      ) : id === 'coracao' ? (
        <path d="M200,72 C174,56 174,24 200,38 C226,24 226,56 200,72 Z" fill="none" strokeWidth={sw * 1.5} />
      ) : id === 'raio' ? (
        <path d="M198,72 L188,46 L204,48 L194,20 L216,52 L202,52 L212,72 Z" />
      ) : id === 'folha' ? (
        <g>
          <path d="M200,72 Q200,50 200,40" fill="none" stroke="#15803D" strokeWidth={sw * 1.2} />
          <path d="M200,44 C184,36 184,22 200,28 C216,22 216,36 200,44 Z" fill="#22C55E" stroke="#14532D" />
        </g>
      ) : id === 'espiga' || id === 'coroa_desfiada' ? (
        <path d="M172,72 L180,38 L194,58 L204,26 L214,56 L230,40 L226,72 Z" />
      ) : (
        <path d="M196,74 C188,42 212,24 234,40 C216,44 210,58 212,74 Z" />
      )}
    </g>
  );
}

/* ============================================================
 * CUSTOM HAIR CREATOR RENDERERS (Modular Extras + Drawn/Stamped Strands)
 * ============================================================ */

/** Converts a polyline into a smooth tapered organic hair ribbon path */
function buildTaperedRibbonPath(pts: Array<{ x: number; y: number }>, baseWidth: number): string {
  if (pts.length < 2) return '';
  const leftSide: Array<{ x: number; y: number }> = [];
  const rightSide: Array<{ x: number; y: number }> = [];
  const n = pts.length;

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.max(0.001, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    // Taper gently at the tip (t -> 1), slightly fuller near root
    const t = i / Math.max(1, n - 1);
    const profile = Math.sin(Math.min(1, t * 0.85 + 0.15) * Math.PI * 0.5) * (1 - t * 0.82);
    const hw = Math.max(1.2, baseWidth * 0.5 * (0.28 + profile));
    leftSide.push({ x: p.x + nx * hw, y: p.y + ny * hw });
    rightSide.push({ x: p.x - nx * hw, y: p.y - ny * hw });
  }

  const start = leftSide[0];
  const segs: string[] = [`M${f1(start.x)},${f1(start.y)}`];
  for (let i = 1; i < n; i++) {
    segs.push(`L${f1(leftSide[i].x)},${f1(leftSide[i].y)}`);
  }
  const tip = pts[n - 1];
  segs.push(`L${f1(tip.x)},${f1(tip.y)}`);
  for (let i = n - 1; i >= 0; i--) {
    segs.push(`L${f1(rightSide[i].x)},${f1(rightSide[i].y)}`);
  }
  segs.push('Z');
  return segs.join(' ');
}

/** Renders user-drawn freehand hair strands & stamped hair modules on 'back' or 'front' layer */
export function renderCustomHairStrands(ctx: HairRenderCtx, layer: 'back' | 'front') {
  const { c, hair, sw } = ctx;
  const strands = (c.customHairStrands ?? []).filter((s) => s.layer === layer);
  if (strands.length === 0) return null;

  const renderOne = (s: CustomHairStrand, mirrored: boolean) => {
    const customRamp = s.color ? makeHairRamp(s.color, c.outlineColor) : hair;
    const fill = customRamp.base;
    const ink = customRamp.ink;
    const key = mirrored ? `${s.id}_mir` : s.id;

    if (s.kind === 'freehand' && s.points && s.points.length >= 2) {
      const pts = mirrored
        ? s.points.map((p: { x: number; y: number }) => ({ x: 400 - p.x, y: p.y }))
        : s.points;
      const d = buildTaperedRibbonPath(pts, s.width || 18);
      return (
        <path
          key={key}
          d={d}
          fill={fill}
          stroke={ink}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }

    const cx = mirrored ? 400 - (s.x ?? 200) : s.x ?? 200;
    const cy = s.y ?? 140;
    const sc = s.scale ?? 1;
    const rot = mirrored ? -(s.rotation ?? 0) : s.rotation ?? 0;
    const xf = `translate(${f1(cx)},${f1(cy)}) rotate(${f1(rot)}) scale(${mirrored ? -sc : sc},${sc})`;

    return (
      <g key={key} transform={xf} strokeLinecap="round" strokeLinejoin="round">
        {s.kind === 'coil' && (
          <g>
            <path d={buildScallopedCloudPath(0, 0, 28, 26, 10, 6)} fill={fill} stroke={ink} strokeWidth={sw} />
            {renderCoilTexture(0, 0, 20, 18, 5, ink, customRamp.highlight, sw)}
          </g>
        )}
        {s.kind === 'puff' && (
          <g>
            <path d={buildScallopedCloudPath(0, 0, 36, 32, 12, 8)} fill={fill} stroke={ink} strokeWidth={sw} />
            {renderCoilTexture(0, 0, 26, 22, 6, ink, customRamp.highlight, sw)}
          </g>
        )}
        {s.kind === 'braid' &&
          renderBraidStrand(`${key}_st`, 0, -40, 0, 44, 14, 5, fill, ink, sw * 0.85)}
        {s.kind === 'curl' && (
          <path
            d="M-8,-36 C-22,-18 14,-4 -12,18 C-22,30 -4,44 6,36 C18,22 -4,6 14,-14 C20,-26 6,-40 -8,-36 Z"
            fill={fill}
            stroke={ink}
            strokeWidth={sw}
          />
        )}
        {s.kind === 'lock' && (
          <path
            d="M-12,-34 C-18,-8 -14,22 -2,44 C10,20 18,-6 12,-34 Q0,-40 -12,-34 Z"
            fill={fill}
            stroke={ink}
            strokeWidth={sw}
          />
        )}
      </g>
    );
  };

  return (
    <g data-export-part={`custom_hair_${layer}`}>
      {strands.map((s) => (
        <g key={s.id}>
          {renderOne(s, false)}
          {s.mirror && renderOne(s, true)}
        </g>
      ))}
    </g>
  );
}

/** Renders modular mix-and-match hair extras (up to 3) with per-piece transform & color */
export function renderCustomHairExtras(ctx: HairRenderCtx, layer: 'back' | 'front') {
  const { c, hair, sw } = ctx;
  const extras = (c.customHairExtras ?? []).filter((ex) => ex.layer === layer && ex.styleId !== 'nenhum');
  if (extras.length === 0) return null;

  return (
    <g data-export-part={`custom_hair_extras_${layer}`}>
      {extras.map((ex: CustomHairExtra) => {
        const ramp = ex.color ? makeHairRamp(ex.color, c.outlineColor) : hair;
        const sx = (ex.sx ?? 1) * (ex.flipX ? -1 : 1);
        const sy = ex.sy ?? 1;
        const xf = `translate(${f1(200 + (ex.dx ?? 0))},${f1(120 + (ex.dy ?? 0))}) rotate(${f1(ex.rot ?? 0)}) scale(${f1(sx)},${f1(sy)}) translate(-200,-120)`;
        const subCtx: HairRenderCtx = {
          ...ctx,
          hair: ramp,
          c: {
            ...c,
            hairTop: ex.styleId,
            hairAhoge: ex.styleId,
            hairColorMode: 'solido',
          },
        };
        return (
          <g key={ex.id} transform={xf}>
            {renderHairAhoge(subCtx)}
          </g>
        );
      })}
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
