import type { CharacterAvatarConfig } from '../../types/vault';
import { deriveMaterialRamp, deriveSkinRamp, mixHex } from '../../utils/avatarColors';

export interface FullBodyRenderCtx {
  c: CharacterAvatarConfig;
  sw: number;
  uid: string;
}

export function renderFullBodyLower({ c, sw, uid }: FullBodyRenderCtx) {
  if (!c.fullBody) return null;

  const skin = deriveSkinRamp(c.skinColor, c.skinShadeColor || undefined);
  const topMat = deriveMaterialRamp(c.outfitColor || '#2b3954');
  const botMat = deriveMaterialRamp(c.bottomColor || '#1e2433');
  const shoeMat = deriveMaterialRamp(c.shoesColor || '#14171f');
  const accent = c.outfitAccent || '#60a5fa';

  const bodyW =
    c.bodyType === 'esguio'
      ? 0.88
      : c.bodyType === 'atletico'
        ? 1.07
        : c.bodyType === 'robusto'
          ? 1.18
          : 1;

  const legScaleY = Math.max(0.86, Math.min(1.16, c.legHeight ?? 1));
  const pose = c.bodyPose || 'padrao';
  const bottom = c.bottomOutfit || 'calca_reta';
  const shoes = c.shoes || 'botas';

  // Horizontal hip & shoulder coordinates adjusted by bodyType
  const waistHalf = 42 * bodyW;
  const hipHalf = 52 * bodyW;
  const legSpread = pose === 'acao' ? 24 : pose === 'confiante' ? 14 : pose === 'cruzada' ? 4 : 10;
  const leftKneeX = 200 - 24 * bodyW - legSpread * 0.4;
  const rightKneeX = 200 + 24 * bodyW + legSpread * 0.4;
  const leftAnkleX = 200 - 25 * bodyW - legSpread;
  const rightAnkleX = 200 + 25 * bodyW + legSpread;

  // Arm paths based on bodyPose
  const renderArms = () => {
    const shL = 200 - 72 * bodyW;
    const shR = 200 + 72 * bodyW;
    const armW = 19 * Math.sqrt(bodyW);
    if (pose === 'confiante') {
      // Hands on hips
      return (
        <g stroke={skin.ink} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
          <path
            d={`M ${shL} 348 Q ${shL - 36} 398 ${200 - waistHalf - 2} 430`}
            fill="none"
            stroke={topMat.base}
            strokeWidth={armW}
          />
          <path
            d={`M ${shR} 348 Q ${shR + 36} 398 ${200 + waistHalf + 2} 430`}
            fill="none"
            stroke={topMat.base}
            strokeWidth={armW}
          />
          <circle cx={200 - waistHalf} cy={432} r={9} fill={skin.base} />
          <circle cx={200 + waistHalf} cy={432} r={9} fill={skin.base} />
        </g>
      );
    }
    if (pose === 'acao') {
      return (
        <g stroke={skin.ink} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
          <path
            d={`M ${shL} 350 Q ${shL - 34} 400 ${shL - 54} 446`}
            fill="none"
            stroke={topMat.base}
            strokeWidth={armW}
          />
          <path
            d={`M ${shR} 350 Q ${shR + 38} 392 ${shR + 58} 436`}
            fill="none"
            stroke={topMat.base}
            strokeWidth={armW}
          />
          <ellipse cx={shL - 56} cy={450} rx={9} ry={11} fill={skin.base} />
          <ellipse cx={shR + 60} cy={440} rx={9} ry={11} fill={skin.base} />
        </g>
      );
    }
    if (pose === 'cruzada') {
      return (
        <g stroke={skin.ink} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
          <path
            d={`M ${shL} 352 Q ${shL - 12} 404 ${200 + 26} 404`}
            fill="none"
            stroke={topMat.base}
            strokeWidth={armW}
          />
          <path
            d={`M ${shR} 352 Q ${shR + 12} 410 ${200 - 26} 410`}
            fill="none"
            stroke={topMat.shade}
            strokeWidth={armW}
          />
          <ellipse cx={200 + 28} cy={404} rx={8} ry={7} fill={skin.base} />
          <ellipse cx={200 - 28} cy={410} rx={8} ry={7} fill={skin.base} />
        </g>
      );
    }
    // padrao / relaxada
    const sway = pose === 'relaxada' ? 12 : 6;
    return (
      <g stroke={skin.ink} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
        {/* Left arm sleeve + forearm + hand */}
        <path
          d={`M ${shL} 352 C ${shL - 14} 398, ${shL - 16 - sway} 442, ${shL - 12 - sway} 478`}
          fill="none"
          stroke={topMat.base}
          strokeWidth={armW}
        />
        <path
          d={`M ${shL - 12 - sway} 460 L ${shL - 10 - sway} 488`}
          fill="none"
          stroke={skin.base}
          strokeWidth={armW * 0.72}
        />
        <ellipse cx={shL - 10 - sway} cy={494} rx={8} ry={11} fill={skin.base} />

        {/* Right arm sleeve + forearm + hand */}
        <path
          d={`M ${shR} 352 C ${shR + 14} 398, ${shR + 16 + sway} 442, ${shR + 12 + sway} 478`}
          fill="none"
          stroke={topMat.base}
          strokeWidth={armW}
        />
        <path
          d={`M ${shR + 12 + sway} 460 L ${shR + 10 + sway} 488`}
          fill="none"
          stroke={skin.base}
          strokeWidth={armW * 0.72}
        />
        <ellipse cx={shR + 10 + sway} cy={494} rx={8} ry={11} fill={skin.base} />
      </g>
    );
  };

  const renderLegsAndBottom = () => {
    const legSkinPathL = `M ${200 - hipHalf * 0.85} 455 Q ${leftKneeX - 15} 540 ${leftAnkleX - 10} 645 L ${leftAnkleX + 11} 645 Q ${leftKneeX + 14} 540 ${200 - 4} 468 Z`;
    const legSkinPathR = `M ${200 + hipHalf * 0.85} 455 Q ${rightKneeX + 15} 540 ${rightAnkleX + 10} 645 L ${rightAnkleX - 11} 645 Q ${rightKneeX - 14} 540 ${200 + 4} 468 Z`;

    const isSkirt = bottom === 'saia_curta' || bottom === 'saia_longa' || bottom === 'vestido_longo';
    const isShorts = bottom === 'shorts';

    return (
      <g>
        {/* Bare skin legs underneath shorts/skirts */}
        {(isSkirt || isShorts) && (
          <g stroke={skin.ink} strokeWidth={sw} strokeLinejoin="round">
            <path d={legSkinPathL} fill={`url(#skinGrad_${uid})`} />
            <path d={legSkinPathR} fill={`url(#skinGrad_${uid})`} />
            {/* Subtle knee shading */}
            <ellipse cx={leftKneeX} cy={556} rx={8} ry={4} fill={skin.midShade} opacity={0.32} stroke="none" />
            <ellipse cx={rightKneeX} cy={556} rx={8} ry={4} fill={skin.midShade} opacity={0.32} stroke="none" />
          </g>
        )}

        {/* Pants / Cargo / Leggings / Armor Greaves */}
        {(bottom === 'calca_reta' || bottom === 'calca_cargo' || bottom === 'legging' || bottom === 'armadura_perna') && (
          <g stroke={skin.ink} strokeWidth={sw} strokeLinejoin="round">
            {/* Waist & pelvis */}
            <path
              d={`M ${200 - waistHalf} 422 L ${200 + waistHalf} 422 L ${200 + hipHalf} 462 L ${rightAnkleX + (bottom === 'calca_cargo' ? 16 : bottom === 'legging' ? 9 : 13)} 646 L ${rightAnkleX - 12} 646 L ${200 + 4} 488 L ${200 - 4} 488 L ${leftAnkleX + 12} 646 L ${leftAnkleX - (bottom === 'calca_cargo' ? 16 : bottom === 'legging' ? 9 : 13)} 646 L ${200 - hipHalf} 462 Z`}
              fill={botMat.base}
            />
            {/* Inner leg shading */}
            <path
              d={`M ${200 - 4} 488 L ${leftAnkleX + 12} 646 L ${leftAnkleX + 4} 646 L ${200 - 7} 488 Z`}
              fill={botMat.shade}
              opacity={0.5}
              stroke="none"
            />
            <path
              d={`M ${200 + 4} 488 L ${rightAnkleX - 12} 646 L ${rightAnkleX - 4} 646 L ${200 + 7} 488 Z`}
              fill={botMat.shade}
              opacity={0.5}
              stroke="none"
            />
            {/* Cargo pockets */}
            {bottom === 'calca_cargo' && (
              <>
                <rect x={leftKneeX - 20} y={515} width={16} height={24} rx={3} fill={botMat.shade} />
                <rect x={rightKneeX + 4} y={515} width={16} height={24} rx={3} fill={botMat.shade} />
              </>
            )}
            {/* Armor knee plates */}
            {bottom === 'armadura_perna' && (
              <>
                <path
                  d={`M ${leftKneeX - 15} 540 L ${leftKneeX + 15} 540 L ${leftKneeX + 12} 572 L ${leftKneeX} 580 L ${leftKneeX - 12} 572 Z`}
                  fill={mixHex(botMat.highlight, '#cbd5e1', 0.4)}
                  stroke={accent}
                  strokeWidth={sw * 0.9}
                />
                <path
                  d={`M ${rightKneeX - 15} 540 L ${rightKneeX + 15} 540 L ${rightKneeX + 12} 572 L ${rightKneeX} 580 L ${rightKneeX - 12} 572 Z`}
                  fill={mixHex(botMat.highlight, '#cbd5e1', 0.4)}
                  stroke={accent}
                  strokeWidth={sw * 0.9}
                />
              </>
            )}
          </g>
        )}

        {/* Shorts */}
        {isShorts && (
          <path
            d={`M ${200 - waistHalf} 422 L ${200 + waistHalf} 422 L ${200 + hipHalf + 4} 468 L ${rightKneeX + 16} 516 L ${200 + 6} 516 L ${200} 482 L ${200 - 6} 516 L ${leftKneeX - 16} 516 L ${200 - hipHalf - 4} 468 Z`}
            fill={botMat.base}
            stroke={skin.ink}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        )}

        {/* Short pleated skirt */}
        {bottom === 'saia_curta' && (
          <g stroke={skin.ink} strokeWidth={sw} strokeLinejoin="round">
            <path
              d={`M ${200 - waistHalf} 422 L ${200 + waistHalf} 422 L ${200 + hipHalf + 24} 526 Q 200 538 ${200 - hipHalf - 24} 526 Z`}
              fill={botMat.base}
            />
            <line x1={200 - 24} y1={426} x2={200 - 38} y2={526} stroke={botMat.deep} strokeWidth={sw * 0.7} />
            <line x1={200} y1={426} x2={200} y2={531} stroke={botMat.deep} strokeWidth={sw * 0.7} />
            <line x1={200 + 24} y1={426} x2={200 + 38} y2={526} stroke={botMat.deep} strokeWidth={sw * 0.7} />
            <path
              d={`M ${200 - hipHalf - 20} 514 Q 200 526 ${200 + hipHalf + 20} 514`}
              fill="none"
              stroke={accent}
              strokeWidth={2}
              opacity={0.75}
            />
          </g>
        )}

        {/* Long skirt / Flowing dress */}
        {(bottom === 'saia_longa' || bottom === 'vestido_longo') && (
          <g stroke={skin.ink} strokeWidth={sw} strokeLinejoin="round">
            <path
              d={`M ${200 - waistHalf} 420 L ${200 + waistHalf} 420 C ${200 + hipHalf + 18} 490, ${200 + hipHalf + 34} 580, ${200 + hipHalf + 38} 646 Q 200 662 ${200 - hipHalf - 38} 646 C ${200 - hipHalf - 34} 580, ${200 - hipHalf - 18} 490, ${200 - waistHalf} 420 Z`}
              fill={bottom === 'vestido_longo' ? topMat.base : botMat.base}
            />
            {/* Soft drapery folds */}
            <path
              d={`M ${200 - 18} 432 Q ${200 - 28} 540 ${200 - 34} 646`}
              fill="none"
              stroke={bottom === 'vestido_longo' ? topMat.shade : botMat.shade}
              strokeWidth={2}
              opacity={0.55}
            />
            <path
              d={`M ${200 + 18} 432 Q ${200 + 28} 540 ${200 + 34} 646`}
              fill="none"
              stroke={bottom === 'vestido_longo' ? topMat.shade : botMat.shade}
              strokeWidth={2}
              opacity={0.55}
            />
          </g>
        )}

        {/* Waistband / belt */}
        <rect
          x={200 - waistHalf - 1}
          y={416}
          width={(waistHalf + 1) * 2}
          height={12}
          rx={3}
          fill={mixHex(botMat.deep, '#0f172a', 0.45)}
          stroke={skin.ink}
          strokeWidth={sw * 0.85}
        />
        <rect
          x={192}
          y={417}
          width={16}
          height={10}
          rx={2}
          fill={accent}
          stroke={skin.ink}
          strokeWidth={sw * 0.65}
        />
      </g>
    );
  };

  const renderShoes = () => {
    if (shoes === 'descalco') {
      return (
        <g stroke={skin.ink} strokeWidth={sw} fill={skin.base}>
          <ellipse cx={leftAnkleX - 4} cy={656} rx={15} ry={8} />
          <ellipse cx={rightAnkleX + 4} cy={656} rx={15} ry={8} />
        </g>
      );
    }

    const bootHeight = shoes === 'botas_altas' || shoes === 'grevas' ? 58 : shoes === 'botas' ? 32 : 14;
    const isSneaker = shoes === 'tenis';
    const isHeel = shoes === 'salto';

    return (
      <g stroke={skin.ink} strokeWidth={sw} strokeLinejoin="round">
        {/* Left shoe / boot */}
        <path
          d={`M ${leftAnkleX - 13} ${648 - bootHeight} L ${leftAnkleX + 12} ${648 - bootHeight} L ${leftAnkleX + 14} 648 C ${leftAnkleX + 16} 662, ${leftAnkleX - 24} 666, ${leftAnkleX - 24} 655 L ${leftAnkleX - 15} 642 Z`}
          fill={shoeMat.base}
        />
        {/* Right shoe / boot */}
        <path
          d={`M ${rightAnkleX - 12} ${648 - bootHeight} L ${rightAnkleX + 13} ${648 - bootHeight} L ${rightAnkleX + 15} 642 L ${rightAnkleX + 24} 655 C ${rightAnkleX + 24} 666, ${rightAnkleX - 16} 662, ${rightAnkleX - 14} 648 Z`}
          fill={shoeMat.base}
        />
        {/* Sneaker white soles */}
        {isSneaker && (
          <>
            <path d={`M ${leftAnkleX - 23} 657 Q ${leftAnkleX - 4} 665 ${leftAnkleX + 14} 657`} fill="none" stroke="#e2e8f0" strokeWidth={4} />
            <path d={`M ${rightAnkleX - 14} 657 Q ${rightAnkleX + 4} 665 ${rightAnkleX + 23} 657`} fill="none" stroke="#e2e8f0" strokeWidth={4} />
          </>
        )}
        {/* Accent trim on boots / greaves */}
        {(shoes === 'botas_altas' || shoes === 'grevas') && (
          <>
            <line x1={leftAnkleX - 13} y1={652 - bootHeight} x2={leftAnkleX + 12} y2={652 - bootHeight} stroke={accent} strokeWidth={2.5} />
            <line x1={rightAnkleX - 12} y1={652 - bootHeight} x2={rightAnkleX + 13} y2={652 - bootHeight} stroke={accent} strokeWidth={2.5} />
          </>
        )}
        {/* Heel detail */}
        {isHeel && (
          <>
            <line x1={leftAnkleX + 9} y1={658} x2={leftAnkleX + 9} y2={670} stroke={shoeMat.deep} strokeWidth={3.5} />
            <line x1={rightAnkleX - 9} y1={658} x2={rightAnkleX - 9} y2={670} stroke={shoeMat.deep} strokeWidth={3.5} />
          </>
        )}
      </g>
    );
  };

  return (
    <g transform={`translate(200, 420) scale(1, ${legScaleY}) translate(-200, -420)`}>
      {/* Ground contact shadow */}
      <ellipse cx={200} cy={666} rx={68 * bodyW} ry={12} fill="#000000" opacity={0.34} />
      {renderArms()}
      {renderLegsAndBottom()}
      {/* Lower torso continuation bridging seamlessly over upper bust edge y=362..424 */}
      <path
        d={`M ${200 - 58 * bodyW} 364 Q ${200 - 52 * bodyW} 396 ${200 - waistHalf - 1} 422 L ${200 + waistHalf + 1} 422 Q ${200 + 52 * bodyW} 396 ${200 + 58 * bodyW} 364 Z`}
        fill={topMat.base}
        stroke={skin.ink}
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      {renderShoes()}
    </g>
  );
}
