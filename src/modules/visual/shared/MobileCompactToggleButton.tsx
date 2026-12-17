import { useEffect, useRef, useState, type ComponentType, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { clampPopupLeft } from '../../../shared/utils/pixelStudioHelpers';

export interface MobileCompactToggleOption {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  active: boolean;
  onSelect: () => void;
}

export interface MobileCompactToggleButtonProps {
  testId?: string;
  ariaLabel: string;
  title?: string;
  active: boolean;
  activeStyle?: 'outline' | 'soft' | 'solid';
  widthClass?: string;
  heightClass?: string;
  icon: ComponentType<{ className?: string }>;
  iconClassName?: string;
  onTap: () => void;
  options: MobileCompactToggleOption[];
  longPressMs?: number;
  inactiveClassName?: string;
}

/**
 * Compact mobile multi-tool toggle button:
 * - Short tap cycles/activates the tool group via `onTap`.
 * - Press-and-hold (~360ms) opens a floating mini pop-up menu right next to the
 *   button (auto-flipping below for top bars and above for bottom bars) so the
 *   user can directly pick any tool/mode inside the group.
 */
export function MobileCompactToggleButton({
  testId,
  ariaLabel,
  title,
  active,
  activeStyle = 'outline',
  widthClass = 'w-10',
  heightClass = 'h-10',
  icon: Icon,
  iconClassName = 'w-[18px] h-[18px]',
  onTap,
  options,
  longPressMs = 360,
  inactiveClassName,
}: MobileCompactToggleButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<number | null>(null);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ left: number; top?: number; bottom?: number }>({
    left: 8,
    bottom: 64,
  });

  const isTwoCol = options.length > 5;
  const estimatedWidth = isTwoCol ? 284 : 186;

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const openMenuAtButton = () => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const centerX = rect.left + rect.width / 2;
      const left = clampPopupLeft(centerX, estimatedWidth, window.innerWidth, 8);
      if (rect.top < window.innerHeight / 2) {
        const top = Math.min(window.innerHeight - 120, Math.max(8, Math.round(rect.bottom + 8)));
        setMenuPos({ left, top });
      } else {
        const bottom = Math.max(56, Math.round(window.innerHeight - rect.top + 8));
        setMenuPos({ left, bottom });
      }
    }
    setMenuOpen(true);
  };

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressNextClickRef.current = false;
    startPtRef.current = { x: e.clientX, y: e.clientY };
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      suppressNextClickRef.current = true;
      openMenuAtButton();
    }, longPressMs);
  };

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const start = startPtRef.current;
    if (!start || timerRef.current === null) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      clearTimer();
    }
  };

  const handlePointerEnd = () => {
    clearTimer();
    startPtRef.current = null;
  };

  const handleClick = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    onTap();
  };

  const activeClasses =
    activeStyle === 'solid'
      ? 'bg-[var(--cg-accent)] text-white border-[var(--cg-accent)] shadow-sm'
      : activeStyle === 'soft'
        ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent)] border-[var(--cg-accent)]/50'
        : 'bg-[var(--cg-surface-soft)] text-[var(--cg-accent)] border-[var(--cg-accent)]/55';

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        data-testid={testId}
        aria-label={ariaLabel}
        aria-pressed={active}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        title={title ? `${title} · segure para abrir lista` : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={handlePointerEnd}
        onContextMenu={(e) => {
          e.preventDefault();
          clearTimer();
          openMenuAtButton();
        }}
        onClick={handleClick}
        className={`relative ${widthClass} ${heightClass} inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer shrink-0 select-none touch-none ${
          active || menuOpen
            ? activeClasses
            : (inactiveClassName ||
              'bg-transparent border-transparent text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]')
        }`}
      >
        <Icon className={iconClassName} />
        <span
          aria-hidden="true"
          className="absolute right-1.5 bottom-1.5 w-0 h-0 border-l-[5px] border-l-transparent border-b-[5px] border-b-current opacity-65"
        />
      </button>

      {menuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              data-testid={testId ? `${testId}-backdrop` : undefined}
              className="fixed inset-0 z-[9990] bg-black/25"
              onPointerDown={(e) => {
                e.stopPropagation();
                setMenuOpen(false);
              }}
            />
            <div
              role="menu"
              data-testid={testId ? `${testId}-menu` : undefined}
              style={{
                left: `${menuPos.left}px`,
                ...(menuPos.top !== undefined
                  ? { top: `${menuPos.top}px` }
                  : { bottom: `${menuPos.bottom ?? 64}px` }),
                width: `${estimatedWidth}px`,
              }}
              className="fixed z-[9991] max-w-[calc(100vw-16px)] max-h-[60vh] overflow-y-auto rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/98 backdrop-blur-md shadow-2xl p-1.5"
            >
              <div className={isTwoCol ? 'grid grid-cols-2 gap-1' : 'flex flex-col gap-0.5'}>
                {options.map((opt) => {
                  const OptIcon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitem"
                      aria-checked={opt.active}
                      onClick={() => {
                        opt.onSelect();
                        setMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                        opt.active
                          ? 'bg-[var(--cg-accent)]/18 text-[var(--cg-accent)]'
                          : 'text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <OptIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {opt.active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </>,
          document.body
        )}
    </>
  );
}
