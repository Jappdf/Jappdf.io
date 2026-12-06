import { LogOut, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface AdminProfileMenuProps {
  collapsed?: boolean;
}

export function AdminProfileMenu({ collapsed = false }: AdminProfileMenuProps) {
  const { admin, signOut } = useAuth();

  if (!admin) return null;

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2">
        <div
          title={`${admin.displayName} (${admin.role})`}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border-neutral bg-accent-soft text-xs font-semibold text-accent"
        >
          {admin.displayName.slice(0, 2).toUpperCase()}
        </div>
        <button
          type="button"
          onClick={signOut}
          title="Sign out"
          aria-label="Sign out"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-neutral bg-bg-surface text-text-secondary transition-colors hover:bg-bg-subtle hover:text-text-primary"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2.5 rounded-lg border border-border-neutral bg-bg-page px-3 py-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
          {admin.displayName.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-text-primary">{admin.displayName}</p>
          <p className="flex items-center gap-1 text-[11px] font-medium text-text-muted">
            <Shield className="h-3 w-3 text-accent" aria-hidden="true" />
            <span>{admin.role}</span>
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={signOut}
        className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-border-neutral bg-bg-surface px-3 py-1.5 text-sm font-medium text-text-secondary transition-colors hover:bg-bg-subtle hover:text-text-primary"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        <span>Sign out</span>
      </button>
    </div>
  );
}
