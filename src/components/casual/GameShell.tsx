import { useEffect, useState, type ReactNode } from 'react';
import { Pause, Play, Users } from 'lucide-react';

export interface GameShellProps {
  title: string;
  onAutoPause?: () => void;
  onResume?: () => void;
  onOpenP2pLobby?: () => void;
  children: ReactNode;
}

/**
 * Standardized GameShell for Casual games:
 * - Automatically pauses active gameplay when the browser tab becomes hidden (`visibilitychange`).
 * - Provides a unified P2P lobby trigger.
 */
export function GameShell({
  title,
  onAutoPause,
  onResume,
  onOpenP2pLobby,
  children,
}: GameShellProps) {
  const [pausedByVisibility, setPausedByVisibility] = useState(false);

  useEffect(() => {
    const onVisChange = () => {
      if (document.hidden) {
        setPausedByVisibility(true);
        onAutoPause?.();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, [onAutoPause]);

  return (
    <div className="relative h-full w-full flex flex-col min-h-0">
      {onOpenP2pLobby && (
        <div className="shrink-0 flex items-center justify-between px-3 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)]/80 text-xs">
          <span className="font-semibold text-[var(--cg-ink)] truncate">{title}</span>
          <button
            type="button"
            onClick={onOpenP2pLobby}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-[var(--cg-accent)] text-[11px] font-medium text-[var(--cg-ink)] transition cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
            Lobby P2P
          </button>
        </div>
      )}

      <div className="relative flex-1 min-h-0">
        {children}

        {pausedByVisibility && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className="rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-5 text-center space-y-3 max-w-xs shadow-2xl">
              <div className="w-10 h-10 mx-auto rounded-xl bg-[var(--cg-accent)]/15 border border-[var(--cg-accent)]/40 flex items-center justify-center text-[var(--cg-accent)]">
                <Pause className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[var(--cg-ink)]">Jogo pausado</h3>
                <p className="text-xs text-[var(--cg-ink-muted)]">
                  {title} foi pausado automaticamente ao trocar de aba.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPausedByVisibility(false);
                  onResume?.();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Retomar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
