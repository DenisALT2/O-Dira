import { useEffect, useState, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button, GameStageHeader } from '../../../shared/ui';

export interface GameShellProps {
  title: string;
  icon?: ReactNode;
  statusText?: string;
  controlsHint?: string;
  onAutoPause?: () => void;
  onResume?: () => void;
  onOpenP2pLobby?: () => void;
  onRestart?: () => void;
  onBack?: () => void;
  children: ReactNode;
}

/**
 * Standardized GameShell for Casual games:
 * - Renders the unified GameStageHeader when header props are provided.
 * - Automatically pauses active gameplay when the browser tab becomes hidden (`visibilitychange`).
 */
export function GameShell({
  title,
  icon,
  statusText,
  controlsHint,
  onAutoPause,
  onResume,
  onOpenP2pLobby,
  onRestart,
  onBack,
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

  const showHeader = Boolean(onOpenP2pLobby || onRestart || onBack || statusText || controlsHint);

  return (
    <div className="relative h-full w-full flex flex-col min-h-0 bg-[var(--bg-app)]">
      {showHeader && (
        <GameStageHeader
          title={title}
          icon={icon}
          statusText={statusText}
          controlsHint={controlsHint}
          onInviteP2p={onOpenP2pLobby}
          onRestart={onRestart}
          onBack={onBack}
        />
      )}

      <div className="relative flex-1 min-h-0">
        {children}

        {pausedByVisibility && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 text-center space-y-3 max-w-xs shadow-2xl">
              <div className="w-10 h-10 mx-auto rounded-xl bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/40 flex items-center justify-center text-[var(--accent-primary)]">
                <Pause className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Jogo pausado</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {title} foi pausado automaticamente ao trocar de aba.
                </p>
              </div>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setPausedByVisibility(false);
                  onResume?.();
                }}
              >
                <Play className="w-[15px] h-[15px]" strokeWidth={1.75} />
                Retomar
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
