import { useEffect } from 'react';

/**
 * Tracks pointer movement via rAF (zero React re-renders) and drives the
 * subtle background glow behind menus, sidebars, and panels.
 */
export function useCursorGlowTracker(): void {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const root = document.documentElement;
    let rafId: number | null = null;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.5;
    let visible = false;

    const flush = () => {
      rafId = null;
      root.style.setProperty('--cursor-x', `${Math.round(targetX)}px`);
      root.style.setProperty('--cursor-y', `${Math.round(targetY)}px`);
      root.style.setProperty('--cursor-glow-opacity', visible ? '1' : '0');
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      targetX = e.clientX;
      targetY = e.clientY;
      visible = true;
      schedule();
    };

    const onPointerLeave = () => {
      visible = false;
      schedule();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('blur', onPointerLeave, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
    };
  }, []);
}

interface CursorAmbientGlowProps {
  className?: string;
  color?: string;
  iridescent?: boolean;
}

export function CursorAmbientGlow({
  className = '',
  color,
  iridescent = false,
}: CursorAmbientGlowProps) {
  return (
    <div
      aria-hidden="true"
      data-iridescent={iridescent ? 'true' : 'false'}
      style={
        !iridescent && color
          ? ({ '--cursor-glow-color': color } as React.CSSProperties)
          : undefined
      }
      className={`odira-cursor-glow pointer-events-none select-none ${className}`}
    />
  );
}
