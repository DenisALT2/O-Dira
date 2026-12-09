import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';

export type ContextMenuEntry =
  | {
      type?: 'item';
      id: string;
      label: string;
      icon?: ReactNode;
      shortcut?: string;
      danger?: boolean;
      disabled?: boolean;
      active?: boolean;
      onSelect: () => void;
    }
  | {
      type: 'divider';
      id: string;
    }
  | {
      type: 'label';
      id: string;
      text: string;
    }
  | {
      type: 'swatches';
      id: string;
      label?: string;
      swatches: Array<{
        id: string;
        title: string;
        color: string;
        active?: boolean;
        onSelect: () => void;
      }>;
    };

interface MenuState {
  x: number;
  y: number;
  title?: string;
  entries: ContextMenuEntry[];
}

interface ContextMenuContextValue {
  enabled: boolean;
  openMenu: (
    e: ReactMouseEvent | MouseEvent,
    entries: ContextMenuEntry[],
    title?: string
  ) => void;
  closeMenu: () => void;
}

const ContextMenuContext = createContext<ContextMenuContextValue>({
  enabled: true,
  openMenu: () => {},
  closeMenu: () => {},
});

export function useContextMenu() {
  return useContext(ContextMenuContext);
}

export function ContextMenuProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const menuRef = useRef<HTMLDivElement>(null);

  const closeMenu = useCallback(() => setMenu(null), []);

  const openMenu = useCallback(
    (e: ReactMouseEvent | MouseEvent, entries: ContextMenuEntry[], title?: string) => {
      if (!enabled) return;
      const valid = entries.filter(Boolean);
      if (valid.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      setPos({ left: e.clientX, top: e.clientY });
      setMenu({ x: e.clientX, y: e.clientY, title, entries: valid });
    },
    [enabled]
  );

  // Clamp position strictly inside viewport after measuring
  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 10;
    const left = Math.min(Math.max(pad, menu.x), Math.max(pad, window.innerWidth - rect.width - pad));
    const top = Math.min(Math.max(pad, menu.y), Math.max(pad, window.innerHeight - rect.height - pad));
    setPos({ left, top });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenu(null);
      }
    };
    const onScroll = () => setMenu(null);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onScroll);
    };
  }, [menu]);

  return (
    <ContextMenuContext.Provider value={{ enabled, openMenu, closeMenu }}>
      {children}

      {menu && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={menu.title || 'Menu de opções rápidas'}
          style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed z-[90] min-w-[216px] max-w-[280px] py-1.5 rounded-xl bg-white/98 dark:bg-[#161B22]/98 backdrop-blur-md border border-[#DCE0E6] dark:border-[#2C3442] shadow-[0_14px_38px_rgba(15,23,42,0.18)] text-[#111827] dark:text-[#EDF2F7] select-none"
        >
          {menu.title && (
            <div className="px-3 pt-1 pb-1.5 mb-1 border-b border-[#ECEFF3] dark:border-[#242B37] text-[11px] font-medium text-[#6B7280] dark:text-[#94A3B8] truncate">
              {menu.title}
            </div>
          )}

          {menu.entries.map((entry) => {
            if (entry.type === 'divider') {
              return (
                <div
                  key={entry.id}
                  role="separator"
                  className="my-1 border-t border-[#ECEFF3] dark:border-[#242B37]"
                />
              );
            }
            if (entry.type === 'label') {
              return (
                <div
                  key={entry.id}
                  className="px-3 pt-1.5 pb-0.5 text-[10px] font-medium text-[#6B7280] dark:text-[#94A3B8]"
                >
                  {entry.text}
                </div>
              );
            }
            if (entry.type === 'swatches') {
              return (
                <div key={entry.id} className="px-3 py-1.5 space-y-1">
                  {entry.label && (
                    <div className="text-[10px] font-medium text-[#6B7280] dark:text-[#94A3B8]">
                      {entry.label}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {entry.swatches.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        title={sw.title}
                        aria-label={sw.title}
                        onClick={() => {
                          sw.onSelect();
                          closeMenu();
                        }}
                        style={{ backgroundColor: sw.color }}
                        className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                          sw.active
                            ? 'ring-2 ring-offset-1 ring-[var(--cg-accent)] border-white'
                            : 'border-black/20 dark:border-white/25'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              );
            }
            return (
              <button
                key={entry.id}
                type="button"
                role="menuitem"
                disabled={entry.disabled}
                onClick={() => {
                  if (entry.disabled) return;
                  entry.onSelect();
                  closeMenu();
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-1.5 text-left text-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  entry.danger
                    ? 'text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-[#FEE2E2]/70 dark:hover:bg-[#3F1D21]'
                    : entry.active
                    ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                    : 'text-[#1F2937] dark:text-[#E2E8F0] hover:bg-[#F3F4F6] dark:hover:bg-[#222936]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {entry.icon && <span className="w-3.5 h-3.5 shrink-0 opacity-80 flex items-center justify-center">{entry.icon}</span>}
                  <span className="truncate">{entry.label}</span>
                </span>
                {entry.shortcut && (
                  <span className="text-[10px] font-mono text-[#6B7280] dark:text-[#94A3B8] shrink-0">
                    {entry.shortcut}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </ContextMenuContext.Provider>
  );
}
