import type { CharacterAvatarConfig, CharacterViewAngle } from '../../../../../../core/types/vault';
import { clamp, deriveMaterialRamp, deriveSkinRamp } from '../../../../../../shared/utils/avatarColors';
import { getBodyMetrics } from './avatarOutfit';

export interface FullBodyRenderCtx {
  c: CharacterAvatarConfig;
  angle: CharacterViewAngle;
  skin: ReturnType<typeof deriveSkinRamp>;
  sw: number;
  shadowScale: number;
  hidden?: Record<string, boolean>;
}

interface LimbArmSpec {
  upperAngle: number;
  lowerAngle: number;
  handAngle: number;
}

function resolveArmSpec(pose: string | undefined, side: 'left' | 'right'): LimbArmSpec {
  const s = side === 'left' ? 1 : -1;
  switch (pose) {
    case 'cintura':
      return { upperAngle: 26 * s, lowerAngle: -56 * s, handAngle: -10 * s };
    case 'cruzado':
      return { upperAngle: 14 * s, lowerAngle: -78 * s, handAngle: 8 * s };
    case 'aceno':
      return { upperAngle: -128 * s, lowerAngle: -32 * s, handAngle: 12 * s };
    case 'erguido':
      return { upperAngle: -152 * s, lowerAngle: -14 * s, handAngle: 0 };
    case 'atras':
      return { upperAngle: -12 * s, lowerAngle: 18 * s, handAngle: 6 * s };
    case 'bolso':
      return { upperAngle: 16 * s, lowerAngle: -28 * s, handAngle: -12 * s };
    case 'relaxado':
    default:
      return { upperAngle: 10 * s, lowerAngle: -8 * s, handAngle: 0 };
  }
}

export function getAngleHorizontalScale(angle: CharacterViewAngle): number {
  switch (angle) {
    case 'perfil_dir':
    case 'perfil_esq':
      return 0.64;
    case 'tres_quartos':
      return 0.88;
    case 'costas':
    case 'frente':
    default:
      return 1;
  }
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

/**
 * Renders the full lower body (pelvis, thighs, shins, feet, bottoms, leg details, footwear)
 * and articulated arms/hands + outerwear in unified `0 0 320 640` cartoon rig space.
 */
export function renderFullBodyLowerAndArms(ctx: FullBodyRenderCtx) {
  const { c, angle, skin, sw, shadowScale } = ctx;
  const cx = 160;
  const m = getBodyMetrics(c.bodyType);
  const hScale = getAngleHorizontalScale(angle);
  const isProfile = angle === 'perfil_dir' || angle === 'perfil_esq';
  const isBack = angle === 'costas';
  const profileDir = angle === 'perfil_esq' ? -1 : 1;

  const torsoW = clamp(c.torsoWidth ?? 1, 0.8, 1.25);
  const hipW = clamp(c.hipWidth ?? 1, 0.8, 1.28);
  const legLen = clamp(c.legLength ?? 1, 0.84, 1.18);
  const legThick = clamp(c.legThickness ?? 1, 0.78, 1.28);
  const armLen = clamp(c.armLength ?? 1, 0.84, 1.18);
  const armThick = clamp(c.armThickness ?? 1, 0.76, 1.28);
  const handScale = clamp(c.handSize ?? 1, 0.78, 1.26);

  const pelvisBonus =
    c.pelvisShape === 'larga'
      ? 1.12
      : c.pelvisShape === 'estreita'
        ? 0.88
        : c.pelvisShape === 'arredondada'
          ? 1.07
          : 1;

  const waistHalf = m.waistW * torsoW * hScale;
  const hipHalf = (m.waistW + 9) * hipW * pelvisBonus * hScale;
  const pelvisTopY = 260;
  const pelvisBotY = 326;
  const hipJointY = 318;
  const thighLen = 128 * legLen;
  const shinLen = 126 * legLen;
  const kneeY = hipJointY + thighLen;
  const ankleY = kneeY + shinLen;

  const thighHalf = 14.5 * legThick * (isProfile ? 0.92 : 1);
  const kneeHalf = 10.5 * legThick;
  const calfHalf = 12.2 * legThick;
  const ankleHalf = 7.4 * legThick;

  const bottomMat = deriveMaterialRamp(c.bottomColor || '#1e293b', c.outlineColor);
  const bottomAccentMat = deriveMaterialRamp(c.bottomAccent || '#64748b', c.outlineColor);
  const shoeMat = deriveMaterialRamp(c.footwearColor || '#f8fafc', c.outlineColor);
  const legDetMat = deriveMaterialRamp(c.legDetailColor || '#e2e8f0', c.outlineColor);
  const gloveMat = deriveMaterialRamp(c.glovesColor || '#1e293b', c.outlineColor);
  const outerMat = deriveMaterialRamp(c.outerwearColor || '#334155', c.outlineColor);
  const outfitMat = deriveMaterialRamp(c.outfitColor || '#334155', c.outlineColor);

  const bottomId = c.bottomOutfit || 'calca_reta';
  const shoeId = c.footwear || c.footStyle || 'tenis';
  const legDetId = c.legDetail || 'nenhum';
  const outerId = c.outerwear || 'nenhum';

  const hipLx = isProfile ? cx - 4 * profileDir : cx - hipHalf * 0.52;
  const hipRx = isProfile ? cx + 6 * profileDir : cx + hipHalf * 0.52;

  const renderSingleLeg = (side: 'left' | 'right') => {
    const s = side === 'left' ? -1 : 1;
    const hx = side === 'left' ? hipLx : hipRx;
    const kx = isProfile ? hx + (side === 'left' ? -3 : 5) * profileDir : hx + s * 2;
    const ax = isProfile ? kx + (side === 'left' ? -2 : 4) * profileDir : kx + s * 1;
    const footFwd = isProfile ? 20 * profileDir : s * 8;

    const isLongPants =
      bottomId === 'calca_reta' ||
      bottomId === 'calca_larga' ||
      bottomId === 'jeans_skinny' ||
      bottomId === 'legging' ||
      bottomId === 'calca_cargo';
    const isShorts = bottomId === 'short_casual' || bottomId === 'bermuda';
    const pantsFlare = bottomId === 'calca_larga' ? 5.5 : bottomId === 'calca_cargo' ? 3 : 0;

    return (
      <g
        key={side}
        id={`rig-leg-${side === 'left' ? 'l' : 'r'}`}
        data-export-part="body_skin"
      >
        {/* Thigh */}
        <g
          id={`rig-thigh-${side === 'left' ? 'l' : 'r'}`}
          data-rig-bone={side === 'left' ? 'thigh_l' : 'thigh_r'}
          data-pivot-x={hx.toFixed(1)}
          data-pivot-y={hipJointY.toFixed(1)}
        >
          <path
            d={`M${hx - thighHalf},${hipJointY} C${hx - thighHalf - 1.5},${hipJointY + thighLen * 0.45} ${kx - kneeHalf - 1},${kneeY - 12} ${kx - kneeHalf},${kneeY} L${kx + kneeHalf},${kneeY} C${kx + kneeHalf + 1},${kneeY - 12} ${hx + thighHalf + 1.5},${hipJointY + thighLen * 0.45} ${hx + thighHalf},${hipJointY} Z`}
            fill={isLongPants ? bottomMat.base : skin.base}
            stroke={isLongPants ? bottomMat.ink : skin.ink}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          {isShorts && (
            <path
              d={`M${hx - thighHalf - 1.8},${hipJointY - 2} L${hx - thighHalf - 2.4},${hipJointY + (bottomId === 'bermuda' ? 88 : 54)} L${hx + thighHalf + 2.4},${hipJointY + (bottomId === 'bermuda' ? 88 : 54)} L${hx + thighHalf + 1.8},${hipJointY - 2} Z`}
              fill={bottomMat.base}
              stroke={bottomMat.ink}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
          )}
          {legDetId === 'cinto_coxa' && side === 'left' && (
            <rect
              x={hx - thighHalf - 1}
              y={hipJointY + 34}
              width={thighHalf * 2 + 2}
              height={7}
              rx={2}
              fill={legDetMat.base}
              stroke={legDetMat.ink}
              strokeWidth={sw * 0.85}
            />
          )}
        </g>

        {/* Shin / Calf */}
        <g
          id={`rig-shin-${side === 'left' ? 'l' : 'r'}`}
          data-rig-bone={side === 'left' ? 'shin_l' : 'shin_r'}
          data-pivot-x={kx.toFixed(1)}
          data-pivot-y={kneeY.toFixed(1)}
        >
          <path
            d={`M${kx - kneeHalf},${kneeY} C${kx - calfHalf - pantsFlare},${kneeY + shinLen * 0.34} ${ax - ankleHalf - pantsFlare},${ankleY - 18} ${ax - ankleHalf - pantsFlare * 0.8},${ankleY} L${ax + ankleHalf + pantsFlare * 0.8},${ankleY} C${ax + ankleHalf + pantsFlare},${ankleY - 18} ${kx + calfHalf + pantsFlare},${kneeY + shinLen * 0.34} ${kx + kneeHalf},${kneeY} Z`}
            fill={isLongPants ? bottomMat.base : skin.base}
            stroke={isLongPants ? bottomMat.ink : skin.ink}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          {/* High socks / bandages */}
          {!isLongPants && legDetId === 'meia_alta' && (
            <path
              d={`M${kx - calfHalf + 0.5},${kneeY + 14} L${ax - ankleHalf},${ankleY} L${ax + ankleHalf},${ankleY} L${kx + calfHalf - 0.5},${kneeY + 14} Z`}
              fill={legDetMat.base}
              stroke={legDetMat.ink}
              strokeWidth={sw * 0.9}
            />
          )}
          {legDetId === 'joelheira' && (
            <rect
              x={kx - kneeHalf - 1.5}
              y={kneeY - 8}
              width={kneeHalf * 2 + 3}
              height={16}
              rx={5}
              fill={legDetMat.base}
              stroke={legDetMat.ink}
              strokeWidth={sw * 0.9}
            />
          )}
          {bottomId === 'calca_cargo' && (
            <rect
              x={side === 'left' ? kx - calfHalf - 2 : kx + calfHalf - 5}
              y={kneeY - 28}
              width={7}
              height={18}
              rx={2}
              fill={bottomAccentMat.base}
              stroke={bottomMat.ink}
              strokeWidth={sw * 0.8}
            />
          )}
        </g>

        {/* Foot / Footwear */}
        <g
          id={`rig-foot-${side === 'left' ? 'l' : 'r'}`}
          data-rig-bone={side === 'left' ? 'foot_l' : 'foot_r'}
          data-pivot-x={ax.toFixed(1)}
          data-pivot-y={ankleY.toFixed(1)}
        >
          {shoeId === 'descalco' ? (
            <path
              d={`M${ax - ankleHalf},${ankleY} L${ax - ankleHalf - (s < 0 ? 4 : 1)},${ankleY + 22} Q${ax + footFwd * 0.5},${ankleY + 26} ${ax + ankleHalf + (s > 0 ? 5 : 2)},${ankleY + 22} L${ax + ankleHalf},${ankleY} Z`}
              fill={skin.base}
              stroke={skin.ink}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
          ) : (
            <g>
              {(shoeId === 'bota_curta' || shoeId === 'bota_alta') && (
                <path
                  d={`M${ax - ankleHalf - 2},${ankleY - (shoeId === 'bota_alta' ? 68 : 26)} L${ax - ankleHalf - 1},${ankleY + 4} L${ax + ankleHalf + 1},${ankleY + 4} L${ax + ankleHalf + 2},${ankleY - (shoeId === 'bota_alta' ? 68 : 26)} Z`}
                  fill={shoeMat.base}
                  stroke={shoeMat.ink}
                  strokeWidth={sw}
                  strokeLinejoin="round"
                />
              )}
              <path
                d={`M${ax - ankleHalf - 1.5},${ankleY} L${ax - ankleHalf - (isProfile && profileDir < 0 ? 15 : 3)},${ankleY + 22} Q${ax + footFwd * 0.45},${ankleY + 27} ${ax + ankleHalf + (isProfile && profileDir > 0 ? 15 : 4)},${ankleY + 22} L${ax + ankleHalf + 1.5},${ankleY} Z`}
                fill={shoeId === 'meia' ? legDetMat.base : shoeMat.base}
                stroke={shoeMat.ink}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
              {shoeId === 'tenis' && (
                <path
                  d={`M${ax - ankleHalf - 3},${ankleY + 19} Q${ax + footFwd * 0.45},${ankleY + 25} ${ax + ankleHalf + 4},${ankleY + 19} L${ax + ankleHalf + 4},${ankleY + 23} Q${ax + footFwd * 0.45},${ankleY + 28} ${ax - ankleHalf - 3},${ankleY + 23} Z`}
                  fill="#F8FAFC"
                  stroke={shoeMat.ink}
                  strokeWidth={sw * 0.75}
                />
              )}
            </g>
          )}
        </g>
      </g>
    );
  };

  const renderArmAssembly = (side: 'left' | 'right') => {
    const s = side === 'left' ? -1 : 1;
    const poseKey = side === 'left' ? c.armPoseLeft : c.armPoseRight;
    const spec = resolveArmSpec(poseKey, side);
    const shoulderX = isProfile ? cx + profileDir * 4 : cx + s * (m.shoulderW * torsoW * hScale - 6);
    const shoulderY = 178;
    const upperLen = 68 * armLen;
    const lowerLen = 64 * armLen;
    const uHalf = 8.4 * armThick;
    const lHalf = 6.8 * armThick;

    const hasSleeve = c.outfit !== 'sem_camisa' && c.outfit !== 'regata' && c.outfit !== 'alca';
    const hasGlove = Boolean(c.gloves && c.gloves !== 'nenhum');

    return (
      <g
        key={side}
        id={`rig-arm-upper-${side === 'left' ? 'l' : 'r'}`}
        data-rig-bone={side === 'left' ? 'arm_upper_l' : 'arm_upper_r'}
        data-pivot-x={shoulderX.toFixed(1)}
        data-pivot-y={shoulderY.toFixed(1)}
        data-export-part="body_skin"
        transform={`translate(${shoulderX},${shoulderY}) rotate(${spec.upperAngle})`}
      >
        {/* Upper Arm */}
        <path
          d={`M${-uHalf},0 C${-uHalf - 1},${upperLen * 0.45} ${-lHalf - 1},${upperLen - 8} ${-lHalf},${upperLen} L${lHalf},${upperLen} C${lHalf + 1},${upperLen - 8} ${uHalf + 1},${upperLen * 0.45} ${uHalf},0 Z`}
          fill={outerId !== 'nenhum' ? outerMat.base : hasSleeve ? outfitMat.base : skin.base}
          stroke={outerId !== 'nenhum' ? outerMat.ink : hasSleeve ? outfitMat.ink : skin.ink}
          strokeWidth={sw}
          strokeLinejoin="round"
        />

        {/* Forearm */}
        <g
          id={`rig-arm-lower-${side === 'left' ? 'l' : 'r'}`}
          data-rig-bone={side === 'left' ? 'arm_lower_l' : 'arm_lower_r'}
          data-pivot-x="0"
          data-pivot-y={upperLen.toFixed(1)}
          transform={`translate(0,${upperLen}) rotate(${spec.lowerAngle})`}
        >
          <path
            d={`M${-lHalf},0 C${-lHalf},${lowerLen * 0.45} ${-lHalf * 0.72},${lowerLen - 6} ${-lHalf * 0.72},${lowerLen} L${lHalf * 0.72},${lowerLen} C${lHalf * 0.72},${lowerLen - 6} ${lHalf},${lowerLen * 0.45} ${lHalf},0 Z`}
            fill={outerId === 'sobretudo' || outerId === 'jaqueta_jeans' || outerId === 'moletom_aberto' ? outerMat.base : skin.base}
            stroke={outerId === 'sobretudo' || outerId === 'jaqueta_jeans' || outerId === 'moletom_aberto' ? outerMat.ink : skin.ink}
            strokeWidth={sw}
            strokeLinejoin="round"
          />

          {/* Hand */}
          <g
            id={`rig-hand-${side === 'left' ? 'l' : 'r'}`}
            data-rig-bone={side === 'left' ? 'hand_l' : 'hand_r'}
            data-pivot-x="0"
            data-pivot-y={lowerLen.toFixed(1)}
            transform={`translate(0,${lowerLen}) rotate(${spec.handAngle}) scale(${handScale})`}
          >
            <path
              d={`M-5.5,0 C-7.5,5 -7,13 -4.5,18 C-2.5,21 2.5,21 4.5,18 C7,13 7.5,5 5.5,0 Z`}
              fill={hasGlove ? gloveMat.base : skin.base}
              stroke={hasGlove ? gloveMat.ink : skin.ink}
              strokeWidth={sw / handScale}
              strokeLinejoin="round"
            />
            {/* Thumb silhouette */}
            <path
              d={`M${s * -4.5},4 C${s * -8.5},6 ${s * -8.5},11 ${s * -5},13`}
              fill={hasGlove ? gloveMat.base : skin.base}
              stroke={hasGlove ? gloveMat.ink : skin.ink}
              strokeWidth={(sw * 0.9) / handScale}
              strokeLinecap="round"
            />
          </g>
        </g>
      </g>
    );
  };

  const isSkirt =
    bottomId === 'saia_pregas' || bottomId === 'saia_longa' || bottomId === 'saia_assim';

  return (
    <g>
      {/* Hybrid Tail behind legs */}
      {renderHybridTail(ctx)}

      {/* Back arm in profile view */}
      {isProfile && renderArmAssembly(profileDir > 0 ? 'left' : 'right')}

      {/* Legs */}
      {!isProfile ? (
        <>
          {renderSingleLeg('left')}
          {renderSingleLeg('right')}
        </>
      ) : (
        <>
          {renderSingleLeg(profileDir > 0 ? 'left' : 'right')}
          {renderSingleLeg(profileDir > 0 ? 'right' : 'left')}
        </>
      )}

      {/* Pelvis / Hips Base */}
      <g
        id="rig-pelvis"
        data-rig-bone="pelvis"
        data-pivot-x="160"
        data-pivot-y="300"
        data-export-part="body_skin"
      >
        <path
          d={`M${cx - waistHalf},${pelvisTopY} C${cx - hipHalf},${pelvisTopY + 18} ${cx - hipHalf * 0.98},${pelvisBotY - 12} ${cx - hipHalf * 0.45},${pelvisBotY} L${cx + hipHalf * 0.45},${pelvisBotY} C${cx + hipHalf * 0.98},${pelvisBotY - 12} ${cx + hipHalf},${pelvisTopY + 18} ${cx + waistHalf},${pelvisTopY} Z`}
          fill={isSkirt || bottomId === 'nenhum' ? skin.base : bottomMat.base}
          stroke={isSkirt || bottomId === 'nenhum' ? skin.ink : bottomMat.ink}
          strokeWidth={sw}
          strokeLinejoin="round"
        />

        {/* Skirts */}
        {isSkirt && (
          <g>
            {bottomId === 'saia_pregas' && (
              <g>
                <path
                  d={`M${cx - waistHalf - 1},${pelvisTopY + 2} L${cx - hipHalf - 18},${pelvisBotY + 52} Q${cx},${pelvisBotY + 62} ${cx + hipHalf + 18},${pelvisBotY + 52} L${cx + waistHalf + 1},${pelvisTopY + 2} Z`}
                  fill={bottomMat.base}
                  stroke={bottomMat.ink}
                  strokeWidth={sw}
                  strokeLinejoin="round"
                />
                {[-0.6, -0.2, 0.2, 0.6].map((t) => (
                  <line
                    key={t}
                    x1={cx + t * waistHalf}
                    y1={pelvisTopY + 10}
                    x2={cx + t * (hipHalf + 15)}
                    y2={pelvisBotY + 52}
                    stroke={bottomMat.ink}
                    strokeWidth={sw * 0.72}
                    opacity={0.55}
                  />
                ))}
              </g>
            )}
            {bottomId === 'saia_longa' && (
              <path
                d={`M${cx - waistHalf - 1},${pelvisTopY + 2} C${cx - hipHalf - 8},${pelvisBotY + 40} ${cx - hipHalf - 20},${ankleY - 40} ${cx - hipHalf - 24},${ankleY - 10} Q${cx},${ankleY + 4} ${cx + hipHalf + 24},${ankleY - 10} C${cx + hipHalf + 20},${ankleY - 40} ${cx + hipHalf + 8},${pelvisBotY + 40} ${cx + waistHalf + 1},${pelvisTopY + 2} Z`}
                fill={bottomMat.base}
                stroke={bottomMat.ink}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
            )}
            {bottomId === 'saia_assim' && (
              <path
                d={`M${cx - waistHalf - 1},${pelvisTopY + 2} L${cx - hipHalf - 16},${pelvisBotY + 42} L${cx + hipHalf + 22},${pelvisBotY + 86} L${cx + waistHalf + 1},${pelvisTopY + 2} Z`}
                fill={bottomMat.base}
                stroke={bottomMat.ink}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
            )}
          </g>
        )}

        {/* Belt / Waistband */}
        <rect
          x={cx - waistHalf - 1.5}
          y={pelvisTopY - 2}
          width={waistHalf * 2 + 3}
          height={8}
          rx={2.5}
          fill={bottomAccentMat.base}
          stroke={bottomMat.ink}
          strokeWidth={sw * 0.85}
        />
      </g>

      {/* Outerwear coat/jacket overlay on torso */}
      {outerId !== 'nenhum' && (
        <g data-export-part="body_skin" opacity={isBack ? 0.98 : 1}>
          <path
            d={`M${cx - m.shoulderW * torsoW * hScale + 4},173 L${cx - waistHalf - 6},264 ${outerId === 'sobretudo' || outerId === 'capa_longa' ? `L${cx - hipHalf - 18},440 L${cx + hipHalf + 18},440` : `L${cx - hipHalf - 4},302 L${cx + hipHalf + 4},302`} L${cx + waistHalf + 6},264 L${cx + m.shoulderW * torsoW * hScale - 4},173 Q${cx},182 ${cx - m.shoulderW * torsoW * hScale + 4},173 Z`}
            fill={outerMat.base}
            stroke={outerMat.ink}
            strokeWidth={sw}
            strokeLinejoin="round"
            opacity={outerId === 'capa_curta' || outerId === 'capa_longa' ? 0.92 : 1}
          />
          {!isBack && (outerId === 'jaqueta_jeans' || outerId === 'sobretudo' || outerId === 'moletom_aberto' || outerId === 'colete') && (
            <line
              x1={cx}
              y1={182}
              x2={cx}
              y2={outerId === 'sobretudo' ? 436 : 300}
              stroke={outerMat.ink}
              strokeWidth={sw * 0.9}
              opacity={0.75}
            />
          )}
          <path
            d={`M${cx - waistHalf - 3},254 Q${cx},${254 + 5 * shadowScale} ${cx + waistHalf + 3},254`}
            fill="none"
            stroke={outerMat.shade}
            strokeWidth={sw * 0.85}
            opacity={0.5}
          />
        </g>
      )}

      {/* Front / Both Arms */}
      {!isProfile ? (
        <>
          {renderArmAssembly('left')}
          {renderArmAssembly('right')}
        </>
      ) : (
        renderArmAssembly(profileDir > 0 ? 'right' : 'left')
      )}
    </g>
  );
}
