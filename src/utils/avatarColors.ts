/**
 * Pure color math utilities for semi-realistic stylized character rendering.
 * Derives hue-shifted shadows, subsurface scattering warmth, highlights,
 * colored ink outlines, and directional light vectors from any base hex color.
 */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

export type AvatarLightDir = 'esquerda' | 'direita' | 'topo' | 'baixo' | 'frontal';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function hexToRgb(hex: string, fallback: RGB = { r: 220, g: 185, b: 155 }): RGB {
  if (!hex || typeof hex !== 'string') return fallback;
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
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
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = clamp(t, 0, 1);
  return rgbToHex({
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  });
}

/** Shift hue, saturation, and lightness for painterly color-temperature shading */
export function shiftColor(hex: string, dh: number, ds: number, dl: number): string {
  const hsl = rgbToHsl(hexToRgb(hex));
  return rgbToHex(
    hslToRgb({
      h: hsl.h + dh,
      s: clamp(hsl.s + ds, 0, 100),
      l: clamp(hsl.l + dl, 3, 98),
    })
  );
}

/**
 * Derive a complete semi-realistic skin tone ramp (highlight, base, warm SSS,
 * mid-shadow, deep ambient occlusion, inner ear, natural lip, and warm ink line).
 */
export function deriveSkinRamp(skinHex: string, customShade?: string, outlineBase?: string) {
  const hsl = rgbToHsl(hexToRgb(skinHex));
  const isWarmSkin = hsl.h <= 55 || hsl.h >= 325;
  const highlight = shiftColor(skinHex, isWarmSkin ? 4 : -4, -6, hsl.l > 86 ? 5 : 10);
  const midShade = customShade
    ? mixHex(customShade, shiftColor(skinHex, isWarmSkin ? -8 : 12, 8, -14), 0.35)
    : shiftColor(skinHex, isWarmSkin ? -8 : 12, 8, -13);
  const deepAO = shiftColor(midShade, isWarmSkin ? -12 : 14, 10, -18);
  const sss = isWarmSkin
    ? mixHex(midShade, '#d9483b', hsl.l < 35 ? 0.24 : 0.32)
    : mixHex(midShade, '#8b5cf6', 0.25);
  const innerEar = mixHex(midShade, sss, 0.55);
  const naturalLip = isWarmSkin
    ? mixHex(skinHex, hsl.l < 36 ? '#4a1d1f' : '#a84a4c', 0.48)
    : mixHex(skinHex, '#4c3f6e', 0.42);
  const tintedInk = shiftColor(skinHex, isWarmSkin ? -10 : 12, 6, -Math.min(hsl.l - 10, 48));
  const ink = outlineBase ? mixHex(tintedInk, outlineBase, 0.48) : tintedInk;

  return {
    base: skinHex,
    highlight,
    midShade,
    deepAO,
    sss,
    innerEar,
    naturalLip,
    ink,
  };
}

/** Derive root shadow, midtone, bright highlight, and colored ink for hair */
export function deriveHairRamp(hairHex: string, tipHex?: string, outlineBase?: string) {
  const hsl = rgbToHsl(hexToRgb(hairHex));
  const root = shiftColor(hairHex, hsl.h < 180 ? -8 : 10, 6, -Math.min(hsl.l * 0.42, 18));
  const deep = shiftColor(hairHex, hsl.h < 180 ? -12 : 12, 8, -Math.min(hsl.l * 0.62, 28));
  const shine = shiftColor(hairHex, hsl.h < 180 ? 8 : -8, hsl.s < 12 ? 0 : -10, hsl.l > 80 ? 12 : 28);
  const brightSpec = mixHex(shine, '#ffffff', hsl.l > 78 ? 0.65 : 0.42);
  const strandLight = shiftColor(hairHex, 5, -4, hsl.l > 80 ? 6 : 12);
  const tip = tipHex || hairHex;
  const tipShade = shiftColor(tip, -6, 6, -15);
  const tintedInk = shiftColor(hairHex, -6, 6, -Math.min(hsl.l - 6, 36));
  const ink = outlineBase ? mixHex(tintedInk, outlineBase, 0.52) : tintedInk;

  return {
    base: hairHex,
    root,
    deep,
    shine,
    brightSpec,
    strandLight,
    tip,
    tipShade,
    ink,
  };
}

/** Derive fabric/armor highlight, shadow, deep fold, and tinted ink */
export function deriveMaterialRamp(hex: string, outlineBase?: string) {
  const hsl = rgbToHsl(hexToRgb(hex));
  const highlight = shiftColor(hex, 6, -4, hsl.l > 80 ? 8 : 16);
  const shade = shiftColor(hex, -8, 6, -Math.min(hsl.l * 0.35, 16));
  const deep = shiftColor(hex, -12, 8, -Math.min(hsl.l * 0.58, 28));
  const tintedInk = shiftColor(hex, -8, 4, -Math.min(hsl.l - 5, 34));
  const ink = outlineBase ? mixHex(tintedInk, outlineBase, 0.55) : tintedInk;
  return { base: hex, highlight, shade, deep, ink };
}

/** Derive iris limbal ring, rich midtone, and luminous bottom caustic color */
export function deriveIrisRamp(irisHex: string) {
  const hsl = rgbToHsl(hexToRgb(irisHex));
  const limbal = shiftColor(irisHex, -10, 12, -Math.min(hsl.l * 0.65, 34));
  const upperShadow = shiftColor(irisHex, -8, 10, -Math.min(hsl.l * 0.4, 22));
  const caustic = shiftColor(irisHex, 14, 14, hsl.l > 75 ? 12 : 26);
  const causticCore = mixHex(caustic, '#ffffff', 0.48);
  return {
    base: irisHex,
    limbal,
    upperShadow,
    caustic,
    causticCore,
  };
}

/** Directional lighting coordinates for SVG gradients, shadows, and catchlights */
export function getLightVector(dir: AvatarLightDir = 'esquerda') {
  switch (dir) {
    case 'direita':
      return {
        x: 1,
        y: -0.6,
        grad: { x1: '0.88', y1: '0.12', x2: '0.15', y2: '0.92' },
        noseShadowSide: -1,
        rimSide: -1,
        catchX: 0.34,
        catchY: -0.36,
        highlightCx: '62%',
        highlightCy: '32%',
      };
    case 'topo':
      return {
        x: 0,
        y: -1,
        grad: { x1: '0.5', y1: '0.04', x2: '0.5', y2: '0.98' },
        noseShadowSide: 0,
        rimSide: 0,
        catchX: -0.18,
        catchY: -0.44,
        highlightCx: '50%',
        highlightCy: '24%',
      };
    case 'baixo':
      return {
        x: 0,
        y: 1,
        grad: { x1: '0.5', y1: '0.98', x2: '0.5', y2: '0.06' },
        noseShadowSide: 0,
        rimSide: 0,
        catchX: 0.22,
        catchY: 0.3,
        highlightCx: '50%',
        highlightCy: '74%',
      };
    case 'frontal':
      return {
        x: 0,
        y: -0.25,
        grad: { x1: '0.5', y1: '0.2', x2: '0.5', y2: '0.98' },
        noseShadowSide: 0,
        rimSide: 0,
        catchX: -0.28,
        catchY: -0.34,
        highlightCx: '50%',
        highlightCy: '40%',
      };
    case 'esquerda':
    default:
      return {
        x: -1,
        y: -0.6,
        grad: { x1: '0.12', y1: '0.12', x2: '0.85', y2: '0.92' },
        noseShadowSide: 1,
        rimSide: 1,
        catchX: -0.34,
        catchY: -0.36,
        highlightCx: '38%',
        highlightCy: '32%',
      };
  }
}
