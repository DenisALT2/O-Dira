import type { StudioVectorShape } from '../../core/types/vault';
import { generateId } from './vaultLogic';

export const MOODBOARD_DRAW_SWATCHES = [
  { hex: '#F8FAFC', label: 'Branco' },
  { hex: '#EF4444', label: 'Vermelho' },
  { hex: '#F59E0B', label: 'Âmbar' },
  { hex: '#10B981', label: 'Esmeralda' },
  { hex: '#38BDF8', label: 'Ciano' },
  { hex: '#6366F1', label: 'Índigo' },
  { hex: '#EC4899', label: 'Rosa' },
  { hex: '#94A3B8', label: 'Cinza' },
] as const;

export const COLOR_NOTE_PRESETS = [
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#10B981',
  '#06B6D4',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#F8FAFC',
  '#1E293B',
] as const;

/** Normalize a user-typed hex string (3 or 6 hex digits, optional #) to uppercase #RRGGBB. */
export function normalizeHexColor(raw: string, fallback = '#EF4444'): string {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((c) => c + c)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  return fallback.toUpperCase();
}

/** Pick dark or white ink based on WCAG relative luminance of a #RRGGBB hex color. */
export function getContrastInkForHex(hex: string): '#FFFFFF' | '#0F172A' {
  const norm = normalizeHexColor(hex, '#1A202C');
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.56 ? '#0F172A' : '#FFFFFF';
}

/** Shortest Euclidean distance from point P to line segment AB. */
export function distancePointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-9) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** Returns true when a point falls within eraser radius of any segment of a freehand stroke. */
export function doesPointHitStroke(
  points: Array<{ x: number; y: number }>,
  pt: { x: number; y: number },
  radius = 14
): boolean {
  if (points.length === 0) return false;
  if (points.length === 1) {
    return Math.hypot(pt.x - points[0].x, pt.y - points[0].y) <= radius;
  }
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (distancePointToSegment(pt.x, pt.y, a.x, a.y, b.x, b.y) <= radius) {
      return true;
    }
  }
  return false;
}

/** Build a CSS filter string for non-destructive vector/raster adjustments. */
export function buildNonDestructiveFilterCss(opts: {
  contrast: number;
  hue: number;
  saturate: number;
  sepia: number;
  shadow: number;
}): string {
  const parts: string[] = [];
  if (opts.contrast !== 100) parts.push(`contrast(${opts.contrast}%)`);
  if (opts.hue !== 0) parts.push(`hue-rotate(${opts.hue}deg)`);
  if (opts.saturate !== 100) parts.push(`saturate(${opts.saturate}%)`);
  if (opts.sepia > 0) parts.push(`sepia(${opts.sepia}%)`);
  if (opts.shadow > 0) {
    parts.push(`drop-shadow(0 ${Math.round(opts.shadow / 2)}px ${opts.shadow}px rgba(0,0,0,0.65))`);
  }
  return parts.join(' ') || 'none';
}

/** Parse an SVG XML string into editable StudioVectorShape objects (works in browser DOMParser). */
export function parseSvgStringToVectorShapes(svgText: string): {
  width: number;
  height: number;
  bgColor: string;
  shapes: StudioVectorShape[];
} {
  try {
    if (typeof DOMParser === 'undefined') {
      return { width: 1080, height: 1080, bgColor: '#121720', shapes: [] };
    }
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svg = doc.querySelector('svg');
    const vb = (svg?.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    const width = Number(svg?.getAttribute('width')) || vb[2] || 1080;
    const height = Number(svg?.getAttribute('height')) || vb[3] || 1080;
    const shapes: StudioVectorShape[] = [];
    let idx = 0;

    svg?.querySelectorAll('rect, circle, ellipse, line, polygon, polyline, text').forEach((el) => {
      idx += 1;
      const tag = el.tagName.toLowerCase();
      const fill = el.getAttribute('fill') || '#3B82F6';
      const stroke = el.getAttribute('stroke') || '#FFFFFF';
      const strokeWidth = Number(el.getAttribute('stroke-width') || 0);
      const opacity = Number(el.getAttribute('opacity') || 1);

      if (tag === 'rect') {
        shapes.push({
          id: generateId('vs'),
          name: `Retângulo ${idx}`,
          kind: 'rect',
          x: Number(el.getAttribute('x') || 0),
          y: Number(el.getAttribute('y') || 0),
          width: Number(el.getAttribute('width') || 120),
          height: Number(el.getAttribute('height') || 120),
          fill: fill === 'none' ? 'none' : fill,
          stroke: stroke === 'none' ? '#FFFFFF' : stroke,
          strokeWidth: stroke === 'none' ? 0 : strokeWidth,
          radius: Number(el.getAttribute('rx') || 0),
          opacity,
          rotation: 0,
        });
      } else if (tag === 'circle') {
        const cx = Number(el.getAttribute('cx') || 100);
        const cy = Number(el.getAttribute('cy') || 100);
        const r = Number(el.getAttribute('r') || 50);
        shapes.push({
          id: generateId('vs'),
          name: `Círculo ${idx}`,
          kind: 'ellipse',
          x: cx - r,
          y: cy - r,
          width: r * 2,
          height: r * 2,
          fill: fill === 'none' ? 'none' : fill,
          stroke: stroke === 'none' ? '#FFFFFF' : stroke,
          strokeWidth: stroke === 'none' ? 0 : strokeWidth,
          opacity,
          rotation: 0,
        });
      } else if (tag === 'ellipse') {
        const cx = Number(el.getAttribute('cx') || 100);
        const cy = Number(el.getAttribute('cy') || 100);
        const rx = Number(el.getAttribute('rx') || 60);
        const ry = Number(el.getAttribute('ry') || 40);
        shapes.push({
          id: generateId('vs'),
          name: `Elipse ${idx}`,
          kind: 'ellipse',
          x: cx - rx,
          y: cy - ry,
          width: rx * 2,
          height: ry * 2,
          fill: fill === 'none' ? 'none' : fill,
          stroke: stroke === 'none' ? '#FFFFFF' : stroke,
          strokeWidth: stroke === 'none' ? 0 : strokeWidth,
          opacity,
          rotation: 0,
        });
      } else if (tag === 'line') {
        const x1 = Number(el.getAttribute('x1') || 0);
        const y1 = Number(el.getAttribute('y1') || 0);
        const x2 = Number(el.getAttribute('x2') || 100);
        const y2 = Number(el.getAttribute('y2') || 100);
        shapes.push({
          id: generateId('vs'),
          name: `Linha ${idx}`,
          kind: 'line',
          x: x1,
          y: y1,
          width: x2 - x1,
          height: y2 - y1,
          fill: 'none',
          stroke: stroke === 'none' ? '#3B82F6' : stroke,
          strokeWidth: strokeWidth || 4,
          opacity,
          rotation: 0,
        });
      } else if (tag === 'polygon' || tag === 'polyline') {
        const raw = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number);
        const pts: Array<{ x: number; y: number }> = [];
        for (let i = 0; i + 1 < raw.length; i += 2) {
          if (Number.isFinite(raw[i]) && Number.isFinite(raw[i + 1])) {
            pts.push({ x: raw[i], y: raw[i + 1] });
          }
        }
        if (pts.length >= 2) {
          const xs = pts.map((p) => p.x);
          const ys = pts.map((p) => p.y);
          const minX = Math.min(...xs);
          const minY = Math.min(...ys);
          shapes.push({
            id: generateId('vs'),
            name: `Caminho ${idx}`,
            kind: 'path',
            x: minX,
            y: minY,
            width: Math.max(4, Math.max(...xs) - minX),
            height: Math.max(4, Math.max(...ys) - minY),
            fill: tag === 'polygon' ? (fill === 'none' ? 'none' : fill) : 'none',
            stroke: stroke === 'none' ? '#FFFFFF' : stroke,
            strokeWidth: stroke === 'none' ? 0 : strokeWidth || 2,
            opacity,
            rotation: 0,
            closed: tag === 'polygon',
            smooth: false,
            points: pts,
          });
        }
      } else if (tag === 'text') {
        const txt = (el.textContent || '').trim();
        if (txt) {
          const fs = Number(el.getAttribute('font-size') || 42);
          shapes.push({
            id: generateId('vs'),
            name: txt.slice(0, 18),
            kind: 'text',
            text: txt,
            fontSize: fs,
            fontWeight: 700,
            x: Number(el.getAttribute('x') || 40),
            y: Math.max(0, Number(el.getAttribute('y') || 80) - fs),
            width: Math.max(60, Math.round(txt.length * fs * 0.6)),
            height: Math.round(fs * 1.2),
            fill: fill === 'none' ? '#FFFFFF' : fill,
            stroke: 'none',
            strokeWidth: 0,
            opacity,
            rotation: 0,
          });
        }
      }
    });

    return { width, height, bgColor: '#121720', shapes };
  } catch {
    return { width: 1080, height: 1080, bgColor: '#121720', shapes: [] };
  }
}

export interface StudioAdjustState {
  brightness: number;
  contrast: number;
  saturate: number;
  hue: number;
  blur: number;
  sepia: number;
  grayscale: number;
  vignette: number;
  rotate: number;
  flipH: boolean;
  flipV: boolean;
  brightnessContrastEnabled: boolean;
  hueSatEnabled: boolean;
  compareOriginal: boolean;
}

export const DEFAULT_STUDIO_ADJUST: StudioAdjustState = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hue: 0,
  blur: 0,
  sepia: 0,
  grayscale: 0,
  vignette: 0,
  rotate: 0,
  flipH: false,
  flipV: false,
  brightnessContrastEnabled: true,
  hueSatEnabled: true,
  compareOriginal: false,
};

export const STUDIO_ADJUST_PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<StudioAdjustState>;
}> = [
  {
    id: 'normal',
    label: 'Normal',
    patch: { brightness: 100, contrast: 100, saturate: 100, sepia: 0, grayscale: 0, hue: 0, blur: 0, vignette: 0 },
  },
  {
    id: 'noir',
    label: 'Noir',
    patch: { grayscale: 100, contrast: 128, brightness: 96, vignette: 45, sepia: 0 },
  },
  {
    id: 'cinema',
    label: 'Cinema',
    patch: { contrast: 118, saturate: 88, brightness: 95, hue: -8, vignette: 35, sepia: 10, grayscale: 0 },
  },
  {
    id: 'quente',
    label: 'Quente',
    patch: { brightness: 105, saturate: 122, sepia: 25, contrast: 106, grayscale: 0 },
  },
  {
    id: 'frio',
    label: 'Frio',
    patch: { brightness: 98, saturate: 92, hue: 14, contrast: 112, sepia: 0, grayscale: 0 },
  },
  {
    id: 'vibrante',
    label: 'Vibrante',
    patch: { saturate: 145, contrast: 114, brightness: 104, grayscale: 0, sepia: 0 },
  },
];

/** Build live CSS filter string from non-destructive StudioAdjustState. */
export function buildStudioAdjustFilterCss(adj: StudioAdjustState): string {
  if (adj.compareOriginal) return 'none';
  const parts: string[] = [];
  if (adj.brightnessContrastEnabled) {
    if (adj.brightness !== 100) parts.push(`brightness(${adj.brightness}%)`);
    if (adj.contrast !== 100) parts.push(`contrast(${adj.contrast}%)`);
  }
  if (adj.hueSatEnabled) {
    if (adj.saturate !== 100) parts.push(`saturate(${adj.saturate}%)`);
    if (adj.hue !== 0) parts.push(`hue-rotate(${adj.hue}deg)`);
  }
  if (adj.blur > 0) parts.push(`blur(${adj.blur}px)`);
  if (adj.sepia > 0) parts.push(`sepia(${adj.sepia}%)`);
  if (adj.grayscale > 0) parts.push(`grayscale(${adj.grayscale}%)`);
  return parts.join(' ') || 'none';
}

/** Combine two optional CSS filter strings cleanly. */
export function mergeCssFilters(...filters: Array<string | undefined | null>): string {
  const active = filters
    .map((f) => (f || '').trim())
    .filter((f) => f.length > 0 && f !== 'none');
  return active.join(' ') || 'none';
}

/** Build CSS transform snippet for non-destructive artboard rotation/flip. */
export function buildStudioAdjustTransformCss(adj: StudioAdjustState): string {
  if (adj.compareOriginal) return '';
  const parts: string[] = [];
  const rot = ((adj.rotate % 360) + 360) % 360;
  if (rot !== 0) parts.push(`rotate(${rot}deg)`);
  if (adj.flipH || adj.flipV) {
    parts.push(`scale(${adj.flipH ? -1 : 1}, ${adj.flipV ? -1 : 1})`);
  }
  return parts.join(' ');
}

/** True when any visual adjustment differs from neutral defaults. */
export function hasActiveStudioAdjustments(adj: StudioAdjustState): boolean {
  return (
    adj.brightness !== 100 ||
    adj.contrast !== 100 ||
    adj.saturate !== 100 ||
    adj.hue !== 0 ||
    adj.blur !== 0 ||
    adj.sepia !== 0 ||
    adj.grayscale !== 0 ||
    adj.vignette !== 0 ||
    ((adj.rotate % 360) + 360) % 360 !== 0 ||
    adj.flipH ||
    adj.flipV
  );
}

/** Compute screen-space brush outline diameter in CSS pixels for the Krita-style brush preview. */
export function computeKritaBrushPreviewPx(opts: {
  brushSize: number;
  displayWidth: number;
  canvasWidth: number;
  zoom: number;
}): number {
  const safeCanvasW = Math.max(1, opts.canvasWidth);
  const safeDisplayW = Math.max(1, opts.displayWidth);
  const safeZoom = Math.max(0.05, opts.zoom);
  const rawPx = Math.max(1, opts.brushSize) * (safeDisplayW / safeCanvasW) * safeZoom;
  return Math.max(4, Math.min(640, Number(rawPx.toFixed(1))));
}

