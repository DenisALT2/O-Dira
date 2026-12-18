import { memo, useMemo } from 'react';
import { createDefaultAvatarConfig } from '../../../../../../shared/utils/avatarCatalog';
import type { CharacterAvatarConfig } from '../../../../../../core/types/vault';
import { AvatarSvg } from './AvatarSvg';

export type ThumbKind =
  | 'faceShape'
  | 'ears'
  | 'hairBack'
  | 'hairFront'
  | 'hairSide'
  | 'hairAhoge'
  | 'eyes'
  | 'pupil'
  | 'eyebrows'
  | 'nose'
  | 'mouth'
  | 'faceDetail'
  | 'faceMark'
  | 'outfit'
  | 'outerwear'
  | 'bottomOutfit'
  | 'footwear'
  | 'collar'
  | 'necklace'
  | 'glasses'
  | 'headgear'
  | 'earrings'
  | 'hybridHorns'
  | 'hybridWings'
  | 'hybridMark'
  | 'hybridFangs'
  | 'hybridTail'
  | 'hairStreak'
  | 'facialHair'
  | 'makeup'
  | 'ageDetail'
  | 'legDetail'
  | 'beltStyle'
  | 'gloves'
  | 'backAccessory'
  | 'backdrop'
  | 'effect'
  | 'frame';

export interface ThumbColors {
  skin: string;
  hair: string;
  eye: string;
  accent: string;
  ink: string;
}

const THUMB_VIEWBOX: Record<ThumbKind, string> = {
  faceShape: '104 28 112 122',
  ears: '92 18 136 128',
  hairBack: '78 14 164 188',
  hairFront: '98 22 124 124',
  hairSide: '92 36 136 156',
  hairAhoge: '88 -8 144 128',
  eyes: '124 72 72 48',
  pupil: '132 80 56 34',
  eyebrows: '122 62 76 44',
  nose: '136 92 48 38',
  mouth: '132 106 56 38',
  faceDetail: '110 66 100 94',
  faceMark: '110 64 100 90',
  outfit: '94 144 132 156',
  outerwear: '84 142 152 192',
  bottomOutfit: '92 252 136 220',
  footwear: '100 478 120 142',
  collar: '106 134 108 112',
  necklace: '122 132 76 78',
  glasses: '114 68 92 56',
  headgear: '78 -10 164 158',
  earrings: '104 76 112 66',
  hybridHorns: '80 -12 160 132',
  hybridWings: '44 90 232 180',
  hybridMark: '104 34 112 110',
  hybridFangs: '132 106 56 38',
  hybridTail: '112 220 168 168',
  hairStreak: '78 14 164 188',
  facialHair: '114 94 92 78',
  makeup: '114 66 92 64',
  ageDetail: '108 58 104 96',
  legDetail: '98 330 124 220',
  beltStyle: '106 238 108 82',
  gloves: '46 210 228 160',
  backAccessory: '48 92 224 220',
  backdrop: '32 16 256 256',
  effect: '32 16 256 256',
  frame: '32 16 256 256',
};

function buildThumbConfig(kind: ThumbKind, id: string, colors: ThumbColors): CharacterAvatarConfig {
  const base = createDefaultAvatarConfig();
  const cfg: CharacterAvatarConfig = {
    ...base,
    skinColor: colors.skin || base.skinColor,
    hairColor: colors.hair || base.hairColor,
    eyeColorLeft: colors.eye || base.eyeColorLeft,
    eyeColorRight: colors.eye || base.eyeColorRight,
    outfitColor: colors.accent || '#3B4252',
    outfitAccent: '#EAB308',
    outerwearColor: colors.accent || '#2B2F3A',
    bottomColor: colors.accent || '#252B37',
    footwearColor: colors.accent || '#2B221E',
    headgearColor: colors.accent || '#EFE6D4',
    collarColor: colors.accent || '#EFE6D4',
    necklaceColor: '#D9AD58',
    earringsColor: '#D9AD58',
    glassesColor: '#2B221E',
    backdrop: 'transparente',
    effect: 'nenhum',
    frame: 'nenhum',
    hairBack: 'nenhum',
    hairFront: 'nenhum',
    hairSide: 'nenhum',
    hairTop: 'nenhum',
    hairAhoge: 'nenhum',
    headgear: 'nenhum',
    glasses: 'nenhum',
    earrings: 'nenhum',
    necklace: 'nenhum',
    collar: 'nenhum',
    outerwear: 'nenhum',
    faceMark: 'nenhum',
    faceDetail: 'nenhum',
    makeup: 'nenhum',
    facialHair: 'nenhum',
    hybridHorns: 'nenhum',
    hybridWings: 'nenhum',
    hybridTail: 'nenhum',
    hybridMark: 'nenhum',
    backAccessory: 'nenhum',
    legDetail: 'nenhum',
    beltStyle: 'nenhum',
    shadowIntensity: 0.32,
  };

  switch (kind) {
    case 'faceShape':
      cfg.faceShape = id;
      break;
    case 'ears':
      cfg.ears = id;
      break;
    case 'hairBack':
      cfg.hairBack = id;
      break;
    case 'hairFront':
      cfg.hairFront = id;
      break;
    case 'hairSide':
      cfg.hairSide = id;
      break;
    case 'hairAhoge':
      cfg.hairTop = id;
      cfg.hairAhoge = id;
      break;
    case 'eyes':
      cfg.eyes = id;
      break;
    case 'pupil':
      cfg.eyes = 'brilhante';
      cfg.pupil = id;
      break;
    case 'eyebrows':
      cfg.eyebrows = id;
      break;
    case 'nose':
      cfg.nose = id;
      break;
    case 'mouth':
      cfg.mouth = id;
      break;
    case 'faceDetail':
      cfg.faceDetail = id;
      break;
    case 'faceMark':
      cfg.faceMark = id;
      break;
    case 'outfit':
      cfg.outfit = id;
      break;
    case 'outerwear':
      cfg.outfit = 'camiseta';
      cfg.outfitColor = '#334155';
      cfg.outerwear = id;
      break;
    case 'bottomOutfit':
      cfg.outfit = 'camiseta';
      cfg.bottomOutfit = id;
      break;
    case 'footwear':
      cfg.bottomOutfit = 'short_casual';
      cfg.footwear = id;
      cfg.footStyle = id;
      break;
    case 'collar':
      cfg.outfit = 'camiseta';
      cfg.outfitColor = '#272C36';
      cfg.collar = id;
      break;
    case 'necklace':
      cfg.outfit = 'regata';
      cfg.outfitColor = '#272C36';
      cfg.necklace = id;
      break;
    case 'glasses':
      cfg.glasses = id;
      break;
    case 'headgear':
      cfg.headgear = id;
      break;
    case 'earrings':
      cfg.earrings = id;
      break;
    case 'hybridHorns':
      cfg.hybridHorns = id;
      break;
    case 'hybridWings':
      cfg.hybridWings = id;
      break;
    case 'hybridMark':
      cfg.hybridMark = id;
      break;
    case 'hybridFangs':
      cfg.mouth = 'sereno';
      cfg.hybridFangs = id as CharacterAvatarConfig['hybridFangs'];
      break;
    case 'hybridTail':
      cfg.hybridTail = id;
      break;
    case 'hairStreak':
      cfg.hairFront = 'franja_lateral';
      cfg.hairStreak = id;
      break;
    case 'facialHair':
      cfg.facialHair = id;
      break;
    case 'makeup':
      cfg.makeup = id;
      break;
    case 'ageDetail':
      cfg.ageDetail = id;
      break;
    case 'legDetail':
      cfg.bottomOutfit = 'short_casual';
      cfg.legDetail = id;
      break;
    case 'beltStyle':
      cfg.outfit = 'camiseta';
      cfg.bottomOutfit = 'calca_reta';
      cfg.beltStyle = id;
      break;
    case 'gloves':
      cfg.gloves = id;
      break;
    case 'backAccessory':
      cfg.backAccessory = id;
      break;
    case 'backdrop':
      cfg.backdrop = id;
      break;
    case 'effect':
      cfg.effect = id;
      break;
    case 'frame':
      cfg.frame = id;
      break;
  }

  return cfg;
}

/** Single-source-of-truth thumbnail: renders directly from AvatarSvg cropped to the exact part region */
export const AvatarOptionThumb = memo(function AvatarOptionThumb({
  kind,
  id,
  colors,
}: {
  kind: ThumbKind;
  id: string;
  colors: ThumbColors;
}) {
  const isNone = id === 'nenhum' || id === 'nenhuma' || id === 'oculto';
  const thumbCfg = useMemo(
    () => (isNone ? null : buildThumbConfig(kind, id, colors)),
    [isNone, kind, id, colors.skin, colors.hair, colors.eye, colors.accent, colors.ink]
  );

  if (isNone || !thumbCfg) {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full pointer-events-none" aria-hidden="true">
        <path
          d="M17 17 L47 47 M47 17 L17 47"
          stroke="#CBD5E1"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <AvatarSvg
      config={thumbCfg}
      transparent={kind !== 'backdrop'}
      cropMode="full"
      viewBoxOverride={THUMB_VIEWBOX[kind]}
      className="w-full h-full pointer-events-none"
    />
  );
});
