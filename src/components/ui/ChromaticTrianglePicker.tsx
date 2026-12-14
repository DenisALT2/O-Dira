import { useCallback, useEffect, useRef } from 'react';
import { hexToHsv, hsvToHex } from '../../utils/visualLogic';

export interface ChromaticTrianglePickerProps {
  color: string;
  onChange: (hex: string) => void;
  size?: number;
  swatches?: string[];
  compact?: boolean;
  label?: string;
}

const DEFAULT_SWATCHES = [
  '#F8FAFC',
  '#CBD5E1',
  '#64748B',
  '#1E293B',
  '#0B0F17',
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#22C55E',
  '#14B8A6',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#F43F5E',
];

function getTriangleVertices(cx: number, cy: number, r: number, hueDeg: number) {
  const a0 = ((hueDeg - 90) * Math.PI) / 180;
  const a1 = a0 + (2 * Math.PI) / 3; // white vertex
  const a2 = a0 + (4 * Math.PI) / 3; // black vertex
  return {
    hue: { x: cx + Math.cos(a0) * r, y: cy + Math.sin(a0) * r },
    white: { x: cx + Math.cos(a1) * r, y: cy + Math.sin(a1) * r },
    black: { x: cx + Math.cos(a2) * r, y: cy + Math.sin(a2) * r },
  };
}

function barycentricCoords(
  px: number,
  py: number,
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number }
) {
  const v0x = b.x - a.x;
  const v0y = b.y - a.y;
  const v1x = c.x - a.x;
  const v1y = c.y - a.y;
  const v2x = px - a.x;
  const v2y = py - a.y;
  const denom = v0x * v1y - v1x * v0y;
  if (Math.abs(denom) < 1e-6) return { u: 1, v: 0, w: 0 };
  const v = (v2x * v1y - v1x * v2y) / denom;
  const w = (v0x * v2y - v2x * v0y) / denom;
  const u = 1 - v - w;
  return { u, v, w };
}

function clampBarycentric(u: number, v: number, w: number) {
  // Project onto simplex u>=0, v>=0, w>=0, u+v+w=1
  let nu = Math.max(0, u);
  let nv = Math.max(0, v);
  let nw = Math.max(0, w);
  const sum = nu + nv + nw;
  if (sum <= 1e-6) return { u: 1 / 3, v: 1 / 3, w: 1 / 3 };
  nu /= sum;
  nv /= sum;
  nw /= sum;
  return { u: nu, v: nv, w: nw };
}

/**
 * Embedded Chromatic Triangle (Krita-style HSV Hue Ring + Inscribed SV Triangle).
 * Renders cleanly at devicePixelRatio with zero external dependencies.
 */
export function ChromaticTrianglePicker({
  color,
  onChange,
  size = 168,
  swatches = DEFAULT_SWATCHES,
  compact = false,
  label,
}: ChromaticTrianglePickerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragModeRef = useRef<'ring' | 'tri' | null>(null);
  const hsvRef = useRef(hexToHsv(color));

  // Sync hue carefully so white/black/grey doesn't snap hue to 0 while dragging
  const parsed = hexToHsv(color);
  if (parsed.s > 0.02 && parsed.v > 0.02) {
    hsvRef.current = parsed;
  } else {
    hsvRef.current = { h: hsvRef.current.h, s: parsed.s, v: parsed.v };
  }

  const ringWidth = Math.max(14, Math.round(size * 0.115));
  const outerR = size / 2 - 4;
  const innerR = outerR - ringWidth;
  const triR = innerR - 4;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxSize = Math.round(size * dpr);
    if (canvas.width !== pxSize || canvas.height !== pxSize) {
      canvas.width = pxSize;
      canvas.height = pxSize;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const { h, s, v } = hsvRef.current;

    // 1. Hue Ring
    const steps = 180;
    const midR = (outerR + innerR) / 2;
    for (let i = 0; i < steps; i++) {
      const deg0 = (i / steps) * 360;
      const deg1 = ((i + 1.35) / steps) * 360;
      const rad0 = ((deg0 - 90) * Math.PI) / 180;
      const rad1 = ((deg1 - 90) * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(cx, cy, midR, rad0, rad1);
      ctx.strokeStyle = `hsl(${deg0}, 100%, 50%)`;
      ctx.lineWidth = ringWidth;
      ctx.stroke();
    }

    // Subtle crisp borders around ring
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 2. Inscribed Chromatic Triangle (hue, white, black)
    const verts = getTriangleVertices(cx, cy, triR, h);

    // Draw triangle pixel-accurately onto an offscreen/imageData or layered gradients
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(verts.hue.x, verts.hue.y);
    ctx.lineTo(verts.white.x, verts.white.y);
    ctx.lineTo(verts.black.x, verts.black.y);
    ctx.closePath();
    ctx.clip();

    // Base fill: pure hue
    ctx.fillStyle = hsvToHex(h, 1, 1);
    ctx.fillRect(cx - triR - 2, cy - triR - 2, (triR + 2) * 2, (triR + 2) * 2);

    // White gradient from white vertex to opposite edge midpoint
    const oppWhiteX = (verts.hue.x + verts.black.x) / 2;
    const oppWhiteY = (verts.hue.y + verts.black.y) / 2;
    const gWhite = ctx.createLinearGradient(verts.white.x, verts.white.y, oppWhiteX, oppWhiteY);
    gWhite.addColorStop(0, 'rgba(255,255,255,1)');
    gWhite.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gWhite;
    ctx.fillRect(cx - triR - 2, cy - triR - 2, (triR + 2) * 2, (triR + 2) * 2);

    // Black gradient from black vertex to opposite edge midpoint
    const oppBlackX = (verts.hue.x + verts.white.x) / 2;
    const oppBlackY = (verts.hue.y + verts.white.y) / 2;
    const gBlack = ctx.createLinearGradient(verts.black.x, verts.black.y, oppBlackX, oppBlackY);
    gBlack.addColorStop(0, 'rgba(0,0,0,1)');
    gBlack.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gBlack;
    ctx.fillRect(cx - triR - 2, cy - triR - 2, (triR + 2) * 2, (triR + 2) * 2);

    ctx.restore();

    // Crisp triangle stroke
    ctx.beginPath();
    ctx.moveTo(verts.hue.x, verts.hue.y);
    ctx.lineTo(verts.white.x, verts.white.y);
    ctx.lineTo(verts.black.x, verts.black.y);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 3. Hue indicator on ring
    const hRad = ((h - 90) * Math.PI) / 180;
    const hx = cx + Math.cos(hRad) * midR;
    const hy = cy + Math.sin(hRad) * midR;
    ctx.beginPath();
    ctx.arc(hx, hy, ringWidth * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = hsvToHex(h, 1, 1);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    // 4. SV indicator inside triangle
    // Barycentric mapping: u = v*s (pure hue), w_white = v*(1-s), w_black = 1-v
    const u = v * s;
    const wWhite = v * (1 - s);
    const wBlack = 1 - v;
    const px = u * verts.hue.x + wWhite * verts.white.x + wBlack * verts.black.x;
    const py = u * verts.hue.y + wWhite * verts.white.y + wBlack * verts.black.y;

    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fillStyle = hsvToHex(h, s, v);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 7.2, 0, Math.PI * 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.stroke();

    ctx.restore();
  }, [innerR, outerR, ringWidth, size, triR]);

  useEffect(() => {
    draw();
  }, [color, draw]);

  const updateFromPointer = (clientX: number, clientY: number, mode: 'ring' | 'tri') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * size;
    const y = ((clientY - rect.top) / rect.height) * size;
    const cx = size / 2;
    const cy = size / 2;

    if (mode === 'ring') {
      let deg = (Math.atan2(y - cy, x - cx) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;
      hsvRef.current = { ...hsvRef.current, h: deg };
      onChange(hsvToHex(deg, hsvRef.current.s, hsvRef.current.v));
      draw();
      return;
    }

    const verts = getTriangleVertices(cx, cy, triR, hsvRef.current.h);
    const raw = barycentricCoords(x, y, verts.hue, verts.white, verts.black);
    const clamped = clampBarycentric(raw.u, raw.v, raw.w);
    // u = v*s, v_white = v*(1-s), w_black = 1-v
    const nextV = Math.max(0, Math.min(1, 1 - clamped.w));
    const nextS = nextV > 1e-4 ? Math.max(0, Math.min(1, clamped.u / nextV)) : 0;
    hsvRef.current = { h: hsvRef.current.h, s: nextS, v: nextV };
    onChange(hsvToHex(hsvRef.current.h, nextS, nextV));
    draw();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * size;
    const y = ((e.clientY - rect.top) / rect.height) * size;
    const dist = Math.hypot(x - size / 2, y - size / 2);
    const mode: 'ring' | 'tri' = dist >= innerR - 3 ? 'ring' : 'tri';
    dragModeRef.current = mode;
    canvas.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, e.clientY, mode);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragModeRef.current) return;
    updateFromPointer(e.clientX, e.clientY, dragModeRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragModeRef.current) return;
    dragModeRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // noop
    }
  };

  return (
    <div className="space-y-2">
      {label && (
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
          <span>{label}</span>
          <span className="font-mono text-[var(--cg-ink)]">{color.toUpperCase()}</span>
        </div>
      )}

      <div className="flex flex-col items-center gap-2">
        <canvas
          ref={canvasRef}
          style={{ width: size, height: size }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label="Triângulo cromático de seleção de cor"
          className="cursor-crosshair select-none touch-none block"
        />

        <div className="w-full flex items-center gap-1.5">
          <span
            className="w-6 h-6 rounded-md border border-white/20 shrink-0 shadow-inner"
            style={{ backgroundColor: color }}
            title={color.toUpperCase()}
          />
          <input
            type="text"
            value={color.toUpperCase()}
            onChange={(e) => {
              const raw = e.target.value.trim();
              if (/^#?[0-9a-fA-F]{6}$/.test(raw)) {
                onChange(raw.startsWith('#') ? raw : `#${raw}`);
              }
            }}
            aria-label="Código hexadecimal da cor"
            className="flex-1 min-w-0 px-2 py-1 rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px] font-mono text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
          />
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#3B82F6'}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Seletor nativo de cor"
            title="Seletor nativo"
            className="w-6 h-6 rounded cursor-pointer bg-transparent border border-[var(--cg-border)] shrink-0"
          />
        </div>
      </div>

      {!compact && swatches.length > 0 && (
        <div className="grid grid-cols-7 gap-1 pt-0.5">
          {swatches.map((sw) => {
            const active = sw.toLowerCase() === color.toLowerCase();
            return (
              <button
                key={sw}
                type="button"
                onClick={() => onChange(sw)}
                aria-label={`Cor ${sw}`}
                title={sw}
                style={{ backgroundColor: sw }}
                className={`h-4 rounded border transition-transform ${
                  active
                    ? 'border-white scale-110 ring-1 ring-[var(--cg-accent)]'
                    : 'border-white/15 hover:scale-105'
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
