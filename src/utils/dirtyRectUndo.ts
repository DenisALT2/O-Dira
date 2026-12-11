/**
 * Dirty-Rectangle Undo Manager for Pixel Painting (PhotoCraft)
 * + Integer Canvas 2D coordinate helper.
 *
 * Instead of cloning the full canvas ImageData on every brush stroke,
 * stores only the changed bounding rectangle `[x, y, width, height]`.
 */

export interface DirtyRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DirtyRectUndoEntry {
  rect: DirtyRect;
  before: Uint8ClampedArray;
  after: Uint8ClampedArray;
}

export function toIntCanvasCoord(value: number): number {
  return Math.round(value);
}

export function clampDirtyRect(
  rect: DirtyRect,
  canvasWidth: number,
  canvasHeight: number
): DirtyRect | null {
  const x = Math.max(0, Math.floor(rect.x));
  const y = Math.max(0, Math.floor(rect.y));
  const right = Math.min(canvasWidth, Math.ceil(rect.x + rect.width));
  const bottom = Math.min(canvasHeight, Math.ceil(rect.y + rect.height));
  const width = right - x;
  const height = bottom - y;
  if (width <= 0 || height <= 0) return null;
  return { x, y, width, height };
}

export class DirtyRectUndoStack {
  private undoStack: DirtyRectUndoEntry[] = [];
  private redoStack: DirtyRectUndoEntry[] = [];
  private readonly maxEntries: number;

  constructor(maxEntries = 40) {
    this.maxEntries = maxEntries;
  }

  push(entry: DirtyRectUndoEntry): void {
    this.undoStack.push(entry);
    if (this.undoStack.length > this.maxEntries) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  undo(): DirtyRectUndoEntry | null {
    const entry = this.undoStack.pop() ?? null;
    if (entry) this.redoStack.push(entry);
    return entry;
  }

  redo(): DirtyRectUndoEntry | null {
    const entry = this.redoStack.pop() ?? null;
    if (entry) this.undoStack.push(entry);
    return entry;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
