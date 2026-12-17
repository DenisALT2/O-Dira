import type { CharacterAvatarConfig } from '../../../../../../core/types/vault';
import type { deriveMaterialRamp, deriveSkinRamp } from '../../../../../../shared/utils/avatarColors';
import { deriveMaterialRamp as makeMat } from '../../../../../../shared/utils/avatarColors';
import {
  computeAvatarAnatomy,
  getBaseBodyMetrics,
  reverseSegs,
  segsToPath,
  type AvatarAnatomy,
  type CubicSeg,
  type Pt,
} from '../../../../../../shared/utils/avatarAnatomy';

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
  hidden?: Record<string, boolean>;
}

const f2 = (n: number) => Number(n.toFixed(2));

export function getBodyMetrics(bodyType?: CharacterAvatarConfig['bodyType']) {
  return getBaseBodyMetrics(bodyType);
}

interface SideOffset {
  dx: number;
  dy: number;
}

const sideOffsets = (c: CharacterAvatarConfig): { left: SideOffset; right: SideOffset } => ({
  left: { dx: c.sculptOffsets?.body_left?.dx ?? 0, dy: c.sculptOffsets?.body_left?.dy ?? 0 },
  right: { dx: c.sculptOffsets?.body_right?.dx ?? 0, dy: c.sculptOffsets?.body_right?.dy ?? 0 },
});

/** Smooth cubic side contour from neck -> trapezius -> rounded shoulder -> chest -> waist -> hip */
function buildTorsoSide(
  a: AvatarAnatomy,
  sign: -1 | 1,
  off: SideOffset,
  inflate: number,
  fromCollar: boolean,
  endY: number
): CubicSeg[] {
  const cx = a.cx;
  const X = (v: number) => cx + sign * (v + inflate);
  const neckTop: Pt = [X(a.neckHalfW), a.neckTopY];
  const neckBase: Pt = [X(a.neckHalfW + 2.5), a.neckBaseY - (fromCollar ? 1 : 0)];
  const trap: Pt = [X(a.shoulderHalfW - 6.5) + off.dx, a.shoulderY - 6 + off.dy * 0.5];
  const shoulder: Pt = [X(a.shoulderHalfW) + off.dx, a.shoulderY + 9 + off.dy];
  const chest: Pt = [X(a.chestHalfW), a.chestY];
  const waist: Pt = [X(a.waistHalfW), a.waistY];
  const bottom: Pt = [X(a.waistHalfW + 2), endY];

  const segs: CubicSeg[] = [];
  if (!fromCollar) {
    segs.push({
      p0: neckTop,
      c1: [neckTop[0], a.neckTopY + 15],
      c2: [X(a.neckHalfW + 0.5), a.neckBaseY - 7],
      p1: neckBase,
    });
  }
  segs.push(
    { p0: neckBase, c1: [X(a.neckHalfW + 10), a.neckBaseY + 2], c2: [trap[0] - sign * 10, trap[1] - 1], p1: trap },
    { p0: trap, c1: [trap[0] + sign * 5, trap[1] + 0.5], c2: [shoulder[0] + sign * 0.5, shoulder[1] - 8], p1: shoulder },
    { p0: shoulder, c1: [shoulder[0] - sign * 1, shoulder[1] + 9], c2: [chest[0] + sign * 3.5, chest[1] - 10], p1: chest },
    { p0: chest, c1: [chest[0] + sign * 0.8, chest[1] + 20], c2: [waist[0] + sign * 1.2, waist[1] - 16], p1: waist },
    { p0: waist, c1: [waist[0] - sign * 0.2, waist[1] + 5], c2: [bottom[0], bottom[1] - 5], p1: bottom }
  );
  return segs;
}

function buildClosedTorso(
  a: AvatarAnatomy,
  off: { left: SideOffset; right: SideOffset },
  inflate: number,
  fromCollar: boolean,
  endY: number,
  neckDrop = 14,
  hemCurve = 6
) {
  const left = buildTorsoSide(a, -1, off.left, inflate, fromCollar, endY);
  const right = buildTorsoSide(a, 1, off.right, inflate, fromCollar, endY);
  const rightRev = reverseSegs(right);
  const start = left[0].p0;
  const botR = rightRev[0].p0;
  const closeY = fromCollar ? a.neckBaseY + neckDrop : a.neckTopY + 5;
  return {
    left,
    right,
    path: `${segsToPath(left)} Q${a.cx},${f2(endY + hemCurve)} ${f2(botR[0])},${f2(botR[1])} ${segsToPath(rightRev, false)} Q${a.cx},${f2(closeY)} ${f2(start[0])},${f2(start[1])} Z`,
  };
}

export function getBodyContourPaths(c: CharacterAvatarConfig) {
  const a = computeAvatarAnatomy(c);
  const off = sideOffsets(c);
  const left = buildTorsoSide(a, -1, off.left, 0, false, a.waistY + 12);
  const right = buildTorsoSide(a, 1, off.right, 0, false, a.waistY + 12);
  return {
    left: segsToPath(left),
    right: segsToPath(right),
    leftAnchor: left[2].p1,
    rightAnchor: right[2].p1,
  };
}

/**
 * Dedicated neck bone mesh (rendered inside `rig-neck` so rotating the neck pivots cleanly at `neckBase`).
 */
export function renderNeckBone(ctx: OutfitRenderCtx) {
  const { c, skin, sw, shadowScale } = ctx;
  const a = computeAvatarAnatomy(c);
  const cx = a.cx;
  const nL = cx - a.neckHalfW;
  const nR = cx + a.neckHalfW;
  const topY = a.neckTopY - 8;
  const botY = a.neckBaseY + 10;
  const neckFill = `M${f2(nL)},${f2(topY)} L${f2(nL - 1.5)},${f2(botY)} Q${cx},${f2(botY + 7)} ${f2(nR + 1.5)},${f2(botY)} L${f2(nR)},${f2(topY)} Z`;

  return (
    <g data-export-part="body_skin" strokeLinecap="round" strokeLinejoin="round">
      <path d={neckFill} fill={skin.base} stroke="none" />
      {shadowScale > 0.08 && (
        <path
          d={`M${f2(nL)},${f2(a.neckTopY)} Q${cx},${f2(a.chinY + 11)} ${f2(nR)},${f2(a.neckTopY)} L${f2(nR)},${f2(a.neckTopY + 14)} Q${cx},${f2(a.chinY + 17)} ${f2(nL)},${f2(a.neckTopY + 14)} Z`}
          fill={skin.midShade}
          opacity={Math.min(0.55, 0.4 * shadowScale)}
        />
      )}
      <path
        d={`M${f2(nL)},${f2(a.neckTopY)} L${f2(nL - 0.8)},${f2(a.neckBaseY)} M${f2(nR)},${f2(a.neckTopY)} L${f2(nR + 0.8)},${f2(a.neckBaseY)}`}
        fill="none"
        stroke={skin.ink}
        strokeWidth={sw}
      />
      {c.faceDetail === 'pinta_pescoco' && <circle cx={f2(nR - 3)} cy={a.neckBaseY - 6} r="1.4" fill={skin.ink} opacity="0.85" />}
    </g>
  );
}

/** Clean flat-cel back accessories (wings, halos, tails, capes) in native 320x640 space */
export function renderBackAccessory(ctx: OutfitRenderCtx) {
  const { c, uid, sw, isHq } = ctx;
  if (c.backAccessory === 'nenhum') return null;
  const col = c.backAccessoryColor || '#7dd3fc';
  const mat = makeMat(col, c.outlineColor);
  const cx = 160;
  const shY = 166;

  switch (c.backAccessory) {
    case 'circulo_magico':
      return (
        <g transform={`translate(${cx},118)`} fill="none" stroke={col} opacity="0.65">
          <circle r="90" strokeWidth="1.6" />
          <circle r="76" strokeWidth="1.1" strokeDasharray="4 5" />
          <circle r="54" strokeWidth="1.2" opacity="0.8" />
          <polygon points="0,-76 66,38 -66,38" strokeWidth="1.2" opacity="0.7" />
          <polygon points="0,76 66,-38 -66,-38" strokeWidth="1.2" opacity="0.7" />
        </g>
      );
    case 'halo_solar':
      return (
        <g transform={`translate(${cx},112)`} stroke={col} fill="none">
          <circle r="66" fill={col} opacity="0.08" stroke="none" />
          <circle r="60" strokeWidth="2.6" opacity="0.9" />
          {Array.from({ length: 16 }, (_, i) => (
            <line
              key={i}
              x1="0"
              y1="-62"
              x2="0"
              y2={i % 2 === 0 ? '-88' : '-74'}
              strokeWidth={i % 2 === 0 ? 2.2 : 1.3}
              strokeLinecap="round"
              transform={`rotate(${i * 22.5})`}
            />
          ))}
        </g>
      );
    case 'lua_crescente':
      return (
        <g transform={`translate(${cx},110)`}>
          <path d="M22,-60 A64,64 0 1 0 22,60 A50,50 0 1 1 22,-60 Z" fill={col} stroke={mat.ink} strokeWidth={sw * 0.8} opacity="0.9" />
        </g>
      );
    case 'asas_anjo':
    case 'asas_corvo':
      return (
        <g stroke={mat.ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <path
                d="M134,178 C80,152 38,94 50,60 C70,56 96,84 116,112 C86,96 52,92 48,110 C60,124 84,132 104,142 C76,138 56,146 58,160 C74,170 98,174 120,184 C96,182 78,190 84,204 C98,210 116,204 132,202 Z"
                fill={mat.base}
              />
            </g>
          ))}
        </g>
      );
    case 'asas_demo':
    case 'asas_dragao':
      return (
        <g stroke={mat.ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <path d="M134,182 L54,66 L40,104 Q66,114 62,140 Q86,140 88,166 Q110,164 128,194 Z" fill={mat.deep} />
              <path d="M132,180 L58,78 L104,144" fill="none" stroke={mat.highlight} strokeWidth="2.2" />
            </g>
          ))}
        </g>
      );
    case 'asas_fada':
      return (
        <g stroke={col} strokeWidth={sw * 0.85} strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <path d="M138,170 C88,132 42,84 54,64 C72,56 114,90 136,148 Z" fill={col} fillOpacity="0.3" />
              <path d="M136,178 C94,170 64,184 70,204 C84,218 116,208 136,188 Z" fill={col} fillOpacity="0.25" />
            </g>
          ))}
        </g>
      );
    case 'asas_cyber':
      return (
        <g stroke={col} strokeWidth={sw * 0.85} fill={col} fillOpacity="0.18" strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <polygon points="130,172 46,78 64,78 136,152" />
              <polygon points="126,186 54,122 76,122 132,172" />
            </g>
          ))}
        </g>
      );
    case 'capa_esvoacante':
      return (
        <g stroke={mat.ink} strokeWidth={sw} strokeLinejoin="round">
          <path
            d={`M${cx - 52},${shY - 4} C${cx - 86},${shY + 40} ${cx - 106},340 ${cx - 102},520 Q${cx - 48},504 ${cx},526 Q${cx + 48},504 ${cx + 102},520 C${cx + 106},340 ${cx + 86},${shY + 40} ${cx + 52},${shY - 4} Z`}
            fill={mat.shade}
          />
        </g>
      );
    case 'estante_armas':
      return (
        <g transform={`translate(${cx},154) rotate(32)`} stroke={mat.ink} strokeWidth={sw * 0.85} strokeLinejoin="round">
          <rect x="-7" y="-110" width="14" height="146" rx="3" fill={mat.shade} />
          <rect x="-22" y="-80" width="44" height="7" rx="3" fill="#d4ad55" />
          <rect x="-4" y="-108" width="8" height="28" rx="2" fill="#4f3222" />
        </g>
      );
    case 'espadas_flutuantes':
      return (
        <g stroke={mat.ink} strokeWidth={sw * 0.7} fill={mat.base} strokeLinejoin="round">
          {[-38, 38, -62, 62].map((ang, i) => (
            <g key={i} transform={`translate(${cx},148) rotate(${ang}) translate(0,-112)`}>
              <polygon points="0,0 -4.5,18 -3,72 3,72 4.5,18" fill={mat.highlight} />
              <rect x="-9" y="70" width="18" height="4.5" rx="1.5" fill="#d4ad55" />
            </g>
          ))}
        </g>
      );
    case 'chamas':
      return (
        <g opacity={isHq ? 0.5 : 0.36} filter={`url(#softBlur_${uid})`}>
          <path d={`M${cx},18 C212,64 252,120 242,196 C232,244 198,266 ${cx},266 C122,266 88,244 78,196 C68,120 108,64 ${cx},18 Z`} fill={col} />
        </g>
      );
    default:
      return null;
  }
}

/**
 * Split torso renderer: bare torso skin only (renders behind neck & clothing).
 */
export function renderTorsoSkinOnly(ctx: OutfitRenderCtx) {
  const { c, skin, sw, shadowScale } = ctx;
  const a = computeAvatarAnatomy(c);
  const cx = a.cx;
  const off = sideOffsets(c);
  const nY = a.neckBaseY;
  const wY = a.waistY;
  const skinTorso = buildClosedTorso(a, off, 0, true, wY + 16, 4, 4);
  const skinOutlineL = segsToPath(skinTorso.left);
  const skinOutlineR = segsToPath(skinTorso.right);
  const torsoClipId = `torsoClip_${ctx.uid}`;
  const shSide = ctx.rimSide >= 0 ? 1 : -1;

  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <clipPath id={torsoClipId}>
          <path d={skinTorso.path} />
        </clipPath>
      </defs>
      <g data-export-part="body_skin">
        <path d={skinTorso.path} fill={skin.base} stroke="none" />
        <g clipPath={`url(#${torsoClipId})`} pointerEvents="none">
          {shadowScale > 0.08 && (
            <path
              d={
                shSide > 0
                  ? `M${f2(cx + a.chestHalfW * 0.44)},${a.neckTopY} C${f2(cx + a.chestHalfW * 0.6)},${a.chestY} ${f2(cx + a.waistHalfW * 0.56)},${wY} ${f2(cx + a.waistHalfW * 0.48)},${wY + 24} L${f2(cx + a.shoulderHalfW + 14)},${wY + 24} L${f2(cx + a.shoulderHalfW + 14)},${a.neckTopY} Z`
                  : `M${f2(cx - a.chestHalfW * 0.44)},${a.neckTopY} C${f2(cx - a.chestHalfW * 0.6)},${a.chestY} ${f2(cx - a.waistHalfW * 0.56)},${wY} ${f2(cx - a.waistHalfW * 0.48)},${wY + 24} L${f2(cx - a.shoulderHalfW - 14)},${wY + 24} L${f2(cx - a.shoulderHalfW - 14)},${a.neckTopY} Z`
              }
              fill={skin.midShade}
              opacity={Math.min(0.42, 0.28 * shadowScale)}
            />
          )}
          <g fill="none" stroke={skin.ink} strokeWidth={Math.max(0.9, sw * 0.48)} opacity="0.32">
            <path d={`M${f2(cx - 5)},${f2(nY + 10)} Q${f2(cx - 15)},${f2(nY + 12)} ${f2(cx - 24)},${f2(nY + 8)}`} />
            <path d={`M${f2(cx + 5)},${f2(nY + 10)} Q${f2(cx + 15)},${f2(nY + 12)} ${f2(cx + 24)},${f2(nY + 8)}`} />
          </g>
        </g>
        <path d={`${skinOutlineL} ${skinOutlineR}`} fill="none" stroke={skin.ink} strokeWidth={sw} />
      </g>
    </g>
  );
}

/**
 * Split neck accessories renderer (chokers, necklaces, ties, bowties).
 * Can be placed either in front of or behind the collar via layer depth settings.
 */
export function renderNeckAccessoriesOnly(ctx: OutfitRenderCtx) {
  const { c, sw } = ctx;
  const hidden = ctx.hidden || {};
  if (hidden.necklace || c.necklace === 'nenhum') return null;
  const a = computeAvatarAnatomy(c);
  const cx = a.cx;
  const nL = cx - a.neckHalfW;
  const nR = cx + a.neckHalfW;
  const nY = a.neckBaseY;
  const detailSw = Math.max(1.1, sw * 0.68);
  const neckColMat = makeMat(c.necklaceColor || c.earringsColor || '#d4ad55', c.outlineColor);

  return (
    <g data-export-part="necklace" stroke={neckColMat.ink} strokeLinecap="round" strokeLinejoin="round">
      {c.necklace === 'gravata' && (
        <g>
          <polygon points={`${cx - 4},${nY + 6} ${cx + 4},${nY + 6} ${cx + 3},${nY + 14} ${cx - 3},${nY + 14}`} fill={neckColMat.base} strokeWidth={detailSw} />
          <polygon points={`${cx - 3},${nY + 14} ${cx + 3},${nY + 14} ${cx + 6},${nY + 46} ${cx},${nY + 54} ${cx - 6},${nY + 46}`} fill={neckColMat.base} strokeWidth={detailSw} />
        </g>
      )}
      {c.necklace === 'laco_borboleta' && (
        <g>
          <polygon points={`${cx - 12},${nY + 2} ${cx - 2},${nY + 8} ${cx - 12},${nY + 14}`} fill={neckColMat.base} strokeWidth={detailSw} />
          <polygon points={`${cx + 12},${nY + 2} ${cx + 2},${nY + 8} ${cx + 12},${nY + 14}`} fill={neckColMat.base} strokeWidth={detailSw} />
          <circle cx={cx} cy={nY + 8} r="2.8" fill={neckColMat.shade} strokeWidth={detailSw} />
        </g>
      )}
      {(c.necklace === 'choker' || c.necklace === 'choker_laco' || c.necklace === 'gargantilha_renda') && (
        <g>
          <path d={`M${f2(nL - 1)},${nY - 8} Q${cx},${nY - 3} ${f2(nR + 1)},${nY - 8} L${f2(nR + 2)},${nY - 1} Q${cx},${nY + 4} ${f2(nL - 2)},${nY - 1} Z`} fill="#1E1410" strokeWidth={detailSw} />
          <circle cx={cx} cy={nY - 3} r="2.5" fill={neckColMat.highlight} strokeWidth={detailSw * 0.8} />
        </g>
      )}
      {c.necklace !== 'gravata' && c.necklace !== 'laco_borboleta' && c.necklace !== 'choker' && c.necklace !== 'choker_laco' && c.necklace !== 'gargantilha_renda' && (
        <g>
          <path d={`M${f2(nL)},${nY + 2} Q${cx},${nY + 22} ${f2(nR)},${nY + 2}`} fill="none" stroke={neckColMat.ink} strokeWidth={detailSw} />
          <circle cx={cx} cy={nY + 16} r="3.6" fill={neckColMat.base} strokeWidth={detailSw * 0.85} />
        </g>
      )}
    </g>
  );
}

/**
 * Split torso clothing renderer: tops, shirts, turtlenecks, hoodies, collars & folds.
 * Renders ABOVE `rig-neck` by default so collars hug the neck naturally.
 */
export function renderTorsoClothingOnly(ctx: OutfitRenderCtx) {
  const { c, skin, outfit, accent, collar, sw, shadowScale } = ctx;
  const a = computeAvatarAnatomy(c);
  const cx = a.cx;
  const off = sideOffsets(c);
  const hidden = ctx.hidden || {};
  const hasOutfit = !hidden.outfit && c.outfit !== 'nenhum' && c.outfit !== 'sem_camisa';
  const hasCollar = !hidden.collar && c.collar !== 'nenhum';
  if (!hasOutfit && !hasCollar) return null;

  const nL = cx - a.neckHalfW;
  const nR = cx + a.neckHalfW;
  const sL = cx - a.shoulderHalfW + off.left.dx;
  const sR = cx + a.shoulderHalfW + off.right.dx;
  const wL = cx - a.waistHalfW;
  const wR = cx + a.waistHalfW;
  const nY = a.neckBaseY;
  const shY = a.shoulderY;
  const wY = a.waistY;
  const isCropped = c.outfit === 'cropped';
  const isOversized = c.outfit === 'camiseta_oversized' || c.outfit === 'sueter' || c.outfit === 'moletom';
  const shirtHemY = isCropped ? wY - 14 : isOversized ? wY + 24 : wY + 14;

  const shirtShell = buildClosedTorso(a, off, isOversized ? 5.2 : 2.6, true, shirtHemY, 15, 7).path;
  const ink = outfit.ink;
  const cInk = collar.ink;
  const detailSw = Math.max(1.1, sw * 0.68);
  const shirtClipId = `shirtClip_${ctx.uid}`;
  const shSide = ctx.rimSide >= 0 ? 1 : -1;

  const renderShirtFoldsAndShade = () => {
    if (shadowScale <= 0.05) return null;
    const shOp = Math.min(0.46, 0.3 * shadowScale);
    return (
      <g clipPath={`url(#${shirtClipId})`} pointerEvents="none">
        <path
          d={
            shSide > 0
              ? `M${f2(cx + a.chestHalfW * 0.42)},${nY - 6} C${f2(cx + a.chestHalfW * 0.56)},${a.chestY} ${f2(cx + a.waistHalfW * 0.52)},${wY - 6} ${f2(cx + a.waistHalfW * 0.44)},${shirtHemY + 12} L${f2(cx + a.shoulderHalfW + 18)},${shirtHemY + 12} L${f2(cx + a.shoulderHalfW + 18)},${nY - 6} Z`
              : `M${f2(cx - a.chestHalfW * 0.42)},${nY - 6} C${f2(cx - a.chestHalfW * 0.56)},${a.chestY} ${f2(cx - a.waistHalfW * 0.52)},${wY - 6} ${f2(cx - a.waistHalfW * 0.44)},${shirtHemY + 12} L${f2(cx - a.shoulderHalfW - 18)},${shirtHemY + 12} L${f2(cx - a.shoulderHalfW - 18)},${nY - 6} Z`
          }
          fill={outfit.shade}
          opacity={shOp}
          stroke="none"
        />
        {!a.isBack && (
          <g fill="none" stroke={ink} strokeWidth={Math.max(0.95, sw * 0.54)} opacity={Math.min(0.55, 0.36 * shadowScale)}>
            <path d={`M${f2(cx - a.chestHalfW + 3)},${f2(a.chestY + 6)} Q${f2(cx - a.chestHalfW * 0.58)},${f2(a.chestY + 14)} ${f2(cx - a.chestHalfW * 0.32)},${f2(a.chestY + 24)}`} />
            <path d={`M${f2(cx + a.chestHalfW - 3)},${f2(a.chestY + 12)} Q${f2(cx + a.chestHalfW * 0.52)},${f2(a.chestY + 24)} ${f2(cx + a.chestHalfW * 0.14)},${f2(wY - 12)}`} />
            <path d={`M${f2(cx - a.waistHalfW + 6)},${f2(wY - 8)} Q${f2(cx - 4)},${f2(wY - 2)} ${f2(cx + 8)},${f2(wY - 6)}`} opacity="0.65" />
          </g>
        )}
      </g>
    );
  };

  const renderTop = () => {
    if (!hasOutfit) return null;
    const o = c.outfit;

    if (o === 'camiseta' || o === 'camiseta_oversized' || o === 'camiseta_estampada' || o === 'cropped') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 2.5)},${f2(nY - 1)} Q${cx},${f2(nY + 16)} ${f2(nR + 2.5)},${f2(nY - 1)}`} fill="none" strokeWidth={sw} />
          {o === 'camiseta_estampada' && (
            <g stroke="none">
              <path
                d={`M${cx - 18},${shY + 38} C${cx - 20},${shY + 28} ${cx - 12},${shY + 22} ${cx - 5},${shY + 26} C${cx + 2},${shY + 22} ${cx + 10},${shY + 24} ${cx + 12},${shY + 32} C${cx + 17},${shY + 26} ${cx + 22},${shY + 18} ${cx + 20},${shY + 12} C${cx + 25},${shY + 15} ${cx + 24},${shY + 28} ${cx + 17},${shY + 38} L${cx + 15},${shY + 50} L${cx + 9},${shY + 50} L${cx + 8},${shY + 43} L${cx - 7},${shY + 43} L${cx - 8},${shY + 50} L${cx - 14},${shY + 50} Z`}
                fill="#141110"
              />
              <circle cx={cx - 11} cy={shY + 31} r="1.8" fill="#ffffff" />
              <circle cx={cx - 5} cy={shY + 31} r="1.8" fill="#ffffff" />
            </g>
          )}
        </g>
      );
    }

    if (o === 'corset') {
      const topY = a.chestY - 8;
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path
            d={`M${f2(wL - 1)},${wY + 10} C${f2(wL - 2)},${wY - 16} ${f2(cx - a.chestHalfW)},${a.chestY + 2} ${f2(cx - a.chestHalfW + 2)},${topY} Q${cx - 10},${topY - 5} ${cx},${topY + 5} Q${cx + 10},${topY - 5} ${f2(cx + a.chestHalfW - 2)},${topY} C${f2(cx + a.chestHalfW)},${a.chestY + 2} ${f2(wR + 2)},${wY - 16} ${f2(wR + 1)},${wY + 10} Q${cx},${wY + 18} ${f2(wL - 1)},${wY + 10} Z`}
            fill={outfit.base}
            strokeWidth={sw}
          />
          <path d={`M${f2(cx - a.waistHalfW * 0.52)},${topY + 4} L${f2(cx - a.waistHalfW * 0.48)},${wY + 10} M${f2(cx + a.waistHalfW * 0.52)},${topY + 4} L${f2(cx + a.waistHalfW * 0.48)},${wY + 10}`} fill="none" stroke={ink} strokeWidth={detailSw * 0.85} opacity="0.65" />
          <path d={`M${cx - 5},${topY + 12} L${cx + 5},${topY + 22} M${cx + 5},${topY + 12} L${cx - 5},${topY + 22} M${cx - 5},${topY + 26} L${cx + 5},${topY + 36} M${cx + 5},${topY + 26} L${cx - 5},${topY + 36} M${cx - 5},${topY + 40} L${cx + 5},${topY + 50} M${cx + 5},${topY + 40} L${cx - 5},${topY + 50}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw} />
        </g>
      );
    }

    if (o === 'camisa_vitoriana') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${cx - 9},${nY + 4} Q${cx},${nY + 12} ${cx + 9},${nY + 4} L${cx + 12},${a.chestY + 18} Q${cx + 6},${a.chestY + 24} ${cx},${a.chestY + 20} Q${cx - 6},${a.chestY + 24} ${cx - 12},${a.chestY + 18} Z`} fill={accent.highlight} strokeWidth={detailSw} />
          <path d={`M${cx - 10},${a.chestY + 4} Q${cx},${a.chestY + 10} ${cx + 10},${a.chestY + 4}`} fill="none" strokeWidth={detailSw * 0.85} />
          <circle cx={cx} cy={nY + 11} r="3" fill={accent.base} strokeWidth={detailSw * 0.8} />
        </g>
      );
    }

    if (o === 'tunica') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 3)},${nY} L${cx},${shY + 28} L${f2(nR + 3)},${nY}`} fill="none" stroke={accent.base} strokeWidth={sw * 1.1} />
          <path d={`M${cx - 4},${shY + 14} L${cx + 4},${shY + 19} M${cx + 4},${shY + 14} L${cx - 4},${shY + 19}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw} />
        </g>
      );
    }

    if (o === 'peitoral_tatico') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.shade} strokeWidth={sw} />
          <path d={`M${f2(cx - a.chestHalfW + 2)},${a.chestY - 8} L${f2(cx + a.chestHalfW - 2)},${a.chestY - 8} L${f2(wR - 2)},${wY - 4} L${f2(wL + 2)},${wY - 4} Z`} fill={outfit.base} strokeWidth={sw * 0.92} />
          <rect x={f2(cx - a.waistHalfW + 6)} y={wY - 22} width="12" height="14" rx="2" fill={accent.base} strokeWidth={detailSw} />
          <rect x={f2(cx + a.waistHalfW - 18)} y={wY - 22} width="12" height="14" rx="2" fill={accent.base} strokeWidth={detailSw} />
        </g>
      );
    }

    if (o === 'regata') {
      const strapL = cx - a.chestHalfW * 0.72;
      const strapR = cx + a.chestHalfW * 0.72;
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path
            d={`M${f2(wL - 2)},${shirtHemY} C${f2(wL - 3)},${wY - 18} ${f2(cx - a.chestHalfW - 2)},${a.chestY + 8} ${f2(cx - a.chestHalfW - 1)},${a.chestY - 4} C${f2(cx - a.chestHalfW + 4)},${shY + 10} ${f2(strapL - 4)},${shY - 2} ${f2(strapL - 2)},${nY + 2} L${f2(strapL + 8)},${nY + 1} C${f2(strapL + 8)},${shY + 22} ${f2(strapR - 8)},${shY + 22} ${f2(strapR - 8)},${nY + 1} L${f2(strapR + 2)},${nY + 2} C${f2(strapR + 4)},${shY - 2} ${f2(cx + a.chestHalfW - 4)},${shY + 10} ${f2(cx + a.chestHalfW + 1)},${a.chestY - 4} C${f2(cx + a.chestHalfW + 2)},${a.chestY + 8} ${f2(wR + 3)},${wY - 18} ${f2(wR + 2)},${shirtHemY} Q${cx},${shirtHemY + 7} ${f2(wL - 2)},${shirtHemY} Z`}
            fill={outfit.base}
            strokeWidth={sw}
          />
          <path
            d={`M${f2(wL - 1.5)},${shirtHemY - 7} Q${cx},${shirtHemY} ${f2(wR + 1.5)},${shirtHemY - 7} L${f2(wR + 2)},${shirtHemY} Q${cx},${shirtHemY + 7} ${f2(wL - 2)},${shirtHemY} Z`}
            fill={accent.base}
            strokeWidth={sw}
          />
        </g>
      );
    }

    if (o === 'regata_alcinha') {
      const topY = a.chestY - 10;
      const stL = cx - a.chestHalfW * 0.68;
      const stR = cx + a.chestHalfW * 0.68;
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${f2(stL)},${nY + 2} L${f2(stL + 1)},${topY} M${f2(stR)},${nY + 2} L${f2(stR - 1)},${topY}`} fill="none" stroke={accent.base} strokeWidth={sw * 1.15} />
          <path
            d={`M${f2(wL - 2)},${shirtHemY} C${f2(wL - 2)},${wY - 18} ${f2(cx - a.chestHalfW - 1)},${a.chestY + 4} ${f2(stL - 3)},${topY} Q${cx - 8},${topY + 8} ${cx},${topY + 11} Q${cx + 8},${topY + 8} ${f2(stR + 3)},${topY} C${f2(cx + a.chestHalfW + 1)},${a.chestY + 4} ${f2(wR + 2)},${wY - 18} ${f2(wR + 2)},${shirtHemY} Q${cx},${shirtHemY + 7} ${f2(wL - 2)},${shirtHemY} Z`}
            fill={outfit.base}
            strokeWidth={sw}
          />
        </g>
      );
    }

    if (o === 'ombro_caido') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path
            d={`M${f2(wL - 3)},${shirtHemY} C${f2(wL - 4)},${wY - 22} ${f2(cx - a.chestHalfW - 4)},${a.chestY} ${f2(sL - 2)},${shY + 6} Q${cx},${shY + 16} ${f2(sR + 2)},${shY + 6} C${f2(cx + a.chestHalfW + 4)},${a.chestY} ${f2(wR + 4)},${wY - 22} ${f2(wR + 3)},${shirtHemY} Q${cx},${shirtHemY + 7} ${f2(wL - 3)},${shirtHemY} Z`}
            fill={outfit.base}
            strokeWidth={sw}
          />
          <path d={`M${f2(sL + 4)},${shY + 9} Q${cx},${shY + 18} ${f2(sR - 4)},${shY + 9}`} fill="none" strokeWidth={detailSw} opacity="0.65" />
        </g>
      );
    }

    if (o === 'decote_v') {
      const vPath = buildClosedTorso(a, off, 2.2, true, shirtHemY, 34, 7).path;
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={vPath} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 3)},${nY} L${cx},${shY + 26} L${f2(nR + 3)},${nY}`} fill="none" strokeWidth={sw * 0.9} />
        </g>
      );
    }

    if (o === 'camisa_aberta' || o === 'blazer' || o === 'colegial') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path
            d={`M${f2(nL - 3)},${nY - 1} L${cx - 2},${nY + 15} L${f2(nL - 12)},${nY + 19} Z M${f2(nR + 3)},${nY - 1} L${cx + 2},${nY + 15} L${f2(nR + 12)},${nY + 19} Z`}
            fill={outfit.highlight}
            strokeWidth={sw * 0.9}
          />
          <line x1={cx} y1={nY + 15} x2={cx} y2={shirtHemY + 3} strokeWidth={detailSw} />
          <circle cx={cx} cy={shY + 22} r="1.5" fill={ink} stroke="none" />
          <circle cx={cx} cy={shY + 36} r="1.5" fill={ink} stroke="none" />
          <circle cx={cx} cy={shY + 50} r="1.5" fill={ink} stroke="none" />
        </g>
      );
    }

    if (o === 'gola_alta' || o === 'listrada_gola') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          {o === 'listrada_gola' && (
            <g stroke={accent.base} strokeWidth="4.5" opacity="0.85">
              <line x1={f2(cx - a.chestHalfW + 1)} y1={a.chestY - 4} x2={f2(cx + a.chestHalfW - 1)} y2={a.chestY - 4} />
              <line x1={f2(cx - a.chestHalfW + 3)} y1={a.chestY + 14} x2={f2(cx + a.chestHalfW - 3)} y2={a.chestY + 14} />
              <line x1={f2(wL + 1)} y1={wY - 12} x2={f2(wR - 1)} y2={wY - 12} />
            </g>
          )}
          {/* Turtleneck collar hugging the neck cleanly */}
          <path
            d={`M${f2(nL - 2)},${nY - 14} Q${cx},${nY - 9} ${f2(nR + 2)},${nY - 14} L${f2(nR + 3.5)},${nY + 5} Q${cx},${nY + 11} ${f2(nL - 3.5)},${nY + 5} Z`}
            fill={outfit.base}
            strokeWidth={sw}
          />
          <path
            d={`M${f2(nL - 1.2)},${nY - 6} Q${cx},${nY - 2} ${f2(nR + 1.2)},${nY - 6}`}
            fill="none"
            stroke={ink}
            strokeWidth={detailSw * 0.78}
            opacity="0.55"
          />
        </g>
      );
    }

    if (o === 'moletom' || o === 'sueter' || o === 'jaqueta' || o === 'couro' || o === 'trench' || o === 'cyber') {
      const isZip = o === 'jaqueta' || o === 'couro' || o === 'trench' || o === 'cyber';
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path
            d={`M${f2(wL - 2)},${shirtHemY - 8} Q${cx},${shirtHemY - 1} ${f2(wR + 2)},${shirtHemY - 8} L${f2(wR + 2.5)},${shirtHemY} Q${cx},${shirtHemY + 7} ${f2(wL - 2.5)},${shirtHemY} Z`}
            fill={isZip ? outfit.shade : accent.base}
            strokeWidth={sw}
          />
          {isZip ? (
            <g>
              <line x1={cx} y1={nY + 8} x2={cx} y2={shirtHemY + 3} stroke={accent.highlight} strokeWidth={sw * 0.95} />
              <path
                d={`M${f2(nL - 2.5)},${nY - 7} Q${cx},${nY + 5} ${f2(nR + 2.5)},${nY - 7} L${f2(nR + 4.5)},${nY + 8} Q${cx},${nY + 16} ${f2(nL - 4.5)},${nY + 8} Z`}
                fill={outfit.shade}
                strokeWidth={sw * 0.9}
              />
            </g>
          ) : (
            <g>
              <path
                d={`M${f2(nL - 6.5)},${nY - 3} Q${cx},${nY + 19} ${f2(nR + 6.5)},${nY - 3} Q${cx},${nY + 9} ${f2(nL - 6.5)},${nY - 3} Z`}
                fill={accent.base}
                strokeWidth={sw * 0.9}
              />
              {o === 'moletom' && (
                <g>
                  <path d={`M${cx - 6},${nY + 13} L${cx - 7},${a.chestY + 14} M${cx + 6},${nY + 13} L${cx + 7},${a.chestY + 14}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw * 1.15} />
                  <path d={`M${f2(wL + 8)},${shirtHemY - 8} L${f2(wL + 12)},${wY - 10} L${f2(wR - 12)},${wY - 10} L${f2(wR - 8)},${shirtHemY - 8} Z`} fill={outfit.shade} strokeWidth={detailSw} opacity="0.82" />
                </g>
              )}
            </g>
          )}
        </g>
      );
    }

    if (o === 'kimono' || o === 'samurai') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 2)},${nY} L${cx + 12},${wY - 2} M${f2(nR + 2)},${nY} L${cx - 6},${a.chestY + 12}`} fill="none" stroke={accent.base} strokeWidth={sw * 1.5} />
          <path d={`M${f2(nL - 2)},${nY} L${cx + 12},${wY - 2} M${f2(nR + 2)},${nY} L${cx - 6},${a.chestY + 12}`} fill="none" stroke={ink} strokeWidth={detailSw} />
          <rect x={f2(wL - 2)} y={wY - 8} width={f2((a.waistHalfW + 2) * 2)} height="14" rx="3" fill={accent.base} strokeWidth={sw} />
        </g>
      );
    }

    return (
      <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
        <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
        <path d={`M${f2(nL - 3)},${nY} Q${cx},${nY + 16} ${f2(nR + 3)},${nY}`} fill="none" stroke={accent.base} strokeWidth={sw} />
      </g>
    );
  };

  const renderCollarLayer = () => {
    if (!hasCollar) return null;
    const colId = c.collar;

    if (colId === 'cardiga' || colId === 'blazer_aberto' || colId === 'blazer_floral' || colId === 'jaqueta_gola' || colId === 'flanela') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinecap="round" strokeLinejoin="round">
          <path
            d={`M${f2(nL - 5)},${nY} L${f2(cx - 10)},${shirtHemY + 2} L${f2(wL - 4)},${shirtHemY + 1} C${f2(wL - 5)},${wY - 20} ${f2(cx - a.chestHalfW - 4)},${a.chestY} ${f2(sL - 2)},${shY + 8} C${f2(sL)},${shY - 6} ${f2(nL - 10)},${nY + 2} ${f2(nL - 5)},${nY} Z`}
            fill={collar.base}
            strokeWidth={sw}
          />
          <path
            d={`M${f2(nR + 5)},${nY} L${f2(cx + 10)},${shirtHemY + 2} L${f2(wR + 4)},${shirtHemY + 1} C${f2(wR + 5)},${wY - 20} ${f2(cx + a.chestHalfW + 4)},${a.chestY} ${f2(sR + 2)},${shY + 8} C${f2(sR)},${shY - 6} ${f2(nR + 10)},${nY + 2} ${f2(nR + 5)},${nY} Z`}
            fill={collar.base}
            strokeWidth={sw}
          />
        </g>
      );
    }

    if (colId === 'cachecol' || colId === 'cachecol_tricot' || colId === 'bandana') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinecap="round" strokeLinejoin="round">
          <path
            d={`M${f2(nL - 5)},${nY - 5} Q${cx},${nY + 9} ${f2(nR + 5)},${nY - 5} L${f2(nR + 8)},${nY + 10} Q${cx},${nY + 22} ${f2(nL - 8)},${nY + 10} Z`}
            fill={collar.base}
            strokeWidth={sw}
          />
          <path d={`M${cx - 8},${nY + 13} L${cx - 13},${nY + 46} L${cx + 2},${nY + 46} L${cx + 4},${nY + 14} Z`} fill={collar.shade} strokeWidth={sw} />
        </g>
      );
    }

    if (colId === 'suspensorios') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${f2(nL - 10)},${nY + 2} L${f2(wL + 8)},${shirtHemY} L${f2(wL + 15)},${shirtHemY} L${f2(nL - 3)},${nY + 2} Z`} fill={collar.base} strokeWidth={sw * 0.9} />
          <path d={`M${f2(nR + 10)},${nY + 2} L${f2(wR - 8)},${shirtHemY} L${f2(wR - 15)},${shirtHemY} L${f2(nR + 3)},${nY + 2} Z`} fill={collar.base} strokeWidth={sw * 0.9} />
        </g>
      );
    }

    return (
      <g data-export-part="collar" stroke={cInk} strokeLinecap="round" strokeLinejoin="round">
        <path
          d={`M${f2(nL - 8)},${nY - 1} Q${cx},${nY + 18} ${f2(nR + 8)},${nY - 1} L${f2(nR + 14)},${nY + 14} Q${cx},${nY + 28} ${f2(nL - 14)},${nY + 14} Z`}
          fill={collar.base}
          strokeWidth={sw}
        />
      </g>
    );
  };

  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <clipPath id={shirtClipId}>
          <path d={shirtShell} />
        </clipPath>
      </defs>
      {hasOutfit && shadowScale > 0.08 && (
        <path
          d={`M${f2(wL - 2)},${shirtHemY} Q${cx},${shirtHemY + 8} ${f2(wR + 2)},${shirtHemY} L${f2(wR + 2)},${shirtHemY + 6} Q${cx},${shirtHemY + 14} ${f2(wL - 2)},${shirtHemY + 6} Z`}
          fill={skin.midShade}
          opacity={Math.min(0.36, 0.25 * shadowScale)}
          stroke="none"
          pointerEvents="none"
        />
      )}
      {renderTop()}
      {hasOutfit && renderShirtFoldsAndShade()}
      {renderCollarLayer()}
    </g>
  );
}

/**
 * Legacy combined wrapper (skin + clothing + neck accessories).
 */
export function renderBodyAndOutfit(ctx: OutfitRenderCtx) {
  return (
    <g>
      {renderTorsoSkinOnly(ctx)}
      {renderTorsoClothingOnly(ctx)}
      {renderNeckAccessoriesOnly(ctx)}
    </g>
  );
}
