import { useEffect, useState } from 'react';
import {
  Camera,
  Code2,
  Pause,
  Play,
  Sliders,
  Sparkles,
  Subtitles,
} from 'lucide-react';

type EasingPreset = 'linear' | 'easy_ease' | 'ease_in' | 'ease_out' | 'overshoot';

interface VfxMotionPanelProps {
  clipName: string;
  aspectRatio: '16:9' | '9:16' | '1:1' | '21:9';
  onChangeAspectRatio: (ratio: '16:9' | '9:16' | '1:1' | '21:9') => void;
  onApplyAutoCaption: (captionText: string) => void;
  onNotify: (msg: string) => void;
}

const EASING_BEZIER: Record<EasingPreset, [number, number, number, number]> = {
  linear: [0.25, 0.25, 0.75, 0.75],
  easy_ease: [0.42, 0.0, 0.58, 1.0],
  ease_in: [0.65, 0.0, 1.0, 1.0],
  ease_out: [0.0, 0.0, 0.35, 1.0],
  overshoot: [0.34, 1.45, 0.64, 1.0],
};

function cubicBezierY(t: number, y1: number, y2: number): number {
  const u = 1 - t;
  return 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t;
}

function evaluateSafeExpression(expr: string, timeSec: number): { dx: number; dy: number; rot: number } {
  const clean = expr.trim().toLowerCase();
  const wiggleMatch = clean.match(/wiggle\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/);
  if (wiggleMatch) {
    const freq = Math.min(20, Number(wiggleMatch[1]) || 2);
    const amp = Math.min(80, Number(wiggleMatch[2]) || 8);
    return {
      dx: Math.sin(timeSec * freq * Math.PI * 2) * amp,
      dy: Math.cos(timeSec * freq * 1.37 * Math.PI * 2) * amp * 0.6,
      rot: Math.sin(timeSec * freq * 0.8 * Math.PI * 2) * (amp * 0.25),
    };
  }
  const timeMatch = clean.match(/time\s*\*\s*(-?[\d.]+)/);
  if (timeMatch) {
    return { dx: 0, dy: 0, rot: timeSec * (Number(timeMatch[1]) || 30) };
  }
  if (clean.includes('loopout')) {
    const ping = Math.abs(((timeSec % 2) - 1));
    return { dx: (ping - 0.5) * 40, dy: 0, rot: (ping - 0.5) * 14 };
  }
  return { dx: 0, dy: 0, rot: 0 };
}

export function VfxMotionPanel({
  clipName,
  aspectRatio,
  onChangeAspectRatio,
  onApplyAutoCaption,
  onNotify,
}: VfxMotionPanelProps) {
  const [easing, setEasing] = useState<EasingPreset>('easy_ease');
  const [playing, setPlaying] = useState(false);
  const [timeNorm, setTimeNorm] = useState(0.5); // 0..1
  const [rotX, setRotX] = useState(0);
  const [rotY, setRotY] = useState(0);
  const [perspective, setPerspective] = useState(800);
  const [dofBlur, setDofBlur] = useState(0);

  // Stackable VFX
  const [chromaEnabled, setChromaEnabled] = useState(false);
  const [chromaColor, setChromaColor] = useState('#00FF00');
  const [glowAmount, setGlowAmount] = useState(0);
  const [gaussianBlur, setGaussianBlur] = useState(0);
  const [fractalNoise, setFractalNoise] = useState(0);

  // Safe Expression
  const [expression, setExpression] = useState('wiggle(2, 10)');
  const [expressionEnabled, setExpressionEnabled] = useState(false);

  // Auto-captions & Beat markers
  const [captionDraft, setCaptionDraft] = useState('Legenda sincronizada automaticamente');
  const [beatBpm, setBeatBpm] = useState(120);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setTimeNorm((prev) => (prev + 0.03) % 1);
    }, 45);
    return () => window.clearInterval(id);
  }, [playing]);

  const [x1, y1, x2, y2] = EASING_BEZIER[easing];
  const easedVal = cubicBezierY(timeNorm, y1, y2);
  const exprDelta = expressionEnabled ? evaluateSafeExpression(expression, timeNorm * 4) : { dx: 0, dy: 0, rot: 0 };
  const previewScale = 0.85 + easedVal * 0.25;
  const totalBlur = gaussianBlur + dofBlur * 0.6;

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden bg-[var(--cg-bg)] text-xs">
      {/* Left Preview Stage + Graph Editor */}
      <div className="lg:col-span-7 flex flex-col border-r border-[var(--cg-border)] min-h-0 overflow-y-auto p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white font-medium"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Pausar VFX' : 'Simular Keyframes'}</span>
            </button>
            <span className="text-[var(--cg-ink-muted)] truncate max-w-[180px]">{clipName}</span>
          </div>
          <div className="flex items-center gap-1">
            {(['16:9', '9:16', '1:1', '21:9'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onChangeAspectRatio(r)}
                className={`px-2 py-1 rounded border font-mono text-[10px] ${
                  aspectRatio === r
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-semibold'
                    : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* 2.5D / VFX Live Preview Box */}
        <div
          className="h-56 rounded-xl border border-[var(--cg-border)] bg-[#0B0F17] flex items-center justify-center overflow-hidden relative"
          style={{ perspective: `${perspective}px` }}
        >
          {fractalNoise > 0 && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: fractalNoise / 120,
                backgroundImage:
                  'radial-gradient(rgba(255,255,255,0.35) 1px, transparent 0), radial-gradient(rgba(148,163,184,0.28) 1px, transparent 0)',
                backgroundSize: '12px 12px',
                backgroundPosition: '0 0, 6px 6px',
              }}
            />
          )}
          <div
            className="w-44 h-28 rounded-xl border border-white/25 flex flex-col items-center justify-center text-center px-3 transition-transform duration-75"
            style={{
              background: chromaEnabled
                ? `linear-gradient(135deg, rgba(15,23,42,0.85), rgba(30,41,59,0.55))`
                : 'linear-gradient(135deg, #2563EB 0%, #7C3AED 100%)',
              transform: `translate3d(${exprDelta.dx.toFixed(1)}px, ${exprDelta.dy.toFixed(1)}px, 0) scale(${previewScale.toFixed(3)}) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${exprDelta.rot.toFixed(1)}deg)`,
              filter: `${totalBlur > 0 ? `blur(${totalBlur.toFixed(1)}px)` : ''} ${glowAmount > 0 ? `drop-shadow(0 0 ${glowAmount}px #60A5FA)` : ''}`.trim() || 'none',
            }}
          >
            <span className="font-semibold text-white text-sm">{clipName}</span>
            <span className="text-[10px] text-white/75 font-mono mt-1">
              {aspectRatio} · {easing}
            </span>
          </div>
        </div>

        {/* Bézier Graph Editor */}
        <div className="p-3.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--cg-ink)]">Graph Editor (Curva Bézier)</span>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['linear', 'Linear'],
                  ['easy_ease', 'Easy Ease'],
                  ['ease_in', 'Ease In'],
                  ['ease_out', 'Ease Out'],
                  ['overshoot', 'Overshoot'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEasing(id)}
                  className={`px-2 py-0.5 rounded border text-[10px] ${
                    easing === id
                      ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                      : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <svg viewBox="0 0 240 90" className="w-full h-24 rounded-lg bg-[#0B0F17] border border-[var(--cg-border)]">
            <line x1="20" y1="75" x2="220" y2="75" stroke="#1E293B" strokeWidth="1" />
            <line x1="20" y1="15" x2="220" y2="15" stroke="#1E293B" strokeWidth="1" />
            <path
              d={`M 20 75 C ${20 + x1 * 200} ${75 - y1 * 60}, ${20 + x2 * 200} ${75 - y2 * 60}, 220 15`}
              fill="none"
              stroke="#60A5FA"
              strokeWidth="2.5"
            />
            <circle cx={20 + timeNorm * 200} cy={75 - Math.max(-0.2, Math.min(1.2, easedVal)) * 60} r="4.5" fill="#F472B6" />
          </svg>

          <label className="flex items-center gap-2 text-[var(--cg-ink-muted)]">
            <span>Tempo</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(timeNorm * 100)}
              onChange={(e) => {
                setPlaying(false);
                setTimeNorm(Number(e.target.value) / 100);
              }}
              className="flex-1 accent-[var(--cg-accent)]"
            />
            <span className="font-mono tabular-nums w-10 text-right">{Math.round(timeNorm * 100)}%</span>
          </label>
        </div>
      </div>

      {/* Right VFX / 2.5D / Expressions / Auto-Captions Inspector */}
      <div className="lg:col-span-5 overflow-y-auto p-4 space-y-4 bg-[var(--cg-surface)]">
        {/* 2.5D Camera & Depth of Field */}
        <section className="space-y-2">
          <div className="font-semibold text-[var(--cg-ink)] flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-[var(--cg-accent)]" /> Espaço 2.5D &amp; Câmera DOF
          </div>
          <label className="flex items-center justify-between gap-2 text-[var(--cg-ink-muted)]">
            <span>Rotação X</span>
            <input type="range" min={-55} max={55} value={rotX} onChange={(e) => setRotX(Number(e.target.value))} className="w-36 accent-[var(--cg-accent)]" />
            <span className="font-mono tabular-nums w-9 text-right">{rotX}°</span>
          </label>
          <label className="flex items-center justify-between gap-2 text-[var(--cg-ink-muted)]">
            <span>Rotação Y</span>
            <input type="range" min={-55} max={55} value={rotY} onChange={(e) => setRotY(Number(e.target.value))} className="w-36 accent-[var(--cg-accent)]" />
            <span className="font-mono tabular-nums w-9 text-right">{rotY}°</span>
          </label>
          <label className="flex items-center justify-between gap-2 text-[var(--cg-ink-muted)]">
            <span>Perspectiva</span>
            <input type="range" min={260} max={1400} value={perspective} onChange={(e) => setPerspective(Number(e.target.value))} className="w-36 accent-[var(--cg-accent)]" />
            <span className="font-mono tabular-nums w-9 text-right">{perspective}</span>
          </label>
          <label className="flex items-center justify-between gap-2 text-[var(--cg-ink-muted)]">
            <span>Desfoque DOF</span>
            <input type="range" min={0} max={10} value={dofBlur} onChange={(e) => setDofBlur(Number(e.target.value))} className="w-36 accent-[var(--cg-accent)]" />
            <span className="font-mono tabular-nums w-9 text-right">{dofBlur}px</span>
          </label>
        </section>

        {/* Stackable Effects + Chroma Key */}
        <section className="space-y-2 pt-3 border-t border-[var(--cg-border)]">
          <div className="font-semibold text-[var(--cg-ink)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--cg-accent)]" /> Efeitos &amp; Chroma Key
          </div>
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--cg-ink-muted)]">
              <input
                type="checkbox"
                checked={chromaEnabled}
                onChange={(e) => setChromaEnabled(e.target.checked)}
                className="accent-[var(--cg-accent)]"
              />
              <span>Chroma Key (Keying)</span>
            </label>
            <input
              type="color"
              value={chromaColor}
              onChange={(e) => setChromaColor(e.target.value)}
              className="w-7 h-6 rounded cursor-pointer"
            />
          </div>
          <label className="flex items-center justify-between gap-2 text-[var(--cg-ink-muted)]">
            <span>Glow</span>
            <input type="range" min={0} max={28} value={glowAmount} onChange={(e) => setGlowAmount(Number(e.target.value))} className="w-36 accent-[var(--cg-accent)]" />
            <span className="font-mono tabular-nums w-9 text-right">{glowAmount}</span>
          </label>
          <label className="flex items-center justify-between gap-2 text-[var(--cg-ink-muted)]">
            <span>Gaussian Blur</span>
            <input type="range" min={0} max={12} value={gaussianBlur} onChange={(e) => setGaussianBlur(Number(e.target.value))} className="w-36 accent-[var(--cg-accent)]" />
            <span className="font-mono tabular-nums w-9 text-right">{gaussianBlur}px</span>
          </label>
          <label className="flex items-center justify-between gap-2 text-[var(--cg-ink-muted)]">
            <span>Fractal Noise</span>
            <input type="range" min={0} max={100} value={fractalNoise} onChange={(e) => setFractalNoise(Number(e.target.value))} className="w-36 accent-[var(--cg-accent)]" />
            <span className="font-mono tabular-nums w-9 text-right">{fractalNoise}%</span>
          </label>
        </section>

        {/* Expressions */}
        <section className="space-y-2 pt-3 border-t border-[var(--cg-border)]">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--cg-ink)] flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-[var(--cg-accent)]" /> Expressões (JS)
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--cg-ink-muted)]">
              <input
                type="checkbox"
                checked={expressionEnabled}
                onChange={(e) => setExpressionEnabled(e.target.checked)}
                className="accent-[var(--cg-accent)]"
              />
              <span>Ativar</span>
            </label>
          </div>
          <input
            type="text"
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            placeholder="wiggle(2, 10) ou loopOut('pingpong')"
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] font-mono text-[11px] text-[var(--cg-ink)]"
          />
          <div className="flex flex-wrap gap-1">
            {['wiggle(2, 10)', 'wiggle(5, 22)', 'loopOut("pingpong")', 'time * 45'].map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setExpression(ex);
                  setExpressionEnabled(true);
                }}
                className="px-2 py-0.5 rounded border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] font-mono text-[10px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                {ex}
              </button>
            ))}
          </div>
        </section>

        {/* Auto-Captions & Beat Sync */}
        <section className="space-y-2 pt-3 border-t border-[var(--cg-border)]">
          <div className="font-semibold text-[var(--cg-ink)] flex items-center gap-1.5">
            <Subtitles className="w-3.5 h-3.5 text-[var(--cg-accent)]" /> Legendas &amp; Sincronia de Batida
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={captionDraft}
              onChange={(e) => setCaptionDraft(e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
            />
            <button
              type="button"
              onClick={() => onApplyAutoCaption(captionDraft)}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white font-medium"
            >
              Aplicar
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 text-[var(--cg-ink-muted)]">
            <span className="inline-flex items-center gap-1">
              <Sliders className="w-3 h-3" /> Beat Markers ({beatBpm} BPM)
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={60}
                max={200}
                value={beatBpm}
                onChange={(e) => setBeatBpm(Number(e.target.value) || 120)}
                className="w-14 px-1.5 py-0.5 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] font-mono text-[var(--cg-ink)]"
              />
              <button
                type="button"
                onClick={() => onNotify(`Marcadores de batida (${beatBpm} BPM) sincronizados na timeline.`)}
                className="px-2 py-1 rounded border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
              >
                Marcar
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
