import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

export type ModuleErrorLayer = 'shell' | 'module' | 'widget';
export type AsyncErrorCategory = 'pdf' | 'webgl' | 'webrtc' | 'drive' | 'generic';

export const MODULE_ASYNC_ERROR_EVENT = 'odira:module-async-error';

export interface ModuleAsyncErrorDetail {
  scope: string;
  category: AsyncErrorCategory;
  message: string;
}

const CATEGORY_LABELS: Record<AsyncErrorCategory, string> = {
  pdf: 'Leitor de PDF',
  webgl: 'Contexto WebGL / 3D',
  webrtc: 'Conexão WebRTC / P2P',
  drive: 'Sincronização Google Drive',
  generic: 'Operação assíncrona',
};

/**
 * Dispatches a scoped asynchronous error (PDF, WebGL, WebRTC, Drive) so the
 * enclosing ModuleErrorBoundary can recover locally without crashing the app.
 */
export function reportModuleAsyncError(
  scope: string,
  category: AsyncErrorCategory,
  error: unknown
): void {
  if (typeof window === 'undefined') return;
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Falha inesperada.';
  const detail: ModuleAsyncErrorDetail = {
    scope,
    category,
    message: `${CATEGORY_LABELS[category]}: ${rawMessage}`,
  };
  window.dispatchEvent(new CustomEvent<ModuleAsyncErrorDetail>(MODULE_ASYNC_ERROR_EVENT, { detail }));
}

export interface ModuleErrorBoundaryProps {
  /** Human-readable name shown in the recovery UI */
  moduleName: string;
  /** Optional scope key used to catch scoped async errors (defaults to moduleName) */
  asyncScope?: string;
  /** Boundary layer for visual density */
  layer?: ModuleErrorLayer;
  /** Array of keys whose change automatically resets the error state */
  resetKeys?: ReadonlyArray<unknown>;
  /** Compact layout for Bento widgets, PiP windows, and split panes */
  compact?: boolean;
  onReset?: () => void;
  onGoHome?: () => void;
  children: ReactNode;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  message: string;
  retryCount: number;
}

function areResetKeysEqual(
  prev?: ReadonlyArray<unknown>,
  next?: ReadonlyArray<unknown>
): boolean {
  if (prev === next) return true;
  if (!prev || !next || prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i += 1) {
    if (!Object.is(prev[i], next[i])) return false;
  }
  return true;
}

export class ModuleErrorBoundary extends Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  state: ModuleErrorBoundaryState = {
    hasError: false,
    message: '',
    retryCount: 0,
  };

  private handleAsyncError = (event: Event): void => {
    const detail = (event as CustomEvent<ModuleAsyncErrorDetail>).detail;
    if (!detail) return;
    const scope = this.props.asyncScope ?? this.props.moduleName;
    if (detail.scope === scope) {
      this.setState((prev) => ({
        hasError: true,
        message: detail.message,
        retryCount: prev.retryCount,
      }));
    }
  };

  static getDerivedStateFromError(error: Error): Partial<ModuleErrorBoundaryState> {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado ao renderizar este módulo.',
    };
  }

  componentDidMount(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener(MODULE_ASYNC_ERROR_EVENT, this.handleAsyncError);
    }
  }

  componentWillUnmount(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener(MODULE_ASYNC_ERROR_EVENT, this.handleAsyncError);
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      `[ModuleErrorBoundary:${this.props.layer || 'module'}:${this.props.moduleName}]`,
      error,
      info.componentStack
    );
  }

  componentDidUpdate(prevProps: ModuleErrorBoundaryProps): void {
    if (this.state.hasError && !areResetKeysEqual(prevProps.resetKeys, this.props.resetKeys)) {
      this.setState({ hasError: false, message: '' });
    }
  }

  private handleReloadModule = (): void => {
    this.setState((prev) => ({
      hasError: false,
      message: '',
      retryCount: prev.retryCount + 1,
    }));
    this.props.onReset?.();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return <div key={this.state.retryCount} className="contents">{this.props.children}</div>;
    }

    const isCompact = this.props.compact || this.props.layer === 'widget';

    if (isCompact) {
      return (
        <div
          role="alert"
          className="h-full w-full min-h-[120px] flex flex-col items-center justify-center gap-2.5 p-4 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-center"
        >
          <div className="w-8 h-8 rounded-lg bg-[#3A181B] border border-[#6B272D] flex items-center justify-center text-[#FCA5A5]">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="space-y-0.5 max-w-xs">
            <p className="text-xs font-semibold text-[var(--cg-ink)]">
              Falha isolada em {this.props.moduleName}
            </p>
            <p className="text-[11px] text-[var(--cg-ink-muted)] line-clamp-2 break-words">
              {this.state.message}
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReloadModule}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Recarregar este módulo
          </button>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="h-full w-full flex items-center justify-center p-6 bg-[var(--cg-bg)] text-[var(--cg-ink)]"
      >
        <div className="w-full max-w-md rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-6 text-center space-y-4 shadow-2xl">
          <div className="w-11 h-11 mx-auto rounded-xl bg-[#3A181B] border border-[#6B272D] flex items-center justify-center text-[#FCA5A5]">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[var(--cg-ink)]">
              Falha isolada em {this.props.moduleName}
            </h2>
            <p className="text-xs text-[var(--cg-ink-muted)] break-words">
              {this.state.message}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReloadModule}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Recarregar este módulo
            </button>
            {this.props.onGoHome && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  this.props.onGoHome?.();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                Início
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
