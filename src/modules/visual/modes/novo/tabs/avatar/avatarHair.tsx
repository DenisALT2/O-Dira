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
    // Close-cropped / waves / taper / undercut / fade geométrico
    if (id === 'fade_geometrico') {
      return (
        <g>
          <path d="M126,162 C124,90 156,64 200,64 C244,64 276,90 274,162 L266,204 Q200,214 134,204 Z" />
          <path d="M132,146 L146,136 L142,154 L156,144" fill="none" stroke={ctx.skin.base} strokeWidth={sw * 1.15} />
          <path d="M268,146 L254,136 L258,154 L244,144" fill="none" stroke={ctx.skin.base} strokeWidth={sw * 1.15} />
        </g>
      );
    }
    if (id === 'coques_afro_baixos') {
      return (
        <g>
          <path d="M124,174 C122,98 156,68 200,68 C244,68 278,98 276,174 C274,218 254,242 200,246 C146,242 126,218 124,174 Z" />
          <path d={buildScallopedCloudPath(112, 224, 34, 32, 10, 8)} />
          <path d={buildScallopedCloudPath(288, 224, 34, 32, 10, 8)} />
        </g>
      );
    }
    if (id === 'flat_twists') {
      return (
        <g>
          <path d="M122,172 C120,94 154,66 200,66 C246,66 280,94 278,172 C276,222 254,248 200,254 C146,248 124,222 122,172 Z" />
          <path d="M144,86 C140,136 142,188 152,238 M172,74 C170,132 172,190 176,244 M200,70 L200,248 M228,74 C230,132 228,190 224,244 M256,86 C260,136 258,188 248,238" fill="none" stroke={hair.deep} strokeWidth={sw * 0.9} />
        </g>
      );
    }
    if (id === 'wicks_locs') {
      return (
        <g>
          <path d="M118,170 C114,90 152,60 200,60 C248,60 286,90 282,170 Z" />
          <path d="M114,168 C94,202 88,256 102,302 C114,312 132,306 136,286 L140,180 Z" />
          <path d="M142,184 C132,236 132,292 146,338 C160,348 176,340 178,318 L178,196 Z" />
          <path d="M258,184 C268,236 268,292 254,338 C240,348 224,340 222,318 L222,196 Z" />
          <path d="M286,168 C306,202 312,256 298,302 C286,312 268,306 264,286 L260,180 Z" />
        </g>
      );
    }
    if (id === 'passion_twists') {
      return (
        <path d="M110,174 C104,90 148,58 200,58 C252,58 296,90 290,174 C308,218 290,264 304,312 C312,356 294,400 274,426 C258,410 250,434 232,438 C216,426 206,442 200,432 C194,442 184,426 168,438 C150,434 142,410 126,426 C106,400 88,356 96,312 C110,264 92,218 110,174 Z" />
      );
    }
    if (id === 'boho_braids') {
      return (
        <g>
          <path d="M112,174 C108,90 150,60 200,60 C250,60 292,90 288,174 C298,242 296,326 284,412 L264,432 L250,404 L232,438 L212,410 L200,440 L188,410 L168,438 L150,404 L136,432 L116,412 C104,326 102,242 112,174 Z" />
          <path d="M108,286 C90,308 110,334 94,358 M292,286 C310,308 290,334 306,358" fill="none" stroke={ink} strokeWidth={sw * 1.4} />
        </g>
      );
    }
    if (id === 'longo_indigena') {
      return (
        <path d="M112,174 C108,88 150,58 200,58 C250,58 292,88 288,174 C294,256 294,356 286,444 Q200,454 114,444 C106,356 106,256 112,174 Z" />
      );
    }
    if (id === 'trancas_americas') {
      const wrapCol = c.outfitAccent || '#dc2626';
      return (
        <g>
          <path d="M122,174 C120,94 154,64 200,64 C246,64 280,94 278,174 C276,216 254,242 200,246 C146,242 124,216 122,174 Z" />
          <path d="M126,204 C112,244 106,312 110,398 L124,422 L136,396 C138,314 142,248 144,212 Z" />
          <path d="M274,204 C288,244 294,312 290,398 L276,422 L264,396 C262,314 258,248 256,212 Z" />
          <rect x="111" y="372" width="24" height="10" rx="3" fill={wrapCol} />
          <rect x="265" y="372" width="24" height="10" rx="3" fill={wrapCol} />
        </g>
      );
    }
    if (id === 'raspado_faixa_longa') {
      return (
        <g>
          <path d="M134,166 C134,104 162,74 200,74 C238,74 266,104 266,166 L256,212 Q200,222 144,212 Z" opacity="0.45" />
          <path d="M174,64 C186,48 214,48 226,64 L234,168 C236,248 232,338 224,424 L200,444 L176,424 C168,338 164,248 166,168 Z" />
        </g>
      );
    }
    if (id === 'coque_kanzashi') {
      const pinCol = c.outfitAccent || '#dc2626';
      return (
        <g>
          <path d="M122,174 C120,96 154,66 200,66 C246,66 280,96 278,174 C276,220 254,244 200,248 C146,244 124,220 122,174 Z" />
          <ellipse cx="200" cy="40" rx="38" ry="26" />
          <line x1="138" y1="26" x2="262" y2="54" stroke={pinCol} strokeWidth={sw * 1.4} />
          <circle cx="136" cy="25" r="7" fill={pinCol} />
          <circle cx="264" cy="55" r="5" fill="#facc15" />
        </g>
      );
    }
    if (id === 'wuxia_hanfu') {
      const ribCol = c.outfitAccent || '#dc2626';
      return (
        <g>
          <path d="M110,174 C108,88 150,58 200,58 C250,58 292,88 290,174 C302,254 304,356 288,452 Q200,468 112,452 C96,356 98,254 110,174 Z" />
          <path d="M174,64 C172,30 186,16 200,16 C214,16 228,30 226,64 Z" />
          <path d="M178,56 L142,148 M222,56 L258,148" fill="none" stroke={ribCol} strokeWidth={sw * 1.45} />
        </g>
      );
    }
    if (id === 'tranca_sul_asia') {
      const wrapCol = c.outfitAccent || '#eab308';
      return (
        <g>
          <path d="M120,174 C118,92 152,62 200,62 C248,62 282,92 280,174 C278,224 256,250 200,254 C144,250 122,224 120,174 Z" />
          <path d="M244,202 C264,234 272,272 262,302 C276,326 270,362 256,386 C268,406 258,434 242,454 L232,424 C236,396 230,366 238,338 C230,310 232,276 226,238 Z" />
          <circle cx="244" cy="436" r="7" fill={wrapCol} />
        </g>
      );
    }
    if (id === 'camadas_coreano') {
      return (
        <path d="M112,174 C108,90 152,60 200,60 C248,60 292,90 288,174 C294,224 286,272 270,314 L256,294 L240,336 L220,314 L200,342 L180,314 L160,336 L144,294 L130,314 C114,272 106,224 112,174 Z" />
      );
    }
    if (id === 'trancas_guerreiras') {
      return (
        <g>
          <path d="M112,174 C108,90 152,60 200,60 C248,60 292,90 288,174 C296,248 292,334 278,414 Q200,428 122,414 C108,334 104,248 112,174 Z" />
          <rect x="116" y="246" width="16" height="6" rx="2" fill="#eab308" />
          <rect x="268" y="246" width="16" height="6" rx="2" fill="#eab308" />
          <rect x="114" y="302" width="16" height="6" rx="2" fill="#eab308" />
          <rect x="270" y="302" width="16" height="6" rx="2" fill="#eab308" />
        </g>
      );
    }
    if (id === 'ondulado_trancas_finas') {
      return (
        <g>
          <path d="M110,174 C106,90 150,60 200,60 C250,60 294,90 290,174 C304,230 284,284 298,342 C304,384 288,422 266,440 Q200,452 134,440 C112,422 96,384 102,342 C116,284 96,230 110,174 Z" />
          <path d="M138,216 L132,376 M262,216 L268,376" fill="none" stroke={hair.highlight} strokeWidth={sw * 1.1} strokeDasharray="6 4" />
        </g>
      );
    }
    if (id === 'deathhawk') {
      return (
        <path d="M126,174 L96,136 L124,116 L84,74 L136,78 L116,24 L168,52 L176,4 L200,40 L224,4 L232,52 L284,24 L264,78 L316,74 L276,116 L304,136 L274,174 L268,248 L244,236 L228,284 L200,260 L172,284 L156,236 L132,248 Z" />
      );
    }
    if (id === 'liberty_spikes') {
      return (
        <path d="M126,170 L68,144 L120,124 L62,84 L128,90 L88,24 L156,64 L150,-8 L190,52 L200,-18 L210,52 L250,-8 L244,64 L312,24 L272,90 L338,84 L280,124 L332,144 L274,170 L264,218 Q200,228 136,218 Z" />
      );
    }
    if (id === 'mullet_cyber') {
      return (
        <path d="M118,170 L98,142 L116,120 C116,84 152,58 200,58 C248,58 284,84 284,120 L302,142 L282,170 L294,236 L274,254 L288,334 L256,318 L244,376 L216,352 L200,388 L184,352 L156,376 L144,318 L112,334 L126,254 L106,236 Z" />
      );
    }
    if (id === 'raspado_redondo') {
      return (
        <path d="M130,174 C128,100 158,72 200,72 C242,72 272,100 270,174 L260,222 Q200,232 140,222 Z" />
      );
    }
    if (id === 'taper_fade') {
      return (
        <g>
          <path d="M128,166 C126,96 156,66 200,66 C244,66 274,96 272,166 L264,208 Q200,218 136,208 Z" />
          <path d="M138,186 Q200,196 262,186 L256,220 Q200,228 144,220 Z" opacity="0.55" />
        </g>
      );
    }
    if (id === 'undercut') {
      return (
        <path d="M124,158 C120,88 154,62 200,62 C246,62 280,88 276,158 L266,188 Q200,198 134,188 Z" />
      );
    }
    if (id === 'waves_360') {
      return (
        <path d="M130,174 C128,100 158,72 200,72 C242,72 272,100 270,174 L260,222 Q200,232 140,222 Z" />
      );
    }

    // Spiky / Punk / Pixie Espetado
    if (id === 'espetado') {
      return (
        <path d="M120,176 L90,150 L116,132 L94,100 L132,98 L142,60 L176,76 L200,50 L224,76 L258,60 L268,98 L306,100 L284,132 L310,150 L280,176 L292,208 L266,220 L272,250 L246,244 L234,268 L200,254 L166,268 L154,244 L128,250 L134,220 L108,208 Z" />
      );
    }
    if (id === 'pixie_espetado') {
      return (
        <path d="M124,174 L106,154 L122,134 L108,108 L138,102 L152,70 L182,80 L200,60 L218,80 L248,70 L262,102 L292,108 L278,134 L294,154 L276,174 L274,214 L250,238 Q200,248 150,238 L126,214 Z" />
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
      const isBraided = id === 'rabo_trancado';
      return (
        <g>
          <path d="M124,172 C122,98 156,68 200,68 C244,68 278,98 276,172 C274,216 254,242 200,246 C146,242 126,216 124,172 Z" />
          {isHigh ? (
            <path d="M180,68 C160,34 218,18 252,48 C294,84 316,172 296,264 C284,234 282,194 274,158 C264,116 244,82 216,74 Z" />
          ) : isSide ? (
            <path d="M262,184 C296,196 322,248 312,324 C304,358 290,382 276,392 C272,352 274,312 262,276 C252,246 244,214 252,192 Z" />
          ) : isBraided ? (
            <g>
              <path d="M182,228 C170,248 176,272 184,284 C172,302 178,326 186,338 C176,356 184,380 192,394 L200,424 L208,394 C216,380 224,356 214,338 C222,326 228,302 216,284 C224,272 230,248 218,228 Z" />
            </g>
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
      if (id === 'longo_camadas') {
        return (
          <path d="M110,174 C108,90 152,60 200,60 C248,60 292,90 290,174 C298,224 300,276 286,320 L300,356 L278,386 L284,428 L252,406 L236,442 L200,424 L164,442 L148,406 L116,428 L122,386 L100,356 L114,320 C100,276 102,224 110,174 Z" />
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

    if (id === 'bob') {
      return (
        <path d="M112,174 C108,90 152,60 200,60 C248,60 292,90 288,174 L290,274 L250,278 Q200,282 150,278 L110,274 Z" />
      );
    }
    if (id === 'chanel_arredondado') {
      return (
        <path d="M112,174 C108,90 152,60 200,60 C248,60 292,90 288,174 C288,226 272,268 242,278 Q200,286 158,278 C128,268 112,226 112,174 Z" />
      );
    }

    if (id === 'medio') {
      return (
        <path d="M112,174 C108,92 152,62 200,62 C248,62 292,92 288,174 C294,232 292,286 284,334 Q200,342 116,334 C108,286 106,232 112,174 Z" />
      );
    }
    if (id === 'ondulado_medio') {
      return (
        <path d="M112,174 C108,92 152,62 200,62 C248,62 292,92 288,174 C302,218 282,254 298,296 C302,324 286,342 266,336 Q234,350 200,336 Q166,350 134,336 C114,342 98,324 102,296 C118,254 98,218 112,174 Z" />
      );
    }
    if (id === 'repicado_medio') {
      return (
        <path d="M112,174 C108,92 152,62 200,62 C248,62 292,92 288,174 C296,232 290,286 278,334 L252,320 L238,342 Q200,328 162,342 L148,320 L122,334 C110,286 104,232 112,174 Z" />
      );
    }

    if (id === 'pixie_baguncado') {
      return (
        <path d="M116,174 C110,94 150,62 200,62 C250,62 290,94 284,174 L298,202 L274,218 L286,246 L254,252 L238,270 L200,256 L162,270 L146,252 L114,246 L126,218 L102,202 Z" />
      );
    }
    if (id === 'ondulado_curto') {
      return (
        <path d="M114,174 C108,94 150,62 200,62 C250,62 292,94 286,174 C296,206 278,236 284,258 C266,272 246,262 230,274 Q200,264 170,274 C154,262 134,272 116,258 C122,236 104,206 114,174 Z" />
      );
    }
    if (id === 'curto') {
      return (
        <path d="M120,172 C116,94 154,64 200,64 C246,64 284,94 280,172 C278,210 266,242 246,256 Q200,264 154,256 C134,242 122,210 120,172 Z" />
      );
    }

    // Fallback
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
    const isTwists = id === 'twists_frente';
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        {/* Braided crown cap */}
        <path
          d="M124,158 C122,90 156,64 200,64 C244,64 278,90 276,158 Q238,116 200,112 Q162,116 124,158 Z"
          fill={mainFill}
          stroke={ink}
          strokeWidth={sw}
        />
        {(isTwists ? [-48, -28, -8, 12, 32, 50] : [-52, -32, -12, 12, 32, 52]).map((ox, i) =>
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
                200 + ox * (isTwists ? 1.24 : 1.15),
                isFulani ? 196 : isTwists ? 166 + Math.abs(ox) * 0.28 : 178 + Math.abs(ox) * 0.2,
                isTwists ? 13 : 11,
                isTwists ? 4 : 5,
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
    if (id === 'buzz') {
      return (
        <path d="M128,154 C126,92 158,68 200,68 C242,68 274,92 272,154 L262,126 L138,126 Z" />
      );
    }
    if (id === 'afro_linha') {
      return (
        <path d="M126,150 C124,88 156,64 200,64 C244,64 276,88 274,150 L264,132 L262,118 L138,118 L136,132 Z" />
      );
    }

    // Sponge / Nudred / Curly-Afro 4C bangs
    if (id === 'sponge_frente') {
      return (
        <path d="M120,160 C114,88 154,56 200,56 C246,56 286,88 280,160 L266,144 L250,154 L234,142 L218,152 L200,140 L182,152 L166,142 L150,154 L134,144 Z" />
      );
    }
    if (id === 'cachinhos') {
      return (
        <path d="M118,162 C112,92 152,60 200,60 C248,60 288,92 282,162 C272,168 256,162 248,150 C238,164 222,162 214,148 C204,162 188,162 180,148 C170,162 154,164 146,150 C136,162 126,168 118,162 Z" />
      );
    }
    if (id === 'franja_enrolada') {
      return (
        <path d="M118,168 C112,92 152,58 200,58 C248,58 288,92 282,168 C274,180 258,178 248,162 C238,178 220,176 212,158 C202,174 186,174 178,158 C168,176 150,178 142,162 C132,178 124,180 118,168 Z" />
      );
    }
    if (id === 'afro_franja') {
      return (
        <path d={buildScallopedCloudPath(200, 118, 86, 62, 16, 10)} />
      );
    }
    if (id === 'cachos_franja') {
      return (
        <path d="M114,172 C108,92 152,58 200,58 C248,58 292,92 286,172 C278,186 258,188 248,172 C240,190 220,188 212,170 C202,188 184,188 176,170 C166,188 148,190 140,172 C130,188 122,186 114,172 Z" />
      );
    }

    // Straight / Blunt / Hime / Micro Arched
    if (id === 'reta') {
      return (
        <path d="M118,166 C116,90 154,60 200,60 C246,60 284,90 282,166 L266,176 L254,154 L236,170 L222,154 L206,172 L194,172 L178,154 L164,170 L146,154 L134,176 Z" />
      );
    }
    if (id === 'hime') {
      return (
        <path d="M116,168 C114,90 152,60 200,60 C248,60 286,90 284,168 L266,170 L134,170 Z" />
      );
    }
    if (id === 'arco') {
      return (
        <path d="M118,166 C116,90 154,60 200,60 C246,60 284,90 282,166 L266,150 Q200,132 134,150 Z" />
      );
    }

    // Curtain / Center-part / Curly curtain
    if (id === 'cortina') {
      return (
        <path d="M116,174 C114,90 154,60 200,60 C246,60 286,90 284,174 C280,204 268,226 254,238 C252,202 246,158 218,122 Q200,104 182,122 C154,158 148,202 146,238 C132,226 120,204 116,174 Z" />
      );
    }
    if (id === 'cortina_curta') {
      return (
        <path d="M116,174 C114,90 154,60 200,60 C246,60 286,90 284,174 C280,192 268,194 254,196 C250,168 242,144 218,122 Q200,106 182,122 C158,144 150,168 146,196 C132,194 120,192 116,174 Z" />
      );
    }
    if (id === 'repartida') {
      return (
        <path d="M116,170 C114,90 154,60 200,60 C246,60 286,90 284,170 C274,186 260,180 248,168 C242,146 226,122 204,110 L200,126 L196,110 C174,122 158,146 152,168 C140,180 126,186 116,170 Z" />
      );
    }
    if (id === 'cachos_cortina') {
      return (
        <path d="M114,174 C110,90 152,58 200,58 C248,58 290,90 286,174 C292,198 272,220 264,242 C252,232 256,204 244,182 C238,158 224,132 200,114 C176,132 162,158 156,182 C144,204 148,232 136,242 C128,220 108,198 114,174 Z" />
      );
    }

    // Side-swept Left / Right / Emo / Asymmetric
    if (id === 'lateral_esq' || id === 'lateral_dir') {
      const flip = id === 'lateral_dir';
      return (
        <path
          transform={flip ? 'translate(400,0) scale(-1,1)' : undefined}
          d="M118,174 C116,90 154,60 200,60 C246,60 286,90 284,174 C280,204 266,226 252,234 C254,198 244,160 220,144 C194,166 164,176 142,166 C138,194 138,214 146,230 C130,218 120,198 118,174 Z"
        />
      );
    }
    if (id === 'franja_lateral_suave') {
      return (
        <path d="M118,168 C116,90 154,60 200,60 C246,60 284,90 282,168 C276,190 262,202 248,200 C246,168 232,142 208,136 C182,154 156,162 136,154 C132,172 128,186 118,168 Z" />
      );
    }
    if (id === 'mista') {
      return (
        <path d="M116,174 C114,90 154,60 200,60 C246,60 286,90 284,174 L268,236 L248,156 L222,184 L204,142 L176,188 L152,150 L132,216 Z" />
      );
    }
    if (id === 'emo') {
      return (
        <path d="M116,176 C114,90 154,60 200,60 C246,60 286,90 284,176 C282,204 268,224 256,232 C256,192 246,144 220,126 C188,162 156,194 128,214 C122,200 118,188 116,176 Z" />
      );
    }

    // Slicked back / Pompadour / Widow's peak / Spiky
    if (id === 'topete') {
      return (
        <path d="M122,168 C118,92 144,44 202,42 C258,40 286,86 278,168 L262,150 Q232,102 184,106 Q152,112 138,150 Z" />
      );
    }
    if (id === 'topete_baguncado') {
      return (
        <path d="M120,168 C114,94 136,52 174,40 L192,56 L218,34 L234,54 L262,46 C284,78 286,124 280,168 L262,148 Q228,108 188,112 Q154,116 138,148 Z" />
      );
    }
    if (id === 'penteado_tras') {
      return (
        <path d="M124,166 C122,88 156,58 200,58 C244,58 278,88 276,166 L264,146 Q234,108 200,106 Q166,108 136,146 Z" />
      );
    }
    if (id === 'entradas_marcadas') {
      return (
        <path d="M122,168 C120,90 156,60 200,60 C244,60 280,90 278,168 L264,154 L250,118 L224,116 L200,148 L176,116 L150,118 L136,154 Z" />
      );
    }
    if (id === 'espetada') {
      return (
        <path d="M122,172 C120,92 156,62 200,62 C244,62 280,92 278,172 L262,190 L252,144 L236,128 L220,144 L204,120 L188,142 L172,124 L156,144 L142,134 L136,190 Z" />
      );
    }

    // Center lock / V-bangs / Heart bangs / Hook bangs / Wispy
    if (id === 'mecha_central') {
      return (
        <path d="M118,172 C116,90 154,60 200,60 C246,60 284,90 282,172 C278,198 266,214 254,222 L248,148 Q226,136 212,148 L200,192 L188,148 Q174,136 152,148 L146,222 C134,214 122,198 118,172 Z" />
      );
    }
    if (id === 'curta_v') {
      return (
        <path d="M120,166 C118,90 154,60 200,60 C246,60 282,90 280,166 L262,150 L236,144 L200,174 L164,144 L138,150 Z" />
      );
    }
    if (id === 'franja_coracao') {
      return (
        <path d="M118,170 C116,90 154,60 200,60 C246,60 284,90 282,170 L264,186 C250,152 222,134 200,156 C178,134 150,152 136,186 Z" />
      );
    }

    // Individual organic / wispy / feathered / wavy / wolf / hook bangs
    if (id === 'ondas') {
      return (
        <path d="M116,172 C114,90 154,60 200,60 C246,60 286,90 284,172 C276,192 262,196 250,180 C240,166 226,176 214,162 C204,174 188,174 178,160 C166,176 152,168 144,182 C134,196 122,192 116,172 Z" />
      );
    }
    if (id === 'franja_pluma') {
      return (
        <path d="M116,170 C114,90 154,60 200,60 C246,60 286,90 284,170 L264,196 L252,156 L236,174 L224,146 L208,170 L192,170 L176,146 L164,174 L148,156 L136,196 Z" />
      );
    }
    if (id === 'baguncada') {
      return (
        <path d="M114,174 C112,88 152,58 200,58 C248,58 288,88 286,174 L268,214 L256,162 L240,186 L226,148 L210,184 L194,152 L178,188 L162,148 L146,180 L132,214 Z" />
      );
    }
    if (id === 'franja_ondulada_longa') {
      return (
        <path d="M114,176 C112,88 152,58 200,58 C248,58 288,88 286,176 C284,216 268,248 252,256 C250,214 244,172 224,148 C214,174 206,192 194,196 C192,172 186,154 176,148 C156,172 150,214 148,256 C132,248 116,216 114,176 Z" />
      );
    }
    if (id === 'franja_rala') {
      return (
        <path d="M118,166 C116,90 154,60 200,60 C246,60 284,90 282,166 L266,172 L254,132 L236,168 L224,130 L204,172 L196,172 L176,130 L164,168 L146,132 L134,172 Z" />
      );
    }
    if (id === 'desfiada') {
      return (
        <path d="M114,174 C112,88 152,58 200,58 C248,58 288,88 286,174 C284,206 274,230 258,242 C258,214 256,182 250,152 C244,160 234,164 226,154 C222,166 212,174 204,176 C206,164 206,152 202,140 C196,156 186,168 176,172 C178,158 178,146 174,136 C166,150 156,158 148,154 C144,182 142,214 142,242 C126,230 116,206 114,174 Z" />
      );
    }
    if (id === 'dupla_ponta') {
      return (
        <path d="M116,172 C114,90 154,60 200,60 C246,60 286,90 284,172 C276,202 260,214 246,204 C252,180 246,152 228,138 C218,164 218,186 226,196 C210,186 204,162 200,140 C196,162 190,186 174,196 C182,186 182,164 172,138 C154,152 148,180 154,204 C140,214 124,202 116,172 Z" />
      );
    }

    // Fallback
    return (
      <path d="M118,170 C116,90 154,60 200,60 C246,60 284,90 282,170 L264,186 L244,150 L200,174 L156,150 L136,186 Z" />
    );
  };

  const clipId = `hairFrontClip_${uid}`;
  const shineOp = Math.min(0.68, 0.24 + (c.hairShine ?? 0) * 0.52);
  const streakCol = c.hairStreakColor || secCol;
  const hairMode = c.hairColorMode || (c.hairUseGradient ? 'ombre' : 'solido');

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
        {hairMode === 'mechas_frontais' && (
          <g fill={secCol} opacity="0.92" stroke="none">
            <path d="M116,112 C128,136 132,184 146,246 L124,246 C114,200 112,152 116,112 Z" />
            <path d="M284,112 C272,136 268,184 254,246 L276,246 C286,200 288,152 284,112 Z" />
          </g>
        )}
        {c.hairStreak === 'mecha_esq' && (
          <path d="M150,74 C144,118 142,164 152,208 L170,202 C164,158 164,112 168,72 Z" fill={streakCol} opacity="0.9" />
        )}
        {c.hairStreak === 'mecha_dir' && (
          <path d="M250,74 C256,118 258,164 248,208 L230,202 C236,158 236,112 232,72 Z" fill={streakCol} opacity="0.9" />
        )}
        {c.hairStreak === 'frontal_dupla' && (
          <g fill={streakCol} opacity="0.9">
            <path d="M148,78 C142,118 140,164 148,206 L164,202 C158,158 160,114 164,74 Z" />
            <path d="M252,78 C258,118 260,164 252,206 L236,202 C242,158 240,114 236,74 Z" />
          </g>
        )}
        {c.hairStreak === 'grisalho' && (
          <g fill={c.hairStreakColor || '#cbd5e1'} opacity="0.72">
            <path d="M114,132 C126,138 134,158 134,188 L112,186 Z" />
            <path d="M286,132 C274,138 266,158 266,188 L288,186 Z" />
          </g>
        )}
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
    const isTwists = id === 'twists_lat';
    const w = id === 'tranca_dupla_contas' ? 16 : isTwists ? 14 : 12;
    const endY = isTwists ? 286 : 308;
    const links = isTwists ? 6 : 7;
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} strokeLinecap="round" strokeLinejoin="round">
        {renderBraidStrand('sl', 128, 152, isTwists ? 120 : 126, endY, w, links, mainFill, ink, sw * 0.85, hasBead ? beadCol : undefined)}
        {renderBraidStrand('sr', 272, 152, isTwists ? 280 : 274, endY, w, links, isSplit ? secCol : mainFill, ink, sw * 0.85, hasBead ? beadCol : undefined)}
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
    const isSpiral = id === 'espiral_lateral';
    const long = id !== 'enrolado';
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} fill={mainFill} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <path
          d={
            isSpiral
              ? 'M126,152 C104,174 142,190 112,216 C98,238 140,254 114,282 C102,304 134,322 124,344 C140,336 146,312 134,292 C148,268 128,244 144,220 C152,194 134,174 146,158 Z'
              : long
                ? 'M126,154 C108,176 138,196 116,222 C102,244 134,264 118,296 C112,312 126,326 136,316 C148,294 130,270 144,244 C154,220 132,192 146,162 Z'
                : 'M126,154 C110,174 136,196 118,224 C112,242 126,256 136,246 C146,228 134,204 146,162 Z'
          }
        />
        <path
          fill={isSplit ? secCol : mainFill}
          d={
            isSpiral
              ? 'M274,152 C296,174 258,190 288,216 C302,238 260,254 286,282 C298,304 266,322 276,344 C260,336 254,312 266,292 C252,268 272,244 256,220 C248,194 266,174 254,158 Z'
              : long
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

  if (id === 'presilhas') {
    const rib = c.outfitAccent || '#EF4444';
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <path fill={mainFill} d="M124,152 C112,188 114,228 128,274 C142,250 148,202 144,160 Z" />
        <path fill={isSplit ? secCol : mainFill} d="M276,152 C288,188 286,228 272,274 C258,250 252,202 256,160 Z" />
        <g fill={rib}>
          <path d="M128,188 L112,178 L114,198 Z M128,188 L142,180 L140,198 Z" />
          <path d="M272,188 L288,178 L286,198 Z M272,188 L258,180 L260,198 Z" />
          <circle cx="128" cy="188" r="4" />
          <circle cx="272" cy="188" r="4" />
        </g>
      </g>
    );
  }

  if (id === 'mecha_listrada') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <path fill={mainFill} d="M124,152 C112,188 114,232 122,330 C144,306 148,202 144,160 Z" />
        <path fill={secCol} stroke="none" d="M128,176 C122,216 122,262 126,312 L134,296 C134,248 136,204 136,174 Z" />
        <path fill={isSplit ? secCol : mainFill} d="M276,152 C288,188 286,232 278,330 C256,306 252,202 256,160 Z" />
        <path fill={secCol} stroke="none" d="M272,176 C278,216 278,262 274,312 L266,296 C266,248 264,204 264,174 Z" />
      </g>
    );
  }

  if (id === 'ondulado_lat') {
    return (
      <g transform={dy ? `translate(0,${dy})` : undefined} fill={mainFill} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <path d="M124,152 C110,184 128,218 114,254 C104,284 126,314 122,338 C140,318 148,284 138,248 C148,214 144,182 144,160 Z" />
        <path fill={isSplit ? secCol : mainFill} d="M276,152 C290,184 272,218 286,254 C296,284 274,314 278,338 C260,318 252,284 262,248 C252,214 256,182 256,160 Z" />
      </g>
    );
  }

  // Distinct parametric side lock profiles for all remaining short/medium/long styles
  const sidePresets: Record<string, { tipL: number; tipR: number; flare: number; w: number; single?: boolean; splitTip?: boolean }> = {
    pluma: { tipL: 236, tipR: 236, flare: -8, w: 18, splitTip: true },
    ponta_virada: { tipL: 242, tipR: 242, flare: -22, w: 20 },
    desfiado_lat: { tipL: 274, tipR: 274, flare: -10, w: 22, splitTip: true },
    mecha_grossa_curva: { tipL: 266, tipR: 266, flare: 14, w: 26 },
    fio_fino_curto: { tipL: 220, tipR: 220, flare: 4, w: 11 },
    curto_ponta: { tipL: 238, tipR: 238, flare: 10, w: 22 },
    fino: { tipL: 262, tipR: 262, flare: 2, w: 12 },
    aberto: { tipL: 264, tipR: 264, flare: -16, w: 22 },
    volumoso: { tipL: 276, tipR: 276, flare: -6, w: 30 },
    mecha_unica: { tipL: 260, tipR: 260, flare: 4, w: 18, single: true },
    assimetrico: { tipL: 326, tipR: 244, flare: 4, w: 22 },
    assimetrico_unico_longo: { tipL: 336, tipR: 336, flare: 2, w: 20, single: true },
    longo: { tipL: 330, tipR: 330, flare: 2, w: 22 },
  };
  const sp = sidePresets[id] ?? { tipL: 256, tipR: 256, flare: 0, w: 20 };
  const lOutX = 124 - sp.w * 0.4;
  const rOutX = 276 + sp.w * 0.4;

  return (
    <g
      transform={dy ? `translate(0,${dy})` : undefined}
      fill={mainFill}
      stroke={ink}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d={
          sp.splitTip
            ? `M124,152 C${lOutX},188 ${lOutX - 4},224 ${124 + sp.flare},${sp.tipL} L${132 + sp.flare * 0.5},${sp.tipL - 22} L${138},${sp.tipL - 6} C146,${sp.tipL - 28} 148,202 144,160 Z`
            : `M124,152 C${lOutX},188 ${lOutX - 2},228 ${128 + sp.flare},${sp.tipL} C${128 + sp.w}, ${sp.tipL - 24} 148,202 144,160 Z`
        }
      />
      {!sp.single && (
        <path
          fill={isSplit ? secCol : mainFill}
          d={
            sp.splitTip
              ? `M276,152 C${rOutX},188 ${rOutX + 4},224 ${276 - sp.flare},${sp.tipR} L${268 - sp.flare * 0.5},${sp.tipR - 22} L${262},${sp.tipR - 6} C254,${sp.tipR - 28} 252,202 256,160 Z`
              : `M276,152 C${rOutX},188 ${rOutX + 2},228 ${272 - sp.flare},${sp.tipR} C${272 - sp.w}, ${sp.tipR - 24} 252,202 256,160 Z`
          }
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
      {id === 'afro_puff_duplo' ? (
        <g>
          <path d={buildScallopedCloudPath(122, 66, 40, 36, 12, 8)} />
          <path d={buildScallopedCloudPath(278, 66, 40, 36, 12, 8)} />
          {renderCoilTexture(122, 66, 30, 26, 6, ink, hair.highlight, sw)}
          {renderCoilTexture(278, 66, 30, 26, 6, ink, hair.highlight, sw)}
        </g>
      ) : id === 'maria_chiquinha_cacheada' ? (
        <g>
          <path d={buildScallopedCloudPath(112, 86, 34, 48, 12, 9)} />
          <path d={buildScallopedCloudPath(288, 86, 34, 48, 12, 9)} />
          <circle cx="136" cy="76" r="7" fill={tieCol} />
          <circle cx="264" cy="76" r="7" fill={tieCol} />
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
      ) : id === 'tranca_coroa' ? (
        <g>
          {[-56, -40, -24, -8, 8, 24, 40, 56].map((ox, i) => (
            <ellipse
              key={i}
              cx={200 + ox}
              cy={72 + Math.abs(ox) * 0.34}
              rx="12"
              ry="8"
              transform={`rotate(${ox * 0.35} ${200 + ox} ${72 + Math.abs(ox) * 0.34})`}
            />
          ))}
        </g>
      ) : id === 'trancas_maria_chiquinha' ? (
        <g>
          {renderBraidStrand('tm_l', 124, 78, 92, 230, 14, 7, mainFill, ink, sw * 0.85, tieCol)}
          {renderBraidStrand('tm_r', 276, 78, 308, 230, 14, 7, mainFill, ink, sw * 0.85, tieCol)}
        </g>
      ) : id === 'trancao_baixo' ? (
        <g>
          {renderBraidStrand('tb_c', 252, 114, 276, 294, 18, 8, mainFill, ink, sw * 0.88, tieCol)}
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
      ) : id === 'meio_coque' ? (
        <g>
          <path d="M174,70 C170,38 186,26 200,28 C214,26 230,38 226,70 Z" />
          <rect x="176" y="64" width="48" height="7" rx="3.5" fill={tieCol} />
        </g>
      ) : id === 'coque_baguncado' ? (
        <g>
          <path d="M162,72 C154,36 176,14 202,20 C228,14 248,36 236,72 Z" />
          <path d="M172,30 L160,16 M228,32 L244,20 M180,40 Q200,30 220,40" fill="none" stroke={ink} strokeWidth={sw * 0.72} />
        </g>
      ) : id === 'coques_duplos' ? (
        <g>
          <circle cx="132" cy="70" r="28" />
          <circle cx="268" cy="70" r="28" />
          <path d="M116,86 Q132,96 148,86 M252,86 Q268,96 284,86" fill="none" stroke={tieCol} strokeWidth={sw * 1.3} />
        </g>
      ) : id === 'coque_lateral' ? (
        <circle cx="268" cy="76" r="28" />
      ) : id === 'rabo_alto_topo' ? (
        <g>
          <path d="M186,68 C178,24 234,12 266,46 C298,80 306,148 290,214 C280,174 276,128 256,94 C240,68 214,68 186,68 Z" />
          <rect x="182" y="60" width="36" height="8" rx="4" fill={tieCol} />
        </g>
      ) : id === 'rabo_lateral_topo' ? (
        <g>
          <path d="M254,84 C290,82 322,126 312,206 C306,238 292,262 278,274 C276,228 282,186 266,144 C258,122 248,100 254,84 Z" />
          <circle cx="256" cy="90" r="8" fill={tieCol} />
        </g>
      ) : id === 'rabo_baixo_topo' ? (
        <g>
          <path d="M244,174 C272,188 288,238 278,302 C266,282 260,248 248,216 Z" />
          <circle cx="246" cy="182" r="7" fill={tieCol} />
        </g>
      ) : id === 'maria_chiquinha_alta' ? (
        <g>
          <path d="M132,76 C94,76 72,124 80,198 C94,174 108,144 128,104 Z" />
          <path d="M268,76 C306,76 328,124 320,198 C306,174 292,144 272,104 Z" />
          <circle cx="132" cy="78" r="8" fill={tieCol} />
          <circle cx="268" cy="78" r="8" fill={tieCol} />
        </g>
      ) : id === 'curvo' ? (
        <path d="M196,74 C188,42 212,24 234,40 C216,44 210,58 212,74 Z" />
      ) : id === 'antena' ? (
        <path d="M200,72 C196,44 204,24 218,16 C208,30 206,50 206,72 Z" />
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
      ) : id === 'espiga' ? (
        <path d="M172,72 L180,38 L194,58 L204,26 L214,56 L230,40 L226,72 Z" />
      ) : id === 'coroa_desfiada' ? (
        <path d="M158,74 L166,46 L180,62 L192,34 L204,58 L218,32 L228,60 L242,46 L244,74 Z" />
      ) : null}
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

  if (e === 'lince') {
    return (
      <g fill={fill} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <path d="M124,118 C112,82 114,48 128,26 L132,36 C150,46 168,66 178,88 C162,98 142,108 124,118 Z" />
        <path d="M276,118 C288,82 286,48 272,26 L268,36 C250,46 232,66 222,88 C238,98 258,108 276,118 Z" />
        <path d="M126,28 L120,10 M130,32 L134,14 M274,28 L280,10 M270,32 L266,14" stroke={ink} strokeWidth={sw * 1.1} />
        <path d="M132,106 C126,80 128,60 134,46 C148,54 160,68 166,86 Z" fill={inner} opacity="0.65" stroke="none" />
        <path d="M268,106 C274,80 272,60 266,46 C252,54 240,68 234,86 Z" fill={inner} opacity="0.65" stroke="none" />
      </g>
    );
  }
  if (e === 'lobo') {
    return (
      <g fill={fill} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <path d="M116,126 C104,92 108,58 126,38 C148,46 170,66 182,92 L166,102 L152,114 Z" />
        <path d="M284,126 C296,92 292,58 274,38 C252,46 230,66 218,92 L234,102 L248,114 Z" />
        <path d="M128,110 C120,86 122,66 132,52 C148,60 162,74 168,90 Z" fill="#FBF2E6" stroke="none" />
        <path d="M272,110 C280,86 278,66 268,52 C252,60 238,74 232,90 Z" fill="#FBF2E6" stroke="none" />
      </g>
    );
  }
  if (e === 'raposa') {
    return (
      <g fill={fill} stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        <path d="M118,124 C104,80 108,40 128,18 C154,34 172,62 180,90 C160,102 140,114 118,124 Z" />
        <path d="M282,124 C296,80 292,40 272,18 C246,34 228,62 220,90 C240,102 260,114 282,124 Z" />
        <path d="M120,44 L128,18 L144,36 Z" fill={hair.deep} stroke="none" />
        <path d="M280,44 L272,18 L256,36 Z" fill={hair.deep} stroke="none" />
        <path d="M130,108 C122,82 124,58 134,42 C148,54 160,70 166,88 Z" fill="#FFF7ED" stroke="none" />
        <path d="M270,108 C278,82 276,58 266,42 C252,54 240,70 234,88 Z" fill="#FFF7ED" stroke="none" />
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
