import type { CharacterAvatarConfig, CharacterViewAngle } from '../../../../../../core/types/vault';
import { deriveMaterialRamp, deriveSkinRamp } from '../../../../../../shared/utils/avatarColors';
import {
  computeAvatarAnatomy,
  getAngleHorizontalScale as anatomyAngleScale,
  mirrorSegs,
  reverseSegs,
  segsToPath,
  type AvatarAnatomy,
  type CubicSeg,
  type JointPoint,
} from '../../../../../../shared/utils/avatarAnatomy';

export interface FullBodyRenderCtx {
  c: CharacterAvatarConfig;
  angle: CharacterViewAngle;
  skin: ReturnType<typeof deriveSkinRamp>;
  sw: number;
  shadowScale: number;
  hidden?: Record<string, boolean>;
}

export function getAngleHorizontalScale(angle: CharacterViewAngle): number {
  return anatomyAngleScale(angle);
}

const f2 = (n: number) => Number(n.toFixed(2));

/* ============================================================
 * Shared material resolution
 * ============================================================ */

const LONG_SLEEVE_OUTFITS = new Set([
  'sueter', 'moletom', 'jaqueta', 'couro', 'trench', 'cyber', 'kimono', 'samurai',
  'armadura', 'paladino', 'gola_alta', 'listrada_gola', 'camisa_aberta', 'blazer', 'colegial',
]);
const SLEEVELESS_OUTFITS = new Set(['sem_camisa', 'regata', 'alca', 'regata_alcinha', 'nenhum']);
const LONG_PANTS = new Set(['calca_reta', 'calca_larga', 'jeans_skinny', 'legging', 'calca_cargo']);
const SKIRTS = new Set(['saia_pregas', 'saia_longa', 'saia_assim']);

function resolveMaterials(c: CharacterAvatarConfig) {
  return {
    bottomMat: deriveMaterialRamp(c.bottomColor || '#1e293b', c.outlineColor),
    bottomAccentMat: deriveMaterialRamp(c.bottomAccent || '#64748b', c.outlineColor),
    shoeMat: deriveMaterialRamp(c.footwearColor || '#f8fafc', c.outlineColor),
    legDetMat: deriveMaterialRamp(c.legDetailColor || '#e2e8f0', c.outlineColor),
    gloveMat: deriveMaterialRamp(c.glovesColor || '#1e293b', c.outlineColor),
    outerMat: deriveMaterialRamp(c.outerwearColor || '#334155', c.outlineColor),
    outfitMat: deriveMaterialRamp(c.outfitColor || '#334155', c.outlineColor),
  };
}

/**
 * Renders the hybrid tail behind the pelvis/legs when `hybridTail !== 'nenhum'`.
 */
export function renderHybridTail(ctx: FullBodyRenderCtx) {
  const { c, angle, sw } = ctx;
  const tailId = c.hybridTail || 'nenhum';
  if (tailId === 'nenhum' || ctx.hidden?.hybrid_tail) return null;
  const col = c.hybridTailColor || c.hairColor || '#f59e0b';
  const mat = deriveMaterialRamp(col, c.outlineColor);
  const flipDir = angle === 'perfil_esq' ? -1 : 1;

  return (
    <g
      id="rig-tail"
      data-rig-bone="tail"
      data-pivot-x="160"
      data-pivot-y="316"
      data-export-part="back_accessory"
      transform={flipDir < 0 ? 'translate(320,0) scale(-1,1)' : undefined}
    >
      {tailId === 'gato' && (
        <path
          d="M160,316 C198,324 238,302 246,262 C250,242 238,228 228,236 C220,242 232,256 226,274 C218,296 190,308 160,306 Z"
          fill={mat.base}
          stroke={mat.ink}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      )}
      {tailId === 'raposa' && (
        <g>
          <path
            d="M160,316 C204,332 252,304 260,254 C264,230 242,216 224,236 C206,256 196,292 160,302 Z"
            fill={mat.base}
            stroke={mat.ink}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M238,228 C252,222 260,234 256,254 C248,248 238,244 228,244 Z"
            fill="#FFF7ED"
            stroke="none"
          />
        </g>
      )}
      {tailId === 'lobo' && (
        <path
          d="M160,316 C198,334 242,332 254,296 C260,278 244,264 228,278 C210,294 188,304 160,304 Z"
          fill={mat.base}
          stroke={mat.ink}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      )}
      {tailId === 'demonio' && (
        <g>
          <path
            d="M160,314 C205,326 240,296 246,256"
            fill="none"
            stroke={mat.ink}
            strokeWidth={sw + 2.8}
            strokeLinecap="round"
          />
          <path
            d="M160,314 C205,326 240,296 246,256"
            fill="none"
            stroke={mat.base}
            strokeWidth={sw + 0.8}
            strokeLinecap="round"
          />
          <polygon
            points="246,256 236,244 258,238 254,260"
            fill={mat.base}
            stroke={mat.ink}
            strokeWidth={sw * 0.9}
            strokeLinejoin="round"
          />
        </g>
      )}
      {tailId === 'dragao' && (
        <g>
          <path
            d="M160,316 C206,336 248,322 264,282 C250,282 232,292 214,296 C194,300 176,304 160,302 Z"
            fill={mat.base}
            stroke={mat.ink}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M210,296 L216,284 L224,294 M232,291 L238,278 L246,286"
            fill={mat.shade}
            stroke={mat.ink}
            strokeWidth={sw * 0.8}
            strokeLinejoin="round"
          />
        </g>
      )}
      {tailId === 'coelho' && (
        <circle
          cx={angle === 'costas' ? 160 : 190}
          cy={316}
          r={14}
          fill={mat.base}
          stroke={mat.ink}
          strokeWidth={sw}
        />
      )}
      {tailId === 'sereia' && (
        <path
          d="M160,314 C196,330 232,356 246,396 C262,388 272,398 264,414 C248,408 238,418 228,426 C220,404 202,366 160,330 Z"
          fill={mat.base}
          stroke={mat.ink}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      )}
    </g>
  );
}

/* ============================================================
 * Leg geometry (thigh, shin, foot) with rounded overlapping joints
 * ============================================================ */

/** Thigh: sleek stylized leg upper segment seated cleanly inside pelvis with smooth rounded knee pivot. */
function thighPath(hip: JointPoint, knee: JointPoint, a: AvatarAnatomy, s: -1 | 1): string {
  const { thighHalf: tH, kneeHalf: kH, thighLen: L } = a;
  const oTop = [hip.x + s * tH, hip.y];
  const iTop = [hip.x - s * tH, hip.y];
  const iKnee = [knee.x - s * kH, knee.y];
  const oKnee = [knee.x + s * kH, knee.y];
  return [
    `M${f2(oTop[0])},${f2(oTop[1])}`,
    `C${f2(oTop[0])},${f2(hip.y - 18)} ${f2(iTop[0])},${f2(hip.y - 18)} ${f2(iTop[0])},${f2(iTop[1])}`,
    `C${f2(hip.x - s * (tH - 0.5))},${f2(hip.y + L * 0.36)} ${f2(knee.x - s * (kH + 0.8))},${f2(knee.y - L * 0.32)} ${f2(iKnee[0])},${f2(iKnee[1])}`,
    `C${f2(iKnee[0])},${f2(knee.y + kH * 0.9)} ${f2(oKnee[0])},${f2(knee.y + kH * 0.9)} ${f2(oKnee[0])},${f2(oKnee[1])}`,
    `C${f2(knee.x + s * (kH + 1.4))},${f2(knee.y - L * 0.34)} ${f2(hip.x + s * (tH + 1.4))},${f2(hip.y + L * 0.34)} ${f2(oTop[0])},${f2(oTop[1])} Z`,
  ].join(' ');
}

/** Open outer + inner contour strokes for thigh (zero horizontal cut across groin or knee). */
function thighStrokePath(hip: JointPoint, knee: JointPoint, a: AvatarAnatomy, s: -1 | 1): string {
  const { thighHalf: tH, kneeHalf: kH, thighLen: L } = a;
  const oTop = [hip.x + s * tH, hip.y];
  const iTop = [hip.x - s * tH, hip.y + 8];
  const iKnee = [knee.x - s * kH, knee.y + 2];
  const oKnee = [knee.x + s * kH, knee.y + 2];
  return [
    `M${f2(oTop[0])},${f2(oTop[1])} C${f2(hip.x + s * (tH + 1.4))},${f2(hip.y + L * 0.34)} ${f2(knee.x + s * (kH + 1.4))},${f2(knee.y - L * 0.34)} ${f2(oKnee[0])},${f2(oKnee[1])}`,
    `M${f2(iTop[0])},${f2(iTop[1])} C${f2(hip.x - s * (tH - 0.5))},${f2(hip.y + L * 0.36)} ${f2(knee.x - s * (kH + 0.8))},${f2(knee.y - L * 0.32)} ${f2(iKnee[0])},${f2(iKnee[1])}`,
  ].join(' ');
}

/** Shin: sleek stylized lower leg with subtle calf curve tapering smoothly to the ankle. */
function shinPath(knee: JointPoint, ankle: JointPoint, a: AvatarAnatomy, s: -1 | 1, flare = 0): string {
  const { kneeHalf: kH, calfHalf: cH, ankleHalf: aH, shinLen: L } = a;
  const aW = aH + flare;
  return [
    `M${f2(knee.x + s * kH)},${f2(knee.y)}`,
    `C${f2(knee.x + s * kH)},${f2(knee.y - kH * 0.95)} ${f2(knee.x - s * kH)},${f2(knee.y - kH * 0.95)} ${f2(knee.x - s * kH)},${f2(knee.y)}`,
    `C${f2(knee.x - s * (cH - 0.4 + flare * 0.3))},${f2(knee.y + L * 0.28)} ${f2(ankle.x - s * (aW + 0.8))},${f2(ankle.y - L * 0.34)} ${f2(ankle.x - s * aW)},${f2(ankle.y)}`,
    `L${f2(ankle.x + s * aW)},${f2(ankle.y)}`,
    `C${f2(ankle.x + s * (aW + 1.2))},${f2(ankle.y - L * 0.38)} ${f2(knee.x + s * (cH + 1.4 + flare * 0.3))},${f2(knee.y + L * 0.24)} ${f2(knee.x + s * kH)},${f2(knee.y)} Z`,
  ].join(' ');
}

/** Open outer + inner contour strokes for shin (seamless transition at knee). */
function shinStrokePath(knee: JointPoint, ankle: JointPoint, a: AvatarAnatomy, s: -1 | 1, flare = 0): string {
  const { kneeHalf: kH, calfHalf: cH, ankleHalf: aH, shinLen: L } = a;
  const aW = aH + flare;
  return [
    `M${f2(knee.x + s * kH)},${f2(knee.y)} C${f2(knee.x + s * (cH + 1.4 + flare * 0.3))},${f2(knee.y + L * 0.24)} ${f2(ankle.x + s * (aW + 1.2))},${f2(ankle.y - L * 0.38)} ${f2(ankle.x + s * aW)},${f2(ankle.y)}`,
    `M${f2(knee.x - s * kH)},${f2(knee.y)} C${f2(knee.x - s * (cH - 0.4 + flare * 0.3))},${f2(knee.y + L * 0.28)} ${f2(ankle.x - s * (aW + 0.8))},${f2(ankle.y - L * 0.34)} ${f2(ankle.x - s * aW)},${f2(ankle.y)}`,
  ].join(' ');
}

interface FootShape {
  body: string;
  sole: string;
}

/**
 * Anatomical stylized foot: rounded ankle cap, instep, arch, heel and toe box.
 * Front/back views turn slightly outward; profile points toward `profileDir`.
 */
function footShape(ankle: JointPoint, a: AvatarAnatomy, s: -1 | 1, inflate = 0): FootShape {
  const ax = ankle.x;
  const ay = ankle.y;
  const aH = a.ankleHalf + inflate;
  const k = inflate;

  if (a.isProfile) {
    const d = a.profileDir;
    const body = [
      `M${f2(ax - d * aH)},${f2(ay - 4)}`,
      `C${f2(ax - d * (aH + 3))},${f2(ay + 10)} ${f2(ax - d * (aH + 4 + k))},${f2(ay + 22)} ${f2(ax - d * (aH + 1))},${f2(ay + 27 + k * 0.5)}`,
      `C${f2(ax + d * 6)},${f2(ay + 28.5 + k * 0.5)} ${f2(ax + d * 18)},${f2(ay + 28.5 + k * 0.5)} ${f2(ax + d * (26 + k))},${f2(ay + 26)}`,
      `C${f2(ax + d * (29 + k))},${f2(ay + 24)} ${f2(ax + d * (27 + k))},${f2(ay + 17 - k)} ${f2(ax + d * 20)},${f2(ay + 15 - k)}`,
      `C${f2(ax + d * 12)},${f2(ay + 11 - k)} ${f2(ax + d * (aH + 1))},${f2(ay + 4)} ${f2(ax + d * aH)},${f2(ay - 4)}`,
      `C${f2(ax + d * aH)},${f2(ay - 9)} ${f2(ax - d * aH)},${f2(ay - 9)} ${f2(ax - d * aH)},${f2(ay - 4)} Z`,
    ].join(' ');
    const sole = `M${f2(ax - d * (aH + 3.6))},${f2(ay + 21)} C${f2(ax - d * (aH + 4))},${f2(ay + 29.5)} ${f2(ax + d * 24)},${f2(ay + 30)} ${f2(ax + d * (28.5 + k))},${f2(ay + 23)} Q${f2(ax + d * 10)},${f2(ay + 25)} ${f2(ax - d * (aH + 3.6))},${f2(ay + 21)} Z`;
    return { body, sole };
  }

  // Front, 3/4 and back: toes turned gently outward (3/4 pushes toes toward the viewer side)
  const o = a.isThreeQuarter ? 4.5 : a.isBack ? 0 : s * 3;
  const toeY = a.isBack ? 25 : 27.5;
  const halfToe = 10 + k;
  const body = [
    `M${f2(ax - aH)},${f2(ay - 4)}`,
    `C${f2(ax - aH - 1)},${f2(ay + 8)} ${f2(ax - halfToe + 1 + o * 0.6)},${f2(ay + 15)} ${f2(ax - halfToe + o)},${f2(ay + 22)}`,
    `C${f2(ax - halfToe - 0.5 + o)},${f2(ay + toeY + 0.5)} ${f2(ax + halfToe + 0.5 + o)},${f2(ay + toeY + 0.5)} ${f2(ax + halfToe + o)},${f2(ay + 22)}`,
    `C${f2(ax + halfToe - 1 + o * 0.6)},${f2(ay + 15)} ${f2(ax + aH + 1)},${f2(ay + 8)} ${f2(ax + aH)},${f2(ay - 4)}`,
    `C${f2(ax + aH)},${f2(ay - 9)} ${f2(ax - aH)},${f2(ay - 9)} ${f2(ax - aH)},${f2(ay - 4)} Z`,
  ].join(' ');
  const xl = ax - halfToe + o - 0.4;
  const xr = ax + halfToe + o + 0.4;
  const sole = `M${f2(xl)},${f2(ay + 20)} C${f2(xl - 0.5)},${f2(ay + toeY + 2)} ${f2(xr + 0.5)},${f2(ay + toeY + 2)} ${f2(xr)},${f2(ay + 20)} Q${f2((xl + xr) / 2)},${f2(ay + 23.5)} ${f2(xl)},${f2(ay + 20)} Z`;
  return { body, sole };
}

/** Curved boot/sock shaft hugging the shin silhouette from the ankle up to `height`. */
function shaftPath(knee: JointPoint, ankle: JointPoint, a: AvatarAnatomy, height: number, pad = 1.5): string {
  const t = Math.min(1, height / a.shinLen);
  const topHalf = Math.min(a.calfHalf + 1, a.ankleHalf + (a.calfHalf - a.ankleHalf) * Math.min(1, t * 1.6)) + pad;
  const botHalf = a.ankleHalf + pad;
  const topY = ankle.y - height;
  const topX = ankle.x + (knee.x - ankle.x) * t;
  return [
    `M${f2(ankle.x - botHalf)},${f2(ankle.y + 2)}`,
    `C${f2(ankle.x - botHalf - 0.5)},${f2(ankle.y - height * 0.45)} ${f2(topX - topHalf)},${f2(topY + height * 0.25)} ${f2(topX - topHalf)},${f2(topY)}`,
    `Q${f2(topX)},${f2(topY - 3)} ${f2(topX + topHalf)},${f2(topY)}`,
    `C${f2(topX + topHalf)},${f2(topY + height * 0.25)} ${f2(ankle.x + botHalf + 0.5)},${f2(ankle.y - height * 0.45)} ${f2(ankle.x + botHalf)},${f2(ankle.y + 2)} Z`,
  ].join(' ');
}

/* ============================================================
 * Arm geometry (local bone space, pivot at the parent joint)
 * ============================================================ */

/** Upper arm: rounded deltoid cap centered on the shoulder pivot, biceps/triceps volume, rounded elbow. */
function upperArmPath(a: AvatarAnatomy): string {
  const R = a.deltoidR;
  const uH = a.upperArmHalf;
  const eH = a.elbowHalf;
  const L = a.upperArmLen;
  return [
    `M${f2(-R)},2`,
    `C${f2(-R)},${f2(-R * 1.1)} ${f2(R)},${f2(-R * 1.1)} ${f2(R)},2`,
    `C${f2(R + 0.4)},16 ${f2(uH + 0.6)},${f2(L * 0.45)} ${f2(eH)},${f2(L)}`,
    `C${f2(eH)},${f2(L + eH * 1.1)} ${f2(-eH)},${f2(L + eH * 1.1)} ${f2(-eH)},${f2(L)}`,
    `C${f2(-uH - 0.8)},${f2(L * 0.55)} ${f2(-R - 0.4)},16 ${f2(-R)},2 Z`,
  ].join(' ');
}

/** Open outer + inner contour strokes for upper arm (no hard circular shoulder or elbow cut-line). */
function upperArmStrokePath(a: AvatarAnatomy, side: 'left' | 'right'): string {
  const R = a.deltoidR;
  const uH = a.upperArmHalf;
  const eH = a.elbowHalf;
  const L = a.upperArmLen;
  // Outer edge wraps smoothly from top-outer deltoid down to elbow; inner edge begins cleanly at armpit (y=15)
  const outerIsNeg = side === 'left';
  if (outerIsNeg) {
    return [
      `M${f2(-R * 0.35)},${f2(-R * 0.98)} C${f2(-R * 0.92)},${f2(-R * 0.85)} ${f2(-R - 0.3)},${f2(-R * 0.1)} ${f2(-R)},2 C${f2(-R - 0.4)},16 ${f2(-uH - 0.8)},${f2(L * 0.55)} ${f2(-eH)},${f2(L)}`,
      `M${f2(R * 0.96)},15 C${f2(uH + 0.6)},${f2(L * 0.45)} ${f2(eH + 0.3)},${f2(L * 0.78)} ${f2(eH)},${f2(L)}`,
    ].join(' ');
  }
  return [
    `M${f2(R * 0.35)},${f2(-R * 0.98)} C${f2(R * 0.92)},${f2(-R * 0.85)} ${f2(R + 0.3)},${f2(-R * 0.1)} ${f2(R)},2 C${f2(R + 0.4)},16 ${f2(uH + 0.8)},${f2(L * 0.55)} ${f2(eH)},${f2(L)}`,
    `M${f2(-R * 0.96)},15 C${f2(-uH - 0.6)},${f2(L * 0.45)} ${f2(-eH - 0.3)},${f2(L * 0.78)} ${f2(-eH)},${f2(L)}`,
  ].join(' ');
}

/** Short sleeve shell covering the deltoid down to mid upper arm (completely covers upper-arm cap with zero skin sliver). */
function shortSleevePath(a: AvatarAnatomy): string {
  const R = a.deltoidR + 1.2;
  const uH = a.upperArmHalf + 4.0;
  const y = a.upperArmLen * 0.52;
  return [
    `M${f2(-R)},2`,
    `C${f2(-R)},${f2(-R * 1.18)} ${f2(R)},${f2(-R * 1.18)} ${f2(R)},2`,
    `C${f2(R + 0.8)},16 ${f2(uH + 0.8)},${f2(y * 0.68)} ${f2(uH)},${f2(y)}`,
    `Q0,${f2(y + 4.5)} ${f2(-uH)},${f2(y)}`,
    `C${f2(-uH - 0.8)},${f2(y * 0.68)} ${f2(-R - 0.8)},16 ${f2(-R)},2 Z`,
  ].join(' ');
}

/** Open outer + cuff + inner stroke for short sleeve (seamless shoulder flow into shirt body). */
function shortSleeveStrokePath(a: AvatarAnatomy, side: 'left' | 'right'): string {
  const R = a.deltoidR + 1.0;
  const uH = a.upperArmHalf + 4.0;
  const y = a.upperArmLen * 0.52;
  const outerIsNeg = side === 'left';
  if (outerIsNeg) {
    return [
      `M${f2(-R * 0.48)},${f2(-R * 0.72)} C${f2(-R * 0.94)},${f2(-R * 0.55)} ${f2(-R)},${f2(-R * 0.08)} ${f2(-R)},2`,
      `C${f2(-R - 0.8)},16 ${f2(-uH - 0.8)},${f2(y * 0.68)} ${f2(-uH)},${f2(y)}`,
      `Q0,${f2(y + 4.5)} ${f2(uH)},${f2(y)}`,
      `C${f2(uH + 0.8)},${f2(y * 0.68)} ${f2(R + 0.6)},24 ${f2(R)},14`,
    ].join(' ');
  }
  return [
    `M${f2(R * 0.48)},${f2(-R * 0.72)} C${f2(R * 0.94)},${f2(-R * 0.55)} ${f2(R)},${f2(-R * 0.08)} ${f2(R)},2`,
    `C${f2(R + 0.8)},16 ${f2(uH + 0.8)},${f2(y * 0.68)} ${f2(uH)},${f2(y)}`,
    `Q0,${f2(y + 4.5)} ${f2(-uH)},${f2(y)}`,
    `C${f2(-uH - 0.8)},${f2(y * 0.68)} ${f2(-R - 0.6)},24 ${f2(-R)},14`,
  ].join(' ');
}

/** Forearm: rounded elbow cap, gentle swell in the upper third, slim wrist. */
function forearmPath(a: AvatarAnatomy): string {
  const eH = a.elbowHalf;
  const fH = a.forearmHalf;
  const wH = a.wristHalf;
  const F = a.forearmLen;
  return [
    `M${f2(-eH)},0`,
    `C${f2(-eH)},${f2(-eH * 1.15)} ${f2(eH)},${f2(-eH * 1.15)} ${f2(eH)},0`,
    `C${f2(fH + 0.8)},${f2(F * 0.22)} ${f2(wH + 0.9)},${f2(F * 0.7)} ${f2(wH)},${f2(F)}`,
    `L${f2(-wH)},${f2(F)}`,
    `C${f2(-wH - 0.5)},${f2(F * 0.7)} ${f2(-fH - 0.6)},${f2(F * 0.25)} ${f2(-eH)},0 Z`,
  ].join(' ');
}

/** Open outer + inner contour strokes for forearm (seamless elbow & wrist). */
function forearmStrokePath(a: AvatarAnatomy): string {
  const eH = a.elbowHalf;
  const fH = a.forearmHalf;
  const wH = a.wristHalf;
  const F = a.forearmLen;
  return [
    `M${f2(-eH)},0 C${f2(-fH - 0.6)},${f2(F * 0.25)} ${f2(-wH - 0.5)},${f2(F * 0.7)} ${f2(-wH)},${f2(F)}`,
    `M${f2(eH)},0 C${f2(fH + 0.8)},${f2(F * 0.22)} ${f2(wH + 0.9)},${f2(F * 0.7)} ${f2(wH)},${f2(F)}`,
  ].join(' ');
}

/** Graceful stylized open-fingered hand silhouette matching exemplo_proporcao_corpo.png (thumb + soft tapered splayed fingers). */
const HAND_STYLIZED =
  'M-4.9,-1 C-5.8,4.2 -7.4,10.2 -10.8,17.2 C-11.6,19.0 -9.4,20.2 -7.8,18.0 C-6.2,15.6 -5.0,13.0 -3.8,11.2 C-4.4,17.0 -5.4,24.4 -4.6,29.4 C-4.2,31.4 -2.0,31.2 -1.2,28.8 C-0.2,24.8 0.4,19.0 1.0,15.2 C1.8,19.6 3.0,24.4 4.4,27.6 C5.2,29.4 7.0,28.6 6.6,26.4 C6.0,22.2 5.4,16.4 5.4,11.8 C6.8,14.2 8.8,16.2 10.6,16.4 C12.0,16.6 12.2,14.6 10.8,12.8 C8.4,9.8 6.4,5.8 5.0,-1 C4.8,-4.2 -4.8,-4.2 -4.9,-1 Z';

/** Open outline for hand (leaves wrist open so bare hand flows seamlessly out of forearm). */
const HAND_STYLIZED_STROKE =
  'M-4.9,-1 C-5.8,4.2 -7.4,10.2 -10.8,17.2 C-11.6,19.0 -9.4,20.2 -7.8,18.0 C-6.2,15.6 -5.0,13.0 -3.8,11.2 C-4.4,17.0 -5.4,24.4 -4.6,29.4 C-4.2,31.4 -2.0,31.2 -1.2,28.8 C-0.2,24.8 0.4,19.0 1.0,15.2 C1.8,19.6 3.0,24.4 4.4,27.6 C5.2,29.4 7.0,28.6 6.6,26.4 C6.0,22.2 5.4,16.4 5.4,11.8 C6.8,14.2 8.8,16.2 10.6,16.4 C12.0,16.6 12.2,14.6 10.8,12.8 C8.4,9.8 6.4,5.8 5.0,-1';

/* ============================================================
 * Lower body: tail, back arm (profile), legs, pelvis & skirts
 * ============================================================ */

export function renderFullBodyLower(ctx: FullBodyRenderCtx) {
  const { c, skin, sw } = ctx;
  const a = computeAvatarAnatomy(c, ctx.angle);
  const J = a.JOINTS;
  const cx = a.cx;
  const mats = resolveMaterials(c);
  const { bottomMat, bottomAccentMat, shoeMat, legDetMat } = mats;

  const bottomId = c.bottomOutfit || 'calca_reta';
  const shoeId = c.footwear || c.footStyle || 'tenis';
  const legDetId = c.legDetail || 'nenhum';
  const isLongPants = LONG_PANTS.has(bottomId);
  const isShorts = bottomId === 'short_casual' || bottomId === 'bermuda';
  const isSkirt = SKIRTS.has(bottomId);
  const pantsFlare = bottomId === 'calca_larga' ? 5.5 : bottomId === 'calca_cargo' ? 2.5 : 0;

  const renderSingleLeg = (side: 'left' | 'right') => {
    const s: -1 | 1 = side === 'left' ? -1 : 1;
    const tag = side === 'left' ? 'l' : 'r';
    const hip = side === 'left' ? J.leftHip : J.rightHip;
    const knee = side === 'left' ? J.leftKnee : J.rightKnee;
    const ankle = side === 'left' ? J.leftAnkle : J.rightAnkle;
    const legFill = isLongPants ? bottomMat.base : skin.base;
    const legInk = isLongPants ? bottomMat.ink : skin.ink;
    const shortsLen = bottomId === 'bermuda' ? a.thighLen * 0.62 : a.thighLen * 0.36;
    const foot = footShape(ankle, a, s);
    const shoe = footShape(ankle, a, s, 1.4);

    return (
      <g key={side} id={`rig-leg-${tag}`} data-export-part="body_skin" strokeLinecap="round" strokeLinejoin="round">
        {/* Shin / calf (drawn under the thigh so the knee cap overlaps cleanly) */}
        <g id={`rig-shin-${tag}`} data-rig-bone={`shin_${tag}`} data-pivot-x={f2(knee.x)} data-pivot-y={f2(knee.y)}>
          <path d={shinPath(knee, ankle, a, s, isLongPants ? pantsFlare : 0)} fill={legFill} stroke="none" />
          {/* Subtle inner-leg cel-shading band */}
          {ctx.shadowScale > 0.08 && (
            <path
              d={`M${f2(knee.x - s * (a.kneeHalf - 0.5))},${f2(knee.y + 4)} C${f2(knee.x - s * (a.calfHalf - 1))},${f2(knee.y + a.shinLen * 0.3)} ${f2(ankle.x - s * (a.ankleHalf - 0.5))},${f2(ankle.y - a.shinLen * 0.3)} ${f2(ankle.x - s * (a.ankleHalf - 0.5))},${f2(ankle.y)} L${f2(ankle.x - s * (a.ankleHalf - 4))},${f2(ankle.y)} C${f2(ankle.x - s * (a.ankleHalf - 3.5))},${f2(ankle.y - a.shinLen * 0.3)} ${f2(knee.x - s * (a.calfHalf - 4.5))},${f2(knee.y + a.shinLen * 0.3)} ${f2(knee.x - s * (a.kneeHalf - 4))},${f2(knee.y + 4)} Z`}
              fill={isLongPants ? bottomMat.shade : skin.midShade}
              opacity={Math.min(0.45, 0.28 * ctx.shadowScale)}
            />
          )}
          <path d={shinStrokePath(knee, ankle, a, s, isLongPants ? pantsFlare : 0)} fill="none" stroke={legInk} strokeWidth={sw} />
          {!isLongPants && legDetId === 'meia_alta' && (
            <path d={shaftPath(knee, ankle, a, ankle.y - knee.y - 16, 0.6)} fill={legDetMat.base} stroke={legDetMat.ink} strokeWidth={sw * 0.9} />
          )}
          {legDetId === 'joelheira' && (
            <path
              d={`M${f2(knee.x - a.kneeHalf - 1.5)},${f2(knee.y - 4)} C${f2(knee.x - a.kneeHalf - 1.5)},${f2(knee.y - 12)} ${f2(knee.x + a.kneeHalf + 1.5)},${f2(knee.y - 12)} ${f2(knee.x + a.kneeHalf + 1.5)},${f2(knee.y - 4)} L${f2(knee.x + a.kneeHalf + 1.2)},${f2(knee.y + 8)} Q${f2(knee.x)},${f2(knee.y + 12)} ${f2(knee.x - a.kneeHalf - 1.2)},${f2(knee.y + 8)} Z`}
              fill={legDetMat.base}
              stroke={legDetMat.ink}
              strokeWidth={sw * 0.9}
            />
          )}
        </g>

        {/* Thigh */}
        <g id={`rig-thigh-${tag}`} data-rig-bone={`thigh_${tag}`} data-pivot-x={f2(hip.x)} data-pivot-y={f2(hip.y)}>
          <path d={thighPath(hip, knee, a, s)} fill={legFill} stroke="none" />
          {/* Subtle inner-thigh & under-hem cel-shading */}
          {ctx.shadowScale > 0.08 && (
            <path
              d={`M${f2(hip.x - s * (a.thighHalf - 0.5))},${f2(hip.y + 6)} C${f2(hip.x - s * (a.thighHalf - 1))},${f2(hip.y + a.thighLen * 0.36)} ${f2(knee.x - s * (a.kneeHalf - 0.5))},${f2(knee.y - a.thighLen * 0.32)} ${f2(knee.x - s * (a.kneeHalf - 0.5))},${f2(knee.y + 2)} L${f2(knee.x - s * (a.kneeHalf - 4.2))},${f2(knee.y + 2)} C${f2(knee.x - s * (a.kneeHalf - 4))},${f2(knee.y - a.thighLen * 0.32)} ${f2(hip.x - s * (a.thighHalf - 5.2))},${f2(hip.y + a.thighLen * 0.36)} ${f2(hip.x - s * (a.thighHalf - 5.5))},${f2(hip.y + 6)} Z`}
              fill={isLongPants ? bottomMat.shade : skin.midShade}
              opacity={Math.min(0.45, 0.28 * ctx.shadowScale)}
            />
          )}
          <path d={thighStrokePath(hip, knee, a, s)} fill="none" stroke={legInk} strokeWidth={sw} />
          {/* Soft warm blush + signature minimalist knee tick mark on bare front/3-4 legs */}
          {!isLongPants && !a.isBack && !a.isProfile && (
            <>
              <ellipse cx={f2(knee.x)} cy={f2(knee.y + 2)} rx="5.5" ry="3.2" fill={skin.subsurface} opacity="0.22" stroke="none" />
              <path
                d={`M${f2(knee.x - 3.6)},${f2(knee.y + 2)} Q${f2(knee.x)},${f2(knee.y + 3.2)} ${f2(knee.x + 3.6)},${f2(knee.y + 2)}`}
                fill="none"
                stroke={skin.ink}
                strokeWidth={Math.max(1.2, sw * 0.72)}
                opacity={0.78}
              />
            </>
          )}
          {isShorts && (
            <g>
              {/* Soft cast shadow under shorts hem on bare thigh */}
              {ctx.shadowScale > 0.08 && (
                <path
                  d={`M${f2(hip.x + s * (a.thighHalf + 0.5))},${f2(hip.y + shortsLen)} Q${f2(hip.x)},${f2(hip.y + shortsLen + 5)} ${f2(hip.x - s * (a.thighHalf))},${f2(hip.y + shortsLen - 1)} L${f2(hip.x - s * (a.thighHalf))},${f2(hip.y + shortsLen + 6)} Q${f2(hip.x)},${f2(hip.y + shortsLen + 10)} ${f2(hip.x + s * (a.thighHalf))},${f2(hip.y + shortsLen + 6)} Z`}
                  fill={skin.midShade}
                  opacity={Math.min(0.42, 0.3 * ctx.shadowScale)}
                  stroke="none"
                />
              )}
              <path
                d={`M${f2(hip.x + s * (a.thighHalf + 2.2))},${f2(hip.y - 14)} C${f2(hip.x + s * (a.thighHalf + 3.4))},${f2(hip.y + shortsLen * 0.4)} ${f2(hip.x + s * (a.thighHalf + 2.8))},${f2(hip.y + shortsLen * 0.8)} ${f2(hip.x + s * (a.thighHalf + 2.4))},${f2(hip.y + shortsLen)} Q${f2(hip.x)},${f2(hip.y + shortsLen + 3.5)} ${f2(hip.x - s * (a.thighHalf + 1.2))},${f2(hip.y + shortsLen - 2)} L${f2(hip.x - s * (a.thighHalf + 1.2))},${f2(hip.y - 14)} Z`}
                fill={bottomMat.base}
                stroke={bottomMat.ink}
                strokeWidth={sw}
              />
            </g>
          )}
          {legDetId === 'cinto_coxa' && side === 'left' && (
            <path
              d={`M${f2(hip.x - a.thighHalf - 2)},${f2(hip.y + 34)} Q${f2(hip.x)},${f2(hip.y + 38)} ${f2(hip.x + a.thighHalf + 1)},${f2(hip.y + 34)} L${f2(hip.x + a.thighHalf + 1)},${f2(hip.y + 41)} Q${f2(hip.x)},${f2(hip.y + 45)} ${f2(hip.x - a.thighHalf - 2)},${f2(hip.y + 41)} Z`}
              fill={legDetMat.base}
              stroke={legDetMat.ink}
              strokeWidth={sw * 0.85}
            />
          )}
          {bottomId === 'calca_cargo' && (
            <path
              d={`M${f2(hip.x + s * (a.thighHalf - 1))},${f2(knee.y - 52)} L${f2(hip.x + s * (a.thighHalf + 3))},${f2(knee.y - 50)} L${f2(knee.x + s * (a.kneeHalf + 4))},${f2(knee.y - 28)} Q${f2(knee.x + s * (a.kneeHalf + 1))},${f2(knee.y - 24)} ${f2(knee.x + s * (a.kneeHalf - 3))},${f2(knee.y - 27)} Z`}
              fill={bottomAccentMat.base}
              stroke={bottomMat.ink}
              strokeWidth={sw * 0.8}
            />
          )}
        </g>

        {/* Foot / footwear */}
        <g id={`rig-foot-${tag}`} data-rig-bone={`foot_${tag}`} data-pivot-x={f2(ankle.x)} data-pivot-y={f2(ankle.y)}>
          {shoeId === 'descalco' ? (
            <path d={foot.body} fill={skin.base} stroke={skin.ink} strokeWidth={sw} />
          ) : (
            <g>
              {(shoeId === 'bota_curta' || shoeId === 'bota_alta' || shoeId === 'tenis') && (
                <path
                  d={shaftPath(knee, ankle, a, shoeId === 'bota_alta' ? a.shinLen * 0.55 : shoeId === 'bota_curta' ? 28 : 18, shoeId === 'tenis' ? 2.2 : 1.5)}
                  fill={shoeMat.base}
                  stroke={shoeMat.ink}
                  strokeWidth={sw}
                />
              )}
              <path d={shoe.body} fill={shoeId === 'meia' ? legDetMat.base : shoeMat.base} stroke={shoeMat.ink} strokeWidth={sw} />
              {shoeId === 'tenis' && (
                <g>
                  {/* Crisp high-top midsole, rounded toe cap, and criss-cross lace ticks */}
                  <path d={shoe.sole} fill="#F8FAFC" stroke={shoeMat.ink} strokeWidth={sw * 0.85} />
                  {!a.isBack && (
                    <path
                      d={
                        a.isProfile
                          ? `M${f2(ankle.x + a.profileDir * 5)},${f2(ankle.y - 8)} L${f2(ankle.x + a.profileDir * 10)},${f2(ankle.y - 4)} M${f2(ankle.x + a.profileDir * 6)},${f2(ankle.y - 1)} L${f2(ankle.x + a.profileDir * 12)},${f2(ankle.y + 3)} M${f2(ankle.x + a.profileDir * 8)},${f2(ankle.y + 6)} L${f2(ankle.x + a.profileDir * 14)},${f2(ankle.y + 10)}`
                          : `M${f2(ankle.x - 3.6 + s * 1)},${f2(ankle.y - 9)} L${f2(ankle.x + 3.6 + s * 1)},${f2(ankle.y - 5)} M${f2(ankle.x + 3.6 + s * 1)},${f2(ankle.y - 9)} L${f2(ankle.x - 3.6 + s * 1)},${f2(ankle.y - 5)} M${f2(ankle.x - 4 + s * 1.5)},${f2(ankle.y - 2)} L${f2(ankle.x + 4 + s * 1.5)},${f2(ankle.y + 2)} M${f2(ankle.x + 4 + s * 1.5)},${f2(ankle.y - 2)} L${f2(ankle.x - 4 + s * 1.5)},${f2(ankle.y + 2)} M${f2(ankle.x - 4.4 + s * 2)},${f2(ankle.y + 6)} L${f2(ankle.x + 4.4 + s * 2)},${f2(ankle.y + 10)}`
                      }
                      fill="none"
                      stroke={shoeMat.ink}
                      strokeWidth={Math.max(1.1, sw * 0.68)}
                      opacity={0.85}
                    />
                  )}
                </g>
              )}
              {(shoeId === 'bota_curta' || shoeId === 'bota_alta') && (
                <path d={shoe.sole} fill={shoeMat.deep} stroke={shoeMat.ink} strokeWidth={sw * 0.75} />
              )}
            </g>
          )}
        </g>
      </g>
    );
  };

  const W = a.waistHalfW;
  const H = a.hipHalfW;
  const wy = a.waistY;
  const pelvisPath = [
    `M${f2(cx - W)},${f2(wy - 2)}`,
    `C${f2(cx - W - 1.5)},${f2(wy + 12)} ${f2(cx - H - 0.5)},${f2(wy + 24)} ${f2(cx - H)},${f2(wy + 38)}`,
    `C${f2(cx - H + 0.5)},${f2(wy + 50)} ${f2(cx - H * 0.65)},${f2(a.pelvisBotY - 5)} ${f2(cx - 5)},${f2(a.pelvisBotY - 1)}`,
    `Q${f2(cx)},${f2(a.pelvisBotY + 2)} ${f2(cx + 5)},${f2(a.pelvisBotY - 1)}`,
    `C${f2(cx + H * 0.65)},${f2(a.pelvisBotY - 5)} ${f2(cx + H - 0.5)},${f2(wy + 50)} ${f2(cx + H)},${f2(wy + 38)}`,
    `C${f2(cx + H + 0.5)},${f2(wy + 24)} ${f2(cx + W + 1.5)},${f2(wy + 12)} ${f2(cx + W)},${f2(wy - 2)} Z`,
  ].join(' ');
  const pelvisSideStroke = [
    `M${f2(cx - W)},${f2(wy - 2)} C${f2(cx - W - 1.5)},${f2(wy + 12)} ${f2(cx - H - 0.5)},${f2(wy + 24)} ${f2(cx - H)},${f2(wy + 38)}`,
    `M${f2(cx + W)},${f2(wy - 2)} C${f2(cx + W + 1.5)},${f2(wy + 12)} ${f2(cx + H + 0.5)},${f2(wy + 24)} ${f2(cx + H)},${f2(wy + 38)}`,
    `M${f2(cx - 4.5)},${f2(a.pelvisBotY - 1)} Q${f2(cx)},${f2(a.pelvisBotY + 2.5)} ${f2(cx + 4.5)},${f2(a.pelvisBotY - 1)}`,
  ].join(' ');

  const pTop = a.pelvisTopY;
  const pBot = a.pelvisBotY;

  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {renderHybridTail(ctx)}

      {/* Far arm sits behind the whole body in profile */}
      {a.isProfile && renderArmAssembly(ctx, a, a.profileDir > 0 ? 'left' : 'right')}

      {/* Legs: far leg first in profile */}
      {a.isProfile ? (
        <>
          {renderSingleLeg(a.profileDir > 0 ? 'left' : 'right')}
          {renderSingleLeg(a.profileDir > 0 ? 'right' : 'left')}
        </>
      ) : (
        <>
          {renderSingleLeg('left')}
          {renderSingleLeg('right')}
        </>
      )}

      {/* Pelvis: continuous waist → iliac crest → groin curve (no straight crotch gap) */}
      <g
        id="rig-pelvis"
        data-rig-bone="pelvis"
        data-pivot-x={f2(J.pelvisCenter.x)}
        data-pivot-y={f2(J.pelvisCenter.y)}
        data-export-part="body_skin"
      >
        <path
          d={pelvisPath}
          fill={isSkirt || bottomId === 'nenhum' ? skin.base : bottomMat.base}
          stroke="none"
        />
        {/* Seamless side + groin contour without a diaper-oval cut across the thighs */}
        <path
          d={isLongPants || isShorts || bottomId === 'nenhum' || isSkirt ? pelvisSideStroke : pelvisPath}
          fill="none"
          stroke={isSkirt || bottomId === 'nenhum' ? skin.ink : bottomMat.ink}
          strokeWidth={sw}
        />
        {/* Crisp front pocket & fly seam ticks on pants/shorts (Image 3 style) */}
        {!a.isBack && !isSkirt && bottomId !== 'nenhum' && (
          <path
            d={`M${cx},${wy + 6} L${cx},${wy + 24} M${f2(cx - W + 2)},${wy + 16} Q${f2(cx - W * 0.52)},${wy + 15} ${f2(cx - W * 0.36)},${wy + 6} M${f2(cx + W - 2)},${wy + 16} Q${f2(cx + W * 0.52)},${wy + 15} ${f2(cx + W * 0.36)},${wy + 6}`}
            fill="none"
            stroke={bottomMat.ink}
            strokeWidth={Math.max(1, sw * 0.62)}
            opacity={0.62}
          />
        )}
        {a.isBack && !isSkirt && (
          <path
            d={`M${cx},${wy + 26} C${cx},${wy + 46} ${cx},${pBot - 14} ${cx},${pBot - 2} M${f2(cx - 4)},${pBot - 6} Q${f2(cx - H * 0.5)},${pBot + 2} ${f2(cx - H * 0.86)},${pBot - 12} M${f2(cx + 4)},${pBot - 6} Q${f2(cx + H * 0.5)},${pBot + 2} ${f2(cx + H * 0.86)},${pBot - 12}`}
            fill="none"
            stroke={bottomId === 'nenhum' ? skin.ink : bottomMat.ink}
            strokeWidth={sw * 0.7}
            opacity={0.6}
          />
        )}

        {isSkirt && (
          <g>
            {bottomId === 'saia_pregas' && (
              <g>
                <path
                  d={`M${f2(cx - W - 1)},${pTop + 2} C${f2(cx - H - 6)},${pTop + 30} ${f2(cx - H - 14)},${pBot + 30} ${f2(cx - H - 18)},${pBot + 52} Q${cx},${pBot + 62} ${f2(cx + H + 18)},${pBot + 52} C${f2(cx + H + 14)},${pBot + 30} ${f2(cx + H + 6)},${pTop + 30} ${f2(cx + W + 1)},${pTop + 2} Z`}
                  fill={bottomMat.base}
                  stroke={bottomMat.ink}
                  strokeWidth={sw}
                />
                {[-0.6, -0.2, 0.2, 0.6].map((t) => (
                  <path
                    key={t}
                    d={`M${f2(cx + t * W)},${pTop + 10} Q${f2(cx + t * (W + H) * 0.6)},${pBot} ${f2(cx + t * (H + 15))},${pBot + 52}`}
                    fill="none"
                    stroke={bottomMat.ink}
                    strokeWidth={sw * 0.72}
                    opacity={0.55}
                  />
                ))}
              </g>
            )}
            {bottomId === 'saia_longa' && (
              <path
                d={`M${f2(cx - W - 1)},${pTop + 2} C${f2(cx - H - 8)},${pBot + 40} ${f2(cx - H - 20)},${f2(a.ankleY - 40)} ${f2(cx - H - 24)},${f2(a.ankleY - 10)} Q${cx},${f2(a.ankleY + 4)} ${f2(cx + H + 24)},${f2(a.ankleY - 10)} C${f2(cx + H + 20)},${f2(a.ankleY - 40)} ${f2(cx + H + 8)},${pBot + 40} ${f2(cx + W + 1)},${pTop + 2} Z`}
                fill={bottomMat.base}
                stroke={bottomMat.ink}
                strokeWidth={sw}
              />
            )}
            {bottomId === 'saia_assim' && (
              <path
                d={`M${f2(cx - W - 1)},${pTop + 2} C${f2(cx - H - 8)},${pTop + 30} ${f2(cx - H - 14)},${pBot + 20} ${f2(cx - H - 16)},${pBot + 42} Q${cx + 4},${pBot + 70} ${f2(cx + H + 22)},${pBot + 86} C${f2(cx + H + 14)},${pBot + 40} ${f2(cx + H + 6)},${pTop + 30} ${f2(cx + W + 1)},${pTop + 2} Z`}
                fill={bottomMat.base}
                stroke={bottomMat.ink}
                strokeWidth={sw}
              />
            )}
          </g>
        )}

        {/* Curved waistband following the body */}
        {bottomId !== 'nenhum' && (
          <path
            d={`M${f2(cx - W - 1.5)},${wy - 4} Q${cx},${wy + 1} ${f2(cx + W + 1.5)},${wy - 4} L${f2(cx + W + 2)},${wy + 4} Q${cx},${wy + 9} ${f2(cx - W - 2)},${wy + 4} Z`}
            fill={bottomAccentMat.base}
            stroke={bottomMat.ink}
            strokeWidth={sw * 0.85}
          />
        )}
      </g>
    </g>
  );
}

/* ============================================================
 * Arms (shoulder → elbow → wrist → hand), rig-nested
 * ============================================================ */

function renderArmAssembly(ctx: FullBodyRenderCtx, a: AvatarAnatomy, side: 'left' | 'right') {
  const { c, skin, sw } = ctx;
  const { gloveMat, outerMat, outfitMat } = resolveMaterials(c);
  const tag = side === 'left' ? 'l' : 'r';
  const shoulder = side === 'left' ? a.JOINTS.leftShoulder : a.JOINTS.rightShoulder;
  const spec = side === 'left' ? a.armSpecs.left : a.armSpecs.right;
  const handScale = Math.max(0.78, Math.min(1.26, c.handSize ?? 1));
  // Thumb faces the body (inner side) in every view
  const thumbSide = side === 'left' ? 1 : -1;

  const outerId = c.outerwear || 'nenhum';
  const outfitId = c.outfit || 'nenhum';
  const hasOuter = outerId !== 'nenhum';
  const longOuter = outerId === 'sobretudo' || outerId === 'jaqueta_jeans' || outerId === 'moletom_aberto';
  const isLongSleeve = !SLEEVELESS_OUTFITS.has(outfitId) && LONG_SLEEVE_OUTFITS.has(outfitId);
  const isShortSleeve = !SLEEVELESS_OUTFITS.has(outfitId) && !isLongSleeve;
  const hasGlove = Boolean(c.gloves && c.gloves !== 'nenhum' && c.gloves !== 'nenhuma');

  const upperMat = hasOuter ? outerMat : isLongSleeve ? outfitMat : null;
  const foreMat = longOuter ? outerMat : !hasOuter && isLongSleeve ? outfitMat : null;
  const handFill = hasGlove ? gloveMat.base : skin.base;
  const handInk = hasGlove ? gloveMat.ink : skin.ink;
  const upperFill = upperMat ? upperMat.base : skin.base;
  const upperInk = upperMat ? upperMat.ink : skin.ink;
  const foreFill = foreMat ? foreMat.base : skin.base;
  const foreInk = foreMat ? foreMat.ink : skin.ink;
  const seamlessWrist = !hasGlove && !foreMat;

  return (
    <g
      key={side}
      id={`rig-arm-upper-${tag}`}
      data-rig-bone={`arm_upper_${tag}`}
      data-pivot-x={f2(shoulder.x)}
      data-pivot-y={f2(shoulder.y)}
      data-export-part="body_skin"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={`translate(${f2(shoulder.x)},${f2(shoulder.y)}) rotate(${spec.upperAngle})`}
    >
      {/* Upper arm fill + subtle inner cel-shadow + seamless open stroke (zero deltoid cut-line) */}
      <path d={upperArmPath(a)} fill={upperFill} stroke="none" />
      {ctx.shadowScale > 0.08 && (
        <path
          d={
            side === 'left'
              ? `M${f2(a.deltoidR * 0.55)},6 C${f2(a.upperArmHalf + 0.3)},${f2(a.upperArmLen * 0.45)} ${f2(a.elbowHalf)},${f2(a.upperArmLen * 0.85)} ${f2(a.elbowHalf)},${f2(a.upperArmLen)} L${f2(a.elbowHalf - 3.2)},${f2(a.upperArmLen)} C${f2(a.upperArmHalf - 3.2)},${f2(a.upperArmLen * 0.45)} ${f2(a.deltoidR * 0.2)},10 ${f2(a.deltoidR * 0.55)},6 Z`
              : `M${f2(-a.deltoidR * 0.55)},6 C${f2(-a.upperArmHalf - 0.3)},${f2(a.upperArmLen * 0.45)} ${f2(-a.elbowHalf)},${f2(a.upperArmLen * 0.85)} ${f2(-a.elbowHalf)},${f2(a.upperArmLen)} L${f2(-a.elbowHalf + 3.2)},${f2(a.upperArmLen)} C${f2(-a.upperArmHalf + 3.2)},${f2(a.upperArmLen * 0.45)} ${f2(-a.deltoidR * 0.2)},10 ${f2(-a.deltoidR * 0.55)},6 Z`
          }
          fill={upperMat ? upperMat.shade : skin.midShade}
          opacity={Math.min(0.45, 0.28 * ctx.shadowScale)}
        />
      )}
      <path d={upperArmStrokePath(a, side)} fill="none" stroke={upperInk} strokeWidth={sw} />

      {!upperMat && isShortSleeve && (
        <g>
          {/* Cast shadow under short sleeve cuff on bare upper arm */}
          {ctx.shadowScale > 0.08 && (
            <path
              d={`M${f2(-a.upperArmHalf - 0.5)},${f2(a.upperArmLen * 0.52)} Q0,${f2(a.upperArmLen * 0.52 + 5)} ${f2(a.upperArmHalf + 0.5)},${f2(a.upperArmLen * 0.52)} L${f2(a.upperArmHalf)},${f2(a.upperArmLen * 0.52 + 7)} Q0,${f2(a.upperArmLen * 0.52 + 11)} ${f2(-a.upperArmHalf)},${f2(a.upperArmLen * 0.52 + 7)} Z`}
              fill={skin.midShade}
              opacity={Math.min(0.42, 0.3 * ctx.shadowScale)}
              stroke="none"
            />
          )}
          <path d={shortSleevePath(a)} fill={outfitMat.base} stroke="none" />
          <path d={shortSleeveStrokePath(a, side)} fill="none" stroke={outfitMat.ink} strokeWidth={sw} />
        </g>
      )}

      <g
        id={`rig-arm-lower-${tag}`}
        data-rig-bone={`arm_lower_${tag}`}
        data-pivot-x="0"
        data-pivot-y={f2(a.upperArmLen)}
        transform={`translate(0,${f2(a.upperArmLen)}) rotate(${spec.lowerAngle})`}
      >
        {/* Forearm fill + subtle inner cel-shadow + seamless open stroke (zero elbow cut-line) */}
        <path d={forearmPath(a)} fill={foreFill} stroke="none" />
        {ctx.shadowScale > 0.08 && (
          <path
            d={
              side === 'left'
                ? `M${f2(a.elbowHalf - 0.3)},0 C${f2(a.forearmHalf + 0.4)},${f2(a.forearmLen * 0.25)} ${f2(a.wristHalf + 0.5)},${f2(a.forearmLen * 0.7)} ${f2(a.wristHalf)},${f2(a.forearmLen)} L${f2(a.wristHalf - 2.6)},${f2(a.forearmLen)} C${f2(a.forearmHalf - 2.6)},${f2(a.forearmLen * 0.25)} ${f2(a.elbowHalf - 3.2)},2 ${f2(a.elbowHalf - 0.3)},0 Z`
                : `M${f2(-a.elbowHalf + 0.3)},0 C${f2(-a.forearmHalf - 0.4)},${f2(a.forearmLen * 0.25)} ${f2(-a.wristHalf - 0.5)},${f2(a.forearmLen * 0.7)} ${f2(-a.wristHalf)},${f2(a.forearmLen)} L${f2(-a.wristHalf + 2.6)},${f2(a.forearmLen)} C${f2(-a.forearmHalf + 2.6)},${f2(a.forearmLen * 0.25)} ${f2(-a.elbowHalf + 3.2)},2 ${f2(-a.elbowHalf + 0.3)},0 Z`
            }
            fill={foreMat ? foreMat.shade : skin.midShade}
            opacity={Math.min(0.45, 0.28 * ctx.shadowScale)}
          />
        )}
        <path d={forearmStrokePath(a)} fill="none" stroke={foreInk} strokeWidth={sw} />
        {/* Clean cuff line when forearm is sleeved */}
        {foreMat && (
          <path d={`M${f2(-a.wristHalf - 0.4)},${f2(a.forearmLen)} Q0,${f2(a.forearmLen + 2.5)} ${f2(a.wristHalf + 0.4)},${f2(a.forearmLen)}`} fill="none" stroke={foreInk} strokeWidth={sw} />
        )}

        <g
          id={`rig-hand-${tag}`}
          data-rig-bone={`hand_${tag}`}
          data-pivot-x="0"
          data-pivot-y={f2(a.forearmLen)}
          transform={`translate(0,${f2(a.forearmLen - 1)}) rotate(${spec.handAngle}) scale(${f2(handScale * thumbSide)},${f2(handScale)})`}
        >
          <path d={HAND_STYLIZED} fill={handFill} stroke="none" />
          <path
            d={seamlessWrist ? HAND_STYLIZED_STROKE : HAND_STYLIZED}
            fill="none"
            stroke={handInk}
            strokeWidth={sw / handScale}
          />
        </g>
      </g>
    </g>
  );
}

/* ============================================================
 * Front arms + outerwear (drawn above the torso)
 * ============================================================ */

function buildOuterwearPath(a: AvatarAnatomy, long: boolean): string {
  const cx = a.cx;
  const n = a.neckHalfW;
  const sH = a.shoulderHalfW + 2;
  const ch = a.chestHalfW + 5;
  const W = a.waistHalfW + 6;
  const H = a.hipHalfW;
  const hemY = long ? a.kneeY - 8 : a.hipJointY;
  const hemHalf = long ? H + 22 : H + 5;
  const left: CubicSeg[] = [
    { p0: [cx - n - 4, a.neckBaseY - 2], c1: [cx - n - 14, a.neckBaseY + 4], c2: [cx - sH + 12, a.shoulderY - 9], p1: [cx - sH + 2, a.shoulderY - 5] },
    { p0: [cx - sH + 2, a.shoulderY - 5], c1: [cx - sH - 3, a.shoulderY + 5], c2: [cx - ch - 1, a.chestY - 10], p1: [cx - ch, a.chestY + 4] },
    { p0: [cx - ch, a.chestY + 4], c1: [cx - ch, a.chestY + 26], c2: [cx - W - 1, a.waistY - 14], p1: [cx - W, a.waistY] },
    { p0: [cx - W, a.waistY], c1: [cx - W - 2, a.waistY + (hemY - a.waistY) * 0.4], c2: [cx - hemHalf + 2, hemY - (hemY - a.waistY) * 0.25], p1: [cx - hemHalf, hemY] },
  ];
  const right = reverseSegs(mirrorSegs(left, cx));
  const hemEnd = right[0].p0;
  return `${segsToPath(left)} Q${cx},${f2(hemY + 6)} ${f2(hemEnd[0])},${f2(hemEnd[1])} ${segsToPath(right, false)} Q${cx},${f2(a.neckBaseY + 28)} ${f2(left[0].p0[0])},${f2(left[0].p0[1])} Z`;
}

export function renderFullBodyFrontArmsAndOuterwear(ctx: FullBodyRenderCtx) {
  const { c, sw, shadowScale } = ctx;
  const a = computeAvatarAnatomy(c, ctx.angle);
  const cx = a.cx;
  const { outerMat } = resolveMaterials(c);
  const outerId = c.outerwear || 'nenhum';
  const longCoat = outerId === 'sobretudo' || outerId === 'capa_longa';

  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {outerId !== 'nenhum' && (
        <g data-export-part="body_skin" opacity={a.isBack ? 0.98 : 1}>
          <path
            d={buildOuterwearPath(a, longCoat)}
            fill={outerMat.base}
            stroke={outerMat.ink}
            strokeWidth={sw}
            opacity={outerId === 'capa_curta' || outerId === 'capa_longa' ? 0.92 : 1}
          />
          {!a.isBack && (outerId === 'jaqueta_jeans' || outerId === 'sobretudo' || outerId === 'moletom_aberto' || outerId === 'colete') && (
            <path
              d={`M${cx},${f2(a.neckBaseY + 28)} L${cx},${f2(longCoat ? a.kneeY - 12 : a.hipJointY - 4)}`}
              fill="none"
              stroke={outerMat.ink}
              strokeWidth={sw * 0.9}
              opacity={0.75}
            />
          )}
          <path
            d={`M${f2(cx - a.waistHalfW - 3)},${f2(a.waistY - 6)} Q${cx},${f2(a.waistY - 6 + 5 * shadowScale)} ${f2(cx + a.waistHalfW + 3)},${f2(a.waistY - 6)}`}
            fill="none"
            stroke={outerMat.shade}
            strokeWidth={sw * 0.85}
            opacity={0.5}
          />
        </g>
      )}

      {a.isProfile
        ? renderArmAssembly(ctx, a, a.profileDir > 0 ? 'right' : 'left')
        : (
          <>
            {renderArmAssembly(ctx, a, 'left')}
            {renderArmAssembly(ctx, a, 'right')}
          </>
        )}
    </g>
  );
}

/** Backward-compatible combined renderer (lower body + front arms/outerwear). */
export function renderFullBodyLowerAndArms(ctx: FullBodyRenderCtx) {
  return (
    <g>
      {renderFullBodyLower(ctx)}
      {renderFullBodyFrontArmsAndOuterwear(ctx)}
    </g>
  );
}
