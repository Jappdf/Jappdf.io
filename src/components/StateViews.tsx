import { useEffect, type ReactNode } from 'react';
import { AlertCircle, BookOpen, Database, Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border-neutral bg-bg-surface px-6 py-12 text-center shadow-subtle"
    >
      <Loader2 className="h-6 w-6 animate-spin text-accent" aria-hidden="true" />
      <p className="text-sm font-medium text-text-secondary">{message}</p>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-bg-surface px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-bg-subtle text-text-muted">
        {icon ?? <BookOpen className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="font-serif-heading text-lg font-medium text-text-primary">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-text-secondary">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-xl border border-danger/30 bg-danger-soft px-5 py-4 text-text-primary sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-danger">{title}</h3>
          <p className="mt-0.5 text-sm text-text-secondary">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-lg border border-border-neutral bg-bg-surface px-3.5 py-2 text-xs font-medium text-text-primary transition-colors hover:bg-bg-subtle"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function SupabaseConfigNotice() {
  return (
    <div
      role="status"
      className="rounded-xl border border-warning/35 bg-warning-soft p-5 text-sm text-text-primary"
    >
      <div className="flex items-start gap-3">
        <Database className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
        <div className="space-y-1.5">
          <p className="font-semibold">Supabase backend is not configured yet</p>
          <p className="text-text-secondary">
            To connect the live database, authentication, private PDF storage, and signed URLs,
            set <code className="rounded bg-bg-surface px-1.5 py-0.5 font-mono text-xs">VITE_SUPABASE_URL</code>{' '}
            and{' '}
            <code className="rounded bg-bg-surface px-1.5 py-0.5 font-mono text-xs">
              VITE_SUPABASE_ANON_KEY
            </code>{' '}
            in your <code className="rounded bg-bg-surface px-1.5 py-0.5 font-mono text-xs">.env</code> file
            and deploy the migrations and Edge Functions in <code className="rounded bg-bg-surface px-1.5 py-0.5 font-mono text-xs">supabase/</code>.
          </p>
        </div>
      </div>
    </div>
  );
}

interface ConfirmationDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/50"
        onClick={() => {
          if (!busy) onCancel();
        }}
      />
      <div className="relative z-10 w-full max-w-md rounded-xl border border-border-neutral bg-bg-surface p-6 shadow-elevated">
        <h2 id="confirm-dialog-title" className="font-serif-heading text-xl font-semibold text-text-primary">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">{description}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[40px] rounded-lg border border-border-neutral bg-bg-surface px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-bg-subtle hover:text-text-primary disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${
              destructive
                ? 'bg-danger text-white hover:opacity-90'
                : 'bg-accent text-accent-text hover:bg-accent-hover'
            }`}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
