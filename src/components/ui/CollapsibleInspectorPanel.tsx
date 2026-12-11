import { useState, type ReactNode } from 'react';
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AccessibleTooltip } from './AccessibleTooltip';

export interface CollapsibleInspectorPanelProps {
  /** Title displayed in the top bar and mobile floating trigger */
  title: string;
  /** Which side the panel sits on desktop/tablet */
  side?: 'right' | 'left';
  /** Desktop width class (e.g. 'w-72', 'w-80', 'w-64') */
  widthClass?: string;
  /** Optional storage key to persist collapsed state */
  storageKey?: string;
  /** Default collapsed state on desktop */
  defaultCollapsed?: boolean;
  /** Optional extra classes on the desktop container */
  className?: string;
  /** Optional icon for the mobile floating button */
  mobileIcon?: ReactNode;
  children: ReactNode;
}

/**
 * Unified collapsible secondary sidebar / inspector panel:
 * - On desktop/tablet (md+): renders as a collapsible side panel with a compact
 *   expand/collapse toggle button on the top edge, freeing 100% width when collapsed.
 * - On mobile (< 768px): transforms into a retractable Bottom Sheet triggered by
 *   a compact floating action button so it never crushes the canvas/editor.
 */
export function CollapsibleInspectorPanel({
  title,
  side = 'right',
  widthClass = 'w-72',
  storageKey,
  defaultCollapsed = false,
  className = '',
  mobileIcon,
  children,
}: CollapsibleInspectorPanelProps) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (!storageKey) return defaultCollapsed;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // ignore storage errors
    }
    return defaultCollapsed;
  });

  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, next ? '1' : '0');
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const borderClass =
    side === 'right'
      ? 'border-l border-[var(--border-subtle)]'
      : 'border-r border-[var(--border-subtle)]';

  const CollapseIcon = side === 'right' ? PanelRightClose : PanelLeftClose;
  const ExpandIcon = side === 'right' ? PanelRightOpen : PanelLeftOpen;

  return (
    <>
      {/* Desktop / Tablet Collapsible Side Panel (md+) */}
      {collapsed ? (
        <div
          className={`hidden md:flex flex-col items-center py-2 px-1 shrink-0 bg-[var(--bg-surface)] transition-all duration-200 ${borderClass} ${className}`}
        >
          <AccessibleTooltip
            content={`Expandir ${title}`}
            side={side === 'right' ? 'left' : 'right'}
          >
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={`Expandir ${title}`}
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors"
            >
              <ExpandIcon className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>
          </AccessibleTooltip>
        </div>
      ) : (
        <aside
          aria-label={title}
          className={`hidden md:flex flex-col shrink-0 min-h-0 bg-[var(--bg-surface)] transition-all duration-200 ${widthClass} ${borderClass} ${className}`}
        >
          <div className="h-10 flex items-center justify-between gap-2 px-3 border-b border-[var(--border-subtle)] shrink-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] truncate">
              {title}
            </span>
            <AccessibleTooltip
              content={`Recolher ${title}`}
              side={side === 'right' ? 'left' : 'right'}
            >
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={`Recolher ${title}`}
                className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors"
              >
                <CollapseIcon className="w-[15px] h-[15px]" strokeWidth={1.75} />
              </button>
            </AccessibleTooltip>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto odira-scroll">{children}</div>
        </aside>
      )}

      {/* Mobile Floating Trigger Button (< 768px) */}
      <button
        type="button"
        onClick={() => setMobileSheetOpen(true)}
        aria-label={`Abrir ${title}`}
        className={`md:hidden fixed bottom-[68px] ${
          side === 'right' ? 'right-3' : 'left-3'
        } z-30 inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 text-[var(--text-primary)] shadow-xl backdrop-blur-md text-xs font-medium active:scale-95 transition-transform`}
      >
        {mobileIcon ?? (
          <SlidersHorizontal className="w-[15px] h-[15px] text-[var(--accent-primary)]" strokeWidth={1.75} />
        )}
        <span>{title}</span>
      </button>

      {/* Mobile Retractable Bottom Sheet (< 768px) */}
      {mobileSheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/55 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileSheetOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-label={title}
            className="w-full max-h-[78vh] flex flex-col rounded-t-2xl border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
          >
            {/* Drag handle + header */}
            <div className="flex flex-col items-center pt-2 pb-1.5 px-3 border-b border-[var(--border-subtle)] shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/20 mb-2" />
              <div className="w-full flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {title}
                </span>
                <AccessibleTooltip content={`Fechar ${title}`} side="left">
                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(false)}
                    aria-label={`Fechar ${title}`}
                    className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06]"
                  >
                    <X className="w-[15px] h-[15px]" strokeWidth={1.75} />
                  </button>
                </AccessibleTooltip>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto pb-4 odira-scroll">{children}</div>
          </div>
        </div>
      )}
    </>
  );
}
