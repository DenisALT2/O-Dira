import type { CharacterAvatarConfig } from '../../types/vault';
import { deriveMaterialRamp, deriveSkinRamp, mixHex } from '../../utils/avatarColors';

export interface FullBodyRenderCtx {
  c: CharacterAvatarConfig;
  sw: number;
  uid: string;
}

/**
 * Full-body anatomical geometry in unified 320×640 space (cx = 160, ~5.6 heads tall):
 * - Head: y 48..150 (102px)
 * - Neck & Torso: y 146..315 (~169px)
 * - Arms + drawn fingered hands: y 180..366 (hands reach mid-thigh!)
 * - Legs & grounded shoes: y 310..606 (~296px, ~46% of canvas)
 */
export function renderFullBodyLower({ c, sw, uid }: FullBodyRenderCtx) {
  if (!c.fullBody) return null;

  const skin = deriveSkinRamp(c.skinColor, c.skinShadeColor || undefined, c.outlineColor);
  const topMat = deriveMaterialRamp(c.outfitColor || '#2b3954', c.outlineColor);
  const botMat = deriveMaterialRamp(c.bottomColor || '#1e2433', c.outlineColor);
  const shoeMat = deriveMaterialRamp(c.shoesColor || '#14171f', c.outlineColor);
  const accent = c.outfitAccent || '#60a5fa';

  const bodyW =
    c.bodyType === 'esguio'
      ? 0.89
      : c.bodyType === 'atletico'
        ? 1.07
        : c.bodyType === 'robusto'
          ? 1.18
          : 1;

  const legScaleY = Math.max(0.86, Math.min(1.16, c.legHeight ?? 1));
  const pose = c.bodyPose || 'padrao';
  const bottom = c.bottomOutfit || 'calca_reta';
  const shoes = c.shoes || 'botas';

  const cx = 160;
  const waistY = 268;
  const hipY = 304;
  const crotchY = 322;
  const kneeY = 446;
  const ankleY = 564;
  const soleY = 602;

  const waistHalf = 26 * bodyW;
  const hipHalf = 35 * bodyW;
  const chestHalf = 33 * bodyW;
  const shoulderHalf = 56 * bodyW;

  const legSpread =
    pose === 'acao' ? 16 : pose === 'confiante' ? 9 : pose === 'cruzada' ? 3 : 6;
  const leftKneeX = cx - 17 * bodyW - legSpread * 0.45;
  const rightKneeX = cx + 17 * bodyW + legSpread * 0.45;
  const leftAnkleX = cx - 18 * bodyW - legSpread;
  const rightAnkleX = cx + 18 * bodyW + legSpread;

  const isBareSleeve = c.outfit === 'regata';
  const isShortSleeve = c.outfit === 'camiseta';
  const sleeveFill = isBareSleeve ? `url(#skinGrad_${uid})` : topMat.base;
  const sleeveShade = isBareSleeve ? skin.midShade : topMat.shade;

  /**
   * Drawn anatomical hand with palm + thumb + grouped fingers (zero ovals/circles).
   * Anchor at wrist (wx, wy), angled by deg, mirrored horizontally for right hand (`side = 1`).
   */
  const renderHand = (
    wx: number,
    wy: number,
    side: -1 | 1,
    angleDeg = 0,
    gesture: 'relaxed' | 'hip' | 'fist' | 'open' = 'relaxed'
  ) => {
    const scX = side; // -1 = left hand (palm facing inward/thumb inside), +1 = right hand
    if (gesture === 'fist') {
      return (
        <g
          transform={`translate(${wx},${wy}) rotate(${angleDeg}) scale(${scX}, 1)`}
          stroke={skin.ink}
          strokeWidth={sw * 0.78}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {/* Compact clenched hand with knuckle ridges + wrapped thumb */}
          <path
            d="M-5.5,0 L5,0 C6.8,4 7.2,11 5.5,16 C3.2,19 -3.2,19.5 -5.8,16 C-7.4,12 -7,5 -5.5,0 Z"
            fill={skin.base}
          />
          {/* Curled fingers */}
          <path d="M-4.5,10 L4,10 M-4.5,13.5 L3.8,13.5" stroke={skin.deepAO} strokeWidth={sw * 0.48} />
          {/* Thumb tucked across top */}
          <path
            d="M-5.5,2 C-8.2,4 -7.5,10 -3.5,10.5 C-1,10.8 0.5,8.5 -0.8,5.5"
            fill={skin.highlight}
          />
        </g>
      );
    }

    if (gesture === 'hip') {
      return (
        <g
          transform={`translate(${wx},${wy}) rotate(${angleDeg}) scale(${scX}, 1)`}
          stroke={skin.ink}
          strokeWidth={sw * 0.78}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {/* Wrist & back of hand resting naturally on hip, fingers tapering forward */}
          <path
            d="M-5,-1 L5,-1 C7.5,4 7.5,11 5,16 L2.5,22 C1,23.5 -1,23 -1.5,20.5 L-2.5,16 L-5.5,17 C-7,17.5 -8,16 -7.2,13.5 L-5.5,8 Z"
            fill={skin.base}
          />
          <path
            d="M-1.5,13 L-1,20.5 M1.5,12.5 L2,20"
            stroke={skin.deepAO}
            strokeWidth={sw * 0.42}
          />
        </g>
      );
    }

    // Relaxed or open hand with distinct thumb + index + middle/ring/pinky fingers
    const spread = gesture === 'open' ? 1.6 : 0;
    return (
      <g
        transform={`translate(${wx},${wy}) rotate(${angleDeg}) scale(${scX}, 1)`}
        stroke={skin.ink}
        strokeWidth={sw * 0.76}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* Inner shadow plane on palm */}
        <path
          d={`M-4.8,0 L4.8,0 C6.4,5 7.2,11 6.6,17 L${6.2 + spread},29 C${5.4 + spread},31 ${3.6 + spread},30.5 3.4,28 L2.8,19 L2.6,31 C1.8,33 -0.2,33 -0.6,30 L-1.2,19 L-1.8,28.5 C-2.4,30.5 -4.2,30 -4.4,27.5 L-4.5,17.5 C-6.4,18 -8.2,16.8 -8.8,13.5 C-9.2,10.8 -7.2,6.5 -4.8,0 Z`}
          fill={skin.base}
        />
        {/* Subtle finger separation creases & palm depth */}
        <path
          d="M2.8,19 L3.1,26 M-1.2,19 L-1.4,25.5 M-4.2,13.5 C-2.5,13.5 -1.5,11.5 -2,9"
          fill="none"
          stroke={skin.deepAO}
          strokeWidth={sw * 0.4}
          opacity="0.72"
        />
      </g>
    );
  };

  /** Tapered limb helper returning filled closed path with subtle inner cel-shading */
  const renderLimbSegment = (
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
    cxBend: number,
    cyBend: number,
    fill: string,
    shade: string
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const d = [
      `M ${x0 + nx * r0},${y0 + ny * r0}`,
      `Q ${cxBend + nx * ((r0 + r1) * 0.52)},${cyBend + ny * ((r0 + r1) * 0.52)} ${x1 + nx * r1},${y1 + ny * r1}`,
      `L ${x1 - nx * r1},${y1 - ny * r1}`,
      `Q ${cxBend - nx * ((r0 + r1) * 0.52)},${cyBend - ny * ((r0 + r1) * 0.52)} ${x0 - nx * r0},${y0 - ny * r0} Z`,
    ].join(' ');
    const dShade = [
      `M ${x0},${y0}`,
      `Q ${cxBend},${cyBend} ${x1},${y1}`,
      `L ${x1 - nx * r1},${y1 - ny * r1}`,
      `Q ${cxBend - nx * ((r0 + r1) * 0.52)},${cyBend - ny * ((r0 + r1) * 0.52)} ${x0 - nx * r0},${y0 - ny * r0} Z`,
    ].join(' ');
    return (
      <g>
        <path d={d} fill={fill} stroke={skin.ink} strokeWidth={sw * 0.85} strokeLinejoin="round" />
        <path d={dShade} fill={shade} opacity="0.28" stroke="none" />
      </g>
    );
  };

  const renderArms = () => {
    const shL = cx - shoulderHalf;
    const shR = cx + shoulderHalf;
    const shY = 186;
    const upperR0 = 10.5 * Math.sqrt(bodyW);
    const elbowR = 8.4 * Math.sqrt(bodyW);
    const wristR = 5.8 * Math.sqrt(bodyW);

    if (pose === 'confiante') {
      const elbLX = shL - 22;
      const elbLY = 248;
      const wrLX = cx - waistHalf - 3;
      const wrLY = 272;
      const elbRX = shR + 22;
      const elbRY = 248;
      const wrRX = cx + waistHalf + 3;
      const wrRY = 272;
      return (
        <g>
          {renderLimbSegment(shL, shY, upperR0, elbLX, elbLY, elbowR, shL - 18, 214, sleeveFill, sleeveShade)}
          {renderLimbSegment(elbLX, elbLY, elbowR, wrLX, wrLY, wristR, elbLX + 4, 266, isShortSleeve || isBareSleeve ? skin.base : sleeveFill, isShortSleeve || isBareSleeve ? skin.midShade : sleeveShade)}
          {renderHand(wrLX, wrLY, -1, -28, 'hip')}

          {renderLimbSegment(shR, shY, upperR0, elbRX, elbRY, elbowR, shR + 18, 214, sleeveFill, sleeveShade)}
          {renderLimbSegment(elbRX, elbRY, elbowR, wrRX, wrRY, wristR, elbRX - 4, 266, isShortSleeve || isBareSleeve ? skin.base : sleeveFill, isShortSleeve || isBareSleeve ? skin.midShade : sleeveShade)}
          {renderHand(wrRX, wrRY, 1, 28, 'hip')}
        </g>
      );
    }

    if (pose === 'acao') {
      const elbLX = shL - 20;
      const elbLY = 250;
      const wrLX = shL - 32;
      const wrLY = 304;
      const elbRX = shR + 24;
      const elbRY = 238;
      const wrRX = shR + 34;
      const wrRY = 282;
      return (
        <g>
          {renderLimbSegment(shL, shY, upperR0, elbLX, elbLY, elbowR, shL - 14, 218, sleeveFill, sleeveShade)}
          {renderLimbSegment(elbLX, elbLY, elbowR, wrLX, wrLY, wristR, elbLX - 8, 278, isShortSleeve || isBareSleeve ? skin.base : sleeveFill, isShortSleeve || isBareSleeve ? skin.midShade : sleeveShade)}
          {renderHand(wrLX, wrLY, -1, 16, 'open')}

          {renderLimbSegment(shR, shY, upperR0, elbRX, elbRY, elbowR, shR + 16, 212, sleeveFill, sleeveShade)}
          {renderLimbSegment(elbRX, elbRY, elbowR, wrRX, wrRY, wristR, elbRX + 8, 262, isShortSleeve || isBareSleeve ? skin.base : sleeveFill, isShortSleeve || isBareSleeve ? skin.midShade : sleeveShade)}
          {renderHand(wrRX, wrRY, 1, -24, 'fist')}
        </g>
      );
    }

    if (pose === 'cruzada') {
      const elbLX = shL - 8;
      const elbLY = 248;
      const wrLX = cx + 18;
      const wrLY = 242;
      const elbRX = shR + 8;
      const elbRY = 250;
      const wrRX = cx - 18;
      const wrRY = 248;
      return (
        <g>
          {renderLimbSegment(shL, shY, upperR0, elbLX, elbLY, elbowR, shL - 10, 218, sleeveFill, sleeveShade)}
          {renderLimbSegment(elbLX, elbLY, elbowR, wrLX, wrLY, wristR, cx - 14, 248, isShortSleeve || isBareSleeve ? skin.base : sleeveFill, isShortSleeve || isBareSleeve ? skin.midShade : sleeveShade)}
          {renderHand(wrLX, wrLY, -1, -84, 'relaxed')}

          {renderLimbSegment(shR, shY, upperR0, elbRX, elbRY, elbowR, shR + 10, 218, sleeveShade, sleeveShade)}
          {renderLimbSegment(elbRX, elbRY, elbowR, wrRX, wrRY, wristR, cx + 14, 254, isShortSleeve || isBareSleeve ? skin.base : sleeveFill, isShortSleeve || isBareSleeve ? skin.midShade : sleeveShade)}
          {renderHand(wrRX, wrRY, 1, 84, 'relaxed')}
        </g>
      );
    }

    // Default / relaxed natural standing arms reaching mid-thigh (y ~ 326..360)
    const sway = pose === 'relaxada' ? 8 : 3;
    const elbLX = shL - 9 - sway * 0.4;
    const elbLY = 258;
    const wrLX = shL - 6 - sway;
    const wrLY = 326;
    const elbRX = shR + 9 + sway * 0.4;
    const elbRY = 258;
    const wrRX = shR + 6 + sway;
    const wrRY = 326;

    const forearmFill = isShortSleeve || isBareSleeve ? `url(#skinGrad_${uid})` : sleeveFill;
    const forearmShade = isShortSleeve || isBareSleeve ? skin.midShade : sleeveShade;

    return (
      <g>
        {/* Left arm: upper arm + sleeve cuff + forearm + fingered hand */}
        {renderLimbSegment(shL, shY, upperR0, elbLX, elbLY, elbowR, shL - 8, 222, sleeveFill, sleeveShade)}
        {renderLimbSegment(elbLX, elbLY, elbowR, wrLX, wrLY, wristR, elbLX - 3, 294, forearmFill, forearmShade)}
        {isShortSleeve && (
          <path
            d={`M ${shL - 11} 226 L ${shL + 11} 224 L ${shL + 9} 231 L ${shL - 12} 233 Z`}
            fill={topMat.shade}
            stroke={skin.ink}
            strokeWidth={sw * 0.65}
          />
        )}
        {renderHand(wrLX, wrLY, -1, 4 + sway * 0.4, 'relaxed')}

        {/* Right arm */}
        {renderLimbSegment(shR, shY, upperR0, elbRX, elbRY, elbowR, shR + 8, 222, sleeveFill, sleeveShade)}
        {renderLimbSegment(elbRX, elbRY, elbowR, wrRX, wrRY, wristR, elbRX + 3, 294, forearmFill, forearmShade)}
        {isShortSleeve && (
          <path
            d={`M ${shR - 11} 224 L ${shR + 11} 226 L ${shR + 12} 233 L ${shR - 9} 231 Z`}
            fill={topMat.shade}
            stroke={skin.ink}
            strokeWidth={sw * 0.65}
          />
        )}
        {renderHand(wrRX, wrRY, 1, -(4 + sway * 0.4), 'relaxed')}
      </g>
    );
  };

  const renderLegsAndBottom = () => {
    const isSkirt =
      bottom === 'saia_curta' || bottom === 'saia_longa' || bottom === 'vestido_longo';
    const isShorts = bottom === 'shorts';

    const thighOutW = (bottom === 'calca_cargo' ? 19 : 16.5) * bodyW;
    const kneeW = (bottom === 'calca_cargo' ? 12.5 : 10) * bodyW;
    const calfW = (bottom === 'calca_cargo' ? 13 : 10.5) * bodyW;
    const ankleW = (bottom === 'calca_cargo' ? 9.5 : bottom === 'legging' ? 6.2 : 7.5) * bodyW;

    // Anatomically curved bare legs (thigh sweep -> knee -> gastrocnemius calf -> ankle)
    const bareLegL = [
      `M ${cx - hipHalf * 0.9} ${hipY + 8}`,
      `C ${cx - hipHalf * 1.02} ${hipY + 54} ${leftKneeX - 14 * bodyW} ${kneeY - 38} ${leftKneeX - 9.5 * bodyW} ${kneeY}`,
      `C ${leftKneeX - 12 * bodyW} ${kneeY + 34} ${leftAnkleX - 9 * bodyW} ${ankleY - 46} ${leftAnkleX - 6.2 * bodyW} ${ankleY}`,
      `L ${leftAnkleX + 6.2 * bodyW} ${ankleY}`,
      `C ${leftAnkleX + 8.5 * bodyW} ${ankleY - 48} ${leftKneeX + 10.5 * bodyW} ${kneeY + 34} ${leftKneeX + 8.5 * bodyW} ${kneeY}`,
      `C ${leftKneeX + 10 * bodyW} ${kneeY - 40} ${cx - 4} ${crotchY + 36} ${cx - 2} ${crotchY + 4} Z`,
    ].join(' ');

    const bareLegR = [
      `M ${cx + hipHalf * 0.9} ${hipY + 8}`,
      `C ${cx + hipHalf * 1.02} ${hipY + 54} ${rightKneeX + 14 * bodyW} ${kneeY - 38} ${rightKneeX + 9.5 * bodyW} ${kneeY}`,
      `C ${rightKneeX + 12 * bodyW} ${kneeY + 34} ${rightAnkleX + 9 * bodyW} ${ankleY - 46} ${rightAnkleX + 6.2 * bodyW} ${ankleY}`,
      `L ${rightAnkleX - 6.2 * bodyW} ${ankleY}`,
      `C ${rightAnkleX - 8.5 * bodyW} ${ankleY - 48} ${rightKneeX - 10.5 * bodyW} ${kneeY + 34} ${rightKneeX - 8.5 * bodyW} ${kneeY}`,
      `C ${rightKneeX - 10 * bodyW} ${kneeY - 40} ${cx + 4} ${crotchY + 36} ${cx + 2} ${crotchY + 4} Z`,
    ].join(' ');

    const pantsLegL = [
      `M ${cx - waistHalf} ${waistY}`,
      `L ${cx + waistHalf} ${waistY}`,
      `L ${cx + hipHalf} ${hipY}`,
      `C ${cx + hipHalf * 1.02} ${hipY + 48} ${rightKneeX + kneeW} ${kneeY - 30} ${rightKneeX + kneeW} ${kneeY}`,
      `C ${rightKneeX + calfW} ${kneeY + 38} ${rightAnkleX + ankleW} ${ankleY - 42} ${rightAnkleX + ankleW} ${ankleY}`,
      `L ${rightAnkleX - ankleW} ${ankleY}`,
      `C ${rightAnkleX - ankleW} ${ankleY - 44} ${rightKneeX - kneeW * 0.95} ${kneeY + 36} ${rightKneeX - kneeW * 0.92} ${kneeY}`,
      `C ${rightKneeX - kneeW} ${kneeY - 38} ${cx + 5} ${crotchY + 26} ${cx + 2.5} ${crotchY}`,
      `L ${cx - 2.5} ${crotchY}`,
      `C ${cx - 5} ${crotchY + 26} ${leftKneeX + kneeW} ${kneeY - 38} ${leftKneeX + kneeW * 0.92} ${kneeY}`,
      `C ${leftKneeX + kneeW * 0.95} ${kneeY + 36} ${leftAnkleX + ankleW} ${ankleY - 44} ${leftAnkleX + ankleW} ${ankleY}`,
      `L ${leftAnkleX - ankleW} ${ankleY}`,
      `C ${leftAnkleX - ankleW} ${ankleY - 42} ${leftKneeX - calfW} ${kneeY + 38} ${leftKneeX - kneeW} ${kneeY}`,
      `C ${leftKneeX - kneeW} ${kneeY - 30} ${cx - hipHalf * 1.02} ${hipY + 48} ${cx - hipHalf} ${hipY} Z`,
    ].join(' ');

    return (
      <g>
        {(isSkirt || isShorts) && (
          <g stroke={skin.ink} strokeWidth={sw * 0.88} strokeLinejoin="round">
            <path d={bareLegL} fill={`url(#skinGrad_${uid})`} />
            <path d={bareLegR} fill={`url(#skinGrad_${uid})`} />
            {/* Subtle knee bone & inner thigh cel shadow */}
            <path
              d={`M ${leftKneeX - 5} ${kneeY - 2} Q ${leftKneeX} ${kneeY + 3} ${leftKneeX + 5} ${kneeY - 2}`}
              fill="none"
              stroke={skin.midShade}
              strokeWidth={1.3}
              opacity="0.55"
            />
            <path
              d={`M ${rightKneeX - 5} ${kneeY - 2} Q ${rightKneeX} ${kneeY + 3} ${rightKneeX + 5} ${kneeY - 2}`}
              fill="none"
              stroke={skin.midShade}
              strokeWidth={1.3}
              opacity="0.55"
            />
          </g>
        )}

        {(bottom === 'calca_reta' ||
          bottom === 'calca_cargo' ||
          bottom === 'legging' ||
          bottom === 'armadura_perna') && (
          <g stroke={skin.ink} strokeWidth={sw * 0.9} strokeLinejoin="round">
            <path d={pantsLegL} fill={botMat.base} />
            {/* Inner leg & crotch drapery fold cel-shading */}
            <path
              d={`M ${cx - 2.5} ${crotchY} C ${cx - 6} ${crotchY + 36} ${leftKneeX + kneeW * 0.8} ${kneeY} ${leftAnkleX + ankleW} ${ankleY} L ${leftAnkleX + ankleW * 0.3} ${ankleY} C ${leftKneeX + kneeW * 0.35} ${kneeY} ${cx - 8} ${crotchY + 36} ${cx - 5} ${crotchY} Z`}
              fill={botMat.shade}
              opacity="0.48"
              stroke="none"
            />
            <path
              d={`M ${cx + 2.5} ${crotchY} C ${cx + 6} ${crotchY + 36} ${rightKneeX - kneeW * 0.8} ${kneeY} ${rightAnkleX - ankleW} ${ankleY} L ${rightAnkleX - ankleW * 0.3} ${ankleY} C ${rightKneeX - kneeW * 0.35} ${kneeY} ${cx + 8} ${crotchY + 36} ${cx + 5} ${crotchY} Z`}
              fill={botMat.shade}
              opacity="0.48"
              stroke="none"
            />
            {/* Thigh highlight */}
            <path
              d={`M ${cx - thighOutW * 1.45} ${hipY + 26} Q ${leftKneeX - 4} ${kneeY - 40} ${leftKneeX - 2} ${kneeY - 12}`}
              fill="none"
              stroke={botMat.highlight}
              strokeWidth={2}
              opacity="0.22"
              strokeLinecap="round"
            />
            {bottom === 'calca_cargo' && (
              <>
                <rect
                  x={leftKneeX - 15 * bodyW}
                  y={kneeY - 42}
                  width={11 * bodyW}
                  height={20}
                  rx={2.5}
                  fill={botMat.shade}
                />
                <rect
                  x={rightKneeX + 4 * bodyW}
                  y={kneeY - 42}
                  width={11 * bodyW}
                  height={20}
                  rx={2.5}
                  fill={botMat.shade}
                />
              </>
            )}
            {bottom === 'armadura_perna' && (
              <>
                <path
                  d={`M ${leftKneeX - 10} ${kneeY - 12} L ${leftKneeX + 10} ${kneeY - 12} L ${leftKneeX + 8} ${kneeY + 12} L ${leftKneeX} ${kneeY + 18} L ${leftKneeX - 8} ${kneeY + 12} Z`}
                  fill={mixHex(botMat.highlight, '#cbd5e1', 0.42)}
                  stroke={accent}
                  strokeWidth={sw * 0.85}
                />
                <path
                  d={`M ${rightKneeX - 10} ${kneeY - 12} L ${rightKneeX + 10} ${kneeY - 12} L ${rightKneeX + 8} ${kneeY + 12} L ${rightKneeX} ${kneeY + 18} L ${rightKneeX - 8} ${kneeY + 12} Z`}
                  fill={mixHex(botMat.highlight, '#cbd5e1', 0.42)}
                  stroke={accent}
                  strokeWidth={sw * 0.85}
                />
              </>
            )}
          </g>
        )}

        {isShorts && (
          <path
            d={`M ${cx - waistHalf} ${waistY} L ${cx + waistHalf} ${waistY} L ${cx + hipHalf + 2} ${hipY + 8} L ${rightKneeX + 11} ${hipY + 62} L ${cx + 4} ${hipY + 62} L ${cx} ${crotchY + 8} L ${cx - 4} ${hipY + 62} L ${leftKneeX - 11} ${hipY + 62} L ${cx - hipHalf - 2} ${hipY + 8} Z`}
            fill={botMat.base}
            stroke={skin.ink}
            strokeWidth={sw * 0.9}
            strokeLinejoin="round"
          />
        )}

        {bottom === 'saia_curta' && (
          <g stroke={skin.ink} strokeWidth={sw * 0.9} strokeLinejoin="round">
            <path
              d={`M ${cx - waistHalf} ${waistY} L ${cx + waistHalf} ${waistY} C ${cx + hipHalf + 10} ${hipY + 12} ${cx + hipHalf + 18} ${hipY + 56} ${cx + hipHalf + 20} ${hipY + 82} Q ${cx} ${hipY + 94} ${cx - hipHalf - 20} ${hipY + 82} C ${cx - hipHalf - 18} ${hipY + 56} ${cx - hipHalf - 10} ${hipY + 12} ${cx - waistHalf} ${waistY} Z`}
              fill={botMat.base}
            />
            <line x1={cx - 16} y1={waistY + 6} x2={cx - 26} y2={hipY + 82} stroke={botMat.deep} strokeWidth={sw * 0.65} />
            <line x1={cx} y1={waistY + 6} x2={cx} y2={hipY + 87} stroke={botMat.deep} strokeWidth={sw * 0.65} />
            <line x1={cx + 16} y1={waistY + 6} x2={cx + 26} y2={hipY + 82} stroke={botMat.deep} strokeWidth={sw * 0.65} />
            <path
              d={`M ${cx - hipHalf - 17} ${hipY + 72} Q ${cx} ${hipY + 84} ${cx + hipHalf + 17} ${hipY + 72}`}
              fill="none"
              stroke={accent}
              strokeWidth={2}
              opacity={0.78}
            />
          </g>
        )}

        {(bottom === 'saia_longa' || bottom === 'vestido_longo') && (
          <g stroke={skin.ink} strokeWidth={sw * 0.9} strokeLinejoin="round">
            <path
              d={`M ${cx - waistHalf} ${waistY} L ${cx + waistHalf} ${waistY} C ${cx + hipHalf + 12} ${hipY + 44} ${cx + hipHalf + 24} ${kneeY + 26} ${cx + hipHalf + 28} ${ankleY} Q ${cx} ${ankleY + 16} ${cx - hipHalf - 28} ${ankleY} C ${cx - hipHalf - 24} ${kneeY + 26} ${cx - hipHalf - 12} ${hipY + 44} ${cx - waistHalf} ${waistY} Z`}
              fill={bottom === 'vestido_longo' ? topMat.base : botMat.base}
            />
            <path
              d={`M ${cx - 12} ${waistY + 18} Q ${cx - 20} ${kneeY} ${cx - 24} ${ankleY}`}
              fill="none"
              stroke={bottom === 'vestido_longo' ? topMat.shade : botMat.shade}
              strokeWidth={1.8}
              opacity={0.55}
            />
            <path
              d={`M ${cx + 12} ${waistY + 18} Q ${cx + 20} ${kneeY} ${cx + 24} ${ankleY}`}
              fill="none"
              stroke={bottom === 'vestido_longo' ? topMat.shade : botMat.shade}
              strokeWidth={1.8}
              opacity={0.55}
            />
          </g>
        )}

        {/* Belt / waistband */}
        <rect
          x={cx - waistHalf - 1}
          y={waistY - 5}
          width={(waistHalf + 1) * 2}
          height={10}
          rx={2.5}
          fill={mixHex(botMat.deep, '#0f172a', 0.45)}
          stroke={skin.ink}
          strokeWidth={sw * 0.8}
        />
        <rect
          x={cx - 6.5}
          y={waistY - 4}
          width={13}
          height={8}
          rx={1.8}
          fill={accent}
          stroke={skin.ink}
          strokeWidth={sw * 0.6}
        />
      </g>
    );
  };

  const renderShoes = () => {
    if (shoes === 'descalco') {
      return (
        <g stroke={skin.ink} strokeWidth={sw * 0.85} fill={skin.base}>
          <path d={`M ${leftAnkleX - 7} ${ankleY} L ${leftAnkleX + 6} ${ankleY} L ${leftAnkleX + 9} ${soleY - 2} Q ${leftAnkleX - 4} ${soleY + 4} ${leftAnkleX - 15} ${soleY - 4} Z`} />
          <path d={`M ${rightAnkleX - 6} ${ankleY} L ${rightAnkleX + 7} ${ankleY} L ${rightAnkleX + 15} ${soleY - 4} Q ${rightAnkleX + 4} ${soleY + 4} ${rightAnkleX - 9} ${soleY - 2} Z`} />
        </g>
      );
    }

    const bootHeight =
      shoes === 'botas_altas' || shoes === 'grevas' ? 76 : shoes === 'botas' ? 42 : 14;
    const isSneaker = shoes === 'tenis';
    const isHeel = shoes === 'salto';
    const topY = ankleY - bootHeight + 10;

    return (
      <g stroke={skin.ink} strokeWidth={sw * 0.88} strokeLinejoin="round">
        {/* Left footwear */}
        <path
          d={`M ${leftAnkleX - 9.5} ${topY} L ${leftAnkleX + 8.5} ${topY} L ${leftAnkleX + 9} ${ankleY} C ${leftAnkleX + 11} ${soleY + 3} ${leftAnkleX - 19} ${soleY + 5} ${leftAnkleX - 19} ${soleY - 6} L ${leftAnkleX - 10} ${ankleY - 4} Z`}
          fill={shoeMat.base}
        />
        {/* Right footwear */}
        <path
          d={`M ${rightAnkleX - 8.5} ${topY} L ${rightAnkleX + 9.5} ${topY} L ${rightAnkleX + 10} ${ankleY - 4} L ${rightAnkleX + 19} ${soleY - 6} C ${rightAnkleX + 19} ${soleY + 5} ${rightAnkleX - 11} ${soleY + 3} ${rightAnkleX - 9} ${ankleY} Z`}
          fill={shoeMat.base}
        />
        {isSneaker && (
          <>
            <path d={`M ${leftAnkleX - 18} ${soleY - 4} Q ${leftAnkleX - 4} ${soleY + 4} ${leftAnkleX + 10} ${soleY - 3}`} fill="none" stroke="#e2e8f0" strokeWidth={3.2} />
            <path d={`M ${rightAnkleX - 10} ${soleY - 3} Q ${rightAnkleX + 4} ${soleY + 4} ${rightAnkleX + 18} ${soleY - 4}`} fill="none" stroke="#e2e8f0" strokeWidth={3.2} />
          </>
        )}
        {(shoes === 'botas_altas' || shoes === 'grevas') && (
          <>
            <line x1={leftAnkleX - 9.5} y1={topY + 4} x2={leftAnkleX + 8.5} y2={topY + 4} stroke={accent} strokeWidth={2.2} />
            <line x1={rightAnkleX - 8.5} y1={topY + 4} x2={rightAnkleX + 9.5} y2={topY + 4} stroke={accent} strokeWidth={2.2} />
          </>
        )}
        {isHeel && (
          <>
            <line x1={leftAnkleX + 6} y1={soleY - 2} x2={leftAnkleX + 6} y2={soleY + 7} stroke={shoeMat.deep} strokeWidth={2.8} />
            <line x1={rightAnkleX - 6} y1={soleY - 2} x2={rightAnkleX - 6} y2={soleY + 7} stroke={shoeMat.deep} strokeWidth={2.8} />
          </>
        )}
      </g>
    );
  };

  return (
    <g transform={`translate(${cx}, ${waistY}) scale(1, ${legScaleY}) translate(${-cx}, ${-waistY})`}>
      {/* Grounded contact shadow */}
      <ellipse cx={cx} cy={soleY + 5} rx={48 * bodyW} ry={8.5} fill="#000000" opacity={0.34} />
      {renderArms()}
      {renderLegsAndBottom()}
      {/* Lower torso continuation bridging chest (y=220) to contoured waist (y=268) */}
      <path
        d={`M ${cx - chestHalf} 220 C ${cx - chestHalf * 0.92} 240 ${cx - waistHalf - 1} 254 ${cx - waistHalf - 1} ${waistY} L ${cx + waistHalf + 1} ${waistY} C ${cx + waistHalf + 1} 254 ${cx + chestHalf * 0.92} 240 ${cx + chestHalf} 220 Z`}
        fill={topMat.base}
        stroke={skin.ink}
        strokeWidth={sw * 0.9}
        strokeLinejoin="round"
      />
      {renderShoes()}
    </g>
  );
}
