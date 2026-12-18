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
      {c.faceDetail === 'tatuagem_pescoco' && (
        <g fill="none" stroke={c.faceDetailColor || '#1e1b24'} strokeWidth="1.05" opacity="0.78" strokeLinecap="round">
          <path d={`M${f2(nR - 2)},${a.neckTopY + 12} C${f2(nR - 7)},${a.neckTopY + 18} ${f2(nR - 5)},${a.neckBaseY - 8} ${f2(nR - 9)},${a.neckBaseY - 3}`} />
          <path d={`M${f2(nR - 6)},${a.neckTopY + 17} Q${f2(nR - 10)},${a.neckTopY + 15} ${f2(nR - 11)},${a.neckTopY + 20}`} />
          <circle cx={f2(nR - 5)} cy={a.neckTopY + 14} r="1.1" fill={c.faceDetailColor || '#1e1b24'} stroke="none" />
        </g>
      )}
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
    case 'asas_corvo':
      return (
        <g stroke={mat.ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <path
                d="M134,176 C84,138 36,78 44,46 L72,64 L54,84 L88,96 L56,118 L92,130 L64,154 L104,164 L82,188 L128,198 Z"
                fill={mat.deep}
              />
              <path d="M128,176 L62,74 M124,184 L68,120" fill="none" stroke={mat.shade} strokeWidth={sw * 0.65} />
            </g>
          ))}
        </g>
      );
    case 'asas_demo':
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
    case 'asas_dragao':
      return (
        <g stroke={mat.ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <path d="M134,180 L76,94 L32,64 L44,122 Q68,128 66,156 Q90,152 94,182 Q114,176 130,204 Z" fill={mat.shade} />
              <path d="M132,178 L76,94 L36,68 M76,94 L66,154 M76,94 L94,178" fill="none" stroke={mat.ink} strokeWidth={sw * 0.9} />
              <path d="M74,92 L66,76 L82,84 Z" fill={mat.highlight} />
            </g>
          ))}
        </g>
      );
    case 'cauda_gato':
      return (
        <path
          d="M178,308 C222,318 258,290 250,248 C246,226 266,214 274,228 C280,244 264,264 268,292 C272,324 230,342 178,324 Z"
          fill={mat.base}
          stroke={mat.ink}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case 'cauda_raposa':
      return (
        <g stroke={mat.ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M180,312 C230,324 278,288 272,228 C268,200 246,192 232,216 C220,238 234,274 180,298 Z" fill={mat.base} />
          <path d="M244,204 C256,196 270,206 272,226 C260,224 250,218 244,204 Z" fill="#f8fafc" stroke="none" />
        </g>
      );
    case 'cauda_demo':
      return (
        <g stroke={mat.ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M178,312 C226,330 264,302 256,256 C252,238 264,226 274,224" fill="none" stroke={mat.ink} strokeWidth={sw * 2.2} />
          <path d="M178,312 C226,330 264,302 256,256 C252,238 264,226 274,224" fill="none" stroke={mat.deep} strokeWidth={sw * 1.15} />
          <polygon points="274,224 268,210 292,220 272,236" fill={mat.base} />
        </g>
      );
    case 'galhos':
      return (
        <g fill="none" stroke={mat.ink} strokeWidth={sw * 1.2} strokeLinecap="round" strokeLinejoin="round">
          {[-1, 1].map((s) => (
            <g key={s} transform={s < 0 ? '' : 'translate(320,0) scale(-1,1)'}>
              <path d="M136,162 C104,132 76,94 64,46 M96,116 L62,102 M80,84 L106,66 M72,68 L48,54" stroke={mat.shade} strokeWidth={sw * 1.6} />
              <circle cx="64" cy="46" r="4" fill={mat.highlight} stroke={mat.ink} strokeWidth="1" />
              <circle cx="62" cy="102" r="3.5" fill={mat.highlight} stroke={mat.ink} strokeWidth="1" />
              <circle cx="106" cy="66" r="3.5" fill={mat.highlight} stroke={mat.ink} strokeWidth="1" />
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
      {c.necklace === 'choker' && (
        <g>
          <path d={`M${f2(nL - 1)},${nY - 8} Q${cx},${nY - 3} ${f2(nR + 1)},${nY - 8} L${f2(nR + 2)},${nY - 1} Q${cx},${nY + 4} ${f2(nL - 2)},${nY - 1} Z`} fill="#1E1410" strokeWidth={detailSw} />
          <circle cx={cx} cy={nY - 3} r="2.6" fill={neckColMat.highlight} strokeWidth={detailSw * 0.8} />
        </g>
      )}
      {c.necklace === 'choker_laco' && (
        <g>
          <path d={`M${f2(nL - 1)},${nY - 7} Q${cx},${nY - 2} ${f2(nR + 1)},${nY - 7} L${f2(nR + 1.5)},${nY - 2} Q${cx},${nY + 3} ${f2(nL - 1.5)},${nY - 2} Z`} fill={neckColMat.base} strokeWidth={detailSw} />
          <polygon points={`${cx - 9},${nY - 4} ${cx - 1},${nY} ${cx - 9},${nY + 5}`} fill={neckColMat.highlight} strokeWidth={detailSw * 0.85} />
          <polygon points={`${cx + 9},${nY - 4} ${cx + 1},${nY} ${cx + 9},${nY + 5}`} fill={neckColMat.highlight} strokeWidth={detailSw * 0.85} />
          <circle cx={cx} cy={nY} r="2.2" fill={neckColMat.shade} strokeWidth={detailSw * 0.8} />
        </g>
      )}
      {c.necklace === 'gargantilha_renda' && (
        <g>
          <path d={`M${f2(nL - 1.5)},${nY - 9} Q${cx},${nY - 4} ${f2(nR + 1.5)},${nY - 9} L${f2(nR + 2)},${nY} Q${cx},${nY + 5} ${f2(nL - 2)},${nY} Z`} fill={neckColMat.deep} strokeWidth={detailSw} />
          <path d={`M${f2(nL - 1)},${nY} Q${cx - 6},${nY + 6} ${cx},${nY + 3} Q${cx + 6},${nY + 6} ${f2(nR + 1)},${nY}`} fill="none" stroke={neckColMat.highlight} strokeWidth={detailSw * 0.9} />
        </g>
      )}
      {c.necklace === 'lenco_pescoco' && (
        <g>
          <path d={`M${f2(nL - 4)},${nY - 4} Q${cx},${nY + 8} ${f2(nR + 4)},${nY - 4} L${f2(nR + 6)},${nY + 8} Q${cx},${nY + 18} ${f2(nL - 6)},${nY + 8} Z`} fill={neckColMat.base} strokeWidth={detailSw} />
          <path d={`M${cx - 3},${nY + 11} L${cx - 10},${nY + 30} L${cx + 1},${nY + 26} L${cx + 4},${nY + 11} Z`} fill={neckColMat.shade} strokeWidth={detailSw} />
        </g>
      )}
      {c.necklace === 'xale_fino' && (
        <path d={`M${f2(nL - 8)},${nY + 2} Q${cx},${nY + 10} ${f2(nR + 8)},${nY + 2} L${cx},${nY + 34} Z`} fill={neckColMat.base} strokeWidth={detailSw} />
      )}
      {c.necklace === 'perolas' && (
        <g fill="#f8fafc" strokeWidth={detailSw * 0.65}>
          {[-12, -8.5, -4.5, 0, 4.5, 8.5, 12].map((ox, i) => (
            <circle key={i} cx={cx + ox} cy={nY + 4 + (1 - Math.abs(ox) / 14) * 10} r="2.3" />
          ))}
        </g>
      )}
      {c.necklace === 'gola_marinheiro' && (
        <g>
          <path d={`M${f2(nL - 14)},${nY + 1} L${cx},${nY + 22} L${f2(nR + 14)},${nY + 1} L${f2(nR + 18)},${nY + 14} L${cx},${nY + 28} L${f2(nL - 18)},${nY + 14} Z`} fill={neckColMat.base} strokeWidth={detailSw} />
          <path d={`M${f2(nL - 12)},${nY + 8} L${cx},${nY + 24} L${f2(nR + 12)},${nY + 8}`} fill="none" stroke="#ffffff" strokeWidth="1.2" />
        </g>
      )}
      {c.necklace === 'corrente_elos' && (
        <g fill="none" stroke={neckColMat.deep} strokeWidth={detailSw * 1.45} strokeDasharray="3.2 2.2">
          <path d={`M${f2(nL - 1)},${nY + 1} Q${cx},${nY + 21} ${f2(nR + 1)},${nY + 1}`} />
        </g>
      )}
      {c.necklace === 'cordao_fino' && (
        <path d={`M${f2(nL)},${nY + 2} Q${cx},${nY + 20} ${f2(nR)},${nY + 2}`} fill="none" stroke={neckColMat.base} strokeWidth={detailSw * 0.9} />
      )}
      {c.necklace === 'corrente_dupla' && (
        <g fill="none" stroke={neckColMat.base} strokeWidth={detailSw * 0.95}>
          <path d={`M${f2(nL)},${nY + 1} Q${cx},${nY + 15} ${f2(nR)},${nY + 1}`} />
          <path d={`M${f2(nL - 1)},${nY + 3} Q${cx},${nY + 26} ${f2(nR + 1)},${nY + 3}`} />
        </g>
      )}
      {c.necklace === 'pingente_coracao' && (
        <g>
          <path d={`M${f2(nL)},${nY + 2} Q${cx},${nY + 18} ${f2(nR)},${nY + 2}`} fill="none" stroke={neckColMat.ink} strokeWidth={detailSw * 0.85} />
          <path d={`M${cx},${nY + 22} C${cx - 5},${nY + 17} ${cx - 5},${nY + 12} ${cx},${nY + 15} C${cx + 5},${nY + 12} ${cx + 5},${nY + 17} ${cx},${nY + 22} Z`} fill={neckColMat.base} strokeWidth={detailSw * 0.8} />
        </g>
      )}
      {c.necklace === 'camafeu' && (
        <g>
          <path d={`M${f2(nL - 1)},${nY - 2} Q${cx},${nY + 10} ${f2(nR + 1)},${nY - 2}`} fill="none" stroke={neckColMat.ink} strokeWidth={detailSw} />
          <ellipse cx={cx} cy={nY + 12} rx="4.5" ry="6" fill={neckColMat.base} strokeWidth={detailSw * 0.85} />
          <ellipse cx={cx} cy={nY + 12} rx="2.4" ry="3.5" fill={neckColMat.highlight} stroke="none" />
        </g>
      )}
      {c.necklace === 'laco_fita' && (
        <g>
          <path d={`M${f2(nL - 1)},${nY} Q${cx},${nY + 8} ${f2(nR + 1)},${nY}`} fill="none" stroke={neckColMat.base} strokeWidth={detailSw * 1.4} />
          <path d={`M${cx - 2},${nY + 6} L${cx - 9},${nY + 24} M${cx + 2},${nY + 6} L${cx + 9},${nY + 24}`} fill="none" stroke={neckColMat.base} strokeWidth={detailSw * 1.6} />
          <circle cx={cx} cy={nY + 6} r="2.6" fill={neckColMat.highlight} strokeWidth={detailSw * 0.75} />
        </g>
      )}
      {c.necklace === 'pingente' && (
        <g>
          <path d={`M${f2(nL)},${nY + 2} Q${cx},${nY + 20} ${f2(nR)},${nY + 2}`} fill="none" stroke={neckColMat.ink} strokeWidth={detailSw * 0.85} />
          <polygon points={`${cx},${nY + 12} ${cx + 4},${nY + 18} ${cx},${nY + 25} ${cx - 4},${nY + 18}`} fill={neckColMat.base} strokeWidth={detailSw * 0.8} />
        </g>
      )}
      {c.necklace === 'medalhao' && (
        <g>
          <path d={`M${f2(nL)},${nY + 2} Q${cx},${nY + 22} ${f2(nR)},${nY + 2}`} fill="none" stroke={neckColMat.ink} strokeWidth={detailSw} />
          <circle cx={cx} cy={nY + 18} r="5.2" fill={neckColMat.base} strokeWidth={detailSw * 0.85} />
          <circle cx={cx} cy={nY + 18} r="2.5" fill="none" stroke={neckColMat.highlight} strokeWidth="0.9" />
        </g>
      )}
      {c.necklace === 'runa' && (
        <g>
          <path d={`M${f2(nL)},${nY + 2} Q${cx},${nY + 21} ${f2(nR)},${nY + 2}`} fill="none" stroke={neckColMat.ink} strokeWidth={detailSw * 0.85} />
          <polygon points={`${cx - 3.5},${nY + 13} ${cx + 3.5},${nY + 13} ${cx + 4.5},${nY + 23} ${cx},${nY + 26} ${cx - 4.5},${nY + 23}`} fill={neckColMat.shade} strokeWidth={detailSw * 0.8} />
          <path d={`M${cx},${nY + 15} L${cx},${nY + 23} M${cx - 2},${nY + 18} L${cx + 2},${nY + 16}`} stroke={neckColMat.highlight} strokeWidth="0.9" />
        </g>
      )}
      {c.necklace === 'lua' && (
        <g>
          <path d={`M${f2(nL)},${nY + 2} Q${cx},${nY + 20} ${f2(nR)},${nY + 2}`} fill="none" stroke={neckColMat.ink} strokeWidth={detailSw * 0.85} />
          <path d={`M${cx + 2},${nY + 12} A5,5 0 1 0 ${cx + 2},${nY + 22} A3.6,3.6 0 1 1 ${cx + 2},${nY + 12} Z`} fill={neckColMat.highlight} strokeWidth={detailSw * 0.75} />
        </g>
      )}
      {c.necklace === 'corrente' && (
        <path d={`M${f2(nL - 1)},${nY + 1} Q${cx},${nY + 19} ${f2(nR + 1)},${nY + 1}`} fill="none" stroke="#cbd5e1" strokeWidth={detailSw * 1.6} strokeDasharray="2.4 1.6" />
      )}
      {c.necklace === 'dogtag' && (
        <g>
          <path d={`M${f2(nL)},${nY + 2} Q${cx},${nY + 22} ${f2(nR)},${nY + 2}`} fill="none" stroke="#94a3b8" strokeWidth={detailSw * 0.8} strokeDasharray="1.6 1.2" />
          <rect x={cx - 4} y={nY + 16} width="7" height="11" rx="2" fill="#cbd5e1" strokeWidth={detailSw * 0.8} />
          <rect x={cx - 1.5} y={nY + 18} width="7" height="11" rx="2" fill="#94a3b8" strokeWidth={detailSw * 0.8} />
        </g>
      )}
      {c.necklace === 'colar_presas' && (
        <g>
          <path d={`M${f2(nL - 1)},${nY + 2} Q${cx},${nY + 16} ${f2(nR + 1)},${nY + 2}`} fill="none" stroke={neckColMat.ink} strokeWidth={detailSw} />
          {[-7, -2.5, 2.5, 7].map((ox, i) => (
            <polygon key={i} points={`${cx + ox - 1.5},${nY + 9} ${cx + ox + 1.5},${nY + 9} ${cx + ox},${nY + 17 + (i === 1 || i === 2 ? 2 : 0)}`} fill="#f8fafc" strokeWidth={detailSw * 0.65} />
          ))}
        </g>
      )}
      {c.necklace === 'gravata_bolo' && (
        <g>
          <path d={`M${f2(nL)},${nY + 2} L${cx},${nY + 15} L${f2(nR)},${nY + 2}`} fill="none" stroke={neckColMat.ink} strokeWidth={detailSw} />
          <path d={`M${cx - 2},${nY + 16} L${cx - 5},${nY + 34} M${cx + 2},${nY + 16} L${cx + 5},${nY + 34}`} fill="none" stroke={neckColMat.ink} strokeWidth={detailSw * 0.9} />
          <ellipse cx={cx} cy={nY + 15} rx="4.5" ry="5.5" fill={neckColMat.base} strokeWidth={detailSw * 0.85} />
        </g>
      )}
      {c.necklace === 'guias_micangas' && (
        <g fill="none" strokeLinecap="round">
          <path d={`M${f2(nL - 2)},${nY + 1} Q${cx},${nY + 24} ${f2(nR + 2)},${nY + 1}`} stroke={neckColMat.base} strokeWidth={detailSw * 1.5} strokeDasharray="2.2 2.2" />
          <path d={`M${f2(nL - 4)},${nY + 3} Q${cx},${nY + 34} ${f2(nR + 4)},${nY + 3}`} stroke="#f8fafc" strokeWidth={detailSw * 1.5} strokeDasharray="2.2 2.2" />
          <path d={`M${f2(nL - 3)},${nY + 5} Q${cx},${nY + 44} ${f2(nR + 3)},${nY + 5}`} stroke={neckColMat.highlight} strokeWidth={detailSw * 1.5} strokeDasharray="2.2 2.2" />
        </g>
      )}
      {c.necklace === 'choker_spikes' && (
        <g>
          <path d={`M${f2(nL - 1.5)},${nY - 8} Q${cx},${nY - 3} ${f2(nR + 1.5)},${nY - 8} L${f2(nR + 2)},${nY} Q${cx},${nY + 5} ${f2(nL - 2)},${nY} Z`} fill="#18181b" strokeWidth={detailSw} />
          {[-9, -4.5, 0, 4.5, 9].map((ox, i) => (
            <polygon key={i} points={`${cx + ox - 1.5},${nY - 2} ${cx + ox + 1.5},${nY - 2} ${cx + ox},${nY - 8}`} fill="#e2e8f0" strokeWidth={detailSw * 0.6} />
          ))}
        </g>
      )}
      {c.necklace === 'colar_medalhoes' && (
        <g>
          <path d={`M${f2(nL - 1)},${nY + 2} Q${cx},${nY + 18} ${f2(nR + 1)},${nY + 2}`} fill="none" stroke={neckColMat.base} strokeWidth={detailSw} />
          {[-10, -5, 0, 5, 10].map((ox, i) => (
            <circle key={i} cx={cx + ox} cy={nY + 12 + (1 - Math.abs(ox) / 14) * 6} r={i === 2 ? 3.4 : 2.3} fill={neckColMat.highlight} strokeWidth={detailSw * 0.7} />
          ))}
        </g>
      )}
      {c.necklace === 'fones_pescoco' && (
        <g>
          <path d={`M${f2(nL - 5)},${nY + 2} Q${cx},${nY + 18} ${f2(nR + 5)},${nY + 2}`} fill="none" stroke="#1e293b" strokeWidth={detailSw * 2.2} />
          <rect x={f2(nL - 11)} y={nY + 1} width="8" height="14" rx="3.5" fill={neckColMat.base} strokeWidth={detailSw} />
          <rect x={f2(nR + 3)} y={nY + 1} width="8" height="14" rx="3.5" fill={neckColMat.base} strokeWidth={detailSw} />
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
          {o === 'blazer' ? (
            <>
              <path d={`M${f2(nL - 2)},${nY - 1} L${cx},${shY + 34} L${f2(nR + 2)},${nY - 1} Z`} fill="#f8fafc" strokeWidth={detailSw} />
              <path d={`M${f2(nL - 3)},${nY - 1} L${cx - 2},${shY + 34} L${f2(nL - 14)},${shY + 20} Z M${f2(nR + 3)},${nY - 1} L${cx + 2},${shY + 34} L${f2(nR + 14)},${shY + 20} Z`} fill={outfit.shade} strokeWidth={sw * 0.9} />
              <line x1={cx} y1={shY + 34} x2={cx} y2={shirtHemY + 3} strokeWidth={detailSw} />
              <circle cx={cx - 4} cy={shY + 46} r="1.8" fill={accent.base} strokeWidth="0.7" />
              <circle cx={cx + 4} cy={shY + 46} r="1.8" fill={accent.base} strokeWidth="0.7" />
            </>
          ) : o === 'colegial' ? (
            <>
              <path d={`M${f2(nL - 12)},${nY + 2} L${cx},${shY + 22} L${f2(nR + 12)},${nY + 2} L${f2(nR + 16)},${shY + 12} L${cx},${shY + 28} L${f2(nL - 16)},${shY + 12} Z`} fill={accent.base} strokeWidth={sw * 0.9} />
              <polygon points={`${cx - 3},${shY + 24} ${cx + 3},${shY + 24} ${cx + 5},${shY + 42} ${cx},${shY + 48} ${cx - 5},${shY + 42}`} fill={accent.highlight} strokeWidth={detailSw} />
            </>
          ) : (
            <>
              <path
                d={`M${f2(nL - 3)},${nY - 1} L${cx - 2},${nY + 15} L${f2(nL - 12)},${nY + 19} Z M${f2(nR + 3)},${nY - 1} L${cx + 2},${nY + 15} L${f2(nR + 12)},${nY + 19} Z`}
                fill={outfit.highlight}
                strokeWidth={sw * 0.9}
              />
              <line x1={cx} y1={nY + 15} x2={cx} y2={shirtHemY + 3} strokeWidth={detailSw} />
              <circle cx={cx} cy={shY + 22} r="1.5" fill={ink} stroke="none" />
              <circle cx={cx} cy={shY + 36} r="1.5" fill={ink} stroke="none" />
              <circle cx={cx} cy={shY + 50} r="1.5" fill={ink} stroke="none" />
            </>
          )}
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
              {o === 'couro' ? (
                <>
                  <path d={`M${f2(nL - 4)},${nY - 2} L${cx - 4},${shY + 26} L${f2(nL - 14)},${shY + 16} Z M${f2(nR + 4)},${nY - 2} L${cx + 4},${shY + 26} L${f2(nR + 14)},${shY + 16} Z`} fill={outfit.deep} strokeWidth={sw * 0.9} />
                  <line x1={cx + 5} y1={shY + 16} x2={cx - 4} y2={shirtHemY} stroke={accent.highlight} strokeWidth={sw * 0.95} />
                  <circle cx={cx - 12} cy={shY + 14} r="1.6" fill="#cbd5e1" stroke="none" />
                  <circle cx={cx + 12} cy={shY + 14} r="1.6" fill="#cbd5e1" stroke="none" />
                </>
              ) : o === 'trench' ? (
                <>
                  <path d={`M${f2(nL - 4)},${nY - 2} L${cx - 6},${shY + 32} L${f2(nL - 15)},${shY + 20} Z M${f2(nR + 4)},${nY - 2} L${cx + 6},${shY + 32} L${f2(nR + 15)},${shY + 20} Z`} fill={outfit.shade} strokeWidth={sw * 0.9} />
                  <circle cx={cx - 7} cy={a.chestY + 16} r="2" fill={accent.base} />
                  <circle cx={cx + 7} cy={a.chestY + 16} r="2" fill={accent.base} />
                  <circle cx={cx - 7} cy={wY - 12} r="2" fill={accent.base} />
                  <circle cx={cx + 7} cy={wY - 12} r="2" fill={accent.base} />
                </>
              ) : o === 'cyber' ? (
                <>
                  <path d={`M${f2(nL - 4)},${nY - 12} L${f2(nR + 4)},${nY - 12} L${f2(nR + 7)},${nY + 6} Q${cx},${nY + 14} ${f2(nL - 7)},${nY + 6} Z`} fill={outfit.deep} strokeWidth={sw * 0.9} />
                  <path d={`M${cx - 12},${a.chestY} L${cx - 6},${a.chestY + 10} L${cx + 6},${a.chestY + 10} L${cx + 12},${a.chestY}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw * 1.2} />
                  <line x1={cx} y1={nY + 12} x2={cx} y2={shirtHemY + 2} stroke={accent.base} strokeWidth={detailSw} />
                </>
              ) : (
                <>
                  <line x1={cx} y1={nY + 8} x2={cx} y2={shirtHemY + 3} stroke={accent.highlight} strokeWidth={sw * 0.95} />
                  <path
                    d={`M${f2(nL - 2.5)},${nY - 7} Q${cx},${nY + 5} ${f2(nR + 2.5)},${nY - 7} L${f2(nR + 4.5)},${nY + 8} Q${cx},${nY + 16} ${f2(nL - 4.5)},${nY + 8} Z`}
                    fill={outfit.shade}
                    strokeWidth={sw * 0.9}
                  />
                </>
              )}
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

    if (o === 'gola_corrente') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 3)},${nY} Q${cx},${nY + 18} ${f2(nR + 3)},${nY}`} fill="none" strokeWidth={sw} />
          <path d={`M${f2(nL - 8)},${nY + 8} Q${cx},${nY + 26} ${f2(nR + 8)},${nY + 8}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw * 1.4} strokeDasharray="3 2.5" />
        </g>
      );
    }
    if (o === 'esportivo') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 2)},${nY} Q${cx},${nY + 14} ${f2(nR + 2)},${nY}`} fill="none" stroke={accent.base} strokeWidth={sw * 1.2} />
          <line x1={f2(cx - a.chestHalfW + 4)} y1={shY + 8} x2={f2(wL + 4)} y2={shirtHemY - 4} stroke={accent.base} strokeWidth="2.4" />
          <line x1={f2(cx + a.chestHalfW - 4)} y1={shY + 8} x2={f2(wR - 4)} y2={shirtHemY - 4} stroke={accent.base} strokeWidth="2.4" />
        </g>
      );
    }
    if (o === 'assassino') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.deep} strokeWidth={sw} />
          <path d={`M${f2(nL - 6)},${nY + 2} L${f2(wR - 4)},${wY} M${f2(nR + 6)},${nY + 2} L${f2(wL + 4)},${wY}`} fill="none" stroke={accent.base} strokeWidth={sw * 1.3} />
          <path d={`M${f2(nL - 6)},${nY - 6} Q${cx},${nY + 14} ${f2(nR + 6)},${nY - 6} L${f2(nR + 10)},${nY + 12} Q${cx},${nY + 26} ${f2(nL - 10)},${nY + 12} Z`} fill={outfit.base} strokeWidth={sw * 0.9} />
        </g>
      );
    }
    if (o === 'pirata') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 2)},${nY} L${cx},${shY + 30} L${f2(nR + 2)},${nY}`} fill={skin.base} strokeWidth={detailSw} />
          <path d={`M${cx - 6},${shY + 10} L${cx + 6},${shY + 16} M${cx + 6},${shY + 10} L${cx - 6},${shY + 16} M${cx - 5},${shY + 19} L${cx + 5},${shY + 24}`} fill="none" stroke={accent.base} strokeWidth={detailSw} />
          <rect x={f2(wL - 2)} y={wY - 6} width={f2((a.waistHalfW + 2) * 2)} height="12" rx="2" fill={accent.base} strokeWidth={sw * 0.9} />
        </g>
      );
    }
    if (o === 'militar') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 2)},${nY - 8} L${f2(nR + 2)},${nY - 8} L${f2(nR + 3)},${nY + 5} L${f2(nL - 3)},${nY + 5} Z`} fill={accent.base} strokeWidth={sw * 0.9} />
          <rect x={f2(sL - 2)} y={shY - 6} width="12" height="5" rx="1.5" fill={accent.highlight} strokeWidth={detailSw * 0.8} />
          <rect x={f2(sR - 10)} y={shY - 6} width="12" height="5" rx="1.5" fill={accent.highlight} strokeWidth={detailSw * 0.8} />
          {[0, 14, 28].map((dy, i) => (
            <g key={i} fill={accent.highlight} strokeWidth="0.6">
              <circle cx={cx - 7} cy={shY + 22 + dy} r="1.8" />
              <circle cx={cx + 7} cy={shY + 22 + dy} r="1.8" />
            </g>
          ))}
        </g>
      );
    }
    if (o === 'armadura') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.shade} strokeWidth={sw} />
          <path d={`M${f2(cx - a.chestHalfW)},${a.chestY - 12} Q${cx},${a.chestY - 2} ${f2(cx + a.chestHalfW)},${a.chestY - 12} L${f2(wR)},${wY} Q${cx},${wY + 12} ${f2(wL)},${wY} Z`} fill={outfit.highlight} strokeWidth={sw} />
          <path d={`M${cx},${a.chestY - 2} L${cx},${wY + 8}`} strokeWidth={detailSw} />
        </g>
      );
    }
    if (o === 'paladino') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${cx - 8},${nY + 4} L${cx + 8},${nY + 4} L${cx + 10},${shirtHemY + 4} L${cx},${shirtHemY + 12} L${cx - 10},${shirtHemY + 4} Z`} fill={accent.base} strokeWidth={detailSw} />
          <path d={`M${cx},${a.chestY - 2} L${cx},${a.chestY + 18} M${cx - 6},${a.chestY + 6} L${cx + 6},${a.chestY + 6}`} stroke={accent.highlight} strokeWidth={detailSw * 1.4} />
        </g>
      );
    }
    if (o === 'sacerdote') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 2)},${nY - 6} L${f2(nR + 2)},${nY - 6} L${f2(nR + 3)},${nY + 6} L${f2(nL - 3)},${nY + 6} Z`} fill={outfit.deep} strokeWidth={detailSw} />
          <rect x={cx - 4} y={nY - 4} width="8" height="7" rx="1" fill="#ffffff" stroke="none" />
          <path d={`M${cx - 12},${nY + 12} L${cx - 10},${shirtHemY + 4} M${cx + 12},${nY + 12} L${cx + 10},${shirtHemY + 4}`} stroke={accent.highlight} strokeWidth={sw * 1.1} />
        </g>
      );
    }

    // --- EXPANSÃO CULTURAL & SUBCULTURAS ---
    if (o === 'dashiki') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 4)},${nY} L${cx},${a.chestY + 22} L${f2(nR + 4)},${nY} L${f2(nR + 12)},${nY + 4} L${cx},${a.chestY + 34} L${f2(nL - 12)},${nY + 4} Z`} fill={accent.base} strokeWidth={detailSw} />
          <polygon points={`${cx},${a.chestY + 36} ${cx + 7},${a.chestY + 46} ${cx},${a.chestY + 56} ${cx - 7},${a.chestY + 46}`} fill={accent.highlight} strokeWidth={detailSw * 0.8} />
          <path d={`M${f2(wL)},${shirtHemY - 8} L${f2(wL + 8)},${shirtHemY - 14} L${cx},${shirtHemY - 6} L${f2(wR - 8)},${shirtHemY - 14} L${f2(wR)},${shirtHemY - 8}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw * 1.1} />
        </g>
      );
    }
    if (o === 'agbada') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${f2(sL - 12)},${shY - 2} Q${cx},${nY + 6} ${f2(sR + 12)},${shY - 2} L${f2(wR + 16)},${shirtHemY + 18} Q${cx},${shirtHemY + 28} ${f2(wL - 16)},${shirtHemY + 18} Z`} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 2)},${nY + 1} L${cx},${a.chestY + 16} L${f2(nR + 2)},${nY + 1}`} fill="none" stroke={accent.highlight} strokeWidth={sw * 1.4} />
          <path d={`M${cx - 12},${a.chestY + 6} L${cx - 12},${wY + 10} M${cx + 12},${a.chestY + 6} L${cx + 12},${wY + 10}`} fill="none" stroke={accent.base} strokeWidth={detailSw * 1.1} />
        </g>
      );
    }
    if (o === 'bata_rendada') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(sL - 2)},${shY + 8} Q${cx - 18},${shY + 22} ${cx},${shY + 16} Q${cx + 18},${shY + 22} ${f2(sR + 2)},${shY + 8} L${f2(sR + 4)},${a.chestY + 12} Q${cx},${a.chestY + 24} ${f2(sL - 4)},${a.chestY + 12} Z`} fill={accent.highlight} strokeWidth={detailSw} />
          <path d={`M${f2(wL)},${shirtHemY - 4} Q${cx - 10},${shirtHemY + 4} ${cx},${shirtHemY - 2} Q${cx + 10},${shirtHemY + 4} ${f2(wR)},${shirtHemY - 4}`} fill="none" stroke={accent.base} strokeWidth={detailSw} />
        </g>
      );
    }
    if (o === 'kaftan_bordado') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${cx - 9},${nY} L${cx + 9},${nY} L${cx + 6},${a.chestY + 26} L${cx},${a.chestY + 34} L${cx - 6},${a.chestY + 26} Z`} fill={accent.base} strokeWidth={detailSw} />
          <line x1={cx} y1={nY + 4} x2={cx} y2={a.chestY + 28} stroke={accent.highlight} strokeWidth={detailSw} />
        </g>
      );
    }
    if (o === 'hanfu_fluido') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 4)},${nY - 1} L${cx + 14},${wY - 6} M${f2(nR + 4)},${nY - 1} L${cx - 6},${a.chestY + 10}`} fill="none" stroke={accent.highlight} strokeWidth={sw * 1.7} />
          <rect x={f2(wL - 3)} y={wY - 10} width={f2((a.waistHalfW + 3) * 2)} height="12" rx="3" fill={accent.base} strokeWidth={detailSw} />
          <path d={`M${cx - 4},${wY + 2} L${cx - 8},${shirtHemY + 18} M${cx + 4},${wY + 2} L${cx + 8},${shirtHemY + 18}`} fill="none" stroke={accent.highlight} strokeWidth={sw * 1.1} />
        </g>
      );
    }
    if (o === 'qipao_cheongsam') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 2)},${nY - 10} L${f2(nR + 2)},${nY - 10} L${f2(nR + 3)},${nY + 4} Q${cx},${nY + 8} ${f2(nL - 3)},${nY + 4} Z`} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${cx},${nY + 4} Q${cx + 14},${nY + 14} ${f2(cx + a.chestHalfW - 4)},${a.chestY + 6} L${f2(wR - 2)},${shirtHemY}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw * 1.15} />
          <circle cx={cx + 8} cy={nY + 12} r="1.8" fill={accent.highlight} stroke="none" />
          <circle cx={cx + 15} cy={a.chestY + 4} r="1.8" fill={accent.highlight} stroke="none" />
        </g>
      );
    }
    if (o === 'hanbok_jeogori') {
      const cropY = a.chestY + 20;
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={buildClosedTorso(a, off, 3.2, true, cropY, 15, 5).path} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 3)},${nY - 1} L${cx + 8},${cropY - 2} M${f2(nR + 3)},${nY - 1} L${cx - 4},${a.chestY + 8}`} fill="none" stroke="#ffffff" strokeWidth={sw * 1.5} />
          <path d={`M${cx + 6},${cropY - 2} L${cx + 14},${cropY + 24} M${cx + 6},${cropY - 2} L${cx - 2},${cropY + 22}`} fill="none" stroke={accent.base} strokeWidth={sw * 1.4} />
        </g>
      );
    }
    if (o === 'saree_choli') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={buildClosedTorso(a, off, 2.0, true, wY - 8, 20, 5).path} fill={outfit.shade} strokeWidth={sw} />
          <path d={`M${f2(sL + 2)},${shY - 2} L${f2(nL + 6)},${nY + 2} L${f2(wR + 4)},${shirtHemY + 8} L${f2(wL - 4)},${shirtHemY + 8} Z`} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(sL + 4)},${shY} L${f2(wR + 1)},${shirtHemY + 6}`} fill="none" stroke={accent.highlight} strokeWidth={sw * 1.2} />
        </g>
      );
    }
    if (o === 'kurta_sherwani') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={buildClosedTorso(a, off, 3.0, true, shirtHemY + 18, 12, 6).path} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 2)},${nY - 9} L${f2(nR + 2)},${nY - 9} L${f2(nR + 3)},${nY + 4} L${f2(nL - 3)},${nY + 4} Z`} fill={accent.base} strokeWidth={detailSw} />
          <line x1={cx} y1={nY + 4} x2={cx} y2={shirtHemY + 16} stroke={accent.highlight} strokeWidth={detailSw * 1.2} />
          {[0, 14, 28, 42].map((dy, i) => (
            <circle key={i} cx={cx} cy={nY + 14 + dy} r="1.8" fill={accent.highlight} stroke="none" />
          ))}
        </g>
      );
    }
    if (o === 'abaya_fluida') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={buildClosedTorso(a, off, 5.2, true, shirtHemY + 16, 12, 8).path} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 3)},${nY} Q${cx},${nY + 14} ${f2(nR + 3)},${nY}`} fill="none" stroke={accent.highlight} strokeWidth={sw * 1.2} />
          <line x1={cx - 4} y1={nY + 12} x2={cx - 4} y2={shirtHemY + 14} stroke={accent.highlight} strokeWidth={detailSw} />
          <line x1={cx + 4} y1={nY + 12} x2={cx + 4} y2={shirtHemY + 14} stroke={accent.highlight} strokeWidth={detailSw} />
        </g>
      );
    }
    if (o === 'tunica_keffiyeh') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(sL - 4)},${shY} Q${cx},${nY + 10} ${f2(sR + 4)},${shY} L${f2(sR + 8)},${a.chestY + 16} L${cx},${a.chestY + 32} L${f2(sL - 8)},${a.chestY + 16} Z`} fill={accent.base} strokeWidth={sw} />
          <path d={`M${cx - 16},${a.chestY + 6} L${cx + 16},${a.chestY + 6} M${cx - 10},${a.chestY + 16} L${cx + 10},${a.chestY + 16}`} stroke={accent.deep} strokeWidth="1.2" strokeDasharray="3 2" />
        </g>
      );
    }
    if (o === 'poncho_andino') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${f2(sL - 10)},${shY - 2} Q${cx},${nY + 6} ${f2(sR + 10)},${shY - 2} L${f2(wR + 22)},${wY + 12} L${cx},${wY + 34} L${f2(wL - 22)},${wY + 12} Z`} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(wL - 12)},${wY - 2} L${cx},${wY + 16} L${f2(wR + 12)},${wY - 2}`} fill="none" stroke={accent.base} strokeWidth={sw * 1.6} />
          <path d={`M${f2(wL - 16)},${wY + 6} L${cx},${wY + 24} L${f2(wR + 16)},${wY + 6}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw * 1.1} strokeDasharray="4 3" />
        </g>
      );
    }
    if (o === 'huipil_bordado') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={buildClosedTorso(a, off, 4.4, true, shirtHemY + 6, 14, 6).path} fill={outfit.base} strokeWidth={sw} />
          <rect x={cx - 18} y={nY + 4} width="36" height="22" rx="2" fill={accent.base} strokeWidth={detailSw} />
          <path d={`M${cx - 14},${nY + 14} L${cx - 7},${nY + 9} L${cx},${nY + 14} L${cx + 7},${nY + 9} L${cx + 14},${nY + 14}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw} />
        </g>
      );
    }
    if (o === 'blusa_arrastao') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill={outfit.deep} fillOpacity="0.32" strokeWidth={sw} />
          <g stroke={ink} strokeWidth="0.9" opacity="0.72">
            {[-20, -10, 0, 10, 20].map((ox, i) => (
              <g key={i}>
                <line x1={cx + ox - 12} y1={shY + 4} x2={cx + ox + 12} y2={shirtHemY} />
                <line x1={cx + ox + 12} y1={shY + 4} x2={cx + ox - 12} y2={shirtHemY} />
              </g>
            ))}
          </g>
          <path d={`M${f2(wL)},${a.chestY + 10} L${f2(wR)},${a.chestY + 10} L${f2(wR + 1)},${wY + 4} L${f2(wL - 1)},${wY + 4} Z`} fill={outfit.base} strokeWidth={sw * 0.9} />
        </g>
      );
    }
    if (o === 'blusa_bufante_espartilho') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={shirtShell} fill="#f8f4ec" strokeWidth={sw} />
          <path d={`M${f2(wL - 2)},${a.chestY + 8} Q${cx},${a.chestY + 2} ${f2(wR + 2)},${a.chestY + 8} L${f2(wR + 2)},${wY + 12} Q${cx},${wY + 20} ${f2(wL - 2)},${wY + 12} Z`} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${cx - 5},${a.chestY + 14} L${cx + 5},${a.chestY + 24} M${cx + 5},${a.chestY + 14} L${cx - 5},${a.chestY + 24} M${cx - 5},${a.chestY + 28} L${cx + 5},${a.chestY + 38} M${cx + 5},${a.chestY + 28} L${cx - 5},${a.chestY + 38}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw} />
        </g>
      );
    }
    if (o === 'moletom_cropped') {
      const cropY = wY - 12;
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={buildClosedTorso(a, off, 4.8, true, cropY, 15, 6).path} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(nL - 6)},${nY - 2} Q${cx},${nY + 18} ${f2(nR + 6)},${nY - 2}`} fill="none" stroke={accent.base} strokeWidth={sw * 1.2} />
          <path d={`M${cx - 6},${nY + 12} L${cx - 6},${a.chestY + 10} M${cx + 6},${nY + 12} L${cx + 6},${a.chestY + 10}`} fill="none" stroke={accent.highlight} strokeWidth={detailSw * 1.15} />
        </g>
      );
    }
    if (o === 'tunica_elfica') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
          <path d={buildClosedTorso(a, off, 2.8, true, shirtHemY + 14, 18, 6).path} fill={outfit.base} strokeWidth={sw} />
          <path d={`M${f2(sL + 4)},${shY} L${f2(wR + 2)},${wY + 12} L${f2(wL - 2)},${wY + 24}`} fill="none" stroke={accent.highlight} strokeWidth={sw * 1.2} />
          <path d={`M${cx - 10},${a.chestY + 2} Q${cx},${a.chestY - 8} ${cx + 10},${a.chestY + 2} Q${cx},${a.chestY + 14} ${cx - 10},${a.chestY + 2} Z`} fill={accent.base} strokeWidth={detailSw} />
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
          {colId === 'blazer_aberto' && (
            <g fill={collar.shade} strokeWidth={detailSw}>
              <polygon points={`${f2(nL - 5)},${nY} ${f2(cx - 11)},${shY + 28} ${f2(nL - 16)},${shY + 16}`} />
              <polygon points={`${f2(nR + 5)},${nY} ${f2(cx + 11)},${shY + 28} ${f2(nR + 16)},${shY + 16}`} />
            </g>
          )}
          {colId === 'blazer_floral' && (
            <g fill={collar.highlight} stroke="none" opacity="0.85">
              <circle cx={cx - 18} cy={a.chestY + 14} r="3" />
              <circle cx={cx + 18} cy={a.chestY + 24} r="3" />
              <circle cx={cx - 16} cy={wY - 12} r="2.5" />
            </g>
          )}
          {colId === 'jaqueta_gola' && (
            <path d={`M${f2(nL - 7)},${nY - 10} Q${cx},${nY + 2} ${f2(nR + 7)},${nY - 10} L${f2(nR + 10)},${nY + 6} Q${cx},${nY + 14} ${f2(nL - 10)},${nY + 6} Z`} fill={collar.shade} strokeWidth={sw * 0.9} />
          )}
          {colId === 'flanela' && (
            <g stroke={collar.deep} strokeWidth="1.2" opacity="0.55">
              <line x1={cx - 22} y1={a.chestY + 6} x2={cx - 11} y2={a.chestY + 6} />
              <line x1={cx + 11} y1={a.chestY + 6} x2={cx + 22} y2={a.chestY + 6} />
              <line x1={cx - 22} y1={wY - 10} x2={cx - 11} y2={wY - 10} />
              <line x1={cx + 11} y1={wY - 10} x2={cx + 22} y2={wY - 10} />
            </g>
          )}
        </g>
      );
    }

    if (colId === 'cachecol' || colId === 'cachecol_tricot' || colId === 'bandana') {
      if (colId === 'bandana') {
        return (
          <g data-export-part="collar" stroke={cInk} strokeLinecap="round" strokeLinejoin="round">
            <path d={`M${f2(nL - 8)},${nY - 2} Q${cx},${nY + 8} ${f2(nR + 8)},${nY - 2} L${cx},${nY + 34} Z`} fill={collar.base} strokeWidth={sw} />
            <circle cx={cx} cy={nY + 16} r="2.2" fill={collar.highlight} stroke="none" />
          </g>
        );
      }
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinecap="round" strokeLinejoin="round">
          <path
            d={`M${f2(nL - 5)},${nY - 5} Q${cx},${nY + 9} ${f2(nR + 5)},${nY - 5} L${f2(nR + 8)},${nY + 10} Q${cx},${nY + 22} ${f2(nL - 8)},${nY + 10} Z`}
            fill={collar.base}
            strokeWidth={sw}
          />
          <path d={`M${cx - 8},${nY + 13} L${cx - 13},${nY + 46} L${cx + 2},${nY + 46} L${cx + 4},${nY + 14} Z`} fill={collar.shade} strokeWidth={sw} />
          {colId === 'cachecol_tricot' && (
            <g stroke={collar.highlight} strokeWidth="1.2" opacity="0.7">
              <line x1={cx - 11} y1={nY + 24} x2={cx + 2} y2={nY + 24} />
              <line x1={cx - 12} y1={nY + 34} x2={cx + 2} y2={nY + 34} />
            </g>
          )}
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

    if (colId === 'moletom_bicolor' || colId === 'moletom_ziper' || colId === 'moletom_ombro') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${f2(nL - 12)},${nY - 2} Q${cx},${nY + 18} ${f2(nR + 12)},${nY - 2} L${f2(nR + 16)},${nY + 12} Q${cx},${nY + 26} ${f2(nL - 16)},${nY + 12} Z`} fill={collar.base} strokeWidth={sw} />
          {colId === 'moletom_bicolor' && (
            <path d={`M${cx - 6},${nY + 14} L${cx - 7},${a.chestY + 16} M${cx + 6},${nY + 14} L${cx + 7},${a.chestY + 16}`} fill="none" stroke={collar.highlight} strokeWidth={detailSw * 1.2} />
          )}
          {colId === 'moletom_ziper' && (
            <line x1={cx} y1={nY + 14} x2={cx} y2={shirtHemY} stroke={collar.highlight} strokeWidth={detailSw * 1.3} strokeDasharray="3 2" />
          )}
          {colId === 'moletom_ombro' && (
            <path d={`M${f2(sL)},${shY + 4} Q${cx},${shY + 20} ${f2(sR)},${shY + 4}`} fill="none" stroke={collar.highlight} strokeWidth={sw} />
          )}
        </g>
      );
    }

    if (colId === 'camada_decote') {
      return (
        <path data-export-part="collar" d={`M${f2(nL - 6)},${nY - 2} Q${cx},${nY + 20} ${f2(nR + 6)},${nY - 2} L${f2(nR + 12)},${nY + 10} Q${cx},${nY + 32} ${f2(nL - 12)},${nY + 10} Z`} fill={collar.base} stroke={cInk} strokeWidth={sw} />
      );
    }
    if (colId === 'colete_floral' || colId === 'colete_trico') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${f2(nL - 6)},${nY + 2} L${cx},${shY + 24} L${f2(nR + 6)},${nY + 2} L${f2(wR + 1)},${shirtHemY - 4} L${f2(wL - 1)},${shirtHemY - 4} Z`} fill={collar.base} strokeWidth={sw} />
          {colId === 'colete_floral' ? (
            <g fill={collar.highlight} stroke="none">
              <circle cx={cx - 10} cy={a.chestY + 18} r="3" />
              <circle cx={cx + 10} cy={a.chestY + 24} r="3" />
            </g>
          ) : (
            <path d={`M${cx - 10},${a.chestY + 14} L${cx},${a.chestY + 24} L${cx + 10},${a.chestY + 14} M${cx - 10},${a.chestY + 26} L${cx},${a.chestY + 36} L${cx + 10},${a.chestY + 26}`} fill="none" stroke={collar.highlight} strokeWidth={detailSw} />
          )}
        </g>
      );
    }
    if (colId === 'cinto_cintura') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeWidth={sw * 0.9}>
          <rect x={f2(wL - 3)} y={wY - 6} width={f2((a.waistHalfW + 3) * 2)} height="11" rx="3" fill={collar.base} />
          <rect x={cx - 5} y={wY - 7} width="10" height="13" rx="2" fill={collar.highlight} />
        </g>
      );
    }
    if (colId === 'ombro_unico') {
      return (
        <path data-export-part="collar" d={`M${f2(sL - 2)},${shY - 2} L${f2(nL + 4)},${nY} L${f2(wR + 3)},${wY - 4} L${f2(wL - 3)},${wY - 4} Z`} fill={collar.base} stroke={cInk} strokeWidth={sw} />
      );
    }
    if (colId === 'avental_babado') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeWidth={sw * 0.9}>
          <path d={`M${cx - 14},${a.chestY - 4} L${cx + 14},${a.chestY - 4} L${f2(wR - 2)},${shirtHemY + 6} Q${cx},${shirtHemY + 14} ${f2(wL + 2)},${shirtHemY + 6} Z`} fill={collar.base} />
          <path d={`M${cx - 12},${nY + 2} L${cx - 12},${a.chestY - 4} M${cx + 12},${nY + 2} L${cx + 12},${a.chestY - 4}`} fill="none" strokeWidth={sw} />
        </g>
      );
    }
    if (colId === 'uniforme_botoes') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeWidth={detailSw}>
          <path d={`M${f2(nL - 6)},${nY} L${cx},${shY + 18} L${f2(nR + 6)},${nY}`} fill="none" stroke={collar.base} strokeWidth={sw * 1.4} />
          <circle cx={cx - 6} cy={a.chestY + 8} r="2" fill={collar.highlight} />
          <circle cx={cx + 6} cy={a.chestY + 8} r="2" fill={collar.highlight} />
          <circle cx={cx - 6} cy={a.chestY + 24} r="2" fill={collar.highlight} />
          <circle cx={cx + 6} cy={a.chestY + 24} r="2" fill={collar.highlight} />
        </g>
      );
    }
    if (colId === 'capa' || colId === 'corrente_capa') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeWidth={sw}>
          <path d={`M${f2(sL - 6)},${shY + 2} Q${cx},${nY + 14} ${f2(sR + 6)},${shY + 2} L${f2(sR + 14)},${a.chestY + 26} Q${cx},${a.chestY + 12} ${f2(sL - 14)},${a.chestY + 26} Z`} fill={collar.base} />
          {colId === 'corrente_capa' && (
            <g>
              <circle cx={cx - 14} cy={nY + 12} r="3.2" fill={collar.highlight} />
              <circle cx={cx + 14} cy={nY + 12} r="3.2" fill={collar.highlight} />
              <path d={`M${cx - 11},${nY + 13} Q${cx},${nY + 22} ${cx + 11},${nY + 13}`} fill="none" stroke={collar.highlight} strokeWidth={detailSw} />
            </g>
          )}
        </g>
      );
    }
    if (colId === 'capuz') {
      return (
        <path data-export-part="collar" d={`M${f2(sL - 4)},${shY + 4} Q${cx},${nY + 10} ${f2(sR + 4)},${shY + 4} C${f2(sR + 10)},${shY + 22} ${cx + 16},${shY + 26} ${cx},${shY + 20} C${cx - 16},${shY + 26} ${f2(sL - 10)},${shY + 22} ${f2(sL - 4)},${shY + 4} Z`} fill={collar.base} stroke={cInk} strokeWidth={sw} />
      );
    }
    if (colId === 'manto_pele') {
      return (
        <path data-export-part="collar" d={`M${f2(sL - 8)},${shY} Q${cx - 18},${nY - 6} ${cx},${nY + 4} Q${cx + 18},${nY - 6} ${f2(sR + 8)},${shY} Q${f2(sR + 12)},${shY + 18} ${cx + 18},${shY + 18} Q${cx},${shY + 26} ${cx - 18},${shY + 18} Q${f2(sL - 12)},${shY + 18} ${f2(sL - 8)},${shY} Z`} fill={collar.highlight} stroke={cInk} strokeWidth={sw} />
      );
    }
    if (colId === 'manto_dragao') {
      return (
        <path data-export-part="collar" d={`M${f2(nL - 12)},${nY - 18} L${f2(nL - 2)},${nY + 8} Q${cx},${nY + 16} ${f2(nR + 2)},${nY + 8} L${f2(nR + 12)},${nY - 18} L${f2(sR + 2)},${shY + 6} Q${cx},${shY + 20} ${f2(sL - 2)},${shY + 6} Z`} fill={collar.base} stroke={cInk} strokeWidth={sw} />
      );
    }
    if (colId === 'xale') {
      return (
        <path data-export-part="collar" d={`M${f2(sL - 6)},${shY} Q${cx},${nY + 14} ${f2(sR + 6)},${shY} L${f2(sR + 8)},${a.chestY + 16} L${cx},${a.chestY + 34} L${f2(sL - 8)},${a.chestY + 16} Z`} fill={collar.base} stroke={cInk} strokeWidth={sw} />
      );
    }
    if (colId === 'estola') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeWidth={sw * 0.9}>
          <path d={`M${f2(nL - 8)},${nY} L${f2(nL - 14)},${shirtHemY + 10} L${f2(nL - 3)},${shirtHemY + 10} L${f2(nL + 1)},${nY + 6} Z`} fill={collar.base} />
          <path d={`M${f2(nR + 8)},${nY} L${f2(nR + 14)},${shirtHemY + 10} L${f2(nR + 3)},${shirtHemY + 10} L${f2(nR - 1)},${nY + 6} Z`} fill={collar.base} />
        </g>
      );
    }
    if (colId === 'cinto_peito') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeWidth={sw * 0.9}>
          <path d={`M${f2(sL + 2)},${shY - 2} L${f2(sL + 12)},${shY - 4} L${f2(wR + 2)},${wY - 4} L${f2(wR - 8)},${wY + 2} Z`} fill={collar.base} />
          <rect x={cx - 4} y={a.chestY + 6} width="8" height="10" rx="1.5" fill={collar.highlight} />
        </g>
      );
    }
    if (colId === 'ombreira') {
      return (
        <g data-export-part="collar" fill={collar.base} stroke={cInk} strokeWidth={sw}>
          <path d={`M${f2(sL - 10)},${shY + 12} C${f2(sL - 10)},${shY - 8} ${f2(nL - 2)},${shY - 8} ${f2(nL + 2)},${shY + 6} Z`} />
          <path d={`M${f2(sR + 10)},${shY + 12} C${f2(sR + 10)},${shY - 8} ${f2(nR + 2)},${shY - 8} ${f2(nR - 2)},${shY + 6} Z`} />
        </g>
      );
    }
    if (colId === 'gargantilha_laco') {
      return (
        <g data-export-part="collar" fill={collar.highlight} stroke={cInk} strokeWidth={detailSw}>
          <path d={`M${cx - 10},${nY + 2} Q${cx},${nY + 8} ${cx + 10},${nY + 2} L${cx + 14},${a.chestY + 12} Q${cx},${a.chestY + 20} ${cx - 14},${a.chestY + 12} Z`} />
          <circle cx={cx} cy={nY + 8} r="3" fill={collar.base} />
        </g>
      );
    }
    if (colId === 'laco') {
      return (
        <g data-export-part="collar" fill={collar.base} stroke={cInk} strokeWidth={detailSw}>
          <polygon points={`${cx - 14},${nY + 4} ${cx - 2},${nY + 11} ${cx - 14},${nY + 18}`} />
          <polygon points={`${cx + 14},${nY + 4} ${cx + 2},${nY + 11} ${cx + 14},${nY + 18}`} />
          <circle cx={cx} cy={nY + 11} r="3.2" fill={collar.highlight} />
        </g>
      );
    }
    if (colId === 'gravata') {
      return (
        <g data-export-part="collar" fill={collar.base} stroke={cInk} strokeWidth={detailSw}>
          <polygon points={`${cx - 4},${nY + 6} ${cx + 4},${nY + 6} ${cx + 3},${nY + 14} ${cx - 3},${nY + 14}`} />
          <polygon points={`${cx - 3},${nY + 14} ${cx + 3},${nY + 14} ${cx + 6},${nY + 48} ${cx},${nY + 56} ${cx - 6},${nY + 48}`} />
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
