import { useId } from 'react';
import type { CharacterAvatarConfig } from '../../types/vault';
import { normalizeAvatarConfig } from '../../utils/avatarCatalog';
import {
  clamp,
  deriveHairRamp,
  deriveIrisRamp,
  deriveMaterialRamp,
  deriveSkinRamp,
  getLightVector,
  mixHex,
  shiftColor,
} from '../../utils/avatarColors';
import {
  renderAnimalEars,
  renderBangsShadow,
  renderHairAhoge,
  renderHairBack,
  renderHairFront,
  renderHairSide,
  type HairRenderCtx,
} from './avatarHair';
import {
  renderBackAccessory,
  renderBodyAndOutfit,
  renderHandProp,
  type OutfitRenderCtx,
} from './avatarOutfit';
import {
  renderBackdrop,
  renderEarrings,
  renderEffect,
  renderFrameAndText,
  renderGlasses,
  renderHeadgear,
  type AccRenderCtx,
} from './avatarAccessories';
import { renderFullBodyLower } from './avatarFullBody';

interface AvatarSvgProps {
  config: CharacterAvatarConfig;
  name?: string;
  transparent?: boolean;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
}

/**
 * Rigid anatomical anchor system in unified compatible SVG space (0 0 400 400 bust / 0 0 400 700 full-body).
 * Guarantees zero misalignment across back/front hair, eyes, eyebrows, nose, mouth, outfits, footwear, and accessories.
 */
const AVATAR_ANCHORS = {
  cx: 200,
  crownY: 94,
  browY: 162,
  eyeY: 180,
  eyeHalfSpan: 30,
  earLx: 136,
  earRx: 264,
  noseY: 211,
  mouthY: 232,
  chinY: 256,
  neckTopY: 248,
  neckBottomY: 288,
  shoulderY: 304,
  headPivotY: 196,
  bodyPivotY: 320,
  bustViewBox: '0 0 400 400',
  fullBodyViewBox: '0 0 400 700',
  cartoonStrokeWidth: 2.2,
} as const;

/** Build anatomical face silhouette matching AVATAR_ANCHORS (temples x=136..264, crown y=94, chin y=256+fl) */
function buildFacePath(shape: string, jawDelta: number, lengthDelta: number): string {
  const jw = clamp(jawDelta, -12, 12);
  const fl = clamp(lengthDelta, -10, 12);

  // Parameters: templeW, cheekW, cheekY, jawW, jawY, chinW, chinY
  let templeW = 64;
  let cheekW = 64;
  let cheekY = 195;
  let jawW = 49 + jw;
  let jawY = 228 + fl * 0.45;
  let chinW = 19 + jw * 0.45;
  let chinY = AVATAR_ANCHORS.chinY + fl;

  switch (shape) {
    case 'suave':
      cheekW = 63;
      cheekY = 196;
      jawW = 47 + jw;
      jawY = 228 + fl * 0.45;
      chinW = 17 + jw * 0.4;
      chinY = 256 + fl;
      break;
    case 'anime':
      templeW = 63;
      cheekW = 61;
      cheekY = 196;
      jawW = 41 + jw;
      jawY = 228 + fl * 0.45;
      chinW = 10 + jw * 0.3;
      chinY = 257 + fl;
      break;
    case 'diamante':
      templeW = 60;
      cheekW = 67;
      cheekY = 194;
      jawW = 43 + jw;
      jawY = 228 + fl * 0.45;
      chinW = 13 + jw * 0.35;
      chinY = 258 + fl;
      break;
    case 'angular':
      templeW = 64;
      cheekW = 64;
      cheekY = 192;
      jawW = 54 + jw;
      jawY = 232 + fl * 0.45;
      chinW = 21 + jw * 0.45;
      chinY = 259 + fl;
      break;
    case 'quadrado':
      templeW = 64;
      cheekW = 63;
      cheekY = 194;
      jawW = 54 + jw;
      jawY = 234 + fl * 0.45;
      chinW = 24 + jw * 0.48;
      chinY = 257 + fl;
      break;
    case 'coracao':
      templeW = 66;
      cheekW = 65;
      cheekY = 192;
      jawW = 42 + jw;
      jawY = 226 + fl * 0.45;
      chinW = 12 + jw * 0.3;
      chinY = 256 + fl;
      break;
    case 'redondo':
      templeW = 66;
      cheekW = 69;
      cheekY = 199;
      jawW = 55 + jw;
      jawY = 231 + fl * 0.4;
      chinW = 24 + jw * 0.45;
      chinY = 251 + fl;
      break;
    case 'alongado':
      templeW = 60;
      cheekW = 60;
      cheekY = 196;
      jawW = 47 + jw;
      jawY = 235 + fl * 0.5;
      chinW = 18 + jw * 0.4;
      chinY = 264 + fl;
      break;
    case 'chibi':
      templeW = 67;
      cheekW = 70;
      cheekY = 204;
      jawW = 54 + jw;
      jawY = 232 + fl * 0.35;
      chinW = 21 + jw * 0.4;
      chinY = 248 + fl;
      break;
    case 'oval':
    default:
      break;
  }

  const lxT = 200 - templeW;
  const rxT = 200 + templeW;
  const lxC = 200 - cheekW;
  const rxC = 200 + cheekW;
  const lxJ = 200 - jawW;
  const rxJ = 200 + jawW;
  const lxCh = 200 - chinW;
  const rxCh = 200 + chinW;

  return [
    `M ${lxT},160`,
    `C ${lxT},112 ${200 - templeW * 0.56},94 200,94`,
    `C ${200 + templeW * 0.56},94 ${rxT},112 ${rxT},160`,
    `C ${rxT},175 ${rxC},${cheekY - 8} ${rxC},${cheekY}`,
    `C ${rxC},${cheekY + 14} ${rxJ + 4},${jawY - 9} ${rxJ},${jawY}`,
    `C ${rxJ - 5},${jawY + 13} ${rxCh + 11},${chinY - 2} ${rxCh},${chinY - 1}`,
    `C ${200 + chinW * 0.45},${chinY + 1.5} ${200 - chinW * 0.45},${chinY + 1.5} ${lxCh},${chinY - 1}`,
    `C ${lxCh - 11},${chinY - 2} ${lxJ + 5},${jawY + 13} ${lxJ},${jawY}`,
    `C ${lxJ - 4},${jawY - 9} ${lxC},${cheekY + 14} ${lxC},${cheekY}`,
    `C ${lxC},${cheekY - 8} ${lxT},175 ${lxT},160 Z`,
  ].join(' ');
}

/** Eye geometry specs for semi-realistic almond apertures & lashes */
function getEyeSpec(style: string, side: 'left' | 'right') {
  if (style === 'piscando' && side === 'right') {
    return { mode: 'wink' as const };
  }
  if (style === 'fechado') return { mode: 'closed' as const };
  if (style === 'alegre') return { mode: 'happy' as const };
  if (style === 'arco') return { mode: 'arch' as const };
  if (style === 'redondo') return { mode: 'button' as const };

  // w = half-width (~16.5), topH = upper height above center, botH = lower depth below center
  let w = 16.5;
  let topH = 9.2;
  let botH = 6.2;
  let innerY = 1.6;
  let outerY = -1.2;
  let lashThick = 2.9;
  let wingLen = 4.2;
  let wingLift = 2.0;
  let irisR = 8.0;
  let irisY = 0.2;
  let lidDrop = 0; // extra upper lid shadow
  let creaseGap = 4.6;
  let lowerLash = 0.55;
  let extraLashes = false;
  let darkSclera = false;

  switch (style) {
    case 'brilhante':
      w = 17.2;
      topH = 11.4;
      botH = 7.8;
      outerY = -0.8;
      lashThick = 3.2;
      irisR = 8.8;
      irisY = 0.4;
      creaseGap = 4.8;
      extraLashes = true;
      break;
    case 'suave':
      w = 16.4;
      topH = 9.6;
      botH = 6.8;
      innerY = 1.2;
      outerY = 0.2;
      lashThick = 2.4;
      wingLen = 3.2;
      wingLift = 1.0;
      irisR = 7.8;
      creaseGap = 5.0;
      break;
    case 'intenso':
      w = 17.0;
      topH = 7.5;
      botH = 5.4;
      innerY = 2.0;
      outerY = -2.0;
      lashThick = 3.1;
      wingLen = 3.8;
      irisR = 7.5;
      irisY = -0.2;
      lidDrop = 1.4;
      creaseGap = 3.8;
      lowerLash = 0.7;
      break;
    case 'encapuzado':
      w = 16.8;
      topH = 6.2;
      botH = 5.6;
      innerY = 1.2;
      outerY = -0.6;
      lashThick = 2.6;
      wingLen = 2.6;
      irisR = 6.8;
      irisY = -0.5;
      lidDrop = 2.2;
      creaseGap = 2.8;
      lowerLash = 0.65;
      break;
    case 'felino':
      w = 17.8;
      topH = 8.4;
      botH = 5.6;
      innerY = 2.8;
      outerY = -3.6;
      lashThick = 3.6;
      wingLen = 6.8;
      wingLift = 4.2;
      irisR = 7.3;
      creaseGap = 4.4;
      extraLashes = true;
      break;
    case 'determinado':
      w = 16.8;
      topH = 7.6;
      botH = 5.8;
      innerY = 2.2;
      outerY = -1.6;
      lashThick = 3.0;
      wingLen = 3.5;
      irisR = 7.1;
      lidDrop = 1.2;
      creaseGap = 4.0;
      lowerLash = 0.68;
      break;
    case 'duro':
      w = 17.4;
      topH = 6.6;
      botH = 5.0;
      innerY = 2.6;
      outerY = -2.6;
      lashThick = 3.2;
      wingLen = 5.0;
      wingLift = 2.8;
      irisR = 6.6;
      lidDrop = 1.6;
      creaseGap = 3.6;
      lowerLash = 0.72;
      break;
    case 'sereno':
      w = 16.6;
      topH = 6.8;
      botH = 5.6;
      innerY = 1.0;
      outerY = 0.0;
      lashThick = 2.7;
      wingLen = 4.4;
      wingLift = 1.4;
      irisR = 7.2;
      irisY = 0.4;
      lidDrop = 1.8;
      creaseGap = 4.8;
      break;
    case 'sonolento':
      w = 16.4;
      topH = 5.2;
      botH = 5.8;
      innerY = 0.8;
      outerY = 1.2;
      lashThick = 2.5;
      wingLen = 2.8;
      wingLift = 0.2;
      irisR = 7.1;
      irisY = 0.2;
      lidDrop = 2.6;
      creaseGap = 5.2;
      break;
    case 'melancolico':
      w = 16.4;
      topH = 8.4;
      botH = 6.8;
      innerY = -0.4;
      outerY = 2.4;
      lashThick = 2.5;
      wingLen = 2.6;
      wingLift = -0.4;
      irisR = 7.7;
      irisY = 0.5;
      creaseGap = 5.0;
      break;
    case 'meigo':
      w = 16.2;
      topH = 10.6;
      botH = 7.4;
      innerY = 0.6;
      outerY = 1.0;
      lashThick = 3.0;
      wingLen = 3.4;
      wingLift = 0.8;
      irisR = 8.5;
      irisY = 0.4;
      extraLashes = true;
      break;
    case 'cilios':
      w = 17.0;
      topH = 9.8;
      botH = 6.6;
      innerY = 1.6;
      outerY = -2.0;
      lashThick = 4.0;
      wingLen = 7.5;
      wingLift = 4.0;
      irisR = 8.0;
      extraLashes = true;
      lowerLash = 0.72;
      break;
    case 'grande_gacha':
      w = 17.6;
      topH = 13.0;
      botH = 8.8;
      innerY = 1.2;
      outerY = -0.6;
      lashThick = 3.7;
      wingLen = 4.5;
      irisR = 9.8;
      irisY = 0.4;
      extraLashes = true;
      creaseGap = 5.2;
      break;
    case 'estreito':
      w = 17.6;
      topH = 5.0;
      botH = 4.0;
      innerY = 1.8;
      outerY = -2.2;
      lashThick = 2.9;
      wingLen = 5.2;
      wingLift = 2.4;
      irisR = 6.1;
      lidDrop = 1.8;
      creaseGap = 4.2;
      break;
    case 'surpreso':
      w = 16.4;
      topH = 12.2;
      botH = 8.6;
      innerY = 0.8;
      outerY = -0.4;
      lashThick = 2.7;
      wingLen = 3.0;
      irisR = 7.2;
      irisY = 0.2;
      creaseGap = 5.6;
      break;
    case 'vazio':
      w = 17.0;
      topH = 8.8;
      botH = 6.2;
      innerY = 1.6;
      outerY = -1.8;
      lashThick = 3.1;
      wingLen = 5.0;
      irisR = 7.0;
      darkSclera = true;
      break;
    case 'realista':
    case 'piscando':
    default:
      break;
  }

  return {
    mode: 'open' as const,
    w,
    topH,
    botH,
    innerY,
    outerY,
    lashThick,
    wingLen,
    wingLift,
    irisR,
    irisY,
    lidDrop,
    creaseGap,
    lowerLash,
    extraLashes,
    darkSclera,
  };
}

/**
 * Stylized cartoon / cel-shaded avatar renderer with uniform line-art (2.2px baseline)
 * and rigid AVATAR_ANCHORS alignment across portrait (0 0 400 400) and full-body (0 0 400 700).
 */
export function AvatarSvg({
  config: rawConfig,
  name,
  transparent = false,
  className,
  svgRef,
}: AvatarSvgProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const c = normalizeAvatarConfig(rawConfig);

  const renderStyle = c.renderStyle || 'semi_realista';
  const isHq = renderStyle === 'hq';
  const isSuave = renderStyle === 'suave';
  const isIlustrado = renderStyle === 'ilustrado';

  // Crisp uniform cartoon line-art (default 2.2px when outlineWidth is default ~1.6-2.2)
  const rawOutline = c.outlineWidth ?? AVATAR_ANCHORS.cartoonStrokeWidth;
  const normalizedBaseSw =
    Math.abs(rawOutline - 1.6) < 0.05 ? AVATAR_ANCHORS.cartoonStrokeWidth : rawOutline;
  const sw = isHq
    ? Math.max(2.2, normalizedBaseSw * 1.16)
    : isSuave
      ? Math.max(1.3, normalizedBaseSw * 0.68)
      : isIlustrado
        ? Math.max(2.0, normalizedBaseSw * 1.05)
        : Math.max(1.6, normalizedBaseSw);

  const skin = deriveSkinRamp(c.skinColor, c.skinShadeColor, c.outlineColor);
  const hair = deriveHairRamp(
    c.hairColor,
    c.hairUseGradient ? c.hairTipColor : c.hairColor,
    c.outlineColor
  );
  const outfit = deriveMaterialRamp(c.outfitColor, c.outlineColor);
  const accent = deriveMaterialRamp(c.outfitAccent, c.outlineColor);
  const collar = deriveMaterialRamp(c.collarColor, c.outlineColor);
  const beard = deriveHairRamp(c.facialHairColor || c.hairColor, undefined, c.outlineColor);

  const leftIris = deriveIrisRamp(c.eyeColorLeft);
  const rightIris = deriveIrisRamp(c.heterochromia ? c.eyeColorRight : c.eyeColorLeft);

  const light = getLightVector(c.lightDir || 'esquerda');
  const rimEnabled = c.rimLight !== false;
  const rimColor = c.rimLightColor || '#7dd3fc';
  const rimOpacity = rimEnabled ? clamp(c.rimLightIntensity ?? 0.55, 0, 1) : 0;

  const jawW = clamp(c.jawWidth ?? 0, -12, 12);
  const faceL = clamp(c.faceLength ?? 0, -10, 12);
  const facePath = buildFacePath(c.faceShape, jawW, faceL);

  // Camera framing
  const zoom = clamp(c.zoom ?? 1, 0.85, 1.45);
  const camY = clamp(c.offsetY ?? 0, -36, 36);
  const flipX = Boolean(c.flipX);

  // Pose dynamics (all 10 poses)
  const poseMeta = (() => {
    switch (c.pose) {
      case 'inclinado_esq':
        return { body: `rotate(-5 ${AVATAR_ANCHORS.cx} ${AVATAR_ANCHORS.bodyPivotY})`, headTilt: -6, headY: 0, headX: -2 };
      case 'inclinado_dir':
        return { body: `rotate(5 ${AVATAR_ANCHORS.cx} ${AVATAR_ANCHORS.bodyPivotY})`, headTilt: 6, headY: 0, headX: 2 };
      case 'heroico':
        return { body: 'translate(0 -6) scale(1.03)', headTilt: -2, headY: -4, headX: 0 };
      case 'timido':
        return { body: 'translate(0 7) rotate(-2.5 200 290)', headTilt: -5, headY: 5, headX: -2 };
      case 'pensativo':
        return { body: 'translate(3 4) rotate(3 200 280)', headTilt: 5, headY: 2, headX: 2 };
      case 'aceno':
        return { body: 'translate(-3 -2) rotate(-2 200 300)', headTilt: 3, headY: -1, headX: -1 };
      case 'mistico':
        return { body: 'translate(0 -9)', headTilt: -2, headY: -3, headX: 0 };
      case 'altivo':
        return { body: 'translate(0 -4) rotate(1.5 200 310)', headTilt: -4, headY: -5, headX: 1 };
      case 'espreita':
        return { body: 'translate(0 9) scale(1.04)', headTilt: 3, headY: 8, headX: 0 };
      case 'neutro':
      default:
        return { body: '', headTilt: 0, headY: 0, headX: 0 };
    }
  })();

  // Rigid anatomical facial landmarks derived from AVATAR_ANCHORS
  const eyeY = AVATAR_ANCHORS.eyeY + (c.eyeOffsetY ?? 0);
  const eyeLx = AVATAR_ANCHORS.cx - AVATAR_ANCHORS.eyeHalfSpan - (c.eyeSpacing ?? 0) * 0.6;
  const eyeRx = AVATAR_ANCHORS.cx + AVATAR_ANCHORS.eyeHalfSpan + (c.eyeSpacing ?? 0) * 0.6;
  const eyeScale = clamp(c.eyeScale ?? 1, 0.72, 1.32);
  const eyeTilt = clamp(c.eyeTilt ?? 0, -14, 14);

  const gazeShift = (() => {
    switch (c.eyeGaze) {
      case 'esquerda':
        return { x: -3.2, y: 0 };
      case 'direita':
        return { x: 3.2, y: 0 };
      case 'cima':
        return { x: 0, y: -2.2 };
      case 'baixo':
        return { x: 0, y: 2.2 };
      case 'centro':
      default:
        return { x: 0, y: 0 };
    }
  })();

  const browY = AVATAR_ANCHORS.browY + (c.eyebrowOffsetY ?? 0);
  const browTilt = clamp(c.eyebrowTilt ?? 0, -12, 12);
  const noseY = AVATAR_ANCHORS.noseY + (c.noseOffsetY ?? 0);
  const noseScale = clamp(c.noseScale ?? 1, 0.72, 1.32);
  const mouthY = AVATAR_ANCHORS.mouthY + (c.mouthOffsetY ?? 0) + faceL * 0.25;
  const mouthScale = clamp(c.mouthScale ?? 1, 0.72, 1.35);

  const lipIntensity = clamp(c.lipIntensity ?? 0.5, 0, 1);
  const lipMid = mixHex(skin.naturalLip, c.mouthColor || '#a65352', lipIntensity);
  const lipUpper = shiftColor(lipMid, -4, 6, -12);
  const lipLower = shiftColor(lipMid, 4, -2, 6);
  const lipGloss = mixHex(lipLower, '#ffffff', 0.58);
  const lipLine = mixHex(skin.ink, shiftColor(lipMid, -6, 8, -28), 0.6);

  const chinBottomY =
    (c.faceShape === 'alongado'
      ? 264
      : c.faceShape === 'angular'
        ? 259
        : c.faceShape === 'redondo'
          ? 251
          : c.faceShape === 'chibi'
            ? 248
            : 256) + faceL;

  const isCircleFrame = c.frame === 'circular' || c.frame === 'moldura_rpg';

  // Submodule contexts
  const hairCtx: HairRenderCtx = {
    c,
    uid,
    hair,
    skin,
    sw,
    rimSide: light.rimSide,
    rimColor,
    rimOpacity,
    isHq,
  };

  const outfitCtx: OutfitRenderCtx = {
    c,
    uid,
    skin,
    outfit,
    accent,
    collar,
    sw,
    rimSide: light.rimSide,
    rimColor,
    rimOpacity,
    isHq,
  };

  const accCtx: AccRenderCtx = {
    c,
    uid,
    sw,
    name,
  };

  // --- Side Ears (attached at x=136/264, lobes around 128/272, y=210 to match renderEarrings) ---
  const renderSideEars = () => {
    const e = c.ears;
    if (e === 'oculto' || e === 'gato' || e === 'lobo' || e === 'raposa' || e === 'coelho') {
      return null;
    }

    const renderHalf = (mirror: boolean) => (
      <g transform={mirror ? 'translate(400,0) scale(-1,1)' : undefined}>
        {e === 'humano' && (
          <g>
            <path
              d="M138,176 C126,170 118,180 120,196 C122,208 126,216 134,215 C137,214 139,209 140,204 Z"
              fill={skin.base}
              stroke={skin.ink}
              strokeWidth={sw * 0.9}
              strokeLinejoin="round"
            />
            <path
              d="M135,182 C128,179 124,186 125,196 C126,204 130,209 135,207 Z"
              fill={skin.innerEar}
              opacity="0.72"
            />
            <path
              d="M135,186 C130,185 127,190 129,197 C130,201 133,202 135,200"
              fill="none"
              stroke={skin.deepAO}
              strokeWidth={Math.max(0.9, sw * 0.55)}
              strokeLinecap="round"
              opacity="0.65"
            />
            <path
              d="M136,196 C134,196 133,198 134,200"
              fill="none"
              stroke={skin.highlight}
              strokeWidth="1.2"
              opacity="0.6"
            />
          </g>
        )}
        {e === 'elfo' && (
          <g>
            <path
              d="M138,177 C124,173 106,162 96,154 C103,172 111,191 120,206 C125,213 132,216 138,210 Z"
              fill={skin.base}
              stroke={skin.ink}
              strokeWidth={sw * 0.9}
              strokeLinejoin="round"
            />
            <path
              d="M135,183 C122,179 110,170 103,162 C110,176 116,192 124,202 C128,206 133,207 136,203 Z"
              fill={skin.innerEar}
              opacity="0.68"
            />
            <path
              d="M135,188 C124,183 115,176 108,169"
              fill="none"
              stroke={skin.deepAO}
              strokeWidth={Math.max(0.85, sw * 0.48)}
              strokeLinecap="round"
              opacity="0.58"
            />
            <path
              d="M100,157 C110,164 123,172 134,177"
              fill="none"
              stroke={skin.highlight}
              strokeWidth="1.2"
              opacity="0.55"
            />
          </g>
        )}
        {e === 'elfo_longo' && (
          <g>
            <path
              d="M138,177 C118,171 92,154 76,142 C88,167 104,191 118,208 C124,214 132,216 138,210 Z"
              fill={skin.base}
              stroke={skin.ink}
              strokeWidth={sw * 0.9}
              strokeLinejoin="round"
            />
            <path
              d="M135,183 C118,178 98,163 85,151 C96,172 110,192 122,203 C127,207 133,208 136,204 Z"
              fill={skin.innerEar}
              opacity="0.65"
            />
            <path
              d="M134,188 C118,182 102,169 91,158"
              fill="none"
              stroke={skin.deepAO}
              strokeWidth={Math.max(0.85, sw * 0.48)}
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M82,146 C98,157 118,169 135,176"
              fill="none"
              stroke={skin.highlight}
              strokeWidth="1.3"
              opacity="0.55"
            />
          </g>
        )}
        {e === 'caido' && (
          <g>
            <path
              d="M138,178 C116,178 94,186 78,198 C94,207 112,212 126,214 C132,215 137,213 139,207 Z"
              fill={skin.base}
              stroke={skin.ink}
              strokeWidth={sw * 0.9}
              strokeLinejoin="round"
            />
            <path
              d="M134,185 C116,186 98,192 86,199 C100,205 114,208 128,208 Z"
              fill={skin.innerEar}
              opacity="0.68"
            />
            <path
              d="M133,191 C116,192 102,196 92,200"
              fill="none"
              stroke={skin.deepAO}
              strokeWidth={Math.max(0.85, sw * 0.46)}
              opacity="0.55"
            />
          </g>
        )}
        {e === 'morcego' && (
          <g>
            <path
              d="M138,174 C122,162 104,148 94,136 C96,158 100,174 106,186 L99,192 C106,204 118,214 134,215 L140,206 Z"
              fill={skin.midShade}
              stroke={skin.ink}
              strokeWidth={sw * 0.9}
              strokeLinejoin="round"
            />
            <path
              d="M134,180 C120,169 108,158 101,148 C104,170 112,194 128,206 Z"
              fill={skin.innerEar}
              opacity="0.82"
            />
            <path
              d="M132,186 L108,166 M130,195 L112,184"
              stroke={skin.deepAO}
              strokeWidth="1"
              opacity="0.55"
            />
          </g>
        )}
        {e === 'draconico' && (
          <g>
            <path
              d="M138,176 L100,152 L110,174 L92,178 L108,194 L98,204 L124,214 L138,208 Z"
              fill={skin.base}
              stroke={skin.ink}
              strokeWidth={sw * 0.88}
              strokeLinejoin="round"
            />
            <path
              d="M135,182 L109,163 L116,178 L103,182 L116,194 L128,206 Z"
              fill={skin.innerEar}
              opacity="0.72"
            />
            <path
              d="M134,185 L108,162 M134,193 L100,180 M133,200 L106,201"
              stroke={skin.deepAO}
              strokeWidth="0.95"
              opacity="0.55"
            />
          </g>
        )}
        {e === 'cibernetico' && (
          <g>
            <path
              d="M139,172 L123,176 L116,194 L122,213 L137,215 Z"
              fill="#262e3d"
              stroke="#0f131c"
              strokeWidth={sw * 0.9}
              strokeLinejoin="round"
            />
            <polygon points="135,179 125,182 121,194 126,207 135,209" fill="#3a4559" />
            <path
              d="M124,186 L124,202"
              stroke={rimColor}
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.9"
            />
            <circle cx="130" cy="194" r="2.2" fill={rimColor} opacity="0.85" />
          </g>
        )}
      </g>
    );

    return (
      <g>
        {renderHalf(false)}
        {renderHalf(true)}
      </g>
    );
  };

  // --- Clipped Stylized Cartoon Cel-Shading ---
  const renderFaceShading = () => {
    const shOpacity = isHq ? 0.52 : isSuave ? 0.3 : 0.36;
    const sssOpacity = isHq ? 0.14 : 0.2;
    const celFilter = isSuave ? `url(#softFace_${uid})` : undefined;
    const isLeftKey = light.x < 0;
    const isRightKey = light.x > 0;
    const isTopKey = c.lightDir === 'topo';
    const isBottomKey = c.lightDir === 'baixo';

    return (
      <g clipPath={`url(#faceClip_${uid})`} pointerEvents="none">
        {/* Crisp directional cel-shading shadow plane + warm terminator band */}
        {isLeftKey && (
          <>
            <path
              d="M238,92 C252,136 254,188 240,228 C228,248 208,258 186,268 L280,268 L280,92 Z"
              fill={skin.sss}
              opacity={sssOpacity}
              filter={celFilter}
            />
            <path
              d="M245,92 C258,136 260,188 246,230 C236,250 218,260 198,270 L282,270 L282,92 Z"
              fill={skin.midShade}
              opacity={shOpacity}
              filter={celFilter}
            />
            {/* Clean cartoon cheekbone highlight pill */}
            <ellipse
              cx="164"
              cy="198"
              rx="17"
              ry="9"
              fill={skin.highlight}
              opacity={isHq ? 0.34 : 0.44}
              filter={celFilter}
            />
          </>
        )}
        {isRightKey && (
          <>
            <path
              d="M162,92 C148,136 146,188 160,228 C172,248 192,258 214,268 L120,268 L120,92 Z"
              fill={skin.sss}
              opacity={sssOpacity}
              filter={celFilter}
            />
            <path
              d="M155,92 C142,136 140,188 154,230 C164,250 182,260 202,270 L118,270 L118,92 Z"
              fill={skin.midShade}
              opacity={shOpacity}
              filter={celFilter}
            />
            <ellipse
              cx="236"
              cy="198"
              rx="17"
              ry="9"
              fill={skin.highlight}
              opacity={isHq ? 0.34 : 0.44}
              filter={celFilter}
            />
          </>
        )}
        {isTopKey && (
          <>
            <path
              d="M120,218 Q200,240 280,218 L280,275 L120,275 Z"
              fill={skin.midShade}
              opacity={shOpacity * 0.72}
              filter={celFilter}
            />
            <ellipse
              cx="200"
              cy="142"
              rx="42"
              ry="16"
              fill={skin.highlight}
              opacity="0.45"
              filter={celFilter}
            />
          </>
        )}
        {isBottomKey && (
          <>
            <path
              d="M120,90 L280,90 L280,172 Q200,152 120,172 Z"
              fill={skin.deepAO}
              opacity={shOpacity * 0.75}
              filter={celFilter}
            />
            <ellipse
              cx="200"
              cy="244"
              rx="30"
              ry="12"
              fill={skin.highlight}
              opacity="0.42"
              filter={celFilter}
            />
          </>
        )}

        {/* Forehead dome cel highlight */}
        {!isBottomKey && (
          <ellipse
            cx={isLeftKey ? 186 : isRightKey ? 214 : 200}
            cy="144"
            rx="28"
            ry="10"
            fill={skin.highlight}
            opacity={isHq ? 0.24 : 0.34}
            filter={celFilter}
          />
        )}

        {/* Subtle cel orbital shadow above upper eyelids */}
        <path
          d={`M${eyeLx - 16},${eyeY - 12} Q${eyeLx},${eyeY - 18} ${eyeLx + 15},${eyeY - 10} Q${eyeLx},${eyeY - 13} ${eyeLx - 16},${eyeY - 12} Z`}
          fill={skin.midShade}
          opacity={isHq ? 0.38 : 0.28}
        />
        <path
          d={`M${eyeRx - 15},${eyeY - 10} Q${eyeRx},${eyeY - 18} ${eyeRx + 16},${eyeY - 12} Q${eyeRx},${eyeY - 13} ${eyeRx - 15},${eyeY - 10} Z`}
          fill={skin.midShade}
          opacity={isHq ? 0.38 : 0.28}
        />
        {/* Subtle glabella / bridge-root depth between eyebrows */}
        <path
          d={`M${eyeLx + 15},${browY + 2} Q200,${browY + 12} ${eyeRx - 15},${browY + 2} Q200,${browY + 20} ${eyeLx + 15},${browY + 2} Z`}
          fill={skin.midShade}
          opacity="0.18"
          filter={`url(#softFace_${uid})`}
        />

        {/* Delicate bilateral zygomatic (under-cheekbone) sculptural hollows */}
        <path
          d={`M136,206 Q152,218 160,236 L132,238 Z`}
          fill={skin.midShade}
          opacity={isHq ? 0.36 : 0.17}
          filter={isHq ? undefined : `url(#softFace_${uid})`}
        />
        <path
          d={`M264,206 Q248,218 240,236 L268,238 Z`}
          fill={skin.midShade}
          opacity={isHq ? 0.36 : 0.17}
          filter={isHq ? undefined : `url(#softFace_${uid})`}
        />

        {/* Subtle lower jaw ambient occlusion underside */}
        <path
          d={`M140,${chinBottomY - 12} Q200,${chinBottomY + 8} 260,${chinBottomY - 12} L260,${chinBottomY + 18} L140,${chinBottomY + 18} Z`}
          fill={skin.deepAO}
          opacity="0.22"
          filter={`url(#softFace_${uid})`}
        />

        {/* Soft chin pad highlight */}
        <ellipse
          cx={isLeftKey ? 197 : isRightKey ? 203 : 200}
          cy={chinBottomY - 11}
          rx="11"
          ry="5.5"
          fill={skin.highlight}
          opacity="0.34"
          filter={`url(#softFace_${uid})`}
        />

        {/* Subtle cheek & nasal warmth (blush) */}
        {(c.blushIntensity ?? 0) > 0 && (
          <g opacity={clamp(c.blushIntensity, 0, 1)}>
            <ellipse
              cx={eyeLx - 4}
              cy={eyeY + 20}
              rx="22"
              ry="11"
              fill={`url(#blush_${uid})`}
            />
            <ellipse
              cx={eyeRx + 4}
              cy={eyeY + 20}
              rx="22"
              ry="11"
              fill={`url(#blush_${uid})`}
            />
            {/* Delicate painted cheek light streaks in stylized modes */}
            {c.blushIntensity > 0.42 && (
              <g stroke={c.blushColor} strokeWidth="1" opacity="0.26" strokeLinecap="round">
                <line x1={eyeLx - 10} y1={eyeY + 18} x2={eyeLx - 6} y2={eyeY + 23} />
                <line x1={eyeLx - 4} y1={eyeY + 18} x2={eyeLx} y2={eyeY + 23} />
                <line x1={eyeRx + 4} y1={eyeY + 18} x2={eyeRx} y2={eyeY + 23} />
                <line x1={eyeRx + 10} y1={eyeY + 18} x2={eyeRx + 6} y2={eyeY + 23} />
              </g>
            )}
          </g>
        )}

        {/* Extra nose-bridge blush when faceDetail === 'rubor_nariz' */}
        {c.faceDetail === 'rubor_nariz' && (
          <ellipse
            cx="200"
            cy={noseY - 4}
            rx="16"
            ry="8"
            fill={`url(#blush_${uid})`}
            opacity="0.72"
          />
        )}

        {/* Vitiligo organic patches (inside face clip so they follow jaw seamlessly!) */}
        {c.faceMark === 'vitiligo' && (
          <g fill={shiftColor(c.skinColor, 4, -18, 22)} opacity="0.78">
            <path d={`M${eyeLx - 22},${eyeY - 14} C${eyeLx - 2},${eyeY - 22} ${eyeLx + 16},${eyeY - 8} ${eyeLx + 10},${eyeY + 12} C${eyeLx - 2},${eyeY + 20} ${eyeLx - 24},${eyeY + 14} ${eyeLx - 22},${eyeY - 14} Z`} />
            <path d={`M216,${mouthY - 2} C234,${mouthY - 8} 252,${mouthY + 6} 244,${mouthY + 26} C228,${mouthY + 34} 210,${mouthY + 22} 216,${mouthY - 2} Z`} />
            <ellipse cx="182" cy={chinBottomY - 10} rx="12" ry="7" />
          </g>
        )}

        {/* Forehead hair bangs cast shadow */}
        {renderBangsShadow(hairCtx)}

        {/* Inner rim light edge hugging shadow side of jaw & cheek */}
        {rimOpacity > 0 && (
          <g fill="none" stroke={rimColor} strokeLinecap="round">
            {light.rimSide >= 0 && (
              <path
                d={`M262,158 C264,186 258,214 244,234 C234,248 219,255 204,${chinBottomY}`}
                strokeWidth={isHq ? 4.2 : 3.2}
                opacity={rimOpacity * (light.rimSide === 0 ? 0.42 : 0.72)}
                filter={isHq ? undefined : `url(#rimGlow_${uid})`}
              />
            )}
            {light.rimSide <= 0 && (
              <path
                d={`M138,158 C136,186 142,214 156,234 C166,248 181,255 196,${chinBottomY}`}
                strokeWidth={isHq ? 4.2 : 3.2}
                opacity={rimOpacity * (light.rimSide === 0 ? 0.42 : 0.72)}
                filter={isHq ? undefined : `url(#rimGlow_${uid})`}
              />
            )}
          </g>
        )}
      </g>
    );
  };

  // --- Age & Expression Lines ---
  const renderAgeDetails = () => {
    const age = c.ageDetail || 'nenhum';
    if (age === 'nenhum') return null;
    const lineCol = skin.deepAO;
    return (
      <g pointerEvents="none" fill="none" strokeLinecap="round">
        {age === 'jovem' && (
          <>
            {/* Subtle philtrum dip & soft lower-lid contour */}
            <path
              d={`M197,${noseY + 5} Q200,${noseY + 12} 197,${mouthY - 6} M203,${noseY + 5} Q200,${noseY + 12} 203,${mouthY - 6}`}
              stroke={skin.midShade}
              strokeWidth="0.9"
              opacity="0.34"
            />
          </>
        )}
        {(age === 'olheiras' || age === 'veterano') && (
          <>
            <path
              d={`M${eyeLx - 14},${eyeY + 7} Q${eyeLx},${eyeY + 15} ${eyeLx + 13},${eyeY + 9}`}
              fill={mixHex(skin.deepAO, '#4c3f6e', 0.35)}
              opacity="0.28"
              stroke="none"
            />
            <path
              d={`M${eyeRx - 13},${eyeY + 9} Q${eyeRx},${eyeY + 15} ${eyeRx + 14},${eyeY + 7}`}
              fill={mixHex(skin.deepAO, '#4c3f6e', 0.35)}
              opacity="0.28"
              stroke="none"
            />
            <path
              d={`M${eyeLx - 10},${eyeY + 10} Q${eyeLx + 1},${eyeY + 14} ${eyeLx + 11},${eyeY + 9}`}
              stroke={lineCol}
              strokeWidth="1.05"
              opacity="0.45"
            />
            <path
              d={`M${eyeRx - 11},${eyeY + 9} Q${eyeRx - 1},${eyeY + 14} ${eyeRx + 10},${eyeY + 10}`}
              stroke={lineCol}
              strokeWidth="1.05"
              opacity="0.45"
            />
          </>
        )}
        {(age === 'sulco_suave' || age === 'maduro' || age === 'veterano') && (
          <>
            {/* Subtle cheekbone plane & nasolabial suggestion */}
            <path
              d={`M184,${noseY + 4} Q177,${mouthY - 5} 175,${mouthY + 4}`}
              stroke={lineCol}
              strokeWidth={age === 'sulco_suave' ? 0.9 : 1.15}
              opacity={age === 'sulco_suave' ? 0.28 : 0.42}
            />
            <path
              d={`M216,${noseY + 4} Q223,${mouthY - 5} 225,${mouthY + 4}`}
              stroke={lineCol}
              strokeWidth={age === 'sulco_suave' ? 0.9 : 1.15}
              opacity={age === 'sulco_suave' ? 0.28 : 0.42}
            />
          </>
        )}
        {(age === 'maduro' || age === 'veterano') && (
          <>
            {/* Crow's feet & gentle glabella crease */}
            <path
              d={`M${eyeLx - 18},${eyeY - 1} L${eyeLx - 24},${eyeY - 3} M${eyeLx - 18},${eyeY + 2} L${eyeLx - 23},${eyeY + 4}`}
              stroke={lineCol}
              strokeWidth="0.9"
              opacity="0.38"
            />
            <path
              d={`M${eyeRx + 18},${eyeY - 1} L${eyeRx + 24},${eyeY - 3} M${eyeRx + 18},${eyeY + 2} L${eyeRx + 23},${eyeY + 4}`}
              stroke={lineCol}
              strokeWidth="0.9"
              opacity="0.38"
            />
            <path
              d={`M196,${browY - 2} L197,${browY + 6} M204,${browY - 2} L203,${browY + 6}`}
              stroke={lineCol}
              strokeWidth="0.95"
              opacity="0.36"
            />
          </>
        )}
        {age === 'veterano' && (
          <>
            {/* Forehead lines & sculpted cheek hollows */}
            <path
              d="M174,142 Q200,139 226,142 M180,148 Q200,146 220,148"
              stroke={lineCol}
              strokeWidth="0.95"
              opacity="0.34"
            />
            <path
              d={`M149,212 Q159,220 165,230 M251,212 Q241,220 235,230`}
              stroke={lineCol}
              strokeWidth="1.0"
              opacity="0.32"
            />
          </>
        )}
      </g>
    );
  };

  // --- Makeup Layer (12 styles) ---
  const renderMakeup = () => {
    const mk = c.makeup || 'nenhum';
    if (mk === 'nenhum') return null;
    const col = c.makeupColor || '#241b24';
    const op = clamp(c.makeupIntensity ?? 0.5, 0.1, 1);

    switch (mk) {
      case 'delineado':
        return (
          <g fill={col} opacity={op * 0.85}>
            <path d={`M${eyeLx - 16},${eyeY - 2} L${eyeLx - 25},${eyeY - 7} L${eyeLx - 14},${eyeY - 5} Z`} />
            <path d={`M${eyeRx + 16},${eyeY - 2} L${eyeRx + 25},${eyeY - 7} L${eyeRx + 14},${eyeY - 5} Z`} />
          </g>
        );
      case 'esfumado':
        return (
          <g fill={col} opacity={op * 0.48} filter={`url(#softFace_${uid})`}>
            <ellipse cx={eyeLx - 2} cy={eyeY - 4} rx="21" ry="12" />
            <ellipse cx={eyeRx + 2} cy={eyeY - 4} rx="21" ry="12" />
            <ellipse cx={eyeLx} cy={eyeY + 6} rx="15" ry="5" opacity="0.65" />
            <ellipse cx={eyeRx} cy={eyeY + 6} rx="15" ry="5" opacity="0.65" />
          </g>
        );
      case 'sombra_suave':
        return (
          <g fill={col} opacity={op * 0.4} filter={`url(#softFace_${uid})`}>
            <ellipse cx={eyeLx - 1} cy={eyeY - 6} rx="19" ry="9" />
            <ellipse cx={eyeRx + 1} cy={eyeY - 6} rx="19" ry="9" />
          </g>
        );
      case 'sombra_dourada':
        return (
          <g>
            <g fill={col} opacity={op * 0.45} filter={`url(#softFace_${uid})`}>
              <ellipse cx={eyeLx - 2} cy={eyeY - 6} rx="19" ry="9" />
              <ellipse cx={eyeRx + 2} cy={eyeY - 6} rx="19" ry="9" />
            </g>
            <g fill="#fff9db" opacity={op * 0.8}>
              <circle cx={eyeLx + 14} cy={eyeY + 1} r="1.8" />
              <circle cx={eyeRx - 14} cy={eyeY + 1} r="1.8" />
              <circle cx={eyeLx - 4} cy={eyeY - 10} r="1.1" />
              <circle cx={eyeRx + 4} cy={eyeY - 10} r="1.1" />
            </g>
          </g>
        );
      case 'gotico':
        return (
          <g opacity={op * 0.78}>
            <g fill={col} opacity="0.55" filter={`url(#softFace_${uid})`}>
              <ellipse cx={eyeLx - 2} cy={eyeY - 2} rx="22" ry="14" />
              <ellipse cx={eyeRx + 2} cy={eyeY - 2} rx="22" ry="14" />
            </g>
            <path
              d={`M${eyeLx - 16},${eyeY - 2} L${eyeLx - 27},${eyeY - 8} L${eyeLx - 13},${eyeY - 6} Z M${eyeRx + 16},${eyeY - 2} L${eyeRx + 27},${eyeY - 8} L${eyeRx + 13},${eyeY - 6} Z`}
              fill={col}
            />
            <path
              d={`M${eyeLx - 1},${eyeY + 10} L${eyeLx - 1},${eyeY + 16} M${eyeRx + 1},${eyeY + 10} L${eyeRx + 1},${eyeY + 16}`}
              stroke={col}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        );
      case 'glitter':
        return (
          <g fill={col} opacity={op * 0.88}>
            {[
              [eyeLx - 16, eyeY + 12, 1.5], [eyeLx - 10, eyeY + 16, 1.1], [eyeLx - 20, eyeY + 17, 0.9],
              [eyeLx - 4, eyeY + 14, 1.3], [eyeLx - 14, eyeY - 11, 1.0],
              [eyeRx + 16, eyeY + 12, 1.5], [eyeRx + 10, eyeY + 16, 1.1], [eyeRx + 20, eyeY + 17, 0.9],
              [eyeRx + 4, eyeY + 14, 1.3], [eyeRx + 14, eyeY - 11, 1.0],
              [198, noseY - 1, 1.1], [203, noseY + 1, 0.9],
            ].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} />
            ))}
          </g>
        );
      case 'pintura_guerra':
        return (
          <g fill={col} opacity={op * 0.78} clipPath={`url(#faceClip_${uid})`}>
            <path d={`M132,${eyeY + 12} Q162,${eyeY + 16} 186,${eyeY + 12} L184,${eyeY + 21} Q160,${eyeY + 24} 134,${eyeY + 20} Z`} />
            <path d={`M268,${eyeY + 12} Q238,${eyeY + 16} 214,${eyeY + 12} L216,${eyeY + 21} Q240,${eyeY + 24} 266,${eyeY + 20} Z`} />
            <path d={`M188,${noseY - 10} L212,${noseY - 10} L210,${noseY - 4} L190,${noseY - 4} Z`} opacity="0.85" />
          </g>
        );
      case 'tribal':
        return (
          <g stroke={col} fill="none" strokeWidth="2.1" strokeLinecap="round" opacity={op * 0.82}>
            <path d={`M${eyeLx - 24},${eyeY + 10} L${eyeLx - 10},${eyeY + 16} L${eyeLx - 18},${eyeY + 22}`} />
            <path d={`M${eyeRx + 24},${eyeY + 10} L${eyeRx + 10},${eyeY + 16} L${eyeRx + 18},${eyeY + 22}`} />
            <path d={`M200,${browY - 14} L195,${browY - 6} L200,${browY + 1} L205,${browY - 6} Z`} fill={col} stroke="none" />
            <path d={`M200,${mouthY + 10} L200,${chinBottomY - 6}`} strokeWidth="2.4" />
          </g>
        );
      case 'teatral':
        return (
          <g fill={col} opacity={op * 0.78}>
            <polygon points={`${eyeLx},${eyeY - 22} ${eyeLx - 6},${eyeY - 9} ${eyeLx + 6},${eyeY - 9}`} />
            <polygon points={`${eyeLx},${eyeY + 24} ${eyeLx - 5},${eyeY + 9} ${eyeLx + 5},${eyeY + 9}`} />
            <polygon points={`${eyeRx},${eyeY - 22} ${eyeRx - 6},${eyeY - 9} ${eyeRx + 6},${eyeY - 9}`} />
            <polygon points={`${eyeRx},${eyeY + 24} ${eyeRx - 5},${eyeY + 9} ${eyeRx + 5},${eyeY + 9}`} />
          </g>
        );
      case 'lagrima_dourada':
        return (
          <g fill={col} opacity={op * 0.9}>
            <path d={`M${eyeLx},${eyeY + 8} C${eyeLx - 2},${eyeY + 18} ${eyeLx - 3},${eyeY + 26} ${eyeLx},${eyeY + 28} C${eyeLx + 3},${eyeY + 26} ${eyeLx + 2},${eyeY + 18} ${eyeLx},${eyeY + 8} Z`} />
            <path d={`M${eyeRx},${eyeY + 8} C${eyeRx - 2},${eyeY + 18} ${eyeRx - 3},${eyeY + 26} ${eyeRx},${eyeY + 28} C${eyeRx + 3},${eyeY + 26} ${eyeRx + 2},${eyeY + 18} ${eyeRx},${eyeY + 8} Z`} />
            <circle cx={eyeLx} cy={eyeY + 34} r="1.7" />
            <circle cx={eyeRx} cy={eyeY + 34} r="1.7" />
          </g>
        );
      case 'cyber_linhas':
        return (
          <g stroke={col} fill="none" strokeWidth="1.25" opacity={op * 0.85} clipPath={`url(#faceClip_${uid})`}>
            <path d={`M136,${eyeY + 14} L158,${eyeY + 14} L168,${eyeY + 26} L168,${mouthY + 18}`} />
            <path d={`M264,${eyeY + 14} L242,${eyeY + 14} L232,${eyeY + 26} L232,${mouthY + 18}`} />
            <circle cx="158" cy={eyeY + 14} r="2" fill={col} stroke="none" />
            <circle cx="242" cy={eyeY + 14} r="2" fill={col} stroke="none" />
            <path d={`M144,${eyeY + 20} L154,${eyeY + 20} M256,${eyeY + 20} L246,${eyeY + 20}`} opacity="0.6" />
          </g>
        );
      default:
        return null;
    }
  };

  // --- Semi-Realistic Layered Eye (22 styles + 14 pupils + gaze) ---
  const renderEye = (side: 'left' | 'right') => {
    const cx = side === 'left' ? eyeLx : eyeRx;
    const isLeft = side === 'left';
    const dir = isLeft ? 1 : -1; // +1 points toward nose for left eye, -1 points toward nose for right
    const iris = isLeft ? leftIris : rightIris;
    const rot = isLeft ? eyeTilt : -eyeTilt;
    const spec = getEyeSpec(c.eyes, side);
    const lashInk = mixHex(c.outlineColor || '#16141f', '#0d0c14', 0.65);

    if (spec.mode === 'closed' || spec.mode === 'wink') {
      const smileCurve = spec.mode === 'wink' ? -3 : 4;
      return (
        <g transform={`translate(${cx},${eyeY}) rotate(${rot}) scale(${eyeScale})`}>
          <path
            d={`M${-16 * dir},${smileCurve === -3 ? 2 : -1} Q0,${smileCurve + 3} ${15 * dir},1`}
            fill="none"
            stroke={skin.deepAO}
            strokeWidth="1.2"
            opacity="0.4"
            transform="translate(0,-6)"
          />
          <path
            d={`M${-17 * dir},${smileCurve === -3 ? 1 : -1} Q0,${smileCurve + 2} ${15 * dir},1 Q0,${smileCurve - 1.5} ${-17 * dir},${smileCurve === -3 ? 1 : -1} Z`}
            fill={lashInk}
          />
          <path
            d={`M${-16 * dir},${smileCurve === -3 ? 1 : -1} L${-21 * dir},${smileCurve === -3 ? -3 : 2}`}
            stroke={lashInk}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      );
    }

    if (spec.mode === 'happy' || spec.mode === 'arch') {
      const archH = spec.mode === 'happy' ? -9 : -7;
      return (
        <g transform={`translate(${cx},${eyeY}) rotate(${rot}) scale(${eyeScale})`}>
          <path
            d={`M${-16 * dir},3 Q0,${archH - 2} ${15 * dir},3 Q0,${archH + 3.2} ${-16 * dir},3 Z`}
            fill={lashInk}
          />
          <path
            d={`M${-15 * dir},2 L${-20 * dir},-2`}
            stroke={lashInk}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d={`M${-11 * dir},8 Q0,5 ${11 * dir},8`}
            fill="none"
            stroke={skin.midShade}
            strokeWidth="1.1"
            opacity="0.45"
          />
        </g>
      );
    }

    if (spec.mode === 'button') {
      return (
        <g transform={`translate(${cx},${eyeY}) scale(${eyeScale})`}>
          <ellipse cx="0" cy="0" rx="6.2" ry="7.2" fill={iris.limbal} />
          <ellipse cx="0" cy="0.6" rx="4.4" ry="5.2" fill={iris.base} />
          <circle cx={light.catchX * 5} cy={light.catchY * 5} r="2.1" fill="#ffffff" />
          <circle cx={-light.catchX * 3.5} cy={-light.catchY * 3.5} r="0.9" fill="#ffffff" opacity="0.7" />
        </g>
      );
    }

    const {
      w,
      topH,
      botH,
      innerY,
      outerY,
      lashThick,
      wingLen,
      wingLift,
      irisR,
      irisY,
      lidDrop,
      creaseGap,
      lowerLash,
      extraLashes,
      darkSclera,
    } = spec;

    // Coordinates in local eye space (x: outer = -w*dir, inner/nose = +w*dir)
    const ox = -w * dir;
    const ix = w * dir;
    const aperturePath = [
      `M ${ox},${outerY}`,
      `C ${-w * 0.58 * dir},${-topH} ${w * 0.28 * dir},${-topH * 1.04} ${ix},${innerY}`,
      `C ${w * 0.45 * dir},${botH * 0.96} ${-w * 0.45 * dir},${botH * 1.02} ${ox},${outerY} Z`,
    ].join(' ');

    // Tapered filled upper lash wedge (thickest on upper-outer curve, fine into inner corner)
    const upperLashPath = [
      `M ${ox - wingLen * dir},${outerY - wingLift}`,
      `C ${ox - wingLen * 0.35 * dir},${outerY - wingLift * 0.2} ${-w * 0.62 * dir},${-topH - lashThick * 1.1} ${w * 0.06 * dir},${-topH - lashThick * 0.72}`,
      `C ${w * 0.52 * dir},${-topH * 0.52 - lashThick * 0.25} ${ix + 0.6 * dir},${innerY - 0.5} ${ix},${innerY + 0.5}`,
      `C ${w * 0.28 * dir},${-topH * 0.96} ${-w * 0.55 * dir},${-topH * 0.92} ${ox},${outerY + 0.6}`,
      `C ${ox - wingLen * 0.35 * dir},${outerY + 0.2} ${ox - wingLen * 0.72 * dir},${outerY - wingLift * 0.55} ${ox - wingLen * dir},${outerY - wingLift} Z`,
    ].join(' ');

    const clipId = isLeft ? `eyeClipL_${uid}` : `eyeClipR_${uid}`;
    const irisGradId = isLeft ? `irisGradL_${uid}` : `irisGradR_${uid}`;
    const ixPos = gazeShift.x;
    const iyPos = irisY + gazeShift.y;
    const pr = irisR * 0.44;
    const isPaleBlind = c.pupil === 'nenhum';

    const renderPupil = () => {
      const pCol = darkSclera ? iris.causticCore : '#0b0e17';
      switch (c.pupil) {
        case 'nenhum':
          return <circle cx="0" cy="0" r={pr * 0.9} fill="#e8edf5" opacity="0.55" />;
        case 'gato':
          return <ellipse cx="0" cy="0" rx={pr * 0.42} ry={irisR * 0.8} fill={pCol} />;
        case 'fenda_dragao':
          return (
            <path
              d={`M0,${-irisR * 0.85} Q${pr * 0.55},0 0,${irisR * 0.85} Q${-pr * 0.55},0 0,${-irisR * 0.85} Z`}
              fill={pCol}
            />
          );
        case 'estrela':
          return (
            <polygon
              points={Array.from({ length: 8 }, (_, i) => {
                const ang = (i * Math.PI) / 4;
                const rad = i % 2 === 0 ? pr * 1.25 : pr * 0.5;
                return `${Math.cos(ang) * rad},${Math.sin(ang) * rad}`;
              }).join(' ')}
              fill={darkSclera ? '#ffffff' : pCol}
            />
          );
        case 'coracao':
          return (
            <path
              d={`M0,${pr * 0.95} C${-pr * 1.3},${pr * 0.1} ${-pr * 1.1},${-pr * 1.0} 0,${-pr * 0.35} C${pr * 1.1},${-pr * 1.0} ${pr * 1.3},${pr * 0.1} 0,${pr * 0.95} Z`}
              fill={pCol}
            />
          );
        case 'diamante':
          return (
            <polygon
              points={`0,${-pr * 1.25} ${pr * 0.85},0 0,${pr * 1.25} ${-pr * 0.85},0`}
              fill={pCol}
            />
          );
        case 'anel':
          return (
            <g>
              <circle cx="0" cy="0" r={pr * 1.1} fill="none" stroke={pCol} strokeWidth="1.5" />
              <circle cx="0" cy="0" r={pr * 0.45} fill={iris.causticCore} opacity="0.85" />
            </g>
          );
        case 'duplo_anel':
          return (
            <g>
              <circle cx="0" cy="0" r={irisR * 0.7} fill="none" stroke={iris.causticCore} strokeWidth="0.9" opacity="0.7" />
              <circle cx="0" cy="0" r={pr * 0.92} fill={pCol} />
              <circle cx="0" cy="0" r={pr * 0.36} fill={iris.causticCore} opacity="0.9" />
            </g>
          );
        case 'cruz':
          return (
            <path
              d={`M${-pr * 0.36},${-pr * 1.25} H${pr * 0.36} V${-pr * 0.36} H${pr * 1.25} V${pr * 0.36} H${pr * 0.36} V${pr * 1.25} H${-pr * 0.36} V${pr * 0.36} H${-pr * 1.25} V${-pr * 0.36} H${-pr * 0.36} Z`}
              fill={pCol}
            />
          );
        case 'mira':
          return (
            <g stroke={iris.causticCore} fill="none" strokeWidth="0.9">
              <circle cx="0" cy="0" r={irisR * 0.66} opacity="0.85" />
              <line x1={-irisR * 0.88} y1="0" x2={-pr * 0.55} y2="0" />
              <line x1={pr * 0.55} y1="0" x2={irisR * 0.88} y2="0" />
              <line x1="0" y1={-irisR * 0.88} x2="0" y2={-pr * 0.55} />
              <line x1="0" y1={pr * 0.55} x2="0" y2={irisR * 0.88} />
              <circle cx="0" cy="0" r={pr * 0.55} fill={pCol} stroke="none" />
            </g>
          );
        case 'floral':
          return (
            <g>
              {Array.from({ length: 5 }, (_, i) => {
                const ang = (i * Math.PI * 2) / 5 - Math.PI / 2;
                return (
                  <circle
                    key={i}
                    cx={Math.cos(ang) * pr * 0.55}
                    cy={Math.sin(ang) * pr * 0.55}
                    r={pr * 0.42}
                    fill={iris.causticCore}
                    opacity="0.72"
                  />
                );
              })}
              <circle cx="0" cy="0" r={pr * 0.55} fill={pCol} />
            </g>
          );
        case 'espiral':
          return (
            <path
              d="M0,0 C1.5,-1.5 3,0 2,2 C0.5,4 -3,3 -3.5,0 C-4,-3.5 -0.5,-5.5 3,-4.5"
              fill="none"
              stroke={pCol}
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          );
        case 'brilho':
          return (
            <g>
              <circle cx="0" cy="0" r={pr * 0.96} fill={pCol} />
              <circle cx="0" cy="0" r={pr * 1.25} fill="none" stroke={iris.caustic} strokeWidth="0.6" opacity="0.65" />
            </g>
          );
        case 'padrao':
        default:
          return <circle cx="0" cy="0" r={pr * 0.95} fill={pCol} />;
      }
    };

    const catchX = light.catchX * irisR * 0.95;
    const catchY = light.catchY * irisR * 0.88;

    return (
      <g transform={`translate(${cx},${eyeY}) rotate(${rot}) scale(${eyeScale})`}>
        <defs>
          <clipPath id={clipId}>
            <path d={aperturePath} />
          </clipPath>
          <radialGradient id={irisGradId} cx="50%" cy="56%" r="54%">
            <stop offset="0%" stopColor={iris.base} />
            <stop offset="58%" stopColor={iris.base} />
            <stop offset="84%" stopColor={iris.upperShadow} />
            <stop offset="100%" stopColor={iris.limbal} />
          </radialGradient>
        </defs>

        {/* Subtle under-eye lower eyelid plane shadow (aegyo-sal) */}
        <path
          d={`M${-w * 0.72 * dir},${botH + 2.4} Q0,${botH + 4.4} ${w * 0.65 * dir},${botH + 2.0}`}
          fill="none"
          stroke={skin.midShade}
          strokeWidth="1.15"
          opacity="0.34"
          strokeLinecap="round"
        />

        {/* Clipped sclera + iris + lid cast shadow */}
        <g clipPath={`url(#${clipId})`}>
          {/* Warm realistic sclera */}
          <path d={aperturePath} fill={darkSclera ? '#121622' : '#f6f3ee'} />
          {/* Spherical sclera corner ambient shadow */}
          {!darkSclera && (
            <>
              <ellipse cx={ox} cy={0} rx={w * 0.42} ry={topH + botH} fill="#b8b2b6" opacity="0.35" />
              <ellipse cx={ix} cy={innerY} rx={w * 0.34} ry={topH + botH} fill="#c9b4b0" opacity="0.3" />
              {/* Inner tear duct (caruncle) */}
              <ellipse cx={ix - 1.2 * dir} cy={innerY} rx="2.6" ry="1.8" fill="#d9938e" opacity="0.62" />
            </>
          )}

          {/* Gaze-shifted layered iris */}
          <g transform={`translate(${ixPos},${iyPos})`}>
            {/* Outer limbal ring */}
            <circle cx="0" cy="0" r={irisR + 0.5} fill={isPaleBlind ? '#9aa5b4' : iris.limbal} />
            {/* Main iris disc */}
            <circle
              cx="0"
              cy="0"
              r={irisR - 0.5}
              fill={isPaleBlind ? '#cfd7e3' : `url(#${irisGradId})`}
            />
            {/* Radial iris fiber striations */}
            {!isPaleBlind && (
              <g stroke={iris.caustic} strokeWidth="0.55" opacity="0.32">
                {Array.from({ length: 12 }, (_, i) => {
                  const a = (i * Math.PI) / 6;
                  return (
                    <line
                      key={i}
                      x1={Math.cos(a) * (pr * 0.9)}
                      y1={Math.sin(a) * (pr * 0.9)}
                      x2={Math.cos(a) * (irisR - 1.1)}
                      y2={Math.sin(a) * (irisR - 1.1)}
                    />
                  );
                })}
              </g>
            )}
            {/* Luminous lower iris caustic crescent */}
            {!isPaleBlind && (
              <>
                <path
                  d={`M${-irisR * 0.68},${irisR * 0.14} A${irisR * 0.74},${irisR * 0.72} 0 0 0 ${irisR * 0.68},${irisR * 0.14} Q0,${irisR * 0.62} ${-irisR * 0.68},${irisR * 0.14} Z`}
                  fill={iris.caustic}
                  opacity="0.72"
                />
                <path
                  d={`M${-irisR * 0.42},${irisR * 0.46} Q0,${irisR * 0.78} ${irisR * 0.42},${irisR * 0.46}`}
                  fill="none"
                  stroke={iris.causticCore}
                  strokeWidth="1.25"
                  strokeLinecap="round"
                  opacity="0.75"
                />
              </>
            )}
            {/* Upper iris occlusion under eyelid */}
            <ellipse
              cx="0"
              cy={-irisR * 0.64}
              rx={irisR * 1.1}
              ry={irisR * 0.66}
              fill={isPaleBlind ? '#7c8798' : iris.limbal}
              opacity="0.56"
            />
            {/* Custom pupil */}
            {renderPupil()}
            {/* Crisp cartoon double specular catchlights (primary oval + bright secondary dot) */}
            <ellipse
              cx={catchX}
              cy={catchY}
              rx={c.pupil === 'brilho' ? 2.8 : 2.35}
              ry={c.pupil === 'brilho' ? 2.35 : 1.9}
              transform={`rotate(-18 ${catchX} ${catchY})`}
              fill="#ffffff"
              opacity={isPaleBlind ? 0.6 : 0.98}
            />
            <circle
              cx={-catchX * 0.68}
              cy={Math.max(1.9, -catchY * 0.8)}
              r={c.pupil === 'brilho' ? 1.45 : 1.15}
              fill="#ffffff"
              opacity={isPaleBlind ? 0.45 : 0.92}
            />
            {c.pupil === 'brilho' && (
              <circle cx={catchX - 2.6} cy={catchY + 2.4} r="0.85" fill="#ffffff" opacity="0.82" />
            )}
          </g>

          {/* Upper eyelid cast shadow across top of sclera & iris */}
          <path
            d={`M${ox - 3 * dir},${outerY - 3} C${-w * 0.5 * dir},${-topH + 3.2 + lidDrop} ${w * 0.3 * dir},${-topH + 3.4 + lidDrop} ${ix + 3 * dir},${innerY - 1} L${ix + 3 * dir},${-topH - 8} L${ox - 3 * dir},${-topH - 8} Z`}
            fill={darkSclera ? '#05070d' : '#1f1b2e'}
            opacity={darkSclera ? 0.6 : 0.24}
          />
        </g>

        {/* Subtle lower lash rim (darkest on outer third for realism) */}
        <path
          d={`M${ox},${outerY + 0.3} C${-w * 0.48 * dir},${botH * 1.0} ${w * 0.22 * dir},${botH * 0.96} ${w * 0.66 * dir},${botH * 0.56}`}
          fill="none"
          stroke={lashInk}
          strokeWidth={Math.max(0.8, sw * 0.75)}
          opacity={lowerLash}
          strokeLinecap="round"
        />

        {/* Sculpted tapered filled upper eyelash wedge */}
        <path d={upperLashPath} fill={lashInk} />

        {/* Delicate feathered outer lash flicks for expressive/long-lash eye styles */}
        {extraLashes && (
          <g stroke={lashInk} strokeLinecap="round">
            <path
              d={`M${ox - 1.5 * dir},${outerY - 2.2} L${ox - (wingLen + 2.2) * dir},${outerY - wingLift - 2.4}`}
              strokeWidth="1.25"
            />
            <path
              d={`M${-w * 0.78 * dir},${-topH * 0.58} L${(-w * 0.78 - 3.6) * dir},${-topH * 0.58 - 3.0}`}
              strokeWidth="1.05"
            />
            <path
              d={`M${-w * 0.55 * dir},${botH * 0.85} L${(-w * 0.55 - 2.0) * dir},${botH * 0.85 + 2.1}`}
              strokeWidth="0.85"
              opacity="0.65"
            />
          </g>
        )}

        {/* Double eyelid fold crease (palpebra) */}
        <path
          d={`M${-w * 0.82 * dir},${outerY - creaseGap * 0.58} C${-w * 0.42 * dir},${-topH - creaseGap} ${w * 0.26 * dir},${-topH - creaseGap * 0.92} ${w * 0.84 * dir},${innerY - creaseGap * 0.72}`}
          fill="none"
          stroke={skin.ink}
          strokeWidth={Math.max(0.7, sw * 0.48)}
          opacity={isHq ? 0.7 : 0.46}
          strokeLinecap="round"
        />
      </g>
    );
  };

  // --- Tapered Filled Eyebrows (14 styles) ---
  const renderEyebrows = () => {
    const style = c.eyebrows;
    if (style === 'nenhuma') return null;
    const col = c.eyebrowColor || hair.root;
    const colInk = shiftColor(col, -6, 6, -18);

    const drawBrow = (side: 'left' | 'right') => {
      const isLeft = side === 'left';
      const dir = isLeft ? 1 : -1; // +1 toward nose
      const cx = isLeft ? eyeLx : eyeRx;
      const tilt = isLeft ? browTilt : -browTilt;

      let d = '';
      let extraY = 0;
      let extraRot = 0;

      switch (style) {
        case 'suave':
          d = `M${15 * dir},1 C${6 * dir},-4 ${-5 * dir},-5 ${-19 * dir},1 C${-6 * dir},-1.5 ${5 * dir},-1 ${15 * dir},3.5 Z`;
          break;
        case 'reta':
          d = `M${16 * dir},0 L${-19 * dir},-0.5 L${-19 * dir},1.2 C${-6 * dir},2.8 ${6 * dir},3.5 ${16 * dir},3.6 Z`;
          break;
        case 'arqueada':
          d = `M${15 * dir},2 C${5 * dir},-2 ${-5 * dir},-8 ${-12 * dir},-5 C${-16 * dir},-3 ${-20 * dir},1 ${-21 * dir},2.4 C${-15 * dir},-1 ${-11 * dir},-2.6 ${-6 * dir},-2.6 C${3 * dir},-1.5 ${9 * dir},2.2 ${15 * dir},4.6 Z`;
          break;
        case 'levantada':
          if (!isLeft) {
            extraY = -4.2;
            extraRot = -5;
          }
          d = `M${15 * dir},1.5 C${5 * dir},-3 ${-6 * dir},-6 ${-19 * dir},1 C${-6 * dir},-2.2 ${4 * dir},0.5 ${15 * dir},4.5 Z`;
          break;
        case 'brava':
          extraRot = isLeft ? 8 : -8;
          d = `M${16 * dir},2 C${6 * dir},-2 ${-7 * dir},-5 ${-20 * dir},-2 C${-8 * dir},-0.2 ${4 * dir},3 ${16 * dir},6 Z`;
          break;
        case 'triste':
          extraRot = isLeft ? -10 : 10;
          d = `M${15 * dir},-1 C${4 * dir},-2 ${-7 * dir},0 ${-18 * dir},4 C${-7 * dir},3 ${4 * dir},2 ${15 * dir},2.8 Z`;
          break;
        case 'ondulada':
          d = `M${15 * dir},2 C${8 * dir},-4 ${-2 * dir},2 ${-10 * dir},-4 C${-15 * dir},-6 ${-19 * dir},-1 ${-21 * dir},2 C${-15 * dir},0 ${-11 * dir},-1.5 ${-5 * dir},1 C${2 * dir},3 ${9 * dir},1 ${15 * dir},4.5 Z`;
          break;
        case 'grossa':
          d = `M${17 * dir},-1.5 C${6 * dir},-5.8 ${-8 * dir},-6.5 ${-20 * dir},-0.8 C${-19 * dir},2.2 ${-15 * dir},3 ${-10 * dir},2.2 C${-1 * dir},1.8 ${8 * dir},4 ${17 * dir},4.6 Z`;
          break;
        case 'fina':
          d = `M${15 * dir},1 C${5 * dir},-3.5 ${-7 * dir},-5 ${-20 * dir},1.2 C${-8 * dir},-2.6 ${4 * dir},-1.6 ${15 * dir},2.5 Z`;
          break;
        case 'curta':
          d = `M${13 * dir},0 C${4 * dir},-4.2 ${-6 * dir},-4.2 ${-13 * dir},0.5 C${-5 * dir},-0.4 ${4 * dir},1.6 ${13 * dir},3.4 Z`;
          break;
        case 'corte':
        case 'duplo_corte':
        case 'realista':
        default:
          d = `M${16 * dir},0.6 C${6 * dir},-4.4 ${-6 * dir},-6 ${-13 * dir},-3.4 C${-17 * dir},-1.6 ${-20 * dir},0.6 ${-21 * dir},2 C${-14 * dir},-0.4 ${-10 * dir},-1.2 ${-4 * dir},-0.8 C${4 * dir},-0.2 ${10 * dir},2.6 ${16 * dir},4.2 Z`;
          break;
      }

      const showCut1 = (style === 'corte' || style === 'duplo_corte') && isLeft;
      const showCut2 = style === 'duplo_corte' && isLeft;

      return (
        <g transform={`translate(${cx},${browY + extraY}) rotate(${tilt + extraRot})`}>
          {/* Soft brow-hair shadow underneath */}
          <path d={d} fill={skin.midShade} opacity="0.24" transform="translate(0,1.6)" />
          <path d={d} fill={col} stroke={colInk} strokeWidth={Math.max(0.4, sw * 0.25)} strokeLinejoin="round" />
          {/* Delicate feathered inner brow strokes */}
          <g stroke={colInk} strokeWidth="0.65" opacity="0.48" strokeLinecap="round">
            <line x1={13 * dir} y1="3.4" x2={11 * dir} y2="-0.5" />
            <line x1={10 * dir} y1="2.8" x2={7 * dir} y2="-1.6" />
            <line x1={6 * dir} y1="1.6" x2={2 * dir} y2="-2.4" />
          </g>
          {/* Stylish eyebrow slit notch(es) */}
          {showCut1 && (
            <line x1={-9 * dir} y1="-6" x2={-11.5 * dir} y2="4" stroke={skin.base} strokeWidth="2.3" />
          )}
          {showCut2 && (
            <line x1={-4.5 * dir} y1="-6" x2={-6.8 * dir} y2="4" stroke={skin.base} strokeWidth="1.9" />
          )}
        </g>
      );
    };

    return (
      <g>
        {drawBrow('left')}
        {drawBrow('right')}
      </g>
    );
  };

  // --- 3D-Plane Semi-Realistic Noses (12 styles) ---
  const renderNose = () => {
    const n = c.nose;
    if (n === 'nenhum') return null;
    const s = light.noseShadowSide || 1; // shadow falls on right (+1) when light from left
    const shCol = skin.midShade;
    const aoCol = skin.deepAO;
    const hiCol = skin.highlight;
    const ink = skin.ink;
    const lineSw = Math.max(0.75, sw * 0.52);

    return (
      <g transform={`translate(200,${noseY}) scale(${noseScale})`} strokeLinecap="round" strokeLinejoin="round">
        {n === 'ponto' && (
          <>
            <ellipse cx={s * 1.2} cy="0.5" rx="3.2" ry="1.8" fill={shCol} opacity="0.45" />
            <circle cx={-s * 0.8} cy="-1.2" r="1.4" fill={hiCol} opacity="0.72" />
            <path d="M-2.2,0.5 Q0,1.8 2.2,0.5" fill="none" stroke={ink} strokeWidth={lineSw} opacity="0.72" />
          </>
        )}
        {n === 'traco' && (
          <>
            <path d={`M0,-22 L${s * 3.8},-1 L0,2 Z`} fill={shCol} opacity="0.34" />
            <path d={`M${-s * 0.5},-20 L${-s * 1},-2`} stroke={hiCol} strokeWidth="1.3" opacity="0.58" />
            <path d={`M${s * 1.2},-4 Q${s * 2.5},0 0,1.6`} fill="none" stroke={ink} strokeWidth={lineSw} opacity="0.7" />
          </>
        )}
        {n === 'sombra' && (
          <>
            <path d={`M0,-24 C${s * 1.5},-14 ${s * 5.2},-6 ${s * 6.2},0 C${s * 3},3.2 ${-s * 3},3.2 ${-s * 4.5},1 C${-s * 1.5},-1 0,-12 0,-24 Z`} fill={shCol} opacity="0.46" />
            <path d={`M${-s * 1.2},-18 L${-s * 1.4},-4`} stroke={hiCol} strokeWidth="1.8" opacity="0.58" />
            <ellipse cx={-s * 1} cy="-2.2" rx="2.4" ry="1.5" fill={hiCol} opacity="0.65" />
          </>
        )}
        {n === 'botao' && (
          <>
            <path d={`M${-s * 0.5},-18 L${s * 4.5},-3 C${s * 6},2 0,4.5 -5,1.8 C-4,-2 0,-8 ${-s * 0.5},-18 Z`} fill={shCol} opacity="0.32" />
            <path d="M-6.2,1.2 C-3.2,4.6 3.2,4.6 6.2,1.2 C3.4,2.8 -3.4,2.8 -6.2,1.2 Z" fill={aoCol} opacity="0.4" />
            <ellipse cx="-3.6" cy="1.2" rx="1.6" ry="0.85" fill={ink} opacity="0.62" />
            <ellipse cx="3.6" cy="1.2" rx="1.6" ry="0.85" fill={ink} opacity="0.62" />
            <ellipse cx={-s * 0.8} cy="-2.2" rx="2.6" ry="1.8" fill={hiCol} opacity="0.72" />
            <path d="M-2.2,2.4 Q0,3.4 2.2,2.4" fill="none" stroke={ink} strokeWidth={lineSw * 0.9} opacity="0.58" />
          </>
        )}
        {n === 'suave' && (
          <>
            <path d={`M${s * 0.4},-25 C${s * 2.2},-14 ${s * 4.8},-5 ${s * 6.5},0.5 C${s * 3.5},4.2 -3.5,4.2 -5.2,1.2 C-2,2.2 ${s * 2},1.2 ${s * 0.4},-25 Z`} fill={shCol} opacity="0.34" />
            <path d={`M${-s * 1},-22 L${-s * 1.2},-4`} stroke={hiCol} strokeWidth="1.7" opacity="0.55" />
            <ellipse cx={-s * 0.8} cy="-2.4" rx="2.3" ry="1.5" fill={hiCol} opacity="0.7" />
            <path d="M-4.6,1.1 Q-3.2,2.2 -1.9,1.3 M1.9,1.3 Q3.2,2.2 4.6,1.1" fill="none" stroke={ink} strokeWidth={lineSw} opacity="0.68" />
            <path d={`M${-7.2},-0.8 C${-7.8},0.8 ${-6.8},2.2 ${-5.4},2.1 M7.2,-0.8 C7.8,0.8 6.8,2.2 5.4,2.1`} fill="none" stroke={shCol} strokeWidth="0.9" opacity="0.6" />
          </>
        )}
        {n === 'fino' && (
          <>
            <path d={`M${s * 0.3},-28 L${s * 4.2},-1.5 L${s * 5.2},1.5 C${s * 2},4 -2,4 -4,1.6 L0,0.4 Z`} fill={shCol} opacity="0.42" />
            <path d={`M${-s * 0.8},-25 L${-s * 0.9},-3`} stroke={hiCol} strokeWidth="1.5" opacity="0.65" />
            <ellipse cx={-s * 0.6} cy="-2.2" rx="1.9" ry="1.3" fill={hiCol} opacity="0.78" />
            <path d={`M${s * 1.2},-24 L${s * 2.8},-4 Q${s * 3.8},0 0,2.8`} fill="none" stroke={ink} strokeWidth={lineSw * 0.92} opacity="0.58" />
            <path d="M-4.2,1.2 Q-2.8,2 -1.6,1.2 M1.6,1.2 Q2.8,2 4.2,1.2" fill="none" stroke={ink} strokeWidth={lineSw * 0.9} opacity="0.7" />
          </>
        )}
        {n === 'curvo' && (
          <>
            <path d={`M${s * 0.5},-23 C${s * 2},-12 ${s * 5.2},-6 ${s * 6.8},-1.2 C${s * 4},3.2 -4,3.2 -5.6,0.2 Z`} fill={shCol} opacity="0.38" />
            <path d="M-5.5,0.6 Q0,3.8 5.5,0.6 Q0,1.6 -5.5,0.6 Z" fill={aoCol} opacity="0.42" />
            <ellipse cx={-s * 0.8} cy="-3.4" rx="2.6" ry="1.5" fill={hiCol} opacity="0.76" />
            <ellipse cx="-3.6" cy="0.6" rx="1.6" ry="0.9" transform="rotate(-15 -3.6 0.6)" fill={ink} opacity="0.65" />
            <ellipse cx="3.6" cy="0.6" rx="1.6" ry="0.9" transform="rotate(15 3.6 0.6)" fill={ink} opacity="0.65" />
          </>
        )}
        {n === 'aquilino' && (
          <>
            <path d={`M${s * 0.2},-28 C${s * 3.8},-19 ${s * 4.5},-11 ${s * 6.4},-1 L0,5.2 L-5,1.2 C-2,0 ${s * 0.2},-14 ${s * 0.2},-28 Z`} fill={shCol} opacity="0.48" />
            <path d={`M${-s * 0.6},-26 Q${-s * 1.8},-15 ${-s * 0.6},-1`} stroke={hiCol} strokeWidth="1.6" opacity="0.62" />
            <path d={`M${s * 1.2},-25 Q${s * 4.2},-16 ${s * 3.4},-4 L${s * 1.2},3.2 Q0,4.5 ${-s * 2.2},2.4`} fill="none" stroke={ink} strokeWidth={lineSw} opacity="0.72" />
            <path d="M-5.2,0.8 Q-3.5,2.2 -1.8,1.5 M1.8,1.5 Q3.5,2.2 5.2,0.8" fill="none" stroke={ink} strokeWidth={lineSw} opacity="0.72" />
          </>
        )}
        {n === 'romano' && (
          <>
            <path d={`M${s * 0.6},-29 L${s * 6.2},-12 L${s * 7.8},0.5 C${s * 4.2},4.8 -4.2,4.8 -7.2,1.2 C-3.2,2.2 ${s * 1.2},-10 ${s * 0.6},-29 Z`} fill={shCol} opacity="0.48" />
            <path d={`M${-s * 1.4},-26 L${-s * 1.8},-2`} stroke={hiCol} strokeWidth="2.1" opacity="0.58" />
            <path d="M-7.5,0.6 C-3.8,4.6 3.8,4.6 7.5,0.6 C3.6,2.8 -3.6,2.8 -7.5,0.6 Z" fill={aoCol} opacity="0.4" />
            <path d={`M-8.0,-1.0 C-8.9,0.8 -7.6,2.4 -5.8,2.2 M8.0,-1.0 C8.9,0.8 7.6,2.4 5.8,2.2`} fill="none" stroke={ink} strokeWidth={lineSw * 0.78} opacity="0.52" />
            <ellipse cx="-4.3" cy="1.1" rx="1.9" ry="0.88" fill={ink} opacity="0.68" />
            <ellipse cx="4.3" cy="1.1" rx="1.9" ry="0.88" fill={ink} opacity="0.68" />
          </>
        )}
        {n === 'largo' && (
          <>
            <path d={`M${s * 1.2},-24 C${s * 3.8},-13 ${s * 7.8},-5 ${s * 10.2},0.5 C${s * 5.2},5.0 -5.2,5.0 -9.6,0.8 C-4,2.8 ${s * 1.2},-8 ${s * 1.2},-24 Z`} fill={shCol} opacity="0.42" />
            <path d="M-10.2,0.6 C-5.4,5.4 5.4,5.4 10.2,0.6 C5.2,3.4 -5.2,3.4 -10.2,0.6 Z" fill={aoCol} opacity="0.44" />
            <ellipse cx={-s * 0.9} cy="-2.2" rx="3.8" ry="2.1" fill={hiCol} opacity="0.66" />
            <path d={`M${-s * 1.4},-21 L${-s * 1.6},-5`} stroke={hiCol} strokeWidth="2.2" opacity="0.48" />
            <path d="M-10.5,-1.5 C-11.8,0.8 -10.2,2.8 -7.8,2.6 M10.5,-1.5 C11.8,0.8 10.2,2.8 7.8,2.6" fill="none" stroke={ink} strokeWidth={lineSw} opacity="0.62" />
            <ellipse cx="-5.5" cy="1.2" rx="2.4" ry="1.0" fill={ink} opacity="0.7" />
            <ellipse cx="5.5" cy="1.2" rx="2.4" ry="1.0" fill={ink} opacity="0.7" />
          </>
        )}
        {n === 'classico' && (
          <>
            {/* Sculpted side-wall plane shadow */}
            <path
              d={`M${s * 0.4},-26 C${s * 2.4},-14 ${s * 5.4},-5 ${s * 7.2},0.6 C${s * 3.8},4.2 -3.8,4.2 -6.2,1.2 C-2.4,2.5 ${s * 2.0},0.8 ${s * 0.4},-26 Z`}
              fill={shCol}
              opacity={isHq ? 0.5 : 0.38}
            />
            {/* Under-tip septum cast shadow */}
            <path
              d="M-6.2,1.0 C-3.0,4.2 3.0,4.2 6.2,1.0 C2.9,2.5 -2.9,2.5 -6.2,1.0 Z"
              fill={aoCol}
              opacity="0.42"
            />
            {/* Dorsal ridge & tip specular highlight */}
            <path d={`M${-s * 1.0},-23 L${-s * 1.2},-4`} stroke={hiCol} strokeWidth="1.8" opacity="0.58" />
            <ellipse cx={-s * 0.8} cy="-2.2" rx="2.4" ry="1.5" fill={hiCol} opacity="0.76" />
            {/* Crisp nostrils & subtle alae wings */}
            <ellipse cx="-3.8" cy="1.1" rx="1.75" ry="0.82" transform="rotate(8 -3.8 1.1)" fill={ink} opacity="0.68" />
            <ellipse cx="3.8" cy="1.1" rx="1.75" ry="0.82" transform="rotate(-8 3.8 1.1)" fill={ink} opacity="0.68" />
            <path
              d={`M-7.2,-0.8 C-8.0,0.8 -7.0,2.2 -5.5,2.0 M7.2,-0.8 C8.0,0.8 7.0,2.2 5.5,2.0`}
              fill="none"
              stroke={ink}
              strokeWidth={lineSw * 0.78}
              opacity="0.46"
            />
          </>
        )}
      </g>
    );
  };

  // --- Facial Hair (12 styles, anchored to jawWidth, faceLength & mouthY) ---
  const renderFacialHair = () => {
    const fh = c.facialHair || 'nenhum';
    if (fh === 'nenhum') return null;
    const col = beard.base;
    const deep = beard.deep;
    const hi = beard.strandLight;
    const ink = beard.ink;
    const jx = 50 + jawW;
    const jy = 228 + faceL * 0.45;
    const cy = chinBottomY;
    const my = mouthY;

    return (
      <g>
        {fh === 'por_fazer' && (
          <g clipPath={`url(#faceClip_${uid})`} pointerEvents="none">
            <path
              d={`M136,196 C144,218 164,226 184,224 Q200,220 216,224 C236,226 256,218 264,196 L272,275 L128,275 Z`}
              fill={deep}
              opacity="0.28"
              filter={`url(#softFace_${uid})`}
            />
            <g fill={deep} opacity="0.34">
              {[-28, -20, -12, -4, 4, 12, 20, 28].map((dx, i) => (
                <circle key={i} cx={200 + dx} cy={my + 14 + (i % 3) * 3} r="0.9" />
              ))}
              {[-18, -10, -2, 6, 14].map((dx, i) => (
                <circle key={`u${i}`} cx={200 + dx} cy={my - 7 + (i % 2)} r="0.8" />
              ))}
            </g>
          </g>
        )}
        {fh === 'costeletas' && (
          <g fill={col} stroke={ink} strokeWidth={sw * 0.45} clipPath={`url(#faceClip_${uid})`}>
            <path d="M132,168 L146,172 L144,216 L134,222 Z" />
            <path d="M268,168 L254,172 L256,216 L266,222 Z" />
          </g>
        )}
        {fh === 'bigode_fino' && (
          <path
            d={`M200,${my - 8} C190,${my - 10} 181,${my - 6} 174,${my - 1} C182,${my - 2.8} 191,${my - 4.8} 200,${my - 4.4} C209,${my - 4.8} 218,${my - 2.8} 226,${my - 1} C219,${my - 6} 210,${my - 10} 200,${my - 8} Z`}
            fill={col}
            stroke={ink}
            strokeWidth={sw * 0.4}
          />
        )}
        {fh === 'bigode_cheio' && (
          <g>
            <path
              d={`M200,${my - 10} C186,${my - 12} 175,${my - 4} 171,${my + 4} C181,${my + 2} 191,${my - 2} 200,${my - 2} C209,${my - 2} 219,${my + 2} 229,${my + 4} C225,${my - 4} 214,${my - 12} 200,${my - 10} Z`}
              fill={col}
              stroke={ink}
              strokeWidth={sw * 0.55}
              strokeLinejoin="round"
            />
            <path
              d={`M188,${my - 7} L182,${my} M194,${my - 8} L190,${my - 2} M212,${my - 7} L218,${my} M206,${my - 8} L210,${my - 2}`}
              stroke={hi}
              strokeWidth="0.9"
              opacity="0.35"
            />
          </g>
        )}
        {fh === 'cavanhaque' && (
          <g fill={col} stroke={ink} strokeWidth={sw * 0.5} strokeLinejoin="round">
            <path d={`M200,${my - 9} C188,${my - 10} 178,${my - 4} 176,${my + 2} C184,${my - 1} 192,${my - 3} 200,${my - 3} C208,${my - 3} 216,${my - 1} 224,${my + 2} C222,${my - 4} 212,${my - 10} 200,${my - 9} Z`} />
            <path d={`M184,${my + 10} C188,${my + 14} 212,${my + 14} 216,${my + 10} C215,${cy - 2} 208,${cy + 4} 200,${cy + 5} C192,${cy + 4} 185,${cy - 2} 184,${my + 10} Z`} />
            <path d={`M196,${my + 7} L204,${my + 7} L202,${my + 13} L198,${my + 13} Z`} stroke="none" />
          </g>
        )}
        {fh === 'mosqueteiro' && (
          <g fill={col} stroke={ink} strokeWidth={sw * 0.45} strokeLinejoin="round">
            <path d={`M200,${my - 9} C189,${my - 11} 177,${my - 4} 166,${my - 5} C174,${my + 1} 189,${my - 3} 200,${my - 3} C211,${my - 3} 226,${my + 1} 234,${my - 5} C223,${my - 4} 211,${my - 11} 200,${my - 9} Z`} />
            <path d={`M194,${my + 7} L206,${my + 7} L200,${cy + 7} Z`} />
          </g>
        )}
        {fh === 'barba_curta' && (
          <g>
            <path
              d={`M136,184 L145,190 C148,216 164,226 180,226 C188,220 212,220 220,226 C236,226 252,216 255,190 L264,184 C264,206 ${200 + jx + 2},${jy + 2} ${200 + jx},${jy + 5} C${200 + jx - 10},${cy - 4} 216,${cy + 4} 200,${cy + 5} C184,${cy + 4} ${200 - jx + 10},${cy - 4} ${200 - jx},${jy + 5} C${200 - jx - 2},${jy + 2} 136,206 136,184 Z`}
              fill={col}
              stroke={ink}
              strokeWidth={sw * 0.65}
              strokeLinejoin="round"
            />
            {/* Sculpted organic mouth window with natural soul-patch dip */}
            <path
              d={`M181,${my + 1} C183,${my - 5} 217,${my - 5} 219,${my + 1} C216,${my + 8.5} 207,${my + 10.5} 204,${my + 7.5} L200,${my + 6.8} L196,${my + 7.5} C193,${my + 10.5} 184,${my + 8.5} 181,${my + 1} Z`}
              fill={`url(#skinGrad_${uid})`}
            />
            {/* Mustache bridge */}
            <path
              d={`M200,${my - 9.5} C187,${my - 11} 177,${my - 4} 175,${my + 2.5} C184,${my - 1.2} 192,${my - 3.2} 200,${my - 3.0} C208,${my - 3.2} 216,${my - 1.2} 225,${my + 2.5} C223,${my - 4} 213,${my - 11} 200,${my - 9.5} Z`}
              fill={col}
            />
            {/* Delicate soul patch right beneath lower lip */}
            <path d={`M196.5,${my + 6.5} L203.5,${my + 6.5} L202,${my + 12.5} L198,${my + 12.5} Z`} fill={col} />
            {/* Directional beard texture */}
            <path
              d={`M156,224 L162,240 M170,236 L176,252 M186,244 L190,257 M200,245 L200,258 M214,244 L210,257 M230,236 L224,252 M244,224 L238,240`}
              stroke={deep}
              strokeWidth="1.05"
              opacity="0.48"
            />
            <path
              d={`M166,232 L171,246 M192,244 L194,254 M222,238 L218,249`}
              stroke={hi}
              strokeWidth="0.9"
              opacity="0.28"
            />
          </g>
        )}
        {fh === 'barba_cheia' && (
          <g>
            <path
              d={`M135,182 L147,190 C152,216 168,225 184,224 Q200,220 216,224 C232,225 248,216 253,190 L265,182 C268,210 264,234 252,250 C238,268 219,278 200,279 C181,278 162,268 148,250 C136,234 132,210 135,182 Z`}
              fill={col}
              stroke={ink}
              strokeWidth={sw * 0.8}
              strokeLinejoin="round"
            />
            <path
              d="M150,244 C164,264 182,273 200,274 C218,273 236,264 250,244 C238,269 218,278 200,279 C182,278 162,269 150,244 Z"
              fill={deep}
              opacity="0.45"
            />
            <ellipse cx="200" cy={my + 1} rx="16.5" ry="7.5" fill={skin.base} />
            <path
              d={`M200,${my - 10} C185,${my - 12} 174,${my - 4} 172,${my + 4} C182,${my} 192,${my - 2.5} 200,${my - 2.5} C208,${my - 2.5} 218,${my} 228,${my + 4} C226,${my - 4} 215,${my - 12} 200,${my - 10} Z`}
              fill={col}
              stroke={ink}
              strokeWidth={sw * 0.4}
            />
            <path
              d="M152,226 C154,244 162,258 172,266 M172,240 C174,256 180,268 188,274 M200,246 L200,275 M228,240 C226,256 220,268 212,274 M248,226 C246,244 238,258 228,266"
              fill="none"
              stroke={deep}
              strokeWidth="1.2"
              opacity="0.52"
            />
          </g>
        )}
        {fh === 'barba_pontuda' && (
          <g>
            <path
              d={`M136,184 L146,192 C152,218 168,226 184,225 Q200,221 216,225 C232,226 248,218 254,192 L264,184 C264,212 256,236 240,252 L200,282 L160,252 C144,236 136,212 136,184 Z`}
              fill={col}
              stroke={ink}
              strokeWidth={sw * 0.78}
              strokeLinejoin="round"
            />
            <path
              d={`M182,${my + 1} C184,${my - 4.5} 216,${my - 4.5} 218,${my + 1} C215,${my + 7.5} 206,${my + 9.2} 203.5,${my + 6.5} L196.5,${my + 6.5} C194,${my + 9.2} 185,${my + 7.5} 182,${my + 1} Z`}
              fill={`url(#skinGrad_${uid})`}
            />
            <path
              d={`M200,${my - 10} C186,${my - 12} 175,${my - 4} 173,${my + 3} C183,${my - 1} 192,${my - 3} 200,${my - 3} C208,${my - 3} 217,${my - 1} 227,${my + 3} C225,${my - 4} 214,${my - 12} 200,${my - 10} Z`}
              fill={col}
            />
            <path d={`M196.5,${my + 6} L203.5,${my + 6} L202,${my + 12} L198,${my + 12} Z`} fill={col} />
            <path
              d="M168,242 L192,272 M200,246 L200,278 M232,242 L208,272"
              stroke={hi}
              strokeWidth="1"
              opacity="0.32"
            />
          </g>
        )}
        {fh === 'barba_lenhador' && (
          <g>
            <path
              d={`M133,180 L147,192 C154,216 170,224 185,223 Q200,219 215,223 C230,224 246,216 253,192 L267,180 C274,216 270,250 254,274 C236,296 218,304 200,305 C182,304 164,296 146,274 C130,250 126,216 133,180 Z`}
              fill={col}
              stroke={ink}
              strokeWidth={sw * 0.85}
              strokeLinejoin="round"
            />
            <ellipse cx="200" cy={my + 1} rx="15" ry="6.5" fill={skin.base} />
            <path
              d={`M200,${my - 11} C183,${my - 13} 171,${my - 3} 168,${my + 6} C180,${my + 2} 191,${my - 2} 200,${my - 2} C209,${my - 2} 220,${my + 2} 232,${my + 6} C229,${my - 3} 217,${my - 13} 200,${my - 11} Z`}
              fill={col}
              stroke={ink}
              strokeWidth={sw * 0.45}
            />
            <path
              d="M148,236 C150,262 162,282 178,294 M172,248 C174,272 182,290 192,298 M200,248 L200,301 M228,248 C226,272 218,290 208,298 M252,236 C250,262 238,282 222,294"
              fill="none"
              stroke={deep}
              strokeWidth="1.35"
              opacity="0.52"
            />
          </g>
        )}
        {fh === 'tranca_barba' && (
          <g>
            <path
              d={`M134,182 L147,192 C154,216 170,224 185,223 Q200,219 215,223 C230,224 246,216 253,192 L266,182 C270,214 264,244 246,262 C230,276 218,282 214,282 L212,318 L200,334 L188,318 L186,282 C182,282 170,276 154,262 C136,244 130,214 134,182 Z`}
              fill={col}
              stroke={ink}
              strokeWidth={sw * 0.8}
              strokeLinejoin="round"
            />
            <path
              d="M188,286 L212,298 M212,286 L188,298 M188,302 L212,314 M212,302 L188,314"
              stroke={deep}
              strokeWidth="1.6"
              opacity="0.7"
            />
            {/* Norse gold beard rings */}
            <rect x="184" y="278" width="32" height="6" rx="2" fill="#d4ad55" stroke="#5c4314" strokeWidth="1" />
            <rect x="187" y="313" width="26" height="5" rx="2" fill="#d4ad55" stroke="#5c4314" strokeWidth="1" />
            <ellipse cx="200" cy={my + 1} rx="15" ry="6.5" fill={skin.base} />
            <path
              d={`M200,${my - 11} C183,${my - 13} 171,${my - 3} 168,${my + 6} C180,${my + 2} 191,${my - 2} 200,${my - 2} C209,${my - 2} 220,${my + 2} 232,${my + 6} C229,${my - 3} 217,${my - 13} 200,${my - 11} Z`}
              fill={col}
              stroke={ink}
              strokeWidth={sw * 0.45}
            />
          </g>
        )}
      </g>
    );
  };

  // --- Sculpted Lips & Mouths (20 styles) ---
  const renderMouth = () => {
    const m = c.mouth;
    const isStrongLip = m === 'batom' || m === 'sereno_labios';
    const upperOp = isStrongLip ? 0.94 : clamp(0.45 + lipIntensity * 0.5, 0.35, 0.94);
    const lowerOp = isStrongLip ? 0.88 : clamp(0.38 + lipIntensity * 0.48, 0.28, 0.88);
    const glossOp = isStrongLip ? 0.72 : clamp(0.22 + lipIntensity * 0.42, 0.16, 0.65);

    const underShadow = (w: number, y = 7.4) => (
      <path
        d={`M${-w},${y} Q0,${y + 2.8} ${w},${y} Q0,${y + 0.9} ${-w},${y} Z`}
        fill={skin.deepAO}
        opacity="0.34"
      />
    );

    const drawClosedLips = (
      lx: number,
      ly: number,
      rx: number,
      ry: number,
      midY: number,
      uH: number,
      lH: number
    ) => (
      <g>
        {underShadow((rx - lx) * 0.28, midY + lH + 2.2)}
        {/* Upper lip with sculpted Cupid's bow */}
        <path
          d={`M${lx},${ly} C${lx * 0.48},${midY - uH * 1.15} ${lx * 0.16},${midY - uH * 1.05} 0,${midY - uH * 0.65} C${rx * 0.16},${midY - uH * 1.05} ${rx * 0.48},${midY - uH * 1.15} ${rx},${ry} Q0,${midY + 0.8} ${lx},${ly} Z`}
          fill={lipUpper}
          opacity={upperOp}
        />
        {/* Lower lip cushion */}
        <path
          d={`M${lx * 0.86},${ly + 0.4} Q0,${midY + 0.8} ${rx * 0.86},${ry + 0.4} C${rx * 0.48},${midY + lH * 1.1} ${lx * 0.48},${midY + lH * 1.1} ${lx * 0.86},${ly + 0.4} Z`}
          fill={lipLower}
          opacity={lowerOp}
        />
        {/* Subtle lower lip specular gloss */}
        <ellipse
          cx={light.x < 0 ? -2.2 : light.x > 0 ? 2.2 : 0}
          cy={midY + lH * 0.56}
          rx={Math.max(2.6, (rx - lx) * 0.14)}
          ry={Math.max(0.85, lH * 0.24)}
          fill={lipGloss}
          opacity={glossOp}
        />
        {/* Tapered lip parting line + dark corner commissures */}
        <path
          d={`M${lx},${ly} Q${lx * 0.35},${midY + 0.5} 0,${midY + 0.9} Q${rx * 0.35},${midY + 0.5} ${rx},${ry}`}
          fill="none"
          stroke={lipLine}
          strokeWidth={Math.max(0.95, sw * 0.72)}
          strokeLinecap="round"
        />
        <circle cx={lx} cy={ly} r="1.05" fill={lipLine} opacity="0.72" />
        <circle cx={rx} cy={ry} r="1.05" fill={lipLine} opacity="0.72" />
      </g>
    );

    return (
      <g transform={`translate(200,${mouthY}) scale(${mouthScale})`}>
        {m === 'meio_sorriso' && drawClosedLips(-14.5, -0.4, 15.5, -2.2, 0.8, 4.0, 5.2)}
        {m === 'sorriso' && drawClosedLips(-16.5, -2.0, 16.5, -2.0, 1.8, 3.8, 5.0)}
        {m === 'confiante' && drawClosedLips(-14.0, 0.8, 17.5, -3.4, 0.2, 3.8, 4.8)}
        {m === 'sereno_labios' && drawClosedLips(-15.5, -0.3, 15.5, -0.3, 0.6, 5.2, 6.8)}
        {m === 'neutro' && drawClosedLips(-13.5, 0.2, 13.5, 0.2, 0.2, 3.6, 4.8)}
        {m === 'calmo' && drawClosedLips(-14.2, -0.8, 14.2, -0.8, 0.9, 4.0, 5.0)}
        {m === 'serio' && drawClosedLips(-14.5, 1.0, 14.5, 1.0, -0.2, 3.2, 4.4)}
        {m === 'determinado' && (
          <g>
            {drawClosedLips(-15.5, 1.2, 15.5, 0.8, -0.5, 2.8, 4.0)}
            <path d="M-16.5,0.6 L-15,2.2 M16.5,0.2 L15,1.8" stroke={skin.deepAO} strokeWidth="0.9" opacity="0.5" />
          </g>
        )}
        {m === 'ladino' && drawClosedLips(-11.5, 1.6, 17.5, -3.8, 0.4, 3.5, 4.8)}
        {m === 'batom' && (
          <g>
            {drawClosedLips(-16.0, -0.6, 16.0, -0.6, 0.7, 5.4, 6.6)}
            <path
              d="M-6,-3.8 Q-3,-5.4 0,-3.2 Q3,-5.4 6,-3.8"
              fill="none"
              stroke={skin.highlight}
              strokeWidth="0.9"
              opacity="0.55"
            />
          </g>
        )}
        {m === 'triste' && drawClosedLips(-13.5, 2.8, 13.5, 2.8, -1.2, 3.8, 5.2)}
        {m === 'beicinho' && drawClosedLips(-10.5, 1.4, 10.5, 1.4, -0.8, 4.8, 6.8)}
        {m === 'aberto' && (
          <g>
            {underShadow(9, 12.2)}
            <path
              d="M-16,-2.2 Q0,1.2 16,-2.2 C13.5,8.2 7.5,11.2 0,11.2 C-7.5,11.2 -13.5,8.2 -16,-2.2 Z"
              fill="#42171d"
              stroke={lipLine}
              strokeWidth={Math.max(0.9, sw * 0.65)}
            />
            {/* Upper teeth arch */}
            <path d="M-13.5,-1.5 Q0,1.0 13.5,-1.5 L11.5,2.4 Q0,3.8 -11.5,2.4 Z" fill="#f5f2eb" />
            {/* Tongue cushion */}
            <ellipse cx="0" cy="8.2" rx="8.2" ry="3.4" fill="#b85a62" opacity="0.82" />
            {/* Upper & lower lip frame */}
            <path
              d="M-16,-2.2 C-8,-6.2 -3,-5.5 0,-3.8 C3,-5.5 8,-6.2 16,-2.2 Q0,0.4 -16,-2.2 Z"
              fill={lipUpper}
              opacity={upperOp}
            />
            <path
              d="M-10.5,9.5 Q0,13.6 10.5,9.5 Q0,11.2 -10.5,9.5 Z"
              fill={lipLower}
              opacity={lowerOp}
            />
          </g>
        )}
        {m === 'risada' && (
          <g>
            {underShadow(10, 14.5)}
            <path
              d="M-18.5,-3.2 Q0,0.6 18.5,-3.2 C16,10.5 9,13.8 0,13.8 C-9,13.8 -16,10.5 -18.5,-3.2 Z"
              fill="#381218"
              stroke={lipLine}
              strokeWidth={Math.max(0.95, sw * 0.68)}
            />
            <path d="M-16,-2.4 Q0,0.4 16,-2.4 L14,2.8 Q0,4.2 -14,2.8 Z" fill="#f7f4ee" />
            <path d="M-9,10.4 Q0,6.2 9,10.4 Q0,13.6 -9,10.4 Z" fill="#c2636b" />
            <path
              d="M-18.5,-3.2 C-9,-6.8 -3,-5.8 0,-4.4 C3,-5.8 9,-6.8 18.5,-3.2 Q0,-0.4 -18.5,-3.2 Z"
              fill={lipUpper}
              opacity={upperOp}
            />
          </g>
        )}
        {m === 'presa' && (
          <g>
            {drawClosedLips(-14.5, -0.6, 16.5, -2.6, 0.8, 3.8, 5.0)}
            <polygon
              points="7.2,-0.2 10.8,-0.8 9.2,4.4"
              fill="#f8f6f0"
              stroke={lipLine}
              strokeWidth="0.65"
              strokeLinejoin="round"
            />
          </g>
        )}
        {m === 'surpreso' && (
          <g>
            {underShadow(5.5, 9.6)}
            <ellipse cx="0" cy="2.2" rx="6.8" ry="6.8" fill={lipUpper} opacity={upperOp * 0.85} />
            <ellipse cx="0" cy="2.2" rx="4.6" ry="4.8" fill="#42171d" stroke={lipLine} strokeWidth="0.9" />
            <ellipse cx="0" cy="4.8" rx="3.2" ry="1.8" fill="#b85a62" opacity="0.7" />
          </g>
        )}
        {m === 'gato' && (
          <g>
            {underShadow(7, 6.8)}
            <path
              d="M-13,-0.5 Q-6.5,4.2 0,-0.4 Q6.5,4.2 13,-0.5"
              fill="none"
              stroke={lipLine}
              strokeWidth={Math.max(1.1, sw * 0.82)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <ellipse cx="0" cy="3.8" rx="4.6" ry="2.2" fill={lipLower} opacity={lowerOp * 0.72} />
          </g>
        )}
        {m === 'lingua' && (
          <g>
            {drawClosedLips(-14.5, -1.0, 14.5, -1.0, 1.2, 3.6, 4.4)}
            <path
              d="M-5.5,1.2 C-6,8.2 -3.2,11.2 0.4,11.2 C4.2,11.2 6.8,8.0 6.2,1.0 Z"
              fill="#cf6b76"
              stroke={lipLine}
              strokeWidth="0.85"
            />
            <line x1="0.4" y1="2.2" x2="0.4" y2="8.2" stroke="#8f3845" strokeWidth="0.8" opacity="0.6" />
          </g>
        )}
        {m === 'ondulado' && (
          <g>
            {underShadow(7, 6.2)}
            <path
              d="M-14,1.2 Q-7,-2.2 0,1.2 Q7,4.2 14,0.4"
              fill="none"
              stroke={lipLine}
              strokeWidth={Math.max(1.05, sw * 0.78)}
              strokeLinecap="round"
            />
          </g>
        )}
        {m === 'assobio' && (
          <g>
            {underShadow(4.5, 7.2)}
            <ellipse cx="0" cy="1.2" rx="5.5" ry="4.4" fill={lipLower} opacity={upperOp} />
            <circle cx="0" cy="1.2" r="2.6" fill="#42171d" stroke={lipLine} strokeWidth="0.8" />
            <circle cx="-1.8" cy="3.2" r="0.85" fill={lipGloss} opacity={glossOp} />
          </g>
        )}
      </g>
    );
  };

  // --- Primary Face Marks (19 styles; vitiligo already rendered inside faceClip) ---
  const renderFaceMarks = () => {
    const fm = c.faceMark;
    if (!fm || fm === 'nenhum' || fm === 'vitiligo') return null;
    const col = c.faceMarkColor || '#e8c78b';
    const scarCore = mixHex(skin.sss, '#9c4549', 0.48);
    const scarHi = shiftColor(c.skinColor, 2, -10, 14);

    switch (fm) {
      case 'sardas':
        return (
          <g fill={mixHex(skin.deepAO, '#7a4424', 0.55)} opacity="0.58">
            {[
              [154, 198, 1.2], [161, 202, 1.0], [168, 199, 1.3], [158, 207, 0.9], [174, 204, 1.0],
              [184, 202, 0.9], [193, 200, 1.0], [200, 203, 0.9], [208, 200, 1.1], [216, 203, 0.9],
              [226, 204, 1.0], [232, 199, 1.3], [239, 202, 1.0], [246, 198, 1.2], [242, 207, 0.9],
            ].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} />
            ))}
          </g>
        );
      case 'cicatriz_olho':
        return (
          <g strokeLinecap="round" fill="none">
            <path d={`M${eyeRx - 6},${browY - 12} Q${eyeRx + 2},${eyeY + 2} ${eyeRx + 9},${eyeY + 26}`} stroke={scarHi} strokeWidth="3.6" opacity="0.55" />
            <path d={`M${eyeRx - 6},${browY - 12} Q${eyeRx + 2},${eyeY + 2} ${eyeRx + 9},${eyeY + 26}`} stroke={scarCore} strokeWidth="1.9" opacity="0.88" />
          </g>
        );
      case 'cicatriz_nariz':
        return (
          <g strokeLinecap="round" fill="none">
            <path d={`M186,${noseY - 10} Q200,${noseY - 13} 215,${noseY - 8}`} stroke={scarHi} strokeWidth="3.4" opacity="0.55" />
            <path d={`M186,${noseY - 10} Q200,${noseY - 13} 215,${noseY - 8}`} stroke={scarCore} strokeWidth="1.7" opacity="0.86" />
          </g>
        );
      case 'cicatriz_labio':
        return (
          <g strokeLinecap="round" fill="none">
            <path d={`M208,${mouthY - 9} L205,${mouthY + 11}`} stroke={scarHi} strokeWidth="3.0" opacity="0.58" />
            <path d={`M208,${mouthY - 9} L205,${mouthY + 11}`} stroke={scarCore} strokeWidth="1.5" opacity="0.88" />
          </g>
        );
      case 'cicatriz_bochecha':
        return (
          <g strokeLinecap="round" fill="none">
            <path d={`M${eyeLx - 18},${eyeY + 18} Q${eyeLx - 2},${eyeY + 26} ${eyeLx + 10},${eyeY + 34}`} stroke={scarHi} strokeWidth="3.2" opacity="0.52" />
            <path d={`M${eyeLx - 18},${eyeY + 18} Q${eyeLx - 2},${eyeY + 26} ${eyeLx + 10},${eyeY + 34}`} stroke={scarCore} strokeWidth="1.65" opacity="0.88" />
          </g>
        );
      case 'cicatriz_x':
        return (
          <g strokeLinecap="round" fill="none">
            <path d={`M${eyeLx - 14},${eyeY + 16} L${eyeLx - 1},${eyeY + 29} M${eyeLx - 1},${eyeY + 16} L${eyeLx - 14},${eyeY + 29}`} stroke={scarHi} strokeWidth="3.0" opacity="0.5" />
            <path d={`M${eyeLx - 14},${eyeY + 16} L${eyeLx - 1},${eyeY + 29} M${eyeLx - 1},${eyeY + 16} L${eyeLx - 14},${eyeY + 29}`} stroke={scarCore} strokeWidth="1.5" opacity="0.88" />
          </g>
        );
      case 'bandaid':
        return (
          <g transform={`translate(200,${noseY - 8}) rotate(-6)`}>
            <rect x="-15" y="-5" width="30" height="10" rx="4.5" fill="#e9cfb4" stroke={skin.ink} strokeWidth="0.95" />
            <rect x="-6" y="-4" width="12" height="8" rx="1.5" fill="#f4e6d7" />
            {[-11, -9, 9, 11].map((x) => (
              <circle key={x} cx={x} cy="0" r="0.7" fill="#a88868" />
            ))}
          </g>
        );
      case 'pinta_olho':
        return <circle cx={eyeRx + 6} cy={eyeY + 13} r="1.7" fill={skin.ink} opacity="0.88" />;
      case 'pinta_boca':
        return <circle cx="182" cy={mouthY + 6} r="1.7" fill={skin.ink} opacity="0.88" />;
      case 'runas':
        return (
          <g stroke={col} fill="none" strokeWidth="1.35" strokeLinecap="round" opacity="0.88">
            <path d="M200,136 L195,146 L200,156 L205,146 Z" />
            <circle cx="200" cy="146" r="1.4" fill={col} stroke="none" />
            <path d={`M${eyeLx - 16},${eyeY + 16} L${eyeLx - 6},${eyeY + 22} L${eyeLx - 14},${eyeY + 29}`} />
            <path d={`M${eyeRx + 16},${eyeY + 16} L${eyeRx + 6},${eyeY + 22} L${eyeRx + 14},${eyeY + 29}`} />
          </g>
        );
      case 'lua_testa':
        return (
          <path
            d="M204,137 A9,9 0 1 0 204,154 A6.5,6.5 0 1 1 204,137 Z"
            fill={col}
            opacity="0.92"
          />
        );
      case 'olho_terceiro':
        return (
          <g transform="translate(200,146)">
            <path d="M-11,0 Q0,-8 11,0 Q0,8 -11,0 Z" fill="#f7f4ef" stroke={skin.ink} strokeWidth="1.3" />
            <circle cx="0" cy="0" r="4.2" fill={col} />
            <ellipse cx="0" cy="0" rx="1.4" ry="3.2" fill="#0b0e17" />
            <circle cx="-1.3" cy="-1.3" r="1.0" fill="#ffffff" />
          </g>
        );
      case 'escamas':
        return (
          <g fill="none" stroke={col} strokeWidth="1.15" opacity="0.65" clipPath={`url(#faceClip_${uid})`}>
            {[0, 1, 2].map((r) =>
              [0, 1, 2].map((k) => (
                <path
                  key={`l${r}${k}`}
                  d={`M${142 + k * 8 + (r % 2) * 4},${194 + r * 7} A4.2,4.2 0 0 0 ${150 + k * 8 + (r % 2) * 4},${194 + r * 7}`}
                />
              ))
            )}
            {[0, 1, 2].map((r) =>
              [0, 1, 2].map((k) => (
                <path
                  key={`r${r}${k}`}
                  d={`M${258 - k * 8 - (r % 2) * 4},${194 + r * 7} A4.2,4.2 0 0 1 ${250 - k * 8 - (r % 2) * 4},${194 + r * 7}`}
                />
              ))
            )}
          </g>
        );
      case 'rachaduras':
        return (
          <g fill="none" stroke={col} strokeWidth="1.3" strokeLinecap="round" opacity="0.82">
            <path d={`M${eyeRx + 16},${eyeY - 18} L${eyeRx + 9},${eyeY - 6} L${eyeRx + 14},${eyeY + 8} L${eyeRx + 6},${eyeY + 24}`} />
            <path d={`M${eyeRx + 9},${eyeY - 6} L${eyeRx + 20},${eyeY + 1}`} strokeWidth="0.9" />
            <path d={`M156,144 L164,156 L160,168`} strokeWidth="0.95" opacity="0.65" />
          </g>
        );
      case 'coracao_bochecha':
        return (
          <path
            d={`M${eyeRx + 12},${eyeY + 24} C${eyeRx + 6},${eyeY + 19} ${eyeRx + 7},${eyeY + 13} ${eyeRx + 12},${eyeY + 17} C${eyeRx + 17},${eyeY + 13} ${eyeRx + 18},${eyeY + 19} ${eyeRx + 12},${eyeY + 24} Z`}
            fill={col}
            opacity="0.86"
          />
        );
      case 'estrela_bochecha':
        return (
          <polygon
            points={Array.from({ length: 10 }, (_, i) => {
              const a = (i * Math.PI) / 5 - Math.PI / 2;
              const r = i % 2 === 0 ? 5.6 : 2.5;
              return `${eyeRx + 12 + Math.cos(a) * r},${eyeY + 19 + Math.sin(a) * r}`;
            }).join(' ')}
            fill={col}
            opacity="0.88"
          />
        );
      case 'lagrimas':
        return (
          <g fill="#bae6fd" opacity="0.78">
            <path d={`M${eyeLx + 6},${eyeY + 7} C${eyeLx + 4},${eyeY + 16} ${eyeLx + 2},${eyeY + 24} ${eyeLx + 6},${eyeY + 26} C${eyeLx + 10},${eyeY + 24} ${eyeLx + 8},${eyeY + 16} ${eyeLx + 6},${eyeY + 7} Z`} />
            <path d={`M${eyeRx - 6},${eyeY + 7} C${eyeRx - 8},${eyeY + 15} ${eyeRx - 10},${eyeY + 21} ${eyeRx - 6},${eyeY + 23} C${eyeRx - 2},${eyeY + 21} ${eyeRx - 4},${eyeY + 15} ${eyeRx - 6},${eyeY + 7} Z`} />
            <circle cx={eyeLx + 5} cy={eyeY + 21} r="1.2" fill="#ffffff" opacity="0.85" />
            <circle cx={eyeRx - 7} cy={eyeY + 18} r="1.1" fill="#ffffff" opacity="0.85" />
          </g>
        );
      default:
        return null;
    }
  };

  // --- Secondary Stackable Face Details (freckles, beauty marks, piercings) ---
  // Note: pinta_pescoco & tatuagem_pescoco render on neck inside avatarOutfit.tsx; rubor_nariz renders inside faceClip
  const renderFaceDetails = () => {
    const fd = c.faceDetail;
    if (!fd || fd === 'nenhum' || fd === 'rubor_nariz' || fd === 'pinta_pescoco' || fd === 'tatuagem_pescoco') {
      return null;
    }
    const metal = '#d8dfe8';
    const metalDk = '#525f75';
    const fCol = c.faceDetailColor || mixHex(skin.deepAO, '#7a4424', 0.55);

    switch (fd) {
      case 'sardas_leves':
        return (
          <g fill={fCol} opacity="0.46">
            {[
              [158, 199, 1.0], [166, 203, 0.9], [174, 200, 1.0], [194, 201, 0.85], [205, 201, 0.85],
              [226, 200, 1.0], [234, 203, 0.9], [242, 199, 1.0],
            ].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} />
            ))}
          </g>
        );
      case 'sardas_intensas':
        return (
          <g fill={fCol} opacity="0.62">
            {[
              [149, 196, 1.1], [154, 202, 1.2], [160, 197, 0.9], [165, 205, 1.1], [171, 200, 1.2],
              [177, 206, 0.9], [184, 201, 1.0], [192, 199, 1.1], [198, 203, 0.95], [203, 198, 1.0],
              [209, 202, 1.1], [216, 200, 0.95], [223, 206, 0.9], [229, 200, 1.2], [235, 205, 1.1],
              [240, 197, 0.9], [246, 202, 1.2], [251, 196, 1.1], [156, 211, 0.85], [244, 211, 0.85],
            ].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} />
            ))}
          </g>
        );
      case 'pinta_olho':
        return <circle cx={eyeLx - 6} cy={eyeY + 12} r="1.65" fill={skin.ink} opacity="0.88" />;
      case 'pinta_boca':
        return <circle cx="218" cy={mouthY + 5} r="1.65" fill={skin.ink} opacity="0.88" />;
      case 'piercing_nariz':
        return (
          <g>
            <circle cx={206.5} cy={noseY - 0.8} r="1.7" fill={metal} stroke={metalDk} strokeWidth="0.55" />
            <circle cx={206.1} cy={noseY - 1.2} r="0.55" fill="#ffffff" />
          </g>
        );
      case 'piercing_septo':
        return (
          <path
            d={`M196.8,${noseY + 1.8} A3.4,3.4 0 1 0 203.2,${noseY + 1.8}`}
            fill="none"
            stroke={c.earringsColor || '#d4ad55'}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        );
      case 'piercing_sobrancelha':
        return (
          <g fill={metal} stroke={metalDk} strokeWidth="0.5">
            <line x1={eyeRx + 14} y1={browY - 5} x2={eyeRx + 12} y2={browY + 4} stroke={metalDk} strokeWidth="1.4" />
            <circle cx={eyeRx + 14} cy={browY - 5} r="1.5" />
            <circle cx={eyeRx + 12} cy={browY + 4} r="1.5" />
          </g>
        );
      case 'piercing_labio':
        return (
          <g>
            <path
              d={`M208,${mouthY + 1.5} C210,${mouthY + 4.5} 210,${mouthY + 8.2} 207.5,${mouthY + 8.8}`}
              fill="none"
              stroke={metal}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <circle cx="208.5" cy={mouthY + 6.8} r="1.1" fill="#ffffff" opacity="0.8" />
          </g>
        );
      default:
        return null;
    }
  };

  // Camera + pose transform chain
  const cameraTransform = [
    `translate(200, ${200 + camY})`,
    `scale(${flipX ? -zoom : zoom}, ${zoom})`,
    'translate(-200, -200)',
  ].join(' ');

  const headTransform = [
    `translate(${200 + poseMeta.headX}, ${196 + poseMeta.headY})`,
    `rotate(${poseMeta.headTilt})`,
    `scale(${c.headScale ?? 1})`,
    'translate(-200, -196)',
  ].join(' ');

  const bodyScaleTransform =
    (c.bodyScale ?? 1) !== 1
      ? `translate(200, 320) scale(${c.bodyScale}) translate(-200, -320)`
      : undefined;

  const isFullBody = Boolean(c.fullBody);

  const buildLayerTransform = (key: string, px: number, py: number): string | undefined => {
    const t = c.layerTransforms?.[key];
    if (!t) return undefined;
    const dx = clamp(t.dx ?? 0, -60, 60);
    const dy = clamp(t.dy ?? 0, -60, 60);
    const sc = clamp(t.scale ?? 1, 0.4, 1.8);
    const rot = clamp(t.rotate ?? 0, -90, 90);
    const sk = clamp(t.skewX ?? 0, -45, 45);
    const mir = Boolean(t.mirror);
    if (dx === 0 && dy === 0 && sc === 1 && rot === 0 && sk === 0 && !mir) return undefined;
    return [
      `translate(${px + dx}, ${py + dy})`,
      rot ? `rotate(${rot})` : '',
      sk ? `skewX(${sk})` : '',
      `scale(${mir ? -sc : sc}, ${sc})`,
      `translate(${-px}, ${-py})`,
    ]
      .filter(Boolean)
      .join(' ');
  };

  const xfHair = buildLayerTransform('cabelo', 200, 145);
  const xfEyes = buildLayerTransform('olhos', 200, eyeY);
  const xfAccessories = buildLayerTransform('acessorios', 200, 210);
  const xfHeadgear = buildLayerTransform('chapeu', 200, 115);
  const xfGlasses = buildLayerTransform('oculos', 200, eyeY);
  const xfMouth = buildLayerTransform('boca', 200, mouthY);

  return (
    <svg
      ref={svgRef}
      viewBox={isFullBody ? AVATAR_ANCHORS.fullBodyViewBox : AVATAR_ANCHORS.bustViewBox}
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={name ? `Retrato de ${name}` : 'Retrato do personagem'}
    >
      <defs>
        {/* Backdrop linear gradient */}
        <linearGradient id={`bgGrad_${uid}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor={c.backdropColorA} />
          <stop offset="100%" stopColor={c.backdropColorB} />
        </linearGradient>

        {/* Radial dark vignette */}
        <radialGradient id={`vig_${uid}`} cx="50%" cy="46%" r="64%">
          <stop offset="48%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#040509" stopOpacity="0.82" />
        </radialGradient>

        {/* Soft glow / blur filters */}
        <filter id={`softBlur_${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="6.5" />
        </filter>
        <filter id={`softFace_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={isSuave ? '4.8' : '3.2'} />
        </filter>
        <filter id={`rimGlow_${uid}`} x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>

        {/* Directional semi-realistic skin gradients */}
        <linearGradient
          id={`skinGrad_${uid}`}
          x1={light.grad.x1}
          y1={light.grad.y1}
          x2={light.grad.x2}
          y2={light.grad.y2}
        >
          <stop offset="0%" stopColor={skin.highlight} />
          <stop offset="42%" stopColor={skin.base} />
          <stop offset="86%" stopColor={skin.midShade} />
          <stop offset="100%" stopColor={mixHex(skin.midShade, skin.sss, 0.35)} />
        </linearGradient>

        <linearGradient id={`skinNeckGrad_${uid}`} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor={skin.midShade} />
          <stop offset="38%" stopColor={skin.base} />
          <stop offset="86%" stopColor={skin.base} />
          <stop offset="100%" stopColor={skin.midShade} />
        </linearGradient>

        {/* Multi-stop hair gradients (front & back depth separation) */}
        <linearGradient id={`hairGrad_${uid}`} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor={hair.root} />
          <stop offset="28%" stopColor={hair.base} />
          <stop offset="68%" stopColor={c.hairUseGradient ? mixHex(hair.base, hair.tip, 0.45) : hair.base} />
          <stop offset="100%" stopColor={c.hairUseGradient ? hair.tip : hair.root} />
        </linearGradient>

        <linearGradient id={`hairBackGrad_${uid}`} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor={hair.deep} />
          <stop offset="36%" stopColor={hair.root} />
          <stop offset="100%" stopColor={c.hairUseGradient ? hair.tipShade : hair.deep} />
        </linearGradient>

        {/* Outfit fabric & brushed metallic armor gradients */}
        <linearGradient
          id={`outfitGrad_${uid}`}
          x1={light.grad.x1}
          y1={light.grad.y1}
          x2={light.grad.x2}
          y2={light.grad.y2}
        >
          <stop offset="0%" stopColor={outfit.highlight} />
          <stop offset="46%" stopColor={outfit.base} />
          <stop offset="100%" stopColor={outfit.shade} />
        </linearGradient>

        <linearGradient id={`metalGrad_${uid}`} x1="0.15" y1="0" x2="0.88" y2="1">
          <stop offset="0%" stopColor={outfit.shade} />
          <stop offset="26%" stopColor={mixHex(outfit.highlight, '#e2e8f0', 0.55)} />
          <stop offset="52%" stopColor={outfit.base} />
          <stop offset="76%" stopColor={mixHex(outfit.highlight, '#cbd5e1', 0.3)} />
          <stop offset="100%" stopColor={outfit.deep} />
        </linearGradient>

        {/* Warm cheek blush gradient */}
        <radialGradient id={`blush_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={c.blushColor || '#d96b6b'} stopOpacity="0.62" />
          <stop offset="55%" stopColor={c.blushColor || '#d96b6b'} stopOpacity="0.26" />
          <stop offset="100%" stopColor={c.blushColor || '#d96b6b'} stopOpacity="0" />
        </radialGradient>

        {/* Clip paths */}
        <clipPath id={`faceClip_${uid}`}>
          <path d={facePath} />
        </clipPath>
        <clipPath id={`rightHalf_${uid}`}>
          <rect x="200" y="0" width="200" height="400" />
        </clipPath>
        <clipPath id={`clipCircle_${uid}`}>
          <circle cx="200" cy="200" r="184" />
        </clipPath>
      </defs>

      <g clipPath={!isFullBody && isCircleFrame ? `url(#clipCircle_${uid})` : undefined}>
        {/* 1. Atmospheric backdrop */}
        {isFullBody && !transparent && (
          <rect x="0" y="0" width="400" height="700" fill={`url(#bgGrad_${uid})`} />
        )}
        {renderBackdrop(accCtx, transparent)}

        {/* 2. Character camera & pose root */}
        <g transform={cameraTransform}>
          <g transform={poseMeta.body || undefined}>
            {/* Back accessories (wings, tails, halos, mantles) */}
            <g transform={xfAccessories}>{renderBackAccessory(outfitCtx)}</g>

            {/* Back hair mass */}
            <g transform={headTransform}>
              <g transform={xfHair}>{renderHairBack(hairCtx)}</g>
            </g>

            {/* Full-body lower torso, arms, legs & footwear when enabled */}
            {isFullBody && (
              <g transform={bodyScaleTransform}>
                {renderFullBodyLower({ c, sw, uid })}
              </g>
            )}

            {/* Neck, collarbone, torso, outfit, necklace & collar */}
            <g transform={bodyScaleTransform}>
              {renderBodyAndOutfit(outfitCtx)}
              {/* Crisp cel-shading cast shadow under chin + subtle cartoon outfit fold accents */}
              <g pointerEvents="none">
                <path
                  d={`M176,${AVATAR_ANCHORS.neckTopY + 4} Q200,${chinBottomY + 18} 224,${AVATAR_ANCHORS.neckTopY + 4} C222,${AVATAR_ANCHORS.neckTopY + 20} 212,${AVATAR_ANCHORS.neckTopY + 26} 200,${AVATAR_ANCHORS.neckTopY + 27} C188,${AVATAR_ANCHORS.neckTopY + 26} 178,${AVATAR_ANCHORS.neckTopY + 20} 176,${AVATAR_ANCHORS.neckTopY + 4} Z`}
                  fill={skin.deepAO}
                  opacity={isHq ? 0.42 : 0.32}
                />
                <path
                  d="M148,342 Q162,354 156,374 M252,342 Q238,354 244,374"
                  fill="none"
                  stroke={outfit.deep}
                  strokeWidth={Math.max(1.4, sw * 0.72)}
                  strokeLinecap="round"
                  opacity="0.34"
                />
              </g>
            </g>

            {/* Head & face assembly */}
            <g transform={headTransform}>
              {/* Side ears & earrings */}
              {renderSideEars()}
              <g transform={xfAccessories}>{renderEarrings(accCtx)}</g>

              {/* Sculpted head base with uniform cartoon line-art */}
              <path
                d={facePath}
                fill={`url(#skinGrad_${uid})`}
                stroke={skin.ink}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Painted volume shading, SSS, orbital sockets, blush, vitiligo, bangs shadow & rim light */}
              {renderFaceShading()}

              {/* Age / expression planes */}
              {renderAgeDetails()}

              {/* Makeup */}
              {renderMakeup()}

              {/* Primary marks (scars, runes, freckles, etc.) & secondary stackable details */}
              {renderFaceMarks()}
              {renderFaceDetails()}

              {/* Semi-realistic layered eyes */}
              <g transform={xfEyes}>
                {renderEye('left')}
                {renderEye('right')}
              </g>

              {/* Tapered filled eyebrows */}
              {renderEyebrows()}

              {/* 3D-plane nose */}
              {renderNose()}

              {/* Facial hair (hugs jaw behind lips so mouth reads crisply) */}
              {renderFacialHair()}

              {/* Sculpted lips & mouth */}
              <g transform={xfMouth}>{renderMouth()}</g>

              {/* Face-framing side hair */}
              <g transform={xfHair}>{renderHairSide(hairCtx)}</g>

              {/* Glasses / visor / eyepatch / mask */}
              <g transform={xfGlasses}>{renderGlasses(accCtx)}</g>

              {/* Front hair & crown specular shine */}
              <g transform={xfHair}>{renderHairFront(hairCtx)}</g>

              {/* Ahoge hair tuft */}
              <g transform={xfHair}>{renderHairAhoge(hairCtx)}</g>

              {/* Crown-mounted animal ears */}
              {renderAnimalEars(hairCtx)}

              {/* Headgear (crowns, horns, hoods, hats, headphones) */}
              <g transform={xfHeadgear}>{renderHeadgear(accCtx)}</g>
            </g>

            {/* Foreground hand props / held weapons */}
            <g transform={bodyScaleTransform}>
              <g transform={xfAccessories}>{renderHandProp(outfitCtx)}</g>
            </g>
          </g>
        </g>

        {/* 3. Foreground atmospheric effects */}
        {renderEffect(accCtx)}
      </g>

      {/* 4. Frames, nameplate & speech bubble */}
      {renderFrameAndText(accCtx)}
    </svg>
  );
}
