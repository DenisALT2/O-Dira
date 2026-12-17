import type { CharacterAvatarConfig, CharacterViewAngle } from '../../../../../../core/types/vault';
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
  angle?: CharacterViewAngle;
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

/** Base anatomical torso metrics (delegates to the unified anatomy engine) */
export function getBodyMetrics(bodyType?: CharacterAvatarConfig['bodyType']) {
  return getBaseBodyMetrics(bodyType);
}

/** Absolute frame describing one torso silhouette (all values already in SVG units) */
interface TorsoFrame {
  cx: number;
  neckHalf: number;
  shoulderHalf: number;
  chestHalf: number;
  waistHalf: number;
  neckTopY: number;
  neckBaseY: number;
  shoulderY: number;
  chestY: number;
  waistY: number;
  endY: number;
}

interface SideOffset {
  dx: number;
  dy: number;
}

/**
 * One torso side as a chain of smooth cubic curves (neck → trapezius → rounded shoulder →
 * ribcage → waist → hip). `sign` = -1 for the screen-left side, +1 for the screen-right side.
 */
function buildTorsoSide(f: TorsoFrame, sign: -1 | 1, off: SideOffset, inflate: number, fromCollar: boolean): CubicSeg[] {
  const X = (v: number) => f.cx + sign * (v + inflate);
  const neckTop: Pt = [X(f.neckHalf), f.neckTopY];
  const neckBase: Pt = [X(f.neckHalf + 3), f.neckBaseY - (fromCollar ? 1 : 0)];
  const trap: Pt = [X(f.shoulderHalf - 7) + off.dx, f.shoulderY - 7 + off.dy * 0.55];
  const shoulder: Pt = [X(f.shoulderHalf) + off.dx, f.shoulderY + 10 + off.dy];
  const chest: Pt = [X(f.chestHalf), f.chestY];
  const waist: Pt = [X(f.waistHalf), f.waistY];
  const bottom: Pt = [X(f.waistHalf + 2.5), f.endY];

  const segs: CubicSeg[] = [];
  if (!fromCollar) {
    segs.push({
      p0: neckTop,
      c1: [neckTop[0], f.neckTopY + 16],
      c2: [X(f.neckHalf + 0.5), f.neckBaseY - 7],
      p1: neckBase,
    });
  }
  segs.push(
    // Trapezius slope: soft S-curve, never a dry V
    { p0: neckBase, c1: [X(f.neckHalf + 11), f.neckBaseY + 3], c2: [trap[0] - sign * 12, trap[1] - 1], p1: trap },
    // Rounded shoulder cap (covered by the deltoid of the arm)
    { p0: trap, c1: [trap[0] + sign * 5.5, trap[1] + 0.5], c2: [shoulder[0] + sign * 0.5, shoulder[1] - 9], p1: shoulder },
    // Armpit into ribcage
    { p0: shoulder, c1: [shoulder[0] - sign * 1, shoulder[1] + 10], c2: [chest[0] + sign * 4, chest[1] - 12], p1: chest },
    // Ribcage tapering into the waist
    { p0: chest, c1: [chest[0] + sign * 1, chest[1] + 22], c2: [waist[0] + sign * 1.5, waist[1] - 18], p1: waist },
    // Waist flowing into the iliac crest (continuous with the pelvis)
    { p0: waist, c1: [waist[0] - sign * 0.3, waist[1] + 6], c2: [bottom[0], bottom[1] - 6], p1: bottom }
  );
  return segs;
}

function buildClosedTorso(f: TorsoFrame, offL: SideOffset, offR: SideOffset, inflate: number, fromCollar: boolean, necklineDepth = 14) {
  const left = buildTorsoSide(f, -1, offL, inflate, fromCollar);
  const right = buildTorsoSide(f, 1, offR, inflate, fromCollar);
  const start = left[0].p0;
  const rightRev = reverseSegs(right);
  const topEnd = rightRev[rightRev.length - 1].p1;
  const closeY = fromCollar ? f.neckBaseY + necklineDepth : f.neckTopY + 5;
  return {
    left,
    right,
    path: `${segsToPath(left)} L${rightRev[0].p0[0].toFixed(2)},${rightRev[0].p0[1].toFixed(2)} ${segsToPath(rightRev, false)} Q${f.cx},${closeY} ${start[0].toFixed(2)},${start[1].toFixed(2)} Z`,
    topEnd,
  };
}

function skinTorsoFrame(a: AvatarAnatomy): TorsoFrame {
  return {
    cx: a.cx,
    neckHalf: a.neckHalfW,
    shoulderHalf: a.shoulderHalfW,
    chestHalf: a.chestHalfW,
    waistHalf: a.waistHalfW,
    neckTopY: a.neckTopY,
    neckBaseY: a.neckBaseY,
    shoulderY: a.shoulderY,
    chestY: a.chestY,
    waistY: a.waistY,
    endY: a.waistY + 14,
  };
}

const sideOffsets = (c: CharacterAvatarConfig) => ({
  left: { dx: c.sculptOffsets?.body_left?.dx ?? 0, dy: c.sculptOffsets?.body_left?.dy ?? 0 },
  right: { dx: c.sculptOffsets?.body_right?.dx ?? 0, dy: c.sculptOffsets?.body_right?.dy ?? 0 },
});

/** Exact left and right shoulder/neck contour paths respecting independent body_left / body_right sculpt offsets */
export function getBodyContourPaths(c: CharacterAvatarConfig, angle: CharacterViewAngle = 'frente') {
  const a = computeAvatarAnatomy(c, angle);
  const off = sideOffsets(c);
  const f = skinTorsoFrame(a);
  const left = buildTorsoSide(f, -1, off.left, 0, false);
  const right = buildTorsoSide(f, 1, off.right, 0, false);
  return {
    left: segsToPath(left),
    right: segsToPath(right),
    leftAnchor: left[2].p1,
    rightAnchor: right[2].p1,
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

/** Neck, clavicles, torso, layered outfits, outerwear/collars & necklaces */
export function renderBodyAndOutfit(ctx: OutfitRenderCtx) {
  const { c, uid, skin, outfit, accent, collar, sw, rimSide, rimColor, rimOpacity, shadowScale } = ctx;
  const cx = 160;
  const anat = computeAvatarAnatomy(c, ctx.angle ?? 'frente');
  const hs = anat.hScale;
  const off = sideOffsets(c);
  const bLdx = off.left.dx;
  const bLdy = off.left.dy;
  const bRdx = off.right.dx;
  const bRdy = off.right.dy;

  // Garment detail layers are authored in a "legacy" frame 14px lower and un-squashed horizontally;
  // the whole detail group is mapped back with translate(0,-LEGACY_DY) + scale(hScale) around cx.
  const LEGACY_DY = 14;
  const m = {
    neckW: anat.neckHalfW / hs,
    shoulderW: anat.shoulderHalfW / hs,
    chestW: anat.chestHalfW / hs,
    waistW: anat.waistHalfW / hs,
    trapY: anat.shoulderY - 7 + LEGACY_DY,
    chestY: anat.shoulderY + 10 + LEGACY_DY,
  };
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
  const torsoEnd = anat.waistY + 18 + LEGACY_DY;
  const neckColMat = makeMat(c.necklaceColor || c.earringsColor || '#d4ad55', c.outlineColor);

  // Bare skin torso in the real frame: fill without stroke + open side outlines (no seam at the hip)
  const skinFrame = skinTorsoFrame(anat);
  const skinTorso = buildClosedTorso(skinFrame, off.left, off.right, 0, false);
  const skinOutlineL = segsToPath(skinTorso.left);
  const skinOutlineR = segsToPath(skinTorso.right);

  const legacyFrame: TorsoFrame = {
    cx,
    neckHalf: m.neckW,
    shoulderHalf: m.shoulderW,
    chestHalf: m.chestW,
    waistHalf: m.waistW,
    neckTopY: anat.neckTopY + LEGACY_DY,
    neckBaseY: anat.neckBaseY + LEGACY_DY,
    shoulderY: anat.shoulderY + LEGACY_DY,
    chestY: anat.chestY + LEGACY_DY,
    waistY: anat.waistY + LEGACY_DY,
    endY: torsoEnd,
  };
  const hidden = ctx.hidden || {};
  const hasOutfit = !hidden.outfit && c.outfit !== 'nenhum';
  const hasCollar = !hidden.collar && c.collar !== 'nenhum';
  const ink = outfit.ink;
  const cInk = collar.ink;
  const foldStroke = Math.max(0.75, sw * 0.45);
  const seamSw = Math.max(1.2, sw * 0.9);
  const fullShoulderTorso = buildClosedTorso(legacyFrame, off.left, off.right, 2, true, 16).path;

  const renderShirtLayer = () => {
    if (!hasOutfit) return null;
    const o = c.outfit;

    if (o === 'camiseta' || o === 'camiseta_estampada') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinejoin="round" strokeLinecap="round">
          <path d={fullShoulderTorso} fill={outfit.base} strokeWidth={seamSw} />
          {/* Soft sleeve fold shadows */}
          <path
            d={`M${sL + 5},${chestYL} Q${sL + 16},200 ${sL + 10},226 M${sR - 5},${chestYR} Q${sR - 16},200 ${sR - 10},226`}
            fill="none"
            stroke={ink}
            strokeWidth={foldStroke}
            opacity="0.65"
          />
          {/* Crew-neck ribbed neckband matching image_c7a603d9 */}
          <path
            d={`M${nL - 3},167 Q${cx},189 ${nR + 3},167 C${nR + 6},170 ${nR + 7},174 ${nR + 4},176 Q${cx},196 ${nL - 4},176 C${nL - 7},174 ${nL - 6},170 ${nL - 3},167 Z`}
            fill={outfit.base}
            strokeWidth={seamSw * 0.85}
          />
          <path
            d={`M${cx - 12},198 L${cx + 4},189 M${cx + 18},196 L${cx + 26},186`}
            fill="none"
            stroke={ink}
            strokeWidth={foldStroke}
            opacity="0.58"
          />
          {o === 'camiseta_estampada' && (
            <g>
              <polygon points={`${cx - 24},190 ${cx - 17},188 ${cx - 15},204 ${cx - 21},205`} fill="#ea580c" stroke="none" />
              <polygon points={`${cx - 14},188 ${cx - 8},187 ${cx - 7},204 ${cx - 13},204`} fill="#f97316" stroke="none" />
              <polygon points={`${cx - 5},187 ${cx + 1},188 ${cx},204 ${cx - 5},204`} fill="#dc2626" stroke="none" />
              <rect x={cx + 5} y="189" width="16" height="14" rx="2" fill="#d9c6b0" stroke={ink} strokeWidth={foldStroke} />
            </g>
          )}
        </g>
      );
    }

    if (o === 'ombro_caido') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinejoin="round" strokeLinecap="round">
          <path
            d={`M${wL - 10},${torsoEnd} L${sL - 6},218 C${sL},190 ${cx - 32},184 ${cx},186 C${cx + 32},184 ${sR},190 ${sR + 6},218 L${wR + 10},${torsoEnd} Z`}
            fill={outfit.base}
            strokeWidth={seamSw}
          />
          <path
            d={`M${sL + 4},191 Q${cx},188 ${sR - 4},191`}
            fill="none"
            stroke={ink}
            strokeWidth={foldStroke}
            opacity="0.72"
          />
        </g>
      );
    }

    if (o === 'regata_alcinha') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinejoin="round">
          <path
            d={`M${cx - 30},171 L${cx - 27},188 M${cx + 30},171 L${cx + 27},188`}
            fill="none"
            stroke={ink}
            strokeWidth={seamSw * 1.15}
            strokeLinecap="round"
          />
          <path
            d={`M${wL - 6},${torsoEnd} C${wL - 6},232 ${cx - 36},206 ${cx - 32},188 Q${cx},196 ${cx + 32},188 C${cx + 36},206 ${wR + 6},232 ${wR + 6},${torsoEnd} Z`}
            fill={outfit.base}
            strokeWidth={seamSw}
          />
        </g>
      );
    }

    if (o === 'regata') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinejoin="round">
          <path
            d={`M${wL - 8},${torsoEnd} C${wL - 8},232 ${sL + 8},202 ${sL + 12},178 L${nL - 9},172 C${nL - 14},204 ${cx + 14},204 ${nR + 9},172 L${sR - 12},178 C${sR - 8},202 ${wR + 8},232 ${wR + 8},${torsoEnd} Z`}
            fill={outfit.base}
            strokeWidth={seamSw}
          />
        </g>
      );
    }

    if (o === 'decote_v') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinejoin="round" strokeLinecap="round">
          <path
            d={`M${wL - 10},${torsoEnd} C${wL - 14},236 ${sL - 8},218 ${sL + 2},${chestYL - 2} C${nL - 9},${trapYL + 1} ${nL - 5},168 ${nL - 4},167 L${cx},198 L${nR + 4},167 C${nR + 5},168 ${nR + 9},${trapYR + 1} ${sR - 2},${chestYR - 2} C${sR + 8},218 ${wR + 14},236 ${wR + 10},${torsoEnd} Z`}
            fill={outfit.base}
            strokeWidth={seamSw}
          />
          <path d={`M${nL - 6},169 L${cx},201 L${nR + 6},169`} fill="none" stroke={ink} strokeWidth={foldStroke} opacity="0.6" />
        </g>
      );
    }

    if (o === 'gola_corrente') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinejoin="round" strokeLinecap="round">
          <path
            d={`M${wL - 8},${torsoEnd} C${wL - 8},232 ${sL + 12},204 ${sL + 16},184 L${nL - 5},168 Q${cx},176 ${nR + 5},168 L${sR - 16},184 C${sR - 12},204 ${wR + 8},232 ${wR + 8},${torsoEnd} Z`}
            fill={outfit.base}
            strokeWidth={seamSw}
          />
          <path d={`M${nL - 3},169 Q${cx},182 ${nR + 3},169`} fill="none" stroke="#b59461" strokeWidth="2.4" strokeDasharray="2.8 1.5" />
          <path d={`M${nL - 3},170 Q${cx},183 ${nR + 3},170`} fill="none" stroke={ink} strokeWidth="0.9" opacity="0.7" />
        </g>
      );
    }

    if (o === 'camisa_aberta' || o === 'blazer' || o === 'colegial') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinejoin="round" strokeLinecap="round">
          <path d={fullShoulderTorso} fill={outfit.base} strokeWidth={seamSw} />
          {/* Crisp dress shirt collar */}
          <path
            d={`M${nL - 3},165 L${cx - 12},183 L${nL - 12},179 Z M${nR + 3},165 L${cx + 12},183 L${nR + 12},179 Z`}
            fill={outfit.highlight}
            strokeWidth={seamSw * 0.85}
          />
          <line x1={cx} y1="181" x2={cx} y2="230" strokeWidth={foldStroke} />
          <circle cx={cx} cy="191" r="1.4" fill={ink} stroke="none" />
          <circle cx={cx} cy="204" r="1.4" fill={ink} stroke="none" />
        </g>
      );
    }

    if (o === 'listrada_gola') {
      const clipId = `shirtStrip_${uid}`;
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinejoin="round">
          <defs>
            <clipPath id={clipId}>
              <path d={fullShoulderTorso} />
            </clipPath>
          </defs>
          <path d={fullShoulderTorso} fill={outfit.base} strokeWidth={seamSw} />
          <g clipPath={`url(#${clipId})`} stroke="none">
            <rect x="80" y="182" width="160" height="8" fill="#d9bc66" opacity="0.82" />
            <rect x="80" y="196" width="160" height="8" fill="#d9bc66" opacity="0.82" />
            <rect x="80" y="210" width="160" height="8" fill="#d9bc66" opacity="0.82" />
          </g>
          <path d={fullShoulderTorso} fill="none" stroke={ink} strokeWidth={seamSw} />
          {/* Ribbed mock-turtle collar */}
          <path
            d={`M${nL - 2},156 Q${cx},162 ${nR + 2},156 L${nR + 4},169 Q${cx},176 ${nL - 4},169 Z`}
            fill={outfit.base}
            strokeWidth={seamSw * 0.88}
          />
        </g>
      );
    }

    if (o === 'gola_alta') {
      return (
        <g data-export-part="outfit" stroke={ink} strokeLinejoin="round" strokeLinecap="round">
          <path d={fullShoulderTorso} fill={outfit.base} strokeWidth={seamSw} />
          <path
            d={`M${nL - 2},154 Q${cx},160 ${nR + 2},154 L${nR + 4},170 Q${cx},177 ${nL - 4},170 Z`}
            fill={outfit.base}
            strokeWidth={seamSw * 0.9}
          />
          <path d={`M${nL - 1},163 Q${cx},169 ${nR + 1},163`} fill="none" stroke={ink} strokeWidth={foldStroke} opacity="0.65" />
          <path d={`M${cx - 12},198 L${cx + 2},189`} fill="none" stroke={ink} strokeWidth={foldStroke} opacity="0.55" />
        </g>
      );
    }

    // Legacy RPG / fantasy / modern outfit styles rendered cleanly with warm espresso ink
    return (
      <g data-export-part="outfit" stroke={ink} strokeLinejoin="round" strokeLinecap="round">
        <path d={fullShoulderTorso} fill={outfit.base} strokeWidth={seamSw} />
        {(o === 'armadura' || o === 'paladino') && (
          <g>
            <path d={`M${sL + 2},${chestYL} Q${nL - 8},${trapYL} ${nL - 2},170 Q${cx},186 ${nR + 2},170 Q${nR + 8},${trapYR} ${sR - 2},${chestYR}`} fill={outfit.shade} strokeWidth={seamSw * 0.85} />
            <path d={`M${cx - 18},184 L${cx + 18},184 L${cx + 12},210 L${cx - 12},210 Z`} fill={accent.base} strokeWidth={foldStroke} />
          </g>
        )}
        {(o === 'sueter' || o === 'moletom') && (
          <path d={`M${nL - 4},167 Q${cx},184 ${nR + 4},167 Q${cx},190 ${nL - 4},167 Z`} fill={outfit.shade} strokeWidth={foldStroke} />
        )}
        {(o === 'jaqueta' || o === 'couro' || o === 'trench' || o === 'cyber') && (
          <g>
            <path d={`M${nL - 4},166 L${cx - 8},208 M${nR + 4},166 L${cx + 8},208`} fill="none" strokeWidth={seamSw} />
            <path d={`M${nL - 4},166 L${cx - 16},186 L${nL - 10},184 Z M${nR + 4},166 L${cx + 16},186 L${nR + 10},184 Z`} fill={accent.base} strokeWidth={foldStroke} />
          </g>
        )}
        {(o === 'kimono' || o === 'samurai') && (
          <g>
            <path d={`M${nL - 3},166 L${cx + 14},210 M${nR + 3},166 L${cx - 6},196`} fill="none" stroke={accent.base} strokeWidth={seamSw * 1.4} />
            <path d={`M${nL - 3},166 L${cx + 14},210 M${nR + 3},166 L${cx - 6},196`} fill="none" stroke={ink} strokeWidth={foldStroke} />
          </g>
        )}
        {!(o === 'armadura' || o === 'paladino' || o === 'sueter' || o === 'moletom' || o === 'jaqueta' || o === 'couro' || o === 'trench' || o === 'cyber' || o === 'kimono' || o === 'samurai') && (
          <path d={`M${nL - 4},168 Q${cx},188 ${nR + 4},168`} fill="none" stroke={accent.base} strokeWidth={seamSw} />
        )}
      </g>
    );
  };

  const renderOuterwearCollarLayer = () => {
    if (!hasCollar) return null;
    const colId = c.collar;
    const shoulderShade = makeMat('#9E938B', c.outlineColor);

    if (colId === 'cardiga') {
      // Exact open cardigan layer matching image_c7a603d9.png:
      // Taupe/gray inner sleeve & shoulder wedge shadows + slanted ribbed cream front placket strips
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinejoin="round" strokeLinecap="round">
          {/* Outer shoulders / sleeves */}
          <path
            d={`M${sL - 12},224 C${sL - 7},196 ${sL + 3},180 ${nL - 11},169 L${cx - 19},226 L${sL - 14},226 Z`}
            fill={collar.base}
            strokeWidth={seamSw}
          />
          <path
            d={`M${sR + 12},224 C${sR + 7},196 ${sR - 3},180 ${nR + 11},169 L${cx + 19},226 L${sR + 14},226 Z`}
            fill={collar.base}
            strokeWidth={seamSw}
          />
          {/* Inner warm gray-taupe shoulder/armpit shadow triangles */}
          <path
            d={`M${cx - 24},214 L${cx - 43},182 C${sL + 10},192 ${sL + 4},204 ${sL + 2},218 L${cx - 24},214 Z`}
            fill={shoulderShade.base}
            stroke="none"
            opacity="0.72"
          />
          <path
            d={`M${cx + 24},214 L${cx + 43},182 C${sR - 10},192 ${sR - 4},204 ${sR - 2},218 L${cx + 24},214 Z`}
            fill={shoulderShade.base}
            stroke="none"
            opacity="0.72"
          />
          {/* Subtle sleeve fold strokes */}
          <path
            d={`M${sL + 8},196 L${sL + 18},188 M${sR - 8},196 L${sR - 18},188`}
            fill="none"
            stroke={cInk}
            strokeWidth={foldStroke}
            opacity="0.58"
          />
          {/* Signature slanted ribbed cardigan placket strips */}
          <path
            d={`M${nL - 13},167 C${cx - 25},178 ${cx - 26},198 ${cx - 22},226 L${cx - 14},226 C${cx - 17},198 ${cx - 18},178 ${nL - 7},168 Z`}
            fill={collar.highlight}
            strokeWidth={seamSw * 0.88}
          />
          <path
            d={`M${nR + 13},167 C${cx + 25},178 ${cx + 26},198 ${cx + 22},226 L${cx + 14},226 C${cx + 17},198 ${cx + 18},178 ${nR + 7},168 Z`}
            fill={collar.highlight}
            strokeWidth={seamSw * 0.88}
          />
          <path
            d={`M${cx - 26},176 L${cx - 22},177 M${cx - 26},184 L${cx - 22},185 M${cx + 26},176 L${cx + 22},177 M${cx + 26},184 L${cx + 22},185`}
            fill="none"
            stroke={cInk}
            strokeWidth={foldStroke * 0.82}
            opacity="0.5"
          />
        </g>
      );
    }

    if (colId === 'blazer_floral' || colId === 'blazer_aberto' || colId === 'jaqueta_gola') {
      const isFloral = colId === 'blazer_floral';
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinejoin="round" strokeLinecap="round">
          <path
            d={`M${sL - 10},224 C${sL - 4},194 ${sL + 6},178 ${nL - 10},167 L${cx - 12},224 Z`}
            fill={collar.base}
            strokeWidth={seamSw}
          />
          <path
            d={`M${sR + 10},224 C${sR + 4},194 ${sR - 6},178 ${nR + 10},167 L${cx + 12},224 Z`}
            fill={collar.base}
            strokeWidth={seamSw}
          />
          {/* Open jacket lapels */}
          <path
            d={`M${nL - 10},167 L${cx - 26},184 L${cx - 20},189 L${cx - 26},198 L${cx - 12},212 L${nL - 4},168 Z`}
            fill={isFloral ? '#3b5748' : collar.highlight}
            strokeWidth={seamSw * 0.88}
          />
          <path
            d={`M${nR + 10},167 L${cx + 26},184 L${cx + 20},189 L${cx + 26},198 L${cx + 12},212 L${nR + 4},168 Z`}
            fill={isFloral ? '#3b5748' : collar.highlight}
            strokeWidth={seamSw * 0.88}
          />
          {isFloral && (
            <g stroke="none">
              <circle cx={cx - 19} cy="183" r="3" fill="#ea580c" />
              <circle cx={cx - 19} cy="183" r="1.1" fill="#fde047" />
              <circle cx={cx + 19} cy="183" r="3" fill="#ea580c" />
              <circle cx={cx + 19} cy="183" r="1.1" fill="#fde047" />
              <circle cx={cx - 15} cy="197" r="2.6" fill="#fbbf24" />
              <circle cx={cx + 15} cy="197" r="2.6" fill="#fbbf24" />
            </g>
          )}
        </g>
      );
    }

    if (colId === 'flanela') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinejoin="round">
          <path
            d={`M${sL - 10},224 C${sL - 4},194 ${sL + 6},178 ${nL - 9},166 L${cx - 10},224 Z`}
            fill={collar.base}
            strokeWidth={seamSw}
          />
          <path
            d={`M${sR + 10},224 C${sR + 4},194 ${sR - 6},178 ${nR + 9},166 L${cx + 10},224 Z`}
            fill={collar.base}
            strokeWidth={seamSw}
          />
          <g stroke="#9e877c" strokeWidth="3.5" opacity="0.32">
            <line x1={sL + 10} y1="184" x2={cx - 12} y2="184" />
            <line x1={cx + 12} y1="184" x2={sR - 10} y2="184" />
            <line x1={sL + 4} y1="198" x2={cx - 12} y2="198" />
            <line x1={cx + 12} y1="198" x2={sR - 4} y2="198" />
          </g>
          <path
            d={`M${nL - 8},166 L${cx - 14},182 L${nL - 15},178 Z M${nR + 8},166 L${cx + 14},182 L${nR + 15},178 Z`}
            fill={collar.highlight}
            strokeWidth={foldStroke}
          />
        </g>
      );
    }

    if (colId === 'moletom_bicolor' || colId === 'moletom_ziper' || colId === 'moletom_ombro') {
      const darkTrim = colId === 'moletom_bicolor' ? '#241b17' : collar.shade;
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinejoin="round">
          <path
            d={`M${sL - 10},224 C${sL - 6},194 ${sL + 4},178 ${nL - 11},166 L${cx - 8},224 Z`}
            fill={collar.base}
            strokeWidth={seamSw}
          />
          <path
            d={`M${sR + 10},224 C${sR + 6},194 ${sR - 4},178 ${nR + 11},166 L${cx + 8},224 Z`}
            fill={collar.base}
            strokeWidth={seamSw}
          />
          <path
            d={`M${nL - 14},168 C${nL - 22},178 ${nL - 18},188 ${cx - 8},192 Q${cx},196 ${cx + 8},192 C${nR + 18},188 ${nR + 22},178 ${nR + 14},168 Z`}
            fill={darkTrim}
            strokeWidth={seamSw * 0.85}
          />
          {colId === 'moletom_ziper' && (
            <g>
              <line x1={cx} y1="191" x2={cx} y2="224" strokeWidth={seamSw * 0.8} />
              <circle cx={cx} cy="193" r="2.2" fill={collar.highlight} strokeWidth={foldStroke} />
            </g>
          )}
        </g>
      );
    }

    if (colId === 'colete_floral' || colId === 'colete_trico') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinejoin="round">
          <path
            d={`M${cx - 38},224 C${cx - 38},196 ${cx - 32},178 ${nL - 9},168 L${cx},202 L${nR + 9},168 C${cx + 32},178 ${cx + 38},196 ${cx + 38},224 Z`}
            fill={colId === 'colete_floral' ? '#dfd3bc' : collar.base}
            strokeWidth={seamSw}
          />
          {colId === 'colete_floral' && (
            <g stroke="none">
              <circle cx={cx - 24} cy="184" r="4" fill="#ef4444" />
              <circle cx={cx - 24} cy="184" r="1.5" fill="#fde047" />
              <circle cx={cx + 22} cy="188" r="4.2" fill="#f59e0b" />
              <circle cx={cx + 22} cy="188" r="1.5" fill="#ffffff" />
              <circle cx={cx - 14} cy="198" r="3.5" fill="#22c55e" />
            </g>
          )}
        </g>
      );
    }

    if (colId === 'suspensorios') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinejoin="round">
          <path d={`M${nL - 12},168 L${cx - 26},216 L${cx - 18},216 L${nL - 4},168 Z`} fill={collar.base} strokeWidth={seamSw * 0.85} />
          <path d={`M${nR + 12},168 L${cx + 26},216 L${cx + 18},216 L${nR + 4},168 Z`} fill={collar.base} strokeWidth={seamSw * 0.85} />
          <rect x={cx - 28} y="196" width="12" height="5" rx="1.5" fill="#7c5e42" strokeWidth={foldStroke} />
          <rect x={cx + 16} y="196" width="12" height="5" rx="1.5" fill="#7c5e42" strokeWidth={foldStroke} />
        </g>
      );
    }

    if (colId === 'avental_babado') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinejoin="round">
          <path d={`M${cx - 32},174 Q${cx - 36},190 ${cx - 28},202 L${cx + 28},202 Q${cx + 36},190 ${cx + 32},174`} fill="none" stroke={collar.highlight} strokeWidth="6" />
          <path d={`M${cx - 28},192 L${cx + 28},192 L${cx + 34},224 L${cx - 34},224 Z`} fill={collar.base} strokeWidth={seamSw} />
        </g>
      );
    }

    if (colId === 'uniforme_botoes') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinejoin="round">
          <path d={fullShoulderTorso} fill={collar.base} strokeWidth={seamSw} />
          <path d={`M${nL - 2},156 L${nR + 2},156 L${nR + 4},172 L${nL - 4},172 Z`} fill="#2d221b" strokeWidth={seamSw * 0.85} />
          <line x1={cx - 6} y1="172" x2={cx + 8} y2="210" strokeWidth={seamSw * 0.85} />
          <circle cx={cx + 4} cy="166" r="1.8" fill="#e5c158" stroke="none" />
          <circle cx={cx + 2} cy="184" r="2" fill="#e5c158" stroke="none" />
        </g>
      );
    }

    if (colId === 'camada_decote' || colId === 'cinto_cintura' || colId === 'ombro_unico') {
      return (
        <g data-export-part="collar" stroke={cInk} strokeLinejoin="round">
          <path
            d={
              colId === 'ombro_unico'
                ? `M${sL},198 Q${cx},186 ${nR + 12},168 L${sR + 6},218 L${sL},218 Z`
                : `M${sL + 2},188 Q${cx},196 ${sR - 2},188 L${sR + 6},216 L${sL - 6},216 Z`
            }
            fill={collar.base}
            strokeWidth={seamSw}
          />
        </g>
      );
    }

    // Classic scarves, capes, ties & RPG collars
    return (
      <g data-export-part="collar" stroke={cInk} strokeLinejoin="round">
        {colId === 'cachecol' || colId === 'cachecol_tricot' || colId === 'bandana' ? (
          <g>
            <path d={`M${nL - 6},162 Q${cx},176 ${nR + 6},162 L${nR + 9},178 Q${cx},190 ${nL - 9},178 Z`} fill={collar.base} strokeWidth={seamSw} />
            <path d={`M${cx - 8},182 L${cx - 14},216 L${cx + 2},216 L${cx + 5},183 Z`} fill={collar.shade} strokeWidth={seamSw * 0.85} />
          </g>
        ) : colId === 'capa' || colId === 'corrente_capa' || colId === 'manto_pele' || colId === 'manto_dragao' || colId === 'capuz' ? (
          <g>
            <path d={`M${sL + 2},188 Q${cx},172 ${sR - 2},188 L${sR + 6},214 Q${cx},188 ${sL - 6},214 Z`} fill={collar.base} strokeWidth={seamSw} />
            {colId === 'corrente_capa' && (
              <path d={`M${cx - 18},180 Q${cx},190 ${cx + 18},180`} fill="none" stroke="#d4ad55" strokeWidth="2.2" />
            )}
          </g>
        ) : (
          <path d={`M${nL - 6},166 Q${cx},184 ${nR + 6},166 L${nR + 10},178 Q${cx},192 ${nL - 10},178 Z`} fill={collar.base} strokeWidth={seamSw} />
        )}
      </g>
    );
  };

  return (
    <g>
      {/* Bare anatomical neck, trapezius, ribcage & waist (real frame, seamless into the pelvis) */}
      <g data-export-part="body_skin">
        <path d={skinTorso.path} fill={`url(#skinGrad_${uid})`} stroke="none" />
        <path
          d={`${skinOutlineL} ${skinOutlineR}`}
          fill="none"
          stroke={skin.ink}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Garment & detail layers authored in the legacy frame, mapped onto the real anatomy */}
      <g transform={`translate(${cx},0) scale(${hs},1) translate(${-cx},${-LEGACY_DY})`}>
      <g data-export-part="body_skin">
        {/* Soft under-chin cast shadow onto the neck */}
        <path
          d={`M${nL + 0.5},141 Q${cx},158 ${nR - 0.5},141 L${nR},155 Q${cx},165 ${nL},155 Z`}
          fill={skin.midShade}
          opacity={Math.min(0.66, 0.52 * shadowScale)}
        />
        {/* Subtle neck tendon contour (clean Picrew single neck line) */}
        <path
          d={`M${cx - 5.5},160 Q${cx - 2.6},170 ${cx},178`}
          fill="none"
          stroke={skin.ink}
          strokeWidth={Math.max(0.75, sw * 0.46)}
          opacity={Math.min(0.75, 0.52 * Math.max(0.4, shadowScale))}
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
      </g>

      {/* Clean anatomical clavicles + coral suprasternal notch when bare-chested */}
      {!hasOutfit && (
        <g data-export-part="body_skin">
          <path
            d={`M${cx - 4.2},182 Q${cx},186.2 ${cx + 4.2},182`}
            fill="none"
            stroke="#EA8A84"
            strokeWidth={Math.min(1.65, Math.max(0.75, sw * 0.78))}
            opacity="0.88"
            strokeLinecap="round"
          />
          <path
            d={`M${cx - 7},180 Q${cx - m.shoulderW * 0.28},179.5 ${cx - m.shoulderW * 0.45},176.5`}
            fill="none"
            stroke={skin.ink}
            strokeWidth={Math.min(1.35, Math.max(0.55, sw * 0.58))}
            opacity={Math.min(0.75, 0.52 * Math.max(0.35, shadowScale))}
            strokeLinecap="round"
          />
          <path
            d={`M${cx + 7},180 Q${cx + m.shoulderW * 0.28},179.5 ${cx + m.shoulderW * 0.45},176.5`}
            fill="none"
            stroke={skin.ink}
            strokeWidth={Math.min(1.35, Math.max(0.55, sw * 0.58))}
            opacity={Math.min(0.75, 0.52 * Math.max(0.35, shadowScale))}
            strokeLinecap="round"
          />
          <path
            d={`M${cx - 7},189 Q${cx - m.shoulderW * 0.34},190.5 ${cx - m.shoulderW * 0.56},186`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth={Math.min(1.5, Math.max(0.6, sw * 0.75))}
            opacity={Math.min(0.75, 0.45 * Math.max(0.3, shadowScale))}
            strokeLinecap="round"
          />
          <path
            d={`M${cx + 7},189 Q${cx + m.shoulderW * 0.34},190.5 ${cx + m.shoulderW * 0.56},186`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth={Math.min(1.5, Math.max(0.6, sw * 0.75))}
            opacity={Math.min(0.75, 0.45 * Math.max(0.3, shadowScale))}
            strokeLinecap="round"
          />
        </g>
      )}

      {!hasOutfit && shadowScale > 0.01 && (
        <g data-export-part="body_skin" stroke="none" opacity={Math.min(0.85, 0.24 * shadowScale)}>
          <path
            d={`M${wL - 5},${torsoEnd} C${wL - 8},236 ${cx - m.chestW - 4},216 ${sL + 4},${chestYL + 4} L${sL + 15},${chestYL + 8} C${cx - m.chestW + 6},220 ${wL + 5},242 ${wL + 6},${torsoEnd} Z`}
            fill={skin.midShade}
          />
          <path
            d={`M${wR + 5},${torsoEnd} C${wR + 8},236 ${cx + m.chestW + 4},216 ${sR - 4},${chestYR + 4} L${sR - 15},${chestYR + 8} C${cx + m.chestW - 6},220 ${wR - 5},242 ${wR - 6},${torsoEnd} Z`}
            fill={skin.midShade}
          />
        </g>
      )}

      {/* Layered Shirt + Outerwear / Collar */}
      {renderShirtLayer()}
      {renderOuterwearCollarLayer()}

      {/* Necklaces & Ties (Accessory) */}
      {!hidden.necklace && c.necklace !== 'nenhum' && (
        <g data-export-part="necklace">
          {c.necklace === 'gravata' && (
            <g stroke={neckColMat.ink} strokeWidth={seamSw * 0.78} strokeLinejoin="round">
              <polygon points={`${cx - 4},173 ${cx + 4},173 ${cx + 3},181 ${cx - 3},181`} fill={neckColMat.base} />
              <polygon points={`${cx - 3},181 ${cx + 3},181 ${cx + 6},212 ${cx},220 ${cx - 6},212`} fill={neckColMat.base} />
            </g>
          )}
          {c.necklace === 'laco_borboleta' && (
            <g stroke={neckColMat.ink} strokeWidth={seamSw * 0.78} strokeLinejoin="round">
              <polygon points={`${cx - 12},170 ${cx - 2},175 ${cx - 12},181`} fill={neckColMat.base} />
              <polygon points={`${cx + 12},170 ${cx + 2},175 ${cx + 12},181`} fill={neckColMat.base} />
              <circle cx={cx} cy="175.5" r="2.8" fill={neckColMat.shade} />
            </g>
          )}
          {(c.necklace === 'choker' || c.necklace === 'choker_laco') && (
            <g>
              <path d={`M${nL - 1},164 Q${cx},169 ${nR + 1},164 L${nR + 2},171 Q${cx},176 ${nL - 2},171 Z`} fill="#1E1410" stroke={neckColMat.ink} strokeWidth="0.85" />
              <circle cx={cx} cy="169" r="2.6" fill={neckColMat.highlight} stroke={neckColMat.ink} strokeWidth="0.75" />
              {c.necklace === 'choker_laco' && (
                <path d={`M${cx - 3},170 L${cx - 8},178 M${cx + 3},170 L${cx + 8},178`} stroke="#1E1410" strokeWidth="1.6" strokeLinecap="round" />
              )}
            </g>
          )}
          {(c.necklace === 'lenco_pescoco' || c.necklace === 'xale_fino') && (
            <g stroke={neckColMat.ink} strokeWidth={seamSw * 0.78} strokeLinejoin="round">
              <path
                d={`M${nL - 3},166 Q${cx},175 ${nR + 3},166 L${cx + 14},186 L${cx},196 L${cx - 14},186 Z`}
                fill={neckColMat.base}
              />
            </g>
          )}
          {c.necklace === 'gola_marinheiro' && (
            <g stroke={neckColMat.ink} strokeWidth={seamSw * 0.78} strokeLinejoin="round">
              <path d={`M${nL - 6},167 L${cx},190 L${nR + 6},167 L${nR + 12},182 L${cx},196 L${nL - 12},182 Z`} fill={neckColMat.highlight} />
            </g>
          )}
          {c.necklace === 'corrente_elos' && (
            <path d={`M${nL},169 Q${cx},186 ${nR},169`} fill="none" stroke="#2D1C14" strokeWidth="2.8" strokeDasharray="3 1.8" strokeLinecap="round" />
          )}
          {c.necklace === 'cordao_fino' && (
            <path d={`M${nL},170 Q${cx},188 ${nR},170`} fill="none" stroke="#2D1C14" strokeWidth="1.25" strokeLinecap="round" />
          )}
          {c.necklace === 'corrente_dupla' && (
            <g fill="none" stroke="#2D1C14" strokeLinecap="round">
              <path d={`M${nL},169 Q${cx},183 ${nR},169`} strokeWidth="1.2" />
              <path d={`M${nL - 1},171 Q${cx},194 ${nR + 1},171`} strokeWidth="1.4" />
            </g>
          )}
          {c.necklace === 'pingente_coracao' && (
            <g>
              <path d={`M${nL + 1},170 Q${cx},190 ${nR - 1},170`} fill="none" stroke="#2D1C14" strokeWidth="1.2" />
              <path d={`M${cx},194 C${cx - 6},189 ${cx - 5},183 ${cx},186 C${cx + 5},183 ${cx + 6},189 ${cx},194 Z`} fill={neckColMat.base} stroke={neckColMat.ink} strokeWidth="0.9" />
            </g>
          )}
          {c.necklace === 'camafeu' && (
            <g>
              <path d={`M${nL},165 Q${cx},171 ${nR},165 L${nR},171 Q${cx},177 ${nL},171 Z`} fill="#241914" />
              <ellipse cx={cx} cy="171" rx="4" ry="5.5" fill={neckColMat.highlight} stroke="#241914" strokeWidth="1" />
            </g>
          )}
          {c.necklace === 'laco_fita' && (
            <g stroke={neckColMat.ink} strokeWidth="0.95" strokeLinejoin="round">
              <path d={`M${nL},167 Q${cx},174 ${nR},167`} fill="none" strokeWidth="2.4" stroke={neckColMat.base} />
              <polygon points={`${cx - 10},169 ${cx},173 ${cx - 10},178`} fill={neckColMat.base} />
              <polygon points={`${cx + 10},169 ${cx},173 ${cx + 10},178`} fill={neckColMat.base} />
              <path d={`M${cx - 2},173 L${cx - 6},186 M${cx + 2},173 L${cx + 6},186`} stroke={neckColMat.base} strokeWidth="2" />
            </g>
          )}
          {c.necklace === 'gargantilha_renda' && (
            <g>
              <path d={`M${nL - 1},162 Q${cx},168 ${nR + 1},162 L${nR + 2},171 Q${cx},177 ${nL - 2},171 Z`} fill="#191620" stroke={neckColMat.ink} strokeWidth="0.8" />
              <polygon points="160,167 163.5,173 160,179 156.5,173" fill={neckColMat.base} stroke={neckColMat.highlight} strokeWidth="0.85" />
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
    </g>
  );
}
