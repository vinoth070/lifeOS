import React from 'react';
import { AlertCircle, CheckCircle2, Info, RotateCcw, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastNotification {
  id: number;
  message: string;
  tone: ToastTone;
  retryLabel?: string;
  onRetry?: () => void;
}

interface AppCardProps {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
  tone?: 'paper' | 'recessed' | 'elevated';
}

export const AppCard: React.FC<AppCardProps> = ({
  children,
  className = '',
  padded = true,
  tone = 'paper',
}) => {
  const toneClass =
    tone === 'recessed'
      ? 'bg-subtle border-natural'
      : tone === 'elevated'
        ? 'bg-surface border-natural shadow-natural-md'
        : 'bg-surface border-natural shadow-natural-xs';

  return (
    <div
      className={`rounded-2xl border ${toneClass} ${padded ? 'p-5 sm:p-6' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  eyebrow,
  title,
  subtitle,
  action,
  className = '',
}) => (
  <div className={`flex flex-wrap items-end justify-between gap-3 ${className}`}>
    <div className="min-w-0">
      {eyebrow && (
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
          {eyebrow}
        </p>
      )}
      <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-primary-natural leading-tight mt-0.5">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-1.5 text-sm sm:text-base text-secondary-natural leading-relaxed max-w-2xl">
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
  </div>
);

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => (
  <div className="px-6 py-10 text-center flex flex-col items-center justify-center">
    {icon && (
      <div className="w-12 h-12 rounded-2xl bg-subtle text-accent flex items-center justify-center mb-3">
        {icon}
      </div>
    )}
    <p className="font-display text-base sm:text-lg font-semibold text-primary-natural">{title}</p>
    {description && (
      <p className="mt-1 text-sm text-secondary-natural max-w-sm leading-relaxed">{description}</p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

interface ToastViewportProps {
  toast: ToastNotification | null;
  onDismiss: () => void;
  closeLabel: string;
}

export const ToastViewport: React.FC<ToastViewportProps> = ({
  toast,
  onDismiss,
  closeLabel,
}) => {
  if (!toast) return null;

  const isError = toast.tone === 'error';
  const isSuccess = toast.tone === 'success';

  const containerStyle = isError
    ? 'bg-[#2a1917] dark:bg-[#3a1f1c] text-[#fef2f0] border-[#8b3a30]'
    : isSuccess
      ? 'bg-[#173629] dark:bg-[#1e4636] text-[#f4faf6] border-[#2e6b52]'
      : 'bg-[#222622] dark:bg-[#2a302b] text-[#f5f3ee] border-[#3d463e]';

  const Icon = isError ? AlertCircle : isSuccess ? CheckCircle2 : Info;
  const iconColor = isError
    ? 'text-[#f6a59a]'
    : isSuccess
      ? 'text-[#8fd4b5]'
      : 'text-[#d9c7a3]';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      data-testid="lifeos-toast"
      data-tone={toast.tone}
      className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 flex justify-center sm:justify-end pointer-events-none"
    >
      <div
        className={`pointer-events-auto w-full max-w-sm rounded-2xl border px-4 py-3 shadow-natural-lg flex items-center gap-3 animate-toast-in ${containerStyle}`}
      >
        <Icon className={`w-5 h-5 shrink-0 ${iconColor}`} />
        <p className="flex-1 text-sm font-medium leading-snug">{toast.message}</p>
        {toast.onRetry && toast.retryLabel && (
          <button
            type="button"
            onClick={() => {
              const fn = toast.onRetry;
              onDismiss();
              fn?.();
            }}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{toast.retryLabel}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label={closeLabel}
          className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors"
        >
          <X className="w-4 h-4 opacity-80" />
        </button>
      </div>
    </div>
  );
};
