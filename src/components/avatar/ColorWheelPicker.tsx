import { useCallback, useEffect, useRef, useState } from 'react';
import { hexToHsv, hsvToHex } from '../../utils/mediaConvert';

interface ColorWheelPickerProps {
  value: string;
  onChange: (hex: string) => void;
  size?: number;
  label?: string;
}

export function ColorWheelPicker({
  value,
  onChange,
  size = 136,
  label = 'Roda de Cor',
}: ColorWheelPickerProps) {
  const wheelRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hexDraft, setHexDraft] = useState(value.toUpperCase());

  useEffect(() => {
    setHsv((prev) => {
      const parsed = hexToHsv(value);
      // Preserve hue/sat if value is pure black/white and user just slid brightness
      if (parsed.v === 0) return { ...prev, v: 0 };
      if (parsed.s === 0) return { ...prev, s: 0, v: parsed.v };
      return parsed;
    });
    setHexDraft(value.toUpperCase());
  }, [value]);

  // Draw HSV color wheel onto canvas whenever brightness (v) or size changes
  useEffect(() => {
    const canvas = wheelRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const r = size / 2;
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const vNorm = Math.max(0.08, hsv.v);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - r + 0.5;
        const dy = y - r + 0.5;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const idx = (y * size + x) * 4;
        if (dist > r) {
          data[idx + 3] = 0;
          continue;
        }
        const sat = Math.min(1, dist / r);
        let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (deg < 0) deg += 360;

        // Convert HSV -> RGB inline for fast pixel generation
        const hSector = (deg / 60) % 6;
        const c = vNorm * sat;
        const xVal = c * (1 - Math.abs((hSector % 2) - 1));
        const m = vNorm - c;
        let rr = 0;
        let gg = 0;
        let bb = 0;
        if (hSector < 1) {
          rr = c;
          gg = xVal;
        } else if (hSector < 2) {
          rr = xVal;
          gg = c;
        } else if (hSector < 3) {
          gg = c;
          bb = xVal;
        } else if (hSector < 4) {
          gg = xVal;
          bb = c;
        } else if (hSector < 5) {
          rr = xVal;
          bb = c;
        } else {
          rr = c;
          bb = xVal;
        }

        data[idx] = Math.round((rr + m) * 255);
        data[idx + 1] = Math.round((gg + m) * 255);
        data[idx + 2] = Math.round((bb + m) * 255);
        // Smooth edge antialiasing on outer 1.2px
        data[idx + 3] = dist > r - 1.2 ? Math.round(Math.max(0, (r - dist) / 1.2) * 255) : 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [hsv.v, size]);

  const pickAtPoint = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = wheelRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const r = rect.width / 2;
      const dx = clientX - rect.left - r;
      const dy = clientY - rect.top - r;
      const dist = Math.min(r, Math.sqrt(dx * dx + dy * dy));
      const sat = Math.max(0, Math.min(1, dist / Math.max(1, r)));
      let hue = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (hue < 0) hue += 360;
      const next = { h: hue, s: sat, v: hsv.v };
      setHsv(next);
      const hex = hsvToHex(next.h, next.s, next.v);
      setHexDraft(hex.toUpperCase());
      onChange(hex);
    },
    [hsv.v, onChange]
  );

  const markerRadius = (hsv.s * size) / 2;
  const markerAngle = (hsv.h * Math.PI) / 180;
  const markerX = size / 2 + Math.cos(markerAngle) * markerRadius;
  const markerY = size / 2 + Math.sin(markerAngle) * markerRadius;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-3 p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <canvas
          ref={wheelRef}
          width={size}
          height={size}
          aria-label={label}
          role="slider"
          aria-valuetext={hexDraft}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            pickAtPoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            pickAtPoint(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className="rounded-full cursor-crosshair touch-none shadow-inner ring-1 ring-white/15 block"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full border-2 border-white shadow-[0_0_4px_rgba(0,0,0,0.85)]"
          style={{
            left: `${markerX}px`,
            top: `${markerY}px`,
            backgroundColor: value,
          }}
        />
      </div>

      <div className="flex-1 min-w-0 w-full space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[var(--cg-ink-muted)] truncate">
            {label}
          </span>
          <div className="flex items-center gap-1.5">
            <span
              className="w-5 h-5 rounded-md border border-white/20 shrink-0"
              style={{ backgroundColor: value }}
            />
            <input
              type="text"
              value={hexDraft}
              maxLength={7}
              aria-label={`Hex ${label}`}
              onChange={(e) => {
                const raw = e.target.value;
                setHexDraft(raw.toUpperCase());
                if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
                  setHsv(hexToHsv(raw));
                  onChange(raw.toLowerCase());
                }
              }}
              className="w-[74px] px-1.5 py-0.5 rounded-md bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[11px] font-mono text-[var(--cg-ink)] uppercase focus:outline-none focus:border-[var(--cg-accent)]"
            />
          </div>
        </div>

        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[10px] text-[var(--cg-ink-muted)]">
            <span>Luminosidade</span>
            <span className="font-mono tabular-nums">{Math.round(hsv.v * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(hsv.v * 100)}
            onChange={(e) => {
              const nextV = Number(e.target.value) / 100;
              const next = { ...hsv, v: nextV };
              setHsv(next);
              const hex = hsvToHex(next.h, next.s, next.v);
              setHexDraft(hex.toUpperCase());
              onChange(hex);
            }}
            className="w-full h-2 rounded-full accent-[var(--cg-accent)] cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
}
