/**
 * Color-theory & cel-shading ramp engine for O-DIRÃ Vector Character Creator.
 * Generates crisp cel-shaded highlight/shadow tones and harmonious colored line-art
 * derived from each surface's own hue (never flat harsh black).
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function parseHex(hex: string, fallback = '#888888'): Rgb {
  const cleaned = (hex || fallback).trim().replace('#', '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned.length === 6
        ? cleaned
        : fallback.replace('#', '');
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return parseHex(fallback, '#888888');
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    switch (max) {
      case rn:
        h = ((gn - bn) / d) % 6;
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hn < 60) {
    r1 = c;
    g1 = x;
  } else if (hn < 120) {
    r1 = x;
    g1 = c;
  } else if (hn < 180) {
    g1 = c;
    b1 = x;
  } else if (hn < 240) {
    g1 = x;
    b1 = c;
  } else if (hn < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }
  return {
    r: (r1 + m) * 255,
    g: (g1 + m) * 255,
    b: (b1 + m) * 255,
  };
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  const k = clamp(t, 0, 1);
  return rgbToHex({
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  });
}

export function shiftColor(hex: string, dHue: number, dSat: number, dLight: number): string {
  const hsl = rgbToHsl(parseHex(hex));
  return rgbToHex(
    hslToRgb({
      h: hsl.h + dHue,
      s: clamp(hsl.s + dSat, 0, 100),
      l: clamp(hsl.l + dLight, 4, 97),
    })
  );
}

/**
 * Computes a harmonious colored line-art stroke derived directly from the surface color.
 * Preserves chromatic richness (warms skin/warm hues slightly toward burgundy/sienna,
 * cools blues/purples toward indigo) and gently blends with a subtle user tint if custom.
 */
export function deriveColoredLineArt(
  baseHex: string,
  outlineTint = '#2d1c14',
  opts?: { darkness?: number; satBoost?: number; tintMix?: number }
): string {
  const hsl = rgbToHsl(parseHex(baseHex));
  const darkness = opts?.darkness ?? 34;
  const satBoost = opts?.satBoost ?? 14;
  const tintMix = opts?.tintMix ?? 0.14;

  // Hue shift for painterly colored ink (warm hues lean slightly red/plum, cool lean slightly violet/navy)
  const hueShift =
    hsl.s < 8
      ? 0
      : hsl.h >= 15 && hsl.h <= 65
        ? -12
        : hsl.h > 65 && hsl.h <= 170
          ? 12
          : hsl.h > 170 && hsl.h <= 265
            ? 8
            : -6;

  // For very dark surfaces (obsidian, black hair), keep line-art subtly lifted or ultra-deep chromatic
  const targetL =
    hsl.l <= 16
      ? Math.max(5, hsl.l - 5)
      : clamp(hsl.l - darkness, 12, 42);

  const chromaticInk = rgbToHex(
    hslToRgb({
      h: hsl.h + hueShift,
      s: hsl.s < 6 ? clamp(hsl.s + 4, 0, 18) : clamp(hsl.s + satBoost, 22, 72),
      l: targetL,
    })
  );

  // Only let outlineTint nudge slightly so colored line-art stays true to the surface
  return mixHex(chromaticInk, outlineTint, tintMix);
}

export interface SkinRamp {
  base: string;
  highlight: string;
  midShade: string;
  deepShade: string;
  occlusion: string;
  deepAO: string;
  subsurface: string;
  sss: string;
  innerEar: string;
  lipNatural: string;
  naturalLip: string;
  lipShadow: string;
  ink: string;
}

export function deriveSkinRamp(
  skinHex: string,
  explicitShade?: string,
  outlineBase = '#2d1c14'
): SkinRamp {
  const hsl = rgbToHsl(parseHex(skinHex));
  const isWarmSkin = hsl.h < 65 || hsl.h > 315;
  const isFantasyCool = !isWarmSkin && hsl.s > 10;

  // Crisp cel-shaded highlight: warm bounce for natural skins, crisp pale lift for fantasy skins
  const highlight = shiftColor(skinHex, isWarmSkin ? 4 : -4, -6, hsl.l > 82 ? 7 : 11);

  // Crisp cel-shaded primary shadow (under chin, under bangs, neck, ears)
  const autoMid = isWarmSkin
    ? shiftColor(skinHex, -8, 15, hsl.l < 30 ? -9 : -14)
    : isFantasyCool
      ? shiftColor(skinHex, 10, 12, hsl.l < 30 ? -9 : -13)
      : shiftColor(skinHex, -4, 6, -12);

  const midShade =
    explicitShade && explicitShade.startsWith('#') && explicitShade.length >= 4
      ? mixHex(explicitShade, autoMid, 0.2)
      : autoMid;

  // Deep cel-shadow (neck hollow, ear cavity, deepest chin shadow)
  const deepShade = isWarmSkin
    ? shiftColor(midShade, -10, 12, hsl.l < 28 ? -10 : -14)
    : shiftColor(midShade, 12, 10, hsl.l < 28 ? -10 : -14);

  // Ambient occlusion crease (nostril, lash root, inner ear)
  const occlusion = shiftColor(deepShade, isWarmSkin ? -8 : 8, 8, -12);

  // Subtle blush/terminator subsurface tint
  const subsurface = isWarmSkin
    ? mixHex(skinHex, '#ea8c6b', hsl.l < 42 ? 0.26 : 0.22)
    : mixHex(skinHex, '#9d6be0', 0.2);

  const innerEar = mixHex(subsurface, midShade, 0.45);

  const lipNatural = isWarmSkin
    ? mixHex(skinHex, '#c75d68', hsl.l < 42 ? 0.38 : 0.32)
    : mixHex(skinHex, '#7e63ad', 0.35);
  const lipShadow = shiftColor(lipNatural, -6, 10, -18);

  // Colored line-art derived from skin tone mixed gently with espresso ink
  const ink = deriveColoredLineArt(skinHex, outlineBase, {
    darkness: hsl.l > 72 ? 46 : hsl.l > 45 ? 38 : 26,
    satBoost: isWarmSkin ? 16 : 14,
    tintMix: 0.32,
  });

  return {
    base: skinHex,
    highlight,
    midShade,
    deepShade,
    occlusion,
    deepAO: occlusion,
    subsurface,
    sss: subsurface,
    innerEar,
    lipNatural,
    naturalLip: lipNatural,
    lipShadow,
    ink,
  };
}

export interface HairRamp {
  base: string;
  tip: string;
  tipShade: string;
  root: string;
  highlight: string;
  shine: string;
  strandLight: string;
  specular: string;
  brightSpec: string;
  midShade: string;
  deepShade: string;
  deep: string;
  ink: string;
}

export function deriveHairRamp(
  hairHex: string,
  tipHex?: string,
  outlineBase = '#2d1c14'
): HairRamp {
  const hsl = rgbToHsl(parseHex(hairHex));
  const isVeryDark = hsl.l < 22;
  const isVeryLight = hsl.l > 78;

  const highlight = shiftColor(hairHex, 7, isVeryDark ? 10 : -6, isVeryDark ? 20 : isVeryLight ? 9 : 16);
  const specular = shiftColor(hairHex, 10, isVeryDark ? 6 : -14, isVeryDark ? 34 : isVeryLight ? 14 : 28);
  const midShade = shiftColor(hairHex, -7, isVeryDark ? 6 : 8, isVeryDark ? -6 : -15);
  const deepShade = shiftColor(hairHex, -12, isVeryDark ? 6 : 12, isVeryDark ? -11 : -26);

  // Harmonic colored line-art derived from hair color with warm espresso ground
  const ink = deriveColoredLineArt(hairHex, outlineBase, {
    darkness: isVeryLight ? 48 : isVeryDark ? 12 : 36,
    satBoost: 14,
    tintMix: 0.34,
  });

  const tip = tipHex && tipHex.startsWith('#') ? tipHex : shiftColor(hairHex, 12, 10, 12);
  const tipShade = shiftColor(tip, -10, 10, -18);

  return {
    base: hairHex,
    tip,
    tipShade,
    root: midShade,
    highlight,
    shine: highlight,
    strandLight: highlight,
    specular,
    brightSpec: specular,
    midShade,
    deepShade,
    deep: deepShade,
    ink,
  };
}

export interface MaterialRamp {
  base: string;
  highlight: string;
  shade: string;
  deep: string;
  ink: string;
}

export function deriveMaterialRamp(hex: string, outlineBase = '#2d1c14'): MaterialRamp {
  const hsl = rgbToHsl(parseHex(hex));
  const isVeryDark = hsl.l < 20;
  const isVeryLight = hsl.l > 80;

  const highlight = shiftColor(hex, 4, -4, isVeryDark ? 16 : isVeryLight ? 6 : 14);
  const shade = isVeryLight
    ? shiftColor(hex, -8, -14, -20)
    : shiftColor(hex, -7, 8, isVeryDark ? -6 : -15);
  const deep = shiftColor(hex, -12, 10, isVeryDark ? -11 : -26);
  const ink = deriveColoredLineArt(hex, outlineBase, {
    darkness: isVeryLight ? 52 : isVeryDark ? 10 : 38,
    satBoost: 10,
    tintMix: 0.38,
  });

  return { base: hex, highlight, shade, deep, ink };
}

export interface IrisRamp {
  base: string;
  upperDark: string;
  upperShadow: string;
  lowerGlow: string;
  caustic: string;
  causticCore: string;
  limbalRing: string;
  limbal: string;
  pupil: string;
}

export function deriveIrisRamp(eyeHex: string): IrisRamp {
  const hsl = rgbToHsl(parseHex(eyeHex));
  const upperDark = shiftColor(eyeHex, -12, 16, -24);
  const lowerGlow = shiftColor(eyeHex, 14, 18, hsl.l > 68 ? 14 : 24);
  const limbalRing = shiftColor(eyeHex, -14, 14, -36);
  const causticCore = mixHex(lowerGlow, '#ffffff', 0.45);

  return {
    base: eyeHex,
    upperDark,
    upperShadow: upperDark,
    lowerGlow,
    caustic: lowerGlow,
    causticCore,
    limbalRing,
    limbal: limbalRing,
    pupil: shiftColor(eyeHex, -12, 22, -48),
  };
}

export interface LightVector {
  dx: number;
  dy: number;
  x: number;
  y: number;
  rimSide: number;
  catchX: number;
  catchY: number;
  noseShadowSide: number;
  highlightX: number;
  highlightY: number;
  shadowX: number;
  shadowY: number;
  grad: { x1: string; y1: string; x2: string; y2: string };
}

export function getLightVector(dir?: string): LightVector {
  switch (dir) {
    case 'direita':
      return {
        dx: 1,
        dy: -0.35,
        x: 1,
        y: -0.35,
        rimSide: -1,
        catchX: 0.34,
        catchY: -0.36,
        noseShadowSide: -1,
        highlightX: 0.72,
        highlightY: 0.24,
        shadowX: -6,
        shadowY: 4,
        grad: { x1: '0.88', y1: '0.1', x2: '0.12', y2: '0.92' },
      };
    case 'topo':
      return {
        dx: 0,
        dy: -1,
        x: 0,
        y: -1,
        rimSide: 0,
        catchX: -0.22,
        catchY: -0.42,
        noseShadowSide: 1,
        highlightX: 0.5,
        highlightY: 0.14,
        shadowX: 0,
        shadowY: 7,
        grad: { x1: '0.5', y1: '0', x2: '0.5', y2: '1' },
      };
    case 'baixo':
      return {
        dx: 0,
        dy: 0.9,
        x: 0,
        y: 0.9,
        rimSide: 0,
        catchX: -0.22,
        catchY: 0.28,
        noseShadowSide: 1,
        highlightX: 0.5,
        highlightY: 0.82,
        shadowX: 0,
        shadowY: -4,
        grad: { x1: '0.5', y1: '1', x2: '0.5', y2: '0' },
      };
    case 'frontal':
      return {
        dx: 0,
        dy: -0.15,
        x: 0,
        y: -0.15,
        rimSide: 0,
        catchX: -0.26,
        catchY: -0.34,
        noseShadowSide: 1,
        highlightX: 0.5,
        highlightY: 0.32,
        shadowX: 0,
        shadowY: 3,
        grad: { x1: '0.35', y1: '0.08', x2: '0.65', y2: '0.96' },
      };
    case 'esquerda':
    default:
      return {
        dx: -1,
        dy: -0.35,
        x: -1,
        y: -0.35,
        rimSide: 1,
        catchX: -0.34,
        catchY: -0.36,
        noseShadowSide: 1,
        highlightX: 0.28,
        highlightY: 0.24,
        shadowX: 6,
        shadowY: 4,
        grad: { x1: '0.12', y1: '0.1', x2: '0.88', y2: '0.92' },
      };
  }
}
