import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface WorkspaceErrorBoundaryProps {
  resetKey: string;
  onGoHome?: () => void;
  children: ReactNode;
}

interface WorkspaceErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class WorkspaceErrorBoundary extends Component<
  WorkspaceErrorBoundaryProps,
  WorkspaceErrorBoundaryState
> {
  state: WorkspaceErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): WorkspaceErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado ao renderizar este módulo.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[WorkspaceErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prevProps: WorkspaceErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <div className="h-full w-full flex items-center justify-center p-6 bg-[var(--cg-bg)] text-[var(--cg-ink)]">
        <div className="w-full max-w-md rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-6 text-center space-y-4 shadow-2xl">
          <div className="w-11 h-11 mx-auto rounded-xl bg-[#3A181B] border border-[#6B272D] flex items-center justify-center text-[#FCA5A5]">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[var(--cg-ink)]">
              Algo falhou neste módulo
            </h2>
            <p className="text-xs text-[var(--cg-ink-muted)] break-words">
              {this.state.message}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tentar novamente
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
