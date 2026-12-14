import { hexToHsv, hsvToHex } from './visualLogic';

export type KritaPixelTool =
  | 'brush'
  | 'eraser'
  | 'pipette'
  | 'fill'
  | 'colorize'
  | 'lasso'
  | 'marquee'
  | 'wand';

export type KritaVectorTool =
  | 'select'
  | 'pan'
  | 'rect'
  | 'ellipse'
  | 'star'
  | 'polygon'
  | 'line'
  | 'pen'
  | 'freehand'
  | 'text';

export interface KeyEventLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  targetTagName?: string;
  targetIsContentEditable?: boolean;
}

export type KritaPixelAction =
  | { type: 'tool'; tool: KritaPixelTool }
  | { type: 'toggleEraser' }
  | { type: 'brushSize'; direction: -1 | 1 }
  | { type: 'brushOpacity'; delta: number }
  | { type: 'colorValue'; delta: number }
  | { type: 'swapColor' }
  | { type: 'resetColor' }
  | { type: 'prevPreset' }
  | { type: 'toggleWrap' }
  | { type: 'cycleSymmetry' }
  | { type: 'cycleAssistant' }
  | { type: 'toggleTimeline' }
  | { type: 'toggleRef' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'zoom'; mode: 'in' | 'out' | '100' | 'fit' }
  | { type: 'deselect' }
  | { type: 'clearSelection' }
  | { type: 'newLayer' }
  | { type: 'newGroup' }
  | { type: 'duplicateLayer' }
  | { type: 'stepLayer'; delta: -1 | 1 }
  | { type: 'stepFrame'; delta: -1 | 1 };

export type KritaVectorAction =
  | { type: 'tool'; tool: KritaVectorTool }
  | { type: 'toggleSymmetry' }
  | { type: 'toggleRef' }
  | { type: 'toggleGrid' }
  | { type: 'zoom'; mode: 'in' | 'out' | '100' | 'fit' }
  | { type: 'deselect' }
  | { type: 'colorValue'; delta: number };

export function isEditableTarget(targetTagName?: string, targetIsContentEditable?: boolean): boolean {
  if (targetIsContentEditable) return true;
  if (!targetTagName) return false;
  const tag = targetTagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function stepBrushSize(current: number, direction: -1 | 1): number {
  const step = current <= 8 && direction < 0 ? 1 : current < 8 && direction > 0 ? 1 : current < 24 ? 2 : 4;
  return Math.max(1, Math.min(96, current + direction * step));
}

export function stepBrushOpacity(current: number, delta: number): number {
  const pct = Math.round(current * 100) + Math.round(delta * 100);
  return Math.max(0.1, Math.min(1, pct / 100));
}

export function adjustHexLightness(hex: string, deltaV: number): string {
  const { h, s, v } = hexToHsv(hex);
  const nextV = Math.max(0, Math.min(1, v + deltaV));
  return hsvToHex(h, s, nextV);
}

/**
 * Resolves authentic Krita keyboard shortcuts for the Pixel editor inside /Novo.
 * Returns null if the event is not handled or originates from an editable control.
 */
export function resolveKritaPixelShortcut(ev: KeyEventLike): KritaPixelAction | null {
  if (isEditableTarget(ev.targetTagName, ev.targetIsContentEditable)) return null;

  const mod = Boolean(ev.ctrlKey || ev.metaKey);
  const shift = Boolean(ev.shiftKey);
  const alt = Boolean(ev.altKey);
  const rawKey = ev.key;
  const key = rawKey.toLowerCase();

  // Modifier combinations (Ctrl / Cmd)
  if (mod && !alt) {
    if (key === 'z') {
      return shift ? { type: 'redo' } : { type: 'undo' };
    }
    if (key === 'y' && !shift) {
      return { type: 'redo' };
    }
    if (key === 'r' && !shift) {
      return { type: 'tool', tool: 'marquee' };
    }
    if (key === 'a' && shift) {
      return { type: 'deselect' };
    }
    if (key === '0' && !shift) {
      return { type: 'zoom', mode: 'fit' };
    }
    if ((rawKey === '+' || rawKey === '=') && !shift) {
      return { type: 'zoom', mode: 'in' };
    }
    if (rawKey === '-' && !shift) {
      return { type: 'zoom', mode: 'out' };
    }
    if (key === 'g' && !shift) {
      return { type: 'newGroup' };
    }
    if (key === 'j' && !shift) {
      return { type: 'duplicateLayer' };
    }
    return null;
  }

  if (alt || mod) return null;

  // Special non-letter keys
  if (rawKey === 'Escape') return { type: 'deselect' };
  if (rawKey === 'Delete' || rawKey === 'Backspace') return { type: 'clearSelection' };
  if (rawKey === 'Insert') return { type: 'newLayer' };
  if (rawKey === 'PageUp') return { type: 'stepLayer', delta: -1 };
  if (rawKey === 'PageDown') return { type: 'stepLayer', delta: 1 };
  if (rawKey === '[' || ev.code === 'BracketLeft') return { type: 'brushSize', direction: -1 };
  if (rawKey === ']' || ev.code === 'BracketRight') return { type: 'brushSize', direction: 1 };
  if (rawKey === '/') return { type: 'prevPreset' };
  if (rawKey === ',' || rawKey === '<') return { type: 'stepFrame', delta: -1 };
  if (rawKey === '.' || rawKey === '>') return { type: 'stepFrame', delta: 1 };
  if (rawKey === '+' || rawKey === '=') return { type: 'zoom', mode: 'in' };
  if (rawKey === '-' || rawKey === '_') return { type: 'zoom', mode: 'out' };

  if (shift) return null;

  // Single-key Krita defaults
  switch (key) {
    case 'b':
      return { type: 'tool', tool: 'brush' };
    case 'e':
      return { type: 'toggleEraser' };
    case 'p':
      return { type: 'tool', tool: 'pipette' };
    case 'f':
      return { type: 'tool', tool: 'fill' };
    case 'g':
      return { type: 'tool', tool: 'colorize' };
    case 's':
      return { type: 'tool', tool: 'lasso' };
    case 'q':
      return { type: 'tool', tool: 'wand' };
    case 'i':
      return { type: 'brushOpacity', delta: -0.1 };
    case 'o':
      return { type: 'brushOpacity', delta: 0.1 };
    case 'k':
      return { type: 'colorValue', delta: -0.08 };
    case 'l':
      return { type: 'colorValue', delta: 0.08 };
    case 'x':
      return { type: 'swapColor' };
    case 'd':
      return { type: 'resetColor' };
    case 'w':
      return { type: 'toggleWrap' };
    case 'm':
      return { type: 'cycleSymmetry' };
    case 'h':
      return { type: 'cycleAssistant' };
    case 't':
      return { type: 'toggleTimeline' };
    case 'r':
      return { type: 'toggleRef' };
    case '1':
      return { type: 'zoom', mode: '100' };
    case '2':
      return { type: 'zoom', mode: 'fit' };
    default:
      return null;
  }
}

/**
 * Resolves Krita-aligned keyboard shortcuts for the Vetor editor inside /Novo.
 */
export function resolveKritaVectorShortcut(ev: KeyEventLike): KritaVectorAction | null {
  if (isEditableTarget(ev.targetTagName, ev.targetIsContentEditable)) return null;

  const mod = Boolean(ev.ctrlKey || ev.metaKey);
  const shift = Boolean(ev.shiftKey);
  const alt = Boolean(ev.altKey);
  const rawKey = ev.key;
  const key = rawKey.toLowerCase();

  if (mod && !alt) {
    if (key === 'a' && shift) return { type: 'deselect' };
    if (key === '0' && !shift) return { type: 'zoom', mode: 'fit' };
    if (rawKey === '+' || rawKey === '=') return { type: 'zoom', mode: 'in' };
    if (rawKey === '-') return { type: 'zoom', mode: 'out' };
    return null;
  }

  if (alt || mod) return null;

  if (rawKey === '+' || rawKey === '=') return { type: 'zoom', mode: 'in' };
  if (rawKey === '-' || rawKey === '_') return { type: 'zoom', mode: 'out' };

  if (shift) return null;

  switch (key) {
    case 'v':
      return { type: 'tool', tool: 'select' };
    case 'h':
      return { type: 'tool', tool: 'pan' };
    case 'b':
      return { type: 'tool', tool: 'freehand' };
    case 'p':
      return { type: 'tool', tool: 'pen' };
    case 'r':
      return { type: 'tool', tool: 'rect' };
    case 'o':
      return { type: 'tool', tool: 'ellipse' };
    case 's':
      return { type: 'tool', tool: 'star' };
    case 'g':
      return { type: 'tool', tool: 'polygon' };
    case 'f':
      return { type: 'tool', tool: 'line' };
    case 't':
      return { type: 'tool', tool: 'text' };
    case 'm':
      return { type: 'toggleSymmetry' };
    case 'w':
      return { type: 'toggleGrid' };
    case 'k':
      return { type: 'colorValue', delta: -0.08 };
    case 'l':
      return { type: 'colorValue', delta: 0.08 };
    case '1':
      return { type: 'zoom', mode: '100' };
    case '2':
    case '0':
      return { type: 'zoom', mode: 'fit' };
    default:
      return null;
  }
}
