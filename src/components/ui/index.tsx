import {
  forwardRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { X } from 'lucide-react';
export {
  AccessibleTooltip,
  computeTooltipCoords,
  mergeAriaDescribedBy,
  type AccessibleTooltipProps,
  type TooltipSide,
} from './AccessibleTooltip';
export {
  CollapsibleInspectorPanel,
  type CollapsibleInspectorPanelProps,
} from './CollapsibleInspectorPanel';

export type UiSize = 'xs' | 'sm' | 'md';
export type UiButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent-soft';

const BUTTON_SIZES: Record<UiSize, string> = {
  xs: 'h-7 px-2.5 text-[11px] gap-1.5 rounded-lg',
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-xs gap-2 rounded-xl',
};

const BUTTON_VARIANTS: Record<UiButtonVariant, string> = {
  primary:
    'bg-[var(--cg-accent)] text-white border border-transparent hover:brightness-110 active:scale-[0.98] shadow-sm',
  secondary:
    'bg-[var(--cg-surface)] text-[var(--cg-ink)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)]/60 hover:bg-[var(--cg-surface-soft)] active:scale-[0.98]',
  ghost:
    'bg-transparent text-[var(--cg-ink-muted)] border border-transparent hover:text-[var(--cg-ink)] hover:bg-white/[0.06] active:scale-[0.98]',
  danger:
    'bg-rose-500/15 text-rose-400 border border-rose-500/35 hover:bg-rose-500/25 active:scale-[0.98]',
  'accent-soft':
    'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--cg-accent)]/35 hover:brightness-110 active:scale-[0.98]',
};

export interface UiButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: UiButtonVariant;
  size?: UiSize;
  active?: boolean;
}

export const UiButton = forwardRef<HTMLButtonElement, UiButtonProps>(function UiButton(
  { variant = 'secondary', size = 'sm', active = false, className = '', type = 'button', ...rest },
  ref
) {
  const activeStyle = active
    ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border-[var(--cg-accent)]/50'
    : BUTTON_VARIANTS[variant];
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)]/60 disabled:opacity-45 disabled:pointer-events-none ${BUTTON_SIZES[size]} ${activeStyle} ${className}`}
      {...rest}
    />
  );
});

export interface UiInputProps extends InputHTMLAttributes<HTMLInputElement> {
  uiSize?: UiSize;
}

const INPUT_SIZES: Record<UiSize, string> = {
  xs: 'h-7 px-2.5 text-[11px] rounded-lg',
  sm: 'h-8 px-3 text-xs rounded-lg',
  md: 'h-9 px-3.5 text-xs rounded-xl',
};

export const UiInput = forwardRef<HTMLInputElement, UiInputProps>(function UiInput(
  { uiSize = 'sm', className = '', ...rest },
  ref
) {
  return (
    <input
      ref={ref}
      className={`w-full bg-[var(--cg-surface)] text-[var(--cg-ink)] placeholder:text-[var(--cg-ink-muted)]/70 border border-[var(--cg-border)] focus:outline-none focus:border-[var(--cg-accent)] focus:ring-2 focus:ring-[var(--cg-accent)]/25 transition-colors disabled:opacity-45 ${INPUT_SIZES[uiSize]} ${className}`}
      {...rest}
    />
  );
});

export interface UiSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  uiSize?: UiSize;
}

export const UiSelect = forwardRef<HTMLSelectElement, UiSelectProps>(function UiSelect(
  { uiSize = 'sm', className = '', ...rest },
  ref
) {
  return (
    <select
      ref={ref}
      className={`bg-[var(--cg-surface)] text-[var(--cg-ink)] border border-[var(--cg-border)] focus:outline-none focus:border-[var(--cg-accent)] focus:ring-2 focus:ring-[var(--cg-accent)]/25 transition-colors cursor-pointer disabled:opacity-45 ${INPUT_SIZES[uiSize]} ${className}`}
      {...rest}
    />
  );
});

export interface UiBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
}

const BADGE_TONES: Record<NonNullable<UiBadgeProps['tone']>, string> = {
  neutral: 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]',
  accent: 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border-[var(--cg-accent)]/35',
  success: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  warning: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  danger: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export function UiBadge({ tone = 'neutral', className = '', ...rest }: UiBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 h-5 px-2 rounded-full border text-[10px] font-semibold tracking-wide whitespace-nowrap ${BADGE_TONES[tone]} ${className}`}
      {...rest}
    />
  );
}

export function UiCard({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-sm transition-colors ${className}`}
      {...rest}
    />
  );
}

export interface UiTabItem<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
}

export function UiTabs<T extends string>({
  items,
  value,
  onChange,
  size = 'sm',
  className = '',
}: {
  items: UiTabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  size?: UiSize;
  className?: string;
}) {
  const height = size === 'xs' ? 'h-7 px-2.5 text-[11px]' : size === 'md' ? 'h-9 px-3.5 text-xs' : 'h-8 px-3 text-xs';
  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-all cursor-pointer ${height} ${
              active
                ? 'bg-[var(--cg-accent)] text-white shadow-sm'
                : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-black/15 text-[var(--cg-ink-muted)]'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function UiModal({
  open,
  title,
  subtitle,
  onClose,
  maxWidthClass = 'max-w-lg',
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] shadow-2xl overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--cg-border)]">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold truncate">{title}</h3>
            {subtitle && (
              <p className="text-[11px] text-[var(--cg-ink-muted)] truncate">{subtitle}</p>
            )}
          </div>
          <UiButton variant="ghost" size="xs" onClick={onClose} aria-label="Fechar modal">
            <X className="w-3.5 h-3.5" />
          </UiButton>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
