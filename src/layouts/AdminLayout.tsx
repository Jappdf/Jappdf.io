import { useMemo } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  ExternalLink,
  FileText,
  LayoutDashboard,
  Settings,
  Upload,
  Users,
} from 'lucide-react';
import { CollapsibleSidebar, type SidebarNavItem } from '../components/CollapsibleSidebar';
import { MobileNavigationDrawer } from '../components/MobileNavigationDrawer';
import { Header } from '../components/Header';
import { ThemeToggle } from '../components/ThemeToggle';
import { LoadingState, SupabaseConfigNotice } from '../components/StateViews';
import { AdminProfileMenu } from '../components/admin/AdminProfileMenu';
import { useAuth } from '../context/AuthContext';

export function AdminLayout() {
  const { admin, loading, isConfigured, authError, session, signOut } = useAuth();
  const location = useLocation();

  const isOwner = admin?.role === 'OWNER';

  const navItems: SidebarNavItem[] = useMemo(() => {
    const base: SidebarNavItem[] = [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/subjects', label: 'Manage Subjects', icon: BookOpen },
      { to: '/admin/materials', label: 'All Materials', icon: FileText },
      { to: '/admin/upload', label: 'Upload PDF', icon: Upload },
    ];

    if (isOwner) {
      base.push({ to: '/admin/administrators', label: 'Administrators', icon: Users });
    }

    base.push({ to: '/admin/activity', label: 'Activity Log', icon: Activity });

    if (isOwner) {
      base.push({ to: '/admin/settings', label: 'Settings', icon: Settings });
    }

    return base;
  }, [isOwner]);

  if (!isConfigured) {
    return (
      <div className="min-h-screen bg-bg-page px-4 py-12 text-text-primary">
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="font-serif-heading text-2xl font-semibold">jappdf Admin Portal</h1>
            <Link
              to="/"
              className="rounded-lg border border-border-neutral bg-bg-surface px-3.5 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle hover:text-text-primary"
            >
              Back to Student Library
            </Link>
          </div>
          <SupabaseConfigNotice />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-page p-6">
        <div className="w-full max-w-sm">
          <LoadingState message="Verifying administrator session..." />
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  if (!admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-page p-6">
        <div className="w-full max-w-md space-y-4 rounded-xl border border-border-neutral bg-bg-surface p-6 text-center shadow-subtle">
          <h1 className="font-serif-heading text-2xl font-semibold text-text-primary">
            Administrator Access Required
          </h1>
          <p className="text-sm text-text-secondary">
            {authError ?? 'Your account is not authorized to access the jappdf Admin Portal.'}
          </p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={signOut}
              className="min-h-[40px] rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
            >
              Sign out
            </button>
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-border-neutral bg-bg-page px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle"
            >
              Student Library
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-bg-page text-text-primary">
      <CollapsibleSidebar
        items={navItems}
        brandTo="/admin"
        portalLabel="Admin Portal"
        footer={(collapsed) => (
          <div className="space-y-2.5">
            <AdminProfileMenu collapsed={collapsed} />
            <ThemeToggle compact={collapsed} />
            {!collapsed ? (
              <Link
                to="/"
                className="flex min-h-[38px] items-center justify-center gap-2 rounded-lg border border-border-neutral bg-bg-page px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:bg-bg-subtle hover:text-text-primary"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>View Student Portal</span>
              </Link>
            ) : (
              <Link
                to="/"
                title="View Student Portal"
                aria-label="View Student Portal"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-neutral bg-bg-page text-text-muted transition-colors hover:bg-bg-subtle hover:text-text-primary"
              >
                <ExternalLink className="h-4 w-4" />
              </Link>
            )}
          </div>
        )}
      />

      <MobileNavigationDrawer
        items={navItems}
        brandTo="/admin"
        portalLabel="Admin Portal"
        footer={
          <div className="space-y-3">
            <AdminProfileMenu />
            <ThemeToggle />
            <Link
              to="/"
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-border-neutral bg-bg-page px-3 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-bg-subtle"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>View Student Portal</span>
            </Link>
          </div>
        }
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title="jappdf Administration"
          brandTo="/admin"
          portalLabel="Admin Portal"
          rightSlot={
            <Link
              to="/admin/upload"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-text transition-colors hover:bg-accent-hover sm:text-sm"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload PDF</span>
            </Link>
          }
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
