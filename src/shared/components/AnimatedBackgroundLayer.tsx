import { useCallback, useState, type CSSProperties } from 'react';
import type { ResolvedBackgroundResult } from '../utils/customizationLogic';

interface SolidBloomState {
  id: number;
  x: number;
  y: number;
  size: number;
  durationSec: number;
  delaySec: number;
  tintIndex: number;
}

const BLOOM_TINTS = [
  'color-mix(in srgb, var(--accent-primary) 10%, transparent)',
  'color-mix(in srgb, var(--cg-accent-text, var(--accent-primary)) 8%, transparent)',
  'color-mix(in srgb, var(--accent-primary) 7%, color-mix(in srgb, var(--text-primary) 4%, transparent))',
];

function createBloom(id: number, initialDelay: number): SolidBloomState {
  return {
    id,
    x: 12 + Math.round(Math.random() * 76),
    y: 10 + Math.round(Math.random() * 78),
    size: 360 + Math.round(Math.random() * 260),
    durationSec: 13 + Math.round(Math.random() * 6),
    delaySec: initialDelay,
    tintIndex: Math.floor(Math.random() * BLOOM_TINTS.length),
  };
}

/**
 * Renders subtle, low-opacity temporary radial blooms at randomized positions
 * for solid/preset theme backgrounds.
 */
function AnimatedSolidBlooms() {
  const [blooms, setBlooms] = useState<SolidBloomState[]>(() => [
    createBloom(0, 0),
    createBloom(1, -5),
    createBloom(2, -10),
  ]);

  const handleCycleEnd = useCallback((id: number) => {
    setBlooms((prev) =>
      prev.map((b) =>
        b.id === id
          ? {
              ...b,
              x: 10 + Math.round(Math.random() * 80),
              y: 10 + Math.round(Math.random() * 80),
              size: 340 + Math.round(Math.random() * 280),
              tintIndex: (b.tintIndex + 1 + Math.floor(Math.random() * 2)) % BLOOM_TINTS.length,
            }
          : b
      )
    );
  }, []);

  return (
    <div
      aria-hidden="true"
      className="odira-solid-blooms pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {blooms.map((bloom) => {
        const tint = BLOOM_TINTS[bloom.tintIndex % BLOOM_TINTS.length];
        return (
          <div
            key={bloom.id}
            onAnimationIteration={() => handleCycleEnd(bloom.id)}
            className="odira-solid-bloom absolute rounded-full"
            style={
              {
                left: `${bloom.x}%`,
                top: `${bloom.y}%`,
                width: `${bloom.size}px`,
                height: `${bloom.size}px`,
                background: `radial-gradient(circle, ${tint} 0%, transparent 68%)`,
                animationDuration: `${bloom.durationSec}s`,
                animationDelay: `${bloom.delaySec}s`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

interface AnimatedBackgroundLayerProps {
  resolvedBg: ResolvedBackgroundResult;
  className?: string;
}

/**
 * Full-bleed viewport background layer strictly below the cursor glow and all UI chrome.
 * - Image mode: completely static (respects uploaded/downloaded wallpapers).
 * - Gradient mode: fluidly animates angle (linear) or gentle focal drift (radial).
 * - Solid / Preset mode: subtle temporary ambient radial blooms appearing at random spots.
 */
export function AnimatedBackgroundLayer({
  resolvedBg,
  className = '',
}: AnimatedBackgroundLayerProps) {
  const { mode, layerStyle, scrimOpacity, blurPx, gradientType, gradientAngle, gradientStops } =
    resolvedBg;

  if (mode === 'image') {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 overflow-hidden select-none ${className}`}
      >
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            ...layerStyle,
            filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
            transform: blurPx > 0 ? 'scale(1.04)' : undefined,
          }}
        />
        {scrimOpacity > 0 && (
          <div className="absolute inset-0 bg-black" style={{ opacity: scrimOpacity }} />
        )}
      </div>
    );
  }

  if (mode === 'gradient' && gradientStops && gradientStops.length >= 2) {
    const stopsCss = gradientStops.join(', ');
    const isRadial = gradientType === 'radial';
    const baseAngle = Number.isFinite(gradientAngle) ? gradientAngle! : 135;

    const animatedStyle: CSSProperties = isRadial
      ? ({
          backgroundImage: `radial-gradient(circle at var(--odira-radial-x, 30%) var(--odira-radial-y, 26%), ${stopsCss})`,
        } as CSSProperties)
      : ({
          '--odira-bg-base-angle': `${baseAngle}deg`,
          backgroundImage: `linear-gradient(calc(var(--odira-bg-base-angle) + var(--odira-bg-angle-offset, 0deg)), ${stopsCss})`,
        } as CSSProperties);

    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 overflow-hidden select-none ${className}`}
      >
        <div
          className={`absolute inset-0 ${
            isRadial ? 'odira-bg-gradient-radial' : 'odira-bg-gradient-linear'
          }`}
          style={animatedStyle}
        />
        {scrimOpacity > 0 && (
          <div className="absolute inset-0 bg-black" style={{ opacity: scrimOpacity }} />
        )}
      </div>
    );
  }

  if (mode === 'iridescent') {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 overflow-hidden select-none ${className}`}
      >
        <div className="absolute inset-0 odira-bg-iridescent" />
        {scrimOpacity > 0 && (
          <div className="absolute inset-0 bg-black" style={{ opacity: scrimOpacity }} />
        )}
      </div>
    );
  }

  // Solid or Theme Preset background -> base color + subtle drifting temporary radial blooms
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 overflow-hidden select-none ${className}`}
      style={mode === 'solid' ? layerStyle : { backgroundColor: 'var(--cg-bg)' }}
    >
      <AnimatedSolidBlooms />
    </div>
  );
}
